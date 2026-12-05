# Agent Handoff Guide

**Project:** FFXIV Combat Companion  
**Version:** 0.4.0  
**Last updated:** 2026-11-30\
**Repository state:** check `git log` / `git status`; untracked scratch items
(`IDEA.md`, `.impeccable/`, `graphify-out/`) are expected. Treat the whole tree as user work:
do not rewrite or delete files casually, and do not create a commit unless the
user asks.

This is the entry point for any agent picking up the project. Read it first, then
follow the links for detailed design and history. Claude Code should also read
`CLAUDE.md` (auto-loaded) and `docs/HANDOFF.md` (takeover brief).

## What this project is

A read-only combat companion for Final Fantasy XIV, built around ACT and
OverlayPlugin. One React/TypeScript source tree produces two surfaces:

- **`index.html`** — detailed dashboard for a second monitor.
- **`overlay.html`** — compact transparent overlay for the game window.

Both consume the same framework-free `core/` domain layer, the same Zustand
stores, and the same `CombatSource` boundary. Live ACT data and deterministic
simulation are interchangeable sources.

The application performs no game injection, memory reading, input automation, or
gameplay modification. Keep it that way.

## Current state

- `package.json` declares v0.4.0; later roadmap milestones added Graphic
  Realism, Readout, and Limit Break / roster fixes without a version bump.
- Both surfaces, live OverlayPlugin integration, validation, diagnostics, and
  deterministic simulation are implemented, with three selectable visual
  presentations (Standard, Graphic Realism, Readout).
- The live adapter was exercised against a faithful mocked OverlayPlugin API
  **and validated against real ACT sessions on 2026-11-27**. A synchronized
  capture showed the in-game CEF overlay and the headless compact overlay
  rendering identical values with zero protocol warnings. Anonymized
  single-player and eight-player payload fixtures are in `tests/fixtures/live/`.
  Direct `window.OverlayPluginApi` CEF transport validated in-game on 2026-12-05 (pulls, zone
  change, idle, overlay reload; footer of the compact settings sheet shows the
  transport). Other ACT versions remain unchecked.
