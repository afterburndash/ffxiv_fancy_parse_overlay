# Project Status

**Last updated:** 2026-11-30\
**Version:** 0.4.0 in `package.json` (roadmap milestones are not release bumps)\
**Milestone:** Live ACT validation and encounter boundaries — complete
**Next milestone:** Presentation complete; bounded persistence pending
**Repository state:** check `git log` / `git status`; untracked scratch items
(`IDEA.md`, `.impeccable/`, `graphify-out/`) are expected.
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

Shipped work includes live validation, encounter-boundary hardening, Graphic
Realism, Readout, and Limit Break/roster fixes. Documentation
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
- `getVersion` heartbeat with stale/disconnected thresholds; if a heartbeat
  succeeds but no event arrived for over 5 s, the adapter calls
  `startOverlayEvents()` again (`common.js` does not replay the subscription
  after a WebSocket reconnect).
- Log line 260 (InCombat) is always parsed; an ACT-combat false→true
  transition is the primary new-pull signal, then a line 33 wipe, with the title/`isActive`/
  duration/damage/zone heuristics as fallback. Party-involved lines
  (21/22/24/25/26/30), enemy casts (20) and line 33 are always parsed into a per-pull log
  (current + previous pull, 20,000 events each); other LogLines only while the
  Diagnostics sheet is open.
- `Last10DPS`/`Last30DPS`/`Last60DPS` are normalized; local-player cards show
  "Last 10s" (simulation fills it too).
- Warnings are rate-limited to one per event type per 5 s with a suppressed count.
- Decimal-comma numbers such as `327394,16` parse to `undefined` (shown as `—`).
- Compact overlays hide optional columns progressively at narrow widths (Max Hit,
  Dead, `!!!`, DH, then CH); the local player row is marked; Standard and
  Readout compact overlays show a rank column. The Standard overlay has none and
  centres every column and value except Name.
- Dashboards' live empty state shows a 3-step Connect ACT block with Copy
  overlay URL. Presentations, the compact settings sheet and the simulation are
  lazy-loaded.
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
- A line 33 wipe (`4000000F`, pre-6.2 `40000010`) arms a split that fires when
  cumulative damage rises again, covering re-pulls where ACT emits no 260 and
  never resets. Not yet confirmed in-game.
- On an encounter change the store archives the previous snapshot, never the
  new pull's first snapshot.

### Domain and state

- Framework-free models for snapshots, combatants, party members, events, and
  connection/simulation state.
- Pure party merge, encounter summary, rate/percent derivation, and DPS history
  calculations.
- Roster merge recovers job-bearing combatants missing from a stale
  `PartyChanged` event, while keeping jobless pets out of the table.
- Bounded buffers: 300 log events, 50 warnings, 1500 DPS points (archived pulls keep per-member data only for the newest).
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
- Standard dashboard roster mirrors the overlay: Name, D%, DPS, CH, DH, `!!!`,
  Max Hit and Dead on job-tinted damage bars (bar opacity shared with the
  overlay setting). Standard shows no healing/HPS stats.
- Local-player focus with personal DPS, share, damage taken, and deaths.
- Raid totals, compact/expanded layouts, and three themes
  (`abyss`, `nebula`, `frost`).
- Lazy-loaded ECharts DPS trend with personal/raid toggle.
- Prior-pull comparison: up to ten earlier pulls of the same encounter as grey
  lines, with progressive fading and a clear-history action.
- Settings sheet with persisted preferences and reconnect.
- Status uptime per party member in the Diagnostics sheet (lines 26/30,
  merged across sources, this or previous pull).
- Timeline markers on the dashboard DPS trend (deaths, enemy casts ≥ 3 s,
  wipe/victory) and raid buff alignment lanes (two-minute buffs with status
  icons and up-time bars); dashboard only.
- Diagnostics sheet with a death recap (last hits/heals within 10 s, sampled
  HP, active statuses; this or previous pull), counters, warnings, recent log
  lines, and raw CombatData.
- Placeholders for every unavailable statistic.
- Experimental Graphic Realism presentation: a centralized token system, a
  presentation switch on both surfaces, instrument-style roster/focus/totals,
  telemetry chart styling, and a compact overlay variant. It shares the same
  view model, stores, calculations, and integration as Standard.
- Readout presentation: chart-led dashboard and quiet-row compact overlay with
  their own CEF-safe stylesheets, sharing the same view models and integration.
- Cockpit presentation: DPS-ladder dashboard (large personal DPS, trend, narrow
  ladder) and compact overlay (neutral bars, job-colour edge, local player
  pinned) with a CEF-safe `cockpit-overlay.css`.

### Compact overlay

- Separate Vite entry point (`overlay.html`) with its own HTML, entry module,
  and small bundled chunk.
- Responsive transparent panel for OverlayPlugin that fills the resizable overlay
  window: job, name, damage share, DPS, CH, DH, `!!!`, max hit, and deaths, plus
  encounter/connection state and a raid-DPS footer.
- Job and name are left-anchored; every metric column uses a fixed-width track
  with centered text, so resizing only widens the name column.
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
- Standard overlay split view: header toggle and settings-sheet control swap
  the stat table for a job icon / name / DPS ladder beside the dashboard DPS
  line chart, with persisted Personal/Raid, Total/Current, Combined/Members
  controls, prior-pull comparison and clear button, and four name styles
  (full, abbreviated, initials, hidden). Verified in headless Chromium only; not
  yet checked in the in-game CEF 95 overlay.
- Compact settings sheet: theme, typeface, text size, row density, opacity,
  damage-share visibility, damage bars, footer, data source, simulation
  scenario, and a dashboard link.
- Independent opacity controls for the panel background, damage bars, and
  header/footer shading. Damage bars taper from near-transparent left to fully
  colored right at 100%, independent of panel background opacity. Default bar
  opacity is 65%.
