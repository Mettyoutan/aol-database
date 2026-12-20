# ADR-0001: Konsep Aplikasi Cargo Route Finder & Interactive Logistics Map

- **Status:** Proposed (menunggu kesepakatan tim)
- **Tanggal:** 2026-12-20
- **Stack:** MySQL (XAMPP) · Express.js (`backend/`) · Next.js App Router (`frontend/`) · Leaflet + OpenStreetMap

---

## Konteks

Proyek ini menggunakan dataset kargo domestik Indonesia berstruktur **21 tabel 3NF** (`database/schema_mysql.sql` dan `database/seed_data.sql`). Karakteristik data aktual yang tersedia saat ini:

- **Tarif & Rute:** 251 `shipment_records` (100% memiliki `tariff_idr_parsed` numerik), 78 `routes`, 5 `carriers`, dan 6 `transport_modes`.
- **Cakupan Asal & Tujuan:** 4 `origin_hubs` (Jakarta, Bandung, Surabaya, Malang) menuju 235 `destinations` (244 pasangan unik asal→tujuan; 7 pasangan memiliki 2 opsi ekspedisi, sisanya 1 opsi).
- **Jaringan Hub & Gudang:** 55 `hubs` (**36 hub memiliki koordinat `latitude`/`longitude`** dalam format campuran DMS dan desimal; 79 kota tujuan terhubung ke `hub_name`), 12 `hub_berths`, 20 `hub_facilities`, dan 100 `warehouses` yang terhubung ke hub asal (`origin_hub_warehouses`) dan kota tujuan (`destination_city_warehouses`).
- **Referensi Logistik:** 8 `equipment_specs` (kontainer laut & ULD udara), 5 `incoterms`, 4 `coldchain_commodities`, 3 `alliance_partners`, dan 1 `country_lpi` (Indonesia 2022).

Tim menginginkan aplikasi web untuk mencari rute pengiriman asal ke tujuan beserta tarifnya, dengan pengalaman visual peta interaktif ala "Google Maps untuk kargo domestik". Namun, dataset tidak menyediakan data lalu lintas real-time, jalur jalan raya turn-by-turn, ataupun tarif tol/BBM per kilometer.

---

## Keputusan

Kita akan membangun aplikasi web **Cargo Route Finder & Interactive Logistics Map** yang menggabungkan pencarian rute & tarif dengan visualisasi peta jaringan hub secara realistis berdasarkan 21 tabel yang ada.

### Ruang Lingkup Fitur (In-Scope)

1. **Pencarian Rute & Kalkulator Estimasi Tarif**
   - Filter **Hub Asal** (4 hub atau "Semua Asal"), pencarian **Kota Tujuan** (*case-insensitive*), filter **Moda Transportasi** & **Carrier**, serta input **Berat Barang (kg)**.
   - Perhitungan estimasi biaya otomatis berdasarkan `tariff_idr_parsed × max(berat_input, min_weight_kg)`.
   - Pengurutan hasil berdasarkan efisiensi dari data DB: **Termurah** dan **Estimasi Tercepat** (`lead_time_raw`).

2. **Peta Interaktif Jaringan Hub & Deteksi Hub Terdekat**
   - Menggunakan **Leaflet + OpenStreetMap** (tanpa biaya API).
   - Menampilkan marker hub/pelabuhan/bandara yang memiliki koordinat (`hubs`) serta menggambar garis jalur dari hub asal ke hub tujuan saat rute dipilih.
   - Fitur **"Gunakan Lokasi Saya"** (Browser Geolocation) untuk menghitung dan memilih **hub asal terdekat** dari 4 hub yang tersedia secara otomatis.

3. **Halaman Detail Rute & Panduan Pengiriman (Cakupan Penuh 21 Tabel)**
   - Profil `carriers` beserta mitra aliansi global (`alliance_partners`, `carrier_alliance_partners`).
   - Detail infrastruktur hub asal (`hubs`, `hub_berths`, `hub_facilities`).
   - Daftar gudang di kota asal dan kota tujuan (`warehouses`, `origin_hub_warehouses`, `destination_city_warehouses`).
   - Panduan teknis otomatis sesuai moda transportasi: rekomendasi kontainer/ULD (`equipment_specs`), aturan tanggung jawab (`incoterms`), dan standar komoditas rantai dingin (`coldchain_commodities`).
   - Ringkasan analitik & indeks performa logistik Indonesia (`country_lpi`).

