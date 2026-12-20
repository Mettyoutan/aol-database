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
  sea-salt-ground: "#f8f6f1"
  manifest-white: "#ffffff"
  card-trough: "#faf9f6"
  kraft-sand: "#f1ede4"
  studio-floor: "#f3f0e8"
  map-ocean: "#dce8ee"
  drafting-hairline: "#dcd5c7"
  warm-divider: "#ebe6da"
  harbor-slate: "#182534"
  channel-steel: "#4e5d6c"
  ledger-muted: "#505e6c"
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
    fontSize: "0.6875rem"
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
    backgroundColor: "{colors.archipelago-indigo}"
    textColor: "{colors.manifest-white}"
    typography: "{typography.body}"
    height: "{spacing.nav}"
    padding: "0 24px"
  button-primary:
    backgroundColor: "{colors.pos-terracotta}"
    textColor: "{colors.manifest-white}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.kiln-terracotta}"
    textColor: "{colors.manifest-white}"
  button-secondary:
    backgroundColor: "{colors.sea-salt-ground}"
    textColor: "{colors.archipelago-indigo}"
    typography: "{typography.body-compact}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  button-secondary-hover:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.archipelago-indigo}"
  input-field:
    backgroundColor: "{colors.card-trough}"
    textColor: "{colors.harbor-slate}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "8px 32px 8px 36px"
  input-field-focus:
    backgroundColor: "{colors.manifest-white}"
    textColor: "{colors.harbor-slate}"
  chip-origin:
    backgroundColor: "{colors.sea-salt-ground}"
    textColor: "{colors.archipelago-indigo}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "4px 8px"
  chip-origin-active:
    backgroundColor: "{colors.archipelago-indigo}"
    textColor: "{colors.manifest-white}"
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

**Creative North Star: "Pos Nusantara"**

Pos Nusantara (`seed:5e66525217b2b942`, Operate mode) treats domestic Indonesian freight planning like an official maritime postal ledger laid over a calm, sunlit nautical chart. A crisp deep-indigo navigation beam anchors the top edge of every screen while warm sea-salt paper surfaces, 1px drafting hairlines, terracotta route stamps (`IDJKT → UPG`), and fixed-column carrier schedules deliver high operational density without visual noise.

This visual world deliberately rejects two common logistics cliches: generic cool-gray SaaS admin dashboards packed with nested cards, and dark-mode 3D "command centers" that obscure geographic clarity with neon glows or decorative globes. On the main route workspace (`/`), a custom daylight **MapLibre GL JS** vector nautical chart (layered over a bundled offline-safe Indonesia GeoJSON base) owns the full viewport with toggleable 2.5D perspective (`pitch: 36°–44°`), maritime strait corridors, and elevated 3D WebGL parabolic flight arcs for air cargo—revealing route complexity progressively only after origin and destination are chosen. Accurate 3D physical cargo geometry is reserved exclusively for `/cargo-visualizer`, where a bright architectural studio stage renders ISO sea containers and contoured Air ULDs at physical meter scale.

**Key Characteristics:**
- Daylight maritime palette grounded on Sea-Salt Parchment (`#f8f6f1`), framed by Archipelago Indigo (`#183153`) and punctuated by Pos Terracotta (`#c44d29`).
- Progressive disclosure from a single compact floating search card over full-bleed Indonesia cartography into a scrollable route ledger, weight calculator, and optional 21-table infrastructure drawer.
- Split-flap fixed-column carrier comparison paired with tabular `JetBrains Mono` readouts for UN/LOCODEs, distances, lead times, Rupiah totals, and container payload metrics.
- Seamless two-workspace continuity between the 2D Map Route Finder (`/`) and the bright 3D Cargo Load Visualizer (`/cargo-visualizer`) carrying active route, carrier, mode, and cargo weight context.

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

