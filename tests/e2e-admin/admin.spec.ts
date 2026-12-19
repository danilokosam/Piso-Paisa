import { expect, test } from '@playwright/test';
import { accessibilityViolations } from '../support/axe';
import {
  ADMIN_EMAIL,
  cameraPhoto,
  collectConsoleErrors,
  dashboardHeading,
  ensureUser,
  PASSWORD,
  resetData,
  seedListing,
  service,
  signIn,
  signInAsAdmin,
  recordRebuild,
  storedFiles,
  stubRebuild,
  VISITOR_EMAIL,
} from './support';

test.beforeAll(async () => {
  await ensureUser(ADMIN_EMAIL, { admin: true });
  await ensureUser(VISITOR_EMAIL, { admin: false });
});

test.beforeEach(async ({ page }) => {
  await resetData();
  await stubRebuild(page);
});

test.describe('access (BR-80, BR-81)', () => {
  test('rejects a wrong password with a generic message', async ({ page }) => {
    await page.goto('/admin/');
    await page.getByLabel('Correo electrónico').fill(ADMIN_EMAIL);
    await page.getByLabel('Contraseña').fill(`${PASSWORD}-wrong`);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
  });

  test('a signed-in user who is not an admin cannot enter', async ({ page }) => {
    await signIn(page, VISITOR_EMAIL);
    await expect(page.getByRole('alert')).toHaveText('Este usuario no es administrador.');
    await expect(dashboardHeading(page)).toBeHidden();
  });

  test('the editor sends visitors without a session back to the login', async ({ page }) => {
    await page.goto('/admin/apartamento/');
    await expect(page).toHaveURL(/\/admin\/$/);
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  });

  test('admin pages are noindex and allow only this Supabase project', async ({ request }) => {
    const response = await request.get('/admin/');
    expect(response.headers()['x-robots-tag']).toBe('noindex, nofollow');
    const csp = response.headers()['content-security-policy'] ?? '';
    expect(csp).toMatch(/connect-src 'self' http:\/\/(127\.0\.0\.1|localhost):\d+;/);
    expect(csp).not.toContain('{{');
  });

  test('signing out returns to the login form', async ({ page }) => {
    await signInAsAdmin(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  });
});

test('remembers the chosen theme across login, dashboard and editor', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/admin/');
  const toggle = page.getByRole('button', { name: 'Modo oscuro' });
  await expect(page.locator('#login')).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await signInAsAdmin(page);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('#create-link a').click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await page.reload();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test.describe('create', () => {
  test('offers help once, supports replay and keeps typed text between steps', async ({ page }) => {
    await signInAsAdmin(page);
    await expect(page.locator('#dashboard a[href="/admin/apartamento/"]')).toHaveCount(1);
    await page.locator('#intro').click();
    await expect(page.locator('.driver-popover-title')).toHaveText('Crea tu anuncio');
    await page.keyboard.press('Escape');
    await page.reload();
    await expect(page.locator('#dashboard')).toBeVisible();
    await expect(page.locator('#page-skeleton')).toBeHidden();
    await expect(page.locator('#welcome')).toBeHidden();
    await page.locator('#guide').click();
    await expect(page.locator('.driver-popover')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('#create-link a').click();
    await page.locator('#next').click();
    await expect(page.getByLabel('Título (español)')).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel('Título (español)').fill('Apartamento en el centro');
    await page.locator('[data-go="1"]').click();
    await page.locator('#previous').click();
    await expect(page.getByLabel('Título (español)')).toHaveValue('Apartamento en el centro');
    await page.locator('#guide').click();
    await expect(page.locator('.driver-popover-title')).toHaveText('Anuncio');
    await page.keyboard.press('Escape');
    await expect(page.locator('[aria-current=step]')).toHaveAccessibleName('Paso 1, Anuncio');
  });
  test('creates a listing with compressed photos, cover and alt text', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await signInAsAdmin(page);
    await expect(page.getByText('Todavía no hay apartamentos. Crea el primero.')).toBeVisible();
    await page.getByRole('link', { name: 'Nuevo apartamento' }).click();
    await expect(page.getByRole('heading', { name: 'Nuevo apartamento' })).toBeVisible();

    await page.getByLabel('Título (español)').fill('Apartamento nuevo en Belén con vista');
    await page
      .getByLabel('Descripción (español)')
      .fill('Apartamento amplio y fresco, con vista a la ciudad y cerca de todo.\nSegunda línea.');
    await page.getByLabel('Precio de venta').fill('520.000.000');
    await page.locator('#next').click();
    await page.getByLabel('Municipio').selectOption('medellin');
    await page.getByLabel('Barrio o vereda').fill('Belén');
    await page.locator('#next').click();
    await page.getByLabel('Estrato').selectOption('4');
    await page.getByLabel('Área (m²)').fill('92,5');
    await page.getByLabel('Habitaciones').fill('3');
    await page.getByLabel('Baños').fill('2');
    await page.getByLabel('Parqueaderos').fill('1');
    await page.getByLabel('Ascensor').check();
    await page.getByRole('button', { name: 'Añadir detalle' }).click();
    await page.getByLabel('¿Qué tiene?', { exact: true }).fill('Vista');
    await page.getByLabel('¿Cómo es o dónde está?', { exact: true }).fill('A la ciudad');

    await page.locator('#next').click();
    await page.getByLabel('Agregar fotos').setInputFiles([
      { name: 'sala.jpg', mimeType: 'image/jpeg', buffer: await cameraPhoto('#e76f51') },
      { name: 'cocina.jpg', mimeType: 'image/jpeg', buffer: await cameraPhoto('#264653') },
    ]);
    const photos = page.getByTestId('photo-item');
    await expect(photos).toHaveCount(2, { timeout: 30_000 });
    await photos.nth(1).getByLabel('Descripción de la foto (opcional)').fill('Cocina integral');
    await photos.nth(1).getByRole('button', { name: 'Usar como portada' }).click();
    await expect(photos.first().getByText('Portada', { exact: true })).toBeVisible();
    await page.locator('#next').click();
    await page.getByLabel('Estado').selectOption('available');

    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/admin\/$/, { timeout: 30_000 });
    await expect(page.locator('#flash')).toContainText('Cambios guardados.');
    const row = page.getByRole('row', { name: /Apartamento nuevo en Belén con vista/ });
    await expect(row).toContainText('Disponible');
    await expect(row).toContainText('$ 520.000.000 COP');

    const { data } = await service.from('apartments').select('*').single();
    expect(data).toMatchObject({
      sale_price: 520000000,
      municipality_id: 'medellin',
      status: 'available',
    });
    expect(Number(data.area_m2)).toBe(92.5);
    expect(data.images).toHaveLength(2);
    expect(data.images[0].altEs).toBe('Cocina integral');
    expect(data.custom_attributes).toEqual([{ labelEs: 'Vista', valueEs: 'A la ciudad' }]);
    expect(await storedFiles(data.id)).toEqual(
      data.images.map((i: { path: string }) => i.path).sort(),
    );
    for (const image of data.images) expect(image.width).toBeLessThanOrEqual(1600);
    expect(errors).toEqual([]);
  });

  test('shows field errors and saves nothing when the form is invalid (BR-83)', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    await page.getByRole('link', { name: 'Nuevo apartamento' }).click();
    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Título (español)').fill('Corto');
    await page.getByRole('button', { name: 'Guardar' }).click();

    await expect(page.getByRole('alert')).toHaveText('Revisa los campos marcados.');
    await expect(page.locator('[data-error-for="title.es"]')).toHaveText('Es demasiado corto.');
    await expect(page.getByLabel('Título (español)')).toHaveAttribute('aria-invalid', 'true');

    // Once every field is valid, the cross-field rules run (BR-02: at least one price).
    await page.getByLabel('Título (español)').fill('Apartamento sin precio en Bello');
    await page
      .getByLabel('Descripción (español)')
      .fill('Una descripción con la longitud suficiente para validar.');
    await page.getByLabel('Municipio').selectOption('bello');
    await page.getByLabel('Barrio o vereda').fill('Niquía');
    await page.getByLabel('Estrato').selectOption('3');
    await page.getByLabel('Área (m²)').fill('60');
    await page.getByLabel('Habitaciones').fill('2');
    await page.getByLabel('Baños').fill('1');
    await page.getByLabel('Parqueaderos').fill('0');
    await page.getByLabel('Estado').selectOption('draft');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('[data-error-for="salePrice"]')).toHaveText(
      'Indica al menos un precio de venta o de arriendo.',
    );
    await expect(page.getByLabel('Título (español)')).not.toHaveAttribute('aria-invalid');
    const { count } = await service.from('apartments').select('*', { count: 'exact', head: true });
    expect(count).toBe(0);
  });
});

