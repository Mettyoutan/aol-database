---
name: Nusantara Cargo
description: Pos Nusantara — Maritime postal cartography and fixed-column cargo telemetry for Indonesian domestic freight routing and 3D container load simulation.
colors:
  archipelago-indigo: "#183153"
  deep-hull-indigo: "#10233c"
  pos-terracotta: "#c44d29"
  kiln-terracotta: "#a93f1f"
  terracotta-wash: "#fef6f3"
  java-sea-teal: "#0e7490"
  java-sea-tint: "#ecf7fa"
  highland-pine: "#1f7a4c"
  highland-pine-tint: "#edf8f2"
  amber-ochre: "#925c08"
  amber-ochre-tint: "#fdf6e7"
  runway-gold: "#c88a1b"
  strait-violet: "#6d28d9"
  strait-violet-tint: "#f5f0fd"
  overweight-crimson: "#b32d14"
  overweight-tint: "#fdf1ed"
  sea-salt-ground: "#f8fafc"
  manifest-white: "#ffffff"
  card-trough: "#f8fafc"
  kraft-sand: "#f1f5f9"
  studio-floor: "#f3f0e8"
  map-ocean: "#dce8ee"
  drafting-hairline: "#e2e8f0"
  warm-divider: "#f1f5f9"
  harbor-slate: "#182534"
  channel-steel: "#475569"
  ledger-muted: "#526071"
  indigo-mist: "#b7c7d9"
typography:
  metric-hero:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
    fontFeature: "tnum"
  input-weight:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.02em"
    fontFeature: "tnum"
  metric-primary:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "tnum"
  telemetry-value:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.35
    fontFeature: "tnum"
  headline:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.015em"
  section-title:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.45
  body-compact:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
  mono-metric:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.35
    fontFeature: "tnum"
  mono-micro:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.625rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.04em"
    fontFeature: "tnum"
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  control: "10px"
  xl: "12px"
  full: "9999px"
spacing:
  2xs: "4px"
  xs: "6px"
  sm: "8px"
  md: "12px"
  base: "16px"
  lg: "24px"
  nav: "56px"
components:
  navbar:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.archipelago-indigo}"
    typography: "{typography.body}"
    height: "{spacing.nav}"
    padding: "0 24px"
  button-primary:
    backgroundColor: "{colors.pos-terracotta}"
    textColor: "{colors.manifest-white}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.kiln-terracotta}"
    textColor: "{colors.manifest-white}"
  button-secondary:
    backgroundColor: "{colors.sea-salt-ground}"
    textColor: "{colors.archipelago-indigo}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.xl}"
    padding: "8px 12px"
  button-secondary-hover:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.archipelago-indigo}"
  input-field:
    backgroundColor: "{colors.card-trough}"
    textColor: "{colors.harbor-slate}"
    typography: "{typography.body}"
    rounded: "{rounded.xl}"
    padding: "8px 40px 8px 36px"
  input-field-focus:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.harbor-slate}"
  chip-origin:
    backgroundColor: "{colors.kraft-sand}"
    textColor: "{colors.channel-steel}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "6px 8px"
  chip-origin-active:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.archipelago-indigo}"
  badge-mode-sea:
    backgroundColor: "{colors.java-sea-tint}"
    textColor: "{colors.java-sea-teal}"
    typography: "{typography.mono-micro}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-mode-land:
    backgroundColor: "{colors.highland-pine-tint}"
    textColor: "{colors.highland-pine}"
    typography: "{typography.mono-micro}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-mode-air:
    backgroundColor: "{colors.amber-ochre-tint}"
    textColor: "{colors.amber-ochre}"
    typography: "{typography.mono-micro}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  badge-mode-multi:
    backgroundColor: "{colors.strait-violet-tint}"
    textColor: "{colors.strait-violet}"
    typography: "{typography.mono-micro}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  corridor-stamp:
    backgroundColor: "{colors.sea-salt-ground}"
    textColor: "{colors.archipelago-indigo}"
    typography: "{typography.mono-metric}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  carrier-row:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.harbor-slate}"
    typography: "{typography.body-compact}"
    padding: "10px 12px"
  carrier-row-selected:
    backgroundColor: "{colors.terracotta-wash}"
    textColor: "{colors.harbor-slate}"
  panel-floating:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.harbor-slate}"
    rounded: "{rounded.xl}"
    width: "420px"
  segmented-control:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.channel-steel}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "2px"
