# Billu's Diary — Planning & Agent Handoff Log

> **Protocol:** Read `AGENTS.md` first. Update the pinned **Active Plan** / **Parking Lot** when scope mutates, and append checkpoint entries under **Chronological Log** using `### YYYY-MM-DD HH:MM:SS | NEON` or `### YYYY-MM-DD HH:MM:SS | ANTIGRAVITY`.

---

## Active Plan (Living Source of Truth)
- **Roadmap (Locked):**
  - **Milestone 1 (DONE — verified, committed at `f55f604`):** Core Foundation & Data Spine (Shared Utils, UI Primitives, Firestore User/Subjects Spine, Settings + Subject Manager)
  - **Milestone 2 (NEXT):** Core Productivity Tabs — `2A` Todo, `2B` Planner, `2C` Momentum (v1 Core → 1 bounded Polish Pass each)
  - **Milestone 3:** Real Home Dashboard Widgets (`Goal Countdown`, `Today's Target`, `Active Habits`, `Standby Focus Clock`)
  - **Milestone 4:** Wordle Multiplayer Finish (3 stub overlays) + System Polish (`index.css` audit, `favicon.svg`, `WordleWidget` split, PWA)
- **Active Milestone 1 Acceptance Criteria (Handoff to ANTIGRAVITY):**
  1. **Shared Utils (`src/utils/`):**
     - `dates.js`: `getDateKey(date)`, `getTodayKey()`, `parseDateKey(key)` (timezone-safe split), `isFutureDateKey(key)`, `getRelativeDateLabel(date)`, `getDaysUntil(key)`.
     - `sanitize.js`: `sanitizeText`, `sanitizeName`, `validateEmail` (ES exports, no `window.*`).
  2. **Shared UI Primitives (`src/components/ui/`):**
     - `Toggle.jsx`: Token-driven glass switch (`designsys.css` variables only).
     - `Toast.jsx` + `ToastProvider` / `useToast()` hook (mounted in `App.jsx` or `main.jsx`): Glassmorphic toast replacing `window.showAppToast`.
     - `SubjectTray.jsx`: Reusable hierarchical folder/subject selector built on `@ui/PillTray` + `@ui/Pill` (`layout="horizontal"` for Todo, `layout="brick"` for Planner modals; root shows `General` subjects + folder pills; tapping a folder drills in with a `← Back` pill).
  3. **Firestore Data Spine (`src/services/` & `src/hooks/`):**
     - Remove unused legacy `src/services/db.js` (superseded by `homedb.js`).
     - Standardize Firestore paths (already permitted by `firestore.rules`):
       - `users/{uid}`: `{ displayName, theme, preferences: { touchPaws, globalSwipe }, ultimateGoal: { name, targetDate }, navSequence, defaultTab, updatedAt }`
       - `users/{uid}/tabs/subjects`: `{ groups: [{ id, name, isDeletable, subjects: [{ id, name, color }] }], updatedAt }`
       - *(Reserved for M2)* `users/{uid}/tabs/planner`, `users/{uid}/tabs/momentum`, `users/{uid}/todos/{YYYY-MM-DD}`.
     - Implement `src/services/userdb.js` (real-time `onSnapshot` + safe merge writes) and hooks/context `useUserProfile(uid)` and `useSubjects(uid)`.
  4. **Settings Tab (`src/tabs/settings/SettingsTab.jsx`):**
     - Receive `uid` prop from `App.jsx` (already cloned onto tabs).
     - **Profile & Account:** Edit Display Name (syncs to `users/{uid}` and reflects in `HomeTab` `Greetings`), show user email/guest badge, Sign Out (`@services/auth`).
     - **Subject & Folder Manager:** Create/rename/delete folders (`General` protected), add/edit/delete color-coded subjects using `@ui/` components + `@modals/SystemModal`.
     - **Appearance:** Keep existing color pickers + presets, sync saved theme to `users/{uid}`.
     - **Preferences:** `Touch Paws` and `Global Swipe` toggles using `@ui/Toggle` (persisted to `users/{uid}.preferences`).
  5. **Verification:** `npm run build` passes with zero new warnings; verify Settings + Subject Manager + Toast live in browser with Firebase Emulator (or live Firestore).
- **Guardrail:** Keep Milestone 1 strictly scoped to the 5 items above. Do **not** touch Todo/Planner/Momentum tabs, Home widgets, or Wordle during M1.

## Parking Lot (Saved Ideas — Out of Current Milestone)
- Fix Vite `INEFFECTIVE_DYNAMIC_IMPORT` warning (`WordleWidget.jsx` imported both dynamically in `WidgetRegistry.jsx` and statically in `Wordle.jsx`).
- Audit and modularize the 109 KB `src/index.css` into scoped stylesheets / design tokens.
- Optimize `favicon.svg` (currently ~733 KB in `dist/assets/`).
- Settings extras deferred to M4: JSON data export/import, custom background image upload, global Touch Paw DOM animation.
- PWA manifest & service worker for React/Vite build (M4).

---

## Chronological Log

