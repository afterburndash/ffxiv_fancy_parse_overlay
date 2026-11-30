# Project Status

**Last updated:** 2026-11-30\
**Version:** 0.4.0 in `package.json` (roadmap milestones are not release bumps)\
**Milestone:** Live ACT validation and encounter boundaries — complete
**Next milestone:** Presentation complete; bounded persistence pending
**Repository state:** `master` has seven commits and is in sync with
`origin/master`. Before the 2026-11-30 documentation pass no tracked file was
modified; three untracked scratch items remain and the handover docs are
uncommitted.
**Handoff guide:** [AGENTS.md](AGENTS.md)

## Summary

FFXIV Combat Companion is a working React/TypeScript combat companion that
consumes ACT data through OverlayPlugin and normalizes it behind a dedicated
integration boundary. It now ships two surfaces from one source tree:

- a detailed **dashboard** (`index.html`) for a second monitor, and
- a compact transparent **overlay** (`overlay.html`) sized for the game window.

The dashboard adds a pull-comparison DPS trend: personal and raid DPS can be
toggled, and earlier pulls of the same encounter are drawn beneath the current
pull as low-opacity grey lines. A deterministic simulation exercises the same
pipeline, so the entire UI is usable and testable without ACT.

The live adapter is covered by unit and integration tests using a mocked
OverlayPlugin API. It was validated on 2026-11-27 against a real ACT session:
the in-game CEF overlay and the headless compact overlay rendered identical
values at a synchronized capture, with zero protocol warnings across 82
snapshots and 6,288 log lines.

The repository has seven commits, including live validation, encounter-boundary
hardening, Graphic Realism, Readout, and Limit Break/roster fixes. Documentation
was refreshed from a fresh verification run on 2026-11-30; see
[docs/HANDOFF.md](docs/HANDOFF.md) for the takeover brief.

## Implemented

### Live integration

- Dynamic load of OverlayPlugin's official `common.min.js`.
- Transport detection for WebSocket (`?OVERLAY_WS=`) and CEF
  (`window.OverlayPluginApi`).
- Registration of `CombatData`, `LogLine`, `ChangeZone`,
  `ChangePrimaryPlayer`, and `PartyChanged`.
- Zod validation for every payload; malformed events become warnings and do not
  stop the stream.
- Normalization of ACT fields, including case-insensitive lookup, placeholder
  handling, numeric/string IDs, and job-ID mapping.
- `getVersion` heartbeat with stale/disconnected thresholds.
- Listener and timer cleanup on stop; generation guards for source switching.
- Raw payload retention for diagnostics.

### Live validation and fixtures

- Anonymized real ACT payloads in `tests/fixtures/live/`: a solo DRG snapshot and
  an eight-player duty snapshot, with all personal names replaced.
- Integration tests cover the boundary schema, `encdps`/`enchps`, mixed-case job
  abbreviations, crit/DH/CDH, formatted max hit, `YOU` alias mapping, and an
  eight-row roster merge.
- Real WebSocket session validated end-to-end against the in-game CEF overlay.

### Encounter boundaries

- `src/integrations/overlayplugin/encounterIdentity.ts` infers encounter changes
  from title changes, false→true activation, duration resets, cumulative-damage
  resets, and zone changes, with guards for partially populated payloads.
- Back-to-back pulls with the same title are split when ACT resets duration or
  cumulative damage without emitting an inactive snapshot.
- On an encounter change the store archives the previous snapshot, never the
  new pull's first snapshot.

### Domain and state

- Framework-free models for snapshots, combatants, party members, events, and
  connection/simulation state.
- Pure party merge, encounter summary, rate/percent derivation, and DPS history
  calculations.
- Roster merge recovers job-bearing combatants missing from a stale
  `PartyChanged` event, while keeping jobless pets out of the table.
- Bounded buffers: 300 log events, 50 warnings, 600 DPS points.
- Zustand combat store plus persisted display settings.
- Source resolution priority: URL → saved preference → OverlayPlugin detection →
  simulation.

### Simulation

- `Gilded Crucible` 8-player raid and 4-player light-party fixtures.
- Deterministic seeded jitter, burst windows, healing windows, boss casts,
  scripted death and revive.
- Pause, resume, restart, and 1×/2×/4×/8× playback.
- Synthetic network log lines parsed by the real parser.
- Automatic restart six seconds after completion.
- Explicit simulation source, badge, dock, and footer labelling.

### UI

- Encounter header with title, zone, duration, combat state, source, and
  connection health.
- Party roster sorted by damage with job, role, DPS, damage share, optional HPS,
  damage taken, deaths, and job-tinted damage bars.
- Local-player focus with personal DPS, HPS, share, damage taken, and deaths.
- Raid totals, compact/expanded layouts, and three themes
  (`abyss`, `nebula`, `frost`).
- Lazy-loaded ECharts DPS trend with personal/raid toggle.
- Prior-pull comparison: up to ten earlier pulls of the same encounter as grey
  lines, with progressive fading and a clear-history action.
- Settings sheet with persisted preferences and reconnect.
- Diagnostics sheet with counters, warnings, recent log lines, and raw
  CombatData.
