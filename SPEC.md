# Spesifikasi Produk — Nusantara Cargo

**Judul:** Platform Pencarian Rute & Perbandingan Tarif Kargo Multi-Ekspedisi Indonesia (*Multi-Carrier Freight Route & Tariff Comparison Platform for Indonesia*)  
**Nama Produk:** Nusantara Cargo  
**Versi Spesifikasi:** 1.0  
**Tanggal:** 2026-12-21  
**Bahasa Antarmuka:** Bahasa Indonesia (mengacu pada istilah domain resmi di [GLOSSARY.md](./GLOSSARY.md))

---

## 1. Ringkasan Produk & Ruang Lingkup

**Nusantara Cargo** adalah aplikasi web pencarian rute kargo domestik Indonesia, kalkulator estimasi tarif *door-to-door*, perbandingan rute multi-carrier (*Compare Side-by-Side*), eksplorasi jaringan hub pada peta interaktif asli, simulasi muatan 3D (*3D Cargo Visualizer*), serta penjelajah skema basis data 21 tabel 3NF (*Admin Database Schema Viewer*).

### 1.1 Sifat Dataset
- Aplikasi menggunakan **snapshot dataset statis** 21 tabel 3NF (`logistics_db` di [database/schema_mysql.sql](./database/schema_mysql.sql) dan [database/seed_data.sql](./database/seed_data.sql)):
  - `251` `shipment_records` (100% memiliki `tariff_idr_parsed` numerik)
  - `78` `routes`, `5` `carriers`, `6` `transport_modes`
  - `4` `origin_hubs` (`IDJKT` Jakarta, `IDBDO` Bandung, `IDSUB` Surabaya, `IDMLG` Malang)
  - `235` `destinations` (244 pasangan unik asal→tujuan; 7 pasangan memiliki 2 opsi carrier, sisanya 1 opsi)
  - `55` `hubs` (`36` memiliki koordinat `latitude`/`longitude`), `12` `hub_berths`, `20` `hub_facilities`
  - `100` `warehouses` (termasuk gudang berikat / PPLBI di hub asal dan kota tujuan)
  - `8` `equipment_specs` (kontainer laut/darat & Air ULD), `5` `incoterms`, `4` `coldchain_commodities`, `3` `alliance_partners`, `1` `country_lpi` (Indonesia 2022)
- File `database/schema_mysql.sql` dan `database/seed_data.sql` bersifat **read-only / tidak dimodifikasi**.

### 1.2 In-Scope (Termasuk dalam Produk)
1. **Autentikasi Hard Login Wall** tanpa registrasi publik, menyediakan 1 akun **Demo Pengirim** dan 1 akun **Admin** (plus tombol *1-click quick-fill* dan fallback demo session lokal saat backend/MySQL offline).
2. **Pencarian Rute & Kalkulator Estimasi Tarif *Door-to-Door***: input Hub Asal (atau deteksi GPS → Origin Hub terdekat), Kota Tujuan (*case-insensitive*), Berat Aktual (validasi minimum 50 kg), Dimensi opsional ($p \times l \times t$ cm untuk berat volumetrik & volume $\text{m}^3$), Jenis Muatan (`Reguler` vs `Cold-Chain`), filter `Transport Mode`, dan filter `Carrier`.
3. **Peta Interaktif Jaringan Hub** berbasis **Leaflet + OpenStreetMap**, menampilkan marker hub berkoordinat, garis rute asal→tujuan, serta pemetaan GPS ke Origin Hub terdekat via rumus Haversine.
4. **Compare Side-by-Side** untuk membandingkan 2 hingga 4 `Shipment Records` pilihan pengguna secara berdampingan (mendukung lintas carrier, lintas transport mode, maupun lintas origin hub).
5. **Rekomendasi Kontainer / Air ULD Otomatis** sesuai `transport_mode`, berat, dan dimensi, serta handoff konteks ke halaman **3D Cargo Visualizer**.
6. **Detail Referensi 21 Tabel** pada tiap rute (Carrier + Alliance Partners, Origin Hub + Hub Berths + Hub Facilities + Origin Warehouses, Destination + Destination Warehouses, Equipment Specs, Incoterms, Cold-Chain Commodities, Country LPI).
7. **Simpan Pencarian & Riwayat Kalkulasi** per akun pengguna (persisten di MySQL melalui tabel terpisah di `database/schema_auth.sql` dengan fallback `localStorage`).
8. **Admin Database Schema Viewer (Read-Only)** di `/admin/schema` dengan tata letak ERD 3-kolom, inspektor struktur tabel & PK/FK aktual, serta preview data 10–20 baris.

