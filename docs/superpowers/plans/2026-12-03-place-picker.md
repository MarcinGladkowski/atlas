# Place picker Implementation Plan

> **For agentic workers:** Run inline (native). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the player choose which individual places are used, per category, and have every game mode use only those.

**Architecture:** A persisted list of excluded place keys in the settings store. Home builds the pool of places from categories minus excluded keys; all four modes already receive their places from that pool, so no mode changes. A new `PlacePicker` modal lists each category's places with checkboxes and opens from a button on Home.

**Tech Stack:** React, TypeScript, Zustand (persisted), Tailwind. No test runner exists in this repo, so verification is `npm run build` (tsc + vite) plus a check in the browser on `npm run dev`.

**Spec:** the design approved in the conversation on 2026-12-03 (see the message "Per-place selection").

## Global Constraints

- Default state selects every place (no behavior change for existing users).
- Storage key stays `atlas-trainer:settings`; new field is `excluded: string[]` of item keys.
- Polish and English UI text for every new string (`src/i18n.ts`).

## Review Focus

- All places in a category deselected while the category is on: Home shows the existing "pick at least one category" message and Start buttons stay disabled. Expected: no crash, no empty game.
- Places deselected then the category turned off and on again: deselections are kept.
- Excluded key that no longer exists in region data (stale storage): ignored, no crash.

---

### Task 1: Settings field

**Files:**
- Modify: `src/store/settings.ts`

**Interfaces:**
- Produces: `excluded: string[]` on `SettingsState`, default `[]`. Consumed by Task 2 and Task 3.

- [ ] **Step 1:** Add `excluded: string[]` with a doc comment ("Item keys the player unticked in the place picker"). Default `[]` in the store initializer.
- [ ] **Step 2:** Run `npm run build`. Expected: passes.
- [ ] **Step 3:** Commit is not requested; leave uncommitted.

### Task 2: Pool filter on Home

**Files:**
- Modify: `src/screens/Home.tsx` (the `pool` memo, around lines 22-25)

**Interfaces:**
- Consumes: `excluded` from Task 1.
- Produces: `pool` already feeds `start(m, pool)` for all modes and `empty`; no other change needed.

- [ ] **Step 1:** Change `pool` to `data.items.filter(i => settings.categories.includes(i.cat) && !excludedSet.has(i.key))`, where `excludedSet = new Set(settings.excluded)` is memoized on `settings.excluded`.
- [ ] **Step 2:** Run `npm run build`. Expected: passes.

### Task 3: PlacePicker modal

**Files:**
- Create: `src/components/PlacePicker.tsx`
- Modify: `src/screens/Home.tsx` (button and render)
- Modify: `src/i18n.ts` (keys `choosePlaces`, `selectAll`, `selectNone`, `done`, `placesCount` as a function `(n: number, total: number) => string`, in both `en` and `pl`)

**Interfaces:**
- Consumes: `excluded` / `settings.set` from Task 1; `itemName(item, lang)` and `useT()` from `src/i18n.ts`; `Panel` from `src/components/ui.tsx`.
- Produces: `export function PlacePicker({ items, onClose }: { items: Item[]; onClose: () => void })`. `items` is the full region item list (`data.items`).

- [ ] **Step 1:** In `PlacePicker`, group `items` by `cat` in `ALL_CATEGORIES` order; show one tab per category that has items; default tab = first category in `settings.categories`, else the first tab.
- [ ] **Step 2:** For the active tab, render one checkbox row per item (label `itemName(item, lang)`, checked when `!excluded.includes(item.key)`). Toggling calls `settings.set({ excluded: next })`.
- [ ] **Step 3:** Under the tab list show `placesCount(selected, total)` for the active tab, and `selectAll` / `selectNone` buttons that set `excluded` by adding or removing all keys of the active tab.
- [ ] **Step 4:** Modal: fixed full-screen backdrop with `bg-stone-900/40`, a centered white card `max-h-[80vh] overflow-y-auto`, `done` button closes it. Escape key closes.
- [ ] **Step 5:** In `Home`, add a "Choose places…" button under the category grid (`Section` for "What to learn"); `useState` controls opening. Render `<PlacePicker items={data.items} onClose={...} />` when open.
- [ ] **Step 6:** Run `npm run build`. Expected: passes.

### Task 4: Verify on the local server

- [ ] **Step 1:** Run `npm run dev` (it opens a browser at http://localhost:5173; the dev server stays running until stopped).
- [ ] **Step 2:** In the browser: open Choose places, untick three mountains, close, start Explore with Mountains only, confirm those three are not in the list or on the map.
- [ ] **Step 3:** Untick every place in the active category, confirm Start is disabled and the pick-a-category message appears. Select all again and confirm recovery.
- [ ] **Step 4:** Reload the page, confirm the unticked places stay unticked.
- [ ] **Step 5:** Stop the dev server. Do not deploy.
