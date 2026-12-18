import { mountWizard } from './wizard';
import { ApartmentInputSchema } from '../../domain/apartment/schema';
import { fieldErrorsOf } from '../../domain/shared/validation';
import type { PendingUpload } from '../../application/admin-use-cases';
import type { Apartment, ApartmentImage } from '../../domain/apartment/schema';
import { ImageCompressionError } from '../../ports/image-compressor';
import { adminText, errorMessage } from '../../i18n/admin';
import type { AdminContainer } from '../../infrastructure/browser/admin-container';
import { formToInput, formValuesOf } from '../../presentation/admin-form';
import {
  adminSession,
  byId,
  format,
  getAdminContainer,
  must,
  queueFlash,
  setBusy,
  showError,
  showSession,
  warningsText,
} from './common';

/**
 * Admin editor (M6): create or edit one listing. Photos are compressed on this device
 * (ADR 0007) and only uploaded when the whole form is saved (SaveApartment use case).
 */

const e = adminText.editor;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_PHOTOS = 30;
const MAX_ATTRIBUTES = 30;

interface PhotoItem extends ApartmentImage {
  /** Preview URL: object URL for new photos, public URL for stored ones. */
  src: string;
  /** Present only for photos compressed in this session and not uploaded yet. */
  blob?: Blob;
}

export async function initEditor(): Promise<void> {
  try {
    await start();
  } finally {
    byId('editor-skeleton').hidden = true;
  }
}

async function start(): Promise<void> {
  const container = getAdminContainer();
  // No database or no admin session: the login lives on the list page.
  if (!container || !(await adminSession(container))) return location.replace('/admin/');
  const session = await container.auth.currentUser();
  showSession(container, session?.email ?? null);

  const requested = new URLSearchParams(location.search).get('id');
  let apartment: Apartment | null = null;
  if (requested !== null) {
    if (!UUID.test(requested)) return showError('save.notFound');
    const result = await container.admin.find(requested);
    if (!result.ok) return showError(result.error);
    apartment = result.value;
  }

  const editor = new Editor(container, apartment);
  editor.mount();
}

class Editor {
  readonly #form = byId<HTMLFormElement>('editor');
  #wizard?: ReturnType<typeof mountWizard>;
  readonly #photos: PhotoItem[] = [];
  readonly #id: string;
  readonly #mode: 'create' | 'update';

  constructor(
    private readonly container: AdminContainer,
    apartment: Apartment | null,
  ) {
    this.#mode = apartment ? 'update' : 'create';
    // New listings get their id now, so photos can be stored in its folder (BR-56).
    this.#id = apartment?.id ?? crypto.randomUUID();
    if (apartment) this.#prefill(apartment);
  }