---

# Design System: Nusantara Cargo

## Overview

**Creative North Star: "Pos Nusantara — Full Light SaaS over Nautical Cartography"**

Pos Nusantara (`seed:5e66525217b2b942`, Operate mode) layers crisp translucent white Light SaaS workspace chrome (`bg-white/95`, `backdrop-blur-md`, cool-slate hairlines `#e2e8f0`, `#f8fafc` inset fills) cleanly over an untouched, sunlit **MapLibre GL JS** vector nautical chart of Indonesia. Archipelago Indigo (`#183153`) anchors primary typography, wordmarks, and active chrome, while Pos Terracotta (`#c44d29`) is reserved strictly for the single primary action button, active navigation underline, and selected corridor accent.

On the main route workspace (`/`), the custom daylight **Pos Nusantara** vector chart (backed by bundled offline-safe Indonesia GeoJSON) owns the full viewport with toggleable 2.5D perspective (`pitch: 36°–44°`), maritime strait corridors, and elevated 3D WebGL parabolic flight arcs for air cargo. The flow is strictly divided into **2 quiet, linear stages**:

1. **Stage 1 — Pilih Rute (`/`):** A sleek floating Route Card (`388px`) handles Origin Hub selection (`Jakarta`, `Bandung`, `Surabaya`, `Malang`, or GPS nearest hub) and Destination search, collapsing automatically into a calm Route Summary Card (corridor, distance, starting per-kg tariff, fastest Lead Time, mode tags, and a single primary CTA: `Atur Muatan & Cek Harga`).
2. **Stage 2 — Muatan & Harga (`/cargo-visualizer?origin=...&dest=...`):** Unites a **dual-mode cargo workflow** (`Cepat (kg)` default ↔ `Detail Barang`), a mode-filtered single-row **`Equipment Spec` 3D header** with accurate 3D container/ULD load packing and floating glass controls, **`Carrier` / `Transport Mode` selection**, and a live sticky **`Estimasi Biaya` (`Tariff Estimate`) footer** inside one cohesive workspace. Opening Stage 2 directly without a valid `Origin Hub` and `Destination` shows a clean Route Guard empty state pointing back to `/`. Technical 21-table reference details (`Incoterm`, `Cold-Chain Commodity`, `Country LPI`, `Warehouse` ledgers) are reserved for the Admin view rather than crowding the shipper flow.

**Key Characteristics:**
- Full Light SaaS workspace surfaces (`#ffffff` / `bg-white/95` translucent overlays, `#f8fafc` neutral ground and insets, `#e2e8f0` outer hairlines, `#f1f5f9` internal dividers) contrasted cleanly against the untouched Pos Nusantara ocean canvas (`#dce8ee`) and Indonesian parchment landmass (`#f4f0e6`).
- Whisper-quiet linear 2-step flow in the navbar (`1 Pilih Rute` — `2 Muatan & Harga`), with no direct `3D Cargo Visualizer` jump tab so users always start by choosing their route.
- Dual-mode weighing & pricing on Stage 2:
  - **`Cepat (kg)` (default):** Immediate numeric input (`1–30.000 kg`), piecewise non-linear slider, and mode-adaptive quick chips drive full-scale automated 3D simulation and exact `quickWeightKg` pricing (`tariff_idr_parsed × max(quickWeightKg, min_weight_kg)`).
  - **`Detail Barang`:** 5 catalog presets (`Palet Euro`, `Kardus Ekspor`, `Drum 200L`, `Peti Kayu`, `Boks Dingin`) plus inline add/edit custom cargo in `cm` (with live `m` / `m³` preview and 3D shape selector), exact 3D bin-packing priced by `placedWeightKg`, and safe 2-way sync that preserves custom edits.
- Seamless bidirectional URL state (`origin`, `dest`) between Stage 1 and Stage 2, plus optional `?weight=...&mode=quick|detail` and backward compatibility with `?record=...&spec=...`.

## Colors

Warm maritime daylight neutrals carry an authoritative deep-indigo shell, a single terracotta primary action voice, and four distinct WCAG AA transport-mode signals.