test.describe('edit', () => {
  test('updates texts and removes a photo from storage', async ({ page }) => {
    const listing = await seedListing();
    await signInAsAdmin(page);
    await page
      .getByRole('row', { name: /Apartamento de prueba en Envigado/ })
      .getByRole('link', { name: 'Editar' })
      .click();
    await expect(page.getByRole('heading', { name: 'Editar apartamento' })).toBeVisible();
    await expect(page.getByLabel('Título (español)')).toHaveValue(
      'Apartamento de prueba en Envigado',
    );
    await expect(page.getByLabel('Precio de venta')).toHaveValue('390000000');

    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Título (español)').fill('Apartamento renovado en Envigado');
    await page.getByTestId('photo-item').nth(1).getByRole('button', { name: 'Quitar' }).click();
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page).toHaveURL(/\/admin\/$/, { timeout: 30_000 });

    const { data } = await service.from('apartments').select('*').eq('id', listing.id).single();
    expect(data.title_es).toBe('Apartamento renovado en Envigado');
    expect(data.slug).toBe(listing.slug); // BR-43
    expect(data.images.map((i: { path: string }) => i.path)).toEqual([listing.images[0]?.path]);
    expect(await storedFiles(listing.id)).toEqual([listing.images[0]?.path]);
  });
});

