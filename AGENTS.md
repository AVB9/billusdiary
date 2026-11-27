# Billu's Diary — Agent Collaboration & Engineering Protocol

This repository is built collaboratively by the user and two AI agents:
- **NEON** (Project Manager, Architect, Spec & Review)
- **ANTIGRAVITY** (Primary Implementation, UI/Browser Iteration, Terminal/Git/Firebase)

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
- **v1 Core vs. Polish Pass:** Ship a working, clean v1 of a feature before entering a bounded polish pass.
- **Swap or Park:** If a new idea or deep tweak arises mid-milestone, either **swap** it into the current milestone (pushing something else out) or log it in the **Parking Lot** in `agent-log.md` so it's preserved without derailing the active milestone.
- **Rathole Flag:** If we spend excessive cycles over-optimizing a single micro-detail, flag it directly and ask whether to cap it or formally re-scope.

---

## 3. Engineering & Polish Standards (Apple / Google Bar)

- **Design Tokens Only:** Never hardcode colors, radii, or shadows inline—always use CSS variables from `src/designsys.css`.
- **Reuse First:** Before creating a new UI element, check `src/components/ui/` and `src/components/modals/`. Generalize reusable primitives instead of duplicating widget-specific styles.
- **Respect Path Aliases:** Use `@ui/`, `@widgets/`, `@tabs/`, etc. (per `vite.config.js`), not deep relative imports.
- **Widget Sandbox Rules:** Widgets live inside `WidgetBase` / `OverlayBase` using state machines and native CSS keyframes—no heavy routing or external UI frameworks inside micro-apps.
- **Clean Commits (ANTIGRAVITY):** Commit at verified milestones (after `npm run build` passes) with concise, descriptive commit messages.