### Primary
- **Archipelago Indigo** (`#183153`): Top 56px navigation bar, primary structural headings, active filter pills, active origin hub chips, drawer headers, map origin pins, and 3D container structural steel.
- **Deep Hull Indigo** (`#10233c`): 1px bottom structural border anchoring the navigation bar against the map and workspace below.
- **Pos Terracotta** (`#c44d29`) & **Terracotta Ink** (`#b34220`): `#c44d29` for the Stage 1 primary action button (`Atur Muatan & Cek Harga`), active navigation underline, active selection ring, selected `Carrier` left bar, active `Equipment Spec` pill border, range slider fill, and active destination pins; `#b34220` (`>= 5.1:1` WCAG AA) for terracotta text stamps and icons on `#ffffff` / `#f8f6f1` / `#fef6f3` light surfaces.
- **Kiln Terracotta** (`#a93f1f`): Hover state for primary terracotta CTA buttons.
- **Terracotta Wash** (`#fef6f3`): Low-saturation warm surface highlight for the currently selected `Carrier` row, active `Equipment Spec` pill, and selected popular destination chip.

### Secondary
- **Java Sea Teal** (`#0e7490`) & **Java Sea Tint** (`#ecf7fa`, border `#b4dce7`): Semantic color for sea freight modes (`Laut`, `Laut / RoRo / Pelni`), port markers on the map, GPS nearest-hub callout, cold-chain guidance icons, and safe payload progress bars.
- **Highland Pine** (`#1f7a4c`) & **Highland Pine Tint** (`#edf8f2`, border `#b7dec7`): Semantic color for land freight (`Darat`), Incoterms tags, compatible equipment badges, and safe cargo-fit confirmation banners (`Muat aman`).
- **Amber Ochre** (`#925c08`) & **Amber Ochre Tint** (`#fdf6e7`, border `#ebd3a3`): Semantic badge text and active route stroke for air freight (`Udara`), plus inline `min_weight_kg` notices, cross-mode `Equipment Spec` simulation notes, missing-origin alerts, and container overflow notices (`#7c4d07` / `#855206` / `#9a6309` warning ink variants on the same warm tint).
- **Amber Ochre Pin** (`#9e670b`): High-visibility WCAG-compliant airport hub marker dot with `#ffffff` / `#183153` border ring (`--mode-air-pin` in `globals.css`), paired with `#925c08` (`--mode-air`) for air freight text, badges, and elevated 3D parabolic flight arcs.
- **Strait Violet** (`#6d28d9`) & **Strait Violet Tint** (`#f5f0fd`, border `#d7c3fa`): Semantic color for combined multimodal corridors (`Darat / Laut`, `Darat / Multimodal`).
- **Overweight Crimson** (`#b32d14`) & **Overweight Tint** (`#fdf1ed`, border `#e6b3a5`): Hard alert color reserved for exceeding maximum container/ULD payload weight (status pill, numeric weight input, slider track/thumb fill, payload counter, and bar fill), inline editor validation errors, and destructive custom-item removal (`Hapus`).

### Neutral (Full Light SaaS Chrome + Preserved Map Canvas)
- **Light SaaS Ground (`#f8fafc`)**: Page canvas, inset KPI strips, form input resting fills, secondary buttons, and drawer info blocks.
- **Manifest White (`#ffffff` / `bg-white/95 backdrop-blur-md`)**: Top navigation bar, floating Route Planner card, sticky bottom CTA footer, 21-table details drawer header and body, combobox listbox, and floating map controls.
- **Slate Tray (`#f1f5f9`)**: Segmented control trays (4-hub selector, sort toggle), subtle badge fills, and internal 1px dividers (`slate-100`).
- **Cool Slate Hairline (`#e2e8f0`)**: Canonical 1px structural outer border for navbar, floating panels, drawers, tables, and map controls.
- **Studio Floor (`#f3f0e8`)**: Bright architectural WebGL background for the 3D Cargo Load Visualizer stage.
- **Map Ocean (`#dce8ee`)**: Strictly preserved MapLibre GL JS Pos Nusantara ocean canvas paired with warm Indonesian landmass parchment (`#f4f0e6`), muted neighboring nations (`#e9e5dc`), and subtle nautical graticules (`#c7dae3`).
- **Harbor Slate (`#182534`)**: Primary body copy, table cell values, and form input text.
- **Channel Steel (`#475569`) & Ledger Muted (`#526071`)**: Secondary metadata, helper captions (`>= 12px`), inactive tab text, and numeric units meeting WCAG AA contrast on `#ffffff` and `#f8fafc`.

