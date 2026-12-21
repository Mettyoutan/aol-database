import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUIPMENT_SPECS,
  MAX_QUICK_WEIGHT_KG,
  MIN_QUICK_WEIGHT_KG,
  buildSimulatedManifestForWeight,
  clampQuickWeight,
  createDefaultManifestItems,
  doesItemExceedEquipment,
  findRecommendedEquipment,
  getDefaultCompatibleEquipment,
  getDefaultQuickWeightKg,
  getEquipmentCategoryForMode,
  getEquipmentShortLabel,
  getEquipmentSpecsForMode,
  getPresetChipLabel,
  getQuickWeightPresets,
  getShapeLabel,
  isEquipmentCompatibleWithMode,
  isPresetItemModified,
  manifestItemsFromQuantities,
  mergeSimulatedManifestWithDefaults,
  packCargoIntoContainer,
  packCargoItemsIntoContainer,
  resetPresetManifestItem,
  sliderToWeightKg,
  weightKgToSlider,
  type CargoLoadQuantities,
  type CargoManifestItem,
} from '@/lib/cargoData';

const EMPTY: CargoLoadQuantities = {
  pallet: 0,
  carton: 0,
  drum: 0,
  crate: 0,
  coldbox: 0,
};

describe('Equipment Spec mode-category filtering and labels', () => {
  it('maps Udara to Air ULD and all sea/land/multimodal modes to Sea Container', () => {
    assert.equal(getEquipmentCategoryForMode('Udara'), 'Air ULD');
    assert.equal(getEquipmentCategoryForMode('Laut'), 'Sea Container');
    assert.equal(getEquipmentCategoryForMode('Laut / RoRo / Pelni'), 'Sea Container');
    assert.equal(getEquipmentCategoryForMode('Darat'), 'Sea Container');
    assert.equal(getEquipmentCategoryForMode('Darat / Laut'), 'Sea Container');
    assert.equal(getEquipmentCategoryForMode('Darat / Multimodal'), 'Sea Container');
  });

  it('splits EQUIPMENT_SPECS into 4 primary and 4 secondary specs for active Transport Mode', () => {
    const seaGroup = getEquipmentSpecsForMode('Laut');
    assert.equal(seaGroup.primary.length, 4);
    assert.equal(seaGroup.secondary.length, 4);
    assert.deepEqual(
      seaGroup.primary.map((s) => getEquipmentShortLabel(s)),
      ['20ft', '40ft', '40ft HC', '45ft HC'],
    );
    assert.ok(seaGroup.primary.every((s) => isEquipmentCompatibleWithMode(s, 'Laut')));
    assert.ok(seaGroup.primary.every((s) => isEquipmentCompatibleWithMode(s, 'Darat')));
    assert.ok(seaGroup.secondary.every((s) => !isEquipmentCompatibleWithMode(s, 'Laut')));

    const airGroup = getEquipmentSpecsForMode('Udara');
    assert.equal(airGroup.primary.length, 4);
    assert.equal(airGroup.secondary.length, 4);
    assert.deepEqual(
      airGroup.primary.map((s) => getEquipmentShortLabel(s)),
      ['LD3-45', 'LD2', 'LD3 (AKE)', 'LD1 (AKC)'],
    );
    assert.ok(airGroup.primary.every((s) => isEquipmentCompatibleWithMode(s, 'Udara')));
    assert.ok(airGroup.secondary.every((s) => !isEquipmentCompatibleWithMode(s, 'Udara')));
    assert.equal(EQUIPMENT_SPECS.length, 8);
  });
});

