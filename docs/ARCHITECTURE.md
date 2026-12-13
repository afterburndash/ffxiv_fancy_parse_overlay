# Architecture

For the current handoff state, commands, and change recipes, see
[AGENTS.md](../AGENTS.md).

## Goals

1. **Correctness before decoration.** Every number shown must come from a source
   value or a documented derivation. Missing values must stay missing.
2. **One integration boundary.** OverlayPlugin's global API and ACT payload quirks
   are isolated from React, the store, and the simulation.
3. **Source independence.** Live ACT and simulation implement the same
   `CombatSource` interface, so UI and orchestration code do not branch on source.
4. **Future backend readiness.** Normalized domain models are serializable and
   backend-agnostic. No Node/Fastify/SQLite code exists yet by design.
5. **Overlay-sized resilience.** Bounded buffers, validated payloads, tolerant
   startup, and explicit connection health instead of crashes when ACT is absent.

## Non-goals for this milestone

- Server-side fight history, report pages, sharing, or user accounts (a
  bounded set of recent pulls is kept only in local storage).
- Full FFXIV log decoding or damage attribution from action-effect data.
- Rotation suggestions, game automation, injection, or input simulation.
- A configuration surface for every ACT/OverlayPlugin option.

## Layering

```
┌──────────────────────────────────────────────────────────────────┐
│ React presentation                                               │
│ index.html dashboard: header, party, focus, stats, trend,        │
│   simulation dock, settings, diagnostics                         │
│ overlay.html compact: header, DPS rows, footer, overlay settings │
└──────────────────────────────┬───────────────────────────────────┘
                               │ props / Zustand selectors
┌──────────────────────────────▼───────────────────────────────────┐
│ View-model derivation (pure)                                     │
│ core/combat/partyViewModel · encounterSummary · core/events      │
└──────────────────────────────┬───────────────────────────────────┘
                               │ normalized models
┌──────────────────────────────▼───────────────────────────────────┐
│ State + orchestration                                            │
│ store/combatStore · store/settingsStore                          │
│ services/CombatSessionController · sourceResolution              │
└──────────────────────────────┬───────────────────────────────────┘
                               │ DomainEvent stream
┌──────────────────────────────▼───────────────────────────────────┐
│ Source boundary: CombatSource                                    │
├───────────────────────────────┬──────────────────────────────────┤
│ Live                          │ Simulation                       │
│ integrations/overlayplugin    │ mocks/simulation                 │
│ · common.js loader            │ · deterministic engine           │
│ · Zod schemas                 │ · fixtures                       │
│ · normalization               │ · synthetic log lines            │
│ · heartbeat + status          │ · controls                       │
└───────────────────────────────┴──────────────────────────────────┘
```

## Surfaces

The app has two independent HTML entry points built from one source tree:

| Entry          | Module                                | Purpose                                          |
| -------------- | ------------------------------------- | ------------------------------------------------ |
| `index.html`   | `src/main.tsx` → `App`                | Detailed dashboard for a second monitor.         |
| `overlay.html` | `src/overlay/main.tsx` → `OverlayApp` | Compact transparent overlay for the game window. |

Each surface is a separate browser/CEF document with its own
`CombatSessionController` instance, so either can connect to ACT on its own. They
share every layer below the presentation:

- the same live and simulation `CombatSource` implementations,
- the same normalization and bounded stores,
- the same pure view-model calculations,
- the same persisted settings key when running on the same origin.

