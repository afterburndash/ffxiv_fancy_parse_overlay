import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { getJobDefinition } from '@/core/models/jobs';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import type { ConnectionState, SimulationState } from '@/core/models/combat';
import { CompactOverlay } from '@/features/compact/CompactOverlay';

function row(overrides: Partial<PartyRow> = {}): PartyRow {
  const merged: Omit<PartyRow, 'isDead'> = {
    key: 'row',
    name: 'Aria Voss',
    job: 'DRG',
    jobName: 'Dragoon',
    role: 'melee',
    isPrimary: false,
    hasCombatData: true,
    dps: 14_200,
    damage: 500_000,
    damagePercent: 18,
    critRate: 31.9,
    directHitRate: 27.7,
    critDirectHitRate: 8.5,
    maxHitName: "Heavens' Thrust",
    maxHitAmount: 102_772,
    deaths: 0,
    barPercent: 100,
    ...overrides,
  };
  return {
    jobColor: getJobDefinition(merged.job)?.color,
    isDead: (merged.deaths ?? 0) > 0,
    ...merged,
  };
}

const SUMMARY: EncounterViewModel = {
  title: 'The Gilded Crucible',
  zoneName: 'The Aetherial Crucible',
  durationMs: 330_000,
  active: true,
  raidDps: 80_428,
  playerCount: 2,
};

const CONNECTION: ConnectionState = {
  status: 'simulation',
  transport: 'simulation',
  receivedEvents: 0,
};

const SIMULATION: SimulationState = {
  running: true,
  phase: 'running',
  elapsedMs: 30_000,
  durationMs: 330_000,
  speed: 1,
  scenarioId: 'gilded-crucible-raid',
  nextPullAt: undefined,
};

function renderOverlay(
  overrides: Partial<Parameters<typeof CompactOverlay>[0]> = {},
) {
  return render(
    <CompactOverlay
      summary={SUMMARY}
      rows={[
        row({ key: 'a', isPrimary: true }),
        row({
          key: 'b',
          name: 'Elowen Ash',
          job: 'WHM',
          jobName: 'White Mage',
          role: 'healer',
          dps: 4_658,
          damagePercent: 5.8,
          barPercent: 32,
        }),
      ]}
      connection={CONNECTION}
      simulation={SIMULATION}
      isSimulated
      showShare
      showBars
      showFooter
      onOpenSettings={vi.fn()}
      onPause={vi.fn()}
      onResume={vi.fn()}
      onRestart={vi.fn()}
      {...overrides}
    />,
  );
}

describe('CompactOverlay', () => {
  it('renders a narrow encounter panel with the local player and raid total', () => {
    renderOverlay();

    expect(screen.getByText('The Gilded Crucible')).toBeInTheDocument();
    expect(screen.getByText('05:30')).toBeInTheDocument();
    expect(screen.getByText(/2 members/)).toBeInTheDocument();
    expect(screen.getByText('Aria Voss')).toBeInTheDocument();
    expect(screen.getByText('14,200')).toBeInTheDocument();
    expect(screen.getByText('18%')).toBeInTheDocument();
    expect(screen.queryByLabelText('Local player')).not.toBeInTheDocument();
    expect(screen.getByText('Raid')).toBeInTheDocument();
    expect(screen.getByText('80,428')).toBeInTheDocument();
    expect(screen.getAllByText('Sim').length).toBeGreaterThanOrEqual(2);
  });

  it('hides share and footer columns when configured', () => {
    renderOverlay({ showShare: false, showFooter: false });

    expect(screen.queryByText('18%')).not.toBeInTheDocument();
    expect(screen.queryByText('Raid')).not.toBeInTheDocument();
  });

  it('tints each damage bar with the player job color', () => {
    const { container } = renderOverlay();
    const bars = container.querySelectorAll<HTMLElement>('.ol-row-bar');

    expect(bars).toHaveLength(2);
    // DRG #4164CD and WHM #FFF0DC from the shared FFLogs-style job palette.
    expect(bars[0]?.style.background).toContain('rgba(65, 100, 205, 0.0');
    expect(bars[1]?.style.background).toContain('rgba(255, 240, 220, 0.0');
  });

  it('tapers damage bars from translucent left to fully colored right', () => {
    const { container } = renderOverlay({ barOpacity: 1 });
    const bar = container.querySelector<HTMLElement>('.ol-row-bar');

    expect(bar?.style.background).toMatch(
      /^linear-gradient\(90deg, rgba\(65, 100, 205, 0\.0\d+\), rgb\(65, 100, 205\)\)$/,
    );
    expect(bar?.style.opacity).toBe('');
  });

  it('scales bar shading with the configured opacity', () => {
    const { container } = renderOverlay({ barOpacity: 0.5 });
    const bar = container.querySelector<HTMLElement>('.ol-row-bar');

    expect(bar?.style.opacity).toBe('');
    expect(bar?.style.background).toMatch(
      /^linear-gradient\(90deg, rgba\(65, 100, 205, 0\.0\d+\), rgba\(65, 100, 205, 0\.5\)\)$/,
    );
  });

  it('renders the critical, direct, max-hit, and death columns', () => {
    renderOverlay();

    expect(screen.getByText('CH')).toBeInTheDocument();
    expect(screen.getByText('DH')).toBeInTheDocument();
    expect(screen.getByText('!!!')).toBeInTheDocument();
    expect(screen.getByText('Max Hit')).toBeInTheDocument();
    expect(screen.getByText('Dead')).toBeInTheDocument();
    expect(screen.getAllByText('32%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('28%').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('9%').length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText("Heavens' Thrust").length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/102\.\d+K/).length).toBeGreaterThanOrEqual(1);
  });

  it('shows a compact waiting state when no encounter exists', () => {
    renderOverlay({
      summary: { playerCount: 0 },
      rows: [],
      connection: {
        status: 'waiting',
        transport: 'websocket',
        receivedEvents: 0,
      },
      simulation: null,
      isSimulated: false,
    });

    expect(screen.getByText('Connecting to ACT')).toBeInTheDocument();
    expect(screen.getByText('Waiting for OverlayPlugin data.')).toBeInTheDocument();
    expect(screen.getByText('Awaiting encounter')).toBeInTheDocument();
  });

  it('exposes simulation controls', () => {
    renderOverlay();

    expect(
      screen.getByRole('button', { name: 'Pause overlay simulation' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Restart overlay simulation' }),
    ).toBeInTheDocument();
  });
});
