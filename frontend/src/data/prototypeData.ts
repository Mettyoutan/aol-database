// PROTOTYPE DATA — In-memory snapshot mirroring the 21-table 3NF logistics_db schema.
// Uses exact domain terminology from GLOSSARY.md. No backend persistence required.

export type TransportMode =
  | 'Laut / RoRo / Pelni'
  | 'Darat / Multimodal'
  | 'Laut'
  | 'Darat / Laut'
  | 'Darat'
  | 'Udara';

export interface AlliancePartner {
  partnerId: string;
  partnerName: string;
  country: string;
  teu: number;
  ships: number;
}

export interface Carrier {
  carrierId: string;
  carrierBrand: string;
  carrierLegalName: string;
  carrierHqLocation: string;
  carrierWebsite: string;
  alliancePartnerIds: string[];
}

export interface HubBerth {
  berthId: string;
  terminalName: string;
  quantity: string;
  lengthMeters: string;
  draftMeters: string;
}

export interface HubFacility {
  facilityId: string;
  facilityName: string;
  specification: string;
}

export interface Warehouse {
  warehouseId: string;
  warehouseName: string;
  city: string;
  warehouseType: 'Bonded (PLB)' | 'General Cargo' | 'Cold Storage' | 'Port CFS';
  operator: string;
  capacityNote: string;
}

export interface OriginHub {
  originUnlocode: 'IDJKT' | 'IDBDO' | 'IDSUB' | 'IDMLG';
  originCity: string;
  hubName: string;
  hubOperator: string;
  lat: number;
  lng: number;
  berths: HubBerth[];
  facilities: HubFacility[];
  warehouseIds: string[];
}

export interface HubNode {
  id: string;
  hubName: string;
  city: string;
  island: 'Sumatra' | 'Java' | 'Bali & Nusa Tenggara' | 'Kalimantan' | 'Sulawesi' | 'Maluku' | 'Papua';
  kind: 'origin' | 'port' | 'airport';
  originUnlocode?: 'IDJKT' | 'IDBDO' | 'IDSUB' | 'IDMLG';
  lat: number;
  lng: number;
  operator: string;
}

export interface ShipmentRecord {
  recordId: string;
  carrierId: string;
  routeId: string;
  routeTitle: string;
  originUnlocode: 'IDJKT' | 'IDBDO' | 'IDSUB' | 'IDMLG';
  destinationCityRaw: string;
  destinationHubId: string;
  transportMode: TransportMode;
  serviceTier: string;
  tariffIdrParsed: number;
  minWeightKg: number;
  leadTimeRaw: string;
  routeNotes: string;
}

export interface EquipmentSpec {
  specId: string;
  equipmentType: string;
  category: 'Sea Container' | 'Air ULD';
  tareKg: number;
  payloadKg: number;
  capacityM3: number;
  dimensions: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  compatibleModes: TransportMode[];
}

export interface Incoterm {
  incotermCode: string;
  exportResponsibility: 'Buyer' | 'Seller';
  mainCarriageResponsibility: 'Buyer' | 'Seller';
  insuranceResponsibility: 'Buyer' | 'Seller';
  importResponsibility: 'Buyer' | 'Seller';
  compatibleModes: TransportMode[];
}

export interface ColdChainCommodity {
  commodityId: string;
  commodityName: string;
  tempRange: string;
  humidity: string;
  shelfLife: string;
  compatibleModes: TransportMode[];
}

export interface CountryLpi {
  country: string;
  year: number;
  overall: number;
  customs: number;
  infrastructure: number;
  internationalShipments: number;
  competence: number;
  tracking: number;
  timeliness: number;
}

export interface PrototypeFilterState {
  originUnlocode: string; // '' means All Origin Hubs
  destinationQuery: string;
  transportMode: string; // '' means All Modes
  carrierId: string; // '' means All Carriers
  weightKg: number;
  sortBy: 'cheapest' | 'fastest';
}

export const TRANSPORT_MODES: TransportMode[] = [
  'Laut / RoRo / Pelni',
  'Darat / Multimodal',
  'Laut',
  'Darat / Laut',
  'Darat',
  'Udara',
];

export const ALLIANCE_PARTNERS: AlliancePartner[] = [
  {
    partnerId: 'AP01',
    partnerName: 'Mediterranean Shipping Company (MSC)',
    country: 'Switzerland',
    teu: 7318632,
    ships: 1000,
  },
  {
    partnerId: 'AP02',
    partnerName: 'Maersk',
    country: 'Denmark',
    teu: 4647588,
    ships: 735,
  },
  {
    partnerId: 'AP03',
    partnerName: 'CMA CGM',
    country: 'France',
    teu: 4273202,
    ships: 723,
  },
];

export const CARRIERS: Carrier[] = [
  {
    carrierId: 'C01',
    carrierBrand: 'Cargonesia Express',
    carrierLegalName: 'PT Cargonesia Utama Trans',
    carrierHqLocation: 'Jakarta, Indonesia',
    carrierWebsite: 'https://cargonesia.co.id',
    alliancePartnerIds: ['AP01', 'AP02'],
  },
  {
    carrierId: 'C02',
    carrierBrand: 'Klik Logistics',
    carrierLegalName: 'PT Klik Logistics Putera Harmoni',
    carrierHqLocation: 'Jakarta, Indonesia',
    carrierWebsite: 'https://kliklogistics.co.id',
    alliancePartnerIds: ['AP02', 'AP03'],
  },
  {
    carrierId: 'C03',
    carrierBrand: 'Makharya Cargo',
    carrierLegalName: 'PT Makharya Perkasa Transindo',
    carrierHqLocation: 'Surabaya, Indonesia',
    carrierWebsite: 'https://makharyacargo.com',
    alliancePartnerIds: ['AP01'],
  },
  {
    carrierId: 'C04',
    carrierBrand: 'Papandayan Cargo',
    carrierLegalName: 'PT Papandayan Inti Nusantara',
    carrierHqLocation: 'Surabaya / Jakarta, Indonesia',
    carrierWebsite: 'https://www.papandayancargo.com',
    alliancePartnerIds: ['AP03'],
  },
  {
    carrierId: 'C05',
    carrierBrand: 'SNG Logistic (SNG Cargo)',
    carrierLegalName: 'PT SNG Logistik Indonesia',
    carrierHqLocation: 'Tangerang / Jakarta, Indonesia',
    carrierWebsite: 'https://snglogistic.com',
    alliancePartnerIds: ['AP01', 'AP02', 'AP03'],
  },
];

