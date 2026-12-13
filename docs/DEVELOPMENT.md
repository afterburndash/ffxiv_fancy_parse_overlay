# Development Guide

For the current project state, takeover checklist, and file map, see
[AGENTS.md](../AGENTS.md). For a Claude takeover brief, see [HANDOFF.md](HANDOFF.md).

## Prerequisites

- Node.js **22.12+** (developed on Node 26).
- npm 11+.
- Optional: ACT with OverlayPlugin for live testing.
- Optional: Playwright Chromium for end-to-end tests.

## Install and run

```bash
npm install
npm run dev
```

The dev server binds to `127.0.0.1:5173` and serves two entry points from the
same source tree. Without an OverlayPlugin transport both start in simulation
mode.

Useful URLs:

- `/` — detailed dashboard.
- `/overlay.html` — compact overlay preview.
- `/?mode=simulation` / `/overlay.html?mode=simulation` — force synthetic data.
- `/?mode=live` / `/overlay.html?mode=live` — force the live adapter.
- Append `&overlay=1` to force transparent overlay presentation without an ACT
  transport.

`overlay.html?mode=simulation` is the best local preview of the in-game panel:
it keeps a visible backdrop and shows the recommended OverlayPlugin setup.

## Scripts

```bash
npm run dev          # Vite dev server
npm run build        # tsc -b && vite build
npm run preview      # serve dist/ on 127.0.0.1:4173
npm run typecheck    # TypeScript only
npm run lint         # ESLint
npm test             # Vitest once
npm run test:watch   # Vitest watch mode
npm run test:e2e     # Playwright (starts its own dev server on 4174)
npm run test:e2e:install
```

Run `npm run test:e2e:install` once per machine before the first e2e run.

## Conventions

### TypeScript

- Strict mode plus `noUncheckedIndexedAccess`.
- No explicit `any`. Use `unknown` at boundaries and validate with Zod.
- Type-only imports are required (`@typescript-eslint/consistent-type-imports`).
- Unused variables and parameters are errors; prefix intentionally unused
  parameters with `_`.
- Use `undefined` for unavailable data. Do not invent sentinel numbers.
- Prefer pure functions in `core/`; keep React components free of calculations.

### React

- Components receive plain props or use Zustand selectors.
- Never call OverlayPlugin APIs from a component.
- Use `useShallow` when selecting multiple store fields.
- Presentation primitives live in `components/ui`; domain presentation lives in
  `features/`.
- Conditional classes go through `cn()`.
- Animations must respect `prefers-reduced-motion` (the global stylesheet does).

### Styling

- **Dashboard:** Tailwind v4 with CSS variables in `src/index.css`.
- **Compact overlay:** dedicated plain CSS in `src/overlay/overlay.css`. It must
  stay compatible with OverlayPlugin's CEF 95: avoid `@layer`, `color-mix()`,
  `oklch()`, container queries, and other modern-only CSS there. The dashboard
  and overlay use separate stylesheets and theme variables.
- Overlay text scaling is driven by `data-text-size` on `<html>` and the
  `--ol-scale` custom property; font choice is `data-font` plus `--ol-font`.
  Keep new overlay dimensions expressed as `calc(base * var(--ol-scale))` so all
  size presets stay consistent.
- Split view CSS (`.ol-split*`, `.ol-trend*`) is plain CSS with the same
  `--ol-scale` rule. The chart canvas cannot read CSS variables for size, so
  `OVERLAY_TEXT_SCALE` in `src/features/compact/textScale.ts` must match
  `--ol-scale`. Do not use Tailwind classes in anything rendered by the overlay.
- Overlay row density is `data-density` plus `--ol-density`, used only for row
  and job-box height. Do not apply density to font sizes; text size is a separate
  accessibility preference.
- Overlay opacity is applied through `--ol-bg-opacity` on the panel background,
  `--ol-chrome-opacity` for header/footer shading, and the `barOpacity` prop for
  job-colored bars. Settings are stored as 0–100 percentages: background divides
  by 100, chrome is an independent header/footer surface (100% is opaque), and bars are
  passed to the component as a 0–1 multiplier on a gradient from ~2.5% alpha at
  the left to full alpha at the right. A 100% bar (default is 65%) has a fully colored right edge
  even when the panel background is translucent. Keep text opaque and rely on its
  dark shadow for contrast over colored bars.