The compact surface uses its own plain-CSS stylesheet in
`src/overlay/overlay.css`, deliberately avoiding cascade layers and
`color-mix()`. OverlayPlugin ships CEF/Chromium 95, which discards Tailwind 4's
modern CSS; the dashboard remains on Tailwind for modern browsers. The compact
panel fills the resizable overlay window and switches the document background to
transparent when OverlayPlugin is detected or `?overlay=1` is present. Its stat
table uses a fixed-track grid with only the job and name columns left-anchored;
all numeric columns are right-anchored so resizing widens the name column without
shifting the metrics. The Standard overlay has a second view, `split`
(`CompactSplitView`): a slim ladder (`CompactSplitList`: job icon, name via the
pure `abbreviateName`, DPS) beside `CompactTrendPanel`, which reuses
`DpsTrendChart` (`surface="overlay"`, plain-CSS markup, `--ol-*` palette,
`textScale` mirroring `--ol-scale` from `features/compact/textScale.ts`) and
`useDpsTrend` driven by the persisted `overlayTrend*` settings. The panel is
lazy-loaded and subscribes to DPS history through `useTrendDisplay` only while
the split view is mounted. Row density (`compact`, `standard`, `roomy`) is a separate
preference from text size, so operators can fit eight players vertically without
reducing legibility. Three independent opacity preferences control the panel
surface (`--ol-bg-opacity`), job-colored bars (`barOpacity` scales a gradient
that ends at full color on the right and tapers left), and an independent
header/footer surface (`--ol-chrome-opacity`, opaque at 100%). Numeric values stay opaque and use a dark text
shadow so they remain legible over bright job-color bars. The dashboard link
uses a CEF-safe clipboard helper that tries
`document.execCommand('copy')` before the Clipboard API and selects the URL for
manual Ctrl+C if both fail. The browser preview renders the panel as a wide table
card. Outside that environment it adds a preview backdrop and setup hint instead
of rendering invisibly.

Display settings written by one same-origin window are rehydrated in the other by
`useSettingsSync`, which listens for `storage` events and calls the Zustand
persist `rehydrate()`. OverlayPlugin CEF windows are separate storage origins,
so they keep independent display settings by design.

## Visual presentation themes

Presentation mode (`visualMode: 'standard' | 'graphic-realism' | 'readout' | 'cockpit'`) is
a second, independent axis from the accent palette (`theme: abyss | nebula |
frost`). Both live in the persisted `settingsStore`; `ThemeProvider` writes them
to `data-visual` / `data-theme` on `<html>` and injects the matching presentation
CSS. Standard is the default, so existing behavior is unchanged until the user
opts in. `App` and `OverlayApp` select the presentation component for their
surface; all four receive the same view-model props and callbacks.

The Graphic Realism tokens are defined once in `src/theme/graphicRealismTokens.ts`
and emitted as `--gr-*` custom properties. Overridden shared variables let
existing controls and dialogs inherit the new material without duplicating
components. `src/theme/graphic-realism.css` carries the dashboard geometry;
`src/overlay/overlay.css` carries the CEF-safe compact overlay rules.

Theme-specific presentation components live in `src/features/graphic-realism/`:

- `GraphicRealismDashboard` composes the masthead, roster, local player,
  encounter summary and telemetry from the same `OverlayViewModel` used by the
  Standard dashboard.
- `GRCompactOverlay` is the alternative in-game surface. It receives the same
  props and callbacks as `CompactOverlay`.
- `GRTelemetry` wraps the existing `DpsTrendChart` with the `telemetry`
  presentation. `buildDpsChartOption` changes only visual parameters (grid,
  axis lines, fill opacity, line weight); series data and all rolling-window
  math are unchanged.

Readout components live in `src/features/readout/` (`ReadoutDashboard`,
`ReadoutOverlay`) and use `src/theme/readout.css` plus the CEF-safe
`readout-overlay.css`. It puts the DPS trend first with quiet rows and a single
accent; simulation controls sit in the page flow.

Cockpit components live in `src/features/cockpit/` (`CockpitDashboard`,
`CockpitOverlay`) and use `src/theme/cockpit.css` plus the CEF-safe
`cockpit-overlay.css`. The dashboard shows a large personal DPS readout, the
DPS trend and a narrow ladder; the overlay is a DPS ladder with neutral bars, a
job-colour edge and the local player pinned.

No parser, combat calculation, store data flow, or OverlayPlugin integration is
duplicated or modified for any presentation.

## Directory map

