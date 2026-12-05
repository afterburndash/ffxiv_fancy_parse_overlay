# Claude Takeover Brief

**Prepared:** 2026-11-30 by a documentation handover audit; refreshed 2026-12-05.
**Audience:** an incoming Claude Code session. Read `AGENTS.md` for the
non-negotiable rules and change recipes; this file is the orientation and
evidence layer around it. `CLAUDE.md` at the repo root is the short auto-loaded
summary.

## What you are inheriting

FFXIV Combat Companion is a read-only combat overlay for ACT + OverlayPlugin.
One React 19 / TypeScript / Vite 8 tree builds two independent pages:

| Page           | Purpose                                                                                         |
| -------------- | ----------------------------------------------------------------------------------------------- |
| `index.html`   | Detailed dashboard for a second monitor; ECharts DPS trend, party table, diagnostics, settings. |
| `overlay.html` | Compact transparent panel for the game window; fixed-track stat table and its own CEF-safe CSS. |

Both consume a shared framework-free `core/` domain layer, the same Zustand
stores, and the same `CombatSource` boundary. Live ACT events and a deterministic
simulation emit identical normalized `DomainEvent`s, so every UI path is
testable without ACT. Four visual presentations — Standard, Graphic Realism,
Readout, and Cockpit — swap rendering without duplicating data flow or integration.

The app does not inject into the game, read memory, automate input, modify
gameplay, or upload data. Preserve that boundary.

## Repository state

- Check `git log` / `git status` for commits and working-tree state.
- Untracked items are expected and should be left alone: `IDEA.md` (personal
  project summary), `.impeccable/` and `graphify-out/` (tooling output).
  `dist/`, `node_modules/`, and `test-results/` are ignored build/test output.
- `package.json` still says version `0.4.0` while the roadmap marks later work
  as shipped under v0.5. Treat roadmap labels as milestones, not releases;
  do not bump the package version without user direction.

## Verification

Latest results live in the table in
[PROJECT_STATUS.md](../PROJECT_STATUS.md#verification); rerun the commands
before trusting or updating it.

If e2e fails with `browserType.launch: Executable doesn't exist
at ...\hermes\tools\chromium_headless_shell-1255\...`, the Hermes shell
exports `PLAYWRIGHT_BROWSERS_PATH` pointing at an empty tool cache. Browsers are
installed at `%LOCALAPPDATA%\ms-playwright`; the suite passes when run as:

```bash
PLAYWRIGHT_BROWSERS_PATH="$LOCALAPPDATA/ms-playwright" npm run test:e2e
```

This is a host-environment quirk, not a project defect. On a clean machine,
`npm run test:e2e:install` once, then `npm run test:e2e` normally. If port 4174
is occupied, free it first; the Playwright config starts its own dev server.

## Documented but not independently re-verified here

- **Live ACT validation (2026-11-27):** real WebSocket ACT session; the in-game
  CEF overlay and headless compact overlay rendered identical values at a
  synchronized capture with zero protocol warnings. Evidence is the anonymized
  fixtures in `tests/fixtures/live/` plus normalization/roster-merge tests, not
  a reproducible CI run. Repeating it needs ACT and a live session.
- **Direct CEF transport (2026-12-05):** the compact overlay in OverlayPlugin
  without `OVERLAY_WS` reported transport `cef` (settings-sheet footer) and
  passed pulls, zone change, idle, and overlay reload. Manual check, no
  fixtures. Other ACT versions and field variance remain uncheckable here.
- Screenshots in `docs/assets/` are synthetic-data captures from earlier work.

## In progress / blocked / explicitly out of scope

- Nothing is in progress or blocked.
- Out of scope by design: game injection/memory/input, automation or rotation
  advice, hidden telemetry, full log-line damage attribution (types 21/22 stay
  undecoded), and the Fastify/SQLite/Drizzle backend in `docs/ROADMAP.md`.

## Next steps, in priority order

1. ~~Validate the direct CEF API transport~~ — done 2026-12-05.
2. ~~Persist bounded pull history~~ — newest 11 live pulls saved locally
   (2026-12-05). Open follow-ups: cross-window sync without mixing live
   sessions, and export.
3. **Add overlay scale/width presets** for common game resolutions. Opacity,
   typeface, text size, and row density already exist.
4. **Diagnostics.** Death recap, dashboard timeline markers and status uptime
   shipped 2026-12-05 (always-on party log capture, `pullEventLog`). Open:
   enemy debuff uptime and a real ACT log fixture for lines 21/22/26/30.
   Keep calculations in `core/combat/` with tests. Raid-buff markers come from
   an allowlist of English two-minute buff names (`RAID_BUFFS`).
   The 21/22 effect decode is untested against a live log capture.
5. **Confirm log-line pull detection in-game.** A line 33 wipe (`4000000F` /
   `40000010`) now splits a same-title re-pull once damage rises again
   (`encounterIdentity.ts`). Wipe and re-pull one boss quickly, then check the
   pull history shows two pulls. Unverified against a live log.
6. **Only then** start the local backend described in `docs/ROADMAP.md`.

### Decision points that need the user

- **Bump the package version?** Recommended: defer until the next deliberate
  release; milestone names in the roadmap are already coherent.
- **Untracked scratch items?** Recommended: leave them alone; ask before
  deleting or ignoring them.
- **Which work to start first?** Recommended: overlay scale/width presets.

## Working conventions (full list in `AGENTS.md`)

- Only `src/integrations/overlayplugin/` may call OverlayPlugin APIs; listeners
  must be removed in `stop()`.
- Pure calculations live in `core/combat/` or `core/events/` with tests;
  components render view models.
- Missing values are `undefined` → `—`, never `0`. Prefer `encdps`/`enchps`.
- Validate at the boundary with Zod; malformed payloads become warnings.
- Keep `overlay.css`, `readout-overlay.css` and `cockpit-overlay.css` CEF 95-safe; compute alpha in TS.
- Label simulation everywhere; keep raw payloads in memory and never upload.
- Update `README.md`, `docs/ARCHITECTURE.md`, `docs/EVENT_SCHEMA.md`,
  `docs/DEVELOPMENT.md`, `docs/ROADMAP.md`, `PROJECT_STATUS.md`, `AGENTS.md`,
  and this brief when behavior changes.

## Host notes for this machine

- Terminal is git-bash, not PowerShell; pass `C:/Users/...` paths to native
  programs. Node 26.13.1 / npm 11.20.0; `claude` CLI is on PATH.
- Playwright browser path caveat above. ECharts is lazy-loaded; the compact
  overlay never loads it.
- Both built pages use ES modules: serve `dist/` over HTTP (`npm run preview`);
  `file://` is blocked by Chromium.
- Every push to `master` builds and deploys `dist/` to GitHub Pages
  (`.github/workflows/pages.yml`). Sourcemaps are off (`vite.config.ts`).
