import { expect, test, type Page } from '@playwright/test';

function attachConsoleGuards(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (err) => {
    errors.push(`pageerror: ${err.message}`);
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text();
      const loc = msg.location()?.url ?? '';
      // Ignore optional backend API probes when backend is offline, or optional OpenFreeMap tile enrichment
      if (
        text.includes('localhost:4000') ||
        text.includes('ERR_CONNECTION_REFUSED') ||
        loc.includes('/api/') ||
        loc.includes('openfreemap.org')
      ) {
        return;
      }
      errors.push(`console.error: ${text}${loc ? ` (${loc})` : ''}`);
    }
  });
  return errors;
}

async function expectLightWhiteSurface(page: Page, selector: string) {
  const rgb = await page.locator(selector).evaluate((el) => {
    const bg = getComputedStyle(el).backgroundColor;
    const canvas = document.createElement('canvas');
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { r: 0, g: 0, b: 0, bg };
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return { r, g, b, bg };
  });
  expect(rgb.r, `Expected light white surface for ${selector}, got ${rgb.bg}`).toBeGreaterThanOrEqual(245);
  expect(rgb.g, `Expected light white surface for ${selector}, got ${rgb.bg}`).toBeGreaterThanOrEqual(245);
  expect(rgb.b, `Expected light white surface for ${selector}, got ${rgb.bg}`).toBeGreaterThanOrEqual(245);
}

test.describe('Nusantara Cargo — Stage 1 (Pilih Rute) & Stage 2 Handoff', () => {
  test('1. Desktop 1440x900: Light SaaS 2-step navbar, 4-hub selector, popular destinations, active route summary & Stage 2 CTA', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // Light SaaS header with 2-step progress indicator
    await expectLightWhiteSurface(page, 'header');
    const nav = page.locator('header nav[aria-label="Tahapan pengiriman"]');
    await expect(nav).toBeVisible();
    await expect(nav.getByText('Pilih Rute')).toBeVisible();

    // 4-hub segmented control & 4 popular destination chips
    const planner = page.locator('section[aria-label="Pilih rute pengiriman"]');
    const originGroup = planner.getByRole('group', { name: 'Asal' });
    await expect(originGroup).toBeVisible();

    const popularLabel = planner.getByText('Tujuan populer');
    await expect(popularLabel).toBeVisible();
    const popularFontSize = await popularLabel.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    expect(popularFontSize).toBeGreaterThanOrEqual(12);

    const popularChips = planner.locator('[data-testid="popular-dest-chip"]');
    await expect(popularChips).toHaveCount(4);

    // Select Origin Hub -> verify hub name appears
    await originGroup.getByRole('button', { name: 'Jakarta' }).click();
    await expect(planner).toContainText('Tanjung Priok');

    // Select Destination -> active route collapses search bar into calm summary card
    await popularChips.filter({ hasText: 'Makassar' }).click();

    const summaryCard = planner.getByTestId('active-route-summary');
    await expect(summaryCard).toBeVisible();
    await expect(summaryCard).toContainText('Jakarta');
    await expect(summaryCard).toContainText('Makassar');
    await expect(summaryCard).toContainText('Tarif mulai');
    await expect(summaryCard).toContainText('Estimasi tiba');

    // Primary CTA to Stage 2 visible above the fold
    const ctaLink = summaryCard.getByRole('link', { name: /Atur Muatan & Cek Harga/i });
    await expect(ctaLink).toBeVisible();
    const ctaBox = await ctaLink.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(900);

    // Clicking "Ubah" expands the search form inline
    await summaryCard.getByRole('button', { name: /Ubah/i }).click();
    await expect(page.getByRole('combobox', { name: /Tujuan/i })).toBeVisible();
    await planner.getByRole('group', { name: 'Asal' }).getByRole('button', { name: 'Surabaya' }).click();
    await expect(planner).toContainText('Tanjung Perak');

    expect(errors).toEqual([]);
  });

  test('2. Keyboard accessibility: destination blur validation, "/" shortcut & Stage 2 URL deep-link handoff', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const planner = page.locator('section[aria-label="Pilih rute pengiriman"]');
    await planner.getByRole('group', { name: 'Asal' }).getByRole('button', { name: 'Jakarta' }).click();

    // Invalid destination on blur shows inline alert
    const destInput = page.getByRole('combobox', { name: /Tujuan/i });
    await destInput.fill('KotaFiktif999');
    await destInput.blur();
    const alert = planner.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('KotaFiktif999');

    // Exact case-insensitive destination auto-commits on blur
    await destInput.fill('medan');
    await destInput.blur();
    await expect(planner.getByRole('alert')).toHaveCount(0);
    await expect(planner.getByTestId('active-route-summary')).toContainText('Medan');

    // Legacy /cargo-visualizer?record=...&spec=S02 deep-link works with new Stage 2 UI
    await page.goto('/cargo-visualizer?origin=IDJKT&dest=Medan&spec=S02');
    await expect(page.getByRole('heading', { name: /Jakarta → Medan/i })).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Pilihan Equipment Spec' }).getByRole('button', {
        name: '40ft',
        exact: true,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expectLightWhiteSurface(page, 'header');

    expect(errors).toEqual([]);
  });

  test('3. Mobile 390x844: compact top bar, bottom peek card & 44px touch targets', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?origin=IDJKT&dest=Makassar');

    // Mobile top bar trigger >= 44px height
    const topTrigger = page.getByRole('button', { name: /Pilih rute pengiriman/i });
    await expect(topTrigger).toBeVisible();
    const topBox = await topTrigger.boundingBox();
    expect(topBox!.height).toBeGreaterThanOrEqual(44);

    // Bottom peek summary card shows route summary
    const peekCard = page.locator('section[aria-label="Ringkasan rute seluler"]');
    await expect(peekCard).toBeVisible();

    // No horizontal overflow at 390px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    expect(errors).toEqual([]);
  });
});