test.describe('status and delete', () => {
  test('marks a listing as sold, and refuses rented without a rent price (BR-62)', async ({
    page,
  }) => {
    const listing = await seedListing();
    await signInAsAdmin(page);
    const row = page.getByRole('row', { name: /Apartamento de prueba en Envigado/ });

    await row.getByRole('combobox').selectOption('rented');
    await row.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'Solo se puede marcar como arrendado si tiene precio de arriendo.',
    );

    await row.getByRole('combobox').selectOption('sold');
    await row.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#flash')).toHaveText('Estado actualizado.');
    await expect(row).toContainText('Vendido');
    const { data } = await service
      .from('apartments')
      .select('status')
      .eq('id', listing.id)
      .single();
    expect(data?.status).toBe('sold');
  });

  test('deletes a listing and its photos only after confirmation (BR-64)', async ({ page }) => {
    const listing = await seedListing();
    await signInAsAdmin(page);
    const row = page.getByRole('row', { name: /Apartamento de prueba en Envigado/ });

    page.once('dialog', (dialog) => dialog.dismiss());
    await row.getByRole('button', { name: 'Eliminar' }).click();
    await expect(row).toBeVisible();
    expect(await storedFiles(listing.id)).toHaveLength(2);

    page.once('dialog', (dialog) => {
      expect(dialog.message()).toContain('Apartamento de prueba en Envigado');
      return dialog.accept();
    });
    await row.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.locator('#flash')).toHaveText('Apartamento eliminado.');
    await expect(row).toBeHidden();
    const { count } = await service.from('apartments').select('*', { count: 'exact', head: true });
    expect(count).toBe(0);
    expect(await storedFiles(listing.id)).toEqual([]);
  });
});