### Neutral
- **Sea-Salt Ground** (`#f8f6f1`): Primary page canvas, resting secondary buttons, origin/weight chips, corridor summary box, and map-drawer metadata blocks.
- **Manifest White** (`#ffffff`): Floating route planner card, 21-table details drawer, visualizer panel cards, carrier table body, map stamps, and focused form inputs.
- **Card Trough** (`#faf9f6`): Inset resting fill for selects, text inputs, equipment option tiles, visualizer viewport toolbar, and scrollable results rail.
- **Kraft Sand** (`#f1ede4`): Tonal pill surface for "Gunakan Lokasi Saya", active keyboard-highlighted combobox rows, route count badges, equipment dimension tags, and close-button hovers.
- **Studio Floor** (`#f3f0e8`): Bright architectural WebGL background for the 3D Cargo Load Visualizer stage.
- **Map Ocean** (`#dce8ee`): MapLibre GL JS Pos Nusantara ocean canvas paired with warm Indonesian landmass parchment (`#f4f0e6`), muted neighboring nations (`#e9e5dc`), and subtle nautical graticules (`#c7dae3`).
- **Drafting Hairline** (`#dcd5c7`): Canonical 1px structural outer border for cards, drawers, tables, segmented controls, and map controls.
- **Warm Divider** (`#ebe6da`): Canonical 1px internal row/section divider and horizontal progress-bar track.
- **Harbor Slate** (`#182534`): Primary body copy, table cell values, and form input text.
- **Channel Steel** (`#4e5d6c`): Secondary metadata, helper copy, inactive tab text, and carrier sub-labels.
- **Ledger Muted** (`#505e6c`): Micro labels, uppercase column headers, and numeric units.
- **Indigo Mist** (`#b7c7d9`): Inactive navigation links and secondary metadata inside dark indigo bars and headers.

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

- **Route Map Workspace (`/`):** Full-viewport height (`h-screen flex flex-col overflow-hidden`) where the MapLibre GL JS Pos Nusantara vector map (`isolate z-0`) fills 100% of the remaining height. On desktop/tablet (`sm+`), a single floating Route Planner panel (`z-30`, fixed `420px` width at `left-4 top-4`, `max-h-[calc(100%-2rem)]`) sits clear of the initial archipelago framing (`fitBounds` left padding `452px` so Sumatra through Papua is unobstructed). On mobile (`< 640px`), a compact top search header and 2-stage collapsible bottom sheet (`Lihat Peta` / `Lihat Tarif`) keep the map visible above the fold. When the user opens 21-table details, a `360px` slide-over drawer (`z-40`) docks at right `16px` (with a subtle modal backdrop on `< 1024px` to prevent panel overlap).
- **3D Cargo Visualizer (`/cargo-visualizer`):** Full-width route context ribbon followed by a `1440px` max-width 12-column grid (`gap-6`, `px-4 sm:px-6 py-5`). The left 8 columns hold the 3D WebGL stage (`440px` mobile / `500px` desktop height) with its 4-column physical telemetry strip underneath and a 2-column Incoterms + Cold-Chain reference row (`md:grid-cols-2`). The right 4 columns hold the 2-column equipment selector grid and the cargo manifest stepper list.
- **Spacing Rhythm & Breakpoints:** Built on a 4px base unit (`4px`, `6px`, `8px`, `12px`, `16px`, `24px`) with panel sections padded at `16px` (`p-4`) and dense telemetry cells at `12px–14px`. Responsive shifts occur at `640px` (`sm`), `768px` (`md`), and `1024px` (`lg`).

## Elevation & Depth

Pos Nusantara relies primarily on **flat 1px drafting hairlines** (`#dcd5c7`, `#ebe6da`) and subtle tonal fills (`#f8f6f1` → `#faf9f6` → `#ffffff`) rather than heavy drop shadows. Elevated shadows are tinted with Archipelago Indigo (`rgba(24, 49, 83, ...)`) and reserved strictly for overlays floating over the map canvas, popovers, or the 3D studio frame.

**Shadow Vocabulary:**
- **Grounded Studio Frame** (`0 8px 24px rgba(24, 49, 83, 0.08)`): Soft lift separating the main 3D Cargo Visualizer stage card from the sea-salt page ground.
- **Map Control Lift** (`0 4px 16px rgba(24, 49, 83, 0.12)`): Leaflet bottom-right zoom stack floating over map tiles.
- **Floating Panel & Listbox** (`0 12px 32px rgba(24, 49, 83, 0.16)` / `0 10px 28px rgba(24, 49, 83, 0.16)`): Left floating Route Planner card and open destination autocomplete listbox over the live map.
- **Drawer, Popover & Map Stamp** (`0 14px 36px rgba(24, 49, 83, 0.18)` / `0 14px 34px` / `0 6px 18px`): Right 21-table infrastructure drawer, Navbar Admin readiness popover, and midpoint corridor stamp over the route arc.
- **Map Tooltip** (`0 8px 20px rgba(24, 49, 83, 0.25)`): High-contrast dark indigo Leaflet tooltip (`nc-map-tooltip`) and 3D hovered cargo unit tooltip.

### Named Rules
**The Centre-Rail Hairline Rule.** Inside floating panels and workspace cards, separate progressive sections with `1px` warm dividers (`#ebe6da` / `divide-y`) instead of nesting bordered cards inside bordered cards. Only the corridor KPI summary box and carrier comparison table frame receive an inner `1px` border.

## Shapes

