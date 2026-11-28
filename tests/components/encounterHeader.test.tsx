import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { EncounterViewModel } from '@/core/combat/encounterSummary';
import type { ConnectionState, SimulationState } from '@/core/models/combat';
import { EncounterHeader } from '@/features/overlay/EncounterHeader';

const SUMMARY: EncounterViewModel = {
  title: 'The Gilded Crucible',
  zoneName: 'The Aetherial Crucible',
  durationMs: 330_000,
  active: true,
  playerCount: 8,
};

const CONNECTION: ConnectionState = {
  status: 'connected',
  transport: 'websocket',
  receivedEvents: 12,
  lastEventAt: 1,
};

const SIMULATION: SimulationState = {
  running: true,
  phase: 'running',
  elapsedMs: 30_000,
  durationMs: 330_000,
  speed: 1,
  scenarioId: 'gilded-crucible-raid',
};

function renderHeader(overrides: Partial<Parameters<typeof EncounterHeader>[0]> = {}) {
  return render(
    <EncounterHeader
      summary={SUMMARY}
      connection={CONNECTION}
      source="live"
      simulation={null}
      isSimulated={false}
      onOpenSettings={vi.fn()}
      onOpenDiagnostics={vi.fn()}
      onOpenCompactOverlay={vi.fn()}
      {...overrides}
    />,
  );
}

describe('EncounterHeader', () => {
  it('renders encounter title, duration, and live connection state', () => {
    renderHeader();

    expect(screen.getByText('The Gilded Crucible')).toBeInTheDocument();
    expect(screen.getByText('The Aetherial Crucible')).toBeInTheDocument();
    expect(screen.getByText('05:30')).toBeInTheDocument();
    expect(screen.getByText('In combat')).toBeInTheDocument();
    expect(screen.getByText('Live')).toBeInTheDocument();
    expect(screen.getByText('ACT / OverlayPlugin')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open compact overlay' }),
    ).toBeInTheDocument();
  });

  it('clearly labels simulated data', () => {
    renderHeader({
      source: 'simulation',
      simulation: SIMULATION,
      isSimulated: true,
      connection: {
        status: 'simulation',
        transport: 'simulation',
        receivedEvents: 0,
      },
    });

    expect(screen.getByText('Simulation')).toBeInTheDocument();
    expect(screen.getByText('Local sim')).toBeInTheDocument();
    expect(screen.getByText('Synthetic encounter')).toBeInTheDocument();
  });

  it('shows an awaiting state without an encounter', () => {
    renderHeader({
      summary: { playerCount: 0 },
      connection: {
        status: 'waiting',
        transport: 'cef',
        receivedEvents: 0,
      },
      source: 'live',
    });

    expect(screen.getByText('Awaiting encounter')).toBeInTheDocument();
    expect(screen.getByText('Awaiting data')).toBeInTheDocument();
    expect(screen.getByText('Waiting')).toBeInTheDocument();
  });
});