### 1.3 Out-of-Scope (Di Luar Ruang Lingkup Tahap Ini)
- Pemesanan/booking pengiriman, checkout, dan transaksi pembayaran.
- Pelacakan resi (*live shipment tracking*) dan integrasi API live ekspedisi.
- *Automated scraping pipeline* terjadwal (dataset berupa snapshot statis).
- Data lalu lintas *real-time*, navigasi jalan raya *turn-by-turn*, atau tarif berbasis tol/BBM per kilometer.
- Registrasi akun publik (*self-signup*).
- Koreksi otomatis / *fuzzy matching* typo nama kota tujuan (pencarian tetap *case-insensitive substring* atas nama kota di database; penanganan typo ditunda ke iterasi berikutnya).
- **Admin CRUD UI**: halaman Admin pada tahap ini khusus **Schema Viewer read-only** (meski endpoint CRUD admin tersedia di backend, antarmuka tambah/ubah/hapus data berada di luar lingkup UI tahap ini).

---

## 2. Aktor, Autentikasi & Kontrol Akses (RBAC)

### 2.1 Kebijakan Akses (Hard Login Wall)
- Seluruh halaman operasional aplikasi (`/`, `/cargo-visualizer`, `/admin/schema`) berada di balik **hard login wall**.
- Pengguna yang belum memiliki sesi aktif otomatis diarahkan ke `/login`.
- Halaman `/login` hanya menyediakan **form Login** (tab/halaman registrasi publik tidak ditampilkan).

### 2.2 Peran & Akun Siap Pakai
Halaman `/login` menyediakan informasi kredensial dan tombol **1-click quick-fill** untuk dua akun berikut:

| Peran | Role DB | Akses Halaman & Fitur |
| :--- | :--- | :--- |
| **Demo Pengirim** | `user` | Dashboard Peta & Pencarian Rute (`/`), Compare Side-by-Side, Detail Rute 21-Tabel, 3D Cargo Visualizer (`/cargo-visualizer`), Simpan Pencarian, dan Riwayat Kalkulasi. Tidak dapat mengakses `/admin/schema`. |
| **Admin** | `admin` | Seluruh fitur pengirim **ditambah** akses eksklusif ke **Admin Database Schema Viewer** (`/admin/schema`). |

### 2.3 Mekanisme Sesi & Fallback Offline
1. **Jalur Utama (Backend Aktif):** menggunakan Express `/api/auth/login`, `/api/auth/logout`, `/api/auth/me` dengan hashing `bcrypt` (cost 12) dan signed JWT dalam `HttpOnly; SameSite=Lax` cookie.
2. **Fallback Demo Session Lokal (Backend/MySQL Offline):** apabila server Express atau MySQL tidak aktif, frontend mengaktifkan sesi demo lokal untuk akun **Demo Pengirim** maupun **Admin** agar pengujian dan presentasi tetap berjalan mulus dengan banner indikator mode offline yang jujur.

---

## 3. Alur Pengguna & Spesifikasi Fitur Pengirim

### 3.1 Input Pencarian & Error Prevention
1. **Origin Hub (Asal):**
   - Pilihan 4 Origin Hub (`IDJKT` Jakarta, `IDBDO` Bandung, `IDSUB` Surabaya, `IDMLG` Malang) atau `"Semua Hub"`.
   - Tombol **"Gunakan Lokasi Saya"** (Browser Geolocation / preset koordinat) memetakan lokasi pengguna di luar 4 kota hub secara otomatis ke **Origin Hub terdekat** menggunakan jarak Haversine.