### Named Rules
**The One-Accent Corridor Rule.** Reserve Pos Terracotta (`#c44d29`) strictly for the active shipment decision path—primary CTA, active tab underline, selected row ring, and active route/origin highlights—while Archipelago Indigo (`#183153`) owns structural chrome and secondary toggles. Audit test: no viewport should contain more than one solid terracotta primary CTA button at a time.

**The Semantic Mode Fidelity Rule.** Transport modes always carry their assigned color pair across map polylines, carrier comparison badges, and visualizer context ribbons: Sea `#0e7490`, Land `#1f7a4c`, Air `#925c08` (text/badges/routes; `#c88a1b` airport map pin only), and Multimodal `#6d28d9`. Never repurpose mode colors for unrelated decorative accents.

## Typography

**Display / Body / Label-Mono Fonts:** `Golos Text` (weights 400, 500, 600, 700, fallback `ui-sans-serif, system-ui, -apple-system, sans-serif`) for all Bahasa Indonesia interface chrome, controls, and domain labels; `JetBrains Mono` (weights 400, 500, 600, 700, fallback `ui-monospace, SFMono-Regular, Menlo, monospace`) for UN/LOCODE stamps, currency, distances, weights, dimensions, and fixed-column schedules. Stage 2 keeps all key metadata, labels, and badges at `>= 12px` (`text-xs`) for scannability without sacrificing visual quiet.

### Hierarchy
- **Hero `Tariff Estimate` (`metric-hero`)** (700, `24px` / `1.5rem` desktop, `18px` mobile, line-height 1.2, tracking `-0.03em`, `tabular-nums`, `JetBrains Mono`): Headline live Rupiah estimate inside the Stage 2 sticky `Estimasi Biaya` footer.
- **Primary Weight Input (`input-weight`)** (700, `22px` / `1.375rem`, line-height 1.25, tracking `-0.02em`, `tabular-nums`, `JetBrains Mono`): Large numeric `kg` input inside Stage 2 `Cepat (kg)` mode.
- **Primary Metric (`metric-primary`)** (700, `18px` / `1.125rem`, line-height 1.3, `tabular-nums`, `JetBrains Mono`): Headline estimated total freight cost inside the Stage 1 corridor summary strip and mobile Stage 2 price bar.
- **Telemetry Value (`telemetry-value`)** (700, `16px` / `1rem`, line-height 1.35, `tabular-nums`, `JetBrains Mono`): The 4 physical telemetry readouts (`Berat Muatan`, `Ruang Terpakai`, `Isi 3D`, plus `Keseimbangan` state label) beneath the 3D canvas.
- **Headline (`headline`)** (700, `16px–18px` / `1rem–1.125rem`, line-height 1.35, tracking `-0.02em`, `Golos Text`): Stage 1 workspace title (`Cek Rute & Tarif Kargo`) and Stage 2 corridor `h1` (`Jakarta → Medan`).
- **Title (`title`)** (700, `14px` / `0.875rem`, line-height 1.35, tracking `-0.015em`, `Golos Text`): Brand wordmark (`15px` on `sm+`) and drawer headers.
- **Section Title (`section-title`)** (600, `13px` / `0.8125rem`, line-height 1.35, tracking `-0.01em`, `Golos Text`): Sentence-case section headings inside the Stage 2 quiet panel (`Muatan`, `Layanan`), `Carrier` brand names, and active cargo item names.
- **Body (`body`)** (500, `14px` / `0.875rem`, line-height 1.45, `Golos Text`): Form controls, desktop navigation tabs, primary CTA text, and active corridor city names.
- **Body Compact / Label (`body-compact` / `label`)** (400–600, `12px` / `0.75rem`, line-height 1.35–1.5, `Golos Text`): Key labels, input captions, `Equipment Spec` pills, quick chips, status pills, inline `min_weight_kg` / overflow notes, floating 3D controls, and pointer hints.
- **Mono Metric (`mono-metric`)** (700, `12px` / `0.75rem`, line-height 1.35, `tabular-nums`, `JetBrains Mono`): UN/LOCODE corridor stamps (`IDJKT → UPG`), route distances (`~1.426 km`), `Lead Time` ranges, item dimensions (`cm` / `m` / `m³`), per-kg tariffs, `Carrier` totals, and `Equipment Spec` interior dimension readouts.
- **Mono Micro (`mono-micro`)** (600, `10px` / `0.625rem`, line-height 1.3, tracking `0.04em`, `tabular-nums`, `JetBrains Mono`): Reserved for legacy Stage 1 compact map/table header micro-stamps only; Stage 2 keeps key labels and metadata at `>= 12px`.

