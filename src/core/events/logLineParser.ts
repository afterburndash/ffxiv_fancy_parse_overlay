import type { CombatEvent, CombatEventType } from '@/core/models/events';
import {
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
 * This is intentionally not a full FFXIV log parser. Action effect data on
 * lines 21/22 is a list of encoded effect pairs; deriving damage from it is a
 * future combat-analytics concern. The original line array and raw string are
 * always retained on the normalized event. Line 260 also feeds encounter
 * boundary detection.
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

      return {
        eventType: 'cast',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
        summary: `20 · ${label(sourceName, sourceId)} started casting ${actionName ?? 'an action'}`,
      };
    }

    case 21:
    case 22: {
      // 21/22|timestamp|sourceId|source|actionId|action|targetId|target|flags|effects|...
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
        summary: `${networkType} · ${label(sourceName, sourceId)} → ${label(targetName, targetId)} · ${actionName ?? 'Unknown action'}`,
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

      return {
        eventType: 'buff',
        sourceId,
        sourceName,
        targetId,
        targetName,
        actionId,
        actionName,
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
    },
  };
}
