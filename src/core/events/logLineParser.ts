import type {
  ActionEffect,
  CombatEvent,
  CombatEventType,
} from '@/core/models/events';
import { decodeActionEffects } from './actionEffects';
import {
  parseActNumber,
  parseBoolean,
  parseHexId,
  parseLogTimestamp,
  readNonEmptyString,
} from '@/core/combat/parsers';
import { createId } from '@/lib/id';

interface LogLineParseContext {
  receivedAt: number;
  encounterId?: string;
}

export type LogLineParseResult =
  | { ok: true; event: CombatEvent }
  | { ok: false; reason: string };

interface ParsedLogLineFields {
  eventType: CombatEventType;
  sourceId?: string;
  sourceName?: string;
  targetId?: string;
  targetName?: string;
  actionId?: number;
  actionName?: string;
  summary: string;
  inActCombat?: boolean;
  inGameCombat?: boolean;
  actCombatChanged?: boolean;
  effects?: readonly ActionEffect[];
  targetHp?: number;
  targetMaxHp?: number;
  durationMs?: number;
  directorCommand?: string;
}

function field(line: readonly string[], index: number): string | undefined {
  return readNonEmptyString(line[index]);
}

function label(name: string | undefined, id: string | undefined): string {
  return name ?? id ?? 'unknown';
}