### Named Rules
**The Tabular Ledger Rule.** Every numeric measurement—Rupiah estimates, per-kg tariffs, weights, distances, lead-time ranges, container dimensions, and percentage bars—must use `JetBrains Mono` with `font-variant-numeric: tabular-nums` so values stay vertically aligned as the user drags the weight slider or adjusts cargo quantities.

## Layout

Nusantara Cargo operates across two complementary desktop-first, responsive layouts anchored by the shared 56px (`h-14`) top indigo navigation bar:

- **Route Map Workspace (`/`):** Full-viewport height (`h-screen flex flex-col overflow-hidden`) where the Route Planner `<section>` precedes the MapLibre GL JS Pos Nusantara vector map (`isolate z-0`) in DOM order while visually floating at `z-30` (`420px` width at `left-4 top-4`, `max-h-[calc(100%-2rem)]`) clear of the initial archipelago framing (`fitBounds` left padding `452px`). On mobile (`< 640px`), a compact top search header and 2-stage collapsible bottom sheet (`Lihat Tarif` / `Buka Form`, with 1 drag handle + 1 close button) plus a labeled `Tampilan` map controls popover keep the map unobstructed. When the user opens 21-table details, a `380px` slide-over drawer (`z-40`) with a white Light SaaS header docks at right `16px` with click-outside backdrop dismissal and focus restoration.
- **Stage 2 — Muatan & Harga (`/cargo-visualizer`):** Full-width Route Context Strip (`Ubah Rute`, corridor `h1` + `~distance km`, live fit status pill, and 1-click upgrade button on overweight/overflow) followed by a `1440px` max-width 12-column grid (`gap-5`, `px-4 sm:px-6`, `pt-5 pb-32 lg:pb-6`).
  - **Left 8 columns (`lg:col-span-8 lg:sticky lg:top-5`):** One white frame containing the single-row mode-filtered `Equipment Spec` 3D header (`ContainerPickerHeader`), the 3D WebGL stage (`h-[400px] sm:h-[480px] lg:h-[520px]`) with floating glass camera/shell/door controls and an auto-fading pointer hint, and the 4-column physical telemetry strip (`Berat Muatan`, `Ruang Terpakai`, `Isi 3D`, `Keseimbangan`).
  - **Right 4 columns (`lg:col-span-4`):** One quiet hairline-divided panel (`rounded-2xl border border-slate-200/90 bg-white`, replacing 4 separate stacked cards) ordering **Muatan** → **Layanan** (`border-t border-slate-100`) → sticky **Estimasi Biaya** footer (`lg:sticky lg:bottom-0`).
  - **Responsive behavior:** On desktop `1280px` / `1440px`, the 3D header stays single-row (`lg:flex-nowrap`), the 3D column sticks during scroll, and the pointer hint anchors bottom-left (`xl:top-auto xl:bottom-3`). On mobile `375px` (`< lg`), the columns stack vertically, the pointer hint moves top-left, the floating glass control bar scrolls horizontally inside the canvas, and `Estimasi Biaya` becomes a compact fixed bottom bar (`fixed inset-x-0 bottom-0 z-40 lg:hidden`) with `pb-32` bottom clearance.
- **Spacing Rhythm & Breakpoints:** Built on a 4px base unit (`4px`, `6px`, `8px`, `12px`, `16px`, `24px`) with panel sections padded at `16px` (`p-4`) and telemetry cells at `14px` (`p-3.5`). Responsive shifts occur at `640px` (`sm`), `768px` (`md`), `1024px` (`lg`), and `1280px` (`xl`).

## Elevation & Depth

Nusantara Cargo's Full Light SaaS chrome relies primarily on **crisp 1px cool-slate hairlines** (`#e2e8f0`, `#f1f5f9`) and translucent white surfaces (`bg-white/95 backdrop-blur-md`) over the ocean map rather than heavy drop shadows. Elevated shadows use soft slate/indigo tints (`rgba(24, 49, 83, ...)` / `rgba(15, 23, 42, ...)`) strictly for overlays floating above the map canvas, popovers, and the 3D studio frame.

