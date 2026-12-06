import { ZONE_CONTENT_LABELS } from '@/core/combat/zoneContent';
import {
  Activity,
  Check,
  Copy,
  ScrollText,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { connectionTone, type StatusTone } from '@/core/combat/statusView';
import { useCombatStore } from '@/store/combatStore';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { formatNumber, formatRelativeTime } from '@/lib/format';
import { useNow } from '@/features/overlay/useNow';
import { AuraUptimeSection } from './AuraUptimeSection';
import { DeathRecapSection } from './DeathRecapSection';

interface DiagnosticsSheetProps {
  open: boolean;
  onClose: () => void;
}

type CopyState = 'idle' | 'copied' | 'error';

const STATUS_VARIANT: Record<
  StatusTone,
  'default' | 'success' | 'warning' | 'danger'
> = {
  idle: 'default',
  warning: 'warning',
  success: 'success',
  danger: 'danger',
};

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch (error) {
    console.warn('[Diagnostics] Failed to serialize payload.', error);
    return String(value);
  }
}

function Counter({
  label,
  value,
}: {
  label: string;
  value: number;
}) {
  return (
    <div className="panel-quiet px-3 py-2">
      <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-faint">
        {label}
      </div>
      <div className="tabular mt-1 text-sm font-semibold text-foreground">
        {formatNumber(value)}
      </div>
    </div>
  );
}

/**
 * The sheet subscribes to log lines, warnings and counters, which change on
 * every LogLine. Mount that content only while open, and ask the live adapter
 * to record every log line type only for that time (party hits, deaths and
 * statuses for death recaps are always recorded).
 */
export function DiagnosticsSheet({ open, onClose }: DiagnosticsSheetProps) {
  const setLogCaptureEnabled = useCombatStore(
    (state) => state.setLogCaptureEnabled,
  );

  useEffect(() => {
    if (!open) return;
    setLogCaptureEnabled(true);
    return () => setLogCaptureEnabled(false);
  }, [open, setLogCaptureEnabled]);

  return open ? <DiagnosticsContent onClose={onClose} /> : null;
}