- The compact stat grid deliberately uses fixed tracks for every metric and a
  single flexible name track. Keep metric text centered in its fixed track and avoid adding
  a second `fr` track, or columns will drift toward the center as the overlay is
  resized.
- Damage bars use job colors from `core/models/jobs`, matching the FFLogs job
  palette. Compute translucent colors with `hexToRgba` from `lib/color.ts` and
  pass them as inline backgrounds; do not use `color-mix()` in the compact
  stylesheet.
- Use theme tokens (`bg-surface`, `text-muted`, `text-accent`) instead of raw
  colors in dashboard components. Overlay components use `--ol-*` variables.
- The three themes are `abyss`, `nebula`, `frost`; set via
  `document.documentElement.dataset.theme`.
- Keep glass, borders, and shadows restrained. Avoid extra HUD decoration.
- Numeric metrics use tabular numerals.
- Verify compact overlay changes in the preview screenshot and, when possible,
  in OverlayPlugin itself.

### Data fidelity

- Preserve raw payloads on the latest snapshot and on warnings.
- Label simulation everywhere it could be mistaken for live data.
- Missing statistics render as `—`, never `0`.
- Document any derived metric next to the function that computes it.
- Do not parse ambiguous log fields on a guess.
- Keep chart calculations in `buildDpsSeries` and `buildMemberDpsSeries`:
  `Total` uses cumulative DPS and `Current` uses a five-second damage delta.
  Do not duplicate the rolling-window math in components.

## Adding an OverlayPlugin event

1. Add the raw shape to `src/integrations/overlayplugin/schemas.ts`.
2. Export its inferred type from `types.ts`.
3. Add a normalization function in `normalize.ts` returning a domain model.
4. Add a variant to `DomainEvent` in `src/core/models/events.ts`.
5. Add the event name to `OVERLAY_EVENT_NAMES` in `events.ts`.
6. Handle the event in `OverlayPluginAdapter.handleRawEvent`.
7. Handle the domain event in `combatStore.applyEvent`.
8. Add normalization and adapter tests.
9. Update `docs/EVENT_SCHEMA.md`.

Do not register listeners outside the adapter, and always remove them in
`stop()`.

## Adding a simulation scenario

1. Create a fixture in `src/mocks/fixtures/encounters/` using
   `SimulatedEncounterFixture`.
2. Include actors, base DPS/HPS, damage taken, actions, burst/healing windows,
   boss casts, and an optional scripted death/revive window.
3. Register it in `src/mocks/fixtures/encounters/index.ts` and add a summary for
   the settings selector.
4. Keep all names and values clearly fictional.
5. Add a determinism or behavior test if the scenario introduces new mechanics.

The engine advances one simulated second at a time at every speed, so results
are deterministic for a fixture and seed regardless of playback speed.

## Testing

### Unit and integration (Vitest)

```bash
npm test
npm run test:watch
```

Configuration lives in `vite.config.ts`:

- `environment: 'jsdom'`
- setup file `tests/setup.ts` (jest-dom, cleanup, ResizeObserver polyfill)
- include pattern `tests/**/*.test.{ts,tsx}`

Test layout:

```text
tests/core/          parsers, buffers, party view models, pull history
tests/features/      pure chart options and view-model integration
tests/integrations/  normalization and adapter behavior
tests/simulation/    determinism, controls, completion
tests/store/         state transitions and bounds
tests/services/      source resolution
tests/lib/           page link parameter preservation
tests/components/    Testing Library rendering
tests/e2e/           Playwright only
```

Guidelines:

- Prefer fixed timestamps and deterministic fixtures over sleeps.
- Use `vi.useFakeTimers()` for heartbeat and simulation tests.
- Mock the OverlayPlugin API as a plain object passed as the adapter `scope`.
- Assert that malformed data produces warnings rather than exceptions.
- Assert placeholders (`undefined`) rather than fabricated zeros.
- Test chart data through `buildDpsChartOption` instead of trying to assert
  canvas pixels in jsdom.
- Use the `Gilded Crucible · Comparison Drill` scenario when exercising
  pull-history behavior; it completes in 45 simulated seconds.

### End-to-end (Playwright)

```bash
npm run test:e2e:install
npm run test:e2e
```

