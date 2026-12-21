# Spesifikasi Fitur — Stage 2: Muatan & Harga (`/cargo-visualizer`)

**Produk:** Nusantara Cargo  
**Halaman / Route:** `/cargo-visualizer`  
**Status:** Ready for Implementation  
**Versi:** 1.0  
**Tanggal:** 2026-12-21  
**Referensi Wajib:** [GLOSSARY.md](../../GLOSSARY.md) · [DESIGN.md](../../DESIGN.md) · [SPEC.md](../../SPEC.md) · [AGENTS.md](../../AGENTS.md)

---

## 1. Latar Belakang, Tujuan & Keputusan Produk

Stage 1 (`/` — **Pilih Rute**) telah dirapikan menjadi pengalaman peta interaktif yang tenang dengan ringkasan koridor dan 1 CTA utama (`Atur Muatan & Cek Harga →`) menuju `/cargo-visualizer?origin=...&dest=...`.

Pada implementasi Stage 2 saat ini ([cargo-visualizer/page.tsx](../../frontend/src/app/cargo-visualizer/page.tsx)), ditemukan 4 hambatan utama alur pengirim:
1. **Tidak ada kontrol input berat langsung (`kg`):** Pengirim tidak bisa mengetik atau menggeser rentang berat untuk mencoba estimasi biaya secara cepat; mereka dipaksa menjumlahkan kelipatan item preset (`420 kg` palet, `24 kg` kardus).
2. **Urutan kontrol terbalik dari mental model pengirim:** Aksi utama (**Muatan Barang**) berada di bagian paling bawah kolom kanan, terdorong jauh ke bawah oleh kartu *Estimasi Biaya*, *Layanan*, dan 8 kotak *Equipment Spec*.
3. **Kebisingan visual (*visual noise*) tinggi:** 4 kartu berborder terpisah di kolom kanan, 8 tipe Kontainer/Air ULD tampil serentak meski separuhnya tidak kompatibel dengan `Transport Mode` aktif, toolbar 3D membungkus ke 2 baris, dan ukuran tipografi terlalu seragam (`text-xs`).
4. **Muatan terkunci:** 5 template katalog tidak dapat diedit berat/dimensinya dan pengirim tidak dapat menambahkan unit muatan custom.

### Keputusan Produk Terkunci
1. **Dual-Mode Terpadu (`Cepat (kg)` ↔ `Detail Barang`):** Pengguna dapat langsung mengeksplorasi rentang berat (`kg`) dengan simulasi 3D otomatis, atau beralih ke penyusunan barang secara mendetail tanpa konflik penimpaan.
2. **5 Katalog Siap Pakai + Tambah/Edit Barang Custom:** Di mode `Detail Barang`, pengguna dapat mengatur jumlah katalog bawaan, mengedit item yang ada, atau menambahkan unit muatan custom (nama, berat/unit `kg`, dimensi `P × L × T` dalam `cm`, bentuk visual 3D, dan jumlah).
3. **Pemilih `Equipment Spec` Terintegrasi di Header 3D:** Terfilter otomatis sesuai `Transport Mode` aktif (4 Sea Container atau 4 Air ULD) dengan akses on-demand `Semua tipe` serta rekomendasi upgrade 1-klik saat overweight/overflow.
4. **Layout Tenang (`quieter`) & Tipografi Terstruktur (`typeset`):** Kiri (`8 col`, sticky) untuk 3D Stage + pemilih kontainer + telemetry 4 metrik; Kanan (`4 col`) berupa **1 panel tunggal berpemisah hairline** dengan urutan aksi alami: **Muatan** → **Layanan** → **Estimasi Biaya (sticky)**.

> **Catatan Selisih terhadap [SPEC.md](../../SPEC.md) v1.0:**  
> Pada alur linear 2 tahap terbaru, Stage 1 (`/`) difokuskan murni pada pemilihan `Origin Hub` & `Destination`, sedangkan pengaturan berat, `Carrier`, `Transport Mode`, `Equipment Spec`, dan `Tariff Estimate` dipusatkan di Stage 2 (`/cargo-visualizer`). Untuk mengakomodasi `Shipment Record` moda `Udara` dan `Darat` di dataset yang memiliki `min_weight_kg` sebesar `15–30 kg`, Stage 2 tidak memblokir input `< 50 kg`, melainkan mengizinkan input mulai `1 kg` dan menerapkan rumus transparan `tariff_idr_parsed × max(berat_kg, min_weight_kg)` disertai catatan inline apabila `min_weight_kg` berlaku. Perhitungan berat volumetrik tidak dimasukkan ke rumus harga pada iterasi ini (tetap `flat rate per kg` aktual sesuai [DESIGN.md](../../DESIGN.md)).

---

## 2. Ruang Lingkup