**Shadow Vocabulary:**
- **Grounded Studio Frame** (`0 8px 24px rgba(24, 49, 83, 0.08)`): Soft lift separating the main 3D Cargo Visualizer stage card from the Light SaaS `#f8fafc` ground.
- **Map Control Lift** (`0 4px 16px rgba(15, 23, 42, 0.1)`): Floating top-right toolbar and zoom stack over the Pos Nusantara vector canvas.
- **Floating Panel & Listbox** (`0 12px 32px rgba(15, 23, 42, 0.12)` / `0 12px 28px rgba(15, 23, 42, 0.14)`): Left floating Route Planner card and open destination autocomplete listbox.
- **Drawer, Popover & Map Stamp** (`0 16px 40px rgba(24, 49, 83, 0.16)` / `0 14px 34px rgba(15, 23, 42, 0.14)` / `0 6px 18px rgba(15, 23, 42, 0.14)`): Right 21-table infrastructure drawer, Navbar Admin readiness popover, and midpoint corridor stamp over the route arc.
- **Map Tooltip** (`0 8px 20px rgba(15, 23, 42, 0.16)`): Light SaaS translucent white hover/focus hub tooltip (`bg-white/98 border-slate-200`).

### Named Rules
**The Centre-Rail Hairline Rule.** Inside floating panels and workspace cards, separate progressive sections with `1px` cool-slate dividers (`#f1f5f9` / `divide-slate-100`) instead of nesting bordered cards inside bordered cards. Only the carrier comparison table frame receives an inset `1px solid #e2e8f0` container.

## Shapes

Corners follow a restrained modern SaaS hierarchy tuned for dense instruments:
- **Outer Floating Panels & Drawers (`16px` / `rounded-2xl`):** Floating Route Planner card, 21-table slide-over drawer, and mobile bottom sheet/peek cards.
- **Controls, Inputs & Cards (`12px` / `rounded-xl`):** Primary and secondary buttons, combobox inputs, segmented control trays, Admin popover, map toolbars, and visualizer panel cards.
- **Chips, Pills & Steppers (`8px` / `rounded-lg`):** Segmented active pills, weight preset chips, popular destination chips, cargo quantity steppers, and navbar Admin trigger.
- **Inline Stamps & Badges (`4px–6px`):** UN/LOCODE corridor stamps, semantic mode pills, route count indicators, and compatibility badges.
- **Indicators (`9999px` full pill):** Hub map pins, progress bar tracks/fills, center-of-gravity slider marker, and 6px custom scrollbars.

Borders are universally crisp `1px` solid hairlines (`#e2e8f0` outer, `#f1f5f9` inner), with a unified calm `:focus-visible` keyboard focus ring (`2px solid #183153`, `outline-offset: 2px`) across all interactive elements.

## Components

### Top Navigation Bar (`navbar`)
A crisp 56px Full Light SaaS bar (`bg-white/95 backdrop-blur-md border-b border-slate-200/80`) uniting both `/` and `/cargo-visualizer`.
- **Structure:** Left Pos Terracotta (`#c44d29`) brand emblem (`32×32px`, `8px` radius) + `Nusantara Cargo` wordmark in Archipelago Indigo (`#183153`); center quiet 2-step flow indicator (`1 Pilih Rute` — `2 Muatan & Harga`) where Step 2 is non-clickable on `/` and Step 1 becomes a check-marked back link on `/cargo-visualizer`; right clean `Admin` trigger opening a concise access popover. No `3D Cargo Visualizer` tab is shown in the navbar.

### Primary CTA Button (`button-primary`)
The single warm terracotta action propelling the user from route evaluation into 3D load simulation.
- **Anatomy:** Full-width or inline `8px` radius, `10px 16px` padding, Pos Terracotta (`#c44d29`) fill, Manifest White (`#ffffff`) 14px medium/semibold text, leading icon and trailing arrow.
- **States:** Hover deepens to Kiln Terracotta (`#a93f1f`); keyboard focus shows `2px solid #c44d29` outline offset `2px`.

