import { LineChart as LineChartIcon, Trash2 } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { DpsTrendChart } from '@/features/overlay/DpsTrendChart';
import { useDpsTrend } from '@/features/overlay/useDpsTrend';
import { useTrendDisplay } from '@/features/overlay/useOverlayViewModel';
import { useSettingsStore } from '@/store/settingsStore';
import type { SegmentedOption } from '@/components/ui/segmented';
import { OVERLAY_TEXT_SCALE } from './textScale';

interface CompactTrendPanelProps {
  durationMs?: number;
}

interface TrendSegmentsProps<T extends string> {
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
}

/**
 * Plain-CSS segmented control. The dashboard's `Segmented` relies on Tailwind
 * classes, which the overlay page does not load.
 */
function TrendSegments<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
}: TrendSegmentsProps<T>) {
  return (
    <div className="ol-trend-segments" role="group" aria-label={ariaLabel}>
      {options.map((option) => {
        const active = option.value === value;

        return (
          <button
            key={option.value}
            type="button"
            aria-label={option.ariaLabel}
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={
              active ? 'ol-trend-segment is-active' : 'ol-trend-segment'
            }
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The dashboard's DPS trend, sized for the overlay. Metric, calculation and
 * scope are persisted so they survive an ACT reload.
 */
export function CompactTrendPanel({ durationMs }: CompactTrendPanelProps) {
  const {
    theme,
    textSize,
    metric,
    mode,
    scope,
    setMetric,
    setMode,
    setScope,
  } = useSettingsStore(
    useShallow((state) => ({
      theme: state.theme,
      textSize: state.overlayTextSize,
      metric: state.overlayTrendMetric,
      mode: state.overlayTrendMode,
      scope: state.overlayTrendScope,
      setMetric: state.setOverlayTrendMetric,
      setMode: state.setOverlayTrendMode,
      setScope: state.setOverlayTrendScope,
    })),
  );
  const {
    trendPoints,
    trendPreviousPulls,
    clearPullHistory,
  } = useTrendDisplay();
  const trend = useDpsTrend(trendPoints, {
    metric,
    mode,
    scope,
    setMetric,
    setMode,
    setScope,
  });

  const hasPreviousPulls = trendPreviousPulls.length > 0;

  return (
    <section className="ol-trend" aria-label="DPS trend">
      <div className="ol-trend-controls">
        <TrendSegments
          value={trend.metric}
          options={trend.metricOptions}
          onChange={trend.setMetric}
          ariaLabel="DPS trend metric"
        />
        <TrendSegments
          value={trend.mode}
          options={trend.modeOptions}
          onChange={trend.setMode}
          ariaLabel="DPS trend calculation"
        />
        {trend.metric === 'raid' ? (
          <TrendSegments
            value={trend.scope}
            options={trend.scopeOptions}
            onChange={trend.setScope}
            ariaLabel="Raid DPS chart scope"
          />
        ) : null}
        {hasPreviousPulls && !trend.memberView ? (
          <button
            type="button"
            className="ol-trend-clear"
            onClick={clearPullHistory}
            aria-label="Clear previous pull comparison"
            title={`Clear ${trendPreviousPulls.length} prior pull${trendPreviousPulls.length === 1 ? '' : 's'} shown in grey`}
          >
            <Trash2 aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <div className="ol-trend-plot">
        {trend.hasEnoughData ? (
          <DpsTrendChart
            points={trendPoints}
            previousPulls={trendPreviousPulls}
            metric={trend.metric}
            mode={trend.mode}
            scope={trend.scope}
            durationMs={durationMs}
            theme={theme}
            surface="overlay"
            textScale={OVERLAY_TEXT_SCALE[textSize]}
          />
        ) : (
          <div className="ol-trend-empty">
            <LineChartIcon aria-hidden="true" />
            <p>{trend.emptyMessage}</p>
          </div>
        )}
      </div>

    </section>
  );
}