function truncate(value: string, length = 96): string {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

/**
 * Decode the small set of network log lines needed for diagnostics.
 *
 * This is intentionally not a full FFXIV log parser. Field indices follow
 * cactbot's LogGuide.md "Network Log Line Structure" blocks. Lines 21/22 decode
 * only the damage/heal effects on the target (for death recaps), not damage
 * attribution. The original line array and raw string are retained on the
 * normalized event. Line 260 also feeds encounter boundary detection.
 */
function parseKnownLine(
  networkType: number,
  line: readonly string[],
): ParsedLogLineFields {
  switch (networkType) {
    case 20: {
      // 20|timestamp|sourceId|source|actionId|action|targetId|target|castTime|...
      const sourceId = field(line, 2);
      const sourceName = field(line, 3);
      const actionId = parseHexId(field(line, 4));
      const actionName = field(line, 5);
      const targetId = field(line, 6);
      const targetName = field(line, 7);
      const castSeconds = parseActNumber(field(line, 8));

      return {
        eventType: 'cast',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
        durationMs:
          castSeconds !== undefined && castSeconds >= 0
            ? castSeconds * 1000
            : undefined,
        summary: `20 · ${label(sourceName, sourceId)} started casting ${actionName ?? 'an action'}`,
      };
    }

    case 21:
    case 22: {
      // 21/22|timestamp|sourceId|source|actionId|action|targetId|target|
      //   8–23: eight flags/value effect pairs|24 targetHp|25 targetMaxHp|...
      const sourceId = field(line, 2);
      const sourceName = field(line, 3);
      const actionId = parseHexId(field(line, 4));
      const actionName = field(line, 5);
      const targetId = field(line, 6);
      const targetName = field(line, 7);

      return {
        eventType: 'ability',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
        effects: decodeActionEffects(line),
        targetHp: parseActNumber(field(line, 24)),
        targetMaxHp: parseActNumber(field(line, 25)),
        summary: `${networkType} · ${label(sourceName, sourceId)} → ${label(targetName, targetId)} · ${actionName ?? 'Unknown action'}`,
      };
    }

    case 24: {
      // 24|timestamp|targetId|target|DoT/HoT|effectId|amount(hex)|hp|maxHp|...|17 sourceId|18 source
      const targetId = field(line, 2);
      const targetName = field(line, 3);
      const which = field(line, 4)?.toUpperCase();
      const amountHex = field(line, 6);
      const amount = amountHex ? parseHexId(amountHex) : undefined;
      const kind = which === 'DOT' ? 'damage' : which === 'HOT' ? 'heal' : undefined;

      return {
        eventType: 'tick',
        sourceId: field(line, 17),
        sourceName: field(line, 18),
        targetId,
        targetName,
        effects: kind
          ? [{ kind, amount, critical: false, directHit: false }]
          : [],
        targetHp: parseActNumber(field(line, 7)),
        targetMaxHp: parseActNumber(field(line, 8)),
        summary: `24 · ${label(targetName, targetId)} ${which ?? 'tick'} ${amount ?? '—'}`,
      };
    }

    case 25: {
      // 25|timestamp|targetId|target|sourceId|source
      const targetId = field(line, 2);
      const targetName = field(line, 3);
      const sourceId = field(line, 4);
      const sourceName = field(line, 5);

      return {
        eventType: 'death',
        sourceId,
        sourceName,
        targetId,
        targetName,
        summary: `25 · ${label(targetName, targetId)} was defeated by ${label(sourceName, sourceId)}`,
      };
    }

    case 26: {
      // 26|timestamp|effectId|effect|duration|sourceId|source|targetId|target|count|...
      const actionId = parseHexId(field(line, 2));
      const actionName = field(line, 3);
      const sourceId = field(line, 5);
      const sourceName = field(line, 6);
      const targetId = field(line, 7);
      const targetName = field(line, 8);

      const durationSeconds = parseActNumber(field(line, 4));

      return {
        eventType: 'buff',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
        durationMs:
          durationSeconds !== undefined && durationSeconds >= 0
            ? durationSeconds * 1000
            : undefined,
        summary: `26 · ${label(targetName, targetId)} gained ${actionName ?? 'an effect'}`,
      };
    }

    case 30: {
      // 30|timestamp|effectId|effect|unknown|sourceId|source|targetId|target|count
      const actionId = parseHexId(field(line, 2));
      const actionName = field(line, 3);
      const sourceId = field(line, 5);
      const sourceName = field(line, 6);
      const targetId = field(line, 7);
      const targetName = field(line, 8);

      return {
        eventType: 'buff-remove',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
        summary: `30 · ${label(targetName, targetId)} lost ${actionName ?? 'an effect'}`,
      };
    }

    case 33: {
      // 33|timestamp|instance|command|data0|data1|data2|data3
      const directorCommand = field(line, 3)?.toUpperCase();

      return {
        eventType: 'director',
        directorCommand,
        summary: `33 · director ${directorCommand ?? '—'}`,
      };
    }

    case 260: {
      // 260|timestamp|inACTCombat|inGameCombat|isACTChanged|isGameChanged
      const inActCombat = parseBoolean(field(line, 2));
      const inGameCombat = parseBoolean(field(line, 3));

      return {
        eventType: 'in-combat',
        inActCombat,
        inGameCombat,
        actCombatChanged: parseBoolean(field(line, 4)),
        summary: `260 · ACT combat ${inActCombat === undefined ? '—' : inActCombat ? 'on' : 'off'} · game combat ${inGameCombat === undefined ? '—' : inGameCombat ? 'on' : 'off'}`,
      };
    }

    default: {
      const raw = line.join('|');
      return {
        eventType: 'unknown',
        summary: `Type ${networkType} · ${truncate(raw)}`,
      };
    }
  }
}

export function parseLogLine(
  payload: { line?: readonly string[]; rawLine?: string },
  context: LogLineParseContext,
): LogLineParseResult {
  const line = payload.line && payload.line.length > 0
    ? payload.line
    : payload.rawLine?.split('|');

  if (!line || line.length < 2) {
    return {
      ok: false,
      reason: 'LogLine payload did not include a usable line array or rawLine string.',
    };
  }

  const typeText = line[0]?.trim();
  const networkType = typeText ? Number.parseInt(typeText, 10) : Number.NaN;
  if (!Number.isFinite(networkType)) {
    return {
      ok: false,
      reason: `LogLine has an invalid network type: ${typeText ?? '<missing>'}.`,
    };
  }

  const timestamp = parseLogTimestamp(line[1]) ?? context.receivedAt;
  const fields = parseKnownLine(networkType, line);
  const rawLine = payload.rawLine ?? line.join('|');

  return {
    ok: true,
    event: {
      id: createId('log'),
      timestamp,
      encounterId: context.encounterId,
      sourceId: fields.sourceId,
      sourceName: fields.sourceName,
      targetId: fields.targetId,
      targetName: fields.targetName,
      actionId: fields.actionId,
      actionName: fields.actionName,
      eventType: fields.eventType,
      networkType,
      rawLine,
      line,
      summary: fields.summary,
      inActCombat: fields.inActCombat,
      inGameCombat: fields.inGameCombat,
      actCombatChanged: fields.actCombatChanged,
      effects: fields.effects,
      targetHp: fields.targetHp,
      targetMaxHp: fields.targetMaxHp,
      durationMs: fields.durationMs,
      directorCommand: fields.directorCommand,
    },
  };
}