### In-Scope
- Redesign tata letak, alur interaksi, tipografi (`typeset`), dan penyederhanaan visual (`quieter`) pada `/cargo-visualizer`.
- Implementasi mode **`Cepat (kg)`** (input numerik, piecewise non-linear slider, quick chips adaptif per moda, simulasi 3D otomatis hingga kapasitas penuh kontainer).
- Implementasi mode **`Detail Barang`** (5 katalog preset + tambah/edit unit muatan custom dengan input dimensi `cm`, konversi meter, validasi dimensi, dan sinkronisasi 2-arah yang aman).
- Pemindahan pemilih `Equipment Spec` ke header 3D 1-baris dengan filter moda otomatis, opsi `Semua tipe`, dan saran upgrade 1-klik saat overweight/overflow.
- Pemindahan kontrol kamera/shell 3D ke floating glass control yang tenang di dalam canvas 3D.
- Refactor engine bin-packing di [cargoData.ts](../../frontend/src/lib/cargoData.ts) dan guard proporsi mesh custom di [AccurateCargoScene.tsx](../../frontend/src/components/visualizer/AccurateCargoScene.tsx).
- Pembaruan [DESIGN.md](../../DESIGN.md) agar selaras dengan Stage 2 baru.

### Out-of-Scope
- Modifikasi file di dalam `external/` atau `database/schema_mysql.sql` & `database/seed_data.sql` (strictly read-only).
- Perubahan tampilan Stage 1 (`/`), peta MapLibre GL JS, atau Navbar 2-step.
- Penambahan tabel referensi `Incoterm`, `Cold-Chain Commodity`, `Warehouse`, atau `Country LPI` pada alur pengirim Stage 2 (tetap dicadangkan untuk halaman Admin).
- Fitur booking/checkout, perhitungan berat volumetrik, atau penyimpanan manifest ke database backend.

---

## 3. Alur Pengguna & State Machine

```mermaid
flowchart TD
    S1["Stage 1: Peta Rute (/)"] -->|"CTA: Atur Muatan & Cek Harga"| GUARD{"Query origin & dest\nvalid?"}
    GUARD -->|"Tidak"| EMPTY["Route Guard:\nArahkan kembali ke /"]
    GUARD -->|"Ya"| INIT["Init Stage 2:\nMode = Cepat (kg)\nBerat = 500 kg (Non-Udara) / 100 kg (Udara)\nCarrier = Termurah · Equipment = Kompatibel"]

    INIT --> MODE{"Tab Mode Muatan"}
    MODE -->|"Cepat (kg)"| QUICK["Ubah berat via Input / Slider / Preset Chip"]
    QUICK --> SIM["Simulasi manifest 3D otomatis\n(Tariff Estimate memakai quickWeightKg persis)"]

    MODE -->|"Detail Barang"| DETAIL["Atur qty preset / + Barang Custom / Edit"]
    DETAIL --> PACK["Bin-packing 3D eksak (P x L x T)\n(Tariff Estimate memakai total berat tersusun)"]

    SIM --> FIT{"Cek Batas Equipment Spec\n(Payload & Volume)"}
    PACK --> FIT

    FIT -->|"Aman"| RENDER["Update 3D Canvas, Telemetry 4 Metrik,\n& Sticky Tariff Estimate"]
    FIT -->|"Overweight / Overflow"| UPGRADE["Tampilkan status + tombol 1-klik:\nPindah ke Equipment Spec lebih besar"]
    UPGRADE --> RENDER

    RENDER --> CARRIER["Pengirim ganti Carrier / Transport Mode"]
    CARRIER -->|"Moda berubah (mis. Laut <-> Udara)"| SYNC_EQ["Filter ulang Header Equipment Spec\n& pilih unit kompatibel otomatis"]
    SYNC_EQ --> RENDER
```

---

## 4. Spesifikasi Fungsional

### 4.1 Route Context Strip & Kontrak URL
- **Route Guard:** Jika `origin` atau `dest` tidak valid atau tidak memiliki `Shipment Record` yang cocok, tampilkan state kosong *Route Guard* dengan tombol `← Pilih Rute di Peta` menuju `/`.
- **Query Parameters yang Didukung:**
  - `origin` (UN/LOCODE, mis. `IDJKT`) & `dest` (`destination_city_raw`, mis. `Medan`) — wajib dari Stage 1.
  - `record` & `spec` — kompatibilitas mundur dengan tautan lama.
  - `weight` (opsional, numerik positif) — inisialisasi `quickWeightKg` bila valid.
  - `mode` (opsional: `quick` | `detail`) — inisialisasi tab aktif (default `quick`).
- **Route Context Strip (di bawah Navbar):**
  - Kiri: tombol sekunder `← Ubah Rute` (membawa `?origin=...&dest=...` kembali ke `/`), judul `h1` (`Jakarta → Medan`), dan jarak `~1.426 km` (`JetBrains Mono`).
  - Kanan: **Status Fit Pill** ringkas:
    - Aman: `Muat aman · 500 kg` (atau `Muat aman · 5 unit` di mode Detail) — Highland Pine `#1f7a4c` di `#edf8f2`.
    - Overflow ruang: `{n} unit tidak muat` — Amber Ochre `#925c08` di `#fdf6e7` + aksi 1-klik rekomendasi kontainer bila ada.
    - Melebihi payload: `Melebihi batas berat ({pct}%)` — Overweight Crimson `#b32d14` di `#fdf1ed` + aksi 1-klik rekomendasi kontainer bila ada.
    - Kosong (hanya di mode Detail dengan 0 unit): `Belum ada muatan` — netral slate.

