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

async function expectSingleRowEquipmentHeader(page: Page, viewportWidth: number) {
  const group = page.getByRole('group', { name: 'Pilihan Equipment Spec' });
  await expect(group).toBeVisible();

  const layout = await group.evaluate((el) => {
    const parent = el.parentElement;
    if (!parent) return null;
    const buttons = Array.from(el.querySelectorAll('button'));
    const parentRect = parent.getBoundingClientRect();
    const buttonRects = buttons.map((b) => ({
      text: b.textContent?.trim() ?? '',
      top: Math.round(b.getBoundingClientRect().top),
      bottom: Math.round(b.getBoundingClientRect().bottom),
      left: Math.round(b.getBoundingClientRect().left),
      right: Math.round(b.getBoundingClientRect().right),
    }));
    const uniqueTops = new Set(buttonRects.map((r) => r.top));
    // Check sibling dimension label stays on the same horizontal row
    const dimSpan = parent.querySelector('span[title]') as HTMLElement | null;
    const dimRect = dimSpan?.getBoundingClientRect() ?? null;
    return {
      buttonCount: buttons.length,
      uniqueTops: uniqueTops.size,
      buttonRects,
      dimTop: dimRect ? Math.round(dimRect.top) : null,
      dimBottom: dimRect ? Math.round(dimRect.bottom) : null,
      dimRight: dimRect ? Math.round(dimRect.right) : null,
      parentRight: Math.round(parentRect.right),
      parentHeight: Math.round(parentRect.height),
    };
  });

  expect(layout, `Missing equipment header layout at ${viewportWidth}px`).not.toBeNull();
  expect(
    layout!.uniqueTops,
    `Expected single-row equipment buttons at ${viewportWidth}px, got tops: ${JSON.stringify(layout!.buttonRects)}`,
  ).toBe(1);
  if (layout!.dimTop !== null && layout!.dimBottom !== null) {
    const firstBtn = layout!.buttonRects[0];
    // Vertical centers should match closely (single horizontal row)
    const btnMid = (firstBtn.top + firstBtn.bottom) / 2;
    const dimMid = (layout!.dimTop + layout!.dimBottom) / 2;
    expect(
      Math.abs(btnMid - dimMid),
      `Expected dimension label on same row as buttons at ${viewportWidth}px`,
    ).toBeLessThanOrEqual(10);
    expect(
      layout!.dimRight,
      `Expected dimension label not to overflow header container at ${viewportWidth}px`,
    ).toBeLessThanOrEqual(layout!.parentRight + 2);
  }
}