The config starts `npm run dev -- --port 4174 --strictPort` automatically. Tests
cover dashboard rendering, simulation duration progression, theme switching,
diagnostics, compact overlay size/transparency, compact column settings, font
and text-size controls, row density, right-anchored metric columns, independent
opacity controls, CEF open-in-browser with dashboard URL copy fallback, same-origin theme sync between
dashboard and overlay windows, and prior-pull comparison lines using the short
Comparison Drill scenario. Screenshots are captured only on failure by default.

If port 4174 is already owned by another process, stop it before running the
suite. On Windows PowerShell:

```powershell
Get-NetTCPConnection -LocalPort 4174 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

## Building for OverlayPlugin

```bash
npm run build
```

- `base: './'` keeps asset URLs relative, so both `dist/index.html` and
  `dist/overlay.html` can be served from any static path.
- The build has two HTML inputs configured in `vite.config.ts`
  (`build.rolldownOptions.input`): dashboard and overlay. Shared code is emitted
  as common chunks; the overlay entry stays small (about 10 kB; presentations, the compact settings
  sheet, and the simulation are lazy chunks).
- `dist/assets/echarts-*.js` is a lazy chunk fetched only by the dashboard when a
  real DPS trend exists. The compact overlay never loads it.
- Sourcemaps are disabled (`build.sourcemap: false`).
- `.github/workflows/pages.yml` builds on every push to `master` (Node 22,
  `npm ci && npm run build`) and deploys `dist/` to GitHub Pages; it can also
  be run manually (`workflow_dispatch`).

OverlayPlugin options:

1. **WebSocket** — add `http://127.0.0.1:4173/overlay.html` (or the dev server
   equivalent) as the overlay URL. OverlayPlugin appends `?OVERLAY_WS=...`. The
   WebSocket server must be enabled.
2. **CEF** — point at an HTTP URL serving `dist/overlay.html` (or use the preview
   URL). OverlayPlugin injects `window.OverlayPluginApi`. Chromium blocks ES
   module imports from `file://`, so do not open the built HTML directly.
3. **Dashboard** — open
   `http://127.0.0.1:4173/?OVERLAY_WS=ws://127.0.0.1:10501/ws` in a normal
   browser on a second monitor after starting OverlayPlugin's WSServer. A normal
   browser does not get the CEF `window.OverlayPluginApi` injection, so the
   explicit `OVERLAY_WS` parameter is required for live data. Without it, the
   dashboard falls back to simulation.

The compact overlay fills its OverlayPlugin window; the browser preview renders
the same wide table at its natural width. With the default Large text and Compact
row density, a 680 × 400 window shows eight players with all nine columns. The
panel is transparent outside its surface when loaded in OverlayPlugin or with
`?overlay=1`.

To move or resize it, disable **Enable Clickthrough** and **Lock Overlay**, drag
from a non-interactive part of the panel, then lock and re-enable clickthrough.
Clickthrough prevents all mouse interaction, so the overlay cannot be dragged
while it is on.

The app never asks for the ACT host or port. If no transport is detected it
reports `unavailable` and does not crash.

### Vendoring `common.min.js`

By default the app loads:

```text
https://overlayplugin.github.io/OverlayPlugin/assets/shared/common.min.js
```

If the overlay machine is offline or the CDN is blocked, host a copy and set:

```bash
# macOS/Linux
VITE_OVERLAYPLUGIN_COMMON_URL=https://your-host/common.min.js npm run build

# PowerShell
$env:VITE_OVERLAYPLUGIN_COMMON_URL = 'https://your-host/common.min.js'
npm run build
```

The loader is idempotent, uses an 8-second timeout, and removes failed script
tags.

## Troubleshooting