### 4.2 Mode 1 — `Cepat (kg)` (Default)
- **Nilai Awal Berat (`quickWeightKg`):**
  - Jika query `?weight=` valid (`1..30000`): gunakan nilai query.
  - Jika `Transport Mode` layanan terpilih adalah `Udara`: **`100 kg`**.
  - Selain `Udara` (`Laut`, `Laut / RoRo / Pelni`, `Darat`, `Darat / Laut`, `Darat / Multimodal`): **`500 kg`**.
- **Kontrol Input Berat:**
  1. **Input Angka Utama:** Kotak input numerik dengan suffix `kg` (`min=1`, `max=30000`, ketik bebas, clamp aman saat `onBlur` jika kosong/`< 1` menjadi `1`, atau `> 30000` menjadi `30000`).
  2. **Piecewise Non-Linear Range Slider (`0`–`1000` internal integer steps):**
     Agar rentang berat kecil (`10–1.000 kg`) sama nyamannya digeser dengan tonase besar (`1.000–25.000+ kg`):
     - **Sea Container (`maxPayload` ~25.000–28.560 kg):**
       - Slider `0..350` → `10..1.000 kg` (pembulatan kelipatan `10 kg`)
       - Slider `350..700` → `1.000..10.000 kg` (pembulatan kelipatan `100 kg`)
       - Slider `700..1000` → `10.000..maxPayload` (pembulatan kelipatan `250 kg`)
     - **Air ULD (`maxPayload` ~1.134–1.588 kg):**
       - Slider `0..500` → `10..300 kg` (pembulatan kelipatan `5 kg`)
       - Slider `500..1000` → `300..maxPayload` (pembulatan kelipatan `25 kg`)
     - Jika user mengetik angka di atas `maxPayload` (mis. `27.000 kg` pada `20ft` bermaksimum `25.000 kg`), slider mentok di ujung kanan (`1000`) dan status **Overweight** aktif beserta saran upgrade ke `40ft Dry Container`.
  3. **Quick Weight Chips (1 baris, maks 5 tombol):**
     - Non-Udara: `100 kg`, `500 kg`, `1 ton`, `5 ton`, `15 ton`
     - Udara: `20 kg`, `100 kg`, `300 kg`, `800 kg`, `1,2 ton`
     - Chip yang cocok dengan `quickWeightKg` aktif mendapat state terpilih tenang (`border-[#183153] bg-[#183153] text-white` atau wash aktif).
- **Perhitungan Harga & Visualisasi 3D pada Mode Cepat:**
  - **Berat Penagihan & `Tariff Estimate`:** Menggunakan **`quickWeightKg` secara persis** (tidak dibulatkan mengikuti kelipatan berat kotak 3D):
    $$\text{chargeableWeightKg} = \max(\text{quickWeightKg},\ \text{record.minWeightKg})$$
    $$\text{totalEstimateIdr} = \text{record.tariffIdrParsed} \times \text{chargeableWeightKg}$$
  - **Visualisasi 3D:** Di-generate otomatis melalui `buildSimulatedManifestForWeight(quickWeightKg, activeEquipment, activeRecord.transportMode)`.
  - **Kejelasan Labeling:** Pada telemetry 3D, kolom `Berat Muatan` menampilkan `quickWeightKg` (sehingga konsisten dengan harga & batas payload kontainer), sedangkan kolom `Isi 3D` menampilkan `{placed.length} unit` dengan sub-label `Simulasi otomatis` + tautan tekstual ringan **`Atur detail barang →`** untuk beralih ke Tab 2.

### 4.3 Mode 2 — `Detail Barang` (Presisi & Custom Cargo)
- **Daftar Unit Muatan Aktif:**
  - Item dengan `quantity > 0` tampil di atas dalam daftar bersih berpemisah hairline (`divide-y divide-slate-100`).
  - Setiap baris memuat:
    - Swatch warna bentuk 3D + **Nama Barang** (dan badge ringan `Custom` bila item buatan pengguna).
    - Metadata 1 baris (`12px`, `JetBrains Mono`): `{weightKg} kg · {L_cm}×{W_cm}×{H_cm} cm` (subtotal berat opsional jika `qty > 1`, mis. `= 480 kg`).
    - Tombol ikon `Edit` (`aria-label="Edit {name}"`) + stepper `-` `[qty]` `+` (`0..120`).
- **Penambahan Item:**
  - Baris chip ringkas **Tambah cepat** untuk preset katalog yang belum aktif (`qty === 0`): `+ Palet Euro`, `+ Kardus`, `+ Drum 200L`, `+ Peti Kayu`, `+ Boks Dingin` — 1 klik menambah `qty = 1`.
  - Tombol sekunder **`+ Barang Custom`** membuka editor inline.
  - Tombol **`Kosongkan`** (hanya tampil bila total unit > 0) untuk mengosongkan daftar, serta **`Isi contoh`** saat kosong.
