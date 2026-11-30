import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { PartyRow } from '@/core/combat/partyViewModel';
import { getJobDefinition } from '@/core/models/jobs';
import { PartyList } from '@/features/overlay/PartyList';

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
    damagePercent: 60,
    barPercent: 100,
    ...overrides,
  };
  return {
    jobColor: getJobDefinition(merged.job)?.color,
    isDead: (merged.deaths ?? 0) > 0,
    ...merged,
  };
}

const DEFAULT_PROPS = {
  layout: 'expanded' as const,
  showDamagePercent: true,
  showDeaths: true,
  showDamageBars: true,
  isSimulated: false,
  connectionStatus: 'connected' as const,
};

describe('PartyList', () => {
  it('renders party rows with job, DPS and damage share', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        rows={[
          row({ key: 'a', isPrimary: true }),
          row({
            key: 'b',
            name: 'Elowen Ash',
            job: 'WHM',
            jobName: 'White Mage',
            role: 'healer',
            dps: 4_500,
            damage: 150_000,
            damagePercent: 15,
            barPercent: 30,
          }),
        ]}
      />,
    );

    expect(screen.getByText('Party performance')).toBeInTheDocument();
    expect(screen.getByText('Aria Voss')).toBeInTheDocument();
    expect(screen.getByText('Elowen Ash')).toBeInTheDocument();
    
    
    expect(screen.getByText('14,200')).toBeInTheDocument();
    expect(screen.getByText('60%')).toBeInTheDocument();
    
    expect(screen.queryByText('You')).not.toBeInTheDocument();
  });

  it('tints dashboard damage bars with the player job color', () => {
    const { container } = render(
      <PartyList
        {...DEFAULT_PROPS}
        rows={[
          row({ key: 'a', isPrimary: true }),
          row({
            key: 'b',
            name: 'Elowen Ash',
            job: 'WHM',
            jobName: 'White Mage',
            role: 'healer',
            barPercent: 35,
          }),
        ]}
      />,
    );

    const bars = container.querySelectorAll<HTMLElement>(
      '[data-testid="damage-bar"]',
    );
    expect(bars).toHaveLength(2);
    expect(bars[0]?.style.background).toContain('rgba(65, 100, 205');
    expect(bars[1]?.style.background).toContain('rgba(255, 240, 220');
  });

  it('renders placeholders when the source has no statistics', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        rows={[
          row({
            dps: undefined,
            damage: undefined,
            damagePercent: undefined,
            hasCombatData: false,
            barPercent: 0,
          }),
        ]}
      />,
    );

    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('hides optional columns when disabled', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        showDamagePercent={false}
        rows={[row()]}
      />,
    );

    expect(screen.getByText('DPS')).toBeInTheDocument();
    expect(screen.queryByText('D%')).not.toBeInTheDocument();
  });

  it('shows an empty state while waiting for live data', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        rows={[]}
        connectionStatus="connected"
      />,
    );

    expect(screen.getByText('Waiting for combat data')).toBeInTheDocument();
    expect(
      screen.getByText(/ACT sends one snapshot per second/),
    ).toBeInTheDocument();
  });

  it('labels the empty state as simulated when appropriate', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        rows={[]}
        isSimulated
        connectionStatus="simulation"
      />,
    );

    expect(
      screen.getByText('Preparing synthetic party'),
    ).toBeInTheDocument();
  });

  it('hides the dead column when disabled', () => {
    render(
      <PartyList
        {...DEFAULT_PROPS}
        showDeaths={false}
        rows={[row({ deaths: 0 })]}
      />,
    );

    expect(screen.queryByText('Dead')).not.toBeInTheDocument();
  });
});
