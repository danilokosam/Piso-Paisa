import { expect, type Locator, type Page } from '@playwright/test';
import type { FilterSection } from '../../src/presentation/filter-ui';

/**
 * Catalog filter panel helpers. Wide screens show the panel as a sidebar; phones and tablets
 * open it as a sheet from the "Filtros" button. Most controls live in collapsible sections.
 */

const sheet = (page: Page) => page.locator('#filter-sheet');

/** Opens the filters sheet when the layout uses one (phones, tablets); no-op on desktop. */
export async function openFilters(page: Page): Promise<void> {
  const opener = page.locator('#open-filters');
  if (await opener.isVisible()) {
    if (!(await sheet(page).evaluate((d) => (d as HTMLDialogElement).open))) await opener.click();
    await expect(sheet(page)).toBeVisible();
  }
}

/** Closes the sheet if it is open (to reach the results behind it). */
export async function closeFilters(page: Page): Promise<void> {
  if (await sheet(page).evaluate((d) => (d as HTMLDialogElement).open)) {
    await sheet(page).locator('[data-sheet-close]').click();
    await expect(sheet(page)).toBeHidden();
  }
}

/** Opens the filters (if needed) and the given section; returns the section. */
export async function filterSection(page: Page, id: FilterSection): Promise<Locator> {
  await openFilters(page);
  const section = page.locator(`details[data-section="${id}"]`);
  if (!(await section.evaluate((d) => (d as HTMLDetailsElement).open))) {
    await section.locator('summary').click();
  }
  await expect(section).toHaveAttribute('open', '');
  return section;
}

/** Clicks the visible pill (the label) around a visually hidden radio, like a person does. */
async function pick(radio: Locator): Promise<void> {
  await radio.locator('xpath=ancestor::label[1]').click();
  await expect(radio).toBeChecked();
}

/** The operation pills ("Todos", "Venta", "Arriendo" / "Any", "For sale", "For rent"). */
export async function chooseOperation(page: Page, name: string): Promise<void> {
  await openFilters(page);
  await pick(page.locator('#filters').getByRole('radio', { name, exact: true }));
}

/** A minimum-rooms pill, e.g. group "Habitaciones (mín.)", value "3+". */
export async function chooseMinimum(page: Page, group: string, value: string): Promise<void> {
  const section = await filterSection(page, 'space');
  await pick(section.getByRole('group', { name: group }).getByRole('radio', { name: value }));
}

/** The free-text search box (in the "¿Dónde?" section). */
export async function searchBox(page: Page, name = 'Buscar por barrio, municipio o título') {
  const section = await filterSection(page, 'where');
  return section.getByLabel(name);
}