describe('getDefaultCompatibleEquipment', () => {
  it('returns first primary spec when no load is specified', () => {
    assert.equal(getDefaultCompatibleEquipment('Laut').specId, 'S01');
    assert.equal(getDefaultCompatibleEquipment('Darat').specId, 'S01');
    assert.equal(getDefaultCompatibleEquipment('Udara').specId, 'S05');
  });

  it('picks smallest compatible spec that fits the active load on mode switch', () => {
    // 25 pallets (10,500 kg) overflow a 20ft container (max ~16-20 pallets) but fit 40ft (S02)
    const heavySeaLoad: CargoLoadQuantities = { ...EMPTY, pallet: 25 };
    assert.equal(getDefaultCompatibleEquipment('Laut', heavySeaLoad).specId, 'S02');

    // 1,400 kg air load exceeds LD3-45 (1,134 kg) & LD2 (1,225 kg), fits LD3 (AKE) (S07, 1,588 kg)
    const mediumAirLoad: CargoLoadQuantities = { ...EMPTY, coldbox: 4 };
    assert.equal(getDefaultCompatibleEquipment('Udara', mediumAirLoad, 1400).specId, 'S07');
  });

  it('falls back to first spec in category when nothing can fit the load', () => {
    const oversizedAirLoad: CargoLoadQuantities = { ...EMPTY, crate: 5 };
    assert.equal(getDefaultCompatibleEquipment('Udara', oversizedAirLoad).specId, 'S05');
  });
});

describe('findRecommendedEquipment', () => {
  it('recommends 40ft for 26,000 kg overweight on 20ft and 40ft HC for 28,000 kg', () => {
    const load26t: CargoLoadQuantities = { ...EMPTY, pallet: 20 };
    const rec26t = findRecommendedEquipment(26000, load26t, 'Laut', 'S01');
    assert.equal(rec26t?.specId, 'S02');

    // 28,000 kg exceeds 40ft (27,600 kg) and 45ft HC (27,860 kg); only 40ft HC (28,560 kg) fits
    const rec28t = findRecommendedEquipment(28000, load26t, 'Laut', 'S01');
    assert.equal(rec28t?.specId, 'S03');
  });

  it('recommends smallest Sea Container that eliminates space overflow', () => {
    const load25Pallets: CargoLoadQuantities = { ...EMPTY, pallet: 25 };
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    assert.ok(packCargoIntoContainer(spec20ft, load25Pallets).overflowCount > 0);

    const rec = findRecommendedEquipment(25 * 420, load25Pallets, 'Darat', 'S01');
    assert.equal(rec?.specId, 'S02');
    assert.equal(packCargoIntoContainer(rec!, load25Pallets).overflowCount, 0);
  });

  it('stays strictly within Air ULD specs for Udara mode', () => {
    const airLoad: CargoLoadQuantities = { ...EMPTY, coldbox: 4 };
    const rec = findRecommendedEquipment(1400, airLoad, 'Udara', 'S05');
    assert.equal(rec?.specId, 'S07');
    assert.equal(rec?.category, 'Air ULD');

    // 16 cartons overflow LD3-45 (max 8) and LD2 (max 12), upgrading to LD3 (AKE) (max 18)
    const mediumAirCartons: CargoLoadQuantities = { ...EMPTY, carton: 16 };
    const specLd345 = EQUIPMENT_SPECS.find((s) => s.specId === 'S05')!;
    assert.ok(packCargoIntoContainer(specLd345, mediumAirCartons).overflowCount > 0);
    const recAir = findRecommendedEquipment(16 * 24, mediumAirCartons, 'Udara', 'S05');
    assert.equal(recAir?.specId, 'S07');
    assert.equal(recAir?.category, 'Air ULD');
    assert.equal(packCargoIntoContainer(recAir!, mediumAirCartons).overflowCount, 0);

    // 24 cartons exceed every Air ULD's volume and never recommend a Sea Container
    const excessAirCartons: CargoLoadQuantities = { ...EMPTY, carton: 24 };
    assert.equal(findRecommendedEquipment(24 * 24, excessAirCartons, 'Udara', 'S05'), null);
  });

  it('excludes currentSpecId and returns null when no compatible spec accommodates the load', () => {
    assert.equal(findRecommendedEquipment(30000, EMPTY, 'Laut', 'S01'), null);
    assert.equal(findRecommendedEquipment(2000, EMPTY, 'Udara', 'S05'), null);
    // When on 40ft HC (28,560 kg) and overweight at 29,000 kg, no Sea Container fits
    assert.equal(findRecommendedEquipment(29000, EMPTY, 'Laut', 'S03'), null);
  });

  it('recommends a compatible spec when currentSpecId is from the opposite category via Semua tipe', () => {
    const seaLoad: CargoLoadQuantities = { ...EMPTY, pallet: 4 };
    const rec = findRecommendedEquipment(4 * 420, seaLoad, 'Laut', 'S05');
    assert.equal(rec?.specId, 'S01');
  });
});

