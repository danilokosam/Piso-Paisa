import { dashboardGuide } from './guide';
import type { Apartment } from '../../domain/apartment/schema';
import {
  type ApartmentStatus,
  ApartmentStatusSchema,
  isPublicStatus,
} from '../../domain/apartment/status';
import { findMunicipality } from '../../domain/location/antioquia';
import { adminText } from '../../i18n/admin';
import { listingPath } from '../../i18n/routes';
import { t } from '../../i18n/translate';
import type { AdminContainer } from '../../infrastructure/browser/admin-container';
import { priceSummary } from '../../presentation/listing-view';
import { publishBanner } from '../../presentation/publish-banner';
import { PUBLISH_WINDOW_MS } from '../../domain/publishing/publish-state';
import { initTooltips, linkTooltips } from './tooltips';
import {
  adminSession,
  byId,
  format,
  getAdminContainer,
  must,
  setBusy,
  showError,
  showFlash,
  showQueuedFlash,
  showSession,
  warningsText,
} from './common';

const statusLabels = t('es').status;

export async function initDashboard(): Promise<void> {
  initTooltips();
  const password = byId<HTMLInputElement>('password');
  const reveal = byId('reveal');
  reveal.onclick = () => {
    password.type = password.type === 'password' ? 'text' : 'password';
    reveal.setAttribute('aria-pressed', String(password.type === 'text'));
  };
  try {
    await start();
  } finally {
    byId('page-skeleton').hidden = true;
  }
}

async function start(): Promise<void> {
  const container = getAdminContainer();
  if (!container) {
    byId('not-configured').hidden = false;
    return;
  }
  showQueuedFlash();

  const session = await adminSession(container);
  if (session) return openDashboard(container, session.email);
  showLogin(container);
}

function showLogin(container: AdminContainer): void {
  byId('login').hidden = false;
  byId('dashboard').hidden = true;
  showSession(container, null);

  const form = byId<HTMLFormElement>('login-form');
  form.prepend(byId('error'));
  form.onsubmit = async (event) => {
    event.preventDefault();
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    const data = new FormData(form);
    showError(null);
    if (button) setBusy(button, true);
    try {
      const result = await container.auth.signIn(
        String(data.get('email') ?? '').trim(),
        String(data.get('password') ?? ''),
      );
      if (!result.ok) return showError(result.reason);
      if (!(await container.auth.isAdmin())) {
        await container.auth.signOut();
        return showError('auth.notAdmin');
      }
      form.reset();
      await openDashboard(container, result.user.email);
    } finally {
      if (button) setBusy(button, false);
    }
  };
}

async function openDashboard(container: AdminContainer, email: string): Promise<void> {
  byId('dashboard').before(byId('error'));
  byId('login').hidden = true;
  byId('dashboard').hidden = false;
  showSession(container, email);
  byId<HTMLButtonElement>('publish-now').onclick = () => publishNow(container);
  await Promise.all([renderList(container), renderPublishStatus(container)]);
  dashboardGuide();
}

let publishRefresh: ReturnType<typeof setTimeout> | undefined;

/** BR-85: "publishing…", "published at …" or "unpublished changes" with a retry button. */
async function renderPublishStatus(container: AdminContainer): Promise<void> {
  clearTimeout(publishRefresh);
  const state = await container.admin.publishState();
  const banner = publishBanner(state);
  const box = byId('publish-status');
  box.hidden = banner === null;
  if (!banner) return;
  box.dataset['tone'] = banner.tone;
  byId('publish-text').textContent = banner.text;
  byId('publish-now').hidden = !banner.canPublish;
  if (state.kind === 'publishing') {
    // Switch to "published" once the usual build time has passed.
    const remaining = state.since.getTime() + PUBLISH_WINDOW_MS - Date.now();
    publishRefresh = setTimeout(() => void renderPublishStatus(container), remaining + 1000);
  }
}

