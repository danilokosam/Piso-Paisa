import { byId, must } from './common';
import { editorGuide } from './guide';
import { ApartmentStatusSchema, isPublicStatus } from '../../domain/apartment/status';

export function mountWizard(form: HTMLFormElement, validate: (panel: HTMLElement) => boolean) {
  const panels = [...form.querySelectorAll<HTMLElement>('.step-panel')];
  const titles = panels.map((panel) =>
    must(panel.querySelector<HTMLElement>('.step-title'), 'title'),
  );
  const buttons = [...form.querySelectorAll<HTMLButtonElement>('[data-go]')];
  const next = byId('next'),
    prev = byId('previous'),
    save = byId<HTMLButtonElement>('save'),
    toggle = byId('all-steps');
  const status = must(form.querySelector<HTMLSelectElement>('[name=status]'), 'status');
  let current = 0,
    all = false,
    dirty = false;
  const last = panels.length - 1;
  function review() {
    const data = new FormData(form);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    const town = must(form.querySelector<HTMLSelectElement>('[name=municipalityId]'), 'town');
    const photo = document.querySelector<HTMLImageElement>('#photos img');
    const lines = [
      value('title.es') || 'Falta el título',
      [value('neighborhood'), town.value ? town.selectedOptions[0]?.textContent : '']
        .filter(Boolean)
        .join(', ') || 'Falta la ubicación',
      [
        value('salePrice') && 'Venta $ ' + value('salePrice'),
        value('rentPrice') && 'Arriendo $ ' + value('rentPrice') + ' al mes',
      ]
        .filter(Boolean)
        .join(' · ') || 'Falta el precio',
      byId('photos').childElementCount === 1
        ? '1 foto'
        : byId('photos').childElementCount + ' fotos',
    ];
    const summary = byId('review');
    summary.replaceChildren();
    if (photo) {
      const cover = new Image();
      cover.src = photo.src;
      cover.alt = 'Portada';
      summary.append(cover);
    }
    const block = document.createElement('div');
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      block.append(p);
    }
    summary.append(block);
    byId('visibility-note').textContent = isPublicStatus(ApartmentStatusSchema.parse(status.value))
      ? 'Al guardar, este anuncio se verá en la web. Necesita al menos una foto.'
      : 'Al guardar, este anuncio quedará oculto para los visitantes.';
  }
  function show(i: number, focus = true) {
    current = i;
    panels.forEach((panel, n) => {
      panel.hidden = !all && n !== i;
    });
    buttons.forEach((btn, n) => {
      if (n === i && !all) btn.setAttribute('aria-current', 'step');
      else btn.removeAttribute('aria-current');
    });
    prev.hidden = all || i === 0;
    next.hidden = all || i === last;
    save.hidden = !all && i !== last;
    toggle.textContent = all ? 'Volver a los pasos' : 'Ver todo el formulario';
    must(next.querySelector('span'), 'next').textContent =
      'Siguiente · ' + (titles[i + 1]?.querySelector('h2')?.textContent ?? '');
    if (all || i === last) review();
    if (focus) {
      titles[i]?.focus({ preventScroll: true });
      byId('editor').scrollIntoView({ block: 'start' });
    }
  }
  buttons.forEach(
    (btn, i) =>
      (btn.onclick = () => {
        all = false;
        show(i);
      }),
  );
  toggle.onclick = () => {
    all = !all;
    show(current);
  };
  prev.onclick = () => show(current - 1);
  next.onclick = () => {
    const panel = panels[current];
    if (panel && current < last && validate(panel)) show(current + 1);
  };
  byId('guide').onclick = () => {
    const full = all;
    all = true;
    show(current, false);
    editorGuide(titles, () => {
      all = full;
      show(current);
    });
  };
  function changed() {
    dirty = true;
    if (current === last || all) review();
  }
  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  new MutationObserver(changed).observe(byId('photos'), { childList: true });
  new MutationObserver(changed).observe(byId('attributes'), { childList: true });
  window.addEventListener('beforeunload', (event) => {
    if (dirty) {
      event.preventDefault();
    }
  });
  form.addEventListener(
    'submit',
    (event) => {
      if (save.hidden || save.disabled) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (save.hidden) next.click();
      }
    },
    true,
  );
  show(0, false);
  return {
    saved() {
      dirty = false;
    },
    reveal() {
      const error = form.querySelector<HTMLElement>(
        '[data-error-for]:not([hidden]),[data-error-key]:not([hidden]),[data-role=error]:not([hidden])',
      );
      const i = panels.findIndex((panel) => panel.contains(error));
      if (i >= 0) show(i, false);
      const details = error?.closest('details');
      if (details) details.open = true;
      if (error) {
        error.tabIndex = -1;
        error.focus();
        error.scrollIntoView({ block: 'center' });
      }
    },
  };
}
