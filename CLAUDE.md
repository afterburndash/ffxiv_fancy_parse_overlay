# CLAUDE.md — FFXIV Combat Companion

Claude Code loads this file automatically. **Canonical agent guide: `AGENTS.md`** —
read it before changing code. **Takeover brief: `docs/HANDOFF.md`** — read it
before picking a next task.

## What this is

A read-only FFXIV combat companion for ACT + OverlayPlugin. One React 19 /
TypeScript / Vite 8 source tree builds two pages: `index.html` (dashboard for a
second monitor) and `overlay.html` (compact transparent in-game overlay). Both
consume the same `CombatSource` boundary, normalized events, Zustand stores, and
pure view models. Live ACT and deterministic simulation are interchangeable
sources; simulation is labelled everywhere. Three visual presentations
(Standard, Graphic Realism, Readout) share the same data pipeline.

## Non-negotiable rules

1. React components never call `addOverlayListener`, `removeOverlayListener`,
   `callOverlayHandler`, or `startOverlayEvents`. Only `src/integrations/overlayplugin/`
   may touch OverlayPlugin APIs; always remove listeners in `stop()`.
2. Calculations belong in pure `src/core/combat/` (or `core/events/`) functions
   with tests, exposed through view models — never in components.
3. Missing data is `undefined` and renders as `—`. Never substitute `0`.
4. Validate every raw payload with Zod at the boundary; malformed input emits a
   diagnostic warning, never a crash.
5. No game injection, memory reading, input automation, gameplay modification,
   hidden uploads, or rotation advice. Keep the app read-only.
6. `src/overlay/overlay.css` and `src/theme/readout-overlay.css` must stay CEF 95
   safe: no `@layer`, `color-mix()`, `oklch()`, or container queries. Compute
   translucent colors in TS with `hexToRgba`. Dashboard Tailwind is not shared.
7. Commit only when the user explicitly asks. Do not push, rewrite history, or
   delete user files. Converge on the docs listed in AGENTS.md "Documentation
   maintenance" when behavior changes.

## Commands (Node 22.12+, npm 11+; developed on Node 26.13.1)

```bash
npm install
npm run dev          # 127.0.0.1:5173 — / and /overlay.html
npm run lint
npm run typecheck
npm test             # Vitest
npm run test:e2e     # Playwright; starts its own server on port 4174
npm run build        # two HTML entry points into dist/
npm run preview      # serve dist/ on 127.0.0.1:4173
```

On this Windows host, `PLAYWRIGHT_BROWSERS_PATH` may point at an empty Hermes
tool cache; if e2e says the browser executable is missing, run with
`PLAYWRIGHT_BROWSERS_PATH="$LOCALAPPDATA/ms-playwright" npm run test:e2e`
(bash) or point the variable at `%LOCALAPPDATA%\ms-playwright` in PowerShell.
The shell is git-bash; native Windows tools need `C:/...`-style paths.

## Verified state (2026-11-30, fresh run)

| Check | Result |
| --- | --- |
| `npm run lint` | Pass, no warnings |
| `npm run typecheck` | Pass |
| `npm test` | 28 files, 202 tests pass |
| `npm run test:e2e` | 17 pass (with the browser-path fix above) |
| `npm run build` | Pass, dashboard + overlay entries |

`master` is at `3d0513c`, in sync with `origin/master` (7 commits). Tracked
source was clean before the handover documentation pass. `package.json` still
declares version `0.4.0` even though later commits shipped v0.5 work — milestone
labels in `docs/ROADMAP.md` are not the package version.

## Documentation map

- `AGENTS.md` — handoff workflow, invariants, change recipes, gotchas.
- `docs/HANDOFF.md` — takeover brief: evidence, working-tree state, next steps.
- `README.md` — user features and setup.
- `docs/ARCHITECTURE.md` — layering, runtime flow, calculations.
- `docs/EVENT_SCHEMA.md` — payload fields and normalization rules.
- `docs/DEVELOPMENT.md` — conventions, test workflows, troubleshooting.
- `docs/ROADMAP.md` — shipped milestones, near-term plan, decisions.
- `PROJECT_STATUS.md` — implementation inventory and current limits.

`reports/`, `research_notes/`, `IDEA.md`, `.impeccable/`, and `graphify-out/`
are reference or scratch material, not specifications of the current build.