async function publishNow(container: AdminContainer): Promise<void> {
  const button = byId<HTMLButtonElement>('publish-now');
  showError(null);
  setBusy(button, true);
  try {
    const result = await container.admin.publish();
    if (!result.ok) return showError(result.error);
    showFlash(
      result.value.outcome === 'triggered'
        ? adminText.publish.started
        : format(adminText.publish.wait, { seconds: result.value.retryAfter }),
    );
  } finally {
    setBusy(button, false);
    await renderPublishStatus(container);
  }
}

async function renderList(container: AdminContainer): Promise<void> {
  const rows = byId('list-rows');
  const loading = byId('list-loading');
  loading.hidden = false;
  const result = await container.admin.list();
  loading.hidden = true;
  if (!result.ok) return showError(result.error);

  byId('list-empty').hidden = result.value.length > 0;
  byId('list-table').hidden = result.value.length === 0;
  rows.replaceChildren(...result.value.map((apartment) => rowFor(container, apartment)));
  linkTooltips(rows);
}

function rowFor(container: AdminContainer, apartment: Apartment): HTMLTableRowElement {
  const template = byId<HTMLTemplateElement>('row-template');
  const row = must(template.content.firstElementChild, 'row').cloneNode(
    true,
  ) as HTMLTableRowElement;
  const field = (name: string) =>
    must(row.querySelector<HTMLElement>(`[data-field="${name}"]`), name);
  const action = <T extends HTMLElement>(name: string) =>
    must(row.querySelector<T>(`[data-action="${name}"]`), name);

  const title = apartment.title.es;
  const municipality = findMunicipality(apartment.municipalityId)?.name ?? '';
  field('title').textContent = title;
  field('location').textContent = `${apartment.neighborhood}, ${municipality}`;
  // One price per line (sale, rent).
  field('price').replaceChildren(
    ...priceSummary(apartment, 'es').map((p) => {
      const line = document.createElement('span');
      line.className = 'block';
      line.textContent = `${p.amount}${p.suffix}`;
      return line;
    }),
  );
  const status = field('status');
  status.textContent = statusLabels[apartment.status];
  status.dataset['status'] = apartment.status;

  const edit = action<HTMLAnchorElement>('edit');
  edit.href = `/admin/apartamento/?id=${encodeURIComponent(apartment.id)}`;
  const view = action<HTMLAnchorElement>('view');
  view.href = listingPath('es', apartment.slug);
  view.setAttribute('aria-label', format(adminText.list.viewLabel, { title }));
  must(row.querySelector<HTMLElement>('[data-tip-host="view"]'), 'view tip').hidden =
    !isPublicStatus(apartment.status);

  const select = action<HTMLSelectElement>('status-select');
  select.value = apartment.status;
  select.setAttribute('aria-label', format(adminText.list.changeStatus, { title }));

  const apply = action<HTMLButtonElement>('status-apply');
  apply.onclick = async () => {
    const to = ApartmentStatusSchema.safeParse(select.value);
    if (!to.success) return;
    await changeStatus(container, apartment.id, to.data, apply);
  };

  const remove = action<HTMLButtonElement>('delete');
  remove.onclick = async () => {
    // BR-64: explicit confirmation, naming the listing.
    if (!confirm(format(adminText.list.confirmDelete, { title }))) return;
    remove.disabled = true;
    showError(null);
    showFlash(null);
    const result = await container.admin.remove(apartment.id);
    remove.disabled = false;
    if (!result.ok) return showError(result.error);
    showFlash([adminText.list.deleted, warningsText(result.warnings)].join(' ').trim());
    void renderPublishStatus(container);
    await renderList(container);
  };
  return row;
}

async function changeStatus(
  container: AdminContainer,
  id: string,
  to: ApartmentStatus,
  button: HTMLButtonElement,
): Promise<void> {
  button.disabled = true;
  showError(null);
  showFlash(null);
  const result = await container.admin.changeStatus(id, to);
  button.disabled = false;
  if (!result.ok) return showError(result.error);
  showFlash([adminText.list.statusChanged, warningsText(result.warnings)].join(' ').trim());
  void renderPublishStatus(container);
  await renderList(container);
}