- Latest verification results: see the table in
  [PROJECT_STATUS.md](PROJECT_STATUS.md#verification).
- Two real ACT payload fixtures (single-player and eight-player) are covered by
  normalization and roster-merge integration tests.
- Nothing is in progress or blocked. See `docs/HANDOFF.md` for the full
  takeover brief.

## First commands

Requirements: Node.js 22.12+ and npm 11+ (developed on Node 26.13.1 / npm
11.20.0, Windows).

```bash
npm install
npm run dev
```

Useful URLs (dev server on `127.0.0.1:5173`):

- `/` — dashboard, simulation by default.
- `/overlay.html` — compact overlay preview.
- `/?mode=simulation` / `/?mode=live` — force a source.
- `/overlay.html?mode=simulation&overlay=1` — transparent overlay presentation
  without ACT.
- `/?OVERLAY_WS=ws://127.0.0.1:10501/ws` — dashboard with live WebSocket data.

Before handing work back, run:

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
```

`npm run test:e2e` starts its own dev server on port **4174**. If another process
owns that port, stop it first. Playwright Chromium is installed once with
`npm run test:e2e:install`. On this host a Hermes-exported
`PLAYWRIGHT_BROWSERS_PATH` can point at an empty cache; point it at
`%LOCALAPPDATA%\ms-playwright` if the browser executable is reported missing.

## Architecture in one screen

```text
ACT / OverlayPlugin                     Simulation
        │                                   │
        ▼                                   ▼
OverlayPluginAdapter  ───────┐      SimulationSource
  common.min.js              │        deterministic engine
  Zod schemas                │        synthetic log lines
  normalization              │
        └──────────────┬─────┘
                       ▼
               CombatSource boundary
               normalized DomainEvents
                       ▼
            CombatSessionController
            lifecycle · source switching · generation guards
                       ▼
          Zustand combatStore / settingsStore
                       ▼
        Pure view models in core/combat/
              ┌────────┴────────┐
              ▼                 ▼
        index.html         overlay.html
        dashboard          compact panel
```

Non-negotiable rules:

1. **React never touches OverlayPlugin.** Only
   `src/integrations/overlayplugin/` may call `addOverlayListener`,
   `removeOverlayListener`, `callOverlayHandler`, or `startOverlayEvents`.
2. **Calculations stay out of components.** Add pure functions in `core/combat/`
   (or `core/events/`), test them, then expose them through view models.
3. **Missing data is `undefined`, rendered as `—`.** Never substitute `0`.
4. **Validate at the boundary.** All raw payloads pass through Zod; malformed
   input becomes a diagnostic warning, never a crash.
5. **Label simulation everywhere.** `source: 'simulation'`, amber badges, and
   explicit controls.

## Where things live

| Area                               | Files                                                                                                                                    |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Domain models and types            | `src/core/models/`                                                                                                                       |
| ACT field parsers and calculations | `src/core/combat/` (`partyViewModel`, `encounterSummary`, `pullDisplay`, `pullHistory`, `parsers`)                                       |
| Log-line and buffering             | `src/core/events/`                                                                                                                       |
| Live OverlayPlugin boundary        | `src/integrations/overlayplugin/` (`adapter`, `schemas`, `normalize`, `events`, `commonLoader`, `config`)                                |
| Simulation                         | `src/mocks/simulation/`, `src/mocks/fixtures/encounters/`                                                                                |
| Source lifecycle                   | `src/services/CombatSessionController.ts`, `src/services/sourceResolution.ts`                                                            |
| Ephemeral combat state             | `src/store/combatStore.ts`                                                                                                               |
| Persisted display settings         | `src/store/settingsStore.ts`                                                                                                             |
| Dashboard UI                       | `src/features/overlay/`, `src/features/settings/`, `src/features/diagnostics/`, `src/features/graphic-realism/`, `src/features/readout/` |
| Compact overlay UI                 | `src/features/compact/`                                                                                                                  |
| Compact overlay stylesheets        | `src/overlay/overlay.css`, `src/theme/readout-overlay.css`, `src/theme/cockpit-overlay.css`                                              |
| Overlay entry                      | `src/overlay/main.tsx`, `src/overlay/OverlayApp.tsx`                                                                                     |
| Shared helpers                     | `src/lib/` (`format`, `color`, `clipboard`, `pages`, `echarts`)                                                                          |
| Tests                              | `tests/` mirrors `src/` plus `tests/e2e/`                                                                                                |

Detailed references:

- [README](README.md) — user-facing feature list, setup, ACT connection.
- [Architecture](docs/ARCHITECTURE.md) — layering, runtime flow, calculations.
- [Event schema](docs/EVENT_SCHEMA.md) — payload fields and normalization rules.
- [Development guide](docs/DEVELOPMENT.md) — conventions, tasks, troubleshooting.
- [Roadmap](docs/ROADMAP.md) — shipped milestones, near-term plan, decisions.
- [Project status](PROJECT_STATUS.md) — implementation inventory and limits.

Background research lives in `reports/` and `research_notes/`. It is reference
material, not a specification of the current build.

## Product invariants and preferences

- **Visual direction:** dark charcoal, glass surfaces, cyan/blue/violet accents,
  restrained animation. Compact overlay uses its own plain CSS; dashboard uses
  Tailwind v4.
- **Compact overlay constraints:** OverlayPlugin currently embeds Chromium 95.
  Do not use `@layer`, `color-mix()`, `oklch()`, container queries, or other
  modern-only CSS in `src/overlay/overlay.css`. Compute translucent colors in TS
  with `hexToRgba` and pass them inline.
- **Serving:** both pages use ES modules. Serve `dist/` over HTTP
  (`npm run preview`); `file://` is blocked by Chromium.
- **Metric fidelity:** prefer ACT's `encdps`/`enchps` over active-time
  `DPS`/`HPS`. Do not decode ambiguous 21/22 action-effect fields. Percentages
  render as whole numbers; keep the `—` placeholder for missing values.
- **Compact defaults:** Segoe UI, Large text, Compact row density, 92% panel
  opacity, 65% bar opacity, 20% header/footer shading.
- **Job colors:** FFLogs palette in `src/core/models/jobs.ts`, including VPR and
  PCT; Blue Mage keeps its existing blue. The compact overlay renders bare job
  icons beside names; the dashboard keeps tinted badges. Provenance is documented
  in `src/assets/job-icons/README.md`; raid buff status icons in
  `src/assets/status-icons/README.md`.
- **Charts:** ECharts is lazy-loaded and dashboard-only. Total = cumulative
  encounter DPS; Current = rolling five-second damage delta. Prior pulls are grey
  lines, newest ten shown, scoped by encounter title.
- **Retention:** 40 completed pulls in memory (10 displayed), 1500 DPS points,
  300 log lines, 50 warnings, 20,000 diagnostic events for each of the current
  and previous pull (`pullEventLog`, mutable, outside Zustand state). Only the latest completed pull is retained for the
  party table between attempts. The newest 11 live pulls are saved in `localStorage`
  (`ffxiv-combat-companion:pull-history`)
  and restored when the live source starts; simulated pulls are never saved, and
  the clear-comparison button removes the saved copy. Restored pulls get
  `saved-…` IDs because live IDs restart at `live-1` per adapter session.
- **Settings sync:** `localStorage` key
  `ffxiv-combat-companion:settings`; same-origin windows rehydrate on `storage`
  events. OverlayPlugin CEF windows are separate origins and keep independent
  settings.

## Recent changes worth knowing

These landed in the v0.4.0 working tree and are easy to break:

1. **Three independent opacity controls** — background, damage bars, and
   header/footer. Percentages persist. Mapping:
   - `overlayBackgroundOpacity` → `--ol-bg-opacity` as `value / 100`.
   - `overlayChromeOpacity` → `--ol-chrome-opacity` as
     `value / 100` (an independent surface: header/footer tint the panel's dark
     colour, so 100% is fully opaque regardless of background opacity).
   - `overlayBarOpacity` → the `barOpacity` prop, scaling each bar's gradient
     from ~2.5% alpha on the left to full color on the right; 100% gives a fully
     colored right edge, independent of panel alpha.
     The pre-mount inline script in `overlay.html` applies the first two to avoid a
     flash; keep it in sync if these settings change. `OverlayApp` also applies all
     appearance settings after mount.
2. **White text with a dark text shadow** — metrics, player names, max-hit
   text, and column headers all use opaque white and the same shadow for
   legibility over colored bars. Keep name and max-hit cells positioned above
   the absolutely-positioned bar, and do not reduce text opacity as a shorthand
   for contrast. Table values scale with the DPS size; DPS is one step larger and
   player names keep their own size.
3. **CEF-safe clipboard** — `src/lib/clipboard.ts` tries
   `document.execCommand('copy')` before the Clipboard API; on failure it selects
   the URL for manual Ctrl+C. Used by the overlay's dashboard link.
4. **Stale-roster recovery** — `buildPartyViewModel` re-adds job-bearing
   combatants missing from an outdated `PartyChanged` roster, but keeps jobless
   pets/summons out.
5. **Completed-pull retention** — `combatStore` archives the final snapshot and
   roster; `selectPullDisplay` shows it until the next active pull. On an
   encounter change it archives the _previous_ snapshot, never the new pull's
   first snapshot.
6. **Live fixtures** — `tests/fixtures/live/` holds anonymized real ACT
   payloads (solo and eight-player); no real player names are stored.
7. **Encounter boundaries** — `src/integrations/overlayplugin/encounterIdentity.ts`
   is the single source of boundary rules used by the adapter.
8. **Four presentations** — `visualMode` selects Standard, Graphic Realism,
   Readout, or Cockpit. Readout lives in `src/features/readout/` with CEF-safe
   styling in `src/theme/readout-overlay.css`; Cockpit lives in
   `src/features/cockpit/` with `src/theme/cockpit.css` and the CEF-safe
   `src/theme/cockpit-overlay.css`. All four share one view-model data flow.

## Common change recipes

### Change a displayed metric

1. Add or adjust the pure calculation in `src/core/combat/`.
2. Extend the domain model or view model.
3. Add unit tests with fixed timestamps/fixtures.
4. Render the value in the relevant feature component; use `—` for missing.
5. Update `docs/ARCHITECTURE.md` and, when raw fields are involved,
   `docs/EVENT_SCHEMA.md`.

### Add or change an OverlayPlugin event

1. Raw Zod shape in `src/integrations/overlayplugin/schemas.ts`.
2. Inferred raw type in `types.ts`.
3. Normalizer in `normalize.ts`.
4. `DomainEvent` variant in `src/core/models/events.ts`.
5. Add the name to `OVERLAY_EVENT_NAMES` in `events.ts`.
6. Handle it in `OverlayPluginAdapter.handleRawEvent`.
7. Apply it in `combatStore.applyEvent`.
8. Tests: normalization + adapter behavior.
9. Update `docs/EVENT_SCHEMA.md`.

Never register listeners outside the adapter; always remove them in `stop()`.

### Add a compact-overlay setting

1. Add the field, default, setter, and `partialize` entry in
   `src/store/settingsStore.ts`.
2. Apply it in `src/overlay/OverlayApp.tsx` and, if it affects first paint, in
   the inline script in `overlay.html`.
3. Add the control in `src/features/compact/CompactSettingsSheet.tsx` with an
   accessible label.
4. Add a store test and, for layout-affecting settings, a Playwright assertion.
5. Update README, ARCHITECTURE, DEVELOPMENT, and PROJECT_STATUS.

### Add a simulation scenario

1. Create a fixture in `src/mocks/fixtures/encounters/` using
   `SimulatedEncounterFixture`.
2. Register it in `encounters/index.ts` with a summary.
3. Keep names/values clearly fictional.
4. Add a determinism or behavior test if the scenario adds mechanics.

### Change chart behavior

Keep all rolling-window and member-series math in
`src/features/overlay/dpsChartOptions.ts` and `core/combat/encounterSummary.ts`.
Test the pure option builder in `tests/features/dpsChartOptions.test.ts`; do not
assert canvas pixels in jsdom.

## Gotchas

- **CEF 95 CSS:** the dashboard's Tailwind output is intentionally not used by
  the compact overlay. Keep `overlay.css` plain and conservative.
- **Overlay width:** the compact table uses one flexible name track and fixed
  right-aligned metric tracks. It is comfortable at roughly 680–900 px; below
  that, metric columns can clip. Text size and row density are separate controls.
- **Opacity semantics:** background is the panel surface; chrome is an independent
  header/footer surface (opaque at 100%); bars affect only job-color
  gradients. Do not collapse these into one `opacity` on the panel, or text
  becomes unreadable.
- **`isActive` is a string** (`"true"`/`"false"`) in real OverlayPlugin payloads;
  the schema also accepts booleans and 1/0.
- **`YOU` alias:** ACT may key the local player's combatant as `YOU`; the merge
  maps it to the primary-player row.
- **Encounter identity is inferred** by `shouldStartNewEncounter` from a title
  change, false→true activation, a duration reset, a cumulative-damage reset,
  or a zone change; log line 260 (ACT combat on) and a line 33 wipe followed by
  rising damage also split. Same-title re-pulls without a reset rely on the
  wipe line; open-world fights have no director lines.
- **`CombatData` is a latest-state snapshot**, once per second while in combat.
  Silence out of combat is normal; do not treat it as a disconnect.
- **Source resolution order:** URL `?mode=` → saved preference → OverlayPlugin
  detection → simulation. `?mode=live` does not create a transport.
- **`common.min.js`** loads from the official CDN by default; override with
  `VITE_OVERLAYPLUGIN_COMMON_URL` and rebuild for offline use.
- **Build entries:** both HTML files are configured in `vite.config.ts` under
  `build.rolldownOptions.input`. Adding a page requires an entry there.
- **PowerShell:** use `$env:NAME = 'value'` for environment variables. To clear a
  stale port:

  ```powershell
  Get-NetTCPConnection -LocalPort 4174 -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```

- **Screenshots:** `docs/assets/` contains current simulation screenshots.
  Regenerate them only from synthetic data, never from a real player's ACT
  session.

## Next actions, in priority order

1. **Validate live behavior in a real ACT + OverlayPlugin install** — done on
   2026-11-27 over WebSocket and in-game CEF; anonymized fixtures and tests
   are committed. Direct `window.OverlayPluginApi` transport validated in-game on 2026-12-05;
   further ACT versions remain to be checked.
2. **Create the baseline commit** — already done; commit new work only when the
   user asks.
3. **Harden encounter boundaries** — done for same-title back-to-back pulls via
   duration and cumulative-damage resets, plus zone changes, line 260 and line 33 wipes.
4. **Persist pull history** with bounded retention and explicit delete controls,
   then share it between dashboard windows without mixing sessions.
5. **Add overlay scale/width presets** for common game resolutions; opacity,
   typeface, text size, and density are already implemented.
6. **Diagnostics/reporting:** death recap, timeline markers and status uptime
   shipped 2026-12-05 (`core/combat/`, reading `pullEventLog`). Not done:
   debuffs on enemies (needs line 26/30 with an enemy target captured).
7. **Do not start the Fastify/SQLite/Drizzle backend** until the live overlay is
   stable. The proposed schema is in `docs/ROADMAP.md`.

## Documentation maintenance

When behavior changes, update the relevant docs in the same change:

- `README.md` — user-visible features and setup.
- `docs/ARCHITECTURE.md` — layering, state, calculations, adapter behavior.
- `docs/EVENT_SCHEMA.md` — every consumed payload field or normalization rule.
- `docs/DEVELOPMENT.md` — conventions, workflows, troubleshooting.
- `docs/ROADMAP.md` — move shipped work into the appropriate milestone.
- `PROJECT_STATUS.md` — implementation inventory, verification table, limits.
- `CLAUDE.md` / `docs/HANDOFF.md` — agent entry points; verification results live only in `PROJECT_STATUS.md`.
- `AGENTS.md` — only when the handoff workflow or guardrails change.

Keep the verification table honest: rerun the commands before claiming counts.