describe('Piecewise slider math and adaptive quick weight presets', () => {
  it('maps Sea Container slider breakpoints, steps, and clamping accurately', () => {
    // 20ft payload = 25,000 kg
    assert.equal(sliderToWeightKg(0, 25000, false), 10);
    assert.equal(sliderToWeightKg(-50, 25000, false), 10);
    assert.equal(sliderToWeightKg(350, 25000, false), 1000);
    assert.equal(sliderToWeightKg(700, 25000, false), 10000);
    assert.equal(sliderToWeightKg(1000, 25000, false), 25000);
    assert.equal(sliderToWeightKg(1200, 25000, false), 25000);
    // 40ft HC exact top payload = 28,560 kg
    assert.equal(sliderToWeightKg(1000, 28560, false), 28560);

    // Step rounding: 0..350 -> 10 kg, 350..700 -> 100 kg, 700..999 -> 250 kg
    assert.equal(sliderToWeightKg(175, 25000, false) % 10, 0);
    assert.equal(sliderToWeightKg(525, 25000, false) % 100, 0);
    assert.equal(sliderToWeightKg(850, 25000, false) % 250, 0);

    // Monotonicity across full 0..1000 range
    let prev = 0;
    for (let p = 0; p <= 1000; p += 5) {
      const w = sliderToWeightKg(p, 28560, false);
      assert.ok(w >= prev, `Expected monotonic weight at slider ${p}: ${w} >= ${prev}`);
      prev = w;
    }
  });

  it('maps Air ULD slider breakpoints, steps, and clamping accurately', () => {
    // LD3 (AKE) payload = 1,588 kg
    assert.equal(sliderToWeightKg(0, 1588, true), 10);
    assert.equal(sliderToWeightKg(500, 1588, true), 300);
    assert.equal(sliderToWeightKg(1000, 1588, true), 1588);
    // LD3-45 payload = 1,134 kg
    assert.equal(sliderToWeightKg(1000, 1134, true), 1134);

    // Step rounding: 0..500 -> 5 kg, 500..999 -> 25 kg
    assert.equal(sliderToWeightKg(250, 1588, true) % 5, 0);
    assert.equal(sliderToWeightKg(750, 1588, true) % 25, 0);

    let prev = 0;
    for (let p = 0; p <= 1000; p += 5) {
      const w = sliderToWeightKg(p, 1588, true);
      assert.ok(w >= prev, `Expected monotonic Air weight at slider ${p}: ${w} >= ${prev}`);
      prev = w;
    }
  });

  it('inverts weightKgToSlider accurately and pins overweight values at 1000', () => {
    assert.equal(weightKgToSlider(1, 25000, false), 0);
    assert.equal(weightKgToSlider(10, 25000, false), 0);
    assert.equal(weightKgToSlider(1000, 25000, false), 350);
    assert.equal(weightKgToSlider(10000, 25000, false), 700);
    assert.equal(weightKgToSlider(25000, 25000, false), 1000);
    assert.equal(weightKgToSlider(27000, 25000, false), 1000);

    assert.equal(weightKgToSlider(10, 1588, true), 0);
    assert.equal(weightKgToSlider(300, 1588, true), 500);
    assert.equal(weightKgToSlider(1588, 1588, true), 1000);
    assert.equal(weightKgToSlider(2500, 1588, true), 1000);

    // Round-trip stability for key quick presets
    for (const w of [100, 500, 1000, 5000, 15000]) {
      const pos = weightKgToSlider(w, 25000, false);
      assert.equal(sliderToWeightKg(pos, 25000, false), w);
    }
    for (const w of [20, 100, 300, 800, 1200]) {
      const pos = weightKgToSlider(w, 1588, true);
      assert.equal(sliderToWeightKg(pos, 1588, true), w);
    }
  });

  it('returns mode-adaptive quick weight presets and default quick weights', () => {
    assert.equal(getDefaultQuickWeightKg('Udara'), 100);
    assert.equal(getDefaultQuickWeightKg('Laut'), 500);
    assert.equal(getDefaultQuickWeightKg('Darat'), 500);

    assert.deepEqual(
      getQuickWeightPresets('Laut').map((p) => p.weightKg),
      [100, 500, 1000, 5000, 15000],
    );
    assert.deepEqual(
      getQuickWeightPresets('Udara').map((p) => p.weightKg),
      [20, 100, 300, 800, 1200],
    );
  });

  it('clamps quick weight edge cases to [MIN_QUICK_WEIGHT_KG, MAX_QUICK_WEIGHT_KG]', () => {
    assert.equal(MIN_QUICK_WEIGHT_KG, 1);
    assert.equal(MAX_QUICK_WEIGHT_KG, 30000);
    assert.equal(clampQuickWeight(Number.NaN), 1);
    assert.equal(clampQuickWeight(-5), 1);
    assert.equal(clampQuickWeight(0), 1);
    assert.equal(clampQuickWeight(1), 1);
    assert.equal(clampQuickWeight(45000), 30000);
    assert.equal(clampQuickWeight(125.6), 126);
  });
});