- Placeholders for every unavailable statistic.
- Experimental Graphic Realism presentation: a centralized token system, a
  presentation switch on both surfaces, instrument-style roster/focus/totals,
  telemetry chart styling, and a compact overlay variant. It shares the same
  view model, stores, calculations, and integration as Standard.
- Readout presentation: chart-led dashboard and quiet-row compact overlay with
  their own CEF-safe stylesheets, sharing the same view models and integration.

### Compact overlay

- Separate Vite entry point (`overlay.html`) with its own HTML, entry module,
  and small bundled chunk.
- Responsive transparent panel for OverlayPlugin that fills the resizable overlay
  window: job, name, damage share, DPS, CH, DH, `!!!`, max hit, and deaths, plus
  encounter/connection state and a raid-DPS footer.
- Job and name are left-anchored; every metric column uses a fixed right-aligned
  track so resizing only widens the name column.
- Tight numeric column spacing, bold numeric values, and a shortened **Dead**
  column for better readability and lower horizontal footprint.
- Compact header with a smaller brand mark, tighter line heights, and reduced
  padding.
- Thin job badges plus Compact/Standard/Roomy row density, independent of text
  size, so eight players fit in a short overlay window.
- Job-colored damage bars on the dashboard and compact overlay using the FFLogs
  job palette, with an accent-colored fallback for unknown jobs.
- Locally served 64px job icons replace the three-letter badge glyphs. The
  compact overlay uses `bare` icons beside the name, without badge chrome; the
  dashboard keeps the tinted badge. Provenance and licensing notes live in
  `src/assets/job-icons/`. Unknown jobs keep the text fallback.
- Compact settings sheet: theme, typeface, text size, row density, opacity,
  damage-share visibility, damage bars, footer, data source, simulation
  scenario, and a dashboard link.
- Independent opacity controls for the panel background, damage bars, and
  header/footer shading. Damage bars taper from near-transparent left to fully
  colored right at 100%, independent of panel background opacity.
- White numeric values, player names, max-hit text, and column headers with a
  dark text shadow for legibility over job-colored bars. Name and max-hit cells
  render above the bars; table values scale with DPS, which is one step larger.
- Pause/restart simulation controls in the footer, with explicit **Sim** labels.
- Browser preview backdrop and setup hint when not running inside OverlayPlugin.
- Dashboard header/settings entry points open the compact overlay and preserve
  `mode` / `OVERLAY_WS`.
- In CEF, the compact overlay copies the dashboard URL instead of opening the
  Tailwind dashboard inside the embedded browser. Copying tries
  `document.execCommand` first for CEF 95 compatibility, then the Clipboard API;
  if both fail, the URL is selected for manual Ctrl+C.
- Theme/column settings sync across same-origin dashboard and overlay windows.

### Completed pull retention

- The store archives the final snapshot and party roster when combat ends or an
  encounter ID changes.
- `selectPullDisplay` keeps rendering that archive while the live encounter is
  inactive, including when ACT sends an empty encounter or reduces the roster to
  the local player.
- A one-player or empty post-combat payload cannot replace a fuller archive.
- The roster attached to the archive is the one from the previous snapshot, so a
  new `PartyChanged` roster received between pulls (e.g. while instancing) does
  not add players to the displayed party until the next pull starts.
- The first active snapshot for the next pull immediately switches the party table
  back to live data.
- The retained result survives source reconnects that preserve pull history and is
  cleared when changing data sources or simulation scenarios.

### Pull comparison

- Current-series points store both raid DPS and the local player's encounter DPS,
  including ACT's `YOU` combatant alias.
- Completed pulls are archived on combat end or encounter change with
  deduplication and a 40-pull in-memory bound.
- The chart shows the newest ten matching pulls as grey lines with opacity
  decreasing for older pulls; the active pull is accent-colored.
- If ACT resets the live series between pulls, the chart falls back to the latest
  archived pull so the previous result remains reviewable.
- Comparisons are scoped by encounter title and exclude the active pull.
- Personal/raid metric toggle and Total/Current calculation toggle.
- Combined/Members scope in Raid mode: one job-colored line per party member for
  the displayed pull, with a member legend.
- Rolling current mode uses a five-second damage delta, applied consistently to
  the active pull and prior-pull comparison lines.
- Current-value display, grey-line legend, hover tooltip, and clear-history
  control.
- `Gilded Crucible · Comparison Drill` 45-second simulation scenario for rapid
  pull-to-pull validation.

### Engineering

- Strict TypeScript with `noUncheckedIndexedAccess`, no explicit `any`.
- ESLint with React Hooks and refresh rules.
- Tailwind v4 theme tokens and reusable UI primitives for the dashboard.
- Dedicated plain-CSS styling for the compact overlay, compatible with
  OverlayPlugin's Chromium 95 CEF.
- Vite `base: './'` with two HTML entry points (dashboard + overlay) and shared
  code chunks; assets are relocatable and served over HTTP.
- Vitest + Testing Library + jsdom.
- Playwright coverage for the dashboard and compact overlay.
- Architecture, event schema, development, roadmap, and status docs.

