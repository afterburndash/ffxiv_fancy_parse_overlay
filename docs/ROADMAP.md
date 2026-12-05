# Roadmap

For the current handoff state and immediate next actions, see
[AGENTS.md](../AGENTS.md).

## Shipped: v0.4 overlay readability

- Right-anchored metric grid: job and name stay left; D%, DPS, CH, DH, `!!!`,
  Max Hit, and Deaths use fixed right-aligned tracks while resizing.
- Compact header with reduced padding, brand size, and line heights.
- Thin job badges plus Compact/Standard/Roomy row density, separate from text
  size, so eight players fit in a short overlay window.
- Independent overlay opacity controls for the background, job-colored bars, and
  header/footer shading.
- White metric values with a dark text shadow for readability over colored bars.
- Job-colored damage bars on the dashboard and compact overlay using the FFLogs
  job palette, with an accent-colored fallback for unknown jobs.
- Typeface (Segoe UI, Bahnschrift, Consolas) and text-size (S/M/L/XL) presets,
  with Large as the default.
- Dashboard trend remains visible between pulls by falling back to the latest
  archived pull when ACT resets the live series.
- Completed-pull retention keeps the full party table and encounter totals visible
  after combat ends until an active snapshot for the next pull arrives.
- Stale-roster recovery keeps job-bearing party members visible when ACT sends an
  outdated `PartyChanged` roster, without admitting jobless pets or summons.
- CEF-safe dashboard-link copying: `execCommand` first, Clipboard API second,
  manual selection fallback.
- Playwright coverage for right alignment, row density, typography, opacity, and
  clipboard behavior.

## Shipped: v0.3 pull-comparison trend

- Dashboard DPS trend toggles between personal and raid DPS.
- Total/Current calculation toggle: fight-to-date cumulative DPS or a rolling
  five-second damage window, both applied to current and prior pulls.
- Combined/Members scope when Raid is selected: one job-colored line per party
  member for the displayed pull, with a compact legend.
- Up to ten earlier pulls of the same encounter are retained and drawn as
  low-opacity grey lines beneath the active pull.
- Per-point storage for both metrics allows instant metric switching.
- Completed pulls archive on combat end or encounter change, with deduplication,
  a 40-pull in-memory bound, short-pull filtering, and title scoping.
- Clear-comparison control and explicit pull legend.
- Comparison Drill simulation scenario for rapid pull-to-pull testing.
- Unit tests for personal-point calculation, pull selection, archiving, and pure
  chart options; Playwright coverage for prior-pull rendering and metric toggle.

## Shipped: v0.2 compact overlay module

- Second Vite HTML entry point (`overlay.html`) sharing the same sources,
  normalization, stores, and view models as the dashboard.
- Responsive transparent in-game panel that fills the OverlayPlugin window, with
  encounter header, duration, combat and connection state, stat table
  (D%, DPS, CH, DH, `!!!`, Max Hit, deaths), local-player highlight, and raid DPS
  footer.
- Compact-specific settings: theme, damage-share visibility, damage bars, footer,
  data source, and simulation scenario.
- Simulation controls in the overlay footer and clear amber **Sim** labelling.
- Cross-window theme/column sync for same-origin dashboard and overlay windows.
- Dashboard entry buttons and a Compact overlay settings section.
- Playwright coverage for compact size/transparency, column settings, preview
  mode, and cross-window theme sync.

## Shipped: v0.1 prototype

- React/TypeScript/Vite/Tailwind overlay shell.
- ACT/OverlayPlugin live source with `common.js`, validation, normalization,
  heartbeat, reconnect support, and cleanup.
- Deterministic simulation with two scenarios, scripted death/revive, speed
  controls, and explicit labelling.
- Party roster merged with combat snapshots, sorted by damage, with local-player
  focus, placeholders, compact/expanded modes, themes, and optional columns.
- Lazy ECharts DPS trend built from real snapshots.
- Bounded diagnostics: warnings, log lines, counters, raw CombatData.
- Unit, integration, component, simulation, and Playwright smoke tests.
- Architecture, event schema, development, and status documentation.

## Shipped: v0.5 — live validation and encounter boundaries

- Real ACT WebSocket session validated end to end; the in-game CEF overlay and
  headless compact overlay rendered identical values at a synchronized capture
  with zero protocol warnings.
- Anonymized single-player and eight-player CombatData fixtures with integration
  tests for normalization and roster merging.
- Encounter changes inferred from title changes, false→true activation, duration
  resets, cumulative-damage resets, and zone changes, with guards for partial
  payloads.