Corners follow a restrained mechanical hierarchy tuned for dense instruments:
- **Outer Containers (`12px` radius):** Floating route panel, 21-table slide-over drawer, Admin popover, 3D stage frame, and visualizer sidebar cards.
- **Controls & Inputs (`8px` radius):** Primary and secondary buttons, selects, combobox inputs, segmented control trays, equipment tiles, status badges, and map tooltips (`10px` on the Leaflet zoom control stack).
- **Chips & Steppers (`6px` radius):** Quick origin hub buttons, weight preset chips, preset manifest pills, cargo quantity steppers, navbar badges, and map city endpoint tags.
- **Inline Stamps & Badges (`4px` radius):** UN/LOCODE corridor stamps, semantic mode pills, route count indicators, and compatibility badges (`2px` on cargo type color swatches).
- **Indicators (`9999px` full pill):** Hub map pins, progress bar tracks/fills, center-of-gravity slider marker, and 6px custom scrollbars.

Borders are universally crisp `1px` solid hairlines (`#dcd5c7` outer, `#ebe6da` inner), stepping up to `1.5px` solid `#183153` on the map midpoint corridor stamp and `2px` solid `#c44d29` (`outline-offset: 2px`) on `:focus-visible` keyboard focus rings.

## Components

### Top Navigation Bar (`navbar`)
A taut 56px Archipelago Indigo (`#183153`) beam with a `1px` Deep Hull Indigo (`#10233c`) bottom border uniting both workspaces.
- **Structure:** Left terracotta brand emblem (`32×32px`, `6px` radius) with stacked layered-cargo inline SVG + `Nusantara Cargo` wordmark; center full-height workspace tabs (`Peta Rute`, `3D Cargo Visualizer`) with a `3px` rounded-top terracotta (`#c44d29`) bottom indicator on the active route; right `21 Tabel 3NF` mono badge (`bg-white/8 border-white/15`) and `Admin` readiness popover button (`bg-white/10 border-white/20`).
- **States:** Inactive links use Indigo Mist (`#b7c7d9`) transitioning to `#ffffff` on hover; `Admin` popover dismisses on button toggle or `Escape`.

### Primary CTA Button (`button-primary`)
The single warm terracotta action propelling the user from route evaluation into 3D load simulation.
- **Anatomy:** Full-width or inline `8px` radius, `10px 16px` padding, Pos Terracotta (`#c44d29`) fill, Manifest White (`#ffffff`) 14px medium/semibold text, leading icon and trailing arrow.
- **States:** Hover deepens to Kiln Terracotta (`#a93f1f`); keyboard focus shows `2px solid #c44d29` outline offset `2px`.

### Secondary Framed Button (`button-secondary`)
Calm parchment controls for opening the 21-table infrastructure drawer or returning from `/cargo-visualizer` to the map.
- **Anatomy:** `8px` radius, `8px 12px` padding, Sea-Salt Ground (`#f8f6f1`) fill, `1px` warm border (`#d6cfc2` / `#dcd5c7`), Archipelago Indigo (`#183153`) 12px semibold text.
- **States:** Hover shifts fill to `#ffffff` and border to `#183153`.

### Origin Select & Destination Combobox (`input-field`)
Anchored drafting inputs with leading Lucide icons (`16px`) and full keyboard accessibility.
- **Anatomy:** `8px` radius, `8px 32px 8px 36px` padding, Card Trough (`#faf9f6`) background, `1px` warm border, 14px medium Harbor Slate (`#182534`) text. Destination combobox implements `role="combobox"` + `role="listbox"` with `ArrowDown`, `ArrowUp`, `Enter`, and `Escape` handling.
- **States:** Focus switches fill to `#ffffff` and border to `#183153` (origin) or `#c44d29` (destination); active listbox option highlights with Kraft Sand (`#f1ede4`).

### Quick Origin Hub & Weight Preset Chips (`chip-origin`)
Compact single-tap selectors for the 4 dataset origin hubs (`Jakarta`, `Bandung`, `Surabaya`, `Malang`) and cargo weight presets (`50 kg`–`1 ton`).
- **Anatomy:** `6px` radius, `4px 8px` padding, `11px` semibold text (`Golos Text` for hubs, `JetBrains Mono tabular-nums` for weights), resting Sea-Salt Ground (`#f8f6f1`) with `1px` hairline border.
- **States:** Hover borders accent to `#c44d29` (hubs) or `#183153` (weights); active state inverts to solid Archipelago Indigo (`#183153`) with `#ffffff` text.