- White numeric values, player names, max-hit text, and column headers with a
  dark text shadow for legibility over job-colored bars. Name and max-hit cells
  render above the bars; table values scale with DPS, which is one step larger.
- Pause/restart simulation controls in the footer, with explicit **Sim** labels.
- Browser preview backdrop and setup hint when not running inside OverlayPlugin.
- Dashboard header/settings entry points open the compact overlay and preserve
  `mode` / `OVERLAY_WS`.
- In CEF, the compact overlay opens the dashboard in the system default browser
  via OverlayPlugin's `openWebsiteWithWS` handler (needs WSServer; it appends
  `OVERLAY_WS`) instead of inside the embedded browser. If that fails, it copies
  the dashboard URL. Copying tries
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

Run again on 2026-12-05 (Windows, Node 26.13.1, npm 11.20.0):

| Check               | Result                                                                                                                                                                                                                      |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run typecheck` | Pass                                                                                                                                                                                                                        |
| `npm run lint`      | Pass, no warnings                                                                                                                                                                                                           |
| `npm test`          | 38 files, 289 tests pass                                                                                                                                                                                                    |
| `npm run test:e2e`  | 22 Playwright tests pass                                                                                                                                                                                                    |
| `npm run build`     | Pass, two HTML entry points                                                                                                                                                                                                 |
| Live validation     | Real ACT WebSocket + in-game CEF; 0 protocol warnings; exact overlay value match (2026-11-27 evidence, not re-run here). Direct CEF transport confirmed in-game 2026-12-05 (manual check: pulls, zone change, idle, reload) |
| Visual inspection   | Dashboard, compact overlay, opacity settings, comparison-trend, current-DPS, member-DPS, and completed-pull screenshots in `docs/assets/`                                                                                   |

The e2e suite required a host-specific fix: `PLAYWRIGHT_BROWSERS_PATH` was
pointed at an empty Hermes cache; setting it to `%LOCALAPPDATA%\ms-playwright`
made all 17 tests pass. See [HANDOFF.md](docs/HANDOFF.md).

Production build output (2026-11-30):

```text
dist/index.html                          1.96 kB │ gzip:   0.86 kB
dist/overlay.html                        3.11 kB │ gzip:   1.09 kB
dist/assets/overlay-*.css               39.80 kB │ gzip:   7.05 kB
dist/assets/dashboard-*.css             64.25 kB │ gzip:  12.01 kB
dist/assets/overlay-*.js                10.33 kB │ gzip:   3.30 kB
dist/assets/dashboard-*.js              57.72 kB │ gzip:  16.45 kB
dist/assets/ThemeProvider-*.js         433.31 kB │ gzip: 151.22 kB
dist/assets/echarts-*.js               506.12 kB │ gzip: 171.58 kB  (lazy, dashboard only)
(lazy chunks, kB: GRCompactOverlay 5.04, ReadoutOverlay 4.88, CompactSettingsSheet 12.70,
 simulation 7.69, GraphicRealismDashboard 13.35, ReadoutDashboard 8.32, useSourceControls 5.92)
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

1. **Only one ACT/OverlayPlugin install has been validated.** WebSocket
   (2026-11-27) and the direct CEF transport (2026-12-05) both passed in-game;
   field variance across ACT versions remains to be confirmed.
2. **Encounter identity is inferred.** There is no formal encounter ID in
   CombatData. Multiple signals reduce the risk, but a same-title pull with no
   duration or damage reset would still need log-based detection.
3. **Live starts mid-fight.** CombatData is latest state; earlier log lines are
   unavailable if the overlay opens after the pull.
4. **Log coverage is intentionally small.** Types 20/21/22/24/25/26/30/33/260 are
   decoded for diagnostics only. 21/22 effects are decoded only for damage/heals
   received (death recap); the layout follows cactbot's LogGuide and has no live
   fixture yet. HP on 21/22 is ACT's memory sample and can lag the hit.
5. **`common.min.js` requires network access by default.** Vendor it with
   `VITE_OVERLAYPLUGIN_COMMON_URL` for offline overlays.
6. **Compact metric columns use fixed track widths.** Resizing widens only the
   name column. Narrow windows hide optional columns (Max Hit, Dead, `!!!`, DH,
   then CH) instead of clipping. Per-overlay layout profiles are not
   implemented yet.
7. **Display settings sync is origin-scoped.** Dashboard and compact windows on
   the same browser origin sync; an OverlayPlugin CEF window keeps independent
   settings.
8. **Pull comparison history is saved per window origin, not synced.** It is
   held in memory (40 pulls, newest ten displayed, filtered by encounter title);
   the newest 11 live pulls are saved to `localStorage` and restored on reload.
   Simulated pulls are never saved. Open windows do not sync with each other,
   and OverlayPlugin CEF windows keep separate storage. No export yet.
9. **Only the latest completed pull is retained for the party table.** The full
   result is kept in memory until the next active pull or a data-source change;
   it is not a historical fight list yet.
10. **Third-party policy risk.** Overlay usage is subject to Square Enix terms and
    user risk assessment. The app is read-only and contains no injection,
    modification, automation, or input simulation.

## Recommended next actions

1. ~~Validate the direct CEF transport~~ — validated in-game on 2026-12-05.
2. ~~Persist pull-comparison history~~ — live pulls saved locally (2026-12-05);
   cross-window sync and export remain.
3. Add overlay scale/width presets for common game resolutions; opacity,
   typeface, text size, and density are already implemented.
4. Add column and sort configuration for different overlay sizes.
5. Capture regression fixtures for all supported log line types.
6. Only then start the local Fastify/SQLite/Drizzle backend described in
   `docs/ROADMAP.md`.