- Same-title back-to-back pulls split correctly when ACT omits an inactive
  snapshot; encounter-change archiving uses the previous pull, not the new one.

## Shipped after v0.5 (unversioned; `package.json` still 0.4.0)

- Graphic Realism presentation: token system, dashboard masthead/roster/totals,
  telemetry chart styling, and a CEF-safe compact overlay variant.
- Readout presentation: chart-led dashboard and quiet-row compact overlay with
  plain-CSS styling; both consume the same view models as Standard.
- Cockpit presentation (DPS ladder) and a Standard overlay split view (slim
  ladder beside the DPS chart).
- GitHub Pages deploy of `dist/` on every push to `master`.
- Limit Break appears as its own damage row, and the completed-pull roster is
  preserved across stale `PartyChanged` events between attempts.
- Review pass (2026-11-30):
  - Integration: adapter re-subscribes after 5 s of silence with a live
    heartbeat; thousands-only comma parsing (decimal commas show `—`); log line
    260 (InCombat) is the primary new-pull signal; `Last10/30/60DPS` normalized
    with "Last 10s" on local-player cards; warnings rate-limited; LogLines
    captured only while Diagnostics is open; `rawData` removed from events.
  - Performance: slimmer `useOverlayViewModel` plus `useDashboardViewModel`;
    DPS history cap 1500; archived pulls drop per-member data; `dpsSeries.ts`
    and `useDpsTrend`; lazy-loaded presentations, compact settings, and
    simulation (overlay entry JS about 33 kB to 10 kB).
  - Cleanup: `statusView.ts` single label vocabulary; `useModalBehavior` for
    both settings sheets; `themeContext.ts` and `connectionMeta.ts` removed;
    settings persist exactly `DEFAULT_SETTINGS` keys; `APP_VERSION` from
    `package.json`.
  - UI: progressive column hiding at narrow widths; marked local-player row;
    rank column (Readout, Graphic Realism); default bar opacity 65; Connect ACT steps
    with Copy overlay URL; GR/Readout glitch fixes.
- Documentation refreshed on 2026-11-30 from a fresh verification run; see
  `docs/HANDOFF.md` for the takeover brief.

## Near term: v0.5 — live hardening

Priority is confidence against real ACT installations before adding a backend.

1. ~~Validate against real ACT sessions~~ — shipped above; direct
   `window.OverlayPluginApi` transport validated in-game 2026-12-05; more ACT
   versions remain to check.
2. ~~Encounter boundary refinements~~ — shipped above, plus log-line pull
   detection: a line 33 wipe splits a same-title re-pull once damage rises
   again, even when ACT never resets (2026-12-05; needs an in-game check).

3. **Metric quality**
   - Optionally display active DPS alongside encounter DPS.
   - Show overkill, critical/direct hit rates when available.
   - Add a “metrics unavailable” explanation per column.

4. **Presentation**
   - User-selectable dashboard columns and sorting.
   - Job icons from an MIT-licensed collection are bundled locally; original
     in-house art remains a future option.
   - Additional themes and saved overlay presets.

5. **Compact overlay polish**
   - Optional scale and width presets for different game resolutions.
   - Additional font choices.
   - Focus modes (party, local player only, healers first).
   - Click-through/lock behavior guidance for OverlayPlugin.
   - Import/export of overlay display profiles.
   - Per-encounter overlay visibility rules.

6. **Pull comparison persistence**
   - ~~Persist completed pull histories in a bounded local store~~ — shipped
     2026-12-05 (newest 11 live pulls in `localStorage`).
   - Share history between dashboard windows without mixing two live sessions.
   - Add per-boss filtering, pull labels, and optional trend smoothing.
   - Provide explicit export/delete controls for retained fight data.

7. **Combat diagnostics**
   - ~~Decode selected line 21/22 effect entries using a tested layout.~~ Done
     2026-12-05 (damage/heal/instant death received by players; cactbot layout).
   - ~~Death recap~~ — done 2026-12-05 (Diagnostics sheet, current/previous pull).
   - ~~Encounter timeline markers~~ — done 2026-12-05 (deaths, inferred raid
     buffs, enemy casts ≥ 3 s, line 33 wipe/victory; dashboard DPS trend).
   - ~~Buff/aura uptime~~ — done 2026-12-05 (party statuses from lines 26/30,
     all statuses, no game data). Enemy debuff uptime is not captured yet.