2. **Destination (Kota Tujuan):**
   - Autocomplete / input teks pencarian *case-insensitive* (`LOWER(destination_city_raw) LIKE LOWER(?)`) terhadap 235 kota tujuan.
   - Variasi penulisan asli database (misal `PEKANBARU` vs `Pekanbaru`) dipertahankan; typo dari input pengguna dibiarkan apa adanya tanpa autocorrect pada tahap ini.
3. **Berat Aktual (`kg`) — Wajib + Hard Block `< 50 kg`:**
   - Pengguna wajib memasukkan berat aktual minimal **50 kg**.
   - Jika nilai `< 50 kg` (atau `<= 0` / kosong), sistem melakukan **error prevention (hard block)**: kalkulasi tidak dijalankan dan form menampilkan pesan `"Minimal berat untuk shipping adalah 50 kg"`.
   - Jika suatu `Shipment Record` memiliki `min_weight_kg` lebih besar dari berat input (misal rute `Laut / RoRo / Pelni` dengan `min_weight_kg = 100`), kalkulasi tetap berjalan menggunakan `100 kg` dan kartu hasil menampilkan badge **`Ditagih min. 100 kg`**.
4. **Dimensi (`p × l × t` dalam `cm`) — Opsional:**
   - Tiga field numerik opsional: Panjang (`p`), Lebar (`l`), Tinggi (`t`).
   - Jika salah satu field dimensi diisi, ketiga field harus berisi angka `> 0` (jika tidak lengkap, tampilkan pesan validasi untuk melengkapi atau mengosongkan ketiganya).
5. **Jenis Muatan:**
   - **Reguler** (default) atau **Cold-Chain**.
   - Saat **Cold-Chain** dipilih, pengguna memilih 1 dari 4 komoditas pada tabel `coldchain_commodities` (`Apples`, `Beans, dry`, `Cabbage, late`, `Cucumbers`).
6. **Filter Tambahan:**
   - Filter `Transport Mode` (`Semua` atau salah satu dari 6 moda: `Darat`, `Darat / Laut`, `Darat / Multimodal`, `Laut`, `Laut / RoRo / Pelni`, `Udara`).
   - Filter `Carrier` (`Semua` atau salah satu dari 5 carrier: `Klik Logistics`, `SNG Logistic`, `Papandayan Cargo`, `Cargonesia Express`, `Makharya Cargo`).

### 3.2 Aturan Bisnis & Formula Perhitungan Tarif
- **Cakupan Layanan:** tarif pada dataset merepresentasikan estimasi tarif **door-to-door** (*flat rate per kg*).
- **Berat Volumetrik (bila dimensi $p \times l \times t$ diisi dalam cm):**
  - Moda Non-Udara (`Darat`, `Darat / Laut`, `Darat / Multimodal`, `Laut`, `Laut / RoRo / Pelni`):
    $$\text{berat\_volumetrik} = \frac{p \times l \times t}{4000}$$
  - Moda `Udara`:
    $$\text{berat\_volumetrik} = \frac{p \times l \times t}{6000}$$
  - Volume fisik muatan:
    $$\text{volume\_m}^3 = \frac{p \times l \times t}{1\,000\,000}$$
- **Berat Tertagih (*Billable Weight*):**
  $$\text{billable\_weight\_kg} = \max(\text{berat\_aktual\_kg},\ \text{berat\_volumetrik} \lor 0,\ \text{min\_weight\_kg} \lor 50)$$
- **Estimasi Tarif Total (`Tariff Estimate`):**
  $$\text{estimated\_tariff\_idr} = \text{round}(\text{tariff\_idr\_parsed} \times \text{billable\_weight\_kg})$$
- **Transparansi Perhitungan:** UI pada kartu hasil dan panel detail menampilkan rincian berat aktual, berat volumetrik (jika dimensi diisi), minimum berat record, serta `billable_weight_kg` yang dipakai sebagai pengali.

