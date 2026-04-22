# Periapsis Design System

**Periapsis** is an AI-powered Flight Operations Management Software Platform. The product is a real-time, mission-critical command surface for airline and fleet operators — enabling them to manage, visualize, and optimize aircraft schedules, maintenance windows, delays, and disruptions through a high-performance operational timeline interface.

---

## Product Context

**Primary product:** Flight Operations Platform — a data-dense desktop web application used by dispatch, operations control, and fleet management teams.

**Core surface:** The Gantt-style Flight Operations Timeline — a swimlane-per-aircraft view spanning hourly to multi-day time horizons, with AI-generated conflict detection, delay predictions, and optimization suggestions overlaid on live operational data.

**Persona:** Operations controllers, airline dispatchers, fleet managers. Expert users who need precision, speed, and situational awareness at a glance. No hand-holding; every pixel earns its place.

**Sources used:** Design brief + brand font files (`fonts/Roboto-VariableFont_wdth_wght.ttf`, `fonts/Roboto-Italic-VariableFont_wdth_wght.ttf`).

---

## CONTENT FUNDAMENTALS

**Tone:** Precise, analytical, controlled. Never casual. No fluff or filler.

**Voice:** Third-person operational ("Aircraft out of position", "Ground stop probability 68%"). Active voice. Terse. Data before prose.

**Casing conventions:**
- UI labels, status badges, category headers → ALL CAPS with wide letter-spacing (e.g. `FLIGHT OPS`, `LIVE`, `AI LAYER`)
- Tail numbers, callsigns, airport codes → ALL CAPS monospace (e.g. `N412UA`, `UAL233`, `ORD→LAX`)
- Time values → 24h `HH:MM` with `Z` suffix (UTC) e.g. `14:23Z`
- Duration → `2h 35m` format
- Body copy in detail panels → sentence case, factual

**Emoji:** Not used. Ever. System iconography only (unicode symbols used sparingly: `◈`, `◷`, `⚡`, `▲`).

**Numbers:** Tabular/monospaced. Always precise. Delay shown as `+45 min`, not "about 45 minutes."

**AI messaging:** Concise, actionable, no hedging. e.g. "Predicted +45 min delay due to ATC flow at DEN ARTCC." Not "There might be a possible delay."

---

## VISUAL FOUNDATIONS

### Color Philosophy
Dark mode is the primary, canonical mode. The palette is derived from deep space / orbital mechanics — near-black backgrounds with electric cyan as the primary accent, echoing radar displays and avionics systems. Light mode is a clean operational variant (not an afterthought).

**Dark mode palette:**
- Background: `#060810` — near-black with a cool blue undertone
- Surface: `#0b0e16` — primary panels/cards
- Elevated surface: `#0f1420`, `#141a28`
- Primary accent: `#00ccf5` — electric cyan (active states, NOW indicator, AI layer, interactive elements)
- Secondary accent: `#7c6ef5` — violet (maintenance, secondary AI states)
- Warning/delay: `#e8920a` — amber (delays, tight turnarounds)
- Critical/AOG: `#d44444` — red (unscheduled maintenance, conflicts)
- Success/optimize: `#50d090` — green (AI optimization suggestions)

**Light mode palette:**
- Background: `#edf1f7`, Surface: `#ffffff`
- Accent: `#0070cc` (deep blue — same semantic role as cyan in dark)
- All status colors shift to higher-contrast, lower-saturation equivalents

### Typography
- **Display/UI:** Roboto (variable font — `Roboto-VariableFont_wdth_wght.ttf` + italic variant) — brand typeface. Clean, legible, neutral authority. Used for all prose, labels, headers, buttons.
- **Data/Numerics:** JetBrains Mono — tabular figures, tail numbers, times, callsigns, gate numbers. Ensures perfect column alignment in dense data views.
- Minimum legible size: 9px labels (uppercase, tracked); body copy never below 11px.
- Font files live in `fonts/` — always load via `@font-face` with local TTF paths; never substitute with Google Fonts for Roboto.

### Spacing & Layout
- Base unit: 4px grid
- Lane height: 64px (Gantt rows)
- Panel widths: 196px (left column), 290px (detail panel)
- Padding rhythm: 4, 8, 12, 14, 16, 20, 24px

### Backgrounds
- No gradients in the UI (gradients = decoration, not allowed)
- No background images or textures on operational surfaces
- Subtle alternating row tints for scan-ability (barely perceptible: `rgba(255,255,255,0.013)`)
- AI layer uses a very faint tinted band with dashed border — visible but not dominant

