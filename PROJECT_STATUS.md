# Project Status

**Last updated:** 2026-11-27  
**Version:** 0.4.0  
**Milestone:** Compact overlay layout and readability — complete  
**Next milestone:** Live ACT hardening (v0.5)  
**Repository state:** `master` has no commits yet; all project files are untracked.  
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
OverlayPlugin API. It has not yet been validated against a full ACT session on a
live game client in this repository.

The repository has no commit history yet. Everything in the working tree is
untracked on `master`; create the baseline commit only when the user approves.
The current implementation and verification state are captured below.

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
- Compact settings sheet: theme, typeface, text size, row density, opacity,
  damage-share visibility, damage bars, footer, data source, simulation
  scenario, and a dashboard link.
- Independent opacity controls for the panel background, damage bars, and
  header/footer shading.
- White numeric values with a dark text shadow for legibility over job-colored
  bars.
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

Run on 2026-11-27 (Windows, Node 26.13.1, npm 11.20.0):

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass, no warnings |
| `npm test` | 22 files, 158 tests pass |
| `npm run test:e2e` | 13 Playwright tests pass |
| `npm run build` | Pass, two HTML entry points |
| Visual inspection | Dashboard, compact overlay, opacity settings, comparison-trend, current-DPS, member-DPS, and completed-pull screenshots in `docs/assets/` |

Production build output:

```text
dist/overlay.html                        2.85 kB │ gzip:   1.03 kB
dist/index.html                          1.62 kB │ gzip:   0.78 kB
dist/assets/overlay-*.css               22.71 kB │ gzip:   4.58 kB
dist/assets/dashboard-*.css             43.23 kB │ gzip:   8.18 kB
dist/assets/overlay-*.js                23.44 kB │ gzip:   6.94 kB
dist/assets/dashboard-*.js              56.49 kB │ gzip:  16.13 kB
dist/assets/useSettingsSync-*.js       396.33 kB │ gzip: 122.16 kB
dist/assets/echarts-*.js               506.12 kB │ gzip: 171.59 kB  (lazy, dashboard only)
```

The compact overlay has its own small CSS/JS entry, never loads ECharts, and
does not depend on the dashboard's Tailwind bundle. Its plain stylesheet is kept
compatible with OverlayPlugin's Chromium 95 CEF.

## Not yet implemented

- Persistent fight history, database, backend API, or reports.
- Persisted pull-comparison history across reloads or surfaces.
- Share/export flows.
- Full log-line decoding or damage attribution from action effects.
- Active-DPS mode, overkill, buff uptime, or death recap.
- Licensed job icons or boss artwork.
- Localization.
- Real ACT regression fixtures captured from actual fights.
- Automatic updates or a packaged desktop shell.
- Compact overlay scale/width presets, per-job focus modes, or display-profile
  import/export.
- Automatic production of an OverlayPlugin importable profile.

## Known limitations and risks

1. **No real ACT validation yet.** The adapter is tested against a faithful mock;
   field variance across ACT versions remains to be confirmed.
2. **Encounter identity is inferred.** There is no formal encounter ID in
   CombatData. Same-title back-to-back pulls may need log-based detection.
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

1. Create the baseline commit once the user approves the current working tree.
2. Run both surfaces against a real ACT + OverlayPlugin installation over both
   WebSocket and CEF; record anonymized fixtures and fix any field differences.
3. Harden encounter boundaries for same-title pulls and out-of-combat snapshots.
4. Validate compact overlay legibility and sizing at common game resolutions;
   add scale/width presets. Opacity, typeface, text size, and row density are
   already implemented.
5. Persist pull-comparison history with bounded retention and explicit delete
   controls, then add per-boss labels and metric toggles to saved reports.
6. Add column and sort configuration for different overlay sizes.
7. Capture regression fixtures for all supported log line types.
8. Only then start the local Fastify/SQLite/Drizzle backend described in
   `docs/ROADMAP.md`.