```text
src/
  components/          Reusable presentation primitives and job badge
  config/              App-wide limits and constants
  core/
    combat/            ACT parsers, party/encounter calculations, pull history
    events/            Bounded buffer, LogLine parser, effect decoder, pull event log
    models/            Framework-free domain types and job metadata
  features/
    compact/           Compact header, party rows, footer, overlay settings
    diagnostics/       Diagnostics sheet, death recap and status uptime sections
    graphic-realism/   Alternative dashboard + compact overlay presentation
    readout/           Chart-led dashboard + quiet-row compact overlay
    cockpit/           DPS-ladder dashboard + compact overlay
    overlay/           Dashboard header, roster, focus, totals, trend, dock
    settings/          Dashboard settings sheet and cross-window sync
  integrations/
    overlayplugin/     The only place that knows OverlayPlugin exists
  lib/                 Formatting, colors, clipboard, ids, helpers, lazy ECharts
  mocks/
    fixtures/          Synthetic encounter definitions
    simulation/        Simulation engine and CombatSource implementation
  overlay/             Compact overlay entry point, page composition, plain CSS
  services/            Session controller and source resolution
  store/               Zustand combat and persisted settings stores
  theme/               Visual mode provider, tokens, GR/readout stylesheets
tests/
  components/          Testing Library component tests
  core/                Parsers, buffers, view models
  e2e/                 Playwright dashboard and compact overlay tests
  integrations/        Normalization and adapter tests
  lib/                 Page-link parameter preservation
  services/            Source-resolution tests
  simulation/          Determinism and control tests
  store/               Buffer bounds and state transitions
```

## Runtime flow

1. `index.html` mounts `App`; `overlay.html` mounts `OverlayApp`.
2. Each surface calls `sessionController.start()` once in an effect.
3. The controller asks `resolveSourceMode` for a source:
   - `?mode=live|simulation` wins.
   - Otherwise an explicit saved preference wins.
   - Otherwise OverlayPlugin detection decides.
   - Otherwise simulation is used.
4. The controller activates a source and subscribes to its `DomainEvent` stream.
5. Every event is applied to `combatStore`.
6. `useOverlayViewModel` resolves whether to show live or last-completed stats,
   then derives `EncounterViewModel` and `PartyViewModel` with pure functions and
   memoizes them.
7. Each surface renders only from computed props and its own presentation
   preferences.

StrictMode can mount, unmount, and remount the shell in development. The
controller is a module singleton and uses a generation counter so events from a
torn-down source cannot mutate the new session.

## Source contract

```ts
interface CombatSource {
  readonly kind: "live" | "simulation";
  readonly simulationControls?: SimulationControls;
  start(): Promise<void>;
  stop(): void;
  subscribe(listener: (event: DomainEvent) => void): () => void;
}
```

`DomainEvent` variants:

- `snapshot` — normalized CombatData state.
- `party` — authoritative party roster.
- `zone` — zone change.
- `primary-player` — local character identity.
- `log-line` — normalized diagnostic combat event.
- `connection` — transport/status health.
- `simulation` — phase, elapsed time, speed, and next pull.
- `warning` — validation or processing failure.

## Live adapter behavior

`OverlayPluginAdapter`:

1. Detects transport via `?OVERLAY_WS=` or `window.OverlayPluginApi`.
2. Reports `unavailable` if neither exists, without throwing.
3. Loads the official `common.min.js` if the API is not already on `window`.
   The loader is idempotent, times out, removes failed script tags, and can be
   redirected with `VITE_OVERLAYPLUGIN_COMMON_URL`.
4. Registers five listeners: `CombatData`, `LogLine`, `ChangeZone`,
   `ChangePrimaryPlayer`, `PartyChanged`.
5. Calls `startOverlayEvents()` (again later if a heartbeat succeeds but no
   event arrived for over 5 s; `common.js` does not replay the subscription
   after a WebSocket reconnect).
6. Validates every payload with Zod. Invalid payloads become `warning` events and
   never crash the stream.
7. Normalizes valid payloads into domain events.
8. Runs a `getVersion` heartbeat every 10 seconds with a 4-second timeout. Two
   consecutive failures mark the source `stale`; four mark it `disconnected`.
   A recent event stream suppresses heartbeat downgrades because an unsupported
   heartbeat handler is less reliable than actual data.
9. Removes every listener and timer on `stop()`.

`common.js` reconnects WebSockets internally and exposes no disconnect callback,
which is why health is inferred from events plus heartbeat rather than socket
state.

## Encounter identity

ACT CombatData is a latest-state snapshot, not a delta. A new encounter is
inferred in `src/integrations/overlayplugin/encounterIdentity.ts` when any of
these is true:

- the encounter title changed,
- `isActive` changed from `false` to `true`,
- the reported duration dropped by more than one second,
- cumulative encounter damage dropped by more than half,
- the zone name changed,
- log line 260 reported ACT combat turning on since the previous snapshot,
- a line 33 wipe (`4000000F`, pre-6.2 `40000010`; cactbot's
  `commonNetRegex.wipe`) arrived since the last split and cumulative damage
  rose again (the post-wipe snapshots of the failed pull stay in it).

Lines 33 and 260 are in `PULL_DIAGNOSTIC_LINE_TYPES`, so both boundary signals
work while the Diagnostics sheet is closed.

The ID (`live-N`) remains stable for the encounter's lifetime. The simulation
uses `fixtureId#runNumber` and is explicit rather than inferred. The damage and
zone signals cover same-title back-to-back pulls where ACT never reports an
inactive snapshot.

If the overlay opens mid-fight, the first CombatData snapshot already contains
ACT's current totals; no replay is required for the roster. Historical log lines
before the overlay loaded are unavailable.

## Calculations

All calculations live in `core/combat` and are covered by tests.

### Party merge

`buildPartyViewModel`:

1. Indexes combatants by case-insensitive name.
2. Uses `PartyChanged` as the authoritative roster when present, excluding
   `inParty === false`; this prevents pets and summons from appearing as members.
3. Recovers job-bearing combatants that are missing from a stale roster when the
   roster has at least two members. This prevents ACT from silently dropping a
   player while still excluding jobless pets and summons.
4. Always includes the local player if identity is known.
5. Falls back to combatant names when no roster exists.
6. Maps ACT's local-player `YOU` combatant entry onto the primary-player row.
7. Merges job data: combat snapshot job first, roster job second.
8. Prefers source DPS/HPS; derives a rate from damage/healing and duration only
   when both are available.
9. Carries critical-hit, direct-hit, critical-direct-hit, and max-hit fields used
   by the compact stat table.
10. Derives damage/healing share only when the source omits it and totals exist.
11. Computes bar width relative to the top damage dealer.
12. Sorts by damage, then DPS, then name. Rows without damage sort last.
13. Resolves the local-player view from the same merged row.
14. Uses the shared FFLogs job color to tint each row's relative-damage bar;
    unknown jobs fall back to the active theme accent. Bar alpha is computed with
    `hexToRgba` for compatibility with OverlayPlugin's CEF 95.

### Encounter summary

`buildEncounterSummary`:

- Uses reported totals, or sums combatants only if every combatant has a value.
- Derives raid DPS/HPS from totals and duration only when both exist.
- Uses reported deaths, or sums combatant deaths only if all are present.
- Never substitutes zero for missing data.

### DPS history

`buildDpsPoint` requires a positive duration and at least one available metric.
It captures raid DPS and, when the local player is identified, personal DPS from
that combatant's encounter DPS (or damage divided by duration). It also stores
cumulative raid and personal damage, which power the rolling-chart mode. Missing
metrics remain `undefined`.

The chart supports two calculations:

- **Total** — the reported cumulative encounter DPS at each snapshot.
- **Current** — damage delta over a trailing five-second window, divided by the
  actual elapsed time in that window. Points before a full window exists are
  rendered as gaps. The same calculation is applied to every prior-pull line.

Each point also retains a compact `members` array with each job-bearing
combatant's name, job, DPS, and cumulative damage. When the Raid metric is active,
the card exposes a **Combined / Members** scope control. Members renders one
job-colored line per member for the displayed pull using the same Total or Current
calculation; prior pulls are hidden in that view to avoid dozens of overlapping
lines. The member union is collected across points so a member who leaves keeps
their earlier line. Jobless pets and summons are excluded.

The store only appends strictly increasing elapsed timestamps, resets the current
series on encounter change, and caps it at 1500 points. Series math lives in
`core/combat/dpsSeries.ts`; `features/overlay/useDpsTrend.ts` is the shared hook.
The chart animates only on metric/mode/scope change and caches CSS colors per theme. The chart renders an empty
state until at least two real points exist for the selected metric and mode.

When ACT has already reset the live series between pulls, `buildTrendDisplay`
substitutes the latest archived pull's points. This keeps the chart reviewable
after an encounter ends; the card labels it as the latest pull.

### Pull comparison history