## Verification

Run again on 2026-11-30 (Windows, Node 26.13.1, npm 11.20.0):

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, no warnings |
| `npm test` | 28 files, 202 tests pass |
| `npm run test:e2e` | 17 Playwright tests pass |
| `npm run build` | Pass, two HTML entry points |
| Live validation | Real ACT WebSocket + in-game CEF; 0 protocol warnings; exact overlay value match (2026-11-27 evidence, not re-run here) |
| Visual inspection | Dashboard, compact overlay, opacity settings, comparison-trend, current-DPS, member-DPS, and completed-pull screenshots in `docs/assets/` |

The e2e suite required a host-specific fix: `PLAYWRIGHT_BROWSERS_PATH` was
pointed at an empty Hermes cache; setting it to `%LOCALAPPDATA%\ms-playwright`
made all 17 tests pass. See [HANDOFF.md](docs/HANDOFF.md).

Production build output (2026-11-30):

```text
dist/index.html                          1.87 kB │ gzip:   0.83 kB
dist/overlay.html                        3.11 kB │ gzip:   1.08 kB
dist/assets/overlay-*.css               35.73 kB │ gzip:   6.52 kB
dist/assets/dashboard-*.css             63.27 kB │ gzip:  11.81 kB
dist/assets/overlay-*.js                33.40 kB │ gzip:   8.40 kB
dist/assets/dashboard-*.js              80.98 kB │ gzip:  20.44 kB
dist/assets/ThemeProvider-*.js         441.18 kB │ gzip: 153.16 kB
dist/assets/echarts-*.js               506.12 kB │ gzip: 171.58 kB  (lazy, dashboard only)
```

Locally bundled job-icon PNGs are also emitted into `dist/assets/`.

The compact overlay has its own small CSS/JS entry, never loads ECharts, and
does not depend on the dashboard's Tailwind bundle. Its plain stylesheet is kept
compatible with OverlayPlugin's Chromium 95 CEF.

## Not yet implemented

- Persistent fight history, database, backend API, or reports.
- Persisted pull-comparison history across reloads or surfaces.
- Share/export flows.
- Full log-line decoding or damage attribution from action effects.
- Active-DPS mode, overkill, buff uptime, or death recap.
- Licensed boss artwork. Job icons are bundled from an MIT-licensed collection
  with a provenance notice; original in-house art is not included.
- Localization.
- Automatic updates or a packaged desktop shell.
- Compact overlay scale/width presets, per-job focus modes, or display-profile
  import/export.
- Automatic production of an OverlayPlugin importable profile.

## Known limitations and risks

1. **Direct OverlayPlugin API transport is still mock-tested only.** The live
   validation used the WebSocket transport, including inside the in-game CEF
   overlay; field variance across ACT versions remains to be confirmed.
2. **Encounter identity is inferred.** There is no formal encounter ID in
   CombatData. Multiple signals reduce the risk, but a same-title pull with no
   duration or damage reset would still need log-based detection.
3. **Live starts mid-fight.** CombatData is latest state; earlier log lines are
   unavailable if the overlay opens after the pull.
4. **Log coverage is intentionally small.** Types 20/21/22/25/26/30 are decoded
   for diagnostics only, and 21/22 damage effects are not interpreted.
5. **`common.min.js` requires network access by default.** Vendor it with
   `VITE_OVERLAYPLUGIN_COMMON_URL` for offline overlays.
6. **Compact metric columns use fixed track widths.** Resizing widens only the
   name column. At very narrow widths the table can clip metric columns; use at
   least roughly 680 px with Large text, or reduce text size / hide Damage share.
   Per-overlay layout profiles are not implemented yet.
7. **Display settings sync is origin-scoped.** Dashboard and compact windows on
   the same browser origin sync; an OverlayPlugin CEF window keeps independent
   settings.
8. **Pull comparison history is session-only.** It is held in memory, capped at
   40 pulls (newest ten displayed), filtered by encounter title, and lost on
   reload or data-source change. It is not shared between surfaces.
9. **Only the latest completed pull is retained for the party table.** The full
   result is kept in memory until the next active pull or a data-source change;
   it is not a historical fight list yet.
10. **Third-party policy risk.** Overlay usage is subject to Square Enix terms and
    user risk assessment. The app is read-only and contains no injection,
    modification, automation, or input simulation.

## Recommended next actions

1. Commit this 2026-11-30 documentation pass if the user asks; do not commit
   unprompted.
2. Validate the direct `window.OverlayPluginApi` CEF transport in a real
   OverlayPlugin install; WebSocket already has real-session evidence.
3. Persist pull-comparison history with bounded retention and explicit delete
   controls, then share it between dashboard windows without mixing sessions.
4. Add overlay scale/width presets for common game resolutions; opacity,
   typeface, text size, and density are already implemented.
5. Add column and sort configuration for different overlay sizes.
6. Capture regression fixtures for all supported log line types.
7. Only then start the local Fastify/SQLite/Drizzle backend described in
   `docs/ROADMAP.md`.