### 3.3 Output Hasil Pencarian, Sorting & Compare Side-by-Side
1. **Metrik Wajib pada Setiap Hasil:**
   - Nama `Carrier` & `Transport Mode` (+ `service_tier` bila ada).
   - **Harga Total** (`Tariff Estimate` dalam Rupiah).
   - **Tarif/kg** (`tariff_idr_parsed`).
   - **Minimum Berat** (`min_weight_kg`, dengan badge penyesuaian bila lebih besar dari berat input).
   - **Estimasi Lead Time** (`lead_time_raw` yang valid dalam hari).
   - **Rekomendasi Equipment Spec** (kontainer atau Air ULD + badge utilisasi).
   - **Metadata Kesegaran Data:** label `Updated at [DD MMM YYYY]` yang diambil dari `scraped_at` masing-masing record (contoh: `Updated at 09 Des 2026`). Jika `scraped_at` kosong/`NULL`, gunakan fallback `2026-12-09` (`Updated at 09 Des 2026`).
2. **Aturan Tampilan Data Kosong / Tidak Valid:**
   - Setiap kolom yang bernilai `NULL` atau kosong ditampilkan sebagai **`Data tidak tersedia`**.
   - Khusus `lead_time_raw`: beberapa baris di dataset mengandung nilai non-durasi seperti `'50 Kg'` atau `'100 Kg'`. Nilai yang gagal diparsing sebagai rentang/jumlah hari wajib ditampilkan sebagai **`Data tidak tersedia`** (tidak menampilkan angka berat di kolom estimasi waktu).
3. **Pengurutan (Sorting):**
   - **Termurah** (default): urut `estimated_tariff_idr` menaik, lalu `tariff_idr_parsed` menaik.
   - **Tercepat**: urut `lead_time.minDays` menaik, lalu `lead_time.maxDays` menaik; record dengan `Lead Time = Data tidak tersedia` diletakkan di bagian bawah daftar.
   - Rute yang hanya memiliki 1 pilihan moda/carrier tetap ditampilkan normal tanpa error atau pesan kosong.
4. **Compare Side-by-Side (2–4 Rute):**
   - Setiap kartu/baris hasil memiliki kontrol centang/pin *"Bandingkan"*.
   - Pengguna dapat memilih **2 sampai 4 `Shipment Records`** secara bebas — termasuk membandingkan **lintas carrier, lintas moda, maupun lintas Origin Hub** menuju kota tujuan yang sama (misal saat Origin Hub = `"Semua Hub"`).
   - Panel/modal Compare Side-by-Side menampilkan kolom perbandingan sejajar: Origin Hub, Destination, Carrier, Transport Mode, Harga Total, Tarif/kg, Billable Weight & Min. Berat, Lead Time, Rekomendasi Equipment Spec (+ utilisasi), serta `Updated at`, dengan penandaan otomatis opsi termurah dan tercepat.

### 3.4 Rekomendasi Kontainer / Air ULD & Handoff 3D Cargo Visualizer
- Pemetaan moda ke peralatan mengikuti tabel relasi `transport_mode_equipment` dan `equipment_specs`:
  - **Non-Udara (`Darat`, `Darat / Laut`, `Darat / Multimodal`, `Laut`, `Laut / RoRo / Pelni`)**: `S01` (20' Dry Container, payload `25.000 kg`, `33,2 m³`), `S02` (40' Dry Container, `27.600 kg`, `67,7 m³`), `S03` (40' High Cube, `28.560 kg`, `76,4 m³`), `S04` (45' High Cube, `27.860 kg`, `86,0 m³`).
  - **Udara**: `S05` (`LD3-45`, `3,7 m³`), `S06` (`LD2`, `3,5 m³`), `S07` (`LD3`, `4,5 m³`), `S08` (`LD1`, `5,0 m³`).
