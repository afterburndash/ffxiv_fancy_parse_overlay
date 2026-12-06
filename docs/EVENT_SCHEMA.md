# Event Schema and Normalization

For the current handoff state, commands, and change recipes, see
[AGENTS.md](../AGENTS.md). This document defines the data contract; it is updated
whenever a consumed field or normalization rule changes.

This document describes the OverlayPlugin payloads the app consumes, the fields
it trusts, and how they become internal domain models. It is based on the
OverlayPlugin event source and cactbot's network log documentation, not on
guessed ACT output.

## Integration surface

The live source uses only the shared OverlayPlugin API:

```ts
addOverlayListener(event, callback);
removeOverlayListener(event, callback);
callOverlayHandler({ call: "getVersion" });
startOverlayEvents();
```

The library is loaded dynamically when live mode starts. No custom ACT plugin,
socket protocol, or memory reading is involved.

Registered events:

| Event                 | Frequency / trigger             | Purpose                            |
| --------------------- | ------------------------------- | ---------------------------------- |
| `CombatData`          | ~1/s while ACT is in combat     | Encounter and combatant statistics |
| `LogLine`             | Per network log line            | Diagnostic combat events           |
| `ChangeZone`          | Zone transition                 | Zone name/ID                       |
| `ChangePrimaryPlayer` | Login, zoning, character switch | Local player identity              |
| `PartyChanged`        | Party composition changes       | Authoritative roster and jobs      |

## CombatData

### Raw shape

```jsonc
{
  "type": "CombatData",
  "Encounter": {
    "title": "The Gilded Warden",
    "duration": "05:30",
    "DURATION": "330.0",
    "damage": "6800000",
    "encdps": "20606.1",
    "ENCDPS": "20606.1",
    "enchps": "4820.4",
    "ENCHPS": "4820.4",
    "deaths": "1",
    "healed": "1590000",
  },
  "Combatant": {
    "Aria Voss": {
      "name": "Aria Voss",
      "Job": "DRG",
      "encdps": "46500.2",
      "DPS": "47210.9",
      "enchps": "---",
      "damage": "15345066",
      "damage%": "22.5%",
      "healed": "0",
      "healed%": "0%",
      "damagetaken": "138600",
      "deaths": "0",
    },
  },
  "isActive": "true",
}
```

`isActive` is a **string** in OverlayPlugin's source (`"true"` / `"false"`), even
though some community typings describe a boolean. The schema accepts either.

### Encounter mapping

| ACT field                | Normalized field | Notes                                                                                                                   |
| ------------------------ | ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `title`                  | `title`          | Empty/placeholder values become `undefined`.                                                                            |
| `DURATION` or `duration` | `durationMs`     | Seconds or `MM:SS` / `H:MM:SS`; milliseconds internally.                                                                |
| `damage`                 | `totalDamage`    | Numeric strings may contain commas only as thousands separators; decimal-comma values (`327394,16`) become `undefined`. |
| `healed`                 | `totalHealing`   |                                                                                                                         |
| `encdps` / `ENCDPS`      | `raidDps`        | Encounter-wide DPS, preferred for overlay consistency.                                                                  |
| `enchps` / `ENCHPS`      | `raidHps`        |                                                                                                                         |
| `deaths`                 | `deaths`         |                                                                                                                         |
| `isActive`               | `active`         | `"true"`, `"false"`, `1`, `0`, or boolean.                                                                              |

### Combatant mapping

