# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Pengirim kargo bisnis/UMKM dan tim operasional logistik di Indonesia yang login menggunakan akun **Demo Pengirim** untuk membandingkan rute, moda transportasi, berat aktual/volumetrik, dan estimasi ongkos kirim *door-to-door* antar-pulau, membandingkan rute berdampingan (*Compare Side-by-Side*), serta menyimpan pencarian dan riwayat kalkulasi.
- **Secondary:** **Admin** / reviewer presentasi akademik AOL Database yang login ke **Admin Database Schema Viewer (read-only)** untuk mengevaluasi skema relasional 21 tabel 3NF (`logistics_db`) beserta 3 tabel pendamping aplikasi (`users`, `saved_searches`, `calculation_history`).

## Product Purpose

**Nusantara Cargo** adalah aplikasi pencarian rute kargo domestik Indonesia, kalkulator estimasi tarif, eksplorasi jaringan hub logistik pada peta interaktif asli, dan visualisasi muatan kargo 3D berbasis dataset 21 tabel 3NF.

Keberhasilan pada alur utama diukur dari seberapa cepat dan nyaman pengguna:
1. Membuka peta interaktif Indonesia sebagai kanvas utama tanpa gangguan visual yang membingungkan.
2. Mengisi lokasi asal (atau deteksi lokasi sekarang → Origin Hub terdekat) dan kota tujuan.
3. Langsung melihat rute perjalanan di peta asli beserta jarak, estimasi biaya, lead time, dan opsi carrier/moda, lalu menyesuaikan berat barang (kg) secara progresif.
4. Berpindah ke halaman **3D Cargo Visualizer** terpisah untuk mensimulasikan penataan dan kapasitas barang secara akurat di dalam kontainer laut atau Air ULD yang kompatibel.

## Positioning

Menggabungkan pencarian tarif ekspedisi domestik multi-carrier (251 shipment records, 78 routes, 5 carriers, 6 transport modes, 4 origin hubs, 235 destinations, 55 hubs, 100 warehouses) dengan peta jaringan hub interaktif asli serta simulator muatan kontainer/ULD 3D akurat yang terhubung langsung ke spesifikasi peralatan, incoterms, komoditas rantai dingin, dan profil infrastruktur pelabuhan/bandara.

## Operating Context

- Digunakan di desktop maupun perangkat layar menengah/kecil oleh pengguna yang sedang merencanakan pengiriman kargo, membandingkan opsi ekspedisi, atau mendemonstrasikan kapabilitas basis data logistik 21 tabel.
- Bahasa antarmuka utama: **Bahasa Indonesia** (nama produk: **Nusantara Cargo**), tetap setia pada makna entitas domain di `GLOSSARY.md` (Shipment Record, Route, Carrier, Transport Mode, Origin Hub, Destination, Hub, Warehouse, Equipment Spec, Incoterm, Cold-Chain Commodity, Alliance Partner, Country LPI, Tariff Estimate, Lead Time).
- Stack proyek yang sudah ada: Next.js App Router (`frontend/`), Express.js + `mysql2/promise` (`backend/`), MySQL InnoDB 21-table 3NF + tabel `users` terpisah (`database/`), dan Leaflet + OpenStreetMap (ADR-0001).

## Capabilities and Constraints

- **Tahap bangun saat ini:** Spesifikasi penuh dikunci pada [SPEC.md](./SPEC.md), mencakup **Login Wall (Demo Pengirim & Admin)**, **Dashboard Peta Interaktif & Compare Side-by-Side**, halaman terpisah **3D Cargo Visualizer**, **Simpan Pencarian & Riwayat Kalkulasi**, serta **Admin Database Schema Viewer (read-only)**.
- **Autentikasi & Akses (Hard Login Wall):** Seluruh halaman operasional mewajibkan login (tanpa registrasi publik untuk saat ini), dilengkapi 1 akun **Demo Pengirim** (`user`), 1 akun **Admin** (`admin`), tombol *1-click quick-fill*, dan fallback demo session lokal saat backend/MySQL offline. Halaman Admin pada tahap ini khusus **Schema Viewer read-only** (Admin CRUD UI berada di luar lingkup antarmuka tahap ini).
- **Alur progresif wajib:**
  1. Dashboard menampilkan peta interaktif asli (Leaflet + OpenStreetMap) sebagai layar utama dengan kontrol yang ringkas dan jelas (layout **desktop-first responsive**).
  2. Setelah asal (atau lokasi sekarang → nearest hub), kota tujuan, berat aktual (**hard block `< 50 kg`**: *"Minimal berat untuk shipping adalah 50 kg"*), dimensi opsional (`p×l×t` cm), dan jenis muatan (`Reguler` / `Cold-Chain`) terisi, tampilkan jalur rute di peta, metrik wajib (harga total *door-to-door*, tarif/kg, minimum berat, estimasi lead time, rekomendasi kontainer/ULD, `Updated at`), opsi Compare Side-by-Side (2–4 rute lintas carrier/moda/hub), serta kontrol simpan pencarian & riwayat.
  3. Tombol navigasi membawa pengguna ke halaman **3D Cargo Visualizer** terpisah dengan konteks rute, berat, dimensi, moda, dan `spec_id` rekomendasi yang terbawa otomatis.
