import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EQUIPMENT_SPECS,
  findRecommendedEquipment,
  getDefaultCompatibleEquipment,
  getEquipmentCategoryForMode,
  getEquipmentShortLabel,
  getEquipmentSpecsForMode,
  isEquipmentCompatibleWithMode,
  packCargoIntoContainer,
  type CargoLoadQuantities,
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