describe('Generalized CargoManifestItem packing engine', () => {
  it('creates 5 default preset items with zero quantity', () => {
    const defaults = createDefaultManifestItems();
    assert.equal(defaults.length, 5);
    assert.deepEqual(
      defaults.map((i) => i.id),
      ['preset-pallet', 'preset-carton', 'preset-drum', 'preset-crate', 'preset-coldbox'],
    );
    assert.ok(defaults.every((i) => i.quantity === 0 && i.isCustom === false));
  });

  it('orders units by footprint area descending then weight descending, and stacks only by item.id', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const items: CargoManifestItem[] = [
      {
        id: 'custom-small-carton',
        kind: 'carton',
        name: 'Kardus Kecil',
        lengthM: 0.4,
        widthM: 0.4,
        heightM: 0.4,
        weightKg: 15,
        maxStack: 4,
        accentColor: '#d4a373',
        quantity: 2,
        isCustom: true,
      },
      {
        id: 'custom-wide-carton',
        kind: 'carton',
        name: 'Kardus Lebar',
        lengthM: 1.0,
        widthM: 0.8,
        heightM: 0.5,
        weightKg: 80,
        maxStack: 3,
        accentColor: '#d4a373',
        quantity: 1,
        isCustom: true,
      },
      {
        id: 'custom-wide-heavy-carton',
        kind: 'carton',
        name: 'Kardus Lebar Berat',
        lengthM: 1.0,
        widthM: 0.8,
        heightM: 0.5,
        weightKg: 120,
        maxStack: 3,
        accentColor: '#d4a373',
        quantity: 1,
        isCustom: true,
      },
    ];

    const res = packCargoItemsIntoContainer(spec20ft, items);
    assert.equal(res.overflowCount, 0);
    assert.equal(res.placed.length, 4);
    assert.equal(res.placedWeightKg, 120 + 80 + 15 + 15);

    // Order: largest footprint & heaviest first
    assert.equal(res.placed[0].item.id, 'custom-wide-heavy-carton');
    assert.equal(res.placed[1].item.id, 'custom-wide-carton');
    assert.equal(res.placed[2].item.id, 'custom-small-carton');
    assert.equal(res.placed[3].item.id, 'custom-small-carton');

    // Different item.ids of the same kind ('carton') must NOT stack on each other
    assert.equal(res.placed[0].layerIndex, 1);
    assert.equal(res.placed[1].layerIndex, 1);
    assert.notEqual(res.placed[0].z, res.placed[1].z);

    // Identical item.id units DO stack vertically on the same column
    assert.equal(res.placed[2].layerIndex, 1);
    assert.equal(res.placed[3].layerIndex, 2);
    assert.equal(res.placed[2].x, res.placed[3].x);
    assert.equal(res.placed[2].z, res.placed[3].z);
  });

  it('keeps packCargoIntoContainer backward compatible with manifestItemsFromQuantities', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const qty: CargoLoadQuantities = { pallet: 2, carton: 4, drum: 1, crate: 0, coldbox: 0 };
    const viaLegacy = packCargoIntoContainer(spec20ft, qty);
    const viaManifest = packCargoItemsIntoContainer(spec20ft, manifestItemsFromQuantities(qty));
    assert.equal(viaLegacy.placed.length, viaManifest.placed.length);
    assert.equal(viaLegacy.placedWeightKg, viaManifest.placedWeightKg);
    assert.equal(viaLegacy.overflowCount, viaManifest.overflowCount);
  });
});