- **Editor Inline (`+ Barang Custom` & `Edit Item`):**
  - Ditampilkan sebagai blok inline tenang tepat di dalam seksi Muatan (bukan modal gelap yang menghalangi pandangan ke 3D).
  - **Field & Validasi:**
    1. **Nama Barang** (`string`, wajib diisi, maks 48 karakter; placeholder: `"Contoh: Mesin Kopi, Karung Beras"`).
    2. **Berat per Unit (`kg`)** (`number`, wajib `>= 1` dan `<= 25000`).
    3. **Jumlah (`unit`)** (`integer`, `1..120`).
    4. **Dimensi (`cm`):** 3 input sejajar `Panjang (P)`, `Lebar (L)`, `Tinggi (T)` dalam **sentimeter** (`min=10`, `max=1350`). Di bawahnya tampilkan preview terkonversi: `{L_m} × {W_m} × {H_m} m · {vol} m³`.
       - Jika dimensi melebihi ruang dalam `Equipment Spec` aktif, tampilkan peringatan inline lembut (*"Dimensi melebihi ruang dalam {equipmentType} — mungkin tidak muat"*), namun tetap izinkan simpan agar pengguna bisa mengganti kontainer lebih besar.
    5. **Bentuk Visual 3D:** 5 pilihan tombol kompak (`Kardus`, `Palet`, `Drum`, `Peti Kayu`, `Boks Dingin`) yang menentukan renderer mesh 3D dan warna aksen default.
    6. **Aksi:** `Simpan`, `Batal`, `Hapus` (khusus item custom), atau `Reset bawaan` (khusus preset yang dimodifikasi).
- **Perhitungan Harga pada Mode Detail:**
  - `effectiveWeightKg` = `packResult.placedWeightKg` (jika 0 unit, estimasi = `Rp 0` dengan pesan instruksi `"Tambahkan barang untuk melihat estimasi biaya"`).
  - Jika `packResult.overflowCount > 0`, tampilkan catatan inline bahwa `{overflowCount} unit belum termuat` beserta total berat seluruh manifest vs berat yang termuat, serta tombol 1-klik pindah ke kontainer lebih besar.
- **Aturan Sinkronisasi 2-Arah (`Cepat (kg)` ↔ `Detail Barang`):**
  - State menyimpan `hasUserEditedDetail: boolean` (default `false`).
  - **`Cepat` → `Detail`:**
    - Jika `hasUserEditedDetail === false`: inisialisasi `detailItems` dari hasil `buildSimulatedManifestForWeight(quickWeightKg, activeEquipment, activeRecord.transportMode)` agar scene 3D tetap mulus tanpa berubah tiba-tiba.
    - Jika `hasUserEditedDetail === true`: **pertahankan `detailItems` milik pengguna** tanpa menimpanya; tampilkan tombol opsional kecil `Gunakan estimasi {quickWeightKg} kg` jika pengguna memang ingin menimpa dari tab Cepat.
  - **`Detail` → `Cepat`:**
    - Pertahankan `detailItems` dan `hasUserEditedDetail` di memori.
    - Jika `detailTotalWeightKg > 0`, sinkronkan `quickWeightKg = detailTotalWeightKg` agar angka estimasi tidak melonjak membingungkan saat kembali ke slider.

### 4.4 Pemilih `Equipment Spec` Terintegrasi di Header 3D
- **Lokasi:** Menyatu langsung pada bar header tunggal di atas canvas 3D (menghapus kartu 2×4 *Kontainer / Air ULD* dari sidebar kanan).
- **Filter Otomatis Sesuai `Transport Mode` Aktif:**
  - Jika `activeRecord.transportMode === 'Udara'` → tampilkan 4 **Air ULD** (`LD3-45`, `LD2`, `LD3 (AKE)`, `LD1 (AKC)`).
  - Selain `Udara` → tampilkan 4 **Sea Container** (`20ft`, `40ft`, `40ft HC`, `45ft HC`).
- **Akses Semua Tipe:** Tombol toggle ringkas di ujung deret pill: `Semua tipe` (atau `+ Air ULD` / `+ Kontainer`) untuk menampilkan 4 tipe kategori lain secara *on-demand* (via popover ringan atau ekspansi baris ke-2 sementara).
  - Bila pengguna memilih `Equipment Spec` yang tidak kompatibel dengan `Transport Mode` aktif, tampilkan catatan lembut 1 baris di bawah header 3D: `"Simulasi ruang — {equipmentType} umumnya digunakan untuk moda {Udara / Laut & Darat}."`
- **Metadata Dimensi Aktif:** Di sisi kanan header 3D, tampilkan dimensi & payload aktif secara ringkas (`5.90 × 2.35 × 2.39 m · Maks 25.0 t`, `JetBrains Mono`, `12px`).
- **Auto-Sync Saat Ganti Layanan:** Apabila pengguna berpindah ke `Shipment Record` dengan `Transport Mode` berbeda (mis. `Laut` ↔ `Udara`) dan `Equipment Spec` saat ini tidak kompatibel dengan moda baru, pilih otomatis `Equipment Spec` kompatibel terkecil yang muat (atau yang pertama dalam kategori baru).
- **Rekomendasi Upgrade 1-Klik (`findRecommendedEquipment`):**
  - Saat `overweight === true` atau `overflowCount > 0`, cari `Equipment Spec` kompatibel terkecil (berdasarkan `capacityM3` & `payloadKg`) yang menampung berat/barang tanpa overflow & overweight.
  - Jika ditemukan, tampilkan tombol aksi inline: **`Pindah ke {spec.shortName} →`**.

