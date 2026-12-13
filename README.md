# FFXIV Combat Companion

A modern combat overlay and fight-analysis companion for Final Fantasy XIV,
built around ACT and OverlayPlugin. It ships as two surfaces that can run at the
same time:

- **`overlay.html`** — a compact, transparent in-game overlay for the FFXIV
  window.
- **`index.html`** — a detailed dashboard for a second monitor.

**Compact in-game overlay (`overlay.html`):**

![Compact overlay](docs/assets/overlay-compact.png)

**Detailed dashboard (`index.html`):**

![Dashboard](docs/assets/overlay-simulation.png)

> **Status:** both surfaces, live OverlayPlugin integration, four visual
> presentations, and the deterministic simulation are implemented and tested.
> The live adapter passed a mocked OverlayPlugin API and a real ACT WebSocket
> session on 2026-11-27 (in-game CEF and headless compact overlay matched with
> zero protocol warnings). The direct `window.OverlayPluginApi` transport was
> confirmed in-game on 2026-12-05; other ACT versions are unchecked. Screenshots use synthetic
> data.

## What it does

### Compact overlay

- Responsive transparent panel that fills the OverlayPlugin window; the browser
  preview uses a wide table card.
- Encounter title, duration, combat state, and a small connection indicator.
- Party rows with job, name, damage share, DPS, critical-hit rate, direct-hit
  rate, critical-direct-hit rate (`!!!`), max-hit ability and damage, and deaths.
  Job and name are left-anchored; every metric column is right-anchored so the
  table stays predictable while the overlay window is resized.
- Damage bars tinted with each member's FFLogs job color, with the theme accent
  used for unknown jobs.
- White numeric values with a dark text shadow for legibility over colored bars.
- Compact raid-DPS footer.
- Keeps the just-completed pull's party statistics on screen after combat ends,
  until ACT reports an active snapshot for the next pull. A new party roster
  received while instancing does not change the view before that point.
- **Dungeon run totals** (on by default; a setting in both settings sheets): in
  a dungeon, identified from bundled game data by zone ID, the stats add up
  every pull since you entered, titled "Run total · N pulls". DPS is recomputed
  over combat time only; crit/direct-hit rates show `—` because they cannot be
  combined across pulls. The DPS trend chart still shows single pulls. While in
  a dungeon, a header button (Σ / crosshair) flips between the run total and
  the latest pull's full detail.
- Typeface options (Segoe UI, Bahnschrift, Consolas), four text-size presets, and
  three row-density presets; **Large** text with **Compact** rows is the default
  for high-resolution displays.
- Independent opacity controls for the panel background, damage bars (default
  65%), and header/footer shading.
- Progressive column hiding at narrow widths, a marked local-player row, and a
  rank column (Readout and Graphic Realism; not the Standard overlay).
- **Split view** (Standard only): the header button swaps the stat table for a
  slim ladder (job icon, optionally abbreviated name, DPS) beside the
  dashboard's DPS line chart, with the same Personal/Raid, Total/Current and
  Combined/Members controls and prior-pull comparison. Names can be full,
  abbreviated ("Aria V."), initials, or hidden. Below 480 px the chart stacks
  under the ladder.
- Simulation controls and an amber **Sim** label when synthetic data is active.
- Its own settings sheet for theme, typeface, text size, row density, opacity,
  damage-share visibility, damage bars, footer, and data source.
- Transparent document background when loaded inside OverlayPlugin.

![Overlay opacity and appearance settings](docs/assets/overlay-opacity-settings.png)

### Detailed dashboard

- Connects to ACT through OverlayPlugin's official `common.min.js` API.
- Shows encounter title, zone, duration, combat state, and connection health.
- Lists the party sorted by damage, with job, DPS, damage share, CH/DH/`!!!`,
  max hit, deaths, and job-tinted damage bars (Standard view; no HPS). Limit Break appears as its
  own row when ACT reports damage for it.
- Shows personal DPS and encounter contribution in a side panel.
- Supports compact and expanded layouts, three themes, and configurable columns.
- Plots a DPS trend that toggles between personal and raid DPS, with up to ten
  earlier pulls of the same encounter drawn as low-opacity grey comparison lines.
