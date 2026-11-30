import type { LocalPlayerViewModel } from '@/core/combat/partyViewModel';
import { JOB_ROLE_LABELS } from '@/core/models/jobs';
import { formatNumber, formatPercent, formatRate } from '@/lib/format';
import { GRSectionHead } from './GRStatus';

interface GRLocalPlayerProps {
  player: LocalPlayerViewModel;
  showHps: boolean;
  showDamageTaken: boolean;
  showDeaths: boolean;
}

function Support({ label, value }: { label: string; value: string }) {
  return (
    <div className="gr-support">
      <span className="gr-label">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

/**
 * The local player's DPS is the visual anchor of the whole interface. Job
 * identity is a small color accent, not a background block.
 */
export function GRLocalPlayer({
  player,
  showHps,
  showDamageTaken,
  showDeaths,
}: GRLocalPlayerProps) {
  return (
    <section className="gr-panel gr-focus" aria-labelledby="gr-focus-title">
      <GRSectionHead index="02" title="Local player" />
      <h2 id="gr-focus-title" className="sr-only">
        Your performance
      </h2>

      {!player.isIdentified ? (
        <div className="gr-empty">
          <strong>Waiting for player identity</strong>
          <span>
            ChangePrimaryPlayer has not reported your character yet.
          </span>
        </div>
      ) : (
        <>
          <div className="gr-focus__identity">
            <span
              className="gr-focus__job"
              style={{ color: player.jobColor ?? undefined }}
              title={player.jobName ?? 'Unknown job'}
            >
              {player.job ?? '—'}
            </span>
            <div className="gr-focus__who">
              <div className="gr-focus__name">{player.name}</div>
              <div className="gr-focus__role">
                {player.jobName ?? 'Unknown job'} ·{' '}
                {JOB_ROLE_LABELS[player.role]}
              </div>
            </div>
          </div>

          <div className="gr-focus__primary">
            <div>
              <span className="gr-label">Personal DPS</span>
              <strong className="gr-focus__dps">{formatRate(player.dps)}</strong>
            </div>
            <div className="gr-focus__share">
              <span className="gr-label">Damage share</span>
              <strong>{formatPercent(player.damagePercent)}</strong>
            </div>
          </div>

          <div className="gr-focus__support">
            <Support label="Last 10s" value={formatRate(player.recentDps)} />
            {showHps ? (
              <Support label="HPS" value={formatRate(player.hps)} />
            ) : null}
            {showDamageTaken ? (
              <Support
                label="Damage taken"
                value={formatNumber(player.damageTaken)}
              />
            ) : null}
            {showDeaths ? (
              <Support
                label="Deaths"
                value={player.deaths === undefined ? '—' : String(player.deaths)}
              />
            ) : null}
          </div>

          {!player.hasCombatData ? (
            <p className="gr-note gr-note--warning">
              Waiting for this player&apos;s combat data. Values stay blank until
              ACT reports them.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
