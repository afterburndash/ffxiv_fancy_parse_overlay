import type {
  CombatantSnapshot,
  DataSource,
  EncounterSnapshot,
  PartyMember,
  PrimaryPlayer,
  ZoneInfo,
} from '@/core/models/combat';
import { lookupZoneContentKind } from '@/core/combat/zoneContent';
import type { CombatEvent } from '@/core/models/events';
import { parseLogLine, type LogLineParseResult } from '@/core/events/logLineParser';
import {
  normalizeJobAbbreviation,
  normalizeJobId,
} from '@/core/models/jobs';
import {
  parseActDurationMs,
  parseActMaxHit,
  parseActNumber,
  parseActPercent,
  parseBoolean,
  readNonEmptyString,
} from '@/core/combat/parsers';
import type {
  RawChangePrimaryPlayer,
  RawChangeZone,
  RawCombatData,
  RawLogLine,
  RawPartyChanged,
} from './types';

export interface NormalizeCombatDataContext {
  receivedAt: number;
  source: DataSource;
  encounterId: string;
  zoneName?: string;
}

type FieldReader = (key: string) => unknown;

function createFieldReader(record: Record<string, unknown>): FieldReader {
  const lowerCase = new Map<string, unknown>();

  for (const [key, value] of Object.entries(record)) {
    const normalized = key.toLowerCase();
    if (!lowerCase.has(normalized)) lowerCase.set(normalized, value);
  }

  return (key: string) => {
    if (Object.hasOwn(record, key)) return record[key];
    return lowerCase.get(key.toLowerCase());
  };
}

function normalizeCombatant(
  key: string,
  value: Record<string, unknown>,
): CombatantSnapshot | undefined {
  const read = createFieldReader(value);
  const name = readNonEmptyString(read('name')) ?? readNonEmptyString(key);
  if (!name) return undefined;

  const job = normalizeJobAbbreviation(read('Job'));
  const maxHit = parseActMaxHit(read('maxhit'));
  const swings = parseActNumber(read('swings'));

  const rateFromCount = (field: string): number | undefined => {
    if (swings === undefined || swings <= 0) return undefined;
    const count = parseActNumber(read(field));
    return count === undefined ? undefined : (count / swings) * 100;
  };

  return {
    id: name,
    name,
    job,
    // ACT's `encdps` is the encounter-wide DPS used by traditional overlays.
    // Fall back to `dps` only when a producer omits `encdps`.
    dps: parseActNumber(read('encdps')) ?? parseActNumber(read('dps')),
    hps: parseActNumber(read('enchps')),
    damage: parseActNumber(read('damage')),
    healing: parseActNumber(read('healed')),
    damageTaken: parseActNumber(read('damagetaken')),
    deaths: parseActNumber(read('deaths')),
    damagePercent: parseActPercent(read('damage%')),
    healingPercent: parseActPercent(read('healed%')),
    critRate:
      parseActPercent(read('crithit%')) ?? rateFromCount('crithits'),
    directHitRate:
      parseActPercent(read('DirectHitPct')) ??
      rateFromCount('DirectHitCount'),
    critDirectHitRate:
      parseActPercent(read('CritDirectHitPct')) ??
      rateFromCount('CritDirectHitCount'),
    maxHitName: maxHit.name,
    maxHitAmount:
      parseActNumber(read('MAXHIT')) ?? maxHit.amount,
    // OverlayPlugin sends "" for these when unavailable; that parses to undefined.
    last10Dps: parseActNumber(read('Last10DPS')),
    last30Dps: parseActNumber(read('Last30DPS')),
    last60Dps: parseActNumber(read('Last60DPS')),
  };
}

export function normalizeCombatData(
  payload: RawCombatData,
  context: NormalizeCombatDataContext,
): EncounterSnapshot {
  const read = createFieldReader(payload.Encounter);

  const combatants: CombatantSnapshot[] = [];
  for (const [key, value] of Object.entries(payload.Combatant)) {
    const combatant = normalizeCombatant(key, value);
    if (combatant) combatants.push(combatant);
  }

  const durationMs =
    parseActDurationMs(read('DURATION')) ?? parseActDurationMs(read('duration'));

  return {
    encounterId: context.encounterId,
    title: readNonEmptyString(read('title')),
    zoneName: context.zoneName,
    durationMs,
    active: parseBoolean(payload.isActive),
    totalDamage: parseActNumber(read('damage')),
    totalHealing: parseActNumber(read('healed')),
    raidDps: parseActNumber(read('encdps')) ?? parseActNumber(read('ENCDPS')),
    raidHps: parseActNumber(read('enchps')) ?? parseActNumber(read('ENCHPS')),
    last10Dps: parseActNumber(read('Last10DPS')),
    last30Dps: parseActNumber(read('Last30DPS')),
    last60Dps: parseActNumber(read('Last60DPS')),
    deaths: parseActNumber(read('deaths')),
    combatants,
    receivedAt: context.receivedAt,
    source: context.source,
    raw: payload,
  };
}

function normalizeJobFields(value: unknown): {
  job: PartyMember['job'];
  jobId: number | undefined;
} {
  const job = normalizeJobId(value) ?? normalizeJobAbbreviation(value);
  const jobId =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^\d+$/.test(value)
        ? Number(value)
        : undefined;

  return { job, jobId };
}

export function normalizePartyChanged(payload: RawPartyChanged): PartyMember[] {
  const members: PartyMember[] = [];

  for (const rawMember of payload.party) {
    const name = rawMember.name.trim();
    if (!name) continue;

    const { job, jobId } = normalizeJobFields(rawMember.job);

    members.push({
      id: rawMember.id === undefined ? undefined : String(rawMember.id),
      name,
      job,
      jobId,
      worldId: rawMember.worldId,
      level: rawMember.level,
      inParty: rawMember.inParty,
      partyType: rawMember.partyType,
    });
  }

  return members;
}

export function normalizeChangeZone(
  payload: RawChangeZone,
  receivedAt: number,
): ZoneInfo {
  const id = parseActNumber(payload.zoneID);
  return {
    id,
    name: readNonEmptyString(payload.zoneName),
    contentKind: lookupZoneContentKind(id),
    changedAt: receivedAt,
  };
}

export function normalizePrimaryPlayer(
  payload: RawChangePrimaryPlayer,
): PrimaryPlayer {
  return {
    charId:
      payload.charID === undefined ? undefined : String(payload.charID),
    name: payload.charName.trim(),
  };
}

export function normalizeLogLinePayload(
  payload: RawLogLine,
  context: { receivedAt: number; encounterId?: string },
): LogLineParseResult {
  return parseLogLine(
    {
      line: payload.line,
      rawLine: payload.rawLine,
    },
    context,
  );
}

export type NormalizedLogLine = CombatEvent;