4. **Autentikasi & Dashboard Admin (CRUD)**
   - Peran **User**: pencarian rute, peta interaktif, kalkulator tarif, dan detail logistik.
   - Peran **Admin**: manajemen data (Create, Read, Update, Delete) untuk `shipment_records`, `routes`, `carriers`, dan `warehouses` guna memenuhi kebutuhan fungsionalitas basis data.

### Di Luar Ruang Lingkup (Out-of-Scope)

- **Real-time traffic & navigasi jalan raya turn-by-turn** (tidak ada di dataset dan memerlukan API routing berbayar).
- **Perhitungan biaya tol, BBM, atau ongkir per kilometer** (tarif di dataset adalah tarif ekspedisi *flat rate per kg*).
- **Tarif langsung dari sembarang koordinat GPS** di luar 4 `origin_hubs` (ditangani melalui rekomendasi hub asal terdekat).

---

## Konsekuensi & Catatan Teknis

- **Integritas 21 Tabel 3NF Tetap Terjaga:** Seluruh 21 tabel inti di `database/schema_mysql.sql` beserta baris data asli tidak diubah. Jika fitur login memerlukan penyimpanan di database, tabel autentikasi akan ditambahkan secara terpisah tanpa memodifikasi struktur 21 tabel inti.
- **Normalisasi Koordinat di Aplikasi:** Karena `hubs.latitude` dan `hubs.longitude` berisi format campuran (DMS seperti `06°6’20” S` dan desimal seperti `-6.90063`), backend/frontend akan menyediakan utility parser koordinat tanpa mengubah data mentah di database.
- **Pencarian Case-Insensitive pada `destinations`:** Kolom `destination_city_raw` menggunakan `COLLATE utf8mb4_bin` untuk menjaga keunikan key asli (misal `PEKANBARU` vs `Pekanbaru`). Query pencarian rute akan menggunakan pencocokan *case-insensitive* (misal `LOWER(destination_city_raw) LIKE LOWER(?)`) agar semua variasi kota tampil saat dicari.
- **Fallback Kota Tanpa Koordinat Hub:** Untuk kota tujuan yang belum terhubung ke `hub_name` berkoordinat, peta tetap menampilkan hub asal dan informasi rute/gudang pada panel detail tanpa error.

---

## Langkah Selanjutnya

1. Review dan finalisasi keputusan ini bersama tim (ubah status menjadi `Accepted` jika sudah disetujui).
2. Susun spesifikasi endpoint API `backend/` dan struktur halaman `frontend/`.
3. Implementasi bertahap: setup MySQL & seed → Backend Express API → Frontend Next.js & Peta Interaktif → Login & Admin CRUD.

---

## Amandemen (2026-12-20): Migrasi Peta ke MapLibre GL JS + Pos Nusantara Daylight Vector Chart

Evaluasi teknis dan visual menunjukkan bahwa tile raster publik `tile.openstreetmap.org` sering mengalami throttling/blank tile serta menampilkan noise peta jalan asing yang bertentangan dengan estetika *Pos Nusantara*. Untuk menjaga keandalan demo dan kualitas kartografi tanpa biaya API:

- **Engine Peta:** Bermigrasi dari Leaflet raster ke **MapLibre GL JS** (`maplibre-gl`) dengan custom daylight vector style *Pos Nusantara* (`#dce8ee` laut, `#f4f0e6` daratan Indonesia, negara tetangga diredam tanpa label kota asing).
- **Offline-Safe Fallback:** Menyertakan geometri kepulauan Indonesia & Asia Tenggara (`Natural Earth 50m`) secara lokal di `frontend/src/data/nusantaraGeo.json`, diperkaya secara progresif (non-blocking) oleh vector detail `OpenFreeMap` saat online.
- **Geometri Rute Sesuai Moda & Perspektif 2.5D/3D:** Mendukung toggle 2D/2.5D (`pitch`), jalur laut melalui selat-selat Indonesia asli (*Laut Jawa*, *Selat Makassar*, *Selat Malaka*, *Laut Banda*), koridor darat Trans-Jawa/Trans-Sumatra, serta busur terbang parabolik 3D WebGL khusus untuk moda **Udara**.
