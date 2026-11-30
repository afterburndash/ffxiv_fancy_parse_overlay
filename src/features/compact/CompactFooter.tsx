import { Pause, Play, RotateCcw, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import type { SimulationState } from '@/core/models/combat';
import { formatRate } from '@/lib/format';
import { APP_VERSION } from '@/config/app';

interface CompactFooterProps {
  rowCount: number;
  raidDps: number | undefined;
  isSimulated: boolean;
  simulation: SimulationState | null;
  onPause: () => void;
  onResume: () => void;
  onRestart: () => void;
}

function ControlButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="ol-icon-button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function CompactFooter({
  rowCount,
  raidDps,
  isSimulated,
  simulation,
  onPause,
  onResume,
  onRestart,
}: CompactFooterProps) {
  return (
    <footer className="ol-footer">
      <div className="ol-footer-summary">
        <Users aria-hidden="true" />
        <span className="ol-footer-count">{rowCount}</span>
        <span className="ol-footer-divider" aria-hidden="true" />
        <span>Raid</span>
        <span className="ol-footer-value">{formatRate(raidDps)}</span>
      </div>

      <div className="ol-footer-controls">
        {isSimulated ? (
          <span className="ol-footer-sim" title="Synthetic encounter data">
            Sim
          </span>
        ) : (
          <span className="ol-footer-version">v{APP_VERSION}</span>
        )}

        {isSimulated && simulation ? (
          <>
            {simulation.phase === 'paused' ? (
              <ControlButton
                label="Resume overlay simulation"
                onClick={onResume}
              >
                <Play aria-hidden="true" />
              </ControlButton>
            ) : (
              <ControlButton
                label="Pause overlay simulation"
                disabled={simulation.phase !== 'running'}
                onClick={onPause}
              >
                <Pause aria-hidden="true" />
              </ControlButton>
            )}
            <ControlButton
              label="Restart overlay simulation"
              onClick={onRestart}
            >
              <RotateCcw aria-hidden="true" />
            </ControlButton>
          </>
        ) : null}
      </div>
    </footer>
  );
}