test.describe('loading states (skeletons)', () => {
  test('the listing table shows a skeleton while it loads', async ({ page }) => {
    await seedListing();
    await signInAsAdmin(page);
    await page.route('**/rest/v1/apartments*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await page.reload();
    await expect(page.getByTestId('list-skeleton')).toBeVisible();
    await expect(
      page.getByRole('row', { name: /Apartamento de prueba en Envigado/ }),
    ).toBeVisible();
    await expect(page.getByTestId('list-skeleton')).toBeHidden();
  });

  test('the editor shows a skeleton until the listing is loaded', async ({ page }) => {
    const listing = await seedListing();
    await signInAsAdmin(page);
    await page.route('**/rest/v1/apartments*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.continue();
    });
    await page.goto(`/admin/apartamento/?id=${listing.id}`);
    await expect(page.getByTestId('editor-skeleton')).toBeVisible();
    await expect(page.getByLabel('Título (español)')).toHaveValue(
      'Apartamento de prueba en Envigado',
    );
    await expect(page.getByTestId('editor-skeleton')).toBeHidden();
  });

  test('photos being processed show a placeholder, and buttons keep their icons', async ({
    page,
  }) => {
    await signInAsAdmin(page);
    await page.getByRole('link', { name: 'Nuevo apartamento' }).click();
    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Agregar fotos').setInputFiles([
      {
        name: 'grande.jpg',
        mimeType: 'image/jpeg',
        buffer: await cameraPhoto('#457b9d', 6000, 4000),
      },
    ]);
    await expect(page.getByTestId('photo-skeleton')).toBeVisible();
    await expect(page.getByTestId('photo-item')).toHaveCount(1, { timeout: 30_000 });
    await expect(page.getByTestId('photo-skeleton')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Guardar' }).locator('svg')).toHaveCount(1);
  });
});

test.describe('publishing the public site (BR-84, BR-85)', () => {
  test('saving publishes once and the dashboard says the site is updating', async ({ page }) => {
    const rebuild = await stubRebuild(page);
    const listing = await seedListing();
    await signInAsAdmin(page);
    await page.goto(`/admin/apartamento/?id=${listing.id}`);
    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Barrio o vereda').fill('Envigado Centro');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(dashboardHeading(page)).toBeVisible();
    await expect(page.getByTestId('publish-status')).toContainText('Publicando los cambios');
    await expect(page.getByRole('button', { name: 'Publicar ahora' })).toBeHidden();
    expect(rebuild.calls).toBe(1);
  });

  test('a failed publish keeps the change and offers to retry', async ({ page }) => {
    await stubRebuild(page, 'failed');
    const listing = await seedListing();
    await signInAsAdmin(page);
    await page.goto(`/admin/apartamento/?id=${listing.id}`);
    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Barrio o vereda').fill('Envigado Centro');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('#flash')).toContainText('no se pudo publicar el sitio');
    const status = page.getByTestId('publish-status');
    await expect(status).toContainText('Hay cambios que todavía no están en el sitio público.');

    const retry = await stubRebuild(page, 'triggered');
    await page.getByRole('button', { name: 'Publicar ahora' }).click();
    await expect(page.locator('#flash')).toHaveText(
      'Publicación iniciada. Los cambios aparecerán en 1–3 minutos.',
    );
    await expect(status).toContainText('Publicando los cambios');
    expect(retry.calls).toBe(1);
  });

  test('publishing during the cool-down says how long to wait', async ({ page }) => {
    await recordRebuild('throttled');
    await stubRebuild(page, { throttled: 12 });
    await signInAsAdmin(page);
    await page.getByRole('button', { name: 'Publicar ahora' }).click();
    await expect(page.locator('#flash')).toHaveText(
      'Se acaba de iniciar otra publicación. Inténtalo de nuevo en 12 s.',
    );
    await expect(page.getByRole('button', { name: 'Publicar ahora' })).toBeVisible();
  });

  test('shows when the site was last published', async ({ page }) => {
    await recordRebuild('triggered', 600);
    await signInAsAdmin(page);
    await expect(page.getByTestId('publish-status')).toContainText('Sitio publicado:');
  });

  test('deleting a listing also publishes once', async ({ page }) => {
    const rebuild = await stubRebuild(page);
    await seedListing();
    await signInAsAdmin(page);
    page.once('dialog', (d) => void d.accept());
    await page.getByRole('button', { name: 'Eliminar' }).click();
    await expect(page.locator('#flash')).toContainText('Apartamento eliminado.');
    await expect(page.getByTestId('publish-status')).toContainText('Publicando los cambios');
    expect(rebuild.calls).toBe(1);
  });
});