- Saves the most recent live pulls in the browser's local storage so a reload
  keeps the comparison chart, and lets you clear it explicitly. Simulated pulls
  are never saved.
- When a pull ends and ACT resets the live series, the chart falls back to the
  latest completed pull so it remains reviewable between attempts.
- Retention covers the full party table as well: the final snapshot and roster are
  archived so ACT's post-combat empty data does not blank the overlay before the
  next pull starts.
- Ships a deterministic 8-player / 4-player simulation with burst windows,
  a scripted death and revive, speed controls, and clear simulation labelling.
- Keeps a bounded diagnostics view of warnings, recent log lines, and the raw
  CombatData payload.
- Death recap (Diagnostics sheet): for each party death in this or the previous
  pull, the last hits and heals within 10 s (crit/direct hit, ACT's sampled HP)
  and the statuses the player had.
- Status uptime (Diagnostics sheet): for each party member, the share of this
  or the previous pull each status was up, merged across sources, with enemy
  debuffs marked. Built from lines 26/30 without game data, so every status is
  listed; statuses gained before the pull and never removed are not seen.
- Timeline markers on the dashboard DPS trend for the current pull: party
  deaths (solid red), enemy casts of 3 s or longer, and wipe/victory. Hover a
  line for its label.
- Raid buff alignment lanes below the dashboard DPS trend: one lane per
  player's two-minute buff (Battle Litany, Brotherhood, Searing Light,
  Technical Finish, Chain Stratagem and the like, plus Black Mage's Ley Lines), labelled with the in-game
  status icon, with a bar for each window it was up. Songs, heals and
  mitigation are left out. Hovering the chart lists the buffs up at that
  moment. The compact overlay shows neither markers nor lanes.
- Uses explicit placeholders (`—`) whenever a source has not reported a value.

Both surfaces share the same combat sources, normalization, store, and
view-model calculations. They can connect to ACT independently, and display
settings sync between same-origin browser windows.

### Pull-to-pull DPS comparison

The dashboard's DPS trend starts on personal DPS and can switch to raid DPS. It
also toggles between **Total** (fight-to-date average DPS) and **Current** (the
damage rate over a rolling five-second window). When **Raid** is selected, a third
control switches between **Combined** and **Members**; Members draws one
job-colored line per party member for the displayed pull. Each completed pull of
the same encounter is retained in memory, and the newest ten are drawn as grey
lines beneath the active pull. Older lines are progressively fainter. Hovering the
chart lists each pull's value at that elapsed time, and a clear button removes the
comparison history, including the saved copy.

![DPS comparison across pulls](docs/assets/overlay-dps-comparison.png)

![Current DPS view](docs/assets/overlay-dps-current.png)

![Individual party member DPS lines](docs/assets/overlay-dps-members.png)

### Between-pull retention

When combat ends, the full party table and encounter totals stay on screen until
the next pull becomes active. ACT can emit an empty encounter or reduce the party
roster to the local player at that moment; the app keeps the richer final snapshot
instead of blanking the overlay.

![Completed pull retained between attempts](docs/assets/overlay-completed-pull.png)

## Visual presentations

Four presentations share one combat state, one set of calculations, and one
ACT/OverlayPlugin integration. Switching only changes how the same data is
drawn:

- **Standard** — the original dashboard and compact overlay appearance. It is
  the default and includes the Abyss, Nebula, and Frost accent palettes.
- **Graphic Realism** — an experimental instrument-style view: graphite
  surfaces, hard-edged geometry, rule-based hierarchy, typographic emphasis,
  restrained color, and a telemetry-style DPS chart.
- **Readout** — a chart-led view with the DPS trend as the main block, a compact
  stats strip, job-tinted hairline damage-share rules, sentence-case labels and
  simulation controls in the page flow instead of a floating dock.
- **Cockpit** — a DPS ladder: one large personal DPS readout and trend chart on
  the dashboard, and a compact overlay of neutral bars with a job-colour edge
  and the local player pinned. Crit, direct-hit and max-hit detail stay out of
  the way.

Switch from the dashboard with **Settings → Appearance → Visual presentation**,
or from the compact overlay with **Settings → Presentation**. The choice is
saved locally and applies immediately to both surfaces; the encounter, selected
player, chart data, and all other settings remain intact. Accent palette choice
is preserved and applies again when Standard is selected.

The Graphic Realism palette comes from a dedicated token module
(`src/theme/graphicRealismTokens.ts`). Its compact overlay uses the same
CEF-safe plain-CSS approach as Standard, and drops secondary metric columns at
narrow overlay widths while keeping names, jobs, DPS, share, and status.

## Quick start

Requirements: Node.js 22.12 or newer and npm.

```bash
npm install
npm run dev
```

Open <http://127.0.0.1:5173/> for the detailed dashboard. Outside of
OverlayPlugin the app defaults to simulation mode, so no ACT installation is
needed to explore the UI.

Open <http://127.0.0.1:5173/overlay.html> for the compact overlay preview. In a
normal browser it shows a backdrop and setup note; inside OverlayPlugin the
background becomes transparent.

Force a mode explicitly:

- `http://127.0.0.1:5173/?mode=simulation` — synthetic dashboard.
- `http://127.0.0.1:5173/overlay.html?mode=simulation` — synthetic overlay.
- `?mode=live` — require ACT/OverlayPlugin on either page.
- Add `&overlay=1` to a page to force transparent, borderless presentation.

## Connecting to ACT

### Quick start (hosted, no build needed)

Every push to `master` is deployed to GitHub Pages. In ACT → Plugins →
OverlayPlugin, create a new overlay (preset **Custom**, type **MiniParse**) and
paste this into its **URL** field:

```text
https://afterburndash.github.io/ffxiv_fancy_parse_overlay/overlay.html
```

The second-monitor dashboard is at
<https://afterburndash.github.io/ffxiv_fancy_parse_overlay/> (open it in a
normal browser with `?OVERLAY_WS=...` appended, as in step 6 below). Then
continue from step 4 below.