  mount(): void {
    const heading = byId('editor-heading');
    heading.hidden = false;
    heading.textContent =
      (this.#mode === 'create' ? heading.dataset['create'] : heading.dataset['edit']) ?? '';
    document.title = `${heading.textContent} · ${adminText.title} · Piso-Paisa`;
    this.#form.hidden = false;

    byId('add-attribute').addEventListener('click', () => {
      if (byId('attributes').children.length < MAX_ATTRIBUTES) this.#addAttribute();
    });
    byId('attributes').addEventListener('click', (event) => {
      moveOrRemove(event, 'li');
      this.#syncAttributeButton();
    });
    byId<HTMLInputElement>('photo-input').addEventListener('change', (event) => {
      const input = event.currentTarget as HTMLInputElement;
      const files = [...(input.files ?? [])];
      input.value = '';
      this.#syncAlts();
      const save = byId<HTMLButtonElement>('save');
      input.disabled = save.disabled = true;
      void this.#addPhotos(files).finally(() => {
        input.disabled = save.disabled = false;
      });
    });
    byId('photos').addEventListener('click', (event) => this.#onPhotoAction(event));
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.#save();
    });
    this.#renderPhotos();
    if (this.#mode === 'create') {
      for (const option of this.#form.querySelectorAll<HTMLOptionElement>(
        'select[name=status] option',
      )) {
        if (!['draft', 'available'].includes(option.value)) option.remove();
      }
    }
    this.#wizard = mountWizard(this.#form, (panel) => {
      clearFieldErrors(this.#form);
      showError(null);
      this.#syncAlts();
      const result = ApartmentInputSchema.safeParse(
        formToInput(
          new FormData(this.#form),
          this.#photos.map(({ src: _src, blob: _blob, ...image }) => image),
        ),
      );
      const errors: Record<string, string> = {};
      if (!result.success)
        for (const [path, code] of Object.entries(fieldErrorsOf(result.error))) {
          if (
            panel.querySelector(
              '[data-error-for="' +
                CSS.escape(path) +
                '"],[data-error-for="' +
                CSS.escape(path.split('.')[0] ?? '') +
                '"]',
            )
          )
            errors[path] = code;
        }
      const data = new FormData(this.#form);
      if (panel.dataset['step'] === '0' && !data.get('salePrice') && !data.get('rentPrice'))
        errors['salePrice'] = 'apartment.priceRequired';
      if (!Object.keys(errors).length) return true;
      showFieldErrors(this.#form, errors);
      this.#wizard?.reveal();
      return false;
    });
  }

  // ── Prefill ─────────────────────────────────────────────────────────

  #prefill(apartment: Apartment): void {
    const { fields, customAttributes } = formValuesOf(apartment);
    for (const [name, value] of Object.entries(fields)) {
      const controls = this.#form.querySelectorAll<
        HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >(`[name="${CSS.escape(name)}"]`);
      for (const control of controls) {
        if (control instanceof HTMLInputElement && control.type === 'checkbox') {
          control.checked = Array.isArray(value) ? value.includes(control.value) : value === true;
        } else if (typeof value === 'string') {
          control.value = value;
        }
      }
    }
    for (const row of customAttributes) this.#addAttribute(row);
    for (const image of apartment.images) {
      this.#photos.push({ ...image, src: this.container.photoUrl(image.path) });
    }
  }

  // ── Custom attributes ───────────────────────────────────────────────

  #syncAttributeButton(): void {
    byId<HTMLButtonElement>('add-attribute').disabled =
      byId('attributes').childElementCount >= MAX_ATTRIBUTES;
  }

  #addAttribute(values: Partial<Record<string, string>> = {}): void {
    const template = byId<HTMLTemplateElement>('attribute-template');
    const row = must(template.content.firstElementChild, 'attribute row').cloneNode(
      true,
    ) as HTMLElement;
    for (const input of row.querySelectorAll<HTMLInputElement>('input[data-key]')) {
      input.value = values[input.dataset['key'] ?? ''] ?? '';
    }
    const translation = row.querySelector('details');
    if (translation && (values['labelEn'] || values['valueEn'])) translation.open = true;
    byId('attributes').append(row);
    this.#syncAttributeButton();
    if (Object.keys(values).length === 0) row.querySelector('input')?.focus();
  }

  // ── Photos ──────────────────────────────────────────────────────────

  async #addPhotos(files: File[]): Promise<void> {
    const progress = byId('photo-progress');
    const errors = byId('photo-errors');
    errors.replaceChildren();
    const room = MAX_PHOTOS - this.#photos.length;
    const accepted = files.slice(0, Math.max(0, room));
    if (accepted.length < files.length) appendError(errors, errorMessage('field.tooMany'));

    // Sequential on purpose: bounded memory on phones (ADR 0007).
    for (const [index, file] of accepted.entries()) {
      progress.hidden = false;
      progress.textContent = format(e.compressing, { done: index, total: accepted.length });
      const placeholder = document.createElement('li');
      placeholder.dataset['testid'] = 'photo-skeleton';
      placeholder.className = 'skeleton aspect-[3/2] rounded';
      byId('photo-pending').append(placeholder);
      try {
        const result = await this.container.compressor.compress(file);
        this.#photos.push({
          path: `${this.#id}/${crypto.randomUUID()}.webp`,
          width: result.width,
          height: result.height,
          blob: result.blob,
          src: URL.createObjectURL(result.blob),
        });
        this.#renderPhotos();
      } catch (error) {
        const reason = error instanceof ImageCompressionError ? error.reason : 'image.encodeFailed';
        appendError(
          errors,
          format(e.photoFailed, { name: file.name, reason: errorMessage(reason) }),
        );
      } finally {
        placeholder.remove();
      }
    }
    progress.hidden = true;
  }

  #onPhotoAction(event: Event): void {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
    const item = button?.closest<HTMLElement>('[data-index]');
    if (!button || !item) return;
    this.#syncAlts();
    const index = Number(item.dataset['index']);
    const [photo] = this.#photos.splice(index, 1);
    if (!photo) return;
    switch (button.dataset['action']) {
      case 'cover':
        this.#photos.unshift(photo);
        break;
      case 'up':
        this.#photos.splice(Math.max(0, index - 1), 0, photo);
        break;
      case 'down':
        this.#photos.splice(Math.min(this.#photos.length, index + 1), 0, photo);
        break;
      case 'remove':
        if (photo.blob) URL.revokeObjectURL(photo.src);
        break;
    }
    this.#renderPhotos();
  }

  /** Copies the alt texts typed in the list back into the photo state. */
  #syncAlts(): void {
    for (const item of byId('photos').querySelectorAll<HTMLElement>('[data-index]')) {
      const photo = this.#photos[Number(item.dataset['index'])];
      if (!photo) continue;
      const alt = (key: string) =>
        item.querySelector<HTMLInputElement>(`input[data-key="${key}"]`)?.value.trim() ?? '';
      const altEs = alt('altEs');
      const altEn = alt('altEn');
      if (altEs) photo.altEs = altEs;
      else delete photo.altEs;
      if (altEn) photo.altEn = altEn;
      else delete photo.altEn;
    }
  }

  #renderPhotos(): void {
    const template = byId<HTMLTemplateElement>('photo-template');
    const items = this.#photos.map((photo, index) => {
      const item = must(template.content.firstElementChild, 'photo item').cloneNode(
        true,
      ) as HTMLElement;
      item.dataset['index'] = String(index);
      const img = must(item.querySelector('img'), 'photo img');
      img.src = photo.src;
      img.width = photo.width;
      img.height = photo.height;
      img.alt = photo.altEs ?? '';
      must(item.querySelector<HTMLElement>('[data-role="cover"]'), 'cover').hidden = index !== 0;
      must(item.querySelector<HTMLButtonElement>('[data-action="cover"]'), 'cover button').hidden =
        index === 0;
      for (const input of item.querySelectorAll<HTMLInputElement>('input[data-key]')) {
        input.value = photo[input.dataset['key'] as 'altEs' | 'altEn'] ?? '';
      }
      return item;
    });
    byId('photos').replaceChildren(...items);
  }

  // ── Save ────────────────────────────────────────────────────────────

  async #save(): Promise<void> {
    const button = byId<HTMLButtonElement>('save');
    this.#syncAlts();
    clearFieldErrors(this.#form);
    showError(null);

    const images: ApartmentImage[] = this.#photos.map(
      ({ src: _src, blob: _blob, ...image }) => image,
    );
    const uploads: PendingUpload[] = this.#photos.flatMap((p) =>
      p.blob ? [{ path: p.path, blob: p.blob }] : [],
    );
    const progress = byId('photo-progress');

    setBusy(button, true);
    const result = await this.container.admin.save(
      {
        mode: this.#mode,
        id: this.#id,
        input: formToInput(new FormData(this.#form), images),
        uploads,
      },
      {
        onProgress: (done, total) => {
          progress.hidden = total === 0;
          progress.textContent = format(e.uploading, { done, total });
        },
      },
    );
    setBusy(button, false);
    progress.hidden = true;

    if (result.ok) {
      this.#wizard?.saved();
      queueFlash([e.saved, warningsText(result.warnings)].join(' ').trim());
      return location.assign('/admin/');
    }
    if (result.fieldErrors) {
      showFieldErrors(this.#form, result.fieldErrors);
      showError('save.invalid');
      return this.#wizard?.reveal();
    }
    showError(result.error);
  }
}

// ── Helpers ──────────────────────────────────────────────────────────

function appendError(list: HTMLElement, text: string): void {
  const li = document.createElement('li');
  li.textContent = text;
  list.append(li);
}

function moveOrRemove(event: Event, itemSelector: string): void {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  const item = button?.closest<HTMLElement>(itemSelector);
  if (!button || !item) return;
  const action = button.dataset['action'];
  if (action === 'remove') item.remove();
  if (action === 'up' && item.previousElementSibling) item.previousElementSibling.before(item);
  if (action === 'down' && item.nextElementSibling) item.nextElementSibling.after(item);
}

function clearFieldErrors(form: HTMLFormElement): void {
  for (const slot of form.querySelectorAll<HTMLElement>(
    '[data-error-for], [data-error-key], [data-role="error"]',
  )) {
    slot.textContent = '';
    slot.hidden = true;
  }
  for (const control of form.querySelectorAll('[aria-invalid]'))
    control.removeAttribute('aria-invalid');
}

/** Places each error next to its control; unknown paths fall back to the form-level slot. */
function showFieldErrors(form: HTMLFormElement, errors: Record<string, string>): void {
  const place = (slot: HTMLElement | null, control: Element | null, code: string) => {
    if (!slot) return false;
    slot.textContent = errorMessage(code);
    slot.hidden = false;
    control?.setAttribute('aria-invalid', 'true');
    return true;
  };

  for (const [path, code] of Object.entries(errors)) {
    const [head, index, key] = path.split('.');
    let placed = false;
    if (head === 'customAttributes' && index !== undefined && key !== undefined) {
      const row = byId('attributes').children[Number(index)];
      placed = place(
        row?.querySelector<HTMLElement>(`[data-error-key="${key}"]`) ?? null,
        row?.querySelector(`input[data-key="${key}"]`) ?? null,
        code,
      );
    } else if (head === 'images' && index !== undefined) {
      const item = byId('photos').children[Number(index)];
      placed = place(item?.querySelector<HTMLElement>('[data-role="error"]') ?? null, null, code);
    }
    if (!placed) {
      const slot = form.querySelector<HTMLElement>(`[data-error-for="${CSS.escape(path)}"]`);
      const control = form.querySelector(`[name="${CSS.escape(path)}"]`);
      placed = place(slot, control, code);
    }
    if (!placed) {
      // e.g. `customAttributes` (too many) or `_` (unknown fields)
      const group = form.querySelector<HTMLElement>(
        `[data-error-for="${CSS.escape(head ?? '_')}"]`,
      );
      if (!place(group, null, code)) {
        place(form.querySelector<HTMLElement>('[data-error-for="_"]'), null, code);
      }
    }
  }
  form.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center' });
}