### Secondary Framed Button (`button-secondary`)
Calm Light SaaS controls for opening the 21-table infrastructure drawer, editing an active corridor (`Ubah`), or returning from `/cargo-visualizer` to the map.
- **Anatomy:** `12px` (`rounded-xl`) or `8px` radius, `bg-slate-50`, `1px` cool-slate border (`border-slate-200`), Archipelago Indigo (`#183153`) `12px` semibold text.
- **States:** Hover shifts fill to `#ffffff` and border to `#183153`.

### 4-Hub Segmented Control & Destination Combobox (`input-field`)
Single-click origin selection paired with an island-grouped, blur-validated destination combobox.
- **4-Hub Segmented Control:** Cool-slate tray (`bg-slate-100 p-1 rounded-xl`) holding the 4 dataset Origin Hubs (`Jakarta`, `Bandung`, `Surabaya`, `Malang`) with an elevated white active pill (`bg-white text-[#183153] shadow-xs`) and a 1-line `<UN/LOCODE> — <Hub Name>` subtitle underneath. No duplicate native `<select>`.
- **Destination Combobox:** `12px` radius, `bg-slate-50`, `1px` `border-slate-200`, `role="combobox"` + island-grouped `role="listbox"` with `ArrowDown`, `ArrowUp`, `Enter`, `Escape`, `/` global shortcut, and `onBlur` exact case-insensitive auto-commit or inline `#b32d14` validation alert.

### Fixed-Column Carrier Comparison Table (`carrier-row`) — Signature Component
An accessible `role="radiogroup"` schedule framed inside an inset `rounded-xl border border-slate-200 bg-white overflow-hidden` container (`grid-template-columns: minmax(0, 1fr) 82px 68px 90px` on `sm+`, 2-row stacked on mobile `< 640px`).
- **Anatomy:** Topped by a `bg-slate-50` header strip (`Carrier / Moda / Waktu / Total`) and rows (`role="radio"`, natural Bahasa Indonesia `aria-label`, `ArrowUp`/`ArrowDown` navigation) separated by `1px` `divide-slate-100`.
- **States:** Selected row uses a `3px` left Pos Terracotta accent bar (`border-l-[3px] border-l-[#c44d29]`) with `#fef6f3` wash; top-ranked row displays a `Termurah` or `Tercepat` micro-badge.

### Segmented Control (`segmented-control`)
Inline switchers for `Carrier` sorting (`Termurah` / `Tercepat`), Stage 2 dual-mode tabs (`Cepat (kg)` / `Detail Barang`), 3D camera presets, and container shell view inside a `bg-slate-100 p-0.5 rounded-lg` tray with an elevated white active pill (`bg-white text-[#183153] shadow-xs`).

### Stage 2 — Single-Row `Equipment Spec` 3D Header (`ContainerPickerHeader`)
Integrated at the top of the 3D stage card (replacing the old sidebar 2×4 equipment grid).
- **Mode Filtering:** Automatically shows the 4 Sea Containers (`20ft`, `40ft`, `40ft HC`, `45ft HC`) or 4 Air ULDs (`LD3-45`, `LD2`, `LD3 (AKE)`, `LD1 (AKC)`) matching the active `Transport Mode`. Auto-syncs when switching between air and sea/land `Shipment Records`.
- **On-Demand `Semua tipe`:** Expands a compact secondary strip (`bg-slate-50/80`) with the other 4 types. Selecting an incompatible `Equipment Spec` shows a calm 1-line Amber Ochre (`#925c08` on `#fdf6e7`) simulation note with a quick return link.
- **Right Readout:** Displays exact interior dimensions and max payload (`5.90×2.35×2.39 m · Maks 25.0 t`, `JetBrains Mono`, `12px`, `tabular-nums`) on the same single desktop row.

### Stage 2 — Dual-Mode Cargo Input (`CargoQuickWeightPanel` & `CargoDetailManifestPanel`)
Anchored as **Section 1 (`Muatan`)** of the single quiet right panel with safe 2-way synchronization:
- **`Cepat (kg)` (default):** Large `22px` numeric `kg` input (`1–30.000 kg`, clamped on blur), piecewise non-linear slider (`0..1000` steps tuned separately for Sea vs Air ULD payload ranges), and a 5-chip single-row preset strip adaptive to `Transport Mode` (Non-Udara: `100 kg`–`15 ton`; Udara: `20 kg`–`1,2 ton`).
- **`Detail Barang`:** Hairline-divided active item list with 3D swatch, dimensions in `cm`, subtotal weight, `Edit` icon, and `- / qty / +` stepper; quick-add chips for inactive catalog presets; inline (non-modal) **Tambah / Edit Barang** editor with name, `kg`/unit, `qty`, `P × L × T` in `cm` with live `m` / `m³` preview, 5-option 3D shape selector, inline oversize warning, and `Hapus` (custom) / `Reset bawaan` (modified preset) actions.
- **2-Way Sync:** `Cepat → Detail` seeds simulated items only when the user has not customized `Detail Barang`; otherwise custom items remain intact with an optional `Gunakan estimasi {kg} kg` link. `Detail → Cepat` preserves custom items in memory and syncs `quickWeightKg` when total detail weight is `> 0`.