### Running it yourself

1. Install ACT with the OverlayPlugin addon.
2. Build or run the app:

   ```bash
   npm run build
   npm run preview
   ```

3. Create a new overlay in ACT → Plugins → OverlayPlugin using either:
   - the hosted URL
     `https://afterburndash.github.io/ffxiv_fancy_parse_overlay/overlay.html`
     (no local server needed),
   - the compact preview URL `http://127.0.0.1:4173/overlay.html` (works with
     both WebSocket and CEF transports), or
   - another HTTP URL serving `dist/overlay.html`.
     Keep `npm run preview` running while using the preview URL. Chromium blocks
     ES-module imports from `file://`, so do not open `dist/*.html` directly.
4. To position or resize the overlay, uncheck **Enable Clickthrough** and
   **Lock Overlay**, drag the overlay, then lock the overlay and re-enable
   clickthrough. The overlay defines no CEF drag region (that callback crashes
   OverlayPlugin on reload), so the whole panel is draggable — grab the header,
   not a slider, when moving it. Clickthrough ignores all mouse input, so it
   must be off while moving the window.
5. OverlayPlugin appends `?OVERLAY_WS=...` for WebSocket overlays. The compact
   overlay detects that automatically. No ACT host or port is hardcoded.
6. Optionally, open the dashboard in a normal browser on a second monitor with
   the WebSocket transport explicitly appended:

   ```text
   http://127.0.0.1:4173/?OVERLAY_WS=ws://127.0.0.1:10501/ws
   ```

   Start OverlayPlugin's WSServer first. A normal browser does not receive
   OverlayPlugin's CEF API injection, so without this parameter the dashboard
   will correctly fall back to simulation mode. Adjust the host/port if your
   OverlayPlugin WebSocket server uses different settings.

   The full dashboard is a modern-browser surface. Do not open it through the
   overlay's embedded CEF browser. When the compact overlay runs in CEF, its
   **Views → Open dashboard in browser** button asks OverlayPlugin
   (`openWebsiteWithWS`) to open the dashboard in your default browser, already
   connected to WSServer — no copy and paste. If WSServer is not running, the
   button copies the dashboard URL instead, ready to paste into Chrome or Edge.
   The copy uses the CEF-compatible `execCommand` path first, then the
   Clipboard API. If both are blocked, the URL field is selected so you can
   press **Ctrl+C**.

