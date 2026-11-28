# Adjacent FFXIV Fight-Analysis Tools and Integration Constraints

Scope: complementary features worth borrowing for a local ACT/OverlayPlugin combat companion, and what can realistically be computed live versus after a pull. Current as of November 2026. Documented facts are cited; interpretations are explicitly labelled as inferences.

**Critical correction up front:** Wipefest is a *World of Warcraft* tool built on Warcraft Logs. It is not an FFXIV tool and cannot read FFLogs reports. Its value here is as a design template, not as an integration target.

---

## What does Wipefest (wipefest.gg) offer? Verify timeline, mechanic/death analysis, mitigation planning, and its data-source/access model.

### Takeaway
Wipefest is a Warcraft Logs companion for WoW that turns an uploaded report into a filterable timeline of important boss casts, debuffs, raid cooldowns, deaths, and phase markers, plus automatic "insight" summaries. It has no FFXIV support and no documented forward-looking mitigation planner; it analyzes cooldown *usage* after the fact.

### Cited Findings

- **It is WoW-only.** The site describes itself as: "Wipefest helps you progress faster through World of Warcraft raids by providing concise encounter summaries based on data uploaded to Warcraft Logs." — [wipefest.gg](https://www.wipefest.gg/)
- **Timeline contents.** Warcraft Logs' own help article says: "By default, things like important boss casts, debuffs, raid cooldowns, and deaths are shown. This can help you analyze healing cooldowns and precise timings of certain mechanics, or get a quick overview of when people died, when lust was used, etc." — [Archon/Warcraft Logs: How to Improve Your Raid With Wipefest](https://www.archon.gg/wow/articles/help/how-to-improve-your-raid-with-wipefest)
- **Phase analysis is part of the timeline model.** The open-source core's sample output prints an `INSIGHTS` block followed by a `TIMELINE`, and treats `event.config.eventType === 'phase'` as a phase header rather than a normal row. — [Wipefest.Core README](https://github.com/yajinni/Wipefest.Core)
- **Death analysis is a first-class data service.** The core wires in `WarcraftLogsDeathService` alongside `WarcraftLogsCombatEventService` and `FightService`, and the README describes the processing pipeline as "Retrieve combat events and deaths → Process fight events → Process insights." — [Wipefest.Core README](https://github.com/yajinni/Wipefest.Core)
- **Data-source and access model: report code + Warcraft Logs public API key, no upload.** The README configures `baseURL: 'https://www.warcraftlogs.com/v1/'` and says: "This needs to be your Warcraft Logs Public Key which you can get here." It retrieves a report by report code (`reportService.getReport('yxW1hraPm9NfgcDR')`), filters supported fights, loads per-boss event-config files, then processes the fight. — [Wipefest.Core README](https://github.com/yajinni/Wipefest.Core)
- **Feature logic is data-driven per encounter.** Event configs live in a separate repository and are loaded by boss ID (`Wipefest.EventConfigs`); "insight" titles are returned in a markup language that the frontend renders. This is the key architectural idea: encounter-specific event definitions + generic processing engine. — [Wipefest.Core README](https://github.com/yajinni/Wipefest.Core)
- **Licensing caution for code reuse.** The public `Wipefest.Core` repository metadata lists **AGPL-3.0**. If any code is borrowed, AGPL's network-copyleft obligation is much stronger than MIT/Apache. Treat the design, not the code, as the reusable part. — [GitHub API metadata](https://api.github.com/repos/yajinni/Wipefest.Core)
- **Mitigation planning is not documented as a planner.** The documented cooldown feature is display/analysis of raid cooldowns already used in the pull. A separate Wowhead guide summarizes the value as "organize raid cooldowns," but the documented UI is a post-fight timeline/insights view, not a forward plan builder. — [Wowhead: How to Use Wipefest](https://www.wowhead.com/guide/how-to-use-wipefest-6225); [Archon help article](https://www.archon.gg/wow/articles/help/how-to-improve-your-raid-with-wipefest)

### Inferences
- The transferable pattern is: **(1) ingest a completed report, (2) normalize actors/events, (3) run encounter-specific event configs, (4) emit both a chronological timeline and higher-level insights, (5) let users filter by event type.** This maps cleanly onto an FFXIV local-log companion, with ACT lines or FFLogs v2 GraphQL replacing WCL v1.
- Wipefest's model is inherently **post-fight**. It depends on a report that has already been uploaded, so it has no live-callout path and cannot help mid-pull.
- "Mitigation planning" in Wipefest is really **mitigation review**: it shows what cooldowns were pressed and when. A planner that recommends or validates a plan is a different feature and is better borrowed from XIVMitigation/MitPlan/Fightline (below).

### Gaps
- wipefest.gg and the Archon help page were behind Cloudflare bot checks during this research; feature claims rely on the site's meta description, search-result excerpts of the official help article, and the open-source core README rather than a live UI walkthrough.
- I could not verify the current 2026 Wipefest UI beyond the documented timeline/insights model, or confirm 100% that no experimental mitigation-planning feature exists.
- The public Wipefest.Core repo appears to be an old fork (metadata `pushed_at` 2018); it may not reflect current production code.

---

## Which other focused tools offer useful fight-analysis features beyond FFLogs/XIV Analysis?

### Takeaway
The most directly borrowable features are **in-game death recap** (Death Recap), **live mistake/death reporting** (cactbot oopsyraidsy), **pre-authored timeline callouts** (cactbot raidboss), and **mitigation planners with live ACT-log sync** (XIVMitigation, MitPlan, FFXIV Fightline). XIV Analysis remains the benchmark for post-fight rotation/job analysis and is MIT-licensed.

### Cited Findings

- **Death Recap (Dalamud) — instant, in-game death forensics.** "Quickly figure out what killed you or your party members! Shows healing, damage taken, debuffs, buffs and barriers." It is a Dalamud plugin, MIT-licensed, with commits through May 2026. — [Kouzukii/ffxiv-deathrecap](https://github.com/Kouzukii/ffxiv-deathrecap); [GitHub API metadata](https://api.github.com/repos/Kouzukii/ffxiv-deathrecap)
- **cactbot raidboss — timeline + callouts.** "This overlay provides a visual timeline of upcoming events in a fight, as well as text and audio notifications... Text and sound alerts can be based on the fight timeline, or come from log messages." Timelines are static per-fight files in ACT Timeline format with cactbot extensions; triggers are TypeScript files. — [cactbot README](https://github.com/OverlayPlugin/cactbot)
- **cactbot oopsyraidsy — mistake and death reporting.** "This overlay provides mistake tracking and death reporting... When somebody dies, the last thing they took damage from is listed in the log." The README's example, ":skull: Poutine: Iron Chariot (82173/23703)", means the player "most likely died to Iron Chariot, taking 82173 damage and having 23703 health at the time," while warning the HP value "may be slightly out of date by a ~second." — [cactbot README](https://github.com/OverlayPlugin/cactbot)
- **cactbot timelines are not computed from scratch.** The log guide notes: "Timelines still use parsed log lines for syncing (for now)." Timeline files are authored per encounter and synced against cast/ability lines, not derived live from CombatData alone. — [cactbot LogGuide](https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md)
- **XIVMitigation — planner plus live ACT sync.** "XIVMitigation is a free, open Final Fantasy XIV raid mitigation planner. Build cooldown plans... save them as JSON, share them with your static, or publish to the community Hub. Live sessions read ACT logs to auto-scroll the timeline and announce upcoming mechanics in English or French." — [xivmitigation.com](https://xivmitigation.com)
- **MitPlan — timeline-based mitigation planning.** "FFXIV Boss Timeline & Mitigation Planner - Plan your raid mitigation strategies." — [xivmitplan.com](https://www.xivmitplan.com/)
- **FFXIV Fightline — timeline-based cooldown planning.** "Timeline based tool to analyze and plan cooldowns for popular MMO game Final Fantasy 14 online." — [ffxiv-fightline.com](https://www.ffxiv-fightline.com/)
- **XIV Analysis — the rotation-analysis benchmark.** "Automated performance analysis and suggestion platform for Final Fantasy XIV, using data sourced from FF Logs." The parser "orchestrate[s] modules, which read event data and output the final analysis"; module groups are `core` (including job-agnostic modules such as "Don't die"), `jobs/[job]`, and `bosses/[boss]`. — [xivanalysis README](https://github.com/xivanalysis/xivanalysis)
- **XIV Analysis is alive in 2026.** GitHub metadata shows the default branch `dawntrail`, last push 2026-11-08, 400 stars, 211 forks, MIT license. — [GitHub API metadata](https://api.github.com/repos/xivanalysis/xivanalysis)
- **FFLogs itself exposes phase and death-oriented data.** The v2 schema/client exposes `FFLogsFight.phases()`, `last_phase()`, `last_phase_absolute()`, `last_phase_intermission()`, and `deaths` rankings. This is useful for post-fight phase segmentation without writing encounter-specific phase logic. — [fflogsapi API reference](https://fflogsapi.readthedocs.io/en/latest/api.html)
- **FFLogs' uploader became the Archon App in 2026.** "The FFLogs Uploader has been deprecated as of March 10, 2026. You can upgrade your client to the new Archon App"; the app offers "View Post-Pull Analysis" after upload. — [OverlayPlugin ACT setup guide](https://overlayplugin.github.io/docs/setup/)

### Inferences
- cactbot proves that **live timeline callouts do not require live derivation of the timeline**. They require a curated timeline plus reliable sync lines (cast starts, actor control, map effects). Building a timeline automatically from a single pull is a harder, separate problem.
- Death Recap proves that a **rolling pre-death buffer** (last 10–20 seconds of damage, healing, buffs, barriers) is cheap to maintain live and delivers most of the value of a post-fight death recap.
- XIVMitigation demonstrates the ideal hybrid architecture for this project: **plan data is authored/shared separately; the live client only syncs to the plan and announces what is next.**
- XIV Analysis's module/dependency model is a good separation-of-concerns pattern, but its native input is an FFLogs report/fight/actor event stream. Reusing it locally requires an adapter from ACT log lines to its event schema, not just an import.

### Gaps
- XIVMitigation, MitPlan, and Fightline were only available as marketing copy/JS shells during research; their internals, data formats, and exact live-sync mechanisms are not publicly documented in the sources I could reach.
- I found no tool that documents **automatic mitigation recommendation** (as opposed to manual plan building + review). If that exists, it was not discoverable in the sources reviewed.
- FFLogs' own death-analysis help page was Cloudflare-blocked; its exact death-recap UI fields could not be verified from the primary page.

---

## Which ideas can be computed from live ACT/OverlayPlugin CombatData and LogLine, which need a complete fight log, and which need persistence/backend?

### Takeaway
Nearly all **per-event facts** — damage, healing, deaths, buffs/debuffs, casts, positions, mechanic signals — are available live from OverlayPlugin's `LogLine` stream, with `CombatData` as a once-per-second aggregate snapshot. **Final fight summaries, timeline reconstruction, plan adherence, and cross-pull comparisons** need the complete pull. Only sharing, accounts, and community aggregates genuinely need a backend; local persistence (SQLite/JSON) covers personal history.

### Cited Findings

- **CombatData is a 1 Hz snapshot.** "Sent once per second while the player is in combat." — [OverlayPlugin Event Types](https://ngld.github.io/OverlayPlugin/devs/event_types.html)
- **LogLine is per-event and uses network format.** "Emitted for each log line. Uses the network format (each part is separated by a `|`)." Fields are `line` (split parts) and `rawLine`. — [OverlayPlugin Event Types](https://ngld.github.io/OverlayPlugin/devs/event_types.html)
- **The log guide documents the exact primitives needed for live analysis.** Key lines include: `0x14 NetworkStartsCasting`, `0x15/0x16 NetworkAbility/NetworkAOEAbility` (damage, target/caster HP/MP, positions, target count), `0x19 NetworkDeath`, `0x1A NetworkBuff`, `0x1E NetworkBuffRemove`, `0x1B NetworkTargetIcon` (head markers), `0x21 Network6D` (actor control), `0x25 NetworkActionSync` (HP/shield/MP values), `0x27 NetworkUpdateHP`, `0x101 MapEffect`, `0x10A NpcYell`, `0x10B BattleTalk2`, `0x10C Countdown`, `0x10F ActorSetPos`, and `0x111/0x112 ActorControlExtra/ActorControlSelfExtra`. — [cactbot LogGuide](https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md)
- **Encounter boundaries should come from OverlayPlugin, not ACT.** "It is recommended to use OverlayPlugin’s in/out-of-combat detection to split encounters, rather than ACT’s less accurate behavior." — [OverlayPlugin ACT Setup Guide](https://overlayplugin.github.io/docs/setup/)
- **Documented precision caveats.** Cast times can diverge from the log for special boss animations (P8S High Concept is the cited example); at-death HP can be ~1 second stale; entity IDs are only stable within a pull; game log lines (`0x00`) can be delayed and have inconsistent text. — [cactbot LogGuide](https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md); [cactbot README](https://github.com/OverlayPlugin/cactbot)
- **FFLogs is post-fight and quota-metered.** API access uses OAuth 2.0 with "the client credentials flow or the authorization code flow, or the PKCE code flow"; rate limiting "is done on 1-hour cycles"; the default unsubscribed allowance is "3,600 points per hour," with Gold 9,000 and Platinum 18,000. — [FF Logs API Documentation](https://www.fflogs.com/api/docs); [FF Logs Subscriber Benefits](https://www.archon.gg/ffxiv/articles/help/subscriber-benefits)
- **XIV Analysis is MIT-licensed and active.** The repository LICENSE is the standard MIT text ("Permission is hereby granted, free of charge..."), and the project was pushed in November 2026. — [LICENSE](https://raw.githubusercontent.com/xivanalysis/xivanalysis/master/LICENSE); [GitHub API metadata](https://api.github.com/repos/xivanalysis/xivanalysis)

### Inferences

**Live-capable (from `LogLine`/`CombatData`, no external API):**
- Damage/healing/DPS-HPS meters; per-ability and per-player totals.
- Death detection and a rolling death-recap buffer (last N seconds of damage, healing, buffs, barriers).
- Buff/debuff uptime; cooldown and proc tracking; cast starts and interrupts.
- Boss cast timeline display and next-mechanic callouts, *if* a curated timeline/trigger set exists.
- Mechanic signals: head markers, tethers, map effects, NPC yells, battle talk, countdowns, actor control.
- Approximate phase detection from boss HP thresholds and/or actor-control events (fight-specific).
- Partial mitigation coverage: who has which defensive buff when a hit lands.

**Needs the complete fight log (or at least a finalized pull):**
- Full ordered timeline reconstruction ("what actually happened").
- Causal wipe analysis and ranking of avoidable failures.
- Mitigation plan adherence and coverage gaps across the whole fight.
- Fight duration, phase timings, and comparison against a plan or previous pulls.
- Parse percentile/rank and historical comparison against other players.
- Reliable phase segmentation when it depends on end-of-fight context.

**Needs persistence (local DB is enough; backend only for sharing/multi-user):**
- Pull history, trends, best/worst pulls, progression over a raid night.
- Saved mitigation plans and per-fight notes.
- Shareable reports/plan links, accounts, static/community plan hub, aggregate benchmarks.

**Needs an external API:**
- FFLogs report import, rankings, percentiles, character history, phase metadata.
- XIV Analysis results, unless its parser is adapted to local ACT events.
- Any cross-population statistical baseline (e.g., "your damage vs. job median").

**Architecture implication:** ingest `LogLine` into an in-memory event store; maintain a bounded ring buffer for recap; finalize aggregates on encounter end; write finalized pulls and plans to a local DB. Treat FFLogs as an optional post-fight enrichment, never as a live dependency. Treat curated timelines/triggers (cactbot-style) as bundled data, not something generated on the fly.

### Gaps
- No primary source documents OverlayPlugin's maximum event throughput or backpressure behavior; performance at very high log rates must be benchmarked locally.
- "Live mitigation coverage" depends on buff-to-damage attribution rules that are fight- and job-specific; no general public spec was found.
- The exact boundary between "partial live phase detection" and "accurate post-fight phase analysis" varies by encounter and was not standardized in any source reviewed.

---

## What are the practical constraints of the FFLogs API, XIV Analysis code reuse/license, and the Square Enix third-party tool policy?

### Takeaway
FFLogs v2 is OAuth 2.0 GraphQL with a points-per-hour quota and prior approval for commercial use; it is suitable for post-fight import/rankings, not live combat. XIV Analysis is MIT-licensed and reusable with attribution, but is architected around FFLogs report events. Square Enix's official policy prohibits third-party tools outright — including UI modifications that display extra information — so this companion is in the same "technically prohibited, widely used, no safe harbor" category as ACT itself.

### Cited Findings

**FFLogs API**
- "FF Logs uses OAuth 2.0 for API authentication." — [FF Logs API Documentation](https://www.fflogs.com/api/docs)
- "The v2 APIs require access tokens granted one of three possible flows: the client credentials flow or the authorization code flow, or the PKCE code flow." — [FF Logs API Documentation](https://www.fflogs.com/api/docs)
- Rate limiting uses "1-hour cycles, meaning your points are fully reset every hour"; the docs recommend a queue to avoid hitting the limit. — [FF Logs API Documentation](https://articles.fflogs.com/help/API-documentation)
- "The default unsubscribed limit is 3,600 points per hour." Gold is 9,000/hour and Platinum 18,000/hour. — [FF Logs Subscriber Benefits](https://www.archon.gg/ffxiv/articles/help/subscriber-benefits)
- Commercial use needs approval: "if you're building a commercial application (earning revenue through ads, subscriptions, or selling data), you must obtain prior approval." — [FF Logs API Documentation](https://articles.fflogs.com/help/API-documentation)
- The API Terms add: "If your intended usage is commercial, you'll need approval from us by emailing..." — [RPGLogs API Terms of Service](https://www.archon.gg/wow/articles/help/rpg-logs-api-terms-of-service)
- Private reports require user-context auth, not just client credentials: "If you're looking to access private information, you must use fflogsapi in user mode." — [fflogsapi documentation](https://fflogsapi.readthedocs.io/en/latest/get_started.html)
- The FFLogs Uploader was deprecated on March 10, 2026 in favor of the Archon App; uploads still produce FFLogs reports and the app offers post-pull analysis. — [OverlayPlugin ACT Setup Guide](https://overlayplugin.github.io/docs/setup/)

**XIV Analysis license and architecture**
- MIT License, copyright "2018 Saxon Landers & contributors": permission is granted "to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies." The only condition is preserving the copyright/license notice. — [LICENSE](https://raw.githubusercontent.com/xivanalysis/xivanalysis/master/LICENSE)
- "The parser is the meat of xivanalysis. Its primary job is to orchestrate modules, which read event data and output the final analysis." Modules can depend on others and are guaranteed to run after their dependencies. — [xivanalysis README](https://github.com/xivanalysis/xivanalysis)
- Module groups: `core` (job-agnostic, e.g. "Don't die"), `jobs/[job]`, `bosses/[boss]`; boss modules "usually... analyse unique fight mechanics." — [xivanalysis README](https://github.com/xivanalysis/xivanalysis)
- Input is FFLogs: "using data sourced from FF Logs." — [xivanalysis README](https://github.com/xivanalysis/xivanalysis)
- Active development in 2026: default branch `dawntrail`, last push 2026-11-08. — [GitHub API metadata](https://api.github.com/repos/xivanalysis/xivanalysis)

**Square Enix policy**
- Naoki Yoshida, May 2022: "As stated in the terms of service for FINAL FANTASY XIV: **the use of third-party tools is strictly prohibited**. Players who are determined to be using third-party tools will have their accounts suspended, or permanently banned for repeat offenses." — [Lodestone: Regarding Third-party Tools](https://na.finalfantasyxiv.com/lodestone/topics/detail/36c4d699763603fadd2e61482b0c5d56cb2e4547)
- The same post lists investigation priorities, including "**Modification of the UI to display additional information**" and "**Any actions or public statements that promote use of third-party tools**." — [Lodestone](https://na.finalfantasyxiv.com/lodestone/topics/detail/36c4d699763603fadd2e61482b0c5d56cb2e4547)
- The current Prohibited Activities page: "Square Enix strictly prohibits the use of third-party programs or tools as these disrupt the balance of the game." — [FFXIV Prohibited Activities](https://support.na.square-enix.com/faqarticle.php?kid=68216&id=5382&la=1&ret=rule)
- The same page explicitly prohibits: "Modifying, analyzing, integrating, and/or reverse-engineering game software or data" and "Creating, distributing, using, or promoting utilities that interact with the game." — [FFXIV Prohibited Activities](https://support.na.square-enix.com/faqarticle.php?kid=68216&id=5382&la=1&ret=rule)
- Enforcement is acknowledged as incomplete: "it is impossible for us to check what programs are installed on every player’s PC. This is why we cannot identify and reprimand offenders 100% of the time." — [Lodestone](https://na.finalfantasyxiv.com/lodestone/topics/detail/36c4d699763603fadd2e61482b0c5d56cb2e4547)

### Inferences
- **FFLogs API fit:** good for an optional "import this report" / "show my percentile" / "compare to phase timings" feature. It is a poor fit for live data because reports exist only after upload and the quota is points-per-hour. Cache responses aggressively; batch GraphQL queries; never poll per second.
- **Commercial caution:** a free local tool is not automatically "non-commercial" under the API terms if it earns ad/subscription revenue or sells data. Prior approval is the safe path for anything monetized. A personal, non-published tool has the least friction.
- **XIV Analysis reuse:** MIT makes code reuse legally straightforward with attribution. The practical work is an **adapter layer**: ACT network/parsed lines → the event/actor/report model its modules expect. Job modules may also assume FFLogs-specific metadata (report/fight/actor IDs, party composition) that a local log must synthesize. Do not use the xivanalysis name/logo in a way that implies endorsement.
- **cactbot reuse:** cactbot is Apache-2.0 per its README, so timeline/trigger code is reusable with notice; its timeline *data* should be checked separately if redistributed. — [cactbot README](https://github.com/OverlayPlugin/cactbot)
- **Square Enix policy is a product risk, not a technical constraint.** The policy text covers exactly what a combat overlay does ("analyzing... game data", "modification of the UI to display additional information"). ACT/FFLogs are tolerated in practice but have no official safe harbor. Practical mitigations: no automation/inputs, no in-game promotion, no packet spoofing, no memory modification beyond what ACT already does, clear "use at your own risk" disclosure, and avoid monetization/promotion that could raise the profile. Do not describe the tool as "allowed" or "SE-approved."
- **Do not build features that cross into automation** (rotation bots, auto-markers, auto-mitigation execution). Those map directly onto SE's "tools that allow players to more easily complete content" and are the highest enforcement priority.

### Fit Matrix

Consolidates the live/post-fight/backend/external-API classification. "Live possible" means achievable from ACT/OverlayPlugin data during the pull; "Backend required" means a multi-user/shared service, not merely a local database.

| Feature | Live possible | Post-fight only | Backend required | External API required |
|---|---|---|---|---|
| Damage/healing/DPS-HPS meters | **Yes** — `0x15/0x16`, `CombatData` | No | No | No |
| Death recap (rolling pre-death window) | **Yes** — buffer last N seconds, finalize on `0x19`/HP=0 | No (recap can be immediate) | No | No |
| Boss cast timeline / next-mechanic callout | **Yes** — with curated timeline + `0x14` sync | Full timeline reconstruction is post-fight | No (bundle timeline data) | No |
| Mechanic/debuff tracking (markers, tethers, map effects, buffs) | **Yes** — `0x1A/0x1B/0x1E/0x23/0x101` | No | No | No |
| Phase detection/analysis | **Partial** — HP %, actor control | Accurate phase timeline/segmentation | No | Optional FFLogs phase metadata |
| Mitigation coverage (buffs vs. incoming damage) | **Partial** — live buff tracking | Full adherence/coverage report | Plan storage (local or backend) | No |
| Mitigation planning UI | No (planning is pre-fight) | Plan authored/reviewed outside the pull | Backend only for sharing/hub | No |
| Rotation/job analysis (XIV Analysis style) | **Limited** — cooldown/proc tracking | **Yes** — full module analysis | Optional history | FFLogs API for native import; adapter needed for local logs |
| Parse percentile/rank | No | **Yes** | No | **FFLogs API required** |
| Cross-pull trends/progress | No | **Yes** | Local DB sufficient; backend for multi-user | Optional |
| Wipe cause ranking/avoidable-failure analysis | **Partial** — live mistake triggers | **Yes** — ranked causal summary | No | No |
| Shareable report/plan links | No | n/a | **Yes** | No |
| FFLogs report import/enrichment | No | **Yes** | No | **FFLogs API required** |

**Bottom line for the companion:** build the live core around `LogLine` (events) + `CombatData` (1 Hz snapshot), keep a bounded recap buffer, finalize per-pull summaries locally, and treat curated timelines/triggers as bundled data. Add FFLogs only as an optional post-fight enrichment behind OAuth with caching and quota awareness. Reuse XIV Analysis's MIT-licensed module ideas (or code, with attribution) via an adapter, and keep the product clearly separate from automation and in-game promotion given SE's policy.