export const WAREHOUSES: Warehouse[] = [
  {
    warehouseId: 'WH-01',
    warehouseName: 'PLB Marunda Center Bonded Hub',
    city: 'Jakarta',
    warehouseType: 'Bonded (PLB)',
    operator: 'PT Cipta Krida Bahari',
    capacityNote: '28,000 m² · Direct Tanjung Priok corridor',
  },
  {
    warehouseId: 'WH-02',
    warehouseName: 'Tanjung Priok CFS Terminal 3',
    city: 'Jakarta',
    warehouseType: 'Port CFS',
    operator: 'PT Pelindo Solusi Logistik',
    capacityNote: '18,500 m² · Container stripping & stuffing',
  },
  {
    warehouseId: 'WH-03',
    warehouseName: 'Bandung Gedebage Dry Port Warehouse',
    city: 'Bandung',
    warehouseType: 'General Cargo',
    operator: 'PT Kereta Api Logistik',
    capacityNote: '12,000 m² · Rail & road intermodal staging',
  },
  {
    warehouseId: 'WH-04',
    warehouseName: 'Tanjung Perak TPS Reefer & Bonded Yard',
    city: 'Surabaya',
    warehouseType: 'Cold Storage',
    operator: 'PT Terminal Petikemas Surabaya',
    capacityNote: '22,000 m² · 1,200 reefer plugs',
  },
  {
    warehouseId: 'WH-05',
    warehouseName: 'Malang Singosari Air Cargo Consolidator',
    city: 'Malang',
    warehouseType: 'General Cargo',
    operator: 'PT Angkasa Pura Logistik',
    capacityNote: '4,800 m² · Fast ULD buildup',
  },
  {
    warehouseId: 'WH-06',
    warehouseName: 'Makassar New Port Logistics Park',
    city: 'Makassar',
    warehouseType: 'Port CFS',
    operator: 'PT Pelindo Terminal Petikemas',
    capacityNote: '16,200 m² · Eastern Indonesia distribution gateway',
  },
  {
    warehouseId: 'WH-07',
    warehouseName: 'Belawan Industrial Bonded Depot',
    city: 'Medan',
    warehouseType: 'Bonded (PLB)',
    operator: 'PT Kawasan Industri Medan',
    capacityNote: '19,000 m² · North Sumatra export-import staging',
  },
  {
    warehouseId: 'WH-08',
    warehouseName: 'Balikpapan Kariangau Heavy Cargo Yard',
    city: 'Balikpapan',
    warehouseType: 'General Cargo',
    operator: 'PT Kaltim Kariangau Terminal',
    capacityNote: '15,400 m² · Mining & project cargo capable',
  },
  {
    warehouseId: 'WH-09',
    warehouseName: 'Bitung International Hub Cold Store',
    city: 'Manado',
    warehouseType: 'Cold Storage',
    operator: 'PT Perikanan Indonesia',
    capacityNote: '6,500 m² · -20°C fisheries & perishable vault',
  },
  {
    warehouseId: 'WH-10',
    warehouseName: 'Jayapura Depapre Transit Warehouse',
    city: 'Jayapura',
    warehouseType: 'Port CFS',
    operator: 'PT Pelindo Regional 4',
    capacityNote: '7,200 m² · Papua sea-toll consolidation',
  },
];

export const ORIGIN_HUBS: OriginHub[] = [
  {
    originUnlocode: 'IDJKT',
    originCity: 'Jakarta',
    hubName: 'Jakarta Port Tanjung Priok',
    hubOperator: 'KPPBC Type A (Customs) Tanjung Priok · Pelindo',
    lat: -6.1056,
    lng: 106.8606,
    berths: [
      { berthId: 'B01', terminalName: 'Container Terminal', quantity: '15 Berths', lengthMeters: '3,193 m', draftMeters: '9–14 m' },
      { berthId: 'B02', terminalName: 'General Cargo Terminal', quantity: '42 Berths', lengthMeters: '6,329 m', draftMeters: '5–11 m' },
      { berthId: 'B03', terminalName: 'Multipurpose Terminal', quantity: '5 Berths', lengthMeters: '772 m', draftMeters: '8–11 m' },
    ],
    facilities: [
      { facilityId: 'F01', facilityName: 'Ship-to-Shore Gantry Cranes', specification: '48 units · Panamax / Post-Panamax' },
      { facilityId: 'F02', facilityName: 'Rubber Tyred Gantry (RTG)', specification: '112 units · Automated yard stacking' },
      { facilityId: 'F03', facilityName: 'Reefer Plug Infrastructure', specification: '3,200+ power sockets for Cold-Chain' },
    ],
    warehouseIds: ['WH-01', 'WH-02'],
  },
  {
    originUnlocode: 'IDBDO',
    originCity: 'Bandung',
    hubName: 'Husein Sastranegara International Airport (BDO)',
    hubOperator: 'Angkasa Pura II / Airport Operator',
    lat: -6.9006,
    lng: 107.576,
    berths: [
      { berthId: 'B04', terminalName: 'Cargo Apron & Freighter Bay', quantity: '4 Bays', lengthMeters: '2,250 m Runway', draftMeters: 'Elevation 2,436 ft' },
    ],
    facilities: [
      { facilityId: 'F04', facilityName: 'Air Cargo ULD Build-Up Deck', specification: 'LD1 / LD2 / LD3 palletizing lines' },
      { facilityId: 'F05', facilityName: 'X-Ray Dual-View Freight Scanners', specification: '4 lanes · Hazardous goods screening' },
    ],
    warehouseIds: ['WH-03'],
  },
  {
    originUnlocode: 'IDSUB',
    originCity: 'Surabaya',
    hubName: 'East Java Port Tanjung Perak Surabaya',
    hubOperator: 'PT Terminal Petikemas Surabaya (TPS)',
    lat: -7.2064,
    lng: 112.7281,
    berths: [
      { berthId: 'B05', terminalName: 'TPS International Container Terminal', quantity: '4 Berths', lengthMeters: '1,000 m', draftMeters: '10.5 m' },
      { berthId: 'B06', terminalName: 'TPS Domestic Container Terminal', quantity: '3 Berths', lengthMeters: '450 m', draftMeters: '7.5 m' },
      { berthId: 'B07', terminalName: 'North & South Jamrud General Cargo', quantity: '12 Berths', lengthMeters: '2,000 m', draftMeters: '7–9 m' },
    ],
    facilities: [
      { facilityId: 'F06', facilityName: 'Container Gantries', specification: '14 STS cranes · Eastern Indonesia gateway' },
      { facilityId: 'F07', facilityName: 'Reachstackers & Side Loaders', specification: '26 heavy-lift units' },
    ],
    warehouseIds: ['WH-04'],
  },
  {
    originUnlocode: 'IDMLG',
    originCity: 'Malang',
    hubName: 'East Java Abdul Rachman Saleh Airport Malang',
    hubOperator: 'Angkasa Pura / Airport Authority',
    lat: -7.9266,
    lng: 112.7145,
    berths: [
      { berthId: 'B08', terminalName: 'Main Cargo Runway & Apron', quantity: '3 Bays', lengthMeters: '2,500 m × 40 m', draftMeters: 'Narrow-body freighter ready' },
    ],
    facilities: [
      { facilityId: 'F08', facilityName: 'Highland Perishable Staging Bay', specification: 'Temperature-controlled agro cargo lane' },
      { facilityId: 'F09', facilityName: 'Express Road Feeder Dock', specification: 'Direct Trans-Java toll link' },
    ],
    warehouseIds: ['WH-05'],
  },
];