describe('Full-scale 3D simulation and widened recommendation engine', () => {
  it('simulates Sea Container weight tiers proportionally from 10 kg up to 28,560 kg with zero false overflow', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const spec40hc = EQUIPMENT_SPECS.find((s) => s.specId === 'S03')!;

    // < 250 kg -> cartons only
    const m100 = buildSimulatedManifestForWeight(100, spec20ft, 'Laut');
    const p100 = packCargoItemsIntoContainer(spec20ft, m100);
    assert.equal(p100.overflowCount, 0);
    assert.ok(p100.placed.length >= 1);
    assert.ok(p100.placed.every((u) => u.item.kind === 'carton'));

    // 250..3000 kg -> pallets + cartons
    const m500 = buildSimulatedManifestForWeight(500, spec20ft, 'Laut');
    const p500 = packCargoItemsIntoContainer(spec20ft, m500);
    assert.equal(p500.overflowCount, 0);
    assert.ok(p500.placed.some((u) => u.item.kind === 'pallet'));

    // 15,000 kg & 25,000 kg in 20ft -> fills cleanly with zero false overflow
    const m15t = buildSimulatedManifestForWeight(15000, spec20ft, 'Laut');
    const p15t = packCargoItemsIntoContainer(spec20ft, m15t);
    assert.equal(p15t.overflowCount, 0);
    assert.ok(p15t.volumeUtilizationPct >= 45);

    const m25t = buildSimulatedManifestForWeight(25000, spec20ft, 'Laut');
    const p25t = packCargoItemsIntoContainer(spec20ft, m25t);
    assert.equal(p25t.overflowCount, 0);
    assert.ok(p25t.volumeUtilizationPct >= 60);

    // Full-scale 28,560 kg in 40ft HC -> exceeds old 14-pallet cap cleanly with zero overflow
    const mFull = buildSimulatedManifestForWeight(28560, spec40hc, 'Laut');
    const pFull = packCargoItemsIntoContainer(spec40hc, mFull);
    assert.equal(pFull.overflowCount, 0);
    const heavyCount = pFull.placed.filter(
      (u) => u.item.kind === 'crate' || u.item.kind === 'pallet',
    ).length;
    assert.ok(heavyCount > 20, `Expected >20 crates/pallets in full 40ft HC, got ${heavyCount}`);
    assert.ok(pFull.volumeUtilizationPct >= 65);
  });

  it('simulates Air ULD weights with only coldbox and carton units and zero false overflow', () => {
    const ld345 = EQUIPMENT_SPECS.find((s) => s.specId === 'S05')!;
    const ld1 = EQUIPMENT_SPECS.find((s) => s.specId === 'S08')!;

    for (const w of [20, 100, 300, 800, 1134]) {
      const manifest = buildSimulatedManifestForWeight(w, ld345, 'Udara');
      const pack = packCargoItemsIntoContainer(ld345, manifest);
      assert.equal(pack.overflowCount, 0, `Expected 0 overflow for LD3-45 at ${w} kg`);
      assert.ok(pack.placed.length >= 1);
      assert.ok(
        pack.placed.every((u) => u.item.kind === 'carton' || u.item.kind === 'coldbox'),
      );
    }

    const pAirLight = packCargoItemsIntoContainer(
      ld1,
      buildSimulatedManifestForWeight(100, ld1, 'Udara'),
    );
    const pAirFull = packCargoItemsIntoContainer(
      ld1,
      buildSimulatedManifestForWeight(1588, ld1, 'Udara'),
    );
    assert.equal(pAirFull.overflowCount, 0);
    assert.ok(pAirFull.placedVolumeM3 > pAirLight.placedVolumeM3);
  });

  it('supports CargoManifestItem[] and null in findRecommendedEquipment for overweight & custom dimensions', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const sim26t = buildSimulatedManifestForWeight(26000, spec20ft, 'Laut');

    assert.equal(findRecommendedEquipment(26000, sim26t, 'Laut', 'S01')?.specId, 'S02');
    assert.equal(findRecommendedEquipment(26000, null, 'Laut', 'S01')?.specId, 'S02');

    const ld345 = EQUIPMENT_SPECS.find((s) => s.specId === 'S05')!;
    const simAir = buildSimulatedManifestForWeight(1400, ld345, 'Udara');
    assert.equal(findRecommendedEquipment(1400, simAir, 'Udara', 'S05')?.specId, 'S07');
    assert.equal(findRecommendedEquipment(1400, null, 'Udara', 'S05')?.specId, 'S07');

    // Custom 7m pipe crate overflows 20ft (5.9m) -> upgrades to 40ft (12.03m)
    const longCrate: CargoManifestItem[] = [
      {
        id: 'custom-pipe',
        kind: 'crate',
        name: 'Peti Pipa 7m',
        lengthM: 7.0,
        widthM: 1.0,
        heightM: 1.0,
        weightKg: 900,
        maxStack: 1,
        accentColor: '#a67b43',
        quantity: 1,
        isCustom: true,
      },
    ];
    assert.equal(findRecommendedEquipment(900, longCrate, 'Laut', 'S01')?.specId, 'S02');
    assert.equal(getDefaultCompatibleEquipment('Laut', longCrate, 900).specId, 'S02');
  });
});

