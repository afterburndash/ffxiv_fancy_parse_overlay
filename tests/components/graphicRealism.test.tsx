import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { GRRoster } from '@/features/graphic-realism/GRRoster';
import { GRLocalPlayer } from '@/features/graphic-realism/GRLocalPlayer';
import { GRCompactOverlay } from '@/features/graphic-realism/GRCompactOverlay';
import type { ConnectionState, EncounterSnapshot } from '@/core/models/combat';
import { buildEncounterSummary } from '@/core/combat/encounterSummary';

const rows: PartyRow[] = [
  {
    key: 'aria',
    name: 'Aria Voss',
    job: 'DRG',
    jobName: 'Dragoon',
    role: 'melee',
    isPrimary: true,
    hasCombatData: true,
    dps: 14_200,
    hps: 0,
    damage: 2_400_000,
    damagePercent: 24,
    deaths: 0,
    isDead: false,
    jobColor: '#4164CD',
    barPercent: 100,
  },
  {
    key: 'nyx',
    name: 'Nyx Ardent',
    job: 'WHM',
    jobName: 'White Mage',
    role: 'healer',
    isPrimary: false,
    hasCombatData: true,
    dps: 4_100,
    hps: 6_800,
    damage: 700_000,
    damagePercent: 7,
    deaths: 2,
    isDead: true,
    jobColor: '#EBDCC8',
    barPercent: 29,
  },
];

const connection: ConnectionState = {
  status: 'connected',
  transport: 'simulation',
  receivedEvents: 1,
};

const snapshot: EncounterSnapshot = {
  encounterId: 'test-encounter',
  title: 'The Gilded Crucible',
  zoneName: 'Gilded Crucible',
  durationMs: 180_000,
  active: true,
  totalDamage: 10_000_000,
  totalHealing: 1_200_000,
  raidDps: 55_000,
  deaths: 2,
  combatants: [],
  receivedAt: 0,
  source: 'simulation',
};

describe('Graphic Realism presentation', () => {
  it('renders the same roster values with rank, job and dead markers', () => {
    const { container } = render(
      <GRRoster
        rows={rows}
        showHps
        showDamagePercent
        showDeaths
        showDamageBars
        isSimulated={false}
        connectionStatus="connected"
      />,
    );

    expect(screen.getByText('14,200')).toBeInTheDocument();
    expect(screen.getByText('24%')).toBeInTheDocument();
    expect(screen.getByText('Dead ×2')).toBeInTheDocument();
    expect(screen.queryByText('Local')).not.toBeInTheDocument();

    const firstRow = container.querySelector('.gr-row');
    expect(firstRow).not.toHaveClass('is-local');
    expect(container.querySelectorAll('.gr-row')).toHaveLength(2);
  });

  it('uses the personal DPS as the local player anchor', () => {
    const { container } = render(
      <GRLocalPlayer
        player={{
          isIdentified: true,
          name: 'Aria Voss',
          job: 'DRG',
          jobName: 'Dragoon',
          role: 'melee',
          dps: 14_200,
          damagePercent: 24,
          damageTaken: 900_000,
          deaths: 0,
          hasCombatData: true,
        }}
        showHps
        showDamageTaken
        showDeaths
      />,
    );

    expect(screen.getByText('14,200')).toHaveClass('gr-focus__dps');
    expect(within(container).getByText('24%')).toBeInTheDocument();
  });

  it('keeps the compact overlay metrics available in the alternative view', () => {
    const { container } = render(
      <GRCompactOverlay
        summary={buildEncounterSummary(snapshot)}
        rows={rows}
        connection={connection}
        simulation={null}
        isSimulated={false}
        showShare
        showBars
        showFooter
        onOpenSettings={() => undefined}
        onPause={() => undefined}
        onResume={() => undefined}
        onRestart={() => undefined}
      />,
    );

    expect(screen.getByTestId('compact-overlay')).toBeInTheDocument();
    expect(screen.getByText('14,200')).toBeInTheDocument();
    expect(screen.getByText('55,000')).toBeInTheDocument();
    expect(container.querySelectorAll('.grc-row')).toHaveLength(2);
    expect(container.querySelector('.grc-footer')).not.toBeNull();
  });
});