### 4.5 Pilihan `Carrier` & `Transport Mode` (`Layanan`)
- Tetap berada di **seksi ke-2** panel kanan (tepat di bawah `Muatan`).
- Menggunakan `role="radiogroup"` dan `role="radio"` dengan dukungan keyboard `ArrowUp` / `ArrowDown` / `ArrowLeft` / `ArrowRight`.
- Segmented sort `Termurah` | `Tercepat` hanya ditampilkan jika jumlah layanan di koridor `> 1`.
- Setiap baris menampilkan:
  - `Carrier` brand + micro-badge `Termurah` / `Tercepat` pada baris peringkat 1 (jika `> 1` layanan).
  - Badge semantik `Transport Mode` sesuai palet WCAG AA di [DESIGN.md](../../DESIGN.md) + `Lead Time` terformat (`formatLeadTime`).
  - Kanan: **Tariff Estimate** live (`Rp ...`) mengikuti `effectiveWeightKg` aktif + `tariffIdrParsed`/kg di bawahnya.

### 4.6 Sticky `Tariff Estimate` Footer
- Terkunci di bagian bawah panel kanan (`lg:sticky lg:bottom-0` di dalam panel kanan atau anchor bawah viewport, dan `fixed bottom-0` ringkas di mobile `< lg`).
- Menampilkan:
  1. Baris atas: Label `Estimasi Biaya` + badge `Transport Mode` semantik.
  2. Baris hero: Total Rupiah (`JetBrains Mono`, `24px–26px`, `font-bold`, `tabular-nums`) sejajar kanan dengan `Lead Time` (`Clock` icon + `6–8 hari`).
  3. Breakdown transparan 1 baris: `{carrierBrand}` · `{minPrefix}{chargeableWeightKg} kg × {tariff/kg}`.
  4. Peringatan kondisional (maks 1 baris tenang dalam Amber Ochre `#925c08`):
     - Bila `minWeightApplied`: `"Tarif minimum layanan ini berlaku mulai {minWeightKg} kg."`
     - Bila `overflowCount > 0` (Mode Detail): `"{overflowCount} unit belum termuat — pilih kontainer lebih besar agar seluruh barang terhitung."`

---

## 5. Spesifikasi Desain Visual (`$impeccable`: `quieter` & `typeset`)

### 5.1 Wireframe Desktop (`12-col`, `max-w-[1440px]`)

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ Route Strip: [← Ubah Rute]  Jakarta → Medan  ~1.426 km       [✓ Muat aman · 500 kg] │
├───────────────────────────────────────────────────┬──────────────────────────┤
│ KOLOM KIRI (lg:col-span-8, lg:sticky lg:top-20)   │ KOLOM KANAN (lg:col-span-4) │
│ ┌───────────────────────────────────────────────┐ │ ┌──────────────────────┐ │
│ │ [20ft] [40ft] [40ft HC] [45ft HC] [Semua ▾]   │ │ │ Seksi 1: MUATAN      │ │
│ │                   5.90×2.35×2.39 m · Maks 25t │ │ │ [Cepat (kg) | Detail]│ │
│ ├───────────────────────────────────────────────┤ │ │ (Input/Slider/Chips  │ │
│ │              3D WebGL Stage                   │ │ │  atau Daftar Barang  │ │
│ │          (h-[440px] lg:h-[520px])             │ │ │  + Inline Editor)    │ │
│ │  [Iso|Samping|Atas|Pintu] [Cut|X-Ray|Tutup|🚪]│ │ ├──────────────────────┤ │
│ ├───────────┬───────────┬───────────┬───────────┤ │ │ Seksi 2: LAYANAN (2) │ │
│ │ Berat     │ Ruang     │ Isi 3D    │ Imbang    │ │ │ [Termurah | Tercepat]│ │
│ │ 500 kg    │ 1.4 m³    │ 5 unit    │ Seimbang  │ │ │ > SNG Logistic  Laut │ │
│ │ / 25.0 t  │ 4%        │ Simulasi  │ ──●────   │ │ │   Klik Logistics ... │ │
│ └───────────┴───────────┴───────────┴───────────┘ │ ├──────────────────────┤ │
│                                                   │ │ Seksi 3: ESTIMASI    │ │
│                                                   │ │ (Sticky Footer)      │ │
│                                                   │ │ Rp 1.700.000  6-8 hr │ │
│                                                   │ │ SNG · 500kg×Rp3.400  │ │
│                                                   │ └──────────────────────┘ │
└───────────────────────────────────────────────────┴──────────────────────────┘
```

### 5.2 Aturan `quieter`
1. **Satu Panel Tunggal di Kanan (Centre-Rail Hairline Rule):** Ganti 4 kartu `rounded-2xl border` terpisah dengan **1 permukaan kartu putih** (`rounded-2xl border border-slate-200/90 bg-white shadow-[0_4px_16px_rgba(24,49,83,0.04)]`) yang membagi 3 seksi (*Muatan*, *Layanan*, *Estimasi Biaya*) memakai garis tipis `border-t border-slate-100`.
2. **Header 3D Single-Row:** Hanya berisi pilihan `Equipment Spec` (4 pill + 1 tombol `Semua tipe`) dan 1 baris info dimensi/maks payload. Tidak ada wrapping ke 2 baris pada desktop `>= 1024px`.
3. **Kontrol Kamera & Shell Mengambang di Canvas 3D:** Pindahkan segmented control kamera (`Iso`, `Samping`, `Atas`, `Pintu`), mode shell (`Cutaway`, `X-Ray`, `Tertutup`), dan toggle `Pintu` ke floating glass bar ringkas di sudut bawah canvas (`bg-white/90 backdrop-blur-sm border border-slate-200/80 shadow-xs`). Hint interaksi (*"Seret untuk putar · Gulir untuk zoom"*) tampil halus di kiri bawah dan memudar setelah interaksi pointer pertama.
4. **Progressive Disclosure:** Form dimensi/berat custom hanya muncul saat pengguna menekan `+ Barang Custom` atau `Edit`.
5. **One-Accent Corridor Rule:** Pos Terracotta (`#c44d29`) hanya untuk aksen pilihan aktif (bar kiri carrier terpilih, border/tint pill kontainer aktif, thumb slider) — hindari blok tombol oranye yang bersaing.

