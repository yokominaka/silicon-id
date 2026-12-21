# GPU Manufacturer Classifier — PSX × Neo-Swiss Revamp Roadmap

A complete UI/UX and interaction revamp merging **mid-to-late 1990s PlayStation 1 (PSX) hardware aesthetics** (crisp pixel textures, subtle vertex/geometry jitter, Bayer dithering, moody compressed lighting, Resident Evil 1 telemetry) with **Neo-Swiss grid discipline** (strict hairlines, `0px` radius, zero pills, zero top-bar clutter) and **Postel's Law** input resilience.

---

## 1. Visual Identity & Design Tokens

### Color System (Moody Compressed PSX Lighting)
| Token | Hex | Role |
| :--- | :---: | :--- |
| **Forest Green (Canvas)** | `#04321E` | Primary background surface & moody compressed shadow base |
| **Deep Recessed Shadow** | `#021B10` | Recessed input bays, RE1 loading chamber, 3D viewport well *(darkened step of `#04321E`)* |
| **Grid Hairline Green** | `#0B5233` | Crisp `1px` Neo-Swiss structural gridlines & dividers |
| **Acid Lime (Primary Ink)** | `#CFF367` | Primary typography, active borders, odometer numerals, pixel cursors |
| **Electric Fuchsia (Signal)** | `#D72F92` | Primary execute CTA, active reticle/selection accents, RE1 hazard/loader bar, close-call alerts |

- **Strict Anti-Clutter Rules:**
  - **Zero pills (`border-radius: 0px` globally).** Every container, button, bar, and input uses razor-sharp 90° Swiss corners or pixel-stepped chamfers.
  - **Zero useless top-bar analytics.** Remove decorative status pills/KPI banners; the header holds only the crisp Swiss title block and essential mode controls.
  - **PSX Surface Treatments:** Subtle 4×4 Bayer dithering SVG/CSS pattern overlays (`15-bit RGB555` banding feel) instead of smooth modern SaaS gradients.

### Typography Stack & Slashed Zeros
1. **Display / Main Headlines — `LoRes 21 OT` (Adobe Fonts / Typekit):**
   - Loaded via Adobe Fonts kit (`VITE_ADOBE_KIT_ID`) with crisp pixel rendering (`font-smooth: never; -webkit-font-smoothing: none`), paired with an automatic pixel-bitmap fallback (`Silkscreen` / `VT323`) if offline or before Kit ID injection.
2. **Neo-Swiss UI & Structural Copy — `Alte Haas Grotesk`:**
   - Self-hosted `@font-face` (`Regular` & `Bold`) for field labels, Swiss index markers (`01 // INPUT`, `02 // TELEMETRY`), vendor rows, and body hierarchy.
3. **Code, Specs, Inputs & Odometers — Monospace with Mandatory Slashed Zeros (`0̸`):**
   - **`JetBrains Mono`** / **`IBM Plex Mono`** with strict CSS enforcement across all numeric inputs, MHz/GB readouts, chip IDs (`AD102`, `GA100`), probabilities, and code blocks:
     `font-variant-numeric: tabular-nums slashed-zero; font-feature-settings: "zero" 1, "tnum" 1;`

---

## 2. Recommended Library Stack (Task-Specific)

| Task | Library / Tool | Why It Fits |
| :--- | :--- | :--- |
| **Animations, Tilt, Hop, Scramble** | `gsap` + `@gsap/react` *(+ GSAP `ScrambleTextPlugin` & `Flip`, free in GSAP 3.13+)* | Frame-accurate `quickTo` 3D button tilt, quantized `steps()` PSX eases, `Flip` layout shifts, and deterministic retro glyph scrambles |
| **Fuzzy Search** | `fuse.js` | Lightweight weighted multi-key fuzzy matching (`productName`, `gpuChip`, `manufacturer`, `releaseYear`, `memType`) with typo tolerance and match-index highlighting |
| **Optional Low-Poly PSX 3D Die** | `three` + `@react-three/fiber` *(optional)* | Renders a `320×240` pixelated low-poly 3D GPU card/die with authentic PS1 integer vertex-snapping ("geometry jitter") and affine texture feel |
| **Schema & Postel Normalization** | `zod` *(frontend)* + `pydantic` v2 *(FastAPI)* | Forgiving unit/alias coercion on input (`"512 MB"` → `0.512`, `"2.4 GHz"` → `2400`, `"pcie5"` → `"PCIe 5.0 x16"`) paired with strict canonical output |
| **Retro UI Micro-Audio** *(optional)* | Native `Web Audio API` | Zero-asset synthesized PS1 menu hop/confirm chirps with an explicit `[SFX: OFF/ON]` toggle |
| **QA & Performance Verification** | **`chrome-devtools-mcp`** | Live DOM/CSS inspection, console & network verification, `slashed-zero` computed-style checks, and 60fps animation trace |

---

## 3. Core Engineering & Interaction Pillars

### A. Strict Adherence to Postel's Law
> *"Be conservative in what you send, be liberal in what you accept."*

- **Liberal Input Acceptance (Frontend Parser + FastAPI `@field_validator(mode="before")`):**
  - Replace rigid browser `<input type="number">` roadblocks with forgiving text inputs (`inputMode="decimal"`) that accept real-world copy-pasted spec strings without error walls:
    - **VRAM Size:** Accepts `"16"`, `"16 GB"`, `"16gb"`, **`"512 MB"` (auto-converts MB → `0.512` GB)**, `"shared"`, `""`.
    - **Clocks:** Accepts `"2017"`, `"2,017 MHz"`, **`"2.4 GHz"` (auto-converts GHz → `2400` MHz)**.
    - **Counts & Widths:** Accepts commas and suffixes (`"21,760 shaders"`, `"512-bit"`, `"160 TMUs"`).
    - **Bus & Memory Aliases:** Normalizes `"pcie5"`, `"gen4 x8"`, `"agp8x"`, `"gddr 6x"`, `"gddr7"`, `"shared"` into canonical pipeline strings (`"PCIe 5.0 x16"`, `"PCIe 4.0 x8"`, `"AGP 8x"`, `"GDDR6X"`, `"GDDR7"`, `"System Shared"`), showing a subtle live normalized preview (`→ 0.512 GB`) beneath the field.
