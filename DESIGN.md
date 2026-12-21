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
  metric-primary:
    fontFamily: "JetBrains Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
    fontFeature: "tnum"
  headline:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Golos Text, ui-sans-serif, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.015em"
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

1. **Stage 1 — Pilih Rute (`/`):** A sleek floating Route Card (`388px`) handles Origin Hub selection (`Jakarta`, `Bandung`, `Surabaya`, `Malang`, or GPS nearest hub) and destination search, collapsing automatically into a calm Route Summary Card (corridor, distance, starting per-kg rate, fastest ETA, mode tags, and a single primary CTA: `Atur Muatan & Cek Harga`).
2. **Stage 2 — Muatan & Harga (`/cargo-visualizer?origin=...&dest=...`):** Unites carrier/mode selection, accurate 3D container/ULD load packing, and pure 3D-driven weight & live Rupiah pricing in one cohesive workspace. Opening Stage 2 directly without a selected route shows a clean empty-state guard pointing back to the map. Technical 21-table reference details (Incoterms, Cold-Chain tables, LPI, warehouse ledgers) are reserved for the Admin view rather than crowding the shipper flow.

**Key Characteristics:**
- Full Light SaaS workspace surfaces (`#ffffff` / `bg-white/96` translucent overlays, `#f8fafc` neutral ground and insets, `#e2e8f0` outer hairlines, `#f1f5f9` internal dividers) contrasted cleanly against the untouched Pos Nusantara ocean canvas (`#dce8ee`) and Indonesian parchment landmass (`#f4f0e6`).
- Whisper-quiet linear 2-step flow in the navbar (`1 Pilih Rute` — `2 Muatan & Harga`), with no direct `3D Cargo Visualizer` jump tab so users always start by choosing their route.
- Pure 3D-driven weighing & pricing on Stage 2: adding/removing cargo units (`Palet Euro`, `Kardus Ekspor`, `Drum 200L`, `Peti Kayu`, `Boks Dingin`) immediately updates 3D packing, loaded weight, center of gravity, and live total Rupiah estimate across available carriers.
- Seamless bidirectional URL state (`origin`, `dest`) between Stage 1 and Stage 2, plus backward compatibility with `?record=...&spec=...`.

## Colors

Warm maritime daylight neutrals carry an authoritative deep-indigo shell, a single terracotta primary action voice, and four distinct WCAG AA transport-mode signals.

### Primary
- **Archipelago Indigo** (`#183153`): Top 56px navigation bar, primary structural headings, active filter pills, active origin hub chips, drawer headers, map origin pins, and 3D container structural steel.
- **Deep Hull Indigo** (`#10233c`): 1px bottom structural border anchoring the navigation bar against the map and workspace below.
- **Pos Terracotta** (`#c44d29`) & **Terracotta Ink** (`#b34220`): `#c44d29` for primary action buttons ("Simulasi Muatan di 3D Cargo Visualizer"), active navigation underline, active selection ring, range slider accent, and active destination pins; `#b34220` (`>= 5.1:1` WCAG AA) for terracotta text stamps and icons on `#ffffff` / `#f8f6f1` / `#fef6f3` light surfaces.
- **Kiln Terracotta** (`#a93f1f`): Hover state for primary terracotta CTA buttons.
- **Terracotta Wash** (`#fef6f3`): Low-saturation warm surface highlight for the currently selected carrier row, active equipment specification tile, and selected popular destination chip.

