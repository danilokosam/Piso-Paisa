import type { CompressionAttempt } from '../../domain/image/image-rules';
import type { ImageCompressor } from '../../ports/image-compressor';
import { createWebpCompressor, type DecodedImage, type WebpEncoder } from './webp-compressor';

/**
 * Browser implementation of ADR 0007:
 * - decode with `createImageBitmap`, honoring EXIF orientation;
 * - encode with the native canvas WebP encoder when the browser has one;
 * - otherwise (Safari) lazily load the `@jsquash/webp` WASM encoder.
 * Drawing to a canvas and re-encoding drops every metadata block (EXIF, GPS, XMP).
 */

type Canvas = OffscreenCanvas | HTMLCanvasElement;
type Context = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

function createCanvas(width: number, height: number): Canvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function draw(source: CanvasImageSource, { width, height }: CompressionAttempt): [Canvas, Context] {
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d') as Context | null;
  if (!context) throw new Error('2D canvas not available');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  return [canvas, context];
}

function canvasToBlob(canvas: Canvas, quality: number): Promise<Blob> {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/webp', quality });
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('toBlob returned null'))),
      'image/webp',
      quality,
    ),
  );
}

export const nativeWebpEncoder: WebpEncoder = {
  async encode(source, attempt) {
    const [canvas] = draw(source as CanvasImageSource, attempt);
    return canvasToBlob(canvas, attempt.quality);
  },
};

/** WASM fallback. Needs `'wasm-unsafe-eval'` in the page CSP (admin only, public/_headers). */
export const wasmWebpEncoder: WebpEncoder = {
  async encode(source, attempt) {
    const { default: encode } = await import('@jsquash/webp/encode.js');
    const [, context] = draw(source as CanvasImageSource, attempt);
    const pixels = context.getImageData(0, 0, attempt.width, attempt.height);
    const buffer = await encode(pixels, { quality: Math.round(attempt.quality * 100) });
    return new Blob([buffer], { type: 'image/webp' });
  },
};

/** Some browsers silently return PNG when asked for WebP: probe once with a tiny canvas. */
export async function supportsNativeWebp(): Promise<boolean> {
  try {
    // A canvas needs a rendering context before it can be exported.
    const canvas = createCanvas(2, 2);
    const context = canvas.getContext('2d') as Context | null;
    if (!context) return false;
    context.fillRect(0, 0, 1, 1);
    return (await canvasToBlob(canvas, 0.8)).type === 'image/webp';
  } catch {
    return false;
  }
}

async function decodeWithBitmap(file: Blob): Promise<DecodedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  return {
    source: bitmap,
    width: bitmap.width,
    height: bitmap.height,
    close: () => bitmap.close(),
  };
}

export function createBrowserWebpCompressor(
  options: { forceWasm?: boolean } = {},
): ImageCompressor & { encoderKind(): Promise<'native' | 'wasm'> } {
  let chosen: Promise<'native' | 'wasm'> | undefined;
  const encoderKind = () =>
    (chosen ??= options.forceWasm
      ? Promise.resolve('wasm' as const)
      : supportsNativeWebp().then((ok) => (ok ? 'native' : 'wasm')));

  const compressor = createWebpCompressor({
    decode: decodeWithBitmap,
    encoder: async () => ((await encoderKind()) === 'native' ? nativeWebpEncoder : wasmWebpEncoder),
  });
  return { compress: (file) => compressor.compress(file), encoderKind };
}