### Stage 2 — Floating Glass 3D Canvas Controls (`AccurateCargoScene`)
Keeps the WebGL stage clean by tucking camera presets (`Isometrik`, `Samping`, `Atas`, `Pintu`), shell modes (`Cutaway`, `X-Ray`, `Tertutup`), and the Sea Container `Pintu` toggle into a compact bottom-right floating glass pill (`bg-white/90 backdrop-blur-sm border border-slate-200/80 shadow-xs`). A subtle pointer hint (`Seret untuk putar · Gulir untuk zoom`) fades out after the first drag or zoom interaction.

### Stage 2 — Sticky `Estimasi Biaya` Footer (`Stage2PriceFooter`)
The third section of the quiet right panel (`lg:sticky lg:bottom-0` on desktop; `fixed inset-x-0 bottom-0 z-40` compact bar on mobile `< lg`). Shows the semantic `Transport Mode` badge, hero `Tariff Estimate` in Rupiah (`JetBrains Mono`, `24px` desktop / `18px` mobile), `Lead Time` (`formatLeadTime`), transparent formula breakdown (`chargeableWeightKg × tariff/kg`), conditional Amber Ochre notices for `min_weight_kg` or `overflowCount`, and a 1-click upgrade CTA (`Pindah ke {equipmentType}`) whenever overweight or overflow occurs.

## Do's and Don'ts

### Do:
- **Do** keep the MapLibre GL JS Pos Nusantara daylight vector canvas full-bleed on `/` (with bundled offline-safe Indonesia GeoJSON coastlines) and never alter its cartography, island/ocean colors, maritime strait geometry, or WebGL air arc shaders.
- **Do** format every Rupiah amount, per-kg tariff, distance (`km`), weight (`kg`), lead time (`5–7 hari` via `formatLeadTime`), and container dimension in `JetBrains Mono` with `tabular-nums`.
- **Do** use the exact WCAG AA semantic mode pairs (`#0e7490` on `#ecf7fa`, `#1f7a4c` on `#edf8f2`, `#925c08` on `#fdf6e7`, `#6d28d9` on `#f5f0fd`) across badges, route polylines, and context ribbons.
- **Do** separate sibling sections inside floating panels and Stage 2's right panel with `1px` `slate-100` dividers and keep key metadata, labels, and captions at `>= 12px` (`text-xs`).
- **Do** preserve user-created items in `Detail Barang` across `Cepat (kg)` ↔ `Detail Barang` tab switches, and offer an explicit 1-click `Equipment Spec` upgrade action whenever cargo is overweight or overflows.
- **Do** honor `prefers-reduced-motion: reduce` across map camera transitions, GPU route shader pulse, 3D camera lerp, and CSS transitions.

### Don't:
- **Don't** replace the main interactive Indonesia map with a decorative 3D globe or dark-mode cyber-command canvas; reserve physical 3D cargo geometry strictly for `/cargo-visualizer`.
- **Don't** stack multiple solid Pos Terracotta (`#c44d29`) buttons in the same view or use warm layered beige/kraft chrome on floating Light SaaS panels.
- **Don't** use Runway Gold (`#c88a1b`) for small badge text on light backgrounds; use Amber Ochre (`#925c08`) for text/badges and reserve `#9e670b` for airport map pin markers.
- **Don't** nest bordered cards inside the floating route panel or Stage 2's single quiet right panel, or open blocking modals for custom cargo editing (use the inline editor so the 3D view stays visible).
- **Don't** fabricate real-time traffic, per-km road tolls, or non-dataset SLA claims in UI labels; always show the transparent `tarif/kg × max(berat, min_weight)` formula and nearest `Origin Hub` mapping.