- **Algoritma Rekomendasi Otomatis:**
  1. Ambil daftar `equipment_specs` yang terhubung ke `transport_mode` rute tersebut.
  2. Urutkan dari kapasitas terkecil ke terbesar.
  3. Pilih unit terkecil yang memenuhi `berat_aktual <= payload_kg` (bila `payload_kg` tidak `NULL`) **dan** `volume_m3 <= capacity_m3` (bila dimensi diisi).
  4. **Penanganan khusus Air ULD (`Udara`):** pada dataset aktual, `S05`–`S08` memiliki `tare_kg = NULL`, `payload_kg = NULL`, dan `dimensions = NULL` (hanya `capacity_m3` yang terisi). Jika dimensi tidak diisi pada moda `Udara`, sistem merekomendasikan unit terkecil **`LD2` (`3,5 m³`)** disertai catatan `"Isi dimensi (p×l×t) untuk rekomendasi ULD lebih akurat"`, dan seluruh atribut `NULL` ditampilkan sebagai **`Data tidak tersedia`**.
  5. **Label Utilisasi:**
     - **LCL / Konsolidasi**: utilisasi `< 50%` (berdasarkan maksimum rasio berat/payload atau volume/capacity yang tersedia).
     - **FCL / Optimal**: utilisasi `50%–100%`.
     - **Multi-Unit**: kebutuhan melebihi 1 unit terbesar (`> 100%`), disertai perkiraan jumlah unit (`ceil(...)`).
- **Handoff ke 3D Cargo Visualizer:** tombol *"Simulasikan di 3D Cargo Visualizer"* membuka `/cargo-visualizer` dengan membawa query parameter rute, origin, destination, moda, berat aktual, dimensi ($p, l, t$ bila ada), dan `spec_id` rekomendasi.

### 3.5 Konteks Cold-Chain & Detail Referensi 21 Tabel
- **Mode Cold-Chain:**
  - Karena pada dataset `transport_mode_commodities` seluruh 6 moda terhubung ke 4 komoditas (`Apples`, `Beans, dry`, `Cabbage, late`, `Cucumbers`), pemilihan Cold-Chain tidak menyaring moda keluar, melainkan:
    1. Menampilkan **kartu persyaratan penyimpanan** (`temp_range`, `humidity`, `shelf_life`) untuk komoditas terpilih.
    2. Menampilkan **peringatan otomatis** pada kartu rute jika estimasi maksimum hari (`lead_time.maxDays`) mendekati atau berisiko melebihi batas `shelf_life` komoditas (khususnya komoditas umur simpan pendek seperti `Cucumbers: 10-14 days`).
    3. Menampilkan disclaimer jelas bahwa **estimasi tarif merupakan tarif dasar dan belum termasuk biaya tambahan reefer / pendingin**.
- **Drawer / Halaman Detail Rute (Cakupan 21 Tabel):**
  - Menampilkan `Carrier` & `Alliance Partners` (`teu`, `ships`).
  - Menampilkan `Origin Hub`, `Hub Berths` (berth, panjang, draft), `Hub Facilities` (crane/peralatan), dan `Warehouses` (termasuk fasilitas PPLBI) di kota asal & kota tujuan.
  - Menampilkan `Equipment Specs`, `Incoterms` yang berlaku pada moda tersebut, `Cold-Chain Commodities`, serta skor `Country LPI` Indonesia (`2022`).

### 3.6 Simpan Pencarian & Riwayat Kalkulasi
1. **Riwayat Kalkulasi (Otomatis):**
   - Setiap kali pengguna menjalankan pencarian bervalidasi atau menghitung tarif rute tertentu, sistem mencatat entri riwayat secara otomatis (maksimal 20 entri terbaru ditampilkan per akun).
   - Setiap item menampilkan timestamp, Origin Hub, Destination, berat/dimensi, mode muatan, dan ringkasan tarif/rute terpilih, serta dapat dibuka ulang dengan **1 klik**.
2. **Simpan Pencarian (Manual):**
   - Pengguna dapat menekan tombol *"Simpan Pencarian"* pada hasil pencarian aktif, memberi label opsional (misal `"Kirim Mesin ke Makassar 250kg"`), melihat daftar pencarian tersimpan, membukanya kembali dengan **1 klik**, atau menghapusnya.
3. **Persistensi:**
   - Disimpan ke MySQL pada tabel `saved_searches` dan `calculation_history` (di luar 21 tabel inti, berelasi ke `users.user_id`), dengan fallback `localStorage` per akun saat backend offline.

---

## 4. Spesifikasi Halaman Admin: Database Schema Viewer (`/admin/schema`)

Halaman `/admin/schema` hanya dapat diakses oleh pengguna dengan `role = 'admin'` dan bersifat **read-only** penuh (tanpa form tambah, edit, atau hapus data).