8. **Accessibility and resilience**
   - Keyboard traversal and focus trap polish for sheets.
   - High-contrast theme.
   - Offline vendored `common.min.js` packaging option.

## Mid term: v0.6 — local fight history backend

Only introduce the backend after the live overlay is stable.

Proposed stack, kept behind the existing `CombatSource` boundary:

- Node.js + Fastify
- SQLite + Drizzle ORM
- Local-only HTTP/WebSocket API
- Static overlay served by the backend in production

Proposed schema:

```text
encounters
  id, external_id, title, zone_id, zone_name, started_at, ended_at,
  duration_ms, active, total_damage, total_healing, raid_dps, raid_hps,
  deaths, source, created_at

combatants
  id, encounter_id, name, job, role, damage, healing, damage_taken,
  dps, hps, deaths, damage_percent, healing_percent

snapshots
  id, encounter_id, elapsed_ms, received_at, raid_dps, raid_hps, payload_json

events
  id, encounter_id, timestamp, network_type, event_type, source_name,
  target_name, action_name, raw_line
```

Implementation notes:

- Persist normalized models; keep raw payloads behind retention limits.
- Ingest from the overlay via a versioned local API.
- Never upload data by default.
- Add retention settings and a local “delete all history” action.
- Import/export ACT encounter data only if the format is stable and documented.

## Later

- Post-fight report with timeline, deaths, and per-player drilldown.
- Shareable local report files (explicit user action only).
- Multi-language log support if cactbot layouts remain authoritative.
- Desktop shell packaging with auto-update.
- Configurable overlay profiles per encounter type.

## Explicit non-goals

- Game injection, memory reading, input automation, or rotation bots.
- Altering game files or network traffic.
- Hidden telemetry or cloud uploads.
- Presenting inferred values as if they were reported by ACT.

## Decision log

| Decision                              | Rationale                                                                                                                                       |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Use OverlayPlugin `common.min.js`     | Official integration path; avoids a custom ACT protocol.                                                                                        |
| Keep React away from OverlayPlugin    | One boundary, testable normalization, safe cleanup.                                                                                             |
| Simulation is a full `CombatSource`   | Exercises the real store/view-model pipeline and enables offline development.                                                                   |
| Zod at the boundary                   | ACT payload variance must not crash the overlay.                                                                                                |
| Placeholders instead of zeros         | Missing data and zero damage are different facts.                                                                                               |
| `encdps` over `DPS`                   | Matches traditional overlay totals and avoids active-time distortion.                                                                           |
| Bounded buffers                       | Overlay sessions can run for hours; memory must stay predictable.                                                                               |
| Lazy ECharts                          | The chart is optional; startup should stay light.                                                                                               |
| Two HTML entry points                 | The compact overlay needs a transparent, narrow surface; the dashboard needs room for detail. Sharing all layers avoids duplication.            |
| Local-only pull comparison            | The newest live pulls are kept in `localStorage` (bounded) so comparison survives reloads; nothing leaves the machine and no backend is needed. |
| Match prior pulls by encounter title  | Prevents comparing a boss pull with an unrelated fight while still allowing repeated attempts at the same encounter.                            |
| No backend in v0.1                    | Keep the first milestone focused and runnable.                                                                                                  |
| Dedicated plain-CSS overlay bundle    | OverlayPlugin's CEF 95 discards Tailwind 4's cascade layers and modern color functions; the dashboard keeps Tailwind.                           |
| Independent opacity sliders           | Operators need to dim the panel without making text unreadable; background, bars, and chrome are separate surfaces with separate defaults.      |
| `execCommand` before Clipboard API    | OverlayPlugin's Chromium 95 blocks or ignores the newer clipboard path in some configurations; selecting the URL is the final fallback.         |
| Four presentations, one data pipeline | Standard, Graphic Realism, Readout, and Cockpit change only rendering; view models, stores, and integration stay shared.                        |

## Risks

- **API drift:** OverlayPlugin event fields can change. Mitigation: tolerant
  schemas, raw retention, integration tests, live validation.
- **Encounter identity:** ACT does not expose a formal encounter ID in
  CombatData. Mitigation: conservative inference plus future log-based detection.
- **Log semantics:** Network line effects are complex. Mitigation: do not decode
  ambiguous fields prematurely; retain raw lines.
- **Third-party policy:** Overlay use is subject to Square Enix terms and user
  risk. Mitigation: read-only design, no automation/injection, explicit policy
  documentation.
- **Performance:** Large parties and long fights. Mitigation: bounded buffers,
  memoized view models, and a lazy-loaded chart.