test.describe('Stage 2: Muatan & Harga (/cargo-visualizer)', () => {
  test('1. Route Guard shows empty state and CTA back to / without valid origin & dest', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });

    // No query params
    await page.goto('/cargo-visualizer');
    await expect(page.getByRole('heading', { name: 'Pilih rute terlebih dahulu' })).toBeVisible();
    const backCta = page.getByRole('link', { name: 'Pilih Rute di Peta' });
    await expect(backCta).toBeVisible();
    await expect(backCta).toHaveAttribute('href', '/');

    // Invalid query params
    await page.goto('/cargo-visualizer?origin=INVALID&dest=KotaFiktif');
    await expect(page.getByRole('heading', { name: 'Pilih rute terlebih dahulu' })).toBeVisible();
    await backCta.click();
    await page.waitForURL(/\/$/);

    expect(errors).toEqual([]);
  });

  test('2. Stage 1 → Stage 2 journey (Jakarta → Medan): Cepat (kg) at 500 kg, live tariff, 4-col telemetry, panel order & single-row 3D header (1280px & 1440px)', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    const planner = page.locator('section[aria-label="Pilih rute pengiriman"]');
    await planner.getByRole('group', { name: 'Asal' }).getByRole('button', { name: 'Jakarta' }).click();
    await planner.locator('[data-testid="popular-dest-chip"]').filter({ hasText: 'Medan' }).click();

    const ctaLink = planner.getByRole('link', { name: /Atur Muatan & Cek Harga/i });
    await expect(ctaLink).toBeVisible();
    await ctaLink.click();

    await page.waitForURL(/\/cargo-visualizer\?.*origin=IDJKT.*dest=Medan/);
    await expect(page.getByRole('heading', { name: /Jakarta → Medan/i })).toBeVisible();

    // Lands in Cepat (kg) tab at 500 kg
    const quickTab = page.getByRole('tab', { name: 'Cepat (kg)' });
    await expect(quickTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#quick-weight-input')).toHaveValue('500');

    // Fit status pill & live Tariff Estimate (LOG-0188: 500 * Rp 3.400 = Rp 1.700.000)
    await expect(page.getByText(/Muat aman · 500 kg/i)).toBeVisible();
    const rightPanel = page.locator('aside');
    await expect(rightPanel).toContainText('Rp 1.700.000');

    // 4-column telemetry strip labels
    const leftStage = page.locator('main section').first();
    for (const label of ['Berat Muatan', 'Ruang Terpakai', 'Isi 3D', 'Keseimbangan']) {
      await expect(leftStage.getByText(label)).toBeVisible();
    }
    await expect(leftStage.getByText('Simulasi otomatis')).toBeVisible();

    // Right-column DOM ordering: Muatan -> Layanan -> sticky Estimasi Biaya
    const orderOk = await page.evaluate(() => {
      const aside = document.querySelector('aside');
      if (!aside) return false;
      const muatan = document.getElementById('section-muatan-heading');
      const layanan = document.getElementById('section-layanan-heading');
      const estimasi = Array.from(aside.querySelectorAll('span')).find(
        (s) => s.textContent?.trim() === 'Estimasi Biaya' && getComputedStyle(s.parentElement!.parentElement!).display !== 'none',
      );
      if (!muatan || !layanan || !estimasi) return false;
      const mBeforeL = Boolean(muatan.compareDocumentPosition(layanan) & Node.DOCUMENT_POSITION_FOLLOWING);
      const lBeforeE = Boolean(layanan.compareDocumentPosition(estimasi) & Node.DOCUMENT_POSITION_FOLLOWING);
      return mBeforeL && lBeforeE;
    });
    expect(orderOk).toBe(true);

    // Verify sticky desktop footer inside right panel
    const footerPosition = await page.evaluate(() => {
      for (const el of document.querySelectorAll('aside > div > div')) {
        if (el.textContent?.includes('Estimasi Biaya') && getComputedStyle(el).display !== 'none') {
          return getComputedStyle(el).position;
        }
      }
      return 'unknown';
    });
    expect(footerPosition).toBe('sticky');

    // Single-row desktop 3D header at 1440px and 1280px
    await expectSingleRowEquipmentHeader(page, 1440);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectSingleRowEquipmentHeader(page, 1280);

    expect(errors).toEqual([]);
  });

  test('3. Transport Mode switch (Jakarta → Makassar → Udara): 4 Air ULDs, air weights & Semua tipe cross-mode note', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/cargo-visualizer?origin=IDJKT&dest=Makassar');

    const equipGroup = page.getByRole('group', { name: 'Pilihan Equipment Spec' });
    // Initially sea mode: 4 sea containers
    await expect(equipGroup.getByRole('button', { name: '20ft' })).toBeVisible();
    await expect(equipGroup.getByRole('button', { name: '40ft', exact: true })).toBeVisible();
    await expect(equipGroup.getByRole('button', { name: '40ft HC' })).toBeVisible();
    await expect(equipGroup.getByRole('button', { name: '45ft HC' })).toBeVisible();

    // Switch carrier to Udara (LOG-0211)
    const layananGroup = page.getByRole('radiogroup', { name: 'Pilihan carrier dan moda' });
    await layananGroup.getByRole('radio', { name: /Udara/i }).click();

    // 3D header auto-filters to 4 Air ULDs
    for (const uld of ['LD3-45', 'LD2', 'LD3 (AKE)', 'LD1 (AKC)']) {
      await expect(equipGroup.getByRole('button', { name: uld, exact: true })).toBeVisible();
    }
    await expect(equipGroup.getByRole('button', { name: '20ft' })).toHaveCount(0);

    // Quick chips adapt to air weights
    const chipGroup = page.getByRole('group', { name: 'Pilihan cepat berat muatan' });
    for (const label of ['20 kg', '100 kg', '300 kg', '800 kg', '1,2 ton']) {
      await expect(chipGroup.getByRole('button', { name: label, exact: true })).toBeVisible();
    }

    // Slider max reflects Air ULD payload (< 2000 kg)
    const sliderLabelText = await page.locator('#quick-weight-slider').locator('..').innerText();
    expect(sliderLabelText).toMatch(/1\.\d{3} kg/);

    // Open "Semua tipe" and pick incompatible Sea Container (20ft)
    await equipGroup.getByRole('button', { name: 'Semua tipe' }).click();
    const allStrip = page.locator('#equipment-all-types-strip');
    await expect(allStrip).toBeVisible();
    await allStrip.getByRole('button', { name: /20ft/i }).click();

    // Cross-mode simulation note appears
    const simNote = page.getByRole('status');
    await expect(simNote).toBeVisible();
    await expect(simNote).toContainText('Simulasi ruang');
    await expect(simNote).toContainText('umumnya digunakan untuk moda Laut & Darat');

    // Return to Air ULD via action link in note
    await simNote.getByRole('button', { name: /Kembali ke Air ULD/i }).click();
    await expect(simNote).toHaveCount(0);
    await expect(equipGroup.getByRole('button', { name: 'LD3-45' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(errors).toEqual([]);
  });

  test('4. Cepat (kg) edge cases: blur clamping, min_weight_kg notice, overweight 1-click upgrade, slider & quick chips', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/cargo-visualizer?origin=IDJKT&dest=Medan');

    const weightInput = page.locator('#quick-weight-input');
    const rightPanel = page.locator('aside');
    await expect(page.getByRole('heading', { name: /Jakarta → Medan/i })).toBeVisible();
    await expect(weightInput).toHaveValue('500');

    // Empty blur clamps to 1
    await weightInput.click();
    await weightInput.fill('');
    await expect(weightInput).toHaveValue('');
    await weightInput.blur();
    await expect(weightInput).toHaveValue('1');

    // 0 blur clamps to 1
    await weightInput.click();
    await weightInput.fill('0');
    await expect(weightInput).toHaveValue('0');
    await weightInput.blur();
    await expect(weightInput).toHaveValue('1');

    // 45000 blur clamps to 30000
    await weightInput.click();
    await weightInput.fill('45000');
    await weightInput.blur();
    await expect(weightInput).toHaveValue('30000');

    // min_weight_kg Amber Ochre notice: 30 kg on 100 kg minimum sea route (LOG-0188: Rp 3.400/kg -> Rp 340.000)
    await weightInput.fill('30');
    await weightInput.blur();
    await expect(weightInput).toHaveValue('30');
    const minNotice = rightPanel.getByText('Tarif minimum layanan ini berlaku mulai 100 kg.');
    await expect(minNotice).toBeVisible();
    const minColor = await minNotice.evaluate((el) => getComputedStyle(el).color);
    // Amber Ochre #925c08 -> rgb(146, 92, 8)
    expect(minColor).toBe('rgb(146, 92, 8)');
    await expect(rightPanel).toContainText('Rp 340.000');

    // Quick chip updates weight & price
    const chipGroup = page.getByRole('group', { name: 'Pilihan cepat berat muatan' });
    await chipGroup.getByRole('button', { name: '1 ton', exact: true }).click();
    await expect(weightInput).toHaveValue('1000');
    await expect(chipGroup.getByRole('button', { name: '1 ton', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(rightPanel).toContainText('Rp 3.400.000');

    // Piecewise slider moves weight smoothly
    const slider = page.locator('#quick-weight-slider');
    await slider.fill('700');
    await slider.dispatchEvent('input');
    const afterSliderVal = Number(await weightInput.inputValue());
    expect(afterSliderVal).toBeGreaterThanOrEqual(5000);

    // Overweight (26000 kg on 20ft) triggers warning + working 1-click upgrade to 40ft Dry Container
    await weightInput.fill('26000');
    await weightInput.blur();
    await expect(page.getByText(/Melebihi batas berat/i)).toBeVisible();
    const upgradeBtn = page.getByRole('button', { name: /Pindah ke 40ft Dry Container/i }).first();
    await expect(upgradeBtn).toBeVisible();
    await upgradeBtn.click();

    await expect(
      page.getByRole('group', { name: 'Pilihan Equipment Spec' }).getByRole('button', {
        name: '40ft',
        exact: true,
      }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText(/Muat aman · 26\.000 kg/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('5. Detail Barang end-to-end: custom item, preset edit/reset, round-trip sync, clear to 0 & oversized overflow upgrade', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/cargo-visualizer?origin=IDJKT&dest=Medan');

    const rightPanel = page.locator('aside');

    // Switch to Detail Barang
    await page.getByRole('tab', { name: 'Detail Barang' }).click();
    await expect(page.getByRole('tab', { name: 'Detail Barang' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // Add a custom cargo item (name, weight, P x L x T cm, 3D shape)
    await rightPanel.getByRole('button', { name: /Barang Custom/i }).click();
    const addForm = rightPanel.getByRole('form', { name: 'Tambah barang custom' });
    await expect(addForm).toBeVisible();
    await addForm.locator('#cargo-editor-name').fill('Mesin Kopi Espresso');
    await addForm.locator('#cargo-editor-weight').fill('75');
    await addForm.locator('#cargo-editor-qty').fill('2');
    await addForm.locator('#cargo-editor-l').fill('110');
    await addForm.locator('#cargo-editor-w').fill('80');
    await addForm.locator('#cargo-editor-h').fill('90');
    await addForm
      .getByRole('group', { name: 'Pilih bentuk visual 3D' })
      .getByRole('button', { name: /Peti Kayu/i })
      .click();
    await addForm.getByRole('button', { name: 'Simpan' }).click();

    await expect(addForm).toHaveCount(0);
    await expect(rightPanel).toContainText('Mesin Kopi Espresso');
    await expect(rightPanel).toContainText('Custom');
    await expect(rightPanel).toContainText('75 kg · 110×80×90 cm');

    // Edit preset item and reset it with "Reset bawaan"
    const editPresetBtn = rightPanel.getByRole('button', { name: /^Edit Palet/i }).first();
    await editPresetBtn.click();
    const editForm = rightPanel.locator('form');
    await expect(editForm).toBeVisible();
    await editForm.locator('#cargo-editor-weight').fill('500');
    await editForm.getByRole('button', { name: 'Simpan' }).click();
    await expect(rightPanel).toContainText('500 kg');

    await editPresetBtn.click();
    const resetBtn = rightPanel.getByRole('button', { name: 'Reset bawaan' });
    await expect(resetBtn).toBeVisible();
    await resetBtn.click();
    await expect(rightPanel).toContainText('420 kg');

    // Round-trip sync: Detail Barang -> Cepat (kg) -> Detail Barang preserves custom item + shows sync banner
    await page.getByRole('tab', { name: 'Cepat (kg)' }).click();
    await expect(page.getByRole('tab', { name: 'Cepat (kg)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.getByRole('tab', { name: 'Detail Barang' }).click();
    await expect(rightPanel).toContainText('Mesin Kopi Espresso');
    await expect(rightPanel.getByRole('button', { name: /Gunakan estimasi .* kg/i })).toBeVisible();

    // Clear all to 0 units -> Rp 0 estimate + Isi contoh & + Barang Custom
    await rightPanel.getByRole('button', { name: 'Kosongkan' }).click();
    await expect(rightPanel).toContainText('Belum ada barang di dalam kontainer.');
    await expect(rightPanel).toContainText('Rp 0');
    await expect(rightPanel.getByRole('button', { name: 'Isi contoh' })).toBeVisible();
    await expect(rightPanel.getByRole('button', { name: /Barang Custom/i })).toBeVisible();

    // Add oversized custom unit (700 cm on 20ft) -> inline warning + overflow + 1-click upgrade to 40ft
    await rightPanel.getByRole('button', { name: /Barang Custom/i }).click();
    const oversizeForm = rightPanel.getByRole('form', { name: 'Tambah barang custom' });
    await oversizeForm.locator('#cargo-editor-name').fill('Pipa Baja Panjang');
    await oversizeForm.locator('#cargo-editor-weight').fill('300');
    await oversizeForm.locator('#cargo-editor-qty').fill('1');
    await oversizeForm.locator('#cargo-editor-l').fill('700');
    await oversizeForm.locator('#cargo-editor-w').fill('60');
    await oversizeForm.locator('#cargo-editor-h').fill('60');
    await expect(
      oversizeForm.getByText(/Dimensi melebihi ruang dalam 20ft Dry Container/i),
    ).toBeVisible();
    await oversizeForm.getByRole('button', { name: 'Simpan' }).click();

    await expect(page.getByText(/1 unit tidak muat/i).first()).toBeVisible();
    const upgradeBtn = page.getByRole('button', { name: /Pindah ke 40ft Dry Container/i }).first();
    await expect(upgradeBtn).toBeVisible();
    await upgradeBtn.click();

    await expect(page.getByText(/Muat aman · 1 unit/i)).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('6. Accessibility, typography (>= 12px) & mobile (375px) sticky footer without obstruction', async ({
    page,
  }) => {
    const errors = attachConsoleGuards(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/cargo-visualizer?origin=IDJKT&dest=Makassar');

    // Arrow-key navigation on Layanan radiogroup
    const radiogroup = page.getByRole('radiogroup', { name: 'Pilihan carrier dan moda' });
    const radios = radiogroup.getByRole('radio');
    await expect(radios).toHaveCount(3);
    await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');

    await radios.nth(0).focus();
    await page.keyboard.press('ArrowDown');
    await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect(radios.nth(1)).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(radios.nth(0)).toHaveAttribute('aria-checked', 'true');
    await expect(radios.nth(0)).toBeFocused();

    // Key metadata/labels >= 12px computed font-size
    const smallTexts = await page.evaluate(() => {
      const offenders: Array<{ text: string; size: number }> = [];
      const selectors = [
        'main section span',
        'aside h2',
        'aside label',
        'aside [role="radiogroup"] button span',
        'aside [role="radiogroup"] button div',
        'header ~ div span',
      ];
      const seen = new Set<Element>();
      for (const sel of selectors) {
        for (const el of document.querySelectorAll(sel)) {
          if (seen.has(el)) continue;
          seen.add(el);
          const style = getComputedStyle(el);
          if (style.display === 'none' || style.visibility === 'hidden') continue;
          const directText = Array.from(el.childNodes)
            .filter((n) => n.nodeType === Node.TEXT_NODE)
            .map((n) => n.textContent?.trim() ?? '')
            .join('');
          if (!directText) continue;
          const fontSize = parseFloat(style.fontSize);
          if (fontSize < 12) {
            offenders.push({ text: directText.slice(0, 40), size: fontSize });
          }
        }
      }
      return offenders;
    });
    expect(smallTexts, `Found metadata/labels smaller than 12px`).toEqual([]);

    // Mobile 375px sticky bottom price bar visible without obstructing interactions
    await page.setViewportSize({ width: 375, height: 812 });
    const mobileBar = page.locator('div[aria-label="Ringkasan Estimasi Biaya"]');
    await expect(mobileBar).toBeVisible();
    await expect(mobileBar).toContainText('Estimasi Biaya');
    const barPos = await mobileBar.evaluate((el) => getComputedStyle(el).position);
    expect(barPos).toBe('fixed');

    // No horizontal overflow at 375px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow).toBe(false);

    // Quick chip still clickable and updates sticky bottom bar price
    const chip = page
      .getByRole('group', { name: 'Pilihan cepat berat muatan' })
      .getByRole('button', { name: '1 ton', exact: true });
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    // LOG-0142 Makassar cheapest Laut: 1000 * Rp 4.800 = Rp 4.800.000
    await expect(mobileBar).toContainText('Rp 4.800.000');

    expect(errors).toEqual([]);
  });
});