### 4.1 Tiga Komponen Utama
1. **ERD Interaktif 3-Kolom:**
   - Mengadopsi tata letak 3-kolom dari PDF ERD (`dbdiagram.io`) untuk **21 Tabel Inti 3NF**:
     - **Kolom Kiri (Master & Referensi — 9 tabel):** `carriers`, `alliance_partners`, `hubs`, `warehouses`, `country_lpi`, `equipment_specs`, `transport_modes`, `coldchain_commodities`, `incoterms`.
     - **Kolom Tengah (Rute, Lokasi & Relasi M:N — 7 tabel):** `routes`, `carrier_alliance_partners`, `destinations`, `origin_hubs`, `transport_mode_equipment`, `transport_mode_commodities`, `transport_mode_incoterms`.
     - **Kolom Kanan (Fakta Tarif, Gudang & Infrastruktur Hub — 5 tabel):** `shipment_records`, `origin_hub_warehouses`, `destination_city_warehouses`, `hub_berths`, `hub_facilities`.
   - Menampilkan blok terpisah bertanda **Tabel Aplikasi & Autentikasi** untuk 3 tabel pendamping (`users`, `saved_searches`, `calculation_history`) agar batas 21 tabel 3NF tetap jelas saat evaluasi akademik.
   - Mendukung klik pada node tabel dan highlight garis relasi Foreign Key (`PK` ↔ `FK`).
2. **Inspektor Struktur Tabel:**
   - Menampilkan kategori (`Core 3NF` vs `App/Auth`), jumlah baris aktual (`COUNT(*)`), serta daftar kolom aktual dari MySQL `INFORMATION_SCHEMA` / `schema_mysql.sql`: nama kolom, tipe data aktual, key (`PK` / `FK`), status nullable, dan target tabel referensi FK.
3. **Data Preview (Read-Only):**
   - Saat sebuah tabel dipilih, panel preview memuat 10–20 baris pertama dari tabel tersebut (untuk `users`, kolom `password_hash` wajib disembunyikan/dimasking).
   - Nilai `NULL` pada preview ditampilkan sebagai `Data tidak tersedia`.

### 4.2 Audit Sumber Kebenaran Skema (PDF ERD vs `schema_mysql.sql`)
Berdasarkan audit langsung terhadap [database/seed_data.sql](./database/seed_data.sql) dan [database/schema_mysql.sql](./database/schema_mysql.sql), **Admin Schema Viewer wajib mengikuti tata letak 3-kolom PDF ERD, namun menggunakan nama kolom dan tipe data aktual dari `schema_mysql.sql`**. Tipe data tidak dapat diubah mengikuti PDF ERD karena alasan berikut:

| Tabel & Kolom | Di PDF ERD | Di `schema_mysql.sql` & Data Aktual | Dampak jika Diubah ke PDF ERD |
| :--- | :--- | :--- | :--- |
| `carriers.carrier_id`, `routes.route_id`, `alliance_partners.partner_id`, `warehouses.warehouse_id`, `equipment_specs.spec_id`, `coldchain_commodities.commodity_id` | `integer` | `VARCHAR(10)` (`C01`, `R001`, `AP01`, `WH001`, `S01`, `CM01`) | Gagal total saat import karena seluruh PK/FK bertipe kode string alfanumerik. |
| `hubs.latitude`, `hubs.longitude` | `decimal` | `VARCHAR(100)` (17 dari 36 hub berkoordinat memakai format DMS seperti `06°6’20” S`) | Gagal konversi `decimal` untuk 17 baris DMS tanpa menulis ulang data mentah. |
| `hub_berths.quantity_text` | `qty integer` | `VARCHAR(150)` (6 dari 12 baris berisi teks seperti `'International'`, `'General Cargo'`) | Kehilangan / error pada 50% baris `hub_berths`. |
| `warehouses` | 3 kolom (`warehouse_id`, `warehouse_name`, `address`) | 9 kolom (100/100 baris memiliki data aktif di `facility_type`, `permit_no`, `city`, dll.) | Hilangnya informasi utama gudang berikat / PPLBI (`0075A/PPLBI/0125`). |
| `shipment_records.min_weight_kg` | Tidak digambar | `DOUBLE` (di samping `min_weight_raw`) | Rumus kalkulasi tarif dan sorting tidak dapat berjalan di SQL tanpa parsing ulang string. |
| `shipment_records.scraped_at` | `timestamp` | `VARCHAR(50)` berformat ISO-8601 (`2026-12-09T10:40:14Z`) | MySQL menolak literal `T...Z` pada kolom `TIMESTAMP` tanpa transformasi string. |

