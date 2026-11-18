# Skuulabs Sims — Learning & Progress Log

Tracking daily progress, architecture decisions, and learning milestones for the Skuulabs Simulations platform.

---

## Day 01 — Fri, Nov 06, 2026
**Focus:** Project Inception & Requirements Specification

- [x] Defined Project ID conventions and high-level architecture overview.
- [x] Established technical specifications and core constraints (lightweight, zero-dependency, bilingual EN/FR, mobile-friendly).
- [x] Outlined platform goals: interactive educational STEM simulations running smoothly across desktop and mobile devices.

---

## Day 02 — Sat, Nov 07, 2026
**Focus:** Simulation Specs & Core Package Architecture

- [x] Refined and polished overall project specification.
- [x] Drafted detailed specification for the first simulation: **Density & Buoyancy**.
- [x] Set up modular project directory structure (`packages/`, `Learning&Progress/`).
- [x] Built the design token system (`packages/tokens/tokens.js`):
  - Standardized apparatus palette (glass, liquids, solids, shadows).
  - Defined interface styles (surfaces, typography, accents, focus rings).
  - Specified motion timings for UI interactions.
- [x] Implemented the reusable simulation shell (`packages/shell/`):
  - `shell.html`: Accessible app shell layout with responsive two-column grid.
  - `shell.css`: Adaptive styling (desktop panel + stage, mobile touch layout with `100dvh`).
  - `shell.js`: Runtime lifecycle manager, dynamic language switcher (EN/FR), canvas DPI-aware auto-resizing, and controls binding.

---

## Day 03 — Sun, Nov 08, 2026
**Focus:** HTML5 Canvas Exploration & Graphics Prototyping

- [x] Hands-on experimentation with HTML5 Canvas 2D context (`Learning&Progress/html_canvas.html`):
  - **Drawing Primitives:** Lines, rectangles, custom polygons, rounded rectangles (`roundRect`), and arc/circle geometry.
  - **Styles & Gradients:** Color fills, strokes, multi-stop linear gradients, and drop shadow effects (`shadowColor`, `shadowBlur`, `shadowOffset`).
  - **Typography & Font Rendering:** Canvas text rendering with custom web fonts (*Saira*, *IBM Plex Sans*), alignment, and baselines.
  - **Transformations:** Matrix translations (`ctx.translate`) and rotations (`ctx.rotate`).
  - **Image Rendering:** Asynchronous SVG/image loading and rendering (`ctx.drawImage`).
  - **Display Optimization:** Investigated `window.devicePixelRatio` scaling to eliminate canvas blurriness on high-DPI (Retina) screens.

---

## Day 04 — Mon, Nov 09, 2026
**Focus:** DPR Concepts, Build Pipeline & Density Placeholder

- [x] Explored Device Pixel Ratio (DPR) mechanics, canvas transformations, and `setTransform`.
- [x] Created `build.js`, along with `sim.config.js` and `sim.js` for the Density simulation placeholder.
- [x] Built and verified a simple placeholder shell for the Density experiment.

---

## Day 05 — Tue, Nov 10, 2026
**Focus:** Lab Components, Showcase Tool & Build Pipeline

- [x] Started the shared `packages/lab-components/` library with the Graduated Cylinder (`graduated-cylinder.js`).
- [x] Implemented two-pass glass rendering, cavity clipping, and responsive volume-to-Y mapping.
- [x] Built the `packages/showcase/` package to preview tokens and live apparatus components across different shapes.
- [x] Updated `build.js` to support the component library and added the `--showcase` build command.
- [x] Tuned glass and water apparatus tokens in `tokens.js`.
- [x] Added landscape layout support for short/wide screens in `shell.css`.

---

## Day 06 — Wed, Nov 11, 2026
**Focus:** Liquid Materials, Scale Graduation & Optical Depth

- [x] Created shared liquid material component `packages/lab-components/materials/water.js`:
  - Implemented container-agnostic `fill()` with clipping, vertical gradient, and surface line.
- [x] Completed measurement scale (Stage 4) on `graduated-cylinder.js`:
  - Added major/mid/minor ticks, dynamic collision-aware number spacing, and `cm³` unit display.
- [x] Implemented optical depth and realistic lighting (Stage 5):
  - Soft base contact shadow using performance-friendly radial gradient (avoids heavy `shadowBlur`).
  - Interior vertical glass highlight reflection strip with rounded ends and fading gradient.
  - Integrated water rendering inside the cylinder cavity between the back and front glass passes.
- [x] Added `shadowFade` and `glassHighlightFade` tokens in `tokens.js` for clean alpha gradient stops.
- [x] Expanded showcase with `Large` specimen format and 250 cm³ cylinder specimen.

---

## Day 07 — Thu, Nov 12, 2026
**Focus:** Solid Materials, Shading Models & Submerged Object Rendering

- [x] Created `packages/lab-components/materials/solid-object.js`:
  - Built 3D block rendering with smooth directional face-to-side gradient shading (`sideFrom` to `sideTo`).
  - Added soft top-surface highlight glow using an elliptical radial gradient.
  - Defined materials registry (Aluminium, Iron, Copper, Glass, Custom) with bilingual labels and densities.
- [x] Added material color tokens to `tokens.js` for Aluminium, Iron, Copper, and Glass (face and side pairs).
- [x] Extended `water.js` to support configurable `alpha` and optional `surfaceLine`.
- [x] Completed Stage 6 on `graduated-cylinder.js` for submerged object rendering:
  - Calculated proportional `objectBox` standing on cylinder floor matched to water displacement rise.
  - Implemented semi-transparent underwater tint over submerged portions while keeping above-water portions clear.
  - Added showcase specimens for various materials and partially/fully submerged states.

