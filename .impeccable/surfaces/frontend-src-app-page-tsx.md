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
- **Proof:** Peta Leaflet + OpenStreetMap/Carto asli, data 21-tabel 3NF (terhubung API Express saat aktif + fallback snapshot 21-tabel lengkap), rumus transparan `tarif/kg × max(berat, min_weight)`, dan simulasi 3D kontainer/Air ULD dengan dimensi nyata + beragam unit kargo (palet, karton, drum, peti dingin).
- **Constraints:** Bahasa Indonesia, nama produk Nusantara Cargo, peta utama wajib 2D peta asli interaktif (tanpa 3D gimmick di peta), progressive disclosure (rute/biaya/berat muncul setelah asal & tujuan terisi), 3D difokuskan pada halaman `/cargo-visualizer`.

## Direction contract

- **THESIS:** Nusantara Cargo menyatukan peta interaktif asli Indonesia yang tenang dengan stempel koridor pos maritim (`IDJKT → UPG`) serta pengungkapan progresif—menolak baik dashboard SaaS abu-abu generik maupun "command center" 3D gelap yang membingungkan.
- **OWN-WORLD:** Kanvas terang sea-salt (`#F8F6F1`) dan peta OpenStreetMap (tile.openstreetmap.org dengan penyelarasan saturasi ringan sesuai ADR-0001), dipeluk header navigasi biru indigo dalam (`#183153`), aksen stempel koridor & tombol primer terakota (`#C44D29`), warna semantik moda (Laut `#0E7490`, Darat `#1F7A4C`, Udara `#925C08`, Multimodal `#6D28D9`), tipografi `Golos Text` + `JetBrains Mono` untuk kode UN/LOCODE, jarak km, dan Rupiah, serta garis tipis 1px tanpa kartu bertumpuk.
- **STORY:** Pengguna membuka peta Indonesia penuh, mengetik atau mendeteksi lokasi asal dan memilih kota tujuan; jalur rute asli langsung tergambar di peta beserta jarak km, perbandingan carrier berkolom tetap, dan slider berat (kg) yang menghitung ulang ongkir seketika—lalu satu klik membawa konteks pengiriman tersebut ke halaman 3D Cargo Visualizer untuk menguji penataan fisik palet/karton/drum di dalam kontainer atau ULD secara akurat.
- **FIRST VIEWPORT:** Top navigation bar indigo 56px (`Nusantara Cargo`, tab `Peta Rute`, `3D Cargo Visualizer`, dan lencana `21-Tabel 3NF` / akses Admin), diikuti kanvas peta Leaflet penuh setinggi sisa viewport dengan kartu pencarian mengambang ramping di kiri (`Lokasi Asal / Gunakan Lokasi Saya` → `Kota Tujuan`) dan 4 chip hub asal cepat; panel rute, perbandingan carrier, slider rentang berat, dan tombol "Simulasi Muatan 3D" mengembang mulus begitu asal dan tujuan terisi.
- **FORM:** Pos Nusantara (candidate 6 of 7 in grounded list; raised by split-flap fixed-column carrier rhythm, centre-rail 1px hairline discipline, Crouwel alignment across dock/weight/3D telemetry, active-selection clarity, and two-side Map ↔ 3D Cargo continuity), `seed:5e66525217b2b942`.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
