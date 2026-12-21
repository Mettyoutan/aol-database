---
version: 1
slug: "frontend-src-app-page-tsx"
primary_target: "frontend/src/app/page.tsx"
related_targets: ["frontend/src/app/cargo-visualizer/page.tsx"]
---

# Surface Brief: Nusantara Cargo — Dashboard Peta & 3D Cargo Visualizer

- **Scope:** `/` (Dashboard Peta Interaktif Rute & Tarif Kargo) dan `/cargo-visualizer` (Halaman 3D Cargo Load Visualizer akurat)
- **Mode:** Operate (code-led)
- **Audience:** Pengirim kargo bisnis/UMKM & tim operasional logistik Indonesia (sekaligus demo presentasi AOL Database 21 tabel 3NF)
- **Job:** Menemukan rute pengiriman kargo domestik dari lokasi pengguna/hub asal ke kota tujuan pada peta asli interaktif, membandingkan jarak, tarif, lead time, dan carrier berdasarkan berat barang, lalu mensimulasikan penataan muatan secara akurat dalam 3D di halaman Cargo Visualizer.
- **Proof:** Peta vektor **MapLibre GL JS** (*Pos Nusantara Daylight Vector Chart* dengan offline-safe GeoJSON Indonesia & busur 3D WebGL khusus moda Udara), data 21-tabel 3NF (terhubung API Express saat aktif + fallback snapshot 21-tabel lengkap), rumus transparan `tarif/kg × max(berat, min_weight)`, dan simulasi 3D kontainer/Air ULD dengan dimensi nyata + beragam unit kargo (palet, karton, drum, peti dingin).
- **Constraints:** Bahasa Indonesia, nama produk Nusantara Cargo, peta vektor Pos Nusantara tetap utuh (kartografi, warna laut/pulau, selat maritim, dan busur udara WebGL tidak diubah), progressive disclosure dua-state dengan sticky CTA footer di atas lipatan `1440×900`, 3D fisik muatan difokuskan pada halaman `/cargo-visualizer`.

## Direction contract

- **THESIS:** Nusantara Cargo melapiskan antarmuka kerja **Full Light SaaS** (`bg-white/95`, backdrop blur halus, garis slate `#e2e8f0`, inset `#f8fafc`) yang jernih di atas peta vektor *Pos Nusantara* yang tenang—menjaga tipografi struktural Archipelago Indigo (`#183153`) dan aksen aksi primer Pos Terracotta (`#c44d29`) tanpa tumpukan panel krem institusional.
- **OWN-WORLD:** Kanvas peta vektor *Pos Nusantara* (`#dce8ee` laut, `#f4f0e6` kepulauan Indonesia) yang tidak tersentuh, dipadukan top navbar & panel mengambang putih jernih (`bg-white/95`, border `#e2e8f0`, divider `#f1f5f9`), tipografi `Golos Text` (`>= 12px` pada seluruh caption & KPI) + tabular `JetBrains Mono`, warna semantik moda WCAG AA (Laut `#0E7490`, Darat `#1F7A4C`, Udara `#925C08`, Multimodal `#6D28D9`), kontrol 4-hub tunggal, bar rute aktif yang otomatis meringkas (`[Ubah]`), serta sticky footer untuk CTA utama & pemicu Detail 21 Tabel.
- **STORY:** Pengguna membuka peta Indonesia penuh, memilih 1 dari 4 hub asal pada segmented control (atau deteksi GPS) dan memilih kota tujuan; formulir langsung meringkas menjadi bar rute ringkas sehingga KPI estimasi biaya (+ lencana `Min. kg`), slider berat custom, tabel perbandingan carrier (`radiogroup`), dan tombol sticky `Simulasi Muatan di 3D Cargo Visualizer` + `Detail 21 Tabel` seluruhnya terlihat di atas lipatan `1440×900` dengan sinkronisasi URL dua arah.
- **FIRST VIEWPORT:** Top navigation bar Full Light SaaS 56px (`Nusantara Cargo`, tab `Peta Rute` tanpa spasi ganda, `3D Cargo Visualizer`, tombol `Admin` ber-popover bersih), diikuti kanvas peta vektor penuh dengan Route Planner di kiri (mendahului peta secara urutan DOM) berisi segmented control 4 hub asal, combobox tujuan bervalidasi blur + pengelompokan pulau, dan 4 tujuan populer sebaris; di seluler `390×844` tersedia 1 pemicu thumb-zone bawah, 1 popover `Tampilan` berlabel, target sentuh `>= 44×44px`, dan stempel tengah tersembunyi.
- **FORM:** Pos Nusantara (candidate 6 of 7 in grounded list; raised by split-flap fixed-column carrier rhythm, centre-rail 1px hairline discipline, Crouwel alignment across dock/weight/3D telemetry, active-selection clarity, and two-side Map ↔ 3D Cargo continuity), `seed:5e66525217b2b942`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