| Symptom                                            | Likely cause                                                                   | Action                                                                                                                                             |
| -------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2E says browser executable is missing             | `PLAYWRIGHT_BROWSERS_PATH` points at an empty cache (e.g. a Hermes tool cache) | Point it at the Playwright cache (`%LOCALAPPDATA%\ms-playwright`) or run `npm run test:e2e:install`.                                               |
| Header shows `Unavailable`                         | No `OVERLAY_WS` and no `OverlayPluginApi`                                      | Open inside OverlayPlugin, or enable its WebSocket server and use `?OVERLAY_WS=ws://127.0.0.1:10501/ws`. `?mode=live` does not create a transport. |
| Dashboard is simulating in a normal browser        | No `OVERLAY_WS` parameter                                                      | Append `?OVERLAY_WS=ws://127.0.0.1:10501/ws` after starting OverlayPlugin's WSServer.                                                              |
| `common.js` failed to load                         | CDN blocked/offline                                                            | Vendor the file and set `VITE_OVERLAYPLUGIN_COMMON_URL`.                                                                                           |
| `Stale` / `Disconnected`                           | ACT closed or overlay transport lost                                           | Check ACT/OverlayPlugin; use Settings → Reconnect source.                                                                                          |
| Party empty but connected                          | Out of combat, ACT not parsing, or no encounter                                | Start a pull; confirm ACT's own parse window shows data.                                                                                           |
| No trend chart                                     | Fewer than two snapshots, or no duration/raid DPS                              | Wait for combat data; check diagnostics for warnings.                                                                                              |
| Theme flashes on load                              | Saved theme not applied early                                                  | Verify the inline theme script in both HTML files was not removed.                                                                                 |
| Chart shows a load error                           | Lazy ECharts chunk blocked                                                     | Combat data still works; allow the asset chunk or rebuild.                                                                                         |
| Compact page shows a backdrop and hint             | Opened in a normal browser, not OverlayPlugin                                  | Expected preview mode. Use overlay.html inside ACT or append `?overlay=1`.                                                                         |
| Compact panel is clipped                           | OverlayPlugin window is narrower than the metric columns                       | Increase the overlay width to roughly 680 px or more with Large text, or reduce text size / hide Damage share.                                     |
| Dashboard/overlay settings do not sync             | Different browser profiles, origins, or a CEF window                           | CEF uses separate local storage; configure each surface, or use same-origin browser windows.                                                       |
| Overlay looks empty over the game                  | Document/panel transparency or theme choice                                    | Confirm the URL is overlay.html and the OverlayPlugin window is not fully transparent.                                                             |
| Overlay shows unstyled serif text                  | An old build loaded only Tailwind CSS into OverlayPlugin's Chromium 95         | Rebuild and reload the overlay. The compact page now has a dedicated plain-CSS stylesheet that works in CEF 95.                                    |
| Full dashboard opened from the overlay is unstyled | It was opened inside OverlayPlugin's embedded CEF browser                      | Use the overlay's **Open dashboard in browser** action (needs WSServer running), or paste the copied URL into Chrome or Edge.                      |
| Dashboard URL copy fails                           | The embedded CEF blocked both clipboard paths                                  | The URL field is selected automatically; press **Ctrl+C** and paste into Chrome or Edge.                                                           |

## Debugging

- Open **Diagnostics** from the header (activity icon).
- Party hits, deaths and statuses are always recorded for death recaps; every
  other ACT log line type is captured only while Diagnostics is open, so open it
  before reproducing an issue.
- Check source, transport, last event/heartbeat, counters, warnings, recent log
  lines, and the latest raw CombatData.
- `Copy diagnostics` writes a JSON summary to the clipboard (not uploaded).
- Console prefixes: `[OverlayPlugin]`, `[Simulation]`, `[Session]`, `[Chart]`,
  `[Diagnostics]`.

## Release checklist

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Then verify:

- simulation starts automatically outside OverlayPlugin on both pages,
- the dashboard Simulation badge and dock are visible,
- the compact overlay fills its OverlayPlugin window and uses a transparent
  background in overlay mode,
- compact column toggles take effect,
- metric column text is centered and row density changes row height,
- font, text-size, and row-density presets apply immediately and persist,
- background, damage-bar, and header/footer opacity change independently and
  persist without reducing text contrast,
- numeric values remain readable over bright job-color bars,
- the overlay's dashboard link copies successfully (or selects the URL) inside
  OverlayPlugin's CEF browser,
- after combat ends, the full party table remains visible until the next pull
  becomes active, including when ACT reduces the roster to the local player,
- a stale `PartyChanged` roster does not drop a job-bearing party member,
- the DPS trend toggles You/Raid, Total/Current, and Combined/Members, and draws
  grey prior pulls after a second pull,
- placeholders appear before the first snapshot,
- settings persist across reload and sync between same-origin windows,
- a live overlay reports the expected transport and connection state,
- no raw payload is transmitted anywhere.