### Secondary
- **Java Sea Teal** (`#0e7490`) & **Java Sea Tint** (`#ecf7fa`, border `#b4dce7`): Semantic color for sea freight modes (`Laut`, `Laut / RoRo / Pelni`), port markers on the map, GPS nearest-hub callout, cold-chain guidance icons, and safe payload progress bars.
- **Highland Pine** (`#1f7a4c`) & **Highland Pine Tint** (`#edf8f2`, border `#b7dec7`): Semantic color for land freight (`Darat`), Incoterms tags, compatible equipment badges, and safe cargo-fit confirmation banners.
- **Amber Ochre** (`#925c08`) & **Amber Ochre Tint** (`#fdf6e7`, border `#ebd3a3`): Semantic badge text and active route stroke for air freight (`Udara`), plus inline minimum-weight, missing-origin, and container overflow notices (`#7c4d07` / `#855206` / `#9a6309` warning ink variants on the same warm tint).
- **Amber Ochre Pin** (`#9e670b`): High-visibility WCAG-compliant airport hub marker dot with `#ffffff` / `#183153` border ring (`--mode-air-pin` in `globals.css`), paired with `#925c08` (`--mode-air`) for air freight text, badges, and elevated 3D parabolic flight arcs.
- **Strait Violet** (`#6d28d9`) & **Strait Violet Tint** (`#f5f0fd`, border `#d7c3fa`): Semantic color for combined multimodal corridors (`Darat / Laut`, `Darat / Multimodal`).
- **Overweight Crimson** (`#b32d14`) & **Overweight Tint** (`#fdf1ed`, border `#e6b3a5`): Hard alert color reserved exclusively for exceeding maximum container/ULD payload weight (`overweight` badge, payload counter, and bar fill).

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

**Display / Body / Label-Mono Fonts:** `Golos Text` (weights 400, 500, 600, 700, fallback `ui-sans-serif, system-ui, -apple-system, sans-serif`) for all Bahasa Indonesia interface chrome, controls, and domain labels; `JetBrains Mono` (weights 400, 500, 600, 700, fallback `ui-monospace, SFMono-Regular, Menlo, monospace`) for UN/LOCODE stamps, currency, distances, weights, dimensions, and fixed-column schedules. As an Operate-mode workspace, the scale stays tightly compressed between 10px and 18px so data scannability wins over editorial drama.

### Hierarchy
- **Primary Metric (`metric-primary`)** (700, 18px / `1.125rem`, line-height 1.3, `tabular-nums`, `JetBrains Mono`): Headline estimated total freight cost in Rupiah inside the corridor summary strip.
- **Headline (`headline`)** (700, 16px / `1rem`, line-height 1.35, tracking `-0.025em`, `Golos Text`): Primary workspace and floating card titles (`Cek Rute & Tarif Kargo`, `3D Cargo Load Visualizer`).
- **Title (`title`)** (700, 14px / `0.875rem`, line-height 1.35, tracking `-0.015em`, `Golos Text`): Brand wordmark (`15px` on `sm+`), drawer headers, and visualizer panel section titles (`Pilih Kontainer / Air ULD`, `Daftar Muatan Barang`).
- **Body (`body`)** (500, 14px / `0.875rem`, line-height 1.45, `Golos Text`): Form controls, desktop navigation tabs, primary CTA text, and active corridor city names.
- **Body Compact (`body-compact`)** (400–600, 12px / `0.75rem`, line-height 1.5, `Golos Text`): Carrier names, warehouse notes, Incoterms and cold-chain tables, drawer details, and status banners.
- **Label (`label`)** (600, 11px / `0.6875rem`, line-height 1.35, `Golos Text`): Input labels, quick hub chips, segmented toggles, map legend items, and viewport control hints.
- **Mono Metric (`mono-metric`)** (700, 12px / `0.75rem`, line-height 1.35, `tabular-nums`, `JetBrains Mono`): UN/LOCODE corridor stamps (`IDJKT → UPG`), route distances (`km`), lead times, weight input, carrier totals, and 3D payload/volume telemetry.
- **Mono Micro (`mono-micro`)** (600, 10px / `0.625rem`, line-height 1.3, tracking `0.04em`, `tabular-nums`, `JetBrains Mono`): Per-kilogram tariffs, route counts, container volume/payload micro readouts, and the 4-column carrier table header strip (`CARRIER / MODA / HARI / TOTAL`).

### Named Rules
**The Tabular Ledger Rule.** Every numeric measurement—Rupiah estimates, per-kg tariffs, weights, distances, lead-time ranges, container dimensions, and percentage bars—must use `JetBrains Mono` with `font-variant-numeric: tabular-nums` so values stay vertically aligned as the user drags the weight slider or adjusts cargo quantities.

## Layout

