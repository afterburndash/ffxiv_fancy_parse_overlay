import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlayerFocus } from '@/features/overlay/PlayerFocus';

describe('PlayerFocus', () => {
  it('prompts for identity before ChangePrimaryPlayer arrives', () => {
    render(
      <PlayerFocus
        player={{ isIdentified: false, role: 'unknown', hasCombatData: false }}
        showHps
        showDamageTaken
        showDeaths
      />,
    );

    expect(screen.getByText('Waiting for player identity')).toBeInTheDocument();
  });

  it('renders the local player statistics', () => {
    render(
      <PlayerFocus
        player={{
          isIdentified: true,
          name: 'Aria Voss',
          job: 'DRG',
          jobName: 'Dragoon',
          role: 'melee',
          dps: 14_200,
          hps: undefined,
          damagePercent: 22.4,
          damageTaken: 138_600,
          deaths: 0,
          hasCombatData: true,
        }}
        showHps
        showDamageTaken
        showDeaths
      />,
    );

    expect(screen.getByText('Aria Voss')).toBeInTheDocument();
    expect(screen.getByText('14,200')).toBeInTheDocument();
    expect(screen.getByText('22%')).toBeInTheDocument();
    expect(screen.getByText('138,600')).toBeInTheDocument();
    expect(screen.queryByText('You')).not.toBeInTheDocument();
  });

  it('renders em dashes for unsupported statistics', () => {
    render(
      <PlayerFocus
        player={{
          isIdentified: true,
          name: 'Aria Voss',
          job: 'DRG',
          jobName: 'Dragoon',
          role: 'melee',
          hasCombatData: false,
        }}
        showHps
        showDamageTaken
        showDeaths
      />,
    );

    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    expect(
      screen.getByText(/Statistics stay blank until ACT reports them/),
    ).toBeInTheDocument();
  });

  it('hides optional statistics', () => {
    render(
      <PlayerFocus
        player={{
          isIdentified: true,
          name: 'Aria Voss',
          job: 'DRG',
          jobName: 'Dragoon',
          role: 'melee',
          dps: 14_200,
          hps: 0,
          damageTaken: 100,
          deaths: 1,
          hasCombatData: true,
        }}
        showHps={false}
        showDamageTaken={false}
        showDeaths={false}
      />,
    );

    expect(screen.queryByText('HPS')).not.toBeInTheDocument();
    expect(screen.queryByText('Damage taken')).not.toBeInTheDocument();
    expect(screen.queryByText('Deaths')).not.toBeInTheDocument();
  });
});
