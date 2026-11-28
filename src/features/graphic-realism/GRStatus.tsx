import type { GRStatusTone } from './GRStatusTone';

/**
 * Status is read as a technical signal: a hard-edged mark plus small-caps
 * label, not a pill. Tone carries meaning; shape stays constant.
 */
export function GRStatus({
  label,
  tone,
  title,
}: {
  label: string;
  tone: GRStatusTone;
  title?: string;
}) {
  return (
    <span className={`gr-status gr-status--${tone}`} title={title}>
      <span className="gr-status__mark" aria-hidden="true" />
      <span className="gr-status__label">{label}</span>
    </span>
  );
}

export function GRSectionHead({
  index,
  title,
  meta,
}: {
  index: string;
  title: string;
  meta?: string;
}) {
  return (
    <div className="gr-section-head">
      <span className="gr-index" aria-hidden="true">
        {index}
      </span>
      <h2 className="gr-section-title">{title}</h2>
      {meta ? <span className="gr-section-meta">{meta}</span> : null}
    </div>
  );
}