- **Aturan Tarif & Kejujuran Dataset (ADR-0001 & SPEC.md):** Tidak mengklaim real-time traffic, turn-by-turn road navigation, atau tarif per kilometer. Tarif adalah flat rate per kg *door-to-door* indikatif dengan rumus `tariff_idr_parsed × max(berat_aktual, berat_volumetrik, min_weight_kg)` (divisor volumetrik `4000` untuk darat/laut, `6000` untuk udara). Tanggal pembaruan mengambil `scraped_at` (fallback `2026-12-09`); nilai kosong atau `lead_time_raw` yang tidak valid (seperti `'50 Kg'`) ditampilkan sebagai **`Data tidak tersedia`**. Lokasi GPS pengguna dipetakan otomatis ke Origin Hub terdekat dari 4 hub (`IDJKT`, `IDBDO`, `IDSUB`, `IDMLG`).
- **Integritas data:** Direktori `external/` strictly read-only. 21 tabel inti di `database/schema_mysql.sql` tidak diubah (termasuk tipe PK/FK alfanumerik, koordinat DMS, dan kolom PPLBI yang diaudit terhadap PDF ERD); tabel autentikasi dan personalisasi (`users`, `saved_searches`, `calculation_history`) ditempatkan terpisah di `database/schema_auth.sql`. Pencarian kota tujuan bersifat case-insensitive dengan mempertahankan raw key di DB.
- **Backend readiness:** Backend Express (`backend/src/`) sudah menyediakan endpoint dasar `/api/search`, `/api/map`, `/api/shipments`, `/api/routes`, `/api/carriers`, `/api/warehouses`, `/api/locations`, `/api/references`, `/api/analytics`, dan `/api/auth`, serta akan diperluas sesuai kontrak di [SPEC.md](./SPEC.md) (auth guard, volumetrik, saved search, history, dan schema viewer). Frontend memiliki fallback data lokal saat backend/MySQL sedang tidak menyala.

## Brand Commitments

- **Nama produk:** Nusantara Cargo
- **Bahasa UI:** Bahasa Indonesia
- **Anti-referensi eksplisit dari evaluasi prototype:** Menghindari 3D gimmick yang tidak fungsional pada peta utama (peta utama harus peta interaktif asli yang jelas dan nyaman dipakai, bukan peta 3D abstrak yang membingungkan). Penggunaan 3D difokuskan secara terukur dan akurat pada halaman **3D Cargo Visualizer**.

## Evidence on Hand

- `SPEC.md` — spesifikasi produk lengkap (lingkup, hard login wall, kalkulasi aktual/volumetrik, Compare Side-by-Side, rekomendasi Equipment Spec, Cold-Chain, Simpan Pencarian & Riwayat, dan Admin Schema Viewer read-only).
- `GLOSSARY.md` — kamus istilah domain resmi.
- `docs/adr/0001-cargo-route-finder-and-interactive-map.md` — keputusan arsitektur peta interaktif Leaflet + OpenStreetMap dan cakupan 21 tabel.
- `docs/adr/0002-authentication-schema-and-security.md` — model autentikasi & RBAC.
- `database/schema_mysql.sql` & `database/seed_data.sql` — 21 tabel 3NF aktual (251 shipment records, 55 hubs dengan 36 koordinat, 100 warehouses, 8 equipment specs, 5 incoterms, 4 cold-chain commodities, 3 alliance partners, 1 country LPI Indonesia 2022).
- `backend/src/` — REST API Express.js lengkap.
- **Absences (tidak boleh difabrikasi):** Tidak ada data lalu lintas live, tidak ada ongkir tol/BBM per km, tidak ada testimoni pelanggan nyata atau klaim SLA resmi di luar `lead_time_raw` dataset.

## Product Principles

1. **Peta nyata sebagai pusat orientasi:** Peta interaktif asli selalu menjadi layar utama yang tenang, mudah dibaca, dan langsung memberi konteks geografis nusantara.
2. **Pengungkapan progresif (progressive disclosure):** Tampilkan input asal & tujuan terlebih dahulu; setelah terisi, barulah tampilkan rute, jarak, opsi tarif, dan rentang berat kargo agar layar tidak sesak sejak awal.
3. **3D hanya jika menambah pemahaman nyata:** Tidak ada 3D dekoratif di dashboard peta; 3D hadir khusus di halaman Cargo Visualizer dengan proporsi kontainer/ULD dan simulasi muatan barang yang akurat.
4. **Transparansi data & perhitungan:** Rumus tarif (`tarif/kg × max(berat, min_weight)`), hub asal terdekat dari lokasi pengguna, serta keterbatasan dataset ditampilkan jujur dan mudah diverifikasi.
5. **Satu bahasa komponen lintas halaman:** Transisi dari Dashboard Peta ke 3D Cargo Visualizer terasa seperti satu produk utuh dengan konteks pengiriman yang terbawa otomatis.

## Accessibility & Inclusion

- Kontras teks memadai di atas permukaan peta dan panel overlay (WCAG AA ≥ 4.5:1 untuk teks isi).
- Dukungan navigasi keyboard dan kontrol input berat yang bisa diketik maupun digeser (slider + angka) agar cepat dipakai di desktop maupun layar sentuh.
