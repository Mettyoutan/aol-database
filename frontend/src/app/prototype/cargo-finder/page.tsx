'use client';

// Three radically different UI variants for the Indonesian Domestic Cargo Route Finder & Logistics Hub Map,
// switchable via ?variant= on /prototype/cargo-finder (Sub-shape B throwaway route; no production page exists yet).

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import PrototypeSwitcher, {
  type PrototypeVariantOption,
} from '@/components/prototypes/PrototypeSwitcher';
import VariantAArchipelago, {
  VARIANT_A_NAME,
} from '@/components/prototypes/VariantAArchipelago';
import VariantBEditorial, {
  VARIANT_B_NAME,
} from '@/components/prototypes/VariantBEditorial';
import VariantCDispatch, {
  VARIANT_C_NAME,
} from '@/components/prototypes/VariantCDispatch';
import {
  SHIPMENT_RECORDS,
  computeTariffEstimate,
  filterAndSortShipments,
  type PrototypeFilterState,
  type ShipmentRecord,
} from '@/data/prototypeData';

const VARIANTS: PrototypeVariantOption[] = [
  { key: 'A', name: VARIANT_A_NAME },
  { key: 'B', name: VARIANT_B_NAME },
  { key: 'C', name: VARIANT_C_NAME },
];

function CargoFinderPrototypeInner() {
  const searchParams = useSearchParams();
  const rawVariant = (searchParams.get('variant') ?? 'A').toUpperCase();
  const variant = VARIANTS.some((v) => v.key === rawVariant) ? rawVariant : 'A';

  // Shared in-memory prototype state preserved across variant switches
  const [records, setRecords] = useState<ShipmentRecord[]>(SHIPMENT_RECORDS);
  const [filters, setFilters] = useState<PrototypeFilterState>({
    originUnlocode: '',
    destinationQuery: '',
    transportMode: '',
    carrierId: '',
    weightKg: 250,
    sortBy: 'cheapest',
  });
  const [selectedRecordId, setSelectedRecordId] = useState<string>('LOG-0142');

  const filteredShipments = useMemo(
    () => filterAndSortShipments(filters, records),
    [filters, records],
  );

  const selectedRecord = useMemo(() => {
    const inFiltered = filteredShipments.find((r) => r.recordId === selectedRecordId);
    return inFiltered ?? filteredShipments[0] ?? null;
  }, [filteredShipments, selectedRecordId]);

  const handleSelectRecord = (rec: ShipmentRecord) => {
    setSelectedRecordId(rec.recordId);
  };

  const handleAddStubRecord = (rec: ShipmentRecord) => {
    setRecords((prev) => [rec, ...prev]);
  };

  const handleDeleteStubRecord = (recordId: string) => {
    setRecords((prev) => prev.filter((r) => r.recordId !== recordId));
  };

  const stateSnapshot = useMemo(() => {
    const est = selectedRecord ? computeTariffEstimate(selectedRecord, filters.weightKg) : null;
    return {
      variant,
      filters,
      totalInMemoryRecords: records.length,
      matchedRecords: filteredShipments.length,
      selectedRecord: selectedRecord
        ? {
            recordId: selectedRecord.recordId,
            corridor: `${selectedRecord.originUnlocode} -> ${selectedRecord.destinationCityRaw}`,
            transportMode: selectedRecord.transportMode,
            tariffEstimateIdr: est?.totalEstimateIdr ?? null,
          }
        : null,
    };
  }, [variant, filters, records.length, filteredShipments.length, selectedRecord]);

  return (
    <>
      {variant === 'A' && (
        <VariantAArchipelago
          filters={filters}
          setFilters={setFilters}
          shipments={filteredShipments}
          selectedRecord={selectedRecord}
          onSelectRecord={handleSelectRecord}
        />
      )}

      {variant === 'B' && (
        <VariantBEditorial
          filters={filters}
          setFilters={setFilters}
          shipments={filteredShipments}
          selectedRecord={selectedRecord}
          onSelectRecord={handleSelectRecord}
        />
      )}

      {variant === 'C' && (
        <VariantCDispatch
          filters={filters}
          setFilters={setFilters}
          shipments={filteredShipments}
          allRecordsCount={records.length}
          selectedRecord={selectedRecord}
          onSelectRecord={handleSelectRecord}
          onAddStubRecord={handleAddStubRecord}
          onDeleteStubRecord={handleDeleteStubRecord}
        />
      )}

      <PrototypeSwitcher
        variants={VARIANTS}
        current={variant}
        stateSnapshot={stateSnapshot}
      />
    </>
  );
}

export default function CargoFinderPrototypePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-screen items-center justify-center bg-slate-950 font-mono text-xs text-cyan-300">
          Booting 3D Cargo Route Finder Prototype...
        </div>
      }
    >
      <CargoFinderPrototypeInner />
    </Suspense>
  );
}
