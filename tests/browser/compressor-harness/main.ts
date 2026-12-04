/**
 * Test-only page: exposes the real browser compressor to Playwright.
 * Bundled with Vite (like the site) by tests/e2e/image-compressor.spec.ts; never deployed.
 */
import { createBrowserWebpCompressor } from '../../../src/adapters/image/browser-webp-compressor';
import { ImageCompressionError } from '../../../src/ports/image-compressor';

export interface HarnessResult {
  ok: boolean;
  encoder?: 'native' | 'wasm';
  width?: number;
  height?: number;
  size?: number;
  type?: string;
  base64?: string;
  reason?: string;
}

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

async function compressSample(
  name: string,
  type: string,
  forceWasm = false,
): Promise<HarnessResult> {
  const compressor = createBrowserWebpCompressor({ forceWasm });
  const bytes = await (await fetch(`/samples/${name}`)).arrayBuffer();
  try {
    const result = await compressor.compress(new Blob([bytes], { type }));
    return {
      ok: true,
      encoder: await compressor.encoderKind(),
      width: result.width,
      height: result.height,
      size: result.blob.size,
      type: result.blob.type,
      base64: await toBase64(result.blob),
    };
  } catch (error) {
    if (error instanceof ImageCompressionError) return { ok: false, reason: error.reason };
    throw error;
  }
}

Object.assign(window, { compressSample });
const status = document.getElementById('status');
if (status) status.textContent = 'ready';