test('the admin panel does not opt in to page transitions', async ({ page, request }) => {
  await page.goto('/admin/');
  for (const href of await page
    .locator('link[rel="stylesheet"]')
    .evaluateAll((links) => links.map((l) => (l as HTMLLinkElement).href))) {
    expect(await (await request.get(href)).text()).not.toContain('@view-transition');
  }
});

test.describe('accessibility (WCAG 2.1 AA, axe)', () => {
  test('login, dashboard and editor have no violations', async ({ page }) => {
    await page.goto('/admin/');
    await expect(page.getByLabel('Correo electrónico')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);

    await recordRebuild('failed');
    const listing = await seedListing();
    await signInAsAdmin(page);
    await expect(page.getByRole('row', { name: /Apartamento de prueba/ })).toBeVisible();
    await expect(page.getByTestId('publish-status')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);

    await page.goto(`/admin/apartamento/?id=${listing.id}`);
    await expect(page.getByLabel('Título (español)')).toHaveValue(/Apartamento de prueba/);
    await page.getByRole('button', { name: 'Ver todo el formulario' }).click();
    await page.getByLabel('Título (español)').fill('');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.locator('[data-error-for="title.es"]')).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });
});

test.describe('listing table', () => {
  test('shows each listing tidy: place under the title, a status badge, one price per line', async ({
    page,
  }) => {
    await seedListing();
    await signInAsAdmin(page);
    const row = page.getByRole('row', { name: /Apartamento de prueba en Envigado/ });
    await expect(row.locator('[data-field="location"]')).toHaveText(/Envigado/);
    await expect(row.locator('[data-field="status"]')).toHaveAttribute('data-status', 'available');
    await expect(
      row.getByRole('link', {
        name: 'Ver «Apartamento de prueba en Envigado» en el sitio público',
      }),
    ).toBeVisible();
    expect(await accessibilityViolations(page)).toEqual([]);
  });

  test('buttons explain themselves on hover and keyboard focus; Escape hides the hint', async ({
    page,
  }) => {
    await seedListing();
    await signInAsAdmin(page);
    const row = page.getByRole('row', { name: /Apartamento de prueba en Envigado/ });
    const edit = row.getByRole('link', { name: 'Editar' });
    await expect(edit).toHaveAccessibleDescription(
      'Cambiar textos, precios, fotos y características',
    );
    const hint = row.getByRole('tooltip', { name: /Cambiar textos/ });
    await expect(hint).toBeHidden();
    await edit.hover();
    await expect(hint).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(hint).toBeHidden();

    const remove = row.getByRole('button', { name: 'Eliminar' });
    await expect(remove).toHaveAccessibleDescription(
      'Borrar el apartamento y sus fotos para siempre',
    );
    await page.mouse.move(0, 0);
    await remove.focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab'); // keyboard focus → :focus-visible
    await expect(row.getByRole('tooltip', { name: /Borrar el apartamento/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Nuevo apartamento' })).toHaveAccessibleDescription(
      'Crear un anuncio nuevo',
    );
  });
});