### 2026-11-28 03:18:09 | NEON
Repository successfully migrated to the user's Mac at `/Users/avb/Projects/Billu's Diary` on a clean `main` branch (`055d6ed`, Node `v26.13.1`, `npm run build` passes in 288ms). Established the 3-way collaboration workflow: NEON acts as Project Manager & Architect, ANTIGRAVITY handles primary implementation, browser iteration, and milestone git/Firebase operations, and both sync through this file and `AGENTS.md`. Adopted a strict Swap-or-Park rule so the user can freely mutate plans without falling into feature ratholes that burn the multi-week timeline. Noted three existing tech-debt items in the Parking Lot (WordleWidget dual-import warning, 109 KB `index.css`, 733 KB favicon SVG) so we address them intentionally rather than ad-hoc. **Next for user / NEON:** Audit current state of all tabs (`home`, `momentum`, `planner`, `todo`, `settings`) and `wordle` widget to lock Milestone 1 scope before handing implementation to ANTIGRAVITY.

### 2026-11-28 03:30:17 | NEON
Completed full codebase audit comparing the original vanilla JS `GOS-CodeBase` against the current React rebuild. **Key finding:** The OS shell (`App.jsx`), Bento Grid (`HomeTab`/`Grid`), `@ui/` primitives, and `Wordle` widget engine are well-developed, but the core productivity product (`TodoTab`, `PlannerTab`, `MomentumTab`, `SettingsTab`, and all non-Wordle Home widgets) is still barebones `localStorage` scaffolds with 0-byte Mobile/Desktop files, 0-byte `utils/dates.js`, `utils/sanitize.js`, and `ui/Toggle.jsx`, and no shared Firestore sync layer for core tabs. Wordle also has 3 stubbed multiplayer overlays (`EditRoomOverlay`, `InvitePlayerOverlay`, `RequestsOverlay`). Proposed a 4-milestone roadmap starting with **Milestone 1: Core Foundation & Data Spine** (shared utils/Toast/SubjectTray, Firestore data hooks, and Settings + Subject Manager) so Todo, Planner, Momentum, and real Home Widgets all build on one clean, reusable foundation. **Next:** Awaiting user sign-off on the 4-milestone roadmap (or any priority swap) before writing the Milestone 1 spec for ANTIGRAVITY.

### 2026-11-28 03:35:37 | NEON
User approved the 4-milestone V1 roadmap. Locked **Milestone 1 (Core Foundation & Data Spine)** in the Active Plan above after verifying `firebase.js` (already uses `persistentLocalCache` + local emulator auto-connect), `homedb.js` (`users/{uid}/tabs/{tabName}` pattern), `PillTray.jsx` (`brick` + `horizontal` layouts), and `designsys.css` tokens. Standardized the Firestore schema across all upcoming milestones (`users/{uid}`, `users/{uid}/tabs/{home|subjects|planner|momentum}`, `users/{uid}/todos/{YYYY-MM-DD}`) so M1–M3 plug together cleanly with zero migrations. **Handoff to ANTIGRAVITY:** Implement Milestone 1 items 1–5 strictly per the Active Plan above, respect `AGENTS.md` (CSS tokens only, `@ui/` reuse, path aliases), verify in browser + `npm run build`, commit the milestone, and log your checkpoint here before we move to Milestone 2A (Todo Tab).

### 2026-11-28 04:20:30 | ANTIGRAVITY
Implemented and verified **Milestone 1 (Core Foundation & Data Spine)**, committed on `main` at `f55f604`. **Architectural & UX decisions:** (1) Mounted `ToastProvider` globally and `UserDataProvider` at the authenticated OS root so `HomeTab`/`Greetings` and `SettingsTab` share a single real-time `onSnapshot` subscription for `users/{uid}` and `users/{uid}/tabs/subjects`, syncing CSS theme variables automatically on boot and across updates while `useThemeManager` isolates unsaved color drafts using a saved-key comparison (avoiding React 19 `set-state-in-effect` cascades). (2) Built `SubjectTray` on `@ui/PillTray` + `@ui/Pill` with root `General` subjects + dashed folder drill-down (`← Back`) and highlighted parent folders when a nested subject is active. (3) Generalized hardcoded dark-only `rgba` rules in `MuiCssBaseline` (`body` bg override), `Button.jsx`, `GlassInput.jsx`, `Pill.jsx`, `SystemModal.jsx`, and `.glass-panel` / `.bottom-pill-nav` to `designsys.css` tokens after browser screenshots revealed `Clean Light` theme readability gaps; updated MUI v9 `Stack` layout props onto `sx` to eliminate DOM prop warnings. (4) **Firebase & Environment:** Switched Firebase CLI active project from `thevoiceless` to `billus-diary-backend`, wired `firestore.rules`/`firestore.indexes.json` in `firebase.json` and deployed rules to `billus-diary-backend`, added a `VITE_USE_EMULATOR` opt-out flag (`!== 'false'`) in `firebase.js` while keeping local emulators as the default, and installed Temurin OpenJDK 21 (`21.0.13.1`) locally so Auth + Firestore emulators run on this Mac. **Verification:** Utility assertions passed, ESLint passed with 0 errors/warnings across all 20 Milestone 1 files, `npm run build` passed in 199ms with zero new warnings, and full Playwright browser E2E checks (guest sign-in, display name sync to `Greetings`, folder/subject CRUD + `SubjectTray` drill-down, Light/Dark theme persistence, `Toggle` preferences, Toast notifications, reload persistence, and sign-out) passed against **both** live Firestore (`billus-diary-backend`) and the local Firebase Auth + Firestore emulators with zero console/page errors. **Next for NEON / user:** Review Milestone 1 (`f55f604`) and lock the Milestone 2A (`TodoTab`) spec before implementation begins.
