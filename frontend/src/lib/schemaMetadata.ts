export type SchemaGroup = 'core_3nf' | 'app_auth';
export type ErdColumnLayout = 'left' | 'middle' | 'right' | 'app';

export interface SchemaColumnMeta {
  name: string;
  dataType: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  referencesTable: string | null;
  referencesColumn: string | null;
}

export interface SchemaTableMeta {
  name: string;
  group: SchemaGroup;
  erdColumn: ErdColumnLayout;
  erdOrder: number;
  description: string;
  rowCount: number;
  columns: SchemaColumnMeta[];
  sampleRows: Array<Record<string, string | number | null>>;
}

export interface SchemaRelationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

function col(
  name: string,
  dataType: string,
  opts?: { pk?: boolean; fk?: [string, string]; nullable?: boolean },
): SchemaColumnMeta {
  return {
    name,
    dataType,
    nullable: opts?.nullable ?? !opts?.pk,
    isPrimaryKey: Boolean(opts?.pk),
    isForeignKey: Boolean(opts?.fk),
    referencesTable: opts?.fk?.[0] ?? null,
    referencesColumn: opts?.fk?.[1] ?? null,
  };
}

export const SCHEMA_AUDIT_NOTES = [
  {
    aspect: 'Primary & Foreign Key IDs',
    pdfErd: 'integer (carrier_id, route_id, partner_id, warehouse_id, spec_id, commodity_id)',
    actualSql: "VARCHAR(10) ('C01', 'R001', 'AP01', 'WH001', 'S01', 'CM01')",
    reason: 'Seluruh ID master berupa kode alfanumerik; akan gagal jika diubah ke integer.',
  },
  {
    aspect: 'hubs.latitude & longitude',
    pdfErd: 'decimal',
    actualSql: "VARCHAR(100) (17/36 hub berformat DMS, mis. 06°6’20” S)",
    reason: 'Koordinat campuran DMS dan desimal; di-parse di lapisan aplikasi.',
  },
  {
    aspect: 'hub_berths.quantity_text',
    pdfErd: 'qty (integer)',
    actualSql: "VARCHAR(150) (6/12 baris teks kategori, mis. 'General Cargo')",
    reason: 'Separuh baris berisi teks kategori terminal, bukan angka.',
  },
  {
    aspect: 'warehouses',
    pdfErd: '3 kolom (warehouse_id, warehouse_name, address)',
    actualSql: '9 kolom (termasuk facility_type, owner, capacity, condition, permit_no, city)',
    reason: '100/100 baris gudang PPLBI memiliki data aktif pada 6 kolom tambahan.',
  },
  {
    aspect: 'shipment_records',
    pdfErd: 'Tidak memuat min_weight_kg; scraped_at bertipe timestamp',
    actualSql: "min_weight_kg DOUBLE; scraped_at VARCHAR(50) ISO-8601 ('2026-12-09T10:40:14Z')",
    reason: 'min_weight_kg dibutuhkan rumus tarif; literal T...Z ditolak TIMESTAMP MySQL.',
  },
];