### 5.3 Skala `typeset` (WCAG AA, Tanpa Teks Penting `< 12px`)

| Elemen UI | Font | Ukuran | Weight | Tracking / Fitur | Warna |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Judul Koridor (`h1`) | `Golos Text` | `16px–18px` | `700` | `-0.02em` | `#183153` |
| Total `Tariff Estimate` (Hero) | `JetBrains Mono` | `24px–26px` | `700` | `-0.03em`, `tabular-nums` | `#183153` |
| Input Berat Utama (`Cepat`) | `JetBrains Mono` | `22px` | `700` | `-0.02em`, `tabular-nums` | `#183153` |
| Angka Telemetry 3D (4 kolom) | `JetBrains Mono` | `16px` | `700` | `tabular-nums` | `#183153` |
| Judul Seksi Panel (`Muatan`, `Layanan`) | `Golos Text` | `13px` | `600` | `-0.01em` (sentence case) | `#183153` |
| Nama `Carrier` / Nama Barang | `Golos Text` | `13px` | `600` | normal | `#182534` |
| Label, Dimensi, Tarif/kg, `Lead Time`, Catatan | `Golos` / `Mono` | `12px` | `500` | `tabular-nums` (angka) | `#526071` |

---

## 6. Spesifikasi Teknis, Kontrak Data & Modularisasi

### 6.1 Perubahan Data & Engine di [cargoData.ts](../../frontend/src/lib/cargoData.ts)

Tambahkan/refactor tipe dan fungsi berikut (tetap menjaga kompatibilitas dengan ekspor yang sudah dipakai di Stage 1):

```ts
export interface CargoManifestItem {
  id: string;              // 'preset-pallet' | 'custom-<timestamp>'
  kind: CargoItemKind;     // 'pallet' | 'carton' | 'drum' | 'crate' | 'coldbox'
  name: string;
  lengthM: number;         // meter (dikonversi dari input cm / 100)
  widthM: number;
  heightM: number;
  weightKg: number;        // berat per 1 unit
  maxStack: number;        // default mengikuti template kind
  accentColor: string;
  quantity: number;
  isCustom?: boolean;
}
```

1. **`createDefaultManifestItems(): CargoManifestItem[]`** — membangun 5 item katalog default (`quantity: 0`) dari `CARGO_ITEM_CATALOG`.
2. **`packCargoItemsIntoContainer(equipment: EquipmentSpec, items: CargoManifestItem[]): CargoPackResult`**:
   - Ekspansi setiap item dengan `quantity > 0`.
   - Urutkan unit menurut **luas alas (`lengthM * widthM`) menurun**, lalu **`weightKg` menurun**, lalu `id` (menggantikan urutan 5 kind yang hardcoded).
   - Aturan tumpuk (`canStack`) memeriksa **`currentStackItemId === item.id`** (bukan `item.kind`) agar dua barang custom berbentuk `carton` berdimensi beda tidak bertumpuk tidak presisi.
   - Hormati `wallMargin`, `gap`, dan pengurangan lebar bawah Air ULD (`isAirUld`).
   - Pertahankan wrapper `packCargoIntoContainer(equipment, quantities)` bila masih diperlukan agar tidak mematahkan impor lain.