---

## 5. Spesifikasi Data, Format Standar & Skema Pendamping

### 5.1 Skema Pendamping di `database/schema_auth.sql`
Tanpa menyentuh 21 tabel inti di `database/schema_mysql.sql`, `database/schema_auth.sql` menampung tabel aplikasi berikut:
- `users` (sudah tersedia: `user_id`, `username`, `email`, `password_hash`, `role` `ENUM('user','admin')`, `created_at`, `updated_at`).
- `saved_searches` (baru):
  - `search_id` (`INT AUTO_INCREMENT PRIMARY KEY`)
  - `user_id` (`INT NOT NULL`, `FOREIGN KEY REFERENCES users(user_id) ON DELETE CASCADE`)
  - `label` (`VARCHAR(120)`)
  - `origin_unlocode` (`VARCHAR(10) NULL`)
  - `destination_query` (`VARCHAR(150) NOT NULL`)
  - `weight_kg` (`DOUBLE NOT NULL`)
  - `length_cm`, `width_cm`, `height_cm` (`DOUBLE NULL`)
  - `cargo_type` (`ENUM('regular','coldchain') NOT NULL DEFAULT 'regular'`)
  - `commodity_id` (`VARCHAR(10) NULL`)
  - `transport_mode` (`VARCHAR(100) NULL`)
  - `carrier_id` (`VARCHAR(10) NULL`)
  - `created_at` (`TIMESTAMP DEFAULT CURRENT_TIMESTAMP`)
- `calculation_history` (baru):
  - `history_id` (`INT AUTO_INCREMENT PRIMARY KEY`)
  - `user_id` (`INT NOT NULL`, `FOREIGN KEY REFERENCES users(user_id) ON DELETE CASCADE`)
  - `origin_unlocode` (`VARCHAR(10) NULL`)
  - `destination_query` (`VARCHAR(150) NOT NULL`)
  - `weight_kg` (`DOUBLE NOT NULL`)
  - `length_cm`, `width_cm`, `height_cm` (`DOUBLE NULL`)
  - `cargo_type` (`ENUM('regular','coldchain') NOT NULL DEFAULT 'regular'`)
  - `commodity_id` (`VARCHAR(10) NULL`)
  - `selected_record_id` (`VARCHAR(20) NULL`)
  - `estimated_tariff_idr` (`DOUBLE NULL`)
  - `billable_weight_kg` (`DOUBLE NULL`)
  - `result_count` (`INT NOT NULL DEFAULT 0`)
  - `created_at` (`TIMESTAMP DEFAULT CURRENT_TIMESTAMP`)

### 5.2 Standar Format Tampilan
- **Mata Uang:** `Rp 1.250.000` (pemisah ribuan titik, tanpa desimal untuk nilai bulat Rupiah).
- **Berat & Volume:** `150 kg`, `2,50 m³`.
- **Tanggal Update:** `Updated at DD MMM YYYY` dalam Bahasa Indonesia (mis. `Updated at 09 Des 2026`), sumber dari `scraped_at` dengan fallback `2026-12-09`.
- **Nilai Kosong / Tidak Valid:** `Data tidak tersedia`.