### Semantic Transport Mode Badges (`badge-mode-*`)
Color-coded inline pills communicating freight mode at a glance inside carrier rows and visualizer headers.
- **Anatomy:** `4px` radius, `2px 6px` padding, `10px–11px` semibold label. Uses paired WCAG AA tint and ink tokens: Sea (`#ecf7fa` / `#0e7490`), Land (`#edf8f2` / `#1f7a4c`), Air (`#fdf6e7` / `#925c08`), Multimodal (`#f5f0fd` / `#6d28d9`).

### Corridor Stamp (`corridor-stamp`) — Signature Component
Pos Nusantara's postal-dispatch emblem pairing origin UN/LOCODE with destination hub code both in the route summary panel and floating over the active map arc.
- **Anatomy:** Panel variant uses `4px` radius, `2px 8px` padding, `1px solid #183153`, `#f8f6f1` fill, `JetBrains Mono` 12px bold with `#c44d29` origin code and `#183153` arrow/destination. Map midpoint variant uses `8px` radius, `5px 10px` padding, `1.5px solid #183153`, `#ffffff` fill, `11px` bold mono, plus a `1px` vertical `#dcd5c7` divider before the mode-colored distance readout.

### Fixed-Column Carrier Comparison Table (`carrier-row`) — Signature Component
A split-flap inspired 4-column schedule (`grid-template-columns: minmax(0, 1.25fr) 76px 68px 94px`) eliminating horizontal card clutter while keeping Rupiah totals vertically scannable.
- **Anatomy:** Outer `8px` radius frame (`1px solid #dcd5c7`) on `#ffffff`, topped by a `#f8f6f1` header strip (`10px` bold uppercase `CARRIER / MODA / HARI / TOTAL`) and rows separated by `1px solid #ebe6da` dividers with `10px 12px` padding.
- **States:** Hover washes row with `#f8f6f1`; active selection applies Terracotta Wash (`#fef6f3`) with an inset `1px` Pos Terracotta ring (`inset 0 0 0 1px #c44d29`).

### Segmented Control (`segmented-control`)
Inline mechanical switchers for carrier sorting (`Termurah` / `Tercepat`), 3D camera angles (`Isometrik`, `Samping`, `Atas`, `Pintu`), and container shell view (`Cutaway`, `X-Ray`, `Tertutup`).
- **Anatomy:** `8px` radius white tray (`1px solid #dcd5c7`, `2px` inner padding) holding `6px` radius buttons (`11px–12px` medium/semibold).
- **States:** Active pill fills with `#183153` (sort/camera) or `#c44d29` (shell mode) and `#ffffff` text.

## Do's and Don'ts

### Do:
- **Do** keep the MapLibre GL JS Pos Nusantara daylight vector canvas full-bleed on `/` (with bundled offline-safe Indonesia GeoJSON coastlines) and reveal route telemetry, weight controls, and carrier options progressively only after origin and destination are filled.
- **Do** format every Rupiah amount, per-kg tariff, distance (`km`), weight (`kg`), lead time, and container dimension in `JetBrains Mono` with `tabular-nums` so numbers never jitter during live slider or stepper interaction.
- **Do** use the exact WCAG AA semantic mode pairs (`#0e7490` on `#ecf7fa`, `#1f7a4c` on `#edf8f2`, `#925c08` on `#fdf6e7`, `#6d28d9` on `#f5f0fd`) across badges, route polylines, and context ribbons.
- **Do** separate sibling sections inside floating panels with `1px` Warm Dividers (`#ebe6da`) and reserve indigo-tinted shadows (`rgba(24, 49, 83, 0.08–0.25)`) strictly for floating overlays and the 3D stage frame.
- **Do** honor `prefers-reduced-motion: reduce` by disabling the animated dashed route flow (`nc-animated-route`).

### Don't:
- **Don't** replace the main 2D interactive Indonesia map with a decorative 3D globe or dark-mode cyber-command canvas; reserve 3D WebGL strictly for accurate physical cargo simulation on `/cargo-visualizer`.
- **Don't** stack multiple solid Pos Terracotta (`#c44d29`) buttons in the same view or use terracotta for inactive/neutral controls; keep structural controls in Archipelago Indigo (`#183153`) and Sea-Salt Ground (`#f8f6f1`).
- **Don't** use Runway Gold (`#c88a1b`) for small badge text on light backgrounds; use Amber Ochre (`#925c08`) for text/badges and reserve `#c88a1b` strictly for airport map pin markers.
- **Don't** nest bordered cards inside the floating route panel or add decorative uppercase eyebrows/kickers above panel headings.
- **Don't** fabricate real-time traffic, per-km road tolls, or non-dataset SLA claims in UI labels; always show the transparent `tarif/kg × max(berat, min_weight)` formula and nearest origin hub mapping.