Nusantara Cargo operates across two complementary desktop-first, responsive layouts anchored by the shared 56px (`h-14`) top indigo navigation bar:

- **Route Map Workspace (`/`):** Full-viewport height (`h-screen flex flex-col overflow-hidden`) where the Route Planner `<section>` precedes the MapLibre GL JS Pos Nusantara vector map (`isolate z-0`) in DOM order while visually floating at `z-30` (`420px` width at `left-4 top-4`, `max-h-[calc(100%-2rem)]`) clear of the initial archipelago framing (`fitBounds` left padding `452px`). On mobile (`< 640px`), a compact top search header and 2-stage collapsible bottom sheet (`Lihat Tarif` / `Buka Form`, with 1 drag handle + 1 close button) plus a labeled `Tampilan` map controls popover keep the map unobstructed. When the user opens 21-table details, a `380px` slide-over drawer (`z-40`) with a white Light SaaS header docks at right `16px` with click-outside backdrop dismissal and focus restoration.
- **3D Cargo Visualizer (`/cargo-visualizer`):** Full-width route context ribbon followed by a `1440px` max-width 12-column grid (`gap-6`, `px-4 sm:px-6 py-5`). The left 8 columns hold the 3D WebGL stage (`440px` mobile / `500px` desktop height) with its 4-column physical telemetry strip underneath and a 2-column Incoterms + Cold-Chain reference row (`md:grid-cols-2`). The right 4 columns hold the 2-column equipment selector grid and the cargo manifest stepper list.
- **Spacing Rhythm & Breakpoints:** Built on a 4px base unit (`4px`, `6px`, `8px`, `12px`, `16px`, `24px`) with panel sections padded at `16px` (`p-4`) and dense telemetry cells at `12px–14px`. Responsive shifts occur at `640px` (`sm`), `768px` (`md`), and `1024px` (`lg`).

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
Inline switchers for carrier sorting (`Termurah` / `Tercepat`), 3D camera angles, and container shell view inside a `bg-slate-200/75 p-0.5 rounded-lg` tray with an elevated white active pill (`bg-white text-[#183153] shadow-xs`).

## Do's and Don'ts

### Do:
- **Do** keep the MapLibre GL JS Pos Nusantara daylight vector canvas full-bleed on `/` (with bundled offline-safe Indonesia GeoJSON coastlines) and never alter its cartography, island/ocean colors, maritime strait geometry, or WebGL air arc shaders.
- **Do** format every Rupiah amount, per-kg tariff, distance (`km`), weight (`kg`), lead time (`5–7 hari` via `formatLeadTime`), and container dimension in `JetBrains Mono` with `tabular-nums`.
- **Do** use the exact WCAG AA semantic mode pairs (`#0e7490` on `#ecf7fa`, `#1f7a4c` on `#edf8f2`, `#925c08` on `#fdf6e7`, `#6d28d9` on `#f5f0fd`) across badges, route polylines, and context ribbons.
- **Do** separate sibling sections inside floating panels with `1px` `slate-100` dividers and keep helper/KPI captions at `>= 12px` (`text-xs`).
- **Do** honor `prefers-reduced-motion: reduce` across map camera transitions, GPU route shader pulse, and CSS transitions.

### Don't:
- **Don't** replace the main interactive Indonesia map with a decorative 3D globe or dark-mode cyber-command canvas; reserve physical 3D cargo geometry strictly for `/cargo-visualizer`.
- **Don't** stack multiple solid Pos Terracotta (`#c44d29`) buttons in the same view or use warm layered beige/kraft chrome on floating Light SaaS panels.
- **Don't** use Runway Gold (`#c88a1b`) for small badge text on light backgrounds; use Amber Ochre (`#925c08`) for text/badges and reserve `#9e670b` for airport map pin markers.
- **Don't** nest bordered cards inside the floating route panel or add decorative uppercase eyebrows/kickers above panel headings.
- **Don't** fabricate real-time traffic, per-km road tolls, or non-dataset SLA claims in UI labels; always show the transparent `tarif/kg × max(berat, min_weight)` formula and nearest origin hub mapping.