function DiagnosticsContent({ onClose }: Pick<DiagnosticsSheetProps, 'onClose'>) {
  const {
    connection,
    counters,
    warnings,
    logEvents,
    snapshot,
    zone,
    source,
    clearWarnings,
  } = useCombatStore(
    useShallow((state) => ({
      connection: state.connection,
      counters: state.counters,
      warnings: state.warnings,
      logEvents: state.logEvents,
      snapshot: state.snapshot,
      zone: state.zone,
      source: state.source,
      clearWarnings: state.clearWarnings,
    })),
  );
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const now = useNow(1_000);

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), 2_500);
    return () => clearTimeout(timer);
  }, [copyState]);

  const rawSnapshot = useMemo(
    () => (snapshot?.raw ? safeStringify(snapshot.raw) : ''),
    [snapshot],
  );

  const recentLogs = useMemo(
    () => [...logEvents].slice(-14).reverse(),
    [logEvents],
  );
  const recentWarnings = useMemo(
    () => [...warnings].slice(-8).reverse(),
    [warnings],
  );

  const handleCopy = async () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      source,
      connection,
      counters,
      zone,
      encounter: snapshot
        ? {
            encounterId: snapshot.encounterId,
            title: snapshot.title,
            zoneName: snapshot.zoneName,
            durationMs: snapshot.durationMs,
            active: snapshot.active,
            totalDamage: snapshot.totalDamage,
            totalHealing: snapshot.totalHealing,
            combatants: snapshot.combatants.length,
          }
        : null,
      warnings: recentWarnings,
      logLines: recentLogs.map((event) => event.summary),
    };

    if (!navigator.clipboard?.writeText) {
      console.warn('[Diagnostics] Clipboard API is unavailable.');
      setCopyState('error');
      return;
    }

    try {
      await navigator.clipboard.writeText(safeStringify(payload));
      setCopyState('copied');
    } catch (error) {
      console.warn('[Diagnostics] Clipboard write failed.', error);
      setCopyState('error');
    }
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title="Diagnostics"
      description="Death recaps, status uptime, protocol health, recent warnings, and the latest normalized payload."
      width="lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-[10px] text-faint">
            Raw payloads stay in memory and are never uploaded.
          </span>
          <Button variant="secondary" size="sm" onClick={() => void handleCopy()}>
            {copyState === 'copied' ? (
              <Check className="size-3.5" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            {copyState === 'copied'
              ? 'Copied'
              : copyState === 'error'
                ? 'Copy failed'
                : 'Copy diagnostics'}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        <DeathRecapSection />

        <AuraUptimeSection />

        <section>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-semibold text-foreground">Connection</h3>
            <Badge variant={STATUS_VARIANT[connectionTone(connection.status)]}>
              {connection.status}
            </Badge>
          </div>

          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5 text-[11px]">
            <div>
              <dt className="text-faint">Source</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {source ?? 'none'}
              </dd>
            </div>
            <div>
              <dt className="text-faint">Transport</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {connection.transport}
              </dd>
            </div>
            <div>
              <dt className="text-faint">Events received</dt>
              <dd className="tabular mt-0.5 font-medium text-foreground">
                {formatNumber(connection.receivedEvents)}
              </dd>
            </div>
            <div>
              <dt className="text-faint">Last event</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {formatRelativeTime(connection.lastEventAt, now)}
              </dd>
            </div>
            <div>
              <dt className="text-faint">Last heartbeat</dt>
              <dd className="mt-0.5 font-medium text-foreground">
                {formatRelativeTime(connection.lastHeartbeatAt, now)}
              </dd>
            </div>
            <div>
              <dt className="text-faint">Zone</dt>
              <dd className="mt-0.5 truncate font-medium text-foreground">
                {zone?.name ?? snapshot?.zoneName ?? 'unknown'}
                {zone?.contentKind ? ` · ${ZONE_CONTENT_LABELS[zone.contentKind]}` : ''}
              </dd>
            </div>
          </dl>

          {connection.message ? (
            <p className="mt-3 rounded-lg border border-border/70 bg-black/20 px-3 py-2 text-[10px] leading-relaxed text-muted">
              {connection.message}
            </p>
          ) : null}
        </section>

        <section>
          <div className="flex items-center gap-2">
            <Activity className="size-3.5 text-faint" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-foreground">
              Event counters
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Counter label="Snapshots" value={counters.snapshots} />
            <Counter label="Log lines" value={counters.logLines} />
            <Counter label="Party" value={counters.partyChanges} />
            <Counter label="Zone" value={counters.zoneChanges} />
            <Counter label="Player" value={counters.playerChanges} />
            <Counter label="Warnings" value={counters.warnings} />
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <TriangleAlert className="size-3.5 text-faint" aria-hidden="true" />
              <h3 className="text-xs font-semibold text-foreground">
                Protocol warnings
              </h3>
            </div>
            {warnings.length > 0 ? (
              <Button
                variant="ghost"
                size="xs"
                onClick={clearWarnings}
                aria-label="Clear protocol warnings"
              >
                <Trash2 className="size-3" aria-hidden="true" />
                Clear
              </Button>
            ) : null}
          </div>

          {recentWarnings.length === 0 ? (
            <p className="mt-3 text-[11px] text-faint">
              No malformed or rejected events have been reported.
            </p>
          ) : (
            <ul className="mt-3 space-y-2">
              {recentWarnings.map((warning) => (
                <li
                  key={warning.id}
                  className="rounded-lg border border-danger/20 bg-danger/[0.04] px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-danger/90">
                      {warning.eventType}
                    </span>
                    <span className="text-[10px] text-faint">
                      {formatRelativeTime(warning.at, now)}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-muted">
                    {warning.message}
                  </p>
                  {warning.details !== undefined ? (
                    <details className="mt-1.5">
                      <summary className="cursor-pointer text-[10px] text-faint">
                        Payload
                      </summary>
                      <pre className="scrollbar-subtle mt-1 max-h-32 overflow-auto whitespace-pre-wrap break-all rounded bg-black/30 p-2 font-mono text-[9px] text-muted">
                        {safeStringify(warning.details)}
                      </pre>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="flex items-center gap-2">
            <ScrollText className="size-3.5 text-faint" aria-hidden="true" />
            <h3 className="text-xs font-semibold text-foreground">
              Recent log lines
            </h3>
          </div>
          <p className="mt-1 text-[10px] text-faint">
            Every live ACT log line type is captured only while this panel is
            open; party hits, deaths and statuses are always recorded.
          </p>

          {recentLogs.length === 0 ? (
            <p className="mt-3 text-[11px] text-faint">
              No network log lines have been received since this panel opened.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-border/50 rounded-lg border border-border/60">
              {recentLogs.map((event) => (
                <li key={event.id} className="px-3 py-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-[11px] text-muted">
                      {event.summary}
                    </p>
                    <span className="shrink-0 text-[9px] text-faint">
                      {formatRelativeTime(event.timestamp, now)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className="text-xs font-semibold text-foreground">
            Latest raw CombatData
          </h3>
          {rawSnapshot ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-[10px] text-faint">
                Show payload ({snapshot?.combatants.length ?? 0} combatants)
              </summary>
              <pre className="scrollbar-subtle mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border/60 bg-black/30 p-3 font-mono text-[9px] leading-relaxed text-muted">
                {rawSnapshot}
              </pre>
            </details>
          ) : (
            <p className="mt-3 text-[11px] text-faint">
              No CombatData snapshot is available yet.
            </p>
          )}
        </section>
      </div>
    </Sheet>
  );
}
