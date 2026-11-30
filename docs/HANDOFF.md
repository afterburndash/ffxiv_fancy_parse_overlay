# Claude Takeover Brief

**Prepared:** 2026-11-30 by a documentation handover audit.
**Audience:** an incoming Claude Code session. Read `AGENTS.md` for the
non-negotiable rules and change recipes; this file is the orientation and
evidence layer around it. `CLAUDE.md` at the repo root is the short auto-loaded
summary.

## What you are inheriting

FFXIV Combat Companion is a read-only combat overlay for ACT + OverlayPlugin.
One React 19 / TypeScript / Vite 8 tree builds two independent pages:

| Page | Purpose |
| --- | --- |
| `index.html` | Detailed dashboard for a second monitor; ECharts DPS trend, party table, diagnostics, settings. |
| `overlay.html` | Compact transparent panel for the game window; fixed-track stat table and its own CEF-safe CSS. |

Both consume a shared framework-free `core/` domain layer, the same Zustand
stores, and the same `CombatSource` boundary. Live ACT events and a deterministic
simulation emit identical normalized `DomainEvent`s, so every UI path is
testable without ACT. Three visual presentations — Standard, Graphic Realism,
and Readout — swap rendering without duplicating data flow or integration.

The app does not inject into the game, read memory, automate input, modify
gameplay, or upload data. Preserve that boundary.

## Repository state (checked 2026-11-30)

- Branch `master`, HEAD `3d0513c`, in sync with `origin/master`. Seven commits:
  baseline, package rename, real ACT fixture, live validation + encounter
  hardening, Graphic Realism, Readout, and Limit Break / roster preservation.
- Before this documentation pass, **no tracked file was modified or staged**.
- Three untracked items exist and were left untouched: `IDEA.md` (personal
  project summary), `.impeccable/` and `graphify-out/` (tooling output).
  `dist/`, `node_modules/`, and `test-results/` are ignored build/test output.
- The handover docs written or edited here are **uncommitted working-tree
  changes**. Do not assume they are in git history; no commit was requested.
- `package.json` still says version `0.4.0` while the roadmap marks later work
  as shipped under v0.5. Treat roadmap labels as milestones, not releases;
  do not bump the package version without user direction.

## Fresh verification (not inherited claims)

Commands were run on Windows with Node 26.13.1 / npm 11.20.0:

| Command | Fresh result |
| --- | --- |
| `npm run lint` | Exit 0, no warnings or errors. |
| `npm run typecheck` | Exit 0, no errors. |
| `npm test` | Exit 0; **28 test files, 202 tests passed**. |
| `npm run test:e2e` | Exit 0; **17 Playwright tests passed** (17.8 s). |
| `npm run build` | Exit 0; both `dist/index.html` and `dist/overlay.html` emitted with shared chunks and a lazy ECharts chunk. |
| `git diff --check` | Exit 0. |

The first e2e attempt failed with `browserType.launch: Executable doesn't exist
at ...\hermes\tools\chromium_headless_shell-1255\...`. Cause: this Hermes shell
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
- The direct `window.OverlayPluginApi` (CEF) transport is covered by mocks only;
  other ACT versions and OverlayPlugin field variance remain uncheckable here.
- Screenshots in `docs/assets/` are synthetic-data captures from earlier work.

## In progress / blocked / explicitly out of scope

- Nothing is in progress or blocked. The working tree holds documentation only.
- No commit, push, version bump, or `.gitignore` change has been made.
- Out of scope by design: game injection/memory/input, automation or rotation
  advice, hidden telemetry, full log-line damage attribution (types 21/22 stay
  undecoded), and the Fastify/SQLite/Drizzle backend in `docs/ROADMAP.md`.

## Next steps, in priority order

1. **Validate the direct CEF API transport in a real OverlayPlugin install.**
   WebSocket has real-session evidence; CEF has mocks only. This is the last
   live-integration confidence gap.
2. **Persist bounded pull history** with explicit delete controls, sharing it
   between dashboard windows without mixing live sessions (`pastPulls` is
   currently in-memory, 40 retained / 10 displayed).
3. **Add overlay scale/width presets** for common game resolutions. Opacity,
   typeface, text size, and row density already exist.
4. **Improve diagnostics** (death recap, aura uptime, encounter timeline) only
   after the above; keep new calculations in `core/combat/` with tests.
5. **Consider optional log-line pull detection** for same-title pulls with no
   duration or damage reset. `encounterIdentity.ts` owns boundary rules today.
6. **Only then** start the local backend described in `docs/ROADMAP.md`.

### Decision points that need the user

- **Commit these handover docs?** Recommended: yes, once the user asks; do not
  commit unprompted. State in the commit that the 2026-11-30 verification was
  rerun, and use `git diff --check` before staging.
- **Bump the package version?** Recommended: defer until the next deliberate
  release; milestone names in the roadmap are already coherent.
- **Untracked scratch items?** Recommended: leave them alone; ask before
  deleting or ignoring them.
- **Which work to start first?** Recommended: CEF transport validation, since
  it closes a real evidence gap before new features.

## Working conventions (full list in `AGENTS.md`)

- Only `src/integrations/overlayplugin/` may call OverlayPlugin APIs; listeners
  must be removed in `stop()`.
- Pure calculations live in `core/combat/` or `core/events/` with tests;
  components render view models.
- Missing values are `undefined` → `—`, never `0`. Prefer `encdps`/`enchps`.
- Validate at the boundary with Zod; malformed payloads become warnings.
- Keep `overlay.css` and `readout-overlay.css` CEF 95-safe; compute alpha in TS.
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
