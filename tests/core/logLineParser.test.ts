import { describe, expect, it } from 'vitest';
import { parseLogLine } from '@/core/events/logLineParser';

const RECEIVED_AT = Date.parse('2026-11-27T10:00:00.000Z');
const CONTEXT = { receivedAt: RECEIVED_AT, encounterId: 'encounter-1' };

function parse(line: readonly string[]) {
  return parseLogLine({ line, rawLine: line.join('|') }, CONTEXT);
}

describe('parseLogLine', () => {
  it('parses an ability line without inventing a damage amount', () => {
    const line = [
      '21',
      '2026-11-27T10:15:30.1234567+09:00',
      '10FF0001',
      'Aria Voss',
      '1D0F',
      'Drakesbane',
      '4000BEEF',
      'The Gilded Warden',
      '0',
      '750003',
      '1D0F',
      '800000',
      ...Array.from({ length: 30 }, () => '0'),
    ];

    const result = parse(line);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.event.eventType).toBe('ability');
    expect(result.event.networkType).toBe(21);
    expect(result.event.sourceName).toBe('Aria Voss');
    expect(result.event.targetName).toBe('The Gilded Warden');
    expect(result.event.actionName).toBe('Drakesbane');
    expect(result.event.actionId).toBe(0x1d0f);
    expect(result.event.amount).toBeUndefined();
    expect(result.event.rawLine).toBe(line.join('|'));
    expect(result.event.line).toEqual(line);
    expect(result.event.encounterId).toBe('encounter-1');
  });

  it('parses a cast line', () => {
    const result = parse([
      '20',
      '2026-11-27T10:15:30.0000000+09:00',
      '4000BEEF',
      'The Gilded Warden',
      '200',
      'Gilded Ruin',
      '10FF0001',
      'Aria Voss',
      '3.00',
      '0',
    ]);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.eventType).toBe('cast');
    expect(result.event.actionName).toBe('Gilded Ruin');
    expect(result.event.targetName).toBe('Aria Voss');
    expect(result.event.durationMs).toBe(3_000);
  });

  it('parses death, buff and buff-removal lines with the correct field order', () => {
    const death = parse([
      '25',
      '2026-11-27T10:15:30.0000000+09:00',
      '10FF0007',
      'Nyx Ardent',
      '4000BEEF',
      'The Gilded Warden',
    ]);
    expect(death.ok).toBe(true);
    if (death.ok) {
      expect(death.event.eventType).toBe('death');
      expect(death.event.targetName).toBe('Nyx Ardent');
      expect(death.event.sourceName).toBe('The Gilded Warden');
    }

    const buff = parse([
      '26',
      '2026-11-27T10:15:30.0000000+09:00',
      '312F',
      'Battle Litany',
      '15.00',
      '10FF0007',
      'Nyx Ardent',
      '10FF0001',
      'Aria Voss',
      '00',
    ]);
    expect(buff.ok).toBe(true);
    if (buff.ok) {
      expect(buff.event.eventType).toBe('buff');
      expect(buff.event.actionName).toBe('Battle Litany');
      expect(buff.event.sourceName).toBe('Nyx Ardent');
      expect(buff.event.targetName).toBe('Aria Voss');
    }

    const removed = parse([
      '30',
      '2026-11-27T10:15:30.0000000+09:00',
      '312F',
      'Battle Litany',
      '0',
      '10FF0007',
      'Nyx Ardent',
      '10FF0001',
      'Aria Voss',
      '00',
    ]);
    expect(removed.ok).toBe(true);
    if (removed.ok) {
      expect(removed.event.eventType).toBe('buff-remove');
      expect(removed.event.actionId).toBe(0x312f);
      expect(removed.event.targetName).toBe('Aria Voss');
    }
  });

  it('parses the InCombat line 260 flags', () => {
    const result = parse([
      '260',
      '2026-11-27T10:15:30.0000000+09:00',
      '1',
      '0',
      '1',
      '0',
      'hash',
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.eventType).toBe('in-combat');
    expect(result.event.inActCombat).toBe(true);
    expect(result.event.inGameCombat).toBe(false);
    expect(result.event.actCombatChanged).toBe(true);
    expect(result.event.summary).toContain('ACT combat on');
  });

  it('keeps unsupported line types as unknown events', () => {
    const result = parse([
      '99',
      '2026-11-27T10:15:30.0000000+09:00',
      'something',
      'else',
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.eventType).toBe('unknown');
    expect(result.event.summary).toContain('Type 99');
  });

  it('falls back to rawLine when the line array is missing', () => {
    const result = parseLogLine(
      {
        rawLine:
          '25|2026-11-27T10:15:30.0000000+09:00|10FF0007|Nyx Ardent|4000BEEF|The Gilded Warden',
      },
      CONTEXT,
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.targetName).toBe('Nyx Ardent');
  });

  it('rejects unusable payloads instead of throwing', () => {
    expect(parseLogLine({}, CONTEXT).ok).toBe(false);
    expect(parseLogLine({ line: ['21'] }, CONTEXT).ok).toBe(false);
    expect(parseLogLine({ line: ['not-a-number', 'ts'] }, CONTEXT).ok).toBe(
      false,
    );
  });

  it('uses receipt time when the log timestamp is invalid', () => {
    const result = parse(['25', 'invalid', 'id', 'name', 'id', 'name']);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.timestamp).toBe(RECEIVED_AT);
  });

  it('decodes damage effects and target HP on lines 21/22', () => {
    const line = [
      '22',
      '2026-11-27T10:15:30.0000000+09:00',
      '4000BEEF',
      'The Gilded Warden',
      '200',
      'Gilded Ruin',
      '10FF0001',
      'Aria Voss',
      '1E',
      '0',
      '4003',
      '47280000',
      ...Array.from({ length: 12 }, () => '0'),
      '48000',
      '100000',
    ];

    const result = parse(line);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.event.effects).toEqual([
      { kind: 'damage', amount: 18216, critical: false, directHit: true },
    ]);
    expect(result.event.targetHp).toBe(48_000);
    expect(result.event.targetMaxHp).toBe(100_000);
  });

  it('parses DoT ticks, buff durations and director commands', () => {
    const tick = parse([
      '24',
      '2026-11-27T10:15:30.0000000+09:00',
      '10FF0001',
      'Aria Voss',
      'DoT',
      '0',
      '1D1B',
      '40000',
      '100000',
      '10000',
      '10000',
      '',
      '',
      '0',
      '0',
      '0',
      '0',
      '4000BEEF',
      'The Gilded Warden',
    ]);
    expect(tick.ok && tick.event).toMatchObject({
      eventType: 'tick',
      targetName: 'Aria Voss',
      sourceName: 'The Gilded Warden',
      effects: [{ kind: 'damage', amount: 0x1d1b }],
      targetHp: 40_000,
    });

    const buff = parse([
      '26',
      '2026-11-27T10:15:30.0000000+09:00',
      '312F',
      'Battle Litany',
      '15.00',
      '10FF0007',
      'Nyx Ardent',
      '10FF0001',
      'Aria Voss',
      '00',
    ]);
    expect(buff.ok && buff.event.durationMs).toBe(15_000);

    const director = parse([
      '33',
      '2026-11-27T10:15:30.0000000+09:00',
      '80034E6C',
      '40000003',
      '0',
      '0',
      '0',
      '0',
    ]);
    expect(director.ok && director.event).toMatchObject({
      eventType: 'director',
      directorCommand: '40000003',
    });
  });
});