3. **`buildSimulatedManifestForWeight(targetWeightKg: number, equipment: EquipmentSpec, mode?: TransportMode): CargoManifestItem[]`**:
   - Skala penuh dari `10 kg` hingga kapasitas penuh `28.560 kg` (Sea) dan `1.588 kg` (Air ULD) tanpa cap `14` palet lama.
   - Menggunakan komposisi realistis:
     - `Udara`: kombinasi `coldbox` (`48 kg`) + `carton` (`24 kg`), dibatasi agar proporsional terhadap dimensi Air ULD.
     - Non-Udara `< 250 kg`: `carton` (`24 kg`).
     - Non-Udara `250–3.000 kg`: kombinasi `pallet` (`420 kg`) + `carton` (`24 kg`).
     - Non-Udara `> 3.000 kg`: kombinasi `crate` (`650 kg`) + `pallet` (`420 kg`) + `drum` (`210 kg`) + `carton` (`24 kg`) agar visual kontainer `20ft`/`40ft` terisi proporsional hingga mendekati payload maksimum.
4. **`findRecommendedEquipment(weightKg: number, items: CargoManifestItem[], mode: TransportMode, currentSpecId: string): EquipmentSpec | null`**:
   - Mengembalikan `EquipmentSpec` kompatibel terkecil selain `currentSpecId` yang mampu memuat `weightKg <= spec.payloadKg` dan (jika `items` disimulasikan/disusun) `overflowCount === 0`.
5. **Helper Slider Piecewise:**
   - `sliderToWeightKg(sliderPos: number, maxPayloadKg: number, isAir: boolean): number`
   - `weightKgToSlider(weightKg: number, maxPayloadKg: number, isAir: boolean): number`

### 6.2 Penyempurnaan [AccurateCargoScene.tsx](../../frontend/src/components/visualizer/AccurateCargoScene.tsx)
- Perbarui `PlacedCargoUnit` agar membawa `item: CargoManifestItem` (atau struktur kompatibel yang menyimpan `name`, `kind`, `lengthM`, `widthM`, `heightM`, `weightKg`).
- **Guard proporsi dimensi custom** di `buildCargoUnitMesh`:
  - `pallet`: tinggi alas palet `baseH = Math.min(0.13, H * 0.28)` dan ketebalan runner `Math.min(0.09, baseH * 0.7)` sehingga palet custom rendah (`H = 0.3 m`) tetap memiliki blok kargo positif yang rapi.
  - `crate`: ketebalan rangka kayu `rail = Math.min(0.08, Math.min(L, W, H) * 0.14)`.
  - `carton`: tinggi pita lakban & label tetap proporsional pada kotak kecil (`20×20×20 cm`).
- **Overlay kontrol kamera & shell tenang:** Terima props handler atau render kontrol kamera (`Iso | Samping | Atas | Pintu`), shell (`Cutaway | X-Ray | Tertutup`), dan `Pintu` (khusus Sea Container) di dalam pill mengambang bawah-kanan, serta auto-fade hint pointer setelah drag/wheel pertama.

### 6.3 Struktur File Modular
| File | Aksi | Tanggung Jawab |
| :--- | :--- | :--- |
| `frontend/src/lib/cargoData.ts` | Edit | `CargoManifestItem`, `packCargoItemsIntoContainer`, `buildSimulatedManifestForWeight`, `findRecommendedEquipment`, piecewise slider helpers. |
| `frontend/src/components/visualizer/AccurateCargoScene.tsx` | Edit | Guard proporsi mesh custom + floating glass camera/shell controls + subtle auto-fading hint. |
| `frontend/src/components/visualizer/ContainerPickerHeader.tsx` | Buat | Header 3D 1-baris: pill `Equipment Spec` terfilter moda, popover/toggle `Semua tipe`, dimensi & maks payload, catatan lintas-moda. |
| `frontend/src/components/visualizer/CargoQuickWeightPanel.tsx` | Buat | Tab `Cepat (kg)`: numeric input besar, slider piecewise, quick weight chips adaptif per moda, tautan ke Detail Barang. |
| `frontend/src/components/visualizer/CargoDetailManifestPanel.tsx` | Buat | Tab `Detail Barang`: daftar item aktif, chip tambah cepat preset, tombol `+ Barang Custom`, editor inline tambah/edit (nama, kg, P×L×T cm, bentuk 3D), serta banner sinkronisasi opsional. |
| `frontend/src/components/visualizer/Stage2PriceFooter.tsx` | Buat | Sticky footer `Tariff Estimate`: total Rupiah hero, `Lead Time`, breakdown rumus transparan, catatan `min_weight_kg` / overflow + aksi upgrade 1-klik. |
| `frontend/src/app/cargo-visualizer/page.tsx` | Edit | Rakit ulang layout Stage 2 (sticky 3D kiri + single quiet panel kanan, state dual-mode & sinkronisasi 2-arah, route guard). |
| `DESIGN.md` | Edit | Selaraskan dokumentasi Stage 2 dengan dual-mode, single quiet panel, dan skala typeset terbaru. |

---

## 7. Matriks Edge Cases