On combat end or an encounter-ID change, the current series is archived into
`pastPulls`:

- at least two usable points and three seconds are required,
- entries are deduplicated by encounter ID,
- at most 40 pulls are retained in memory,
- the newest ten matching pulls are drawn beneath the active pull, with opacity
  decreasing for older entries,
- pulls are matched by case-insensitive encounter title, so different bosses or
  encounters do not mix,
- the active encounter is always excluded from the grey comparison lines.

Personal and raid DPS are both stored per point, so switching the chart metric
does not require re-fetching data. The chart option is a pure function of the
active points, matching prior pulls, metric, and theme colors. Previous series
use grey with opacity increasing by recency; the active series alone uses the
theme accent and area fill.

History survives source reconnects in the same tab and is cleared when changing
data sources or simulation scenarios. `src/store/pullHistoryStorage.ts` saves the
newest 11 live pulls to `localStorage` whenever `pastPulls` changes while the
source is live (a store subscription), validates them with Zod on load, and the
session controller restores them when a live source starts fresh. Restored pulls
get `saved-<completedAt>-<n>` IDs because live IDs restart at `live-1`. Open
windows are not synced.

### Completed pull display

ACT can clear an encounter and reduce `PartyChanged` to the local player as soon
as combat ends. Blanking the overlay there makes between-pull review impossible,
so the store keeps a single `lastCompletedPull` archive containing the final
snapshot and the party roster active at completion.

`selectPullDisplay` chooses the archive while the live snapshot is not active and
switches back to live data on the first active snapshot of the next pull. The
archive prefers the fuller of the final two snapshots, so a one-player or empty
post-combat payload cannot overwrite the real party result. The archive uses the
roster recorded with the previous snapshot, so a `PartyChanged` roster arriving
between pulls (for example while instancing into a new duty) cannot replace the
completed pull's party. This is independent
of the chart archive in `pastPulls`; the chart can still fall back to its latest
series while the stat table shows the same completed pull.

## State

### `combatStore`

Ephemeral, non-persisted state:

- latest snapshot and its roster at the time of that snapshot, plus the live roster,
- connection and simulation state,
- bounded log events (300), warnings (50), DPS history (1500),
- retained completed pulls (40; newest ten used for comparison),
- the final completed-pull snapshot and roster shown between pulls,
- counters for diagnostics.

The raw payload is retained only on the latest snapshot. Archived pulls drop
per-member series data except the newest. `logCaptureEnabled` is true only while
the Diagnostics sheet is open; the adapter's `shouldCaptureLogDetails` reads it.
Otherwise only `PULL_DIAGNOSTIC_LINE_TYPES` (20/21/22/24/25/26/30/33/260) are parsed
and only player-involved events (`isPullDiagnosticEvent`) are emitted.