### Animation
- Minimal and purposeful only
- Active status dots: `pulseGlow` keyframe (opacity 1→0.5→1, 2.2s ease-in-out) — signals live data
- Detail panel: `fadeIn` slide-in from right (0.18s ease) — confirms selection
- No page transitions, no bounces, no spring physics
- Hover states: instant background fill (`transition: 0.1–0.15s ease`), no movement

### Hover & Interaction States
- Row hover: `rgba(255,255,255,0.022)` fill — barely visible tint
- Button hover: border color brightens to accent; background gets accent tint
- Flight block click: 2px solid ring in block's status color + glow shadow
- No scale transforms on hover/press (precision tools don't "bounce")

### Borders & Cards
- All borders: `rgba()` semi-transparent — never solid opaque lines
- Radius: `3px` for blocks/chips, `5px` for panels/tooltips, `8px` for modals
- Cards (detail panel): `border-left: 1px solid borderMid` — flat, no drop shadow on the panel itself
- Tooltips: `box-shadow: 0 12px 40px rgba(0,0,0,0.45)` — elevated, floated feel

### Shadows
- Dark mode: deep, diffuse shadows (`0 12px 40px rgba(0,0,0,0.6)`)
- Glows used only for live/active state (cyan glow on active flight blocks, NOW indicator)
- No inner shadows

### Grid & Data Visualization
- Major gridlines: `rgba(255,255,255,0.055)` at major time intervals
- Minor gridlines: `rgba(255,255,255,0.022)` at minor intervals
- NOW line: cyan with `box-shadow` glow, `NOW` label badge
- Flight blocks use a 2px left accent bar (status color) + background fill

### Iconography
See ICONOGRAPHY section below.

### Transparency & Blur
- No backdrop blur (performance-sensitive operational UI)
- Transparency used for status fills (always `color + opacity hex suffix` or `rgba`)
- AI bands: semi-transparent fill with dashed border — distinct from solid operational data

### Corner Radii
- Blocks, chips, badges: `3px`
- Panels, tooltips, dialogs: `5px`
- Logo orbital: fluid (SVG ellipse)

### Color Vibe of Imagery
- Not applicable to operational UI — no photography used
- Any future marketing imagery should be: cool-toned, high contrast, aerospace/space aesthetic

---

## ICONOGRAPHY

**Approach:** Unicode symbols only — no icon library, no SVG icon files, no emoji.

Used symbols:
- `◈` — AI / optimization (diamond with dot — precision, targeting)
- `◷` — Delay / time risk (clock symbol)
- `⚡` — AOG / unscheduled maintenance (disruption)
- `▲` — Warning / delay flag on flight blocks
- `⚙` — Scheduled maintenance
- `✕` — Close/dismiss
- `✈` — Aircraft (used sparingly in detail panels only)

**Logo:** Custom SVG orbital mark — an ellipse (orbital arc, dashed) around a planet (circle) with a periapsis point (small filled circle at closest orbital approach). The periapsis point glows in the accent color. Drawn inline as SVG, no raster file.

**No CDN icon fonts.** No Heroicons, Lucide, Font Awesome, etc. The operational UI uses only the symbols listed above.

---

## FILES

| Path | Description |
|------|-------------|
| `README.md` | This file — system overview and design foundations |
| `colors_and_type.css` | CSS custom properties for all colors, typography, spacing, radii |
| `SKILL.md` | Agent skill descriptor for Claude Code compatibility |
| `ui_kits/flight_ops/FlightOpsGantt.html` | Primary UI kit — full interactive Flight Ops Gantt chart |
| `preview/` | Design system preview cards (colors, type, components) |

---

## UI KITS

### `ui_kits/flight_ops/`
Full-fidelity interactive Gantt chart timeline for the Flight Operations platform.

**Features:**
- 10 aircraft swim lanes with realistic flight data
- Flight blocks: active, scheduled, delayed, completed states
- Maintenance windows: scheduled (line/A/C-check) and unscheduled (AOG)
- Turnaround connectors showing ground time between flights
- AI insight layer: conflict detection, delay prediction, optimization suggestions
- NOW indicator (live vertical time marker)
- Detail panel on flight click (route viz, status, AI insight)
- AI insights sidebar (5 alerts with type/tail/message)
- Zoom levels: 6H / 12H / 24H / 3D
- Status filter bar (All / Active / Delayed / Scheduled / Completed)
- Full dark ↔ light mode toggle
- Scroll position persistence via localStorage
- Legend bar with operation count