describe('Detail Barang manifest helpers (Ticket #4)', () => {
  it('merges simulated manifest into all 5 default presets without losing inactive presets', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const sim = buildSimulatedManifestForWeight(500, spec20ft, 'Laut');
    const merged = mergeSimulatedManifestWithDefaults(sim);

    assert.equal(merged.length, 5);
    assert.deepEqual(
      merged.map((i) => i.id),
      ['preset-pallet', 'preset-carton', 'preset-drum', 'preset-crate', 'preset-coldbox'],
    );
    const pallet = merged.find((i) => i.id === 'preset-pallet')!;
    const carton = merged.find((i) => i.id === 'preset-carton')!;
    const drum = merged.find((i) => i.id === 'preset-drum')!;
    assert.ok(pallet.quantity > 0);
    assert.ok(carton.quantity > 0);
    assert.equal(drum.quantity, 0);
  });

  it('detects modified presets and resets them back to catalog defaults preserving quantity', () => {
    const defaults = createDefaultManifestItems();
    const pallet = defaults.find((i) => i.id === 'preset-pallet')!;
    assert.equal(isPresetItemModified(pallet), false);

    const edited: CargoManifestItem = {
      ...pallet,
      name: 'Palet Baja',
      weightKg: 550,
      lengthM: 1.4,
      quantity: 3,
    };
    assert.equal(isPresetItemModified(edited), true);

    const reset = resetPresetManifestItem(edited);
    assert.equal(reset.name, pallet.name);
    assert.equal(reset.weightKg, pallet.weightKg);
    assert.equal(reset.lengthM, pallet.lengthM);
    assert.equal(reset.widthM, pallet.widthM);
    assert.equal(reset.heightM, pallet.heightM);
    assert.equal(reset.quantity, 3);
    assert.equal(isPresetItemModified(reset), false);

    // Custom items are never flagged as modified presets
    const custom: CargoManifestItem = {
      id: 'custom-1',
      kind: 'crate',
      name: 'Mesin Kopi',
      lengthM: 0.8,
      widthM: 0.6,
      heightM: 0.7,
      weightKg: 95,
      maxStack: 1,
      accentColor: '#a67b43',
      quantity: 1,
      isCustom: true,
    };
    assert.equal(isPresetItemModified(custom), false);
  });

  it('checks whether custom dimensions exceed active Equipment Spec interior', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const ld345 = EQUIPMENT_SPECS.find((s) => s.specId === 'S05')!;

    assert.equal(doesItemExceedEquipment(120, 80, 100, spec20ft), false);
    assert.equal(doesItemExceedEquipment(700, 100, 100, spec20ft), true);
    assert.equal(doesItemExceedEquipment(100, 260, 100, spec20ft), true);
    assert.equal(doesItemExceedEquipment(100, 100, 250, spec20ft), true);

    // Air ULD accounts for wallMargin (0.05*2) and chamfer (0.16)
    assert.equal(doesItemExceedEquipment(140, 160, 150, ld345), true);
  });

  it('provides concise Bahasa Indonesia labels for quick-add chips and 3D shape buttons', () => {
    assert.equal(getPresetChipLabel('pallet'), 'Palet Euro');
    assert.equal(getPresetChipLabel('carton'), 'Kardus');
    assert.equal(getPresetChipLabel('drum'), 'Drum 200L');
    assert.equal(getPresetChipLabel('crate'), 'Peti Kayu');
    assert.equal(getPresetChipLabel('coldbox'), 'Boks Dingin');

    assert.equal(getShapeLabel('pallet'), 'Palet');
    assert.equal(getShapeLabel('carton'), 'Kardus');
    assert.equal(getShapeLabel('drum'), 'Drum');
    assert.equal(getShapeLabel('crate'), 'Peti Kayu');
    assert.equal(getShapeLabel('coldbox'), 'Boks Dingin');
  });

  it('packs an oversized custom unit as overflowCount > 0 and recommends upgrade', () => {
    const spec20ft = EQUIPMENT_SPECS.find((s) => s.specId === 'S01')!;
    const items: CargoManifestItem[] = [
      ...createDefaultManifestItems(),
      {
        id: 'custom-oversized',
        kind: 'crate',
        name: 'Mesin Industri 7m',
        lengthM: 7.0,
        widthM: 1.2,
        heightM: 1.2,
        weightKg: 1200,
        maxStack: 1,
        accentColor: '#a67b43',
        quantity: 1,
        isCustom: true,
      },
    ];
    const pack = packCargoItemsIntoContainer(spec20ft, items);
    assert.equal(pack.overflowCount, 1);
    assert.equal(pack.placedWeightKg, 0);
    assert.equal(pack.totalWeightKg, 1200);

    const rec = findRecommendedEquipment(pack.totalWeightKg, items, 'Laut', 'S01');
    assert.equal(rec?.specId, 'S02');
  });
});