`pullEventLog` (a mutable `PullEventLog` exported by the store, outside Zustand
state) keeps those events for the current and previous pull, 20,000 each, without
raw lines. A pull starts on the line 260 ACT-combat rising edge or the first
active snapshot of a new encounter; announcements within 10 s are merged.
`features/diagnostics/usePullLogViews.ts` (`useDeathRecaps`, `useAuraUptime`)
re-reads it on a 1 s tick and recomputes `core/combat/deathRecap.ts` /
`core/combat/auraUptime.ts` only when `revision` changed, so raid-rate lines
never re-render React or copy arrays. `useTimelineMarkers` does the same for
`core/combat/timelineMarkers.ts` (deaths, allowlisted two-minute raid buffs, enemy casts of
3 s or longer, line 33 wipe/victory). The dashboard `DpsTrendChart` draws them
as an ECharts `markLine` series with an `sr-only` text list; raid buffs (which
carry `status` and `durationMs`) instead become lanes in a second grid below
the plot that shares the x range (`buildRaidBuffLanes`, icons from
`features/overlay/raidBuffIcons.ts`); the compact
overlay passes `surface="overlay"` and neither ticks nor draws them.
`useOverlayViewModel` does not subscribe to logs/warnings/counters/history;
`useDashboardViewModel` serves the dashboard. Diagnostics content mounts only
while open. `core/combat/statusView.ts` is the single source for connection,
combat, and source labels and empty-roster messages (stale reads "No live
data"). `components/ui/useModalBehavior.ts` gives both settings sheets Escape,
scroll lock, focus restore, and a Tab focus trap. GR/Readout presentations, the
compact settings sheet, and the simulation are lazy-loaded.

### `settingsStore`

Persisted to `localStorage` under `ffxiv-combat-companion:settings`:

- theme (`abyss`, `nebula`, `frost`),
- dashboard layout (`compact`, `expanded`),
- source preference (`auto`, `live`, `simulation`),
- dashboard statistic toggles and compact overlay toggles
  (`overlayShowShare`, `overlayShowBars`, `overlayShowFooter`),
- compact overlay typeface (`overlayFont`), text-size scale
  (`overlayTextSize`), and row density (`overlayDensity`),
- compact overlay opacity percentages (`overlayBackgroundOpacity`,
  `overlayBarOpacity`, `overlayChromeOpacity`),
- Standard overlay split view: `overlayView` (`table` | `split`),
  `overlaySplitNames` (`full` | `short` | `initials` | `hidden`), and the chart
  controls `overlayTrendMetric`, `overlayTrendMode`, `overlayTrendScope`,
- simulation scenario and speed.

A small inline script in both HTML files applies the saved theme, overlay font,
text size, and row density before React mounts to avoid a palette or layout flash.
Same-origin dashboard/overlay windows rehydrate on `storage` events through
`useSettingsSync`.

## Error handling

- Zod failures and normalization failures emit warnings and preserve the raw
  payload in diagnostics. They do not stop the stream.
- `common.js` load failures report `unavailable` with an actionable message.
- Listener and source cleanup failures are logged, not silently swallowed.
- Unexpected errors inside domain listeners are caught per listener so one
  consumer cannot break others.
- The UI renders explicit empty states for loading, waiting, unavailable, stale,
  disconnected, and simulation modes.

## Extensibility

- **Backend:** implement `CombatSource` over a WebSocket and swap it in
  `CombatSessionController`; the store and UI remain unchanged. Persist the
  normalized models as-is.
- **New OverlayPlugin events:** add a Zod schema, raw type, normalization
  function, domain event variant, store handling, and tests. Keep registration in
  `OVERLAY_EVENT_NAMES`.
- **New log line types:** extend `parseKnownLine` and add fixture-based tests.
  Never decode ambiguous fields without a source-of-truth layout.
- **New metrics:** add a pure calculation in `core/combat`, test it, then expose
  it through the view model. Components must not compute.
- **New themes:** add CSS variable values under a new `data-theme` and a
  `ThemeId` entry. No component changes should be necessary.
- **New surfaces:** add an HTML entry to `build.rolldownOptions.input`, mount the
  shared stores/controller in its entry module, and compose existing view-model
  hooks. Keep OverlayPlugin access out of the new components.
- **Persistent pull comparison:** `pastPulls` is saved locally today; a backend
  endpoint could replace `pullHistoryStorage.ts`. The chart only needs the `PullHistoryEntry[]` shape,
  so rendering and selection code can remain unchanged.

## Testing strategy

- **Unit:** parsers, bounded buffer, state transitions, source resolution, pull
  archiving/selection, and pure chart-option construction.
- **Integration:** Zod normalization against representative ACT payloads;
  adapter behavior with a mocked OverlayPlugin API, including malformed events,
  heartbeat degradation, and cleanup.
- **Simulation:** determinism across runs and speeds, pause/resume, scripted
  death, completion phase, and source labelling.
- **Component:** dashboard roster rendering, placeholder policy, optional
  columns, header states, local-player focus; compact panel rows, footer,
  simulation controls, and column hiding.
- **End-to-end:** Playwright tests for dashboard rendering, runtime duration
  progression, settings/theme changes, diagnostics, compact overlay size and
  transparency, overlay column settings, font/text-size/density controls,
  independent opacity changes, CEF open-in-browser with dashboard URL copy fallback, cross-window
  theme sync, and pull-comparison history on the dashboard chart.

## Security and privacy

- No game client interaction; only the public OverlayPlugin event stream.
- No network uploads. Raw payloads and diagnostics stay in memory.
- `common.min.js` is the only third-party runtime script and is loaded from an
  official URL by default. It can be vendored for offline overlays.
- Persisted settings contain display preferences only.
