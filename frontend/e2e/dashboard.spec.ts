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
      // Ignore optional localhost:4000 backend health probe or external optional OpenFreeMap tile enrichment
      if (
        text.includes('localhost:4000') ||
        text.includes('ERR_CONNECTION_REFUSED') ||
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

test.describe('Nusantara Cargo Dashboard — Full Light SaaS & P0/P1 Flows', () => {
  test('1. Desktop 1440x900: Light SaaS navbar, single 4-hub segmented control, auto-collapsing search & sticky CTA footer above the fold', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    // F8: Clean "Peta Rute" text without double-space gap, no tagline, no static 21 Tabel 3NF badge in navbar
    const nav = page.locator('header nav[aria-label="Navigasi utama"]');
    const mapLink = nav.getByRole('link', { name: 'Peta Rute' });
    await expect(mapLink).toBeVisible();
    const mapLinkText = (await mapLink.innerText()).trim();
    expect(mapLinkText).toBe('Peta Rute');

    await expect(page.locator('header')).not.toContainText(
      'Pencarian Rute & Simulasi Muatan Domestik',
    );
    await expect(page.locator('header')).not.toContainText('21 Tabel 3NF');

    // F6: Light SaaS header background (translucent white, not dark indigo)
    await expectLightWhiteSurface(page, 'header');

    // F5: No duplicate native <select> for Origin Hub; 4-hub segmented control present
    await expect(page.locator('#origin-hub-select')).toHaveCount(0);
    const originGroup = page.getByRole('group', { name: /Hub Asal Pengiriman/i });
    await expect(originGroup).toBeVisible();

    // F13: 4 popular destinations on a single clean row
    const planner = page.locator('section[aria-label="Perencana Rute Kargo"]');
    const popularLabel = planner.getByText('Tujuan populer:');
    await expect(popularLabel).toBeVisible();
    // F19: Helper caption font-size >= 12px
    const popularFontSize = await popularLabel.evaluate((el) =>
      parseFloat(getComputedStyle(el).fontSize),
    );
    expect(popularFontSize).toBeGreaterThanOrEqual(12);

    const popularChips = planner.locator('[data-testid="popular-dest-chip"]');
    await expect(popularChips).toHaveCount(4);

    // Select Origin Hub -> verify 1-line port & UN/LOCODE subtitle appears
    await originGroup.getByRole('button', { name: 'Jakarta' }).click();
    await expect(planner).toContainText('IDJKT');
    await expect(planner).toContainText('Tanjung Priok');

    // Select Destination -> verify active route auto-collapses search bar (F7)
    await popularChips.filter({ hasText: 'Makassar' }).click();

    const collapsedBar = planner.getByTestId('collapsed-route-bar');
    await expect(collapsedBar).toBeVisible();
    await expect(collapsedBar).toContainText('IDJKT');
    await expect(collapsedBar).toContainText('Makassar');

    // F19: Primary KPI label ("Estimasi Biaya") rendered at >= 12px
    const kpiLabel = planner.getByText('Estimasi Biaya').first();
    await expect(kpiLabel).toBeVisible();
    const kpiFontSize = await kpiLabel.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(kpiFontSize).toBeGreaterThanOrEqual(12);

    // F1: Primary 3D Cargo Visualizer CTA and compact Detail 21 Tabel trigger visible above the 1440x900 fold
    const ctaLink = planner.getByRole('link', { name: /Simulasi Muatan di 3D Cargo Visualizer/i });
    const detailBtn = planner.getByRole('button', { name: /Detail 21 Tabel/i });
    await expect(ctaLink).toBeVisible();
    await expect(detailBtn).toBeVisible();

    const ctaBox = await ctaLink.boundingBox();
    const detailBox = await detailBtn.boundingBox();
    expect(ctaBox).not.toBeNull();
    expect(detailBox).not.toBeNull();
    expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(900);
    expect(detailBox!.y + detailBox!.height).toBeLessThanOrEqual(900);

    // F7: Clicking "Ubah" expands the search form inline and allows switching Origin Hub cleanly without premature blur-collapse
    await collapsedBar.getByRole('button', { name: /Ubah/i }).click();
    await expect(page.getByRole('combobox', { name: /Kota Tujuan/i })).toBeVisible();
    await planner.getByRole('group', { name: /Hub Asal Pengiriman/i }).getByRole('button', { name: 'Surabaya' }).click();
    await expect(collapsedBar).toBeVisible();
    await expect(collapsedBar).toContainText('IDSUB');
    await expect(collapsedBar).toContainText('Makassar');

    expect(errors).toEqual([]);
  });

  test('2. Keyboard accessibility, DOM focus order, roving map tabindex, "/" shortcut, radiogroup carriers & focus restoration', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?origin=IDJKT&dest=Makassar');

    // Wait for dynamic map region to mount, then verify Route Planner precedes Map in DOM order (F2)
    await expect(page.locator('#interactive-map-region')).toBeVisible();
    const domOrderOk = await page.evaluate(() => {
      const planner = document.getElementById('route-planner-panel');
      const mapRegion = document.getElementById('interactive-map-region');
      if (!planner || !mapRegion) return false;
      return Boolean(planner.compareDocumentPosition(mapRegion) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(domOrderOk).toBe(true);

    // F2: Roving tabindex on the 27 hub pins -> exactly 1 pin has tabindex="0", rest have tabindex="-1"
    await expect(page.locator('button.nc-vector-marker')).toHaveCount(27);
    const tabbablePins = await page.evaluate(() => {
      const pins = Array.from(document.querySelectorAll<HTMLButtonElement>('button.nc-vector-marker'));
      return {
        total: pins.length,
        tabZero: pins.filter((p) => p.tabIndex === 0).length,
        tabMinusOne: pins.filter((p) => p.tabIndex === -1).length,
      };
    });
    expect(tabbablePins).toEqual({ total: 27, tabZero: 1, tabMinusOne: 26 });

    // Arrow key navigation moves roving tabindex across hub pins
    const firstPin = page.locator('button.nc-vector-marker[tabindex="0"]').first();
    await firstPin.focus();
    const firstLabel = await firstPin.getAttribute('aria-label');
    await page.keyboard.press('ArrowRight');
    const secondLabel = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    expect(secondLabel).toBeTruthy();
    expect(secondLabel).not.toBe(firstLabel);

    // F10: Carrier list uses role="radiogroup" & role="radio" with ArrowDown/ArrowUp and natural Bahasa Indonesia aria-label (no "hr")
    const radiogroup = page.getByRole('radiogroup', { name: /Pilihan carrier dan moda/i });
    await expect(radiogroup).toBeVisible();
    const radios = radiogroup.getByRole('radio');
    await expect(radios).toHaveCount(3);

    const firstRadio = radios.nth(0);
    await expect(firstRadio).toHaveAttribute('aria-checked', 'true');
    const radioLabel = (await firstRadio.getAttribute('aria-label')) ?? '';
    expect(radioLabel).toMatch(/\d+–\d+ hari/);
    expect(radioLabel).not.toMatch(/\bhr\b/i);

    await firstRadio.focus();
    await page.keyboard.press('ArrowDown');
    await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('ArrowUp');
    await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

    // F14: Admin popover closes on outside click & Escape and restores focus to trigger
    const adminBtn = page.getByRole('button', { name: /Akses Admin/i });
    await adminBtn.click();
    const adminDialog = page.getByRole('dialog', { name: /Informasi Akses Admin/i });
    await expect(adminDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(adminDialog).toBeHidden();
    await expect(adminBtn).toBeFocused();

    await adminBtn.click();
    await expect(adminDialog).toBeVisible();
    await page.mouse.click(20, 200);
    await expect(adminDialog).toBeHidden();

    // F14: 21-table details drawer moves focus inside on open and restores focus to trigger on Escape
    const detailBtn = page.getByRole('button', { name: /Detail 21 Tabel/i });
    await detailBtn.click();
    const drawer = page.getByRole('dialog', { name: /Detail Infrastruktur dan Standar 21 Tabel/i });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await expect(detailBtn).toBeFocused();

    // F16: "/" shortcut expands collapsed route bar and focuses Destination combobox
    await page.keyboard.press('/');
    const destCombobox = page.getByRole('combobox', { name: /Kota Tujuan/i });
    await expect(destCombobox).toBeVisible();
    await expect(destCombobox).toBeFocused();

    expect(errors).toEqual([]);
  });

  test('3. Destination blur validation, unified Lead Time, Min. kg KPI badge & weight edge cases', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const planner = page.locator('section[aria-label="Perencana Rute Kargo"]');
    await planner.getByRole('group', { name: /Hub Asal Pengiriman/i }).getByRole('button', { name: 'Jakarta' }).click();

    // F3: Invalid destination on blur shows inline alert and clears tariff estimate
    const destInput = page.getByRole('combobox', { name: /Kota Tujuan/i });
    await destInput.fill('KotaFiktif999');
    await destInput.blur();

    const alert = planner.getByRole('alert');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('KotaFiktif999');
    await expect(planner.getByText('Estimasi Biaya')).toHaveCount(0);

    // F3: Exact case-insensitive destination auto-commits on blur
    await destInput.fill('makassar');
    await destInput.blur();

    await expect(planner.getByRole('alert')).toHaveCount(0);
    await expect(planner.getByTestId('collapsed-route-bar')).toContainText('Makassar');

    // F11: Unified lead-time formatting (en-dash + "hari", never "HARI" or "hr")
    const plannerText = await planner.innerText();
    expect(plannerText).toContain('5–7 hari');
    expect(plannerText).not.toMatch(/\b\d+-\d+\s+HARI\b/);
    expect(plannerText).not.toMatch(/\b\d+-\d+\s+hr\b/);

    // F12: Exactly 4 weight presets (50 kg, 150 kg, 500 kg, 1 ton)
    const weightPresets = planner.locator('[data-testid="weight-preset-chip"]');
    await expect(weightPresets).toHaveCount(4);

    // F11: Min. kg badge appears right beside Estimasi Biaya when weight < minWeightKg (50 kg < 100 kg)
    await weightPresets.filter({ hasText: /^50 kg$/ }).click();
    const minBadge = planner.getByTestId('kpi-min-weight-badge');
    await expect(minBadge).toBeVisible();
    await expect(minBadge).toContainText('Min. 100 kg');

    // F12: Inline helper notice when numeric weight > 5,000 kg (slider cap)
    const weightNumber = page.locator('#cargo-weight-number');
    await weightNumber.fill('8000');
    await weightNumber.blur();
    const notice = planner.getByTestId('weight-range-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toContainText('5.000 kg');

    // Out-of-range weight (> 30,000 kg) clamps with explicit notice
    await weightNumber.fill('45000');
    await weightNumber.blur();
    await expect(weightNumber).toHaveValue('30000');
    await expect(notice).toContainText('30.000 kg');

    expect(errors).toEqual([]);
  });

  test('4. Bidirectional URL sync, reload persistence, corridor switch reset & 21-table visualizer deep-link', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const planner = page.locator('section[aria-label="Perencana Rute Kargo"]');
    await planner.getByRole('group', { name: /Hub Asal Pengiriman/i }).getByRole('button', { name: 'Jakarta' }).click();
    await planner.locator('[data-testid="popular-dest-chip"]').filter({ hasText: 'Makassar' }).click();

    // Change weight to 500 kg, sort to fastest, and pick second carrier option
    await planner.locator('[data-testid="weight-preset-chip"]').filter({ hasText: '500 kg' }).click();
    await planner.getByRole('button', { name: 'Tercepat' }).click();
    const secondRadio = planner.getByRole('radiogroup', { name: /Pilihan carrier dan moda/i }).getByRole('radio').nth(1);
    await secondRadio.click();

    await expect.poll(() => new URL(page.url()).searchParams.get('origin')).toBe('IDJKT');
    await expect.poll(() => new URL(page.url()).searchParams.get('dest')).toBe('Makassar');
    await expect.poll(() => new URL(page.url()).searchParams.get('weight')).toBe('500');
    await expect.poll(() => new URL(page.url()).searchParams.get('sort')).toBe('fastest');
    const selectedRecordParam = new URL(page.url()).searchParams.get('record');
    expect(selectedRecordParam).toBeTruthy();

    // Reload and verify full hydration
    await page.reload();
    await expect(planner.getByTestId('collapsed-route-bar')).toContainText('Makassar');
    await expect(page.locator('#cargo-weight-number')).toHaveValue('500');
    await expect(planner.getByRole('button', { name: 'Tercepat' })).toHaveAttribute('aria-pressed', 'true');
    await expect(
      planner.getByRole('radiogroup', { name: /Pilihan carrier dan moda/i }).getByRole('radio').nth(1),
    ).toHaveAttribute('aria-checked', 'true');

    // F18: Switching corridor resets stale record ID
    await planner.getByTestId('collapsed-route-bar').getByRole('button', { name: /Ubah/i }).click();
    const destInput = page.getByRole('combobox', { name: /Kota Tujuan/i });
    await destInput.fill('Medan');
    await destInput.blur();
    await expect.poll(() => new URL(page.url()).searchParams.get('dest')).toBe('Medan');
    await expect
      .poll(() => new URL(page.url()).searchParams.get('record'))
      .not.toBe(selectedRecordParam);

    // F15: Open 21-table details drawer -> verify split warehouses, glosses, provenance footer, and clickable Equipment Spec deep-link
    await planner.getByRole('button', { name: /Detail 21 Tabel/i }).click();
    const drawer = page.getByRole('dialog', { name: /Detail Infrastruktur dan Standar 21 Tabel/i });
    await expect(drawer).toBeVisible();
    await expect(drawer).toContainText('Gudang Asal');
    await expect(drawer).toContainText('Gudang Tujuan');
    await expect(drawer).toContainText('UN/LOCODE');
    await expect(drawer).toContainText('21 Tabel 3NF');

    // Click 40ft Dry Container (S02) equipment spec link
    const specLink = drawer.getByRole('link', { name: /40ft Dry Container/i });
    await expect(specLink).toBeVisible();
    const href = await specLink.getAttribute('href');
    expect(href).toContain('/cargo-visualizer?');
    expect(href).toContain('spec=S02');

    await specLink.click();
    await page.waitForURL(/\/cargo-visualizer\?.*spec=S02/);
    await expect(page.getByRole('heading', { name: /3D Cargo Load Visualizer/i })).toBeVisible();
    await expect(page.locator('section').first()).toContainText('40ft Dry Container');

    // Verify shared Light SaaS navbar renders cleanly on /cargo-visualizer too
    await expectLightWhiteSurface(page, 'header');

    expect(errors).toEqual([]);
  });

  test('5. Mobile 390x844: single thumb-zone trigger, 44x44px tap targets, labeled Tampilan popover, hidden midpoint stamp & zero pin-pill overlap', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?origin=IDJKT&dest=Makassar');

    // F9: Zero duplicate top "^ Tarif" button; single thumb-zone bottom peek trigger visible
    await expect(page.getByRole('button', { name: /^Tarif$/i })).toHaveCount(0);
    const bottomTrigger = page.getByRole('button', { name: /Lihat Tarif/i });
    await expect(bottomTrigger).toBeVisible();
    const bottomBox = await bottomTrigger.boundingBox();
    expect(bottomBox!.height).toBeGreaterThanOrEqual(44);

    // F9: Labeled "Tampilan" map controls popover (>= 44px height)
    const tampilanBtn = page.getByRole('button', { name: /Tampilan peta/i });
    await expect(tampilanBtn).toBeVisible();
    await expect(tampilanBtn).toContainText('Tampilan');
    const tampilanBox = await tampilanBtn.boundingBox();
    expect(tampilanBox!.height).toBeGreaterThanOrEqual(44);

    await tampilanBtn.click();
    const mapPopover = page.getByRole('dialog', { name: /Pengaturan tampilan peta/i });
    await expect(mapPopover).toBeVisible();
    await expect(mapPopover).toContainText('Mode Perspektif');
    await expect(mapPopover).toContainText('Jaringan Rute');
    await expect(mapPopover).toContainText('Reset Nusantara');
    await expect(mapPopover).toContainText('Legenda Peta');
    await page.keyboard.press('Escape');
    await expect(mapPopover).toBeHidden();

    // F9: Mobile zoom controls >= 44x44px
    const zoomInBox = await page.getByRole('button', { name: 'Perbesar peta' }).boundingBox();
    expect(zoomInBox!.width).toBeGreaterThanOrEqual(44);
    expect(zoomInBox!.height).toBeGreaterThanOrEqual(44);

    // F9: Midpoint corridor stamp hidden on < 640px
    await expect(page.getByTestId('map-midpoint-stamp')).toHaveCount(0);

    // F9: Zero pin-pill overlap for endpoint pills against hub pin cores
    await expect(page.getByTestId('map-origin-pill')).toBeVisible();
    await expect(page.getByTestId('map-dest-pill')).toBeVisible();
    const overlapCheck = await page.evaluate(() => {
      const pills = Array.from(
        document.querySelectorAll<HTMLElement>('[data-testid="map-origin-pill"], [data-testid="map-dest-pill"]'),
      ).map((el) => el.getBoundingClientRect());
      const pins = Array.from(document.querySelectorAll<HTMLElement>('button.nc-vector-marker')).map(
        (el) => {
          const r = el.getBoundingClientRect();
          // Core visual pin center box (16x16px around center)
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          return { left: cx - 8, right: cx + 8, top: cy - 8, bottom: cy + 8, label: el.getAttribute('aria-label') };
        },
      );
      const collisions: string[] = [];
      for (const pill of pills) {
        for (const pin of pins) {
          const intersects =
            pill.left < pin.right &&
            pill.right > pin.left &&
            pill.top < pin.bottom &&
            pill.bottom > pin.top;
          if (intersects) collisions.push(pin.label ?? 'pin');
        }
      }
      return collisions;
    });
    expect(overlapCheck).toEqual([]);

    // F9: Opening bottom sheet shows 1 drag handle + 1 close button (no competing "Lihat Peta" button)
    await bottomTrigger.click();
    const sheet = page.locator('section[aria-label="Perencana Rute Kargo"]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: /Lihat Peta/i })).toHaveCount(0);
    const dragHandle = sheet.getByRole('button', { name: /Tarik turun untuk menutup lembar rute/i });
    const closeBtn = sheet.getByRole('button', { name: 'Tutup panel rute' });
    await expect(dragHandle).toBeVisible();
    await expect(closeBtn).toBeVisible();
    expect((await dragHandle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await closeBtn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect((await closeBtn.boundingBox())!.width).toBeGreaterThanOrEqual(44);

    // Mobile Admin button in navbar >= 44x44px and fits cleanly inside 390px viewport (no horizontal clip)
    const mobileAdminBox = await page.getByRole('button', { name: /Akses Admin/i }).boundingBox();
    expect(mobileAdminBox!.width).toBeGreaterThanOrEqual(44);
    expect(mobileAdminBox!.height).toBeGreaterThanOrEqual(44);
    expect(mobileAdminBox!.x + mobileAdminBox!.width).toBeLessThanOrEqual(390);

    expect(errors).toEqual([]);
  });
});