| ACT field                               | Normalized field                        | Notes                                                                             |
| --------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------- |
| `name` or record key                    | `name`                                  | Record key is a fallback.                                                         |
| `Job`                                   | `job`                                   | Three-letter abbreviation normalized to known combat jobs.                        |
| `encdps`, fallback `dps`                | `dps`                                   | Falls back only if `encdps` is absent/unparseable.                                |
| `enchps`                                | `hps`                                   | Not `hps`; encounter HPS is what the UI displays.                                 |
| `damage`                                | `damage`                                |                                                                                   |
| `healed`                                | `healing`                               | ACT's healing field is `healed`.                                                  |
| `damagetaken`                           | `damageTaken`                           |                                                                                   |
| `deaths`                                | `deaths`                                |                                                                                   |
| `Last10DPS` / `Last30DPS` / `Last60DPS` | `last10Dps` / `last30Dps` / `last60Dps` | Trailing-window DPS; shown as `recentDps` ("Last 10s") on the local-player cards. |
| `damage%`                               | `damagePercent`                         | Trailing `%` accepted.                                                            |
| `healed%`                               | `healingPercent`                        |                                                                                   |
| `crithit%`                              | `critRate`                              | Critical-hit rate; trailing `%` accepted.                                         |
| `DirectHitPct`                          | `directHitRate`                         | Direct-hit rate.                                                                  |
| `CritDirectHitPct`                      | `critDirectHitRate`                     | Critical-direct-hit rate (`!!!`).                                                 |
| `maxhit`                                | `maxHitName` + fallback `maxHitAmount`  | Ability name and damage split at the final numeric segment.                       |
| `MAXHIT`                                | `maxHitAmount`                          | Preferred numeric maximum hit when present.                                       |

A combatant named `Limit Break` is kept as a damage row; it is merged into the
party table alongside players but is not counted as a party member. Pets and
summons are not discarded here; the party merge excludes them when a
`PartyChanged` roster is available.

ACT may expose the local player's CombatData entry under the literal key/name
`YOU`, while `PartyChanged` and `ChangePrimaryPlayer` use the real character
name. The party view model maps that `YOU` entry onto the primary-player row.
The compact overlay uses the hit-rate and max-hit fields above; missing values
render as `—`.

The pull-comparison chart captures both metrics from each snapshot: raid DPS from
the Encounter block and personal DPS from the primary player's combatant row
(including the `YOU` alias). Neither series is inferred from `LogLine` data.

Field lookup is case-insensitive because ACT versions vary in casing. The first
exact-key match wins, then the first case-insensitive match.

### Placeholder policy

The following values are treated as unavailable and normalized to `undefined`:

- `---`
- empty or whitespace-only strings
- `N/A`
- non-finite numbers
- values that do not match a plain decimal format

The UI renders these as `—`. It does not substitute `0`, because zero is a real
and different measurement.

## ChangeZone

```jsonc
{
  "type": "ChangeZone",
  "zoneID": 1234,
  "zoneName": "The Aetherial Crucible",
}
```

Mapping:

| Field                       | Normalized           |
| --------------------------- | -------------------- |
| `zoneID` (number or string) | `ZoneInfo.id`        |
| `zoneName` (optional)       | `ZoneInfo.name`      |
| receipt time                | `ZoneInfo.changedAt` |

`ZoneInfo.contentKind` (`dungeon`, `trial`, `raid`, `ultimate`,
`deep-dungeon`) is looked up from `zoneID` in the bundled
`src/core/data/zoneContentKinds.json`, generated from XIVAPI game data
(TerritoryType → ContentFinderCondition → ContentType). Regenerate it after
each patch with `node scripts/generate-zone-content.mjs`; zones missing from the
table stay `undefined`.

OverlayPlugin's developer docs only list `zoneID`, but its current event source
also includes `zoneName`. Both are handled; a missing name is not invented from
an ID table.

## ChangePrimaryPlayer

```jsonc
{
  "type": "ChangePrimaryPlayer",
  "charID": 12345678,
  "charName": "Aria Voss",
}
```

Mapping:

| Field                       | Normalized                         |
| --------------------------- | ---------------------------------- |
| `charID` (number or string) | `PrimaryPlayer.charId` as a string |
| `charName`                  | `PrimaryPlayer.name`               |

The real C# event source sends a numeric `charID`; cactbot's public typings use a
string. Both are accepted.

## PartyChanged

```jsonc
{
  "type": "PartyChanged",
  "party": [
    {
      "id": 1001,
      "name": "Aria Voss",
      "worldId": 79,
      "job": 22,
      "level": 100,
      "inParty": true,
      "partyType": "raid",
    },
  ],
  "partyInfo": {},
}
```

`job` is the raw numeric ClassJob row ID. Supported IDs:

| Role            | IDs                                                             |
| --------------- | --------------------------------------------------------------- |
| Tank            | PLD 19, WAR 21, DRK 32, GNB 37                                  |
| Healer          | WHM 24, SCH 28, AST 33, SGE 40                                  |
| Melee           | MNK 20, DRG 22, NIN 30, SAM 34, RPR 39, VPR 41                  |
| Physical ranged | BRD 23, MCH 31, DNC 38                                          |
| Caster          | BLM 25, SMN 27, RDM 35, BLU 36, PCT 42                          |
| Base classes    | GLA 1, PGL 2, MRD 3, LNC 4, ARC 5, CNJ 6, THM 7, ACN 26, ROG 29 |

Normalization accepts numeric IDs, numeric strings, and abbreviations for
robustness. Unknown jobs become `undefined` and render as an unknown-job badge.

Mapping:

| Raw field   | Normalized                             |
| ----------- | -------------------------------------- |
| `id`        | `PartyMember.id` (string)              |
| `name`      | `PartyMember.name` (required, trimmed) |
| `job`       | `PartyMember.job` + `jobId`            |
| `worldId`   | `PartyMember.worldId`                  |
| `level`     | `PartyMember.level`                    |
| `inParty`   | `PartyMember.inParty`                  |
| `partyType` | `PartyMember.partyType`                |

Roster members with `inParty === false` are excluded from the party view. If a
`PartyChanged` event is stale and omits a player who is still present in
`CombatData`, the party merge recovers that combatant when they have a recognized
job. Jobless pets and summons are not recovered. The raw `partyInfo` payload is
accepted but not yet used.

## LogLine

### Raw shape

```jsonc
{
  "type": "LogLine",
  "line": [
    "21",
    "2026-11-27T10:15:30.1234567+09:00",
    "10FF0001",
    "Aria Voss",
    "1D0F",
    "Drakesbane",
    "4000BEEF",
    "The Gilded Warden",
    "0",
    "...",
  ],
  "rawLine": "21|2026-11-27T10:15:30.1234567+09:00|...",
}
```

If `line` is missing, `rawLine` is split on `|`. If neither is usable, the event
is reported as a warning and dropped.

FFXIV timestamps contain seven fractional digits and an offset. `Date.parse`
handles this in modern browsers. If parsing fails, receipt time is used.

### Supported network types

| Type | Meaning                      | Fields used (zero-based)                                                                       | Domain event                                                  |
| ---- | ---------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 20   | Action started casting       | 2/3 source, 4 action ID (hex), 5 action, 6/7 target, 8 cast time (s)                           | `cast` (`durationMs`)                                         |
| 21   | Action ability               | 2/3 source, 4 action ID (hex), 5 action, 6/7 target, 8–23 effect pairs, 24/25 target HP/max HP | `ability` (`effects`, `targetHp`, `targetMaxHp`)              |
| 22   | Action ability (AoE variant) | Same as 21                                                                                     | `ability`                                                     |
| 24   | DoT/HoT tick                 | 2/3 target, 4 `DoT`/`HoT`, 6 amount (hex), 7/8 target HP/max HP, 17/18 source                  | `tick` (`effects`)                                            |
| 25   | Actor defeated               | 2/3 target, 4/5 source                                                                         | `death`                                                       |
| 26   | Status effect gained         | 2 effect ID (hex), 3 effect, 4 duration (s), 5/6 source, 7/8 target                            | `buff` (`durationMs`)                                         |
| 30   | Status effect lost           | 2 effect ID (hex), 3 effect, 5/6 source, 7/8 target                                            | `buff-remove`                                                 |
| 33   | Director (actor control)     | 3 command (hex, e.g. `40000003` victory, `40000005` fade out, `4000000F`/`40000010` wipe)      | `director` (`directorCommand`; wipe feeds new-pull detection) |
| 260  | InCombat                     | 2 ACT in combat, 3 game in combat, 4/5 changed flags                                           | `in-combat` (drives new-pull detection)                       |

All other types become `unknown` events with a truncated summary. The raw line
array and `rawLine` are preserved. Live LogLines of types 21/22/24/25/26/30/33/260 are always parsed; other types are parsed only while the Diagnostics sheet is open
(`logCaptureEnabled` -> adapter option `shouldCaptureLogDetails`). With the
sheet closed, only events passing `isPullDiagnosticEvent` are emitted: hits and
ticks with decoded effects on a player (`10xxxxxx` id), player deaths and
statuses, status gains a player applies to anyone (so raid debuffs on the boss
such as Chain Stratagem reach the timeline), casts by a non-player source,
line 33 and line 260. Normalized events no
longer carry `rawData`. Adapter warnings are limited to one per event type per
5 s, with a suppressed count in the message.