---

## Day 08 — Fri, Nov 13, 2026
**Focus:** Core Shape Helpers, Digital Mass Balance & Monospace Typography

- [x] Created `packages/lab-components/core/shapes.js` with shared `roundedRect` and `softShadow` drawing helpers.
- [x] Updated `build.js` to automatically prepend all core helper scripts before simulation components.
- [x] Refactored `graduated-cylinder.js` and `solid-object.js` to use shared core shapes instead of duplicate logic.
- [x] Built the digital Mass Balance component (`packages/lab-components/measurement/mass-balance.js`):
  - Designed on a 100×80 relative grid with proportional scaling and pan landing coordinates.
  - Added digital LCD readout with auto-shrinking monospace typography and overflow protection.
  - Supported rendering solid objects on the pan via `solidObject.draw`.
- [x] Added balance color tokens (`balanceBody`, `balancePan`, `balanceScreen`, `balanceDigits`) and `fontMono` in `tokens.js`.

---

## Day 09 — Sun, Nov 15, 2026
**Focus:** Density Simulation Engine, Physics Model & Unit Test Suite

- [x] Built the Density physics calculation engine (`simulations/physics/density/model.js`):
  - Pure calculation functions for mass ($m = \rho \cdot V$), density ($\rho = m / V$), water displacement, and overflow detection.
  - Handled Custom material constraints enforcing density $\ge 1.1\text{ g/cm}^3$ so objects always sink.
  - Supports dual environments: CommonJS export for Node testing and `window.SKUU_MODEL` for browsers.
- [x] Created unit test suite (`tests/model.test.js`):
  - 17 automated tests covering physics formulas, boundaries, Custom mass limits, and layout integration across 100,000+ canvas geometries.
  - Fixed test runner mock environment so browser-based lab components load cleanly under Node.
- [x] Implemented the full interactive Density simulation (`simulations/physics/density/sim.js`):
  - Arranged complete scene: bench, mass balance, cylinder, and object transitions across positions (bench, balance, cylinder).
  - Wired interactive controls: material selector, volume slider, starting water level slider, and custom mass slider.
  - Added real-time calculation breakdown card ($m$, $V$, $\rho$) and bilingual localization (EN/FR).
- [x] Added control panel UI styles in `shell.css` and bench surface tokens in `tokens.js`.
- [x] Bundled and verified the self-contained standalone simulation in `dist/density.html`.

---

## Day 10 — Mon, Nov 16, 2026
**Focus:** Direct Canvas Manipulation, Pointer Drag-and-Drop & Interactive Drop Targets

- [x] Implemented direct canvas drag-and-drop interaction for the solid object (`simulations/physics/density/sim.js`):
  - Unified pointer events (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`) supporting mouse, touch, and stylus input.
  - Enabled pointer capture (`setPointerCapture`) and grab offset tracking (`dx`, `dy`) to prevent cursor snapping.
  - Added dynamic cursor feedback (`grab` on hover, `grabbing` on drag) with padded hit-detection for touch screens.
- [x] Created dynamic drop-zone targeting and visual landing indicators:
  - Divided stage into 3 spatial drop columns: Bench, Balance, and Graduated Cylinder.
  - Rendered real-time dashed drop-target outlines (`drawDropTarget`) highlighting valid landing destinations.
  - Integrated physics-safe drop validation: automatically cancels drop and displays overflow alert if cylinder capacity would be exceeded.
  - Added `Escape` key shortcut to cancel in-flight drags and return objects to their previous location.
- [x] Added bilingual instruction hint (`dragHint`) in the control panel and `.hint` styling in `shell.css`.
- [x] Exposed `_debug` telemetry hooks on `window.SKUU_SIM` for testing drag state and layout bounding rects.
- [x] Rebuilt and validated the complete interactive simulation bundle in `dist/density.html`.

---

## Day 11 — Wed, Nov 18, 2026 *(Today)*
**Focus:** Fluid Dynamics Animation, Sinking Physics & Cylinder Tube Constraints

- [x] Built realistic physics animation engine for object motion and fluid interaction (`simulations/physics/density/sim.js`):
  - Gravity ($G = 2600\text{ px/s}^2$) accelerating object in air, transitioning to viscous drag in liquid (terminal sink velocity $\approx 330\text{ px/s}$).
  - Coupled fluid displacement: liquid level dynamically rises in real-time as the object's submerged depth increases (`levelForBottom`).
  - Added surface water settling wave after impact and smooth gliding motions to the bench and balance.
- [x] Implemented physical tube constraints during direct drag:
  - Object snaps to cylinder centerline upon entering mouth and cannot pass through glass sidewalls while inside.
  - Allowed object to be lifted above the top canvas edge to clear the cylinder mouth.
- [x] Enhanced Graduated Cylinder component (`packages/lab-components/glassware/graduated-cylinder.js`):
  - Added `lift` property to position objects at arbitrary heights off the floor during animation.
  - Extended cavity clipping path upward so objects lowering into the cylinder mouth render continuously without clipping artifacts.
- [x] Supported `prefers-reduced-motion` accessibility checks to bypass animations when requested.
- [x] Rebuilt and validated the updated standalone simulation in `dist/density.html`.