| Kasus / Kondisi | Perilaku Wajib |
| :--- | :--- |
| Buka `/cargo-visualizer` tanpa `?origin=` & `?dest=` valid | Tampilkan Route Guard bersih dengan CTA kembali ke `/`. |
| Input `quickWeightKg` dikosongkan / `<= 0` saat blur | Kembalikan ke `1 kg` (tidak `NaN` atau crash); harga tetap menerapkan `min_weight_kg` layanan. |
| `quickWeightKg < activeRecord.minWeightKg` (mis. `30 kg` pada rute Laut `min 100 kg`) | Harga dihitung dari `100 kg`, tampilkan breakdown `Min. 100 kg × Rp .../kg` dan catatan inline Amber Ochre. |
| `quickWeightKg > activeEquipment.payloadKg` (mis. `26.000 kg` pada `20ft`) | Status `Melebihi batas berat`, bar berat berwarna Overweight Crimson `#b32d14`, dan tampilkan tombol 1-klik **`Pindah ke 40ft Dry Container →`**. |
| Barang custom memiliki dimensi melebihi kontainer aktif (mis. panjang `700 cm` pada `20ft` `590 cm`) | Editor menampilkan peringatan inline sebelum simpan; jika tetap disimpan, unit masuk `overflowCount` dan sistem menyarankan pindah ke `40ft`. |
| User edit barang di `Detail Barang`, pindah ke `Cepat (kg)`, lalu balik ke `Detail Barang` | Daftar custom user **tetap utuh** (tidak ditimpa ulang); tersedia tombol opsional `Gunakan estimasi {quickWeightKg} kg`. |
| User mengosongkan semua barang di `Detail Barang` (`0 unit`) | 3D menampilkan kontainer kosong, `Tariff Estimate` = `Rp 0`, tampilkan tombol `Isi contoh` dan `+ Barang Custom`. |
| User ganti `Carrier` dari `Laut` ke `Udara` (mis. `Jakarta → Makassar`) | Header 3D otomatis beralih menampilkan 4 `Air ULD` dan memilih ULD kompatibel; quick weight chips & kurva slider otomatis menyesuaikan rentang udara. |
| User pilih `Air ULD` secara manual lewat `Semua tipe` saat `Transport Mode` masih `Laut` | Diizinkan untuk simulasi ruang, disertai catatan tenang 1 baris bahwa tipe tersebut umumnya untuk moda Udara. |
| Rute hanya punya 1 `Shipment Record` | Segmented toggle `Termurah / Tercepat` dan badge peringkat tidak ditampilkan agar lebih tenang. |

---

## 8. Kriteria Penerimaan (*Acceptance Criteria*) & Verifikasi

Implementasi di sesi baru dianggap selesai apabila seluruh butir berikut terpenuhi:

1. **Build & Static Checks:**
   - `npm run typecheck` (`tsc --noEmit`) di `frontend/` lulus dengan exit code `0`.
   - `npm run build` (`next build`) di `frontend/` lulus dengan exit code `0`.
2. **Verifikasi Alur Fungsional:**
   - Dari Stage 1 (`Jakarta → Medan`), klik `Atur Muatan & Cek Harga →` membuka Stage 2 dalam mode **`Cepat (kg)`** pada `500 kg` dengan 3D terisi proporsional dan `Tariff Estimate` live akurat.
   - Dari Stage 1 rute udara (`Jakarta → Makassar`, pilih moda `Udara`), header 3D otomatis memfilter ke 4 `Air ULD` dan slider/chips menyesuaikan rentang udara.
   - Mengubah berat di `Cepat (kg)` via ketik angka, geser slider piecewise (`20 kg` hingga `26.000 kg`), dan klik quick chips memperbarui 3D, telemetry, dan harga secara instan tanpa lag.
   - Beralih ke `Detail Barang`, menambahkan barang custom (`Nama`, `kg`, `P×L×T cm`, `bentuk 3D`), dan mengedit item preset langsung merender dimensi 3D yang sesuai skala dan menghitung harga eksak.
   - Pindah bolak-balik `Detail Barang` ↔ `Cepat (kg)` tidak menghapus item custom yang sudah dibuat pengguna.
   - Skenario overweight/overflow memunculkan tombol rekomendasi 1-klik yang benar-benar memindahkan ke `Equipment Spec` lebih besar.
3. **Verifikasi Visual & Aksesibilitas (`quieter` + `typeset`):**
   - Kolom kanan berbentuk 1 panel tenang berpemisah hairline dengan urutan `Muatan` → `Layanan` → `Sticky Estimasi Biaya`.
   - Header 3D muat 1 baris di desktop (`1280px` & `1440px`); kontrol kamera/shell mengambang rapi di dalam canvas.
   - Responsif di viewport mobile (`375px`) dengan sticky bottom bar harga yang tidak menghalangi interaksi.
   - Navigasi keyboard pada radiogroup layanan dan fokus (`:focus-visible`) berjalan normal; semua metadata penting berukuran `>= 12px` dengan `tabular-nums`.
4. **Catatan E2E:** Perbarui atau catat penyesuaian yang diperlukan pada [frontend/e2e/dashboard.spec.ts](../../frontend/e2e/dashboard.spec.ts) bila suite Playwright dijalankan.