### 5.3 Kebutuhan Kontrak API Tambahan
Selain endpoint yang sudah ada di `backend/src/routes/`:
- **Auth Guard:** seluruh endpoint pencarian, peta, referensi, dan riwayat mewajibkan sesi terautentikasi (`requireAuth`); endpoint `/api/admin/schema*` mewajibkan `requireRole('admin')`.
- **`GET /api/search/routes`:** mendukung parameter opsional `lengthCm`, `widthCm`, `heightCm`, `cargoType`, `commodityId`, mengembalikan `volumetricWeightKg`, `volumeM3`, `billableWeightKg`, rekomendasi `EquipmentSpec` + utilisasi, `updatedAtFormatted`, serta peringatan *shelf life* bila `cargoType=coldchain`.
- **`/api/user/saved-searches` (`GET`, `POST`, `DELETE /:id`):** CRUD pencarian tersimpan milik user yang sedang login.
- **`/api/user/history` (`GET`, `POST`):** daftar & pencatatan otomatis riwayat kalkulasi milik user yang sedang login.
- **`GET /api/admin/schema` & `GET /api/admin/schema/:tableName/preview`:** daftar 21 tabel 3NF + 3 tabel app/auth beserta metadata kolom aktual (`INFORMATION_SCHEMA`), jumlah baris, relasi FK, dan preview 10–20 baris (read-only).

---

## 6. Kebutuhan Non-Fungsional & Penanganan Edge Cases

### 6.1 Kebutuhan Non-Fungsional
- **Target Perangkat & Layout:** **Desktop-first responsive** — dioptimalkan untuk layar desktop/laptop staf logistik (peta penuh, tabel Compare Side-by-Side, 3D Cargo Visualizer, dan ERD 3-kolom), sementara alur pencarian tarif, detail rute, dan riwayat tetap responsif dan nyaman digunakan di layar mobile oleh pelaku UMKM.
- **Integritas Data:** 21 tabel 3NF dan dataset awal tidak dimodifikasi; pencarian kota tujuan tetap *case-insensitive*.

### 6.2 Matriks Edge Cases
| Kondisi / Edge Case | Perilaku Sistem yang Diharapkan |
| :--- | :--- |
| Input berat `< 50 kg` atau kosong/`<= 0` | **Hard block**: tampilkan error `"Minimal berat untuk shipping adalah 50 kg"` dan hentikan kalkulasi. |
| Berat input `50–99 kg` pada rute dengan `min_weight_kg = 100 kg` | Hitung dengan `billable_weight = max(berat, volumetrik, 100)` dan tampilkan badge `"Ditagih min. 100 kg"`. |
| Dimensi diisi sebagian (misal hanya panjang & lebar) | Tampilkan pesan validasi agar melengkapi ketiga nilai (`p`, `l`, `t`) atau mengosongkan ketiganya. |
| Muatan melebihi kapasitas 1 kontainer/ULD terbesar | Tandai status **Multi-Unit** dan tampilkan jumlah unit minimum yang dibutuhkan. |
| Moda `Udara` dengan dimensi kosong | Rekomendasikan `LD2` (`3,5 m³`), tampilkan catatan pengisian dimensi, dan tampilkan `Data tidak tersedia` untuk `tare_kg`, `payload_kg`, `dimensions` yang `NULL`. |
| `lead_time_raw` bernilai `NULL`, kosong, atau non-durasi (mis. `'50 Kg'`) | Tampilkan **`Data tidak tersedia`** dan tempatkan di bagian bawah saat diurutkan berdasarkan **Tercepat**. |
| `scraped_at` bernilai `NULL` / kosong | Fallback ke tanggal `2026-12-09` (`Updated at 09 Des 2026`). |
| Kota tujuan tidak memiliki koordinat `hub_name` | Tampilkan rute dari Origin Hub beserta daftar carrier, tarif, dan gudang kota tujuan tanpa crash di peta Leaflet. |
| Rute hanya memiliki 1 pilihan moda/carrier | Tampilkan hasil secara normal tanpa peringatan error. |
| Backend / MySQL tidak menyala | Aktifkan fallback data lokal dan fallback demo session (`user` / `admin`) + `localStorage` untuk saved search & history, dengan indikator mode offline. |
| Akun `user` mencoba membuka `/admin/schema` | Tolak akses (redirect ke `/` atau tampilkan halaman 403 Akses Ditolak). |
| Pengguna belum login mengakses `/`, `/cargo-visualizer`, atau `/admin/schema` | Redirect otomatis ke `/login`. |
