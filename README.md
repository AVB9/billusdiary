# Architecture Specification: Billu's Diary

## 1. System Overview
Billu's Diary is a Single Page Application (SPA) built on React and Vite. It utilizes a mobile-first, **Modular Dashboard Operating System** paradigm mimicking a native application. Instead of standard URL-based routing, it employs a persistent DOM Tab Engine combined with a highly encapsulated, state-driven Widget Engine to maintain maximum performance and layout stability.

---

## 2. Directory Structure & Path Resolution
The project utilizes Vite's `resolve.alias` configuration to enforce a strict import hierarchy, preventing relative path hell and enforcing domain boundaries.

```text
src/
├── components/      # Reusable, domain-agnostic UI elements
│   ├── layout/      # Global layout wrappers (BottomNav)
│   ├── modals/      # System-wide modal overlays and dialogs
│   └── ui/          # Atomic components (Buttons, GlassPanels, DevPanel)
├── services/        # External integrations (Firebase, IndexedDB)
├── tabs/            # Top-level route modules
│   ├── home/        # The Bento Grid dashboard (entry point)
│   ├── momentum/    # Habit/streak tracking logic
│   ├── planner/     # Scheduling and calendar logic
│   └── todo/        # Task management system
├── utils/           # Pure functional utilities (date parsing, sanitization)
└── widgets/         # Pluggable micro-apps for the Home grid (WidgetBase, OverlayBase)

```

---

## 3. Core Subsystems

### 3.1. Routing & Tab Engine (`App.jsx`)

The application bypasses traditional routing in favor of a **Persistent DOM Strategy**.

* **DOM Retention:** All tabs are rendered simultaneously within the DOM, but non-active tabs are hidden using `display: 'none'`. This prevents the unmounting/remounting of complex component trees (like the grid layout), ensuring instantaneous tab switching.
* **Scroll Memory Engine:** A `useRef` hook (`scrollPositions`) tracks the exact `window.scrollY` coordinate before a tab unmounts. Upon navigation return, a `useEffect` synchronously restores the scroll position (`window.scrollTo({ top, behavior: 'instant' })`).
* **Home Overrides:** The Home tab is explicitly forced to `[0, 0]` coordinates upon mounting to ensure animation cleanliness and predictable user experience.

### 3.2. Theming & Styling Strategy

The visual architecture is a hybrid system marrying Material-UI (MUI) structural components with a highly customized, **zero-neon** glassmorphism design system (`designsys.css`).

* **Single Source of Truth:** `designsys.css` acts as the master token registry. It defines spatial hardware awareness (e.g., `env(safe-area-inset-bottom)`), glassmorphism alpha channels, and shadows.
* **MUI Integration:** `main.jsx` utilizes MUI's `ThemeProvider` to overwrite internal logic. By injecting exact hex values directly into the MUI palette, standard MUI components inherit the custom design system perfectly, allowing native ripple effects, focus states, and contrast calculations to function inside the glass UI.
* **The "Lumber" Rule:** * Use `<GlassPanel>` (Custom Component) when you need a distinct visual container, card, or popup.
* Use `<Box>` (MUI) when you just need invisible "lumber" to push, pull, flex, or center items without adding visual weight. Avoid "Glassception" (nesting GlassPanels unnecessarily).



### 3.3. Bento Layout Engine (`HomeTab.jsx` & `Grid.jsx`)

The core dashboard is built upon `react-grid-layout`, heavily modified for responsive resizing and dynamic component injection.

* **Widget Registry:** Widgets are decoupled from the grid. `HomeTab.jsx` reads a layout configuration array from `localStorage`. It cross-references this with `WIDGET_DICTIONARY` to dynamically instantiate components based on type, `minW`, and optimal dimensions.
* **Responsive Width Synchronization:** `Grid.jsx` uses a `ResizeObserver` to monitor the container. To prevent infinite loops caused by scrollbar toggling, it utilizes a debouncing-style check (`currentWidthRef`) that ignores sub-pixel or minor (`<10px`) width shifts.