export const FALLBACK_SCHEMA_TABLES: SchemaTableMeta[] = [
  // Left Column (9 Core Master & Reference)
  {
    name: 'carriers',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 1,
    description: 'Master 5 perusahaan ekspedisi/carrier',
    rowCount: 5,
    columns: [
      col('carrier_id', 'varchar(10)', { pk: true }),
      col('carrier_brand', 'varchar(150)', { nullable: false }),
      col('carrier_legal_name', 'varchar(200)'),
      col('carrier_hq_location', 'varchar(200)'),
      col('carrier_website', 'varchar(255)'),
    ],
    sampleRows: [
      { carrier_id: 'C01', carrier_brand: 'Cargonesia Express', carrier_legal_name: 'PT Cargonesia Utama Trans', carrier_hq_location: 'Jakarta, Indonesia', carrier_website: 'https://cargonesia.co.id' },
      { carrier_id: 'C02', carrier_brand: 'Klik Logistics', carrier_legal_name: 'PT Klik Logistics Putera Harmoni', carrier_hq_location: 'Jakarta, Indonesia', carrier_website: 'https://kliklogistics.co.id' },
      { carrier_id: 'C03', carrier_brand: 'Makharya Cargo', carrier_legal_name: 'PT Makharya Perkasa Transindo', carrier_hq_location: 'Surabaya, Indonesia', carrier_website: 'https://makharyacargo.com' },
    ],
  },
  {
    name: 'alliance_partners',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 2,
    description: 'Mitra aliansi pelayaran global',
    rowCount: 3,
    columns: [
      col('partner_id', 'varchar(10)', { pk: true }),
      col('partner_name', 'varchar(255)'),
      col('country', 'varchar(100)'),
      col('teu', 'double'),
      col('ships', 'double'),
    ],
    sampleRows: [
      { partner_id: 'AP01', partner_name: 'Mediterranean Shipping Company (MSC)', country: 'Switzerland', teu: 7318632, ships: 1000 },
      { partner_id: 'AP02', partner_name: 'Maersk', country: 'Denmark', teu: 4647588, ships: 735 },
      { partner_id: 'AP03', partner_name: 'CMA CGM', country: 'France', teu: 4273202, ships: 723 },
    ],
  },
  {
    name: 'hubs',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 3,
    description: '55 hub pelabuhan/bandara (36 berkoordinat)',
    rowCount: 55,
    columns: [
      col('hub_name', 'varchar(255)', { pk: true }),
      col('hub_operator', 'text'),
      col('latitude', 'varchar(100)'),
      col('longitude', 'varchar(100)'),
      col('details', 'text'),
    ],
    sampleRows: [
      { hub_name: 'Port of Tanjung Priok', hub_operator: 'PT Pelabuhan Indonesia', latitude: '-6.1045', longitude: '106.8805', details: 'Main sea hub Jakarta' },
      { hub_name: 'TPK New Makassar Terminal 1', hub_operator: 'PT Pelindo Terminal Petikemas', latitude: '-5.1186', longitude: '119.4066', details: 'Eastern Indonesia hub' },
    ],
  },
  {
    name: 'warehouses',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 4,
    description: '100 gudang & fasilitas berikat (PPLBI)',
    rowCount: 100,
    columns: [
      col('warehouse_id', 'varchar(10)', { pk: true }),
      col('facility_type', 'varchar(150)'),
      col('warehouse_name', 'varchar(255)'),
      col('owner', 'varchar(255)'),
      col('capacity', 'varchar(150)'),
      col('condition', 'varchar(150)'),
      col('permit_no', 'varchar(100)'),
      col('city', 'varchar(150)'),
      col('address', 'text'),
    ],
    sampleRows: [
      { warehouse_id: 'WH001', facility_type: 'PLB Industri Besar (PLB)', warehouse_name: 'PT BINA SINAR AMITY', owner: null, capacity: null, condition: null, permit_no: '0075A/PPLBI/0125', city: 'KOTA BARU', address: 'Desa tarjun, Kec. Kelumpang Hilir, Kotabaru' },
      { warehouse_id: 'WH002', facility_type: 'PLB Industri Besar (PLB)', warehouse_name: 'PT BINA SINAR AMITY', owner: null, capacity: null, condition: null, permit_no: '0076A/PPLBI/0125', city: 'DUMAI', address: 'Jl. Kelapa RT.017 RW 00 Kel. Lubuk Gaung' },
    ],
  },
  {
    name: 'country_lpi',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 5,
    description: 'World Bank Logistics Performance Index',
    rowCount: 1,
    columns: [
      col('country', 'varchar(100)', { pk: true }),
      col('year', 'int'),
      col('overall', 'double'),
      col('customs', 'double'),
      col('infrastructure', 'double'),
      col('international_shipments', 'double'),
      col('competence', 'double'),
      col('tracking', 'double'),
      col('timeliness', 'double'),
    ],
    sampleRows: [
      { country: 'Indonesia', year: 2022, overall: 3.0, customs: 2.8, infrastructure: 2.9, international_shipments: 3.0, competence: 2.9, tracking: 3.0, timeliness: 3.3 },
    ],
  },
  {
    name: 'equipment_specs',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 6,
    description: '8 spesifikasi kontainer laut & Air ULD',
    rowCount: 8,
    columns: [
      col('spec_id', 'varchar(10)', { pk: true }),
      col('equipment_type', 'varchar(150)'),
      col('tare_kg', 'double'),
      col('payload_kg', 'double'),
      col('capacity_m3', 'double'),
      col('dimensions', 'varchar(150)'),
    ],
    sampleRows: [
      { spec_id: 'S01', equipment_type: 'Dry Container', tare_kg: 2300, payload_kg: 25000, capacity_m3: 33.2, dimensions: '5.9 mx2.35 mx2.39 m' },
      { spec_id: 'S06', equipment_type: 'LD2', tare_kg: null, payload_kg: null, capacity_m3: 3.5, dimensions: null },
    ],
  },
  {
    name: 'transport_modes',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 7,
    description: '6 klasifikasi moda transportasi',
    rowCount: 6,
    columns: [col('transport_mode', 'varchar(100)', { pk: true })],
    sampleRows: [
      { transport_mode: 'Darat' },
      { transport_mode: 'Darat / Laut' },
      { transport_mode: 'Darat / Multimodal' },
      { transport_mode: 'Laut' },
      { transport_mode: 'Laut / RoRo / Pelni' },
      { transport_mode: 'Udara' },
    ],
  },
  {
    name: 'coldchain_commodities',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 8,
    description: '4 komoditas rantai dingin',
    rowCount: 4,
    columns: [
      col('commodity_id', 'varchar(10)', { pk: true }),
      col('commodity_name', 'varchar(150)'),
      col('temp_range', 'varchar(100)'),
      col('humidity', 'varchar(100)'),
      col('shelf_life', 'varchar(100)'),
    ],
    sampleRows: [
      { commodity_id: 'CM01', commodity_name: 'Apples', temp_range: '30 - 40F', humidity: '90-95', shelf_life: '1-12 months' },
      { commodity_id: 'CM04', commodity_name: 'Cucumbers', temp_range: '50 - 55F', humidity: '95', shelf_life: '10-14 days' },
    ],
  },
  {
    name: 'incoterms',
    group: 'core_3nf',
    erdColumn: 'left',
    erdOrder: 9,
    description: '5 aturan tanggung jawab Incoterms',
    rowCount: 5,
    columns: [
      col('incoterm_code', 'varchar(10)', { pk: true }),
      col('export_responsibility', 'varchar(50)'),
      col('main_carriage_responsibility', 'varchar(50)'),
      col('insurance_responsibility', 'varchar(50)'),
      col('import_responsibility', 'varchar(50)'),
    ],
    sampleRows: [
      { incoterm_code: 'EXW', export_responsibility: 'Buyer', main_carriage_responsibility: 'Buyer', insurance_responsibility: 'Buyer', import_responsibility: 'Buyer' },
      { incoterm_code: 'FOB', export_responsibility: 'Seller', main_carriage_responsibility: 'Buyer', insurance_responsibility: 'Buyer', import_responsibility: 'Buyer' },
    ],
  },

  // Middle Column (7 Routes, Locations & Junctions)
  {
    name: 'routes',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 1,
    description: '78 koridor rute milik carrier',
    rowCount: 78,
    columns: [
      col('route_id', 'varchar(10)', { pk: true }),
      col('route_title', 'varchar(255)', { nullable: false }),
      col('carrier_id', 'varchar(10)', { fk: ['carriers', 'carrier_id'] }),
      col('primary_tariff_source_url', 'text'),
    ],
    sampleRows: [
      { route_id: 'R001', route_title: 'Jakarta - Sulawesi Selatan', carrier_id: 'C01', primary_tariff_source_url: 'https://cargonesia.co.id' },
      { route_id: 'R002', route_title: 'Bandung - Lampung', carrier_id: 'C02', primary_tariff_source_url: 'https://kliklogistics.co.id' },
    ],
  },
  {
    name: 'carrier_alliance_partners',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 2,
    description: 'Relasi M:N carrier & aliansi global',
    rowCount: 9,
    columns: [
      col('carrier_id', 'varchar(10)', { pk: true, fk: ['carriers', 'carrier_id'] }),
      col('partner_id', 'varchar(10)', { pk: true, fk: ['alliance_partners', 'partner_id'] }),
    ],
    sampleRows: [
      { carrier_id: 'C01', partner_id: 'AP01' },
      { carrier_id: 'C01', partner_id: 'AP02' },
    ],
  },
  {
    name: 'destinations',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 3,
    description: '235 kota tujuan (case-sensitive key)',
    rowCount: 235,
    columns: [
      col('destination_city_raw', 'varchar(150)', { pk: true }),
      col('destination_unlocode', 'varchar(10)'),
      col('hub_name', 'varchar(255)', { fk: ['hubs', 'hub_name'] }),
    ],
    sampleRows: [
      { destination_city_raw: 'Makassar', destination_unlocode: 'IDUPG', hub_name: 'TPK New Makassar Terminal 1' },
      { destination_city_raw: 'Pekanbaru', destination_unlocode: 'IDPKU', hub_name: 'Sultan Syarif Kasim II Airport' },
    ],
  },
  {
    name: 'origin_hubs',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 4,
    description: '4 hub asal utama (IDJKT, IDBDO, IDSUB, IDMLG)',
    rowCount: 4,
    columns: [
      col('origin_unlocode', 'varchar(10)', { pk: true }),
      col('origin_city', 'varchar(100)'),
      col('hub_name', 'varchar(255)', { fk: ['hubs', 'hub_name'] }),
    ],
    sampleRows: [
      { origin_unlocode: 'IDJKT', origin_city: 'Jakarta', hub_name: 'Port of Tanjung Priok' },
      { origin_unlocode: 'IDSUB', origin_city: 'Surabaya', hub_name: 'East Java Port Tanjung Perak' },
    ],
  },
  {
    name: 'transport_mode_equipment',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 5,
    description: 'Relasi M:N moda & equipment specs',
    rowCount: 24,
    columns: [
      col('transport_mode', 'varchar(100)', { pk: true, fk: ['transport_modes', 'transport_mode'] }),
      col('spec_id', 'varchar(10)', { pk: true, fk: ['equipment_specs', 'spec_id'] }),
    ],
    sampleRows: [
      { transport_mode: 'Laut / RoRo / Pelni', spec_id: 'S01' },
      { transport_mode: 'Udara', spec_id: 'S06' },
    ],
  },
  {
    name: 'transport_mode_commodities',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 6,
    description: 'Relasi M:N moda & komoditas rantai dingin',
    rowCount: 24,
    columns: [
      col('transport_mode', 'varchar(100)', { pk: true, fk: ['transport_modes', 'transport_mode'] }),
      col('commodity_id', 'varchar(10)', { pk: true, fk: ['coldchain_commodities', 'commodity_id'] }),
    ],
    sampleRows: [
      { transport_mode: 'Laut', commodity_id: 'CM01' },
      { transport_mode: 'Udara', commodity_id: 'CM04' },
    ],
  },
  {
    name: 'transport_mode_incoterms',
    group: 'core_3nf',
    erdColumn: 'middle',
    erdOrder: 7,
    description: 'Relasi M:N moda & Incoterms',
    rowCount: 30,
    columns: [
      col('transport_mode', 'varchar(100)', { pk: true, fk: ['transport_modes', 'transport_mode'] }),
      col('incoterm_code', 'varchar(10)', { pk: true, fk: ['incoterms', 'incoterm_code'] }),
    ],
    sampleRows: [
      { transport_mode: 'Laut', incoterm_code: 'FOB' },
      { transport_mode: 'Udara', incoterm_code: 'CPT' },
    ],
  },

  // Right Column (5 Fact Tariffs, Warehouses & Hub Infra)
  {
    name: 'shipment_records',
    group: 'core_3nf',
    erdColumn: 'right',
    erdOrder: 1,
    description: '251 baris fakta tarif & lead time pengiriman',
    rowCount: 251,
    columns: [
      col('record_id', 'varchar(20)', { pk: true }),
      col('carrier_id', 'varchar(10)', { fk: ['carriers', 'carrier_id'] }),
      col('route_id', 'varchar(10)', { fk: ['routes', 'route_id'] }),
      col('origin_unlocode', 'varchar(10)', { fk: ['origin_hubs', 'origin_unlocode'] }),
      col('destination_city_raw', 'varchar(150)', { fk: ['destinations', 'destination_city_raw'] }),
      col('transport_mode', 'varchar(100)', { fk: ['transport_modes', 'transport_mode'] }),
      col('service_tier', 'varchar(150)'),
      col('tariff_per_kg_raw', 'varchar(100)'),
      col('tariff_idr_parsed', 'double'),
      col('min_weight_raw', 'varchar(100)'),
      col('min_weight_kg', 'double'),
      col('lead_time_raw', 'varchar(100)'),
      col('route_notes', 'text'),
      col('lpi_country', 'varchar(100)', { fk: ['country_lpi', 'country'] }),
      col('scraped_at', 'varchar(50)'),
    ],
    sampleRows: [
      {
        record_id: 'LOG-0034',
        carrier_id: 'C01',
        route_id: 'R001',
        origin_unlocode: 'IDJKT',
        destination_city_raw: 'Wajo',
        transport_mode: 'Laut / RoRo / Pelni',
        service_tier: 'Cargo Laut Reguler',
        tariff_per_kg_raw: 'Rp9.000',
        tariff_idr_parsed: 9000,
        min_weight_raw: '100 Kg',
        min_weight_kg: 100,
        lead_time_raw: '7-9 HARI',
        route_notes: 'SEJAK KAPAL/TRUK BERANGKAT',
        lpi_country: 'Indonesia',
        scraped_at: '2026-12-09T10:40:28Z',
      },
      {
        record_id: 'LOG-0035',
        carrier_id: 'C02',
        route_id: 'R002',
        origin_unlocode: 'IDBDO',
        destination_city_raw: 'LAMPUNG',
        transport_mode: 'Darat / Multimodal',
        service_tier: 'Cargo Reguler',
        tariff_per_kg_raw: 'Rp4.500',
        tariff_idr_parsed: 4500,
        min_weight_raw: '50 Kg',
        min_weight_kg: 50,
        lead_time_raw: '50 Kg',
        route_notes: null,
        lpi_country: 'Indonesia',
        scraped_at: '2026-12-09T10:39:52Z',
      },
    ],
  },
  {
    name: 'origin_hub_warehouses',
    group: 'core_3nf',
    erdColumn: 'right',
    erdOrder: 2,
    description: 'Relasi M:N origin hub & gudang',
    rowCount: 28,
    columns: [
      col('origin_unlocode', 'varchar(10)', { pk: true, fk: ['origin_hubs', 'origin_unlocode'] }),
      col('warehouse_id', 'varchar(10)', { pk: true, fk: ['warehouses', 'warehouse_id'] }),
    ],
    sampleRows: [
      { origin_unlocode: 'IDJKT', warehouse_id: 'WH001' },
      { origin_unlocode: 'IDSUB', warehouse_id: 'WH004' },
    ],
  },
  {
    name: 'destination_city_warehouses',
    group: 'core_3nf',
    erdColumn: 'right',
    erdOrder: 3,
    description: 'Relasi M:N kota tujuan & gudang',
    rowCount: 72,
    columns: [
      col('destination_city_raw', 'varchar(150)', { pk: true, fk: ['destinations', 'destination_city_raw'] }),
      col('warehouse_id', 'varchar(10)', { pk: true, fk: ['warehouses', 'warehouse_id'] }),
    ],
    sampleRows: [
      { destination_city_raw: 'DUMAI', warehouse_id: 'WH002' },
      { destination_city_raw: 'BANDAR LAMPUNG', warehouse_id: 'WH003' },
    ],
  },
  {
    name: 'hub_berths',
    group: 'core_3nf',
    erdColumn: 'right',
    erdOrder: 4,
    description: '12 data dermaga pada origin hubs',
    rowCount: 12,
    columns: [
      col('origin_unlocode', 'varchar(10)', { pk: true, fk: ['origin_hubs', 'origin_unlocode'] }),
      col('berth_seq', 'int', { pk: true }),
      col('terminal_name', 'varchar(255)'),
      col('quantity_text', 'varchar(150)'),
      col('length_text', 'varchar(150)'),
      col('length_m', 'double'),
      col('draft_text', 'varchar(150)'),
    ],
    sampleRows: [
      { origin_unlocode: 'IDJKT', berth_seq: 1, terminal_name: 'JICT & Koja', quantity_text: '42', length_text: '6,329m', length_m: 6329, draft_text: '14.0m' },
    ],
  },
  {
    name: 'hub_facilities',
    group: 'core_3nf',
    erdColumn: 'right',
    erdOrder: 5,
    description: '20 fasilitas crane & alat origin hubs',
    rowCount: 20,
    columns: [
      col('origin_unlocode', 'varchar(10)', { pk: true, fk: ['origin_hubs', 'origin_unlocode'] }),
      col('item_seq', 'int', { pk: true }),
      col('facility_type', 'varchar(255)'),
      col('capacity_text', 'varchar(150)'),
    ],
    sampleRows: [
      { origin_unlocode: 'IDJKT', item_seq: 1, facility_type: 'Quay Container Crane (QCC)', capacity_text: '40–65 Ton' },
    ],
  },

  // App & Auth Tables (3)
  {
    name: 'users',
    group: 'app_auth',
    erdColumn: 'app',
    erdOrder: 1,
    description: 'Akun autentikasi & RBAC (terpisah dari 21 tabel inti)',
    rowCount: 2,
    columns: [
      col('user_id', 'int', { pk: true }),
      col('username', 'varchar(50)', { nullable: false }),
      col('email', 'varchar(255)', { nullable: false }),
      col('password_hash', 'varchar(255)', { nullable: false }),
      col('role', "enum('user','admin')", { nullable: false }),
      col('created_at', 'timestamp', { nullable: false }),
      col('updated_at', 'timestamp', { nullable: false }),
    ],
    sampleRows: [
      { user_id: 1, username: 'admin', email: 'admin@logistics.local', role: 'admin', created_at: '2026-12-21T08:00:00Z', updated_at: '2026-12-21T08:00:00Z' },
      { user_id: 2, username: 'pengirim', email: 'pengirim@logistics.local', role: 'user', created_at: '2026-12-21T08:00:00Z', updated_at: '2026-12-21T08:00:00Z' },
    ],
  },
  {
    name: 'saved_searches',
    group: 'app_auth',
    erdColumn: 'app',
    erdOrder: 2,
    description: 'Daftar pencarian tersimpan milik user',
    rowCount: 0,
    columns: [
      col('search_id', 'int', { pk: true }),
      col('user_id', 'int', { fk: ['users', 'user_id'], nullable: false }),
      col('label', 'varchar(120)'),
      col('origin_unlocode', 'varchar(10)'),
      col('destination_query', 'varchar(150)', { nullable: false }),
      col('weight_kg', 'double', { nullable: false }),
      col('length_cm', 'double'),
      col('width_cm', 'double'),
      col('height_cm', 'double'),
      col('cargo_type', "enum('regular','coldchain')", { nullable: false }),
      col('commodity_id', 'varchar(10)'),
      col('transport_mode', 'varchar(100)'),
      col('carrier_id', 'varchar(10)'),
      col('created_at', 'timestamp', { nullable: false }),
    ],
    sampleRows: [],
  },
  {
    name: 'calculation_history',
    group: 'app_auth',
    erdColumn: 'app',
    erdOrder: 3,
    description: 'Riwayat kalkulasi otomatis milik user',
    rowCount: 0,
    columns: [
      col('history_id', 'int', { pk: true }),
      col('user_id', 'int', { fk: ['users', 'user_id'], nullable: false }),
      col('origin_unlocode', 'varchar(10)'),
      col('destination_query', 'varchar(150)', { nullable: false }),
      col('weight_kg', 'double', { nullable: false }),
      col('length_cm', 'double'),
      col('width_cm', 'double'),
      col('height_cm', 'double'),
      col('cargo_type', "enum('regular','coldchain')", { nullable: false }),
      col('commodity_id', 'varchar(10)'),
      col('selected_record_id', 'varchar(20)'),
      col('estimated_tariff_idr', 'double'),
      col('billable_weight_kg', 'double'),
      col('result_count', 'int', { nullable: false }),
      col('created_at', 'timestamp', { nullable: false }),
    ],
    sampleRows: [],
  },
];

export const FALLBACK_RELATIONSHIPS: SchemaRelationship[] = FALLBACK_SCHEMA_TABLES.flatMap(
  (t) =>
    t.columns
      .filter((c) => c.isForeignKey && c.referencesTable && c.referencesColumn)
      .map((c) => ({
        fromTable: t.name,
        fromColumn: c.name,
        toTable: c.referencesTable!,
        toColumn: c.referencesColumn!,
      })),
);