- **Conservative Output Emission:**
  - Frontend always sends a strictly typed, canonical 13-feature JSON payload to `/api/predict`, and FastAPI emits strictly validated, `NaN`-free JSON responses.

### B. GSAP Choreography, Retro Reactivity & Micro-Interactions
1. **Lift & 3D Perspective Tilt Submit Button (`EXECUTE // PREDICT`):**
   - `gsap.quickTo` tracks cursor position over the button for smooth 3D perspective tilt (`rotateX`, `rotateY`, `y: -4px`) while a hard-edged **Fuchsia pixel block shadow (`5px 5px 0 #D72F92`)** counter-shifts underneath.
   - **Retro Reactive Press:** `mousedown` / `Enter` snaps the button flush into its shadow (`0ms–40ms` mechanical detent) before firing inference.
2. **Selection Hop Animation:**
   - Snappy quantized hop (`y: -4 -> 0` / `x: +4 -> 0`) paired with a gliding pixel triangle cursor (`▶`) whenever selecting:
     - Any GPU preset row (click or `ArrowUp`/`ArrowDown` in fuzzy search).
     - Architecture toggles (`UNIFIED` ↔ `LEGACY`) and `DISCRETE` ↔ `IGP` switches.
     - **Pixel Corner Focus Brackets (`[ ]`)** that hop onto whichever input field currently holds focus.
     - Top-1 winning manufacturer row locking into place after inference.
3. **PSX Rolling Number Odometers:**
   - Vertical `0–9` digit drums (`tabular-nums slashed-zero`) where every digit place rolls independently into position (`power3.out` / ratcheted feel) for Confidence %, Margin %, Entropy %, all 8 Vendor Probability readouts, and loaded preset spec counters.
4. **Restrained Retro Letter Scrambles:**
   - Deterministic hex/BIOS glyph scramble (`~350ms`) used **strictly** on the primary **Predicted Manufacturer Verdict** reveal and major mode header switches—never on body copy, labels, or search results.
5. **Resident Evil 1 (PSX 1996) Loading Sequence:**
   - While analytics compute (paced to a crisp `~650ms` retro hardware read cycle so it never flashes jarringly), the results bay displays an authentic **RE1 status/telemetry loader**: recessed `#021B10` chamber, quantized block/ECG scanline bar filling from Fuchsia (`#D72F92`) to Acid Lime (`#CFF367`), and stepped diagnostic status text (`READING DIE REGISTERS...` → `LOCKING VENDOR SIGNATURE...`).
6. **PSX Custom Mouse Cursor:**
   - Crisp `image-rendering: pixelated` custom SVG/PNG cursor: angled low-poly Acid Lime pointer (`#CFF367` with `#04321E` pixel border) for default navigation, switching to a Fuchsia (`#D72F92`) PSX targeting reticle on interactive controls.

---

## 4. Phased Implementation Milestones

### Milestone R1 — Design System, Fonts, Cursors & Neo-Swiss Shell
- Configure color tokens (`#04321E`, `#CFF367`, `#D72F92`), Bayer dither CSS utilities, `0px` radius rules, PSX pixel cursors, `LoRes 21 OT` + `Alte Haas Grotesk` + `JetBrains Mono` (`slashed-zero`), and strip out all pills and top-bar clutter.

### Milestone R2 — Postel's Law Input Normalizer (Frontend + FastAPI) & `Fuse.js` Search
- Upgrade FastAPI Pydantic validators and build the frontend Postel parser (`MB→GB`, `GHz→MHz`, commas, bus/memory shorthand, graceful blanks) with live canonical echo hints.
- Replace plain substring filtering in `PresetPicker` with **`Fuse.js`** weighted fuzzy search + keyboard arrow navigation + match highlighting.

### Milestone R3 — GSAP Primitives: RE1 Loader, Rolling Odometers, Scramble, Hop & Button Tilt
- Build reusable `<PSXOdometer />`, `<ScrambleLabel />`, `<RE1LoadingBar />`, `<TiltSubmitButton />`, and selection-hop / focus-bracket hooks using `gsap` and `@gsap/react`.
- *(Optional)* Add the `320×240` PSX vertex-jittered low-poly 3D GPU card viewport and toggleable WebAudio UI synth.

### Milestone R4 — Neo-Swiss Workspace Assembly & Analytics Polish
- Assemble the full asymmetric Swiss grid layout combining Preset/Fuzzy Browser, Postel Specs Builder, and Results Telemetry (Verdict + Margin/Runner-Up + 8-Vendor Stepped Bar & Odometer Matrix + Pipeline Notes).

### Milestone R5 — Chrome DevTools MCP Audit & End-to-End Verification
- Launch FastAPI & Vite servers and verify live via **`chrome-devtools-mcp`**:
  - Zero console errors and clean `/api/predict` network payloads (including messy Postel inputs like `"512mb"`, `"2.4ghz"`, `"pcie5"`).
  - Computed CSS audit confirming `LoRes 21 OT` / `Alte Haas Grotesk` / `slashed-zero` (`font-variant-numeric`), custom PSX cursor URLs, and `0px` border radii.
  - Visual screenshots across desktop & mobile viewports and animation smoothness check.