### 3.4. The Smart Focus Ring (`Grid.jsx`)

Standard CSS borders cannot accommodate complex custom resizing handles cleanly. The `SmartFocusRing` is a dedicated sub-component that calculates exact SVG paths dynamically.

* **Dynamic Geometry:** It utilizes a `ResizeObserver` to track the exact boundaries of the selected widget.
* **Path Calculation:** Using raw geometry, it plots an SVG path mapping the perimeter (`mainRingPath`) and mathematically subtracts the exact dimensions required for the bottom-right grab handle (`resizeHandlePath`), rendering a seamless focus state.

---

## 4. The Widget Architecture (The Sandbox)

Micro-apps (Widgets) run inside strict, mathematically locked constraints. Widgets have a `[3x2]` base span, yielding highly compressed physical content areas (e.g., `231x225px`).

### 4.1. `WidgetBase.jsx` (The Stage)

The universal wrapper for every micro-app.

* **The Frozen Header:** Implements a mathematically locked `28px` header to prevent layout bouncing when inner content changes.
* **TRS (Top Right Stuff):** A dedicated, flex-protected zone in the header for contextual actions, stats, or close buttons.
* **The Content Area:** A strictly defined `.widget-content-area` node where the micro-app renders.
* **The Overlay Layer:** Exposes an `overlays` prop to render modals at the root widget level (covering the header), rather than trapping them inside the content area.

### 4.2. `OverlayBase.jsx` (The Blueprint)

The standard for widget-level interruptions (settings, hints, inputs).

* Renders a `rgba(0,0,0,0.7)` backdrop confined strictly to the widget's outer borders.
* Uses a flex-protected (`flexShrink: 0`), scrollable internal `GlassPanel` (`overflowY: 'auto'`) so content never breaks if the widget is physically squished.

### 4.3. Micro-App Implementation (State & Overlays)

Widgets must **not** rely on standard routing. They use a strict **State Machine** and **Overlay Engine**.

* **Example (Wordle):** The orchestrator (`WordleWidget.jsx`) manages 5 standard views (`lobby`, `board`, `stats`, `admire`, `room`) and routes localized overlays (`RoomOverlay`). The TRS dynamically swaps UI (Date vs. Icons) based on the active state.

---

## 5. Developer & Debugging Tools

* **The Telemetry Uplink:** Micro-apps emit custom DOM events (`widget_telemetry_uplink`).
* **`DevPanel.jsx`:** A floating, draggable diagnostic tool that intercepts telemetry.
* **Precision Targeting:** Bypasses padding by pointing a `ResizeObserver` directly at the `.widget-content-area` and `.widget-outer-area` class tags, providing exact, sub-pixel accurate layout dimensions for developers.
* **Dev Notes:** Integrated `localStorage` text area tied dynamically to the `selectedWidget.type` for persistent alignment/todo notes.

---

## 6. State Persistence Hierarchy

Data is tiered based on volatility and access speed requirements:

1. **Component State (`useState`):** Highly volatile runtime data (e.g., `isEditMode`, `isFading`, `activeOverlay`).
2. **DOM/Memory State (`useRef`):** Persistent runtime data that does not trigger re-renders (e.g., Scroll coordinates, width tracking debouncers).
3. **Local Storage:** Fast, synchronous persistence for client-side configurations (e.g., `bento_layout_v4`, widget save states, user names).
4. **Database/Backend (Pending):** Asynchronous, authoritative persistence for core application data.

---

## 7. Strict Directives for AI Agents

1. **Never use inline styles for colors or radii.** Always use CSS variables (`var(--color-...)` or `var(--rad-...)`).
2. **Never hardcode layout heights if flexbox can solve it.** Content area is heavily restricted; build for responsiveness using `flexGrow: 1` and `flexShrink: 0`.
3. **Respect the aliases.** Use `@ui/`, `@widgets/`, and `@tabs/` for clean imports. Do not use relative pathing.
4. **No UI Libraries inside Widgets.** Do not introduce heavy external routing or animation libraries inside the micro-apps. Use State Machines and native CSS keyframes.

```
