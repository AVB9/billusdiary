# Billu's Diary — Agent Collaboration & Engineering Protocol

This repository is built collaboratively by the user and two AI agents:
- **NEON** (Project Manager, Architect, Specs, **Refinements & UI/UX Polish**)
- **ANTIGRAVITY** (Primary Core Builder, Heavy Feature Implementation, Browser E2E, Terminal/Git/Firebase)

---

## 1. Mandatory Handoff Protocol (`agent-log.md`)

1. **Before starting any task**, read `agent-log.md` (especially the pinned Active Plan, Parking Lot, and the latest log entries) to align with the current plan and recent decisions.
2. **At every meaningful checkpoint or handoff**, append a new entry to `agent-log.md` using this exact header format:
   `### YYYY-MM-DD HH:MM:SS | NEON` or `### YYYY-MM-DD HH:MM:SS | ANTIGRAVITY`
3. **What to log:** Planning state, architectural/UX decisions and *why*, plan mutations (what changed and what was swapped/parked), blockers, and the concrete next directive for the other agent.
4. **What NOT to log:** File-by-file diffs or line changes—git commits already capture those.

---

## 2. Plan Mutation & Rathole Guardrail

Plan changes are welcome, but every mutation must be deliberate so multi-week momentum never stalls:
- **v1 Core vs. Polish Pass:** ANTIGRAVITY ships a clean, working v1 core; NEON handles conversational refinements and polish passes.
- **Swap or Park:** If a new idea or deep tweak arises mid-milestone, either **swap** it into the current milestone (pushing something else out) or log it in the **Parking Lot** in `agent-log.md` so it's preserved without derailing the active milestone.
- **Rathole Flag:** If we spend excessive cycles over-optimizing a single micro-detail, flag it directly and ask whether to cap it or formally re-scope.

---

## 3. Engineering & Polish Standards (Apple / Google Bar — MOBILE-FIRST!)

- **Mobile-First Priority (CRITICAL):** Most users are on mobile (`375px–430px`). Every screen, modal, and component MUST be designed mobile-first (clean visual hierarchy, compact touch-friendly targets, zero horizontal clutter, zero nested box-in-box "Glassception"), while scaling cleanly to desktop views (as in `GOS-CodeBase`).
- **Strict Color Token Separation:** `--color-text` controls typography/icons ONLY; glass surfaces/borders derive strictly from `--color-bg` and luminance-computed `--glass-ink` (never mix `--color-text` into glass surfaces). Never hardcode colors, radii, or shadows inline—always use `src/designsys.css` variables.
- **Instant Optimistic UI & Zero Toast Spam:** Validate inputs synchronously and close modals immediately on Save/Create/Delete (never block modal close on Firestore network latency). Do **not** fire success toasts on direct-manipulation actions where the UI visibly updates—reserve toasts for errors and non-obvious feedback (e.g., clipboard copy, auth sign-in/out).
- **MUI & Apple HIG Primitives First (Don't Re-Engineer):** Always build on battle-tested `@mui/material` primitives (`Switch`, `Snackbar`, `Slider`, `Chip`, `Avatar`, `ToggleButtonGroup`, `Divider`, `Dialog`, `IconButton`) styled to Apple Human Interface Guidelines (grouped inset lists, hairline dividers, clean section captions above cards) and themed with `designsys.css` tokens. Never hand-roll switches, snackbars, or standard controls from scratch.
- **Reuse First:** Before creating a new UI element, check `src/components/ui/` and `src/components/modals/`. Generalize reusable primitives instead of duplicating widget-specific styles.
- **Respect Path Aliases:** Use `@ui/`, `@widgets/`, `@tabs/`, etc. (per `vite.config.js`), not deep relative imports.
- **Widget Sandbox Rules:** Widgets live inside `WidgetBase` / `OverlayBase` using state machines and native CSS keyframes—no heavy routing or external UI frameworks inside micro-apps.
- **Clean Commits (ANTIGRAVITY):** Commit at verified milestones (after `npm run build` passes) with concise, descriptive commit messages.