7. Start a pull in FFXIV. CombatData arrives once per second while ACT considers
   combat active; silence out of combat is normal.

The compact overlay ships its own plain-CSS bundle so it renders in
OverlayPlugin's current Chromium 95 CEF, which ignores Tailwind 4's cascade
layers and `color-mix()` rules. The dashboard keeps using Tailwind and should be
opened in a current browser.

The compact overlay fills its OverlayPlugin window and resizes with it. Its full
nine-column table is most comfortable around **680–900 px wide**; with the default
Large text and Compact row density, **680 × 400** shows all eight players at once.
In a normal browser, the preview renders the panel with the same table layout.

In the dashboard, the panel icon in the header or Settings → **Compact overlay**
opens the compact page in a new window and preserves the current `mode` and
`OVERLAY_WS` parameters. Inside a browser, theme and column settings sync between
both windows; OverlayPlugin CEF windows use their own local storage.

The shared OverlayPlugin library is loaded from its official CDN on first live
use. If the overlay machine cannot reach it, point `VITE_OVERLAYPLUGIN_COMMON_URL`
at a vendored copy and rebuild:

```bash
VITE_OVERLAYPLUGIN_COMMON_URL=https://your-host/common.min.js npm run build
```

On PowerShell:

```powershell
$env:VITE_OVERLAYPLUGIN_COMMON_URL = 'https://your-host/common.min.js'
npm run build
```

Connection states are surfaced in the header:

| State          | Meaning                                                    |
| -------------- | ---------------------------------------------------------- |
| `loading`      | Loading the OverlayPlugin shared library.                  |
| `waiting`      | Listeners registered; no event or heartbeat yet.           |
| `connected`    | Events or a `getVersion` heartbeat succeeded.              |
| `stale`        | Heartbeats are failing, but recent events existed.         |
| `disconnected` | Repeated heartbeat failures and no recent events.          |
| `unavailable`  | No OverlayPlugin transport, or `common.js` failed to load. |
| `simulation`   | Local synthetic source, not ACT.                           |

## Simulation mode

Simulation is a first-class source, not a screenshot mock. It implements the same
`CombatSource` interface as the live adapter and emits the same normalized domain
events.

- `Gilded Crucible · Raid` — eight players, 5:30 pull, deterministic jitter,
  burst/healing windows, and a death/revive for Nyx Ardent.
- `Gilded Crucible · Light Party` — four players, 3:20 pull.
- `Gilded Crucible · Comparison Drill` — eight players, 0:45 pull. Useful for
  exercise pull-to-pull comparison quickly at higher playback speeds.

The dashboard provides a simulation dock with pause, resume, restart, and
1×/2×/4×/8× speed. The compact overlay exposes pause/restart in its footer. A
simulated pull restarts automatically six seconds after completion. Every
snapshot carries `source: 'simulation'`, and both surfaces show amber simulation
labelling.

## Commands

| Command                    | Purpose                                                             |
| -------------------------- | ------------------------------------------------------------------- |
| `npm run dev`              | Vite dev server on `127.0.0.1:5173`.                                |
| `npm run build`            | Typecheck and build both entry points into `dist/`.                 |
| `npm run preview`          | Serve both built pages on `127.0.0.1:4173`.                         |
| `npm run typecheck`        | TypeScript project build with no emit.                              |
| `npm run lint`             | ESLint over the project.                                            |
| `npm test`                 | Vitest unit, normalization, store, simulation, and component tests. |
| `npm run test:watch`       | Vitest in watch mode.                                               |
| `npm run test:e2e:install` | Install Playwright Chromium once.                                   |
| `npm run test:e2e`         | Playwright smoke tests against the dev server.                      |

## Architecture at a glance

```text
ACT / OverlayPlugin                  Local simulation
        │                                  │
        ▼                                  ▼
OverlayPluginAdapter  ────────┐   SimulationSource
  common.js loading           │     deterministic engine
  Zod validation              │     synthetic log lines
  normalization               │
        └─────────────┬───────┘
                      ▼
             CombatSource boundary
             (normalized domain events)
                      ▼
          CombatSessionController
          lifecycle · source switching · guards
                      ▼
        Zustand combatStore / settingsStore
                      ▼
      Pure view-model functions (core/combat)
              ┌───────┴────────┐
              ▼                ▼
       index.html        overlay.html
       dashboard          compact panel
       second monitor     transparent game overlay
```

