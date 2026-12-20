# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary:** Pengirim kargo bisnis/UMKM dan tim operasional logistik di Indonesia yang perlu membandingkan rute, moda transportasi, dan estimasi ongkos kirim antar-pulau secara cepat dari titik lokasi mereka ke kota tujuan.
- **Secondary:** Reviewer / penguji presentasi akademik AOL Database yang mengevaluasi pemanfaatan penuh skema relasional 21 tabel 3NF (`logistics_db`) serta kesiapan arsitektur autentikasi & Admin CRUD.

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

- **Tahap bangun saat ini:** Fokus pada **Dashboard Peta Interaktif** dan halaman terpisah **3D Cargo Visualizer**, dengan akses navigasi yang siap menampung Detail Rute 21-tabel dan Admin CRUD / Login.
- **Alur progresif wajib:**
  1. Dashboard menampilkan peta interaktif asli (Leaflet + OpenStreetMap) sebagai layar utama dengan kontrol yang ringkas dan jelas.
  2. Setelah asal (atau lokasi sekarang → nearest hub) dan kota tujuan terisi, muncul panel interaktif berisi jalur rute di peta, jarak (km), estimasi biaya, estimasi waktu (lead time), pilihan carrier/moda, dan kontrol rentang berat barang (kg).
  3. Tombol navigasi membawa pengguna ke halaman **3D Cargo Visualizer** terpisah (dengan konteks rute/berat/moda yang terbawa) untuk simulasi visual barang di dalam kontainer/ULD secara akurat.
- **Kejujuran dataset (ADR-0001):** Tidak mengklaim real-time traffic, turn-by-turn road navigation, atau tarif per kilometer. Tarif adalah flat rate per kg dengan rumus `tariff_idr_parsed × max(berat_input, min_weight_kg)`. Lokasi GPS pengguna dipetakan ke Origin Hub terdekat dari 4 hub (`IDJKT`, `IDBDO`, `IDSUB`, `IDMLG`).
- **Integritas data:** Direktori `external/` strictly read-only. 21 tabel inti di `database/schema_mysql.sql` tidak diubah; pencarian kota tujuan bersifat case-insensitive dengan mempertahankan raw key di DB.
- **Backend readiness:** Backend Express (`backend/src/`) sudah menyediakan endpoint `/api/search`, `/api/map`, `/api/shipments`, `/api/routes`, `/api/carriers`, `/api/warehouses`, `/api/locations`, `/api/references`, `/api/analytics`, dan `/api/auth`. Frontend dapat membaca API nyata bila aktif dan memiliki fallback data yang setia pada dataset 21 tabel saat backend/MySQL sedang tidak menyala.

## Brand Commitments

- **Nama produk:** Nusantara Cargo
- **Bahasa UI:** Bahasa Indonesia
- **Anti-referensi eksplisit dari evaluasi prototype:** Menghindari 3D gimmick yang tidak fungsional pada peta utama (peta utama harus peta interaktif asli yang jelas dan nyaman dipakai, bukan peta 3D abstrak yang membingungkan). Penggunaan 3D difokuskan secara terukur dan akurat pada halaman **3D Cargo Visualizer**.

## Evidence on Hand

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
