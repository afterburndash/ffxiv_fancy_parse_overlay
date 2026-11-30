import { describe, expect, it } from 'vitest';
import {
  combatStateLabel,
  connectionLabel,
  connectionTone,
  emptyRosterMessage,
  needsActSetup,
  sourceLabel,
} from '@/core/combat/statusView';

describe('statusView', () => {
  it('labels and tones every connection status', () => {
    expect(connectionLabel('loading')).toBe('Connecting');
    expect(connectionLabel('waiting')).toBe('Waiting');
    expect(connectionTone('connected')).toBe('success');
    expect(connectionTone('stale')).toBe('warning');
    expect(connectionTone('unavailable')).toBe('danger');
    expect(connectionTone('idle')).toBe('idle');
  });

  it('resolves the combat state', () => {
    expect(combatStateLabel({ active: true })).toEqual({ label: 'In combat', state: 'active' });
    expect(combatStateLabel({ active: undefined }, { phase: 'complete' }).state).toBe('ended');
    expect(combatStateLabel({ active: false }).label).toBe('Encounter ended');
    expect(combatStateLabel({ durationMs: 1000 }).label).toBe('Encounter');
    expect(combatStateLabel({}).label).toBe('Awaiting data');
  });

  it('labels the data source', () => {
    expect(sourceLabel('live', true)).toBe('Synthetic encounter');
    expect(sourceLabel('live', false)).toBe('ACT / OverlayPlugin');
    expect(sourceLabel(null, false)).toBe('No data source');
  });

  it('explains an empty roster, including a stale connection', () => {
    expect(emptyRosterMessage('connected', true).title).toBe('Preparing synthetic party');
    expect(emptyRosterMessage('stale', false).title).toBe('No live data');
    expect(emptyRosterMessage('loading', false).title).toBe('Connecting to ACT');
    expect(emptyRosterMessage('idle', false).title).toBe('Waiting for combat data');
  });

  it('gives setup guidance only for a live page without a connection', () => {
    expect(needsActSetup('unavailable', false)).toBe(true);
    expect(needsActSetup('disconnected', false)).toBe(true);
    expect(needsActSetup('unavailable', true)).toBe(false);
    expect(needsActSetup('stale', false)).toBe(false);
    expect(emptyRosterMessage('unavailable', false, 'overlay').detail).toBe(
      'Add overlay.html as a URL overlay in OverlayPlugin, then start ACT.',
    );
    expect(emptyRosterMessage('disconnected', false).detail).toBe(
      'Connect ACT with the steps below.',
    );
  });
});