React components never call `addOverlayListener`, `callOverlayHandler`, or
`startOverlayEvents`. The integration layer owns all OverlayPlugin specifics.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the full design,
[docs/EVENT_SCHEMA.md](docs/EVENT_SCHEMA.md) for payload contracts, and
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for contributor workflows.

## Data fidelity policy

- Missing or placeholder ACT values become `undefined` and render as `—`.
- Percentages and rates are derived only when the required source values and
  encounter duration/totals exist.
- `encdps`/`enchps` are used for overlay consistency instead of ACT's shorter
  active-time `DPS`/`HPS`.
- Log line types 21/22 are decoded only for damage and heals a party member
  received (death recap). Damage totals and per-player numbers come from ACT's
  CombatData, never from summed log lines.
- Raw payloads stay in memory for diagnostics and are never uploaded.

## Third-party tool policy

This project is a read-only display companion for ACT and OverlayPlugin.

- It does not inject into the game client, modify game memory, automate input,
  or simulate keystrokes.
- It does not provide rotation advice that could be construed as automation.
- It consumes the same public overlay event stream that other community
  overlays use.

Third-party addon and overlay use remains subject to Square Enix's terms and the
user's own risk assessment. This project makes no claim that any third-party tool
is explicitly permitted. Do not add features that cross into automation,
injection, or gameplay modification.

## Known limitations

- The live path was validated over WebSocket against a real ACT session, but the
  direct CEF API transport was confirmed in-game on 2026-12-05; field variance
  across ACT versions is unchecked.
- Encounter boundaries are inferred from CombatData title, `isActive`,
  duration/cumulative-damage resets, and zone changes. Unusual ACT
  configurations may require further heuristics.
- Only a small set of network log lines is decoded (20/21/22/24/25/26/30/33/260),
  and those are used for diagnostics rather than damage attribution.
- No backend, persistence, historical fights, or sharing yet. The architecture
  keeps those behind the `CombatSource` boundary.
- Job icons from an MIT-licensed collection are bundled locally; the art is
  still derived from Square Enix IP and is used at the operator's discretion.
  See `src/assets/job-icons/README.md` for provenance and the license notice.
  Raid buff status icons are game art exported from XIVAPI; see
  `src/assets/status-icons/README.md`.
- ECharts is lazy-loaded and only used for the DPS comparison trend.
- The compact overlay fills its OverlayPlugin window and offers typeface,
  text-size, row-density, and opacity controls. Metric columns use fixed widths;
  at narrow widths optional columns are hidden (Max Hit, Dead, `!!!`, DH, then
  CH) so nothing clips. Per-encounter overlay profiles are not implemented yet.
- ACT numbers with a decimal comma (for example `327394,16`) are not parsed and
  show `—` instead of a wrong value; commas are accepted only as thousands
  separators.
- Live ACT log lines that involve a party member (hits taken, deaths, statuses)
  plus lines 33 and 260 are always parsed and kept in memory for the current and
  previous pull; every other line type only while the Diagnostics sheet is open.
- Theme/column sync between surfaces works for same-origin browser windows.
  OverlayPlugin CEF windows keep independent local settings.
- Pull comparison history keeps the newest 11 live pulls in this browser's local
  storage (never uploaded). Open windows do not sync with each other, and the
  in-game overlay keeps its own copy. History resets when the data source
  changes. Up to ten prior
  pulls are shown, and only pulls with a matching encounter title are compared.
- The production build uses ES modules and must be served over HTTP (for example
  `npm run preview`); opening `dist/*.html` from `file://` is blocked by Chromium.

## Documentation

- [Agent handoff guide](AGENTS.md) — start here when taking over the project.
- [Claude Code context](CLAUDE.md) and [takeover brief](docs/HANDOFF.md) — agent
  entry points.
- [Architecture](docs/ARCHITECTURE.md)
- [Event schema and normalization](docs/EVENT_SCHEMA.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Project status](PROJECT_STATUS.md)