### Line 21/22 effect decoding (partial, by design)

Field indices follow cactbot's
[LogGuide.md](https://github.com/OverlayPlugin/cactbot/blob/main/docs/LogGuide.md)
generated "Network Log Line Structure" blocks (its hand-written line 21 table
omits the timestamp and is one index lower). `core/events/actionEffects.ts`
iterates the eight `[flags, value]` pairs at indices 8–23 and keeps only:

| Flags low byte   | Meaning                           | Severity bits                                   |
| ---------------- | --------------------------------- | ----------------------------------------------- |
| `03`, `05`, `06` | Damage (normal, blocked, parried) | `(flags >> 8) & 0x20` crit, `& 0x40` direct hit |
| `04`             | Heal                              | `(flags >> 16) & 0x20` crit                     |
| `33`             | Instant death                     | — (amount `undefined`)                          |

The value is padded to bytes `ABCD`; the amount is `AB`, or `DAB` when
`value & 0x4000` ("big damage"; `423F400F` → 999,999). Effects feed death
recaps only. Damage **totals and attribution still come from CombatData**; the
app does not sum log-line damage per source.

## Validation and failure handling

Zod validates only the outer shapes:

| Event                 | Required                                               | Optional / tolerant                         |
| --------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `CombatData`          | `type`, `Encounter` object, `Combatant` map of objects | `isActive`                                  |
| `LogLine`             | `type`                                                 | `line`, `rawLine`, `detail`                 |
| `ChangeZone`          | `type`                                                 | `zoneID`, `zoneName`                        |
| `ChangePrimaryPlayer` | `type`, non-empty `charName`                           | `charID`                                    |
| `PartyChanged`        | `type`, `party` array with names                       | job/level/world/party metadata, `partyInfo` |

On failure the adapter:

1. Formats each Zod issue as `path: message`.
2. Emits a `warning` event carrying the raw payload.
3. Logs to the console with an `[OverlayPlugin]` prefix.
4. Keeps the stream alive.

## Buffers

| Data                   | Limit                                    | Rationale                                                                                                       |
| ---------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Recent log events      | 300                                      | Diagnostics sheet list.                                                                                         |
| Pull diagnostic events | 20,000 per pull, current + previous pull | Death recaps, timeline markers and status uptime; raw `line`/`rawLine` dropped (~4 MB worst case), memory only. |
| Protocol warnings      | 50                                       | Prevent malformed streams from growing memory.                                                                  |
| DPS history            | 1500                                     | 25 minutes at one snapshot per second.                                                                          |
| Raw CombatData         | Latest only                              | Full payload can be large.                                                                                      |

Counters for snapshots, log lines, party changes, zone changes, player changes,
and warnings are kept for the diagnostics sheet.

## Encounter boundary caveat

CombatData is latest state only. If OverlayPlugin starts mid-fight, the first
snapshot contains ACT's current totals, and earlier `LogLine` events are gone.
The primary signal is log line 260 (InCombat, event type `in-combat`): an ACT-combat false→true transition starts a new pull. Second, a line 33 wipe (director `4000000F`, or pre-6.2 `40000010`; cactbot `commonNetRegex.wipe`) arms a split that fires on the first later snapshot whose cumulative damage rises, so a re-pull that ACT keeps in the same encounter (no 260, no reset) still gets a new ID. Fallback heuristics: title changes, false→true `isActive`, a
duration reset, a cumulative-damage reset, or a zone change. `encounterIdentity.ts`
owns these rules; this is intentionally conservative and has no formal encounter
ID to rely on.

## Simulation equivalence

The simulation emits the same domain events and snapshot shape as the live
adapter, with `source: 'simulation'`. It generates synthetic network lines using
the same layouts above, so parser tests and diagnostics exercise the real code
path. Synthetic values are clearly labelled in the UI and are not captured game
data.

## Related documentation

- [Architecture](ARCHITECTURE.md) — where normalization and calculations live.
- [Development guide](DEVELOPMENT.md) — adding events, tests, and diagnostics.
- [Agent handoff guide](../AGENTS.md) — current state and guardrails.