export const HUB_NODES: HubNode[] = [
  // 4 Origin Hubs
  { id: 'HUB-JKT', hubName: 'Jakarta Port Tanjung Priok', city: 'Jakarta', island: 'Java', kind: 'origin', originUnlocode: 'IDJKT', lat: -6.1056, lng: 106.8606, operator: 'Pelindo / KPPBC Type A' },
  { id: 'HUB-BDO', hubName: 'Husein Sastranegara Airport (BDO)', city: 'Bandung', island: 'Java', kind: 'origin', originUnlocode: 'IDBDO', lat: -6.9006, lng: 107.576, operator: 'Angkasa Pura II' },
  { id: 'HUB-SUB', hubName: 'East Java Port Tanjung Perak', city: 'Surabaya', island: 'Java', kind: 'origin', originUnlocode: 'IDSUB', lat: -7.2064, lng: 112.7281, operator: 'PT Terminal Petikemas Surabaya' },
  { id: 'HUB-MLG', hubName: 'Abdul Rachman Saleh Airport', city: 'Malang', island: 'Java', kind: 'origin', originUnlocode: 'IDMLG', lat: -7.9266, lng: 112.7145, operator: 'Airport Authority' },
  // Sumatra
  { id: 'HUB-BTJ', hubName: 'Sultan Iskandar Muda Airport', city: 'Banda Aceh', island: 'Sumatra', kind: 'airport', lat: 5.518, lng: 95.4173, operator: 'Angkasa Pura II' },
  { id: 'HUB-MES', hubName: 'North Sumatra Port Belawan Medan', city: 'Medan', island: 'Sumatra', kind: 'port', lat: 3.7875, lng: 98.6928, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-PKU', hubName: 'Sultan Syarif Kasim II Airport', city: 'Pekanbaru', island: 'Sumatra', kind: 'airport', lat: 0.4633, lng: 101.4467, operator: 'Angkasa Pura II' },
  { id: 'HUB-PDG', hubName: 'West Sumatra Port Teluk Bayur', city: 'Padang', island: 'Sumatra', kind: 'port', lat: -0.9959, lng: 100.3705, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-PLM', hubName: 'Sultan Mahmud Badaruddin II Airport', city: 'Palembang', island: 'Sumatra', kind: 'airport', lat: -2.8977, lng: 104.6981, operator: 'Angkasa Pura II' },
  { id: 'HUB-TKG', hubName: 'Radin Inten II International Airport', city: 'Bandar Lampung', island: 'Sumatra', kind: 'airport', lat: -5.2468, lng: 105.1825, operator: 'Angkasa Pura II' },
  { id: 'HUB-BTH', hubName: 'Port of Batu Ampar Batam', city: 'Batam', island: 'Sumatra', kind: 'port', lat: 1.1636, lng: 103.998, operator: 'BP Batam / Pelindo' },
  // Java & Bali
  { id: 'HUB-SRG', hubName: 'Central Java Port Tanjung Emas', city: 'Semarang', island: 'Java', kind: 'port', lat: -6.9421, lng: 110.4238, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-JOG', hubName: 'Yogyakarta Adisutjipto Airport', city: 'Yogyakarta', island: 'Java', kind: 'airport', lat: -7.7869, lng: 110.4313, operator: 'Angkasa Pura I' },
  { id: 'HUB-DPS', hubName: 'Port of Benoa & Ngurah Rai Cargo', city: 'Denpasar', island: 'Bali & Nusa Tenggara', kind: 'port', lat: -8.7467, lng: 115.211, operator: 'Pelindo / Angkasa Pura I' },
  { id: 'HUB-KOE', hubName: 'Port of Tenau Kupang', city: 'Kupang', island: 'Bali & Nusa Tenggara', kind: 'port', lat: -10.1972, lng: 123.5245, operator: 'PT Pelabuhan Indonesia' },
  // Kalimantan
  { id: 'HUB-PNK', hubName: 'Port of Dwikora Pontianak', city: 'Pontianak', island: 'Kalimantan', kind: 'port', lat: -0.0205, lng: 109.338, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-PKY', hubName: 'Tjilik Riwut Airport (PKY)', city: 'Palangkaraya', island: 'Kalimantan', kind: 'airport', lat: -2.2271, lng: 113.9434, operator: 'Angkasa Pura II' },
  { id: 'HUB-BDJ', hubName: 'TPK Banjarmasin Trisakti', city: 'Banjarmasin', island: 'Kalimantan', kind: 'port', lat: -3.3324, lng: 114.5582, operator: 'PT Pelindo Terminal Petikemas' },
  { id: 'HUB-BPN', hubName: 'Port of Semayang Balikpapan', city: 'Balikpapan', island: 'Kalimantan', kind: 'port', lat: -1.2752, lng: 116.8126, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-TRK', hubName: 'TPK Tarakan', city: 'Tarakan', island: 'Kalimantan', kind: 'port', lat: 3.2856, lng: 117.596, operator: 'PT Pelindo Terminal Petikemas' },
  // Sulawesi
  { id: 'HUB-UPG', hubName: 'TPK New Makassar Terminal 1', city: 'Makassar', island: 'Sulawesi', kind: 'port', lat: -5.1186, lng: 119.4066, operator: 'PT Pelindo Terminal Petikemas' },
  { id: 'HUB-PLW', hubName: 'Mutiara Sis Al Jufri Airport', city: 'Palu', island: 'Sulawesi', kind: 'airport', lat: -0.9186, lng: 119.9097, operator: 'Airport Authority' },
  { id: 'HUB-MDC', hubName: 'North Sulawesi Port Bitung / Manado', city: 'Manado', island: 'Sulawesi', kind: 'port', lat: 1.4414, lng: 125.1833, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-KDI', hubName: 'South Sulawesi Port Nusantara Kendari', city: 'Kendari', island: 'Sulawesi', kind: 'port', lat: -3.9722, lng: 122.587, operator: 'PT Pelabuhan Indonesia' },
  // Maluku & Papua
  { id: 'HUB-AMQ', hubName: 'TPK Ambon Yos Sudarso', city: 'Ambon', island: 'Maluku', kind: 'port', lat: -3.6926, lng: 128.1775, operator: 'PT Pelindo Terminal Petikemas' },
  { id: 'HUB-SOQ', hubName: 'Port of Sorong Papua Barat', city: 'Sorong', island: 'Papua', kind: 'port', lat: -0.8819, lng: 131.2518, operator: 'PT Pelabuhan Indonesia' },
  { id: 'HUB-DJJ', hubName: 'TPK Jayapura', city: 'Jayapura', island: 'Papua', kind: 'port', lat: -2.5435, lng: 140.713, operator: 'PT Pelindo Terminal Petikemas' },
];

export const SHIPMENT_RECORDS: ShipmentRecord[] = [
  // Jakarta (IDJKT) corridors
  { recordId: 'LOG-0008', carrierId: 'C01', routeId: 'R001', routeTitle: 'Jakarta – Sulawesi Selatan Sea RoRo', originUnlocode: 'IDJKT', destinationCityRaw: 'Makassar', destinationHubId: 'HUB-UPG', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 5500, minWeightKg: 100, leadTimeRaw: '7-9 HARI', routeNotes: 'SEJAK KAPAL/TRUK BERANGKAT' },
  { recordId: 'LOG-0142', carrierId: 'C02', routeId: 'R024', routeTitle: 'Jakarta – Makassar Express Sea Container', originUnlocode: 'IDJKT', destinationCityRaw: 'Makassar', destinationHubId: 'HUB-UPG', transportMode: 'Laut', serviceTier: 'FCL / LCL Express', tariffIdrParsed: 4800, minWeightKg: 100, leadTimeRaw: '5-7 HARI', routeNotes: 'JADWAL KAPAL CEPAT 2X SEMINGGU' },
  { recordId: 'LOG-0211', carrierId: 'C05', routeId: 'R061', routeTitle: 'Jakarta – Makassar Air Cargo Priority', originUnlocode: 'IDJKT', destinationCityRaw: 'Makassar', destinationHubId: 'HUB-UPG', transportMode: 'Udara', serviceTier: 'Port-to-Door Air Express', tariffIdrParsed: 24500, minWeightKg: 20, leadTimeRaw: '1-2 HARI', routeNotes: 'DIRECT FLIGHT CGK-UPG' },
  { recordId: 'LOG-0041', carrierId: 'C02', routeId: 'R011', routeTitle: 'Jakarta – Sumatra Utara Trans-Sumatra', originUnlocode: 'IDJKT', destinationCityRaw: 'Medan', destinationHubId: 'HUB-MES', transportMode: 'Darat / Multimodal', serviceTier: 'Trucking FTL / LTL', tariffIdrParsed: 3800, minWeightKg: 100, leadTimeRaw: '4-6 HARI', routeNotes: 'VIA TOL TRANS-SUMATRA & FERRY MERAK-BAKAUHENI' },
  { recordId: 'LOG-0188', carrierId: 'C05', routeId: 'R052', routeTitle: 'Jakarta – Medan Sea Container Belawan', originUnlocode: 'IDJKT', destinationCityRaw: 'Medan', destinationHubId: 'HUB-MES', transportMode: 'Laut', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 3400, minWeightKg: 100, leadTimeRaw: '6-8 HARI', routeNotes: 'DIRECT VESSEL PRIOK – BELAWAN' },
  { recordId: 'LOG-0045', carrierId: 'C02', routeId: 'R012', routeTitle: 'Jakarta – Riau Corridor', originUnlocode: 'IDJKT', destinationCityRaw: 'Pekanbaru', destinationHubId: 'HUB-PKU', transportMode: 'Darat', serviceTier: 'Cargo Darat Reguler', tariffIdrParsed: 3200, minWeightKg: 50, leadTimeRaw: '3-5 HARI', routeNotes: 'FREE PICKUP AREA JABODETABEK' },
  { recordId: 'LOG-0046', carrierId: 'C01', routeId: 'R013', routeTitle: 'Jakarta – PEKANBARU Heavy Express', originUnlocode: 'IDJKT', destinationCityRaw: 'PEKANBARU', destinationHubId: 'HUB-PKU', transportMode: 'Darat / Multimodal', serviceTier: 'Cargo Industri', tariffIdrParsed: 3600, minWeightKg: 100, leadTimeRaw: '3-4 HARI', routeNotes: 'CASE-VARIANT KEY PRESERVED FROM CSV' },
  { recordId: 'LOG-0052', carrierId: 'C01', routeId: 'R015', routeTitle: 'Jakarta – Aceh Northern Corridor', originUnlocode: 'IDJKT', destinationCityRaw: 'Banda Aceh', destinationHubId: 'HUB-BTJ', transportMode: 'Darat / Laut', serviceTier: 'Multimodal Reguler', tariffIdrParsed: 6200, minWeightKg: 100, leadTimeRaw: '7-10 HARI', routeNotes: 'ESTIMASI SEJAK TRUK BERANGKAT' },
  { recordId: 'LOG-0059', carrierId: 'C05', routeId: 'R018', routeTitle: 'Jakarta – Batam Free Trade Zone', originUnlocode: 'IDJKT', destinationCityRaw: 'Batam', destinationHubId: 'HUB-BTH', transportMode: 'Laut', serviceTier: 'Sea Freight FTZ', tariffIdrParsed: 4500, minWeightKg: 50, leadTimeRaw: '4-6 HARI', routeNotes: 'TERMASUK DOKUMEN PPFTZ-03' },
  { recordId: 'LOG-0064', carrierId: 'C02', routeId: 'R020', routeTitle: 'Jakarta – Palembang Express Road', originUnlocode: 'IDJKT', destinationCityRaw: 'Palembang', destinationHubId: 'HUB-PLM', transportMode: 'Darat', serviceTier: 'Cargo Darat Cepat', tariffIdrParsed: 2600, minWeightKg: 50, leadTimeRaw: '2-3 HARI', routeNotes: 'TOL TRANS-SUMATRA HARIAN' },
  { recordId: 'LOG-0071', carrierId: 'C01', routeId: 'R022', routeTitle: 'Jakarta – Padang West Coast', originUnlocode: 'IDJKT', destinationCityRaw: 'Padang', destinationHubId: 'HUB-PDG', transportMode: 'Darat', serviceTier: 'Cargo Darat Reguler', tariffIdrParsed: 4100, minWeightKg: 100, leadTimeRaw: '4-6 HARI', routeNotes: 'TRUCKING CDD / FUSO' },
  { recordId: 'LOG-0082', carrierId: 'C05', routeId: 'R027', routeTitle: 'Jakarta – Pontianak Sea Line', originUnlocode: 'IDJKT', destinationCityRaw: 'Pontianak', destinationHubId: 'HUB-PNK', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'RoRo Express', tariffIdrParsed: 4200, minWeightKg: 50, leadTimeRaw: '4-6 HARI', routeNotes: 'KAPAL RORO RUTIN PRIOK – DWIKORA' },
  { recordId: 'LOG-0095', carrierId: 'C02', routeId: 'R031', routeTitle: 'Jakarta – Balikpapan Kalimantan Timur', originUnlocode: 'IDJKT', destinationCityRaw: 'Balikpapan', destinationHubId: 'HUB-BPN', transportMode: 'Laut', serviceTier: 'Container LCL', tariffIdrParsed: 5400, minWeightKg: 100, leadTimeRaw: '6-8 HARI', routeNotes: 'GATEWAY IKN & KALTIM' },
  { recordId: 'LOG-0103', carrierId: 'C01', routeId: 'R035', routeTitle: 'Jakarta – Manado / Bitung Deep Sea', originUnlocode: 'IDJKT', destinationCityRaw: 'Manado', destinationHubId: 'HUB-MDC', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 7800, minWeightKg: 100, leadTimeRaw: '8-11 HARI', routeNotes: 'VIA PELABUHAN BITUNG' },
  { recordId: 'LOG-0118', carrierId: 'C05', routeId: 'R041', routeTitle: 'Jakarta – Jayapura Tol Laut Papua', originUnlocode: 'IDJKT', destinationCityRaw: 'Jayapura', destinationHubId: 'HUB-DJJ', transportMode: 'Laut', serviceTier: 'Pelni / Tol Laut', tariffIdrParsed: 11500, minWeightKg: 100, leadTimeRaw: '12-16 HARI', routeNotes: 'DIRECT PELNI CONTAINER' },
  { recordId: 'LOG-0229', carrierId: 'C04', routeId: 'R068', routeTitle: 'Jakarta – Jayapura Air Freight', originUnlocode: 'IDJKT', destinationCityRaw: 'Jayapura', destinationHubId: 'HUB-DJJ', transportMode: 'Udara', serviceTier: 'Air Cargo Priority', tariffIdrParsed: 48000, minWeightKg: 20, leadTimeRaw: '2-3 HARI', routeNotes: 'ULD PALLETIZED VIA CGK' },
  { recordId: 'LOG-0124', carrierId: 'C02', routeId: 'R044', routeTitle: 'Jakarta – Ambon Maluku Sea Line', originUnlocode: 'IDJKT', destinationCityRaw: 'Ambon', destinationHubId: 'HUB-AMQ', transportMode: 'Laut', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 9800, minWeightKg: 100, leadTimeRaw: '9-12 HARI', routeNotes: 'VIA TPK AMBON' },

  // Surabaya (IDSUB) corridors
  { recordId: 'LOG-0151', carrierId: 'C03', routeId: 'R046', routeTitle: 'Surabaya – Balikpapan RoRo Direct', originUnlocode: 'IDSUB', destinationCityRaw: 'Balikpapan', destinationHubId: 'HUB-BPN', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'RoRo Cepat', tariffIdrParsed: 3500, minWeightKg: 50, leadTimeRaw: '3-5 HARI', routeNotes: 'BERANGKAT SETIAP HARI DARI TANJUNG PERAK' },
  { recordId: 'LOG-0155', carrierId: 'C04', routeId: 'R047', routeTitle: 'Surabaya – Banjarmasin Express Sea', originUnlocode: 'IDSUB', destinationCityRaw: 'Banjarmasin', destinationHubId: 'HUB-BDJ', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 2900, minWeightKg: 50, leadTimeRaw: '2-4 HARI', routeNotes: 'DIRECT PERAK – TRISAKTI' },
  { recordId: 'LOG-0160', carrierId: 'C03', routeId: 'R048', routeTitle: 'Surabaya – Makassar Eastern Gateway', originUnlocode: 'IDSUB', destinationCityRaw: 'Makassar', destinationHubId: 'HUB-UPG', transportMode: 'Laut', serviceTier: 'Container LCL', tariffIdrParsed: 3200, minWeightKg: 50, leadTimeRaw: '3-5 HARI', routeNotes: 'KAPAL KONTAINER RUTIN 3X SEMINGGU' },
  { recordId: 'LOG-0164', carrierId: 'C04', routeId: 'R049', routeTitle: 'Surabaya – Manado Sulawesi Utara', originUnlocode: 'IDSUB', destinationCityRaw: 'Manado', destinationHubId: 'HUB-MDC', transportMode: 'Laut', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 5900, minWeightKg: 100, leadTimeRaw: '6-8 HARI', routeNotes: 'TRANSIT BITUNG' },
  { recordId: 'LOG-0169', carrierId: 'C03', routeId: 'R050', routeTitle: 'Surabaya – Kendari Southeast Sulawesi', originUnlocode: 'IDSUB', destinationCityRaw: 'Kendari', destinationHubId: 'HUB-KDI', transportMode: 'Laut', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 5400, minWeightKg: 100, leadTimeRaw: '5-7 HARI', routeNotes: 'PORT NUSANTARA KENDARI' },
  { recordId: 'LOG-0174', carrierId: 'C04', routeId: 'R051', routeTitle: 'Surabaya – Denpasar Bali Trucking', originUnlocode: 'IDSUB', destinationCityRaw: 'Denpasar', destinationHubId: 'HUB-DPS', transportMode: 'Darat / Laut', serviceTier: 'Overnight Trucking', tariffIdrParsed: 1800, minWeightKg: 30, leadTimeRaw: '1-2 HARI', routeNotes: 'VIA PENYEBERANGAN KETAPANG – GILIMANUK' },
  { recordId: 'LOG-0179', carrierId: 'C03', routeId: 'R053', routeTitle: 'Surabaya – Kupang NTT Sea Corridor', originUnlocode: 'IDSUB', destinationCityRaw: 'Kupang', destinationHubId: 'HUB-KOE', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 5200, minWeightKg: 100, leadTimeRaw: '5-7 HARI', routeNotes: 'DIRECT PERAK – TENAU' },
  { recordId: 'LOG-0183', carrierId: 'C04', routeId: 'R054', routeTitle: 'Surabaya – Sorong Papua Barat', originUnlocode: 'IDSUB', destinationCityRaw: 'Sorong', destinationHubId: 'HUB-SOQ', transportMode: 'Laut', serviceTier: 'Tol Laut Container', tariffIdrParsed: 8400, minWeightKg: 100, leadTimeRaw: '8-11 HARI', routeNotes: 'DIRECT CONTAINER TANJUNG PERAK' },
  { recordId: 'LOG-0185', carrierId: 'C03', routeId: 'R055', routeTitle: 'Surabaya – Jayapura Sea Freight', originUnlocode: 'IDSUB', destinationCityRaw: 'Jayapura', destinationHubId: 'HUB-DJJ', transportMode: 'Laut', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 9200, minWeightKg: 100, leadTimeRaw: '10-13 HARI', routeNotes: 'HARGA TERMASUK BONGKAR PELABUHAN' },
  { recordId: 'LOG-0190', carrierId: 'C04', routeId: 'R056', routeTitle: 'Surabaya – Tarakan North Kalimantan', originUnlocode: 'IDSUB', destinationCityRaw: 'Tarakan', destinationHubId: 'HUB-TRK', transportMode: 'Laut', serviceTier: 'Container LCL', tariffIdrParsed: 5800, minWeightKg: 100, leadTimeRaw: '6-8 HARI', routeNotes: 'VIA TPK TARAKAN' },
  { recordId: 'LOG-0194', carrierId: 'C03', routeId: 'R057', routeTitle: 'Surabaya – Palu Central Sulawesi', originUnlocode: 'IDSUB', destinationCityRaw: 'Palu', destinationHubId: 'HUB-PLW', transportMode: 'Laut / RoRo / Pelni', serviceTier: 'Cargo Laut Reguler', tariffIdrParsed: 5100, minWeightKg: 100, leadTimeRaw: '5-7 HARI', routeNotes: 'VIA PELABUHAN PANTOLOAN' },

  // Bandung (IDBDO) corridors
  { recordId: 'LOG-0201', carrierId: 'C02', routeId: 'R058', routeTitle: 'Bandung – Semarang Trans-Java Road', originUnlocode: 'IDBDO', destinationCityRaw: 'Semarang', destinationHubId: 'HUB-SRG', transportMode: 'Darat', serviceTier: 'Express Road Cargo', tariffIdrParsed: 2100, minWeightKg: 30, leadTimeRaw: '1-2 HARI', routeNotes: 'TOL CIPALI – KALIKANGKUNG' },
  { recordId: 'LOG-0204', carrierId: 'C05', routeId: 'R059', routeTitle: 'Bandung – Denpasar Multimodal', originUnlocode: 'IDBDO', destinationCityRaw: 'Denpasar', destinationHubId: 'HUB-DPS', transportMode: 'Darat / Multimodal', serviceTier: 'Cargo Reguler', tariffIdrParsed: 3400, minWeightKg: 50, leadTimeRaw: '3-4 HARI', routeNotes: 'DOOR-TO-DOOR BALI' },
  { recordId: 'LOG-0208', carrierId: 'C01', routeId: 'R060', routeTitle: 'Bandung – Balikpapan Air Express', originUnlocode: 'IDBDO', destinationCityRaw: 'Balikpapan', destinationHubId: 'HUB-BPN', transportMode: 'Udara', serviceTier: 'Air Freight Priority', tariffIdrParsed: 22000, minWeightKg: 15, leadTimeRaw: '1-2 HARI', routeNotes: 'VIA BDO / CGK AIR FEEDER' },
  { recordId: 'LOG-0214', carrierId: 'C02', routeId: 'R062', routeTitle: 'Bandung – Bandar Lampung Road Ferry', originUnlocode: 'IDBDO', destinationCityRaw: 'Bandar Lampung', destinationHubId: 'HUB-TKG', transportMode: 'Darat / Laut', serviceTier: 'Cargo Reguler', tariffIdrParsed: 2800, minWeightKg: 50, leadTimeRaw: '2-3 HARI', routeNotes: 'VIA MERAK – BAKAUHENI' },

  // Malang (IDMLG) corridors
  { recordId: 'LOG-0231', carrierId: 'C04', routeId: 'R069', routeTitle: 'Malang – Semarang Agro & Dry Cargo', originUnlocode: 'IDMLG', destinationCityRaw: 'Semarang', destinationHubId: 'HUB-SRG', transportMode: 'Darat', serviceTier: 'Trans-Java Trucking', tariffIdrParsed: 1900, minWeightKg: 30, leadTimeRaw: '1-2 HARI', routeNotes: 'TOL PANDAAN – SEMARANG' },
  { recordId: 'LOG-0235', carrierId: 'C03', routeId: 'R070', routeTitle: 'Malang – Yogyakarta Express Road', originUnlocode: 'IDMLG', destinationCityRaw: 'Yogyakarta', destinationHubId: 'HUB-JOG', transportMode: 'Darat', serviceTier: 'Same-Next Day Cargo', tariffIdrParsed: 1700, minWeightKg: 30, leadTimeRaw: '1-2 HARI', routeNotes: 'DIRECT SOUTHERN JAVA CORRIDOR' },
  { recordId: 'LOG-0240', carrierId: 'C04', routeId: 'R072', routeTitle: 'Malang – Palangkaraya Sea-Road Link', originUnlocode: 'IDMLG', destinationCityRaw: 'Palangkaraya', destinationHubId: 'HUB-PKY', transportMode: 'Darat / Laut', serviceTier: 'Multimodal Kalimantan', tariffIdrParsed: 4600, minWeightKg: 50, leadTimeRaw: '5-7 HARI', routeNotes: 'CONSOLIDATION VIA TANJUNG PERAK' },
  { recordId: 'LOG-0244', carrierId: 'C05', routeId: 'R075', routeTitle: 'Malang – Makassar Air Priority', originUnlocode: 'IDMLG', destinationCityRaw: 'Makassar', destinationHubId: 'HUB-UPG', transportMode: 'Udara', serviceTier: 'Air Express ULD', tariffIdrParsed: 21500, minWeightKg: 20, leadTimeRaw: '1-2 HARI', routeNotes: 'COLD-CHAIN COMPATIBLE' },
];

export const EQUIPMENT_SPECS: EquipmentSpec[] = [
  {
    specId: 'S01',
    equipmentType: '20ft Dry Container',
    category: 'Sea Container',
    tareKg: 2300,
    payloadKg: 25000,
    capacityM3: 33.2,
    dimensions: '5.90 m × 2.35 m × 2.39 m',
    lengthM: 5.9,
    widthM: 2.35,
    heightM: 2.39,
    compatibleModes: ['Laut', 'Laut / RoRo / Pelni', 'Darat / Laut', 'Darat / Multimodal'],
  },
  {
    specId: 'S02',
    equipmentType: '40ft Dry Container',
    category: 'Sea Container',
    tareKg: 3750,
    payloadKg: 27600,
    capacityM3: 67.7,
    dimensions: '12.03 m × 2.35 m × 2.39 m',
    lengthM: 12.03,
    widthM: 2.35,
    heightM: 2.39,
    compatibleModes: ['Laut', 'Laut / RoRo / Pelni', 'Darat / Multimodal'],
  },
  {
    specId: 'S03',
    equipmentType: '40ft High Cube Dry Container',
    category: 'Sea Container',
    tareKg: 3940,
    payloadKg: 28560,
    capacityM3: 76.4,
    dimensions: '12.03 m × 2.35 m × 2.70 m',
    lengthM: 12.03,
    widthM: 2.35,
    heightM: 2.7,
    compatibleModes: ['Laut', 'Laut / RoRo / Pelni'],
  },
  {
    specId: 'S04',
    equipmentType: '45ft High Cube Dry Container',
    category: 'Sea Container',
    tareKg: 4820,
    payloadKg: 27860,
    capacityM3: 86.0,
    dimensions: '13.56 m × 2.35 m × 2.70 m',
    lengthM: 13.56,
    widthM: 2.35,
    heightM: 2.7,
    compatibleModes: ['Laut'],
  },
  {
    specId: 'S05',
    equipmentType: 'LD3-45 Air ULD',
    category: 'Air ULD',
    tareKg: 69,
    payloadKg: 1134,
    capacityM3: 3.7,
    dimensions: '1.56 m × 1.53 m × 1.14 m',
    lengthM: 1.56,
    widthM: 1.53,
    heightM: 1.14,
    compatibleModes: ['Udara'],
  },
  {
    specId: 'S07',
    equipmentType: 'LD3 (AKE) Air ULD',
    category: 'Air ULD',
    tareKg: 82,
    payloadKg: 1588,
    capacityM3: 4.5,
    dimensions: '2.00 m × 1.53 m × 1.63 m',
    lengthM: 2.0,
    widthM: 1.53,
    heightM: 1.63,
    compatibleModes: ['Udara'],
  },
  {
    specId: 'S08',
    equipmentType: 'LD1 (AKC) Air ULD',
    category: 'Air ULD',
    tareKg: 95,
    payloadKg: 1588,
    capacityM3: 5.0,
    dimensions: '2.33 m × 1.53 m × 1.63 m',
    lengthM: 2.33,
    widthM: 1.53,
    heightM: 1.63,
    compatibleModes: ['Udara'],
  },
];

export const INCOTERMS: Incoterm[] = [
  { incotermCode: 'EXW', exportResponsibility: 'Buyer', mainCarriageResponsibility: 'Buyer', insuranceResponsibility: 'Buyer', importResponsibility: 'Buyer', compatibleModes: TRANSPORT_MODES },
  { incotermCode: 'FCA', exportResponsibility: 'Seller', mainCarriageResponsibility: 'Buyer', insuranceResponsibility: 'Buyer', importResponsibility: 'Buyer', compatibleModes: TRANSPORT_MODES },
  { incotermCode: 'FAS', exportResponsibility: 'Seller', mainCarriageResponsibility: 'Buyer', insuranceResponsibility: 'Buyer', importResponsibility: 'Buyer', compatibleModes: ['Laut', 'Laut / RoRo / Pelni', 'Darat / Laut'] },
  { incotermCode: 'FOB', exportResponsibility: 'Seller', mainCarriageResponsibility: 'Buyer', insuranceResponsibility: 'Buyer', importResponsibility: 'Buyer', compatibleModes: ['Laut', 'Laut / RoRo / Pelni', 'Darat / Laut'] },
  { incotermCode: 'CPT', exportResponsibility: 'Seller', mainCarriageResponsibility: 'Seller', insuranceResponsibility: 'Buyer', importResponsibility: 'Buyer', compatibleModes: TRANSPORT_MODES },
];

export const COLD_CHAIN_COMMODITIES: ColdChainCommodity[] = [
  { commodityId: 'CM01', commodityName: 'Apples', tempRange: '30 – 40 °F (-1 to 4 °C)', humidity: '90–95%', shelfLife: '1–12 months', compatibleModes: ['Laut', 'Udara', 'Darat / Multimodal'] },
  { commodityId: 'CM02', commodityName: 'Beans, dry', tempRange: '40 – 50 °F (4 to 10 °C)', humidity: '40–50%', shelfLife: '6–10 months', compatibleModes: TRANSPORT_MODES },
  { commodityId: 'CM03', commodityName: 'Cabbage, late', tempRange: '32 °F (0 °C)', humidity: '98–100%', shelfLife: '5–6 months', compatibleModes: ['Laut', 'Laut / RoRo / Pelni', 'Darat'] },
  { commodityId: 'CM04', commodityName: 'Cucumbers', tempRange: '50 – 55 °F (10 to 13 °C)', humidity: '95%', shelfLife: '10–14 days', compatibleModes: ['Udara', 'Darat', 'Darat / Multimodal'] },
];

export const COUNTRY_LPI: CountryLpi = {
  country: 'Indonesia',
  year: 2022,
  overall: 3.0,
  customs: 2.8,
  infrastructure: 2.9,
  internationalShipments: 3.0,
  competence: 2.9,
  tracking: 3.0,
  timeliness: 3.3,
};

// --- Domain Helpers ---

export function computeTariffEstimate(record: ShipmentRecord, requestedWeightKg: number) {
  const safeWeight = Math.max(1, Number.isFinite(requestedWeightKg) ? requestedWeightKg : 1);
  const chargeableWeightKg = Math.max(safeWeight, record.minWeightKg);
  return {
    requestedWeightKg: safeWeight,
    chargeableWeightKg,
    minWeightApplied: safeWeight < record.minWeightKg,
    totalEstimateIdr: record.tariffIdrParsed * chargeableWeightKg,
  };
}

export function parseLeadTimeDays(leadTimeRaw: string): { minDays: number; maxDays: number; avgDays: number } {
  const matches = leadTimeRaw.match(/\d+/g);
  if (!matches || matches.length === 0) {
    return { minDays: 99, maxDays: 99, avgDays: 99 };
  }
  const nums = matches.map(Number);
  const minDays = nums[0];
  const maxDays = nums[1] ?? nums[0];
  return { minDays, maxDays, avgDays: (minDays + maxDays) / 2 };
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findNearestOriginHub(lat: number, lng: number) {
  let nearest = ORIGIN_HUBS[0];
  let bestDist = Infinity;
  for (const hub of ORIGIN_HUBS) {
    const d = haversineKm(lat, lng, hub.lat, hub.lng);
    if (d < bestDist) {
      bestDist = d;
      nearest = hub;
    }
  }
  return { originHub: nearest, distanceKm: Math.round(bestDist) };
}

export function filterAndSortShipments(
  filters: PrototypeFilterState,
  sourceRecords: ShipmentRecord[] = SHIPMENT_RECORDS,
): ShipmentRecord[] {
  const q = filters.destinationQuery.trim().toLowerCase();
  const filtered = sourceRecords.filter((r) => {
    if (filters.originUnlocode && r.originUnlocode !== filters.originUnlocode) return false;
    if (filters.transportMode && r.transportMode !== filters.transportMode) return false;
    if (filters.carrierId && r.carrierId !== filters.carrierId) return false;
    if (q) {
      const origin = ORIGIN_HUBS.find((o) => o.originUnlocode === r.originUnlocode);
      const carrier = CARRIERS.find((c) => c.carrierId === r.carrierId);
      const haystack = `${r.destinationCityRaw} ${r.routeTitle} ${origin?.originCity ?? ''} ${carrier?.carrierBrand ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    if (filters.sortBy === 'fastest') {
      const diff = parseLeadTimeDays(a.leadTimeRaw).avgDays - parseLeadTimeDays(b.leadTimeRaw).avgDays;
      if (diff !== 0) return diff;
    }
    const estA = computeTariffEstimate(a, filters.weightKg).totalEstimateIdr;
    const estB = computeTariffEstimate(b, filters.weightKg).totalEstimateIdr;
    return estA - estB;
  });
}

export function getCarrierById(carrierId: string) {
  return CARRIERS.find((c) => c.carrierId === carrierId);
}

export function getOriginHubByCode(code: string) {
  return ORIGIN_HUBS.find((o) => o.originUnlocode === code);
}

export function getHubById(id: string) {
  return HUB_NODES.find((h) => h.id === id);
}

export function getWarehousesForShipment(record: ShipmentRecord) {
  const origin = getOriginHubByCode(record.originUnlocode);
  const originWh = WAREHOUSES.filter((w) => origin?.warehouseIds.includes(w.warehouseId));
  const destWh = WAREHOUSES.filter(
    (w) => w.city.toLowerCase() === record.destinationCityRaw.toLowerCase(),
  );
  return { originWarehouses: originWh, destinationWarehouses: destWh };
}

export function getModeColor(mode: TransportMode): string {
  switch (mode) {
    case 'Udara':
      return '#f59e0b'; // Amber
    case 'Laut':
    case 'Laut / RoRo / Pelni':
      return '#06b6d4'; // Cyan
    case 'Darat':
      return '#10b981'; // Emerald
    case 'Darat / Laut':
    case 'Darat / Multimodal':
      return '#a855f7'; // Violet
  }
}
