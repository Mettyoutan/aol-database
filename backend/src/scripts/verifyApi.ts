import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { createApp } from '../app.js';
import { env } from '../config/env.js';
import { executeSql, pool, queryRows } from '../config/db.js';
import type { RowDataPacket } from 'mysql2/promise';

function extractCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie');
  if (!setCookie) return '';
  return setCookie.split(';')[0] ?? '';
}

async function runVerification(): Promise<void> {
  const adminUsername = process.env.SEED_ADMIN_USERNAME;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  assert.ok(adminUsername && adminPassword, 'SEED_ADMIN_USERNAME and SEED_ADMIN_PASSWORD must be set in backend/.env');

  const app = createApp();
  const server = app.listen(0);
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  const testUsername = `verify_user_${Date.now()}`;
  const testEmail = `${testUsername}@example.com`;
  let createdShipmentId: string | null = null;
  let createdWarehouseId: string | null = null;
  let createdModeEqLink: { mode: string; specId: string } | null = null;

  try {
    // 1. Health check
    const healthRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; database: string };
    assert.equal(health.status, 'ok');
    console.log('✓ GET /api/health');

    // 2. All 21 core tables live counts (and NO public leak of authTables/users)
    const tablesRes = await fetch(`${baseUrl}/api/references/tables`);
    assert.equal(tablesRes.status, 200);
    const tablesData = (await tablesRes.json()) as Record<string, unknown> & {
      coreTableCount: number;
      coreTables: { table: string; rowCount: number }[];
    };
    assert.equal(tablesData.coreTableCount, 21);
    assert.equal('authTables' in tablesData, false, 'Public /references/tables must not expose authTables');
    const shipmentsCount = tablesData.coreTables.find((t) => t.table === 'shipment_records')?.rowCount;
    assert.equal(shipmentsCount, 251);
    console.log('✓ GET /api/references/tables (21 core tables verified, users table not exposed)');

    // 3. Map hubs & coordinate parsing (all 36 hubs with coords including Jember & Bima)
    const mapHubsRes = await fetch(`${baseUrl}/api/map/hubs`);
    assert.equal(mapHubsRes.status, 200);
    const mapHubs = (await mapHubsRes.json()) as {
      total: number;
      withCoordinates: number;
      data: { hub_name: string; coordinates: { lat: number; lng: number } | null }[];
    };
    assert.equal(mapHubs.total, 55);
    assert.equal(mapHubs.withCoordinates, 36, `Expected 36 parsed hub coords, got ${mapHubs.withCoordinates}`);
    const jember = mapHubs.data.find((h) => h.hub_name.includes('Notohadinegoro'));
    assert.ok(jember?.coordinates, 'Jember Airport coordinates should parse');
    assert.ok(jember.coordinates.lat < -8 && jember.coordinates.lat > -9);
    assert.ok(jember.coordinates.lng > 113 && jember.coordinates.lng < 114);
    const bima = mapHubs.data.find((h) => h.hub_name.includes('Bima'));
    assert.ok(bima?.coordinates && bima.coordinates.lat < -8 && bima.coordinates.lng > 118);
    console.log('✓ GET /api/map/hubs (55 hubs, all 36 coordinates parsed accurately)');

    // 4. Map corridors
    const corridorsRes = await fetch(`${baseUrl}/api/map/corridors`);
    assert.equal(corridorsRes.status, 200);
    const corridors = (await corridorsRes.json()) as { data: unknown[] };
    assert.ok(corridors.data.length > 0);
    console.log(`✓ GET /api/map/corridors (${corridors.data.length} coordinate corridors)`);

    // 5. Nearest origin hub
    const nearJktRes = await fetch(`${baseUrl}/api/search/nearest-origin?lat=-6.2&lng=106.8`);
    assert.equal(nearJktRes.status, 200);
    const nearJkt = (await nearJktRes.json()) as { nearest: { origin_unlocode: string } };
    assert.equal(nearJkt.nearest.origin_unlocode, 'IDJKT');

    const nearMlgRes = await fetch(`${baseUrl}/api/search/nearest-origin?lat=-7.98&lng=112.63`);
    assert.equal(nearMlgRes.status, 200);
    const nearMlg = (await nearMlgRes.json()) as { nearest: { origin_unlocode: string } };
    assert.equal(nearMlg.nearest.origin_unlocode, 'IDMLG');
    console.log('✓ GET /api/search/nearest-origin (Jakarta & Malang verified)');

    // 6. Case-insensitive destination search preserving utf8mb4_bin variants + tariff calculator
    const searchRes = await fetch(`${baseUrl}/api/search/routes?destination=pekanbaru&weight=150&sort=cheapest`);
    assert.equal(searchRes.status, 200);
    const searchData = (await searchRes.json()) as {
      meta: { total: number };
      data: {
        record_id: string;
        destination_city_raw: string;
        tariff_idr_parsed: number;
        min_weight_kg: number | null;
        tariffEstimate: { billableWeightKg: number; estimatedTariffIdr: number };
      }[];
    };
    const variants = new Set(searchData.data.map((r) => r.destination_city_raw));
    assert.ok(variants.has('PEKANBARU') && variants.has('Pekanbaru'));
    const first = searchData.data[0];
    assert.equal(
      first.tariffEstimate.estimatedTariffIdr,
      Math.round(first.tariff_idr_parsed * Math.max(150, first.min_weight_kg ?? 1)),
    );
    console.log(`✓ GET /api/search/routes (matched ${[...variants].join(' & ')} + tariff formula verified)`);

    // 7. Regression check: "7-10Hari" (no space before Hari) parses accurately
    const hariDetailRes = await fetch(`${baseUrl}/api/search/routes/LOG-0184`);
    assert.equal(hariDetailRes.status, 200);
    const hariDetail = (await hariDetailRes.json()) as {
      shipment: { lead_time_raw: string; leadTime: { minDays: number; maxDays: number } | null };
    };
    assert.deepEqual(hariDetail.shipment.leadTime, { minDays: 7, maxDays: 10 });
    console.log(`✓ Regression check: lead_time_raw "${hariDetail.shipment.lead_time_raw}" parsed as 7–10 days`);

    // 8. Sort by fastest
    const fastRes = await fetch(`${baseUrl}/api/search/routes?sort=fastest&limit=100`);
    assert.equal(fastRes.status, 200);
    const fastData = (await fastRes.json()) as {
      data: { leadTime: { minDays: number; maxDays: number } | null }[];
    };
    assert.ok(fastData.data[0].leadTime !== null);
    console.log(`✓ GET /api/search/routes?sort=fastest (fastest minDays=${fastData.data[0].leadTime.minDays})`);

    // 9. Analytics overview (GLOSSARY-aligned field names)
    const analyticsRes = await fetch(`${baseUrl}/api/analytics/overview`);
    assert.equal(analyticsRes.status, 200);
    const analytics = (await analyticsRes.json()) as {
      kpis: { totalShipments: number; hubsWithCoordinates: number };
      tariffByMode: unknown[];
      tariffByCarrier: unknown[];
      topCheapestShipments: unknown[];
      topExpensiveShipments: unknown[];
      countryLpi: unknown[];
    };
    assert.equal(analytics.kpis.totalShipments, 251);
    assert.equal(analytics.kpis.hubsWithCoordinates, 36);
    assert.equal(analytics.topCheapestShipments.length, 10);
    assert.equal(analytics.topExpensiveShipments.length, 10);
    console.log('✓ GET /api/analytics/overview');

    // 10. Reference filters & modularized locations routes
    const filteredPaths = [
      '/api/references/equipment-specs?mode=Laut',
      '/api/references/incoterms?q=FOB',
      '/api/references/coldchain-commodities?mode=Udara',
      '/api/references/alliance-partners?carrier_id=C01',
      '/api/references/country-lpi?country=indonesia&year=2022',
      '/api/references/hub-berths?origin_unlocode=IDJKT',
      '/api/references/hub-facilities?origin_unlocode=IDJKT',
      '/api/locations/hubs',
      '/api/locations/origin-hubs/IDJKT',
      '/api/locations/destinations/PEKANBARU',
      '/api/locations/destinations/Pekanbaru',
      '/api/search/filters',
    ];
    for (const p of filteredPaths) {
      const r = await fetch(`${baseUrl}${p}`);
      assert.equal(r.status, 200, `Expected 200 for ${p}, got ${r.status}`);
    }
    console.log(`✓ All ${filteredPaths.length} filtered reference & modularized location endpoints returned 200`);

    // 11. Auth & RBAC flow
    const unauthPost = await fetch(`${baseUrl}/api/shipments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(unauthPost.status, 401);

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: testUsername,
        email: testEmail,
        password: 'TestUserPass123!',
      }),
    });
    assert.equal(regRes.status, 201);
    const userCookie = extractCookie(regRes);
    assert.ok(userCookie.startsWith(`${env.AUTH_COOKIE_NAME}=`));

    const userForbidden = await fetch(`${baseUrl}/api/shipments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: userCookie },
      body: JSON.stringify({}),
    });
    assert.equal(userForbidden.status, 403);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { cookie: userCookie },
    });
    assert.equal(logoutRes.status, 200);
    console.log('✓ Auth register/logout + RBAC (401 unauth, 403 non-admin)');

    // 12. Admin login + negative tariff rejection + FK 409 conflict + CRUD roundtrips + junction link/unlink
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: adminUsername, password: adminPassword }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminCookie = extractCookie(adminLoginRes);

    // Negative tariff must be rejected with 400
    const negTariffRes = await fetch(`${baseUrl}/api/shipments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({
        record_id: 'SR-NEG-TEST',
        carrier_id: 'C01',
        route_id: 'R001',
        origin_unlocode: 'IDJKT',
        destination_city_raw: 'Pekanbaru',
        transport_mode: 'Darat',
        tariff_idr_parsed: -500,
      }),
    });
    assert.equal(negTariffRes.status, 400);
    console.log('✓ Regression check: negative tariff_idr_parsed rejected with 400');

    // FK conflict test
    const fkConflictRes = await fetch(`${baseUrl}/api/carriers/C01`, {
      method: 'DELETE',
      headers: { cookie: adminCookie },
    });
    assert.equal(fkConflictRes.status, 409);
    console.log('✓ Admin FK delete protection returned 409 FOREIGN_KEY_CONFLICT');

    // Shipment CRUD roundtrip
    const createShipRes = await fetch(`${baseUrl}/api/shipments`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({
        record_id: 'SR-VERIFY-01',
        carrier_id: 'C01',
        route_id: 'R001',
        origin_unlocode: 'IDJKT',
        destination_city_raw: 'Pekanbaru',
        transport_mode: 'Darat',
        service_tier: 'Cargo Reguler',
        tariff_per_kg_raw: 'Rp 5.000',
        tariff_idr_parsed: 5000,
        min_weight_raw: '50 kg',
        min_weight_kg: 50,
        lead_time_raw: '3-4 hari',
        lpi_country: 'Indonesia',
      }),
    });
    assert.equal(createShipRes.status, 201);
    createdShipmentId = 'SR-VERIFY-01';

    const updateShipRes = await fetch(`${baseUrl}/api/shipments/SR-VERIFY-01`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ tariff_idr_parsed: 5500 }),
    });
    assert.equal(updateShipRes.status, 200);

    const deleteShipRes = await fetch(`${baseUrl}/api/shipments/SR-VERIFY-01`, {
      method: 'DELETE',
      headers: { cookie: adminCookie },
    });
    assert.equal(deleteShipRes.status, 200);
    createdShipmentId = null;
    console.log('✓ Admin CRUD roundtrip on /api/shipments');

    // Warehouse CRUD roundtrip
    const createWhRes = await fetch(`${baseUrl}/api/warehouses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({
        warehouse_id: 'WH-TEST',
        facility_type: 'Bonded Warehouse',
        warehouse_name: 'Verification Warehouse',
        owner: 'QA Logistics',
        capacity: '1000 m2',
        condition: 'Good',
        city: 'Jakarta',
      }),
    });
    assert.equal(createWhRes.status, 201);
    createdWarehouseId = 'WH-TEST';

    const updateWhRes = await fetch(`${baseUrl}/api/warehouses/WH-TEST`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json', cookie: adminCookie },
      body: JSON.stringify({ condition: 'Excellent' }),
    });
    assert.equal(updateWhRes.status, 200);

    const deleteWhRes = await fetch(`${baseUrl}/api/warehouses/WH-TEST`, {
      method: 'DELETE',
      headers: { cookie: adminCookie },
    });
    assert.equal(deleteWhRes.status, 200);
    createdWarehouseId = null;
    console.log('✓ Admin CRUD roundtrip on /api/warehouses');

    // Transport mode junction link/unlink roundtrip (find one currently unlinked pair)
    const unlinkedRows = await queryRows<Array<RowDataPacket & { transport_mode: string; spec_id: string }>>(
      `SELECT tm.transport_mode, es.spec_id
       FROM transport_modes tm
       CROSS JOIN equipment_specs es
       WHERE NOT EXISTS (
         SELECT 1 FROM transport_mode_equipment tme
         WHERE tme.transport_mode = tm.transport_mode AND tme.spec_id = es.spec_id
       )
       LIMIT 1`,
    );
    if (unlinkedRows.length > 0) {
      const { transport_mode, spec_id } = unlinkedRows[0];
      const linkRes = await fetch(
        `${baseUrl}/api/references/transport-modes/${encodeURIComponent(transport_mode)}/equipment`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: adminCookie },
          body: JSON.stringify({ spec_id }),
        },
      );
      assert.equal(linkRes.status, 201);
      createdModeEqLink = { mode: transport_mode, specId: spec_id };

      const unlinkRes = await fetch(
        `${baseUrl}/api/references/transport-modes/${encodeURIComponent(transport_mode)}/equipment/${encodeURIComponent(spec_id)}`,
        {
          method: 'DELETE',
          headers: { cookie: adminCookie },
        },
      );
      assert.equal(unlinkRes.status, 200);
      createdModeEqLink = null;
      console.log(`✓ Admin junction roundtrip on transport_mode_equipment (${transport_mode} <-> ${spec_id})`);
    }

    console.log('\nALL LIVE API VERIFICATION & REGRESSION CHECKS PASSED!');
  } finally {
    if (createdModeEqLink) {
      await executeSql(
        'DELETE FROM transport_mode_equipment WHERE transport_mode = ? AND spec_id = ?',
        [createdModeEqLink.mode, createdModeEqLink.specId],
      );
    }
    if (createdShipmentId) {
      await executeSql('DELETE FROM shipment_records WHERE record_id = ?', [createdShipmentId]);
    }
    if (createdWarehouseId) {
      await executeSql('DELETE FROM warehouses WHERE warehouse_id = ?', [createdWarehouseId]);
    }
    await executeSql('DELETE FROM users WHERE username = ?', [testUsername]);
    server.close();
    await pool.end();
  }
}

runVerification().catch((err) => {
  console.error('Verification failed:', err);
  process.exitCode = 1;
});
