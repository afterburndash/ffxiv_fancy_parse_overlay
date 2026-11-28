/**
 * Graphic Realism design tokens.
 *
 * This is the single source of truth for the experimental presentation. The
 * values are deliberately a different material system from the Standard theme:
 * warm-neutral graphite, hard edges, rule-based hierarchy, and one muted
 * teal signal color. Color carries information; it is never decoration.
 *
 * `tokensToCssVariables` emits plain CSS custom properties so the dashboard
 * (Tailwind) and the compact overlay (CEF-safe plain CSS) share one palette.
 */

export interface GraphicRealismPalette {
  background: string;
  backgroundDeep: string;
  surface: string;
  surfaceSecondary: string;
  surfaceElevated: string;
  border: string;
  divider: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  accentContrast: string;
  positive: string;
  warning: string;
  danger: string;
}

export interface GraphicRealismTypography {
  sans: string;
  display: string;
  mono: string;
  kickerSize: string;
  titleSize: string;
  metricSize: string;
  bodySize: string;
  labelSize: string;
  tracking: string;
}

export interface GraphicRealismSpacing {
  unit: string;
  tight: string;
  base: string;
  wide: string;
  section: string;
}

export interface GraphicRealismGeometry {
  radius: string;
  rule: string;
  markerWidth: string;
  jobMarkWidth: string;
}

export interface GraphicRealismShadows {
  panel: string;
  raised: string;
}

export interface GraphicRealismOpacity {
  panel: number;
  comparisonLine: number;
  grid: number;
  statusMuted: number;
}

export interface GraphicRealismJobTokens {
  /** Job identity colors come from core/models/jobs.ts; they are accents only. */
  accentOpacity: number;
  markWidth: string;
  fallback: string;
}

export interface GraphicRealismChartTokens {
  primary: string;
  comparison: string;
  comparisonRecent: string;
  grid: string;
  axis: string;
  tooltipBackground: string;
  positive: string;
  danger: string;
}

export interface GraphicRealismTokens {
  palette: GraphicRealismPalette;
  typography: GraphicRealismTypography;
  spacing: GraphicRealismSpacing;
  geometry: GraphicRealismGeometry;
  shadows: GraphicRealismShadows;
  opacity: GraphicRealismOpacity;
  job: GraphicRealismJobTokens;
  chart: GraphicRealismChartTokens;
}

export const GRAPHIC_REALISM_TOKENS: GraphicRealismTokens = {
  palette: {
    background: '#0b0c0d',
    backgroundDeep: '#070809',
    surface: '#15181a',
    surfaceSecondary: '#1b1f22',
    surfaceElevated: '#23282b',
    border: '#343a3e',
    divider: '#252a2d',
    textPrimary: '#ebeae5',
    textSecondary: '#aeb2b1',
    textMuted: '#7b8283',
    accent: '#7ea9a2',
    accentStrong: '#56847d',
    accentContrast: '#0a1211',
    positive: '#7fa98b',
    warning: '#c89a4a',
    danger: '#c8605c',
  },
  typography: {
    sans: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif",
    display: "Bahnschrift, 'DIN Alternate', 'Segoe UI', sans-serif",
    mono: "Consolas, 'Cascadia Mono', 'Courier New', monospace",
    kickerSize: '10px',
    titleSize: '30px',
    metricSize: '34px',
    bodySize: '13px',
    labelSize: '10px',
    tracking: '0.16em',
  },
  spacing: {
    unit: '4px',
    tight: '8px',
    base: '12px',
    wide: '20px',
    section: '32px',
  },
  geometry: {
    radius: '2px',
    rule: '1px',
    markerWidth: '3px',
    jobMarkWidth: '2px',
  },
  shadows: {
    panel: 'none',
    raised: '0 1px 0 rgba(255, 255, 255, 0.04)',
  },
  opacity: {
    panel: 0.94,
    comparisonLine: 0.35,
    grid: 0.11,
    statusMuted: 0.7,
  },
  job: {
    accentOpacity: 0.9,
    markWidth: '2px',
    fallback: '#9aa1a3',
  },
  chart: {
    primary: '#9fc6be',
    comparison: '#5b6264',
    comparisonRecent: '#7b8283',
    grid: 'rgba(235, 234, 229, 0.09)',
    axis: '#7b8283',
    tooltipBackground: 'rgba(11, 12, 13, 0.96)',
    positive: '#7fa98b',
    danger: '#c8605c',
  },
};

/**
 * Emit both the GR-specific variables and the shared variables consumed by
 * Standard components, so dialogs and controls stay coherent in either mode.
 */
export function tokensToCssVariables(tokens: GraphicRealismTokens): string {
  const { palette: p, typography: t, spacing: s, geometry: g } = tokens;

  const declarations: Record<string, string> = {
    '--gr-background': p.background,
    '--gr-background-deep': p.backgroundDeep,
    '--gr-surface': p.surface,
    '--gr-surface-secondary': p.surfaceSecondary,
    '--gr-surface-elevated': p.surfaceElevated,
    '--gr-border': p.border,
    '--gr-divider': p.divider,
    '--gr-text-primary': p.textPrimary,
    '--gr-text-secondary': p.textSecondary,
    '--gr-text-muted': p.textMuted,
    '--gr-accent': p.accent,
    '--gr-accent-strong': p.accentStrong,
    '--gr-accent-contrast': p.accentContrast,
    '--gr-positive': p.positive,
    '--gr-warning': p.warning,
    '--gr-danger': p.danger,

    '--gr-font-sans': t.sans,
    '--gr-font-display': t.display,
    '--gr-font-mono': t.mono,
    '--gr-kicker-size': t.kickerSize,
    '--gr-title-size': t.titleSize,
    '--gr-metric-size': t.metricSize,
    '--gr-body-size': t.bodySize,
    '--gr-label-size': t.labelSize,
    '--gr-tracking': t.tracking,

    '--gr-space-unit': s.unit,
    '--gr-space-tight': s.tight,
    '--gr-space-base': s.base,
    '--gr-space-wide': s.wide,
    '--gr-space-section': s.section,

    '--gr-radius': g.radius,
    '--gr-rule': g.rule,
    '--gr-marker-width': g.markerWidth,
    '--gr-job-mark-width': g.jobMarkWidth,
    '--gr-job-accent-opacity': String(tokens.job.accentOpacity),

    '--gr-chart-primary': tokens.chart.primary,
    '--gr-chart-comparison': tokens.chart.comparison,
    '--gr-chart-comparison-recent': tokens.chart.comparisonRecent,
    '--gr-chart-grid': tokens.chart.grid,
    '--gr-chart-axis': tokens.chart.axis,
    '--gr-chart-tooltip-background': tokens.chart.tooltipBackground,
    '--gr-chart-positive': tokens.chart.positive,
    '--gr-chart-danger': tokens.chart.danger,

    // Shared variables, overridden with intentionally different values so
    // settings sheets, controls, and focus rings inherit the GR material.
    '--background': p.background,
    '--background-deep': p.backgroundDeep,
    '--surface': p.surface,
    '--surface-raised': p.surfaceElevated,
    '--border': p.border,
    '--foreground': p.textPrimary,
    '--muted': p.textSecondary,
    '--faint': p.textMuted,
    '--accent': p.accent,
    '--accent-strong': p.accentStrong,
    '--accent-contrast': p.accentContrast,
    '--success': p.positive,
    '--warning': p.warning,
    '--danger': p.danger,
    '--app-font-sans': t.sans,
    '--grid-line': tokens.chart.grid,
    '--glow-a': 'transparent',
    '--glow-b': 'transparent',
  };

  return Object.entries(declarations)
    .map(([name, value]) => `${name}: ${value};`)
    .join('\n  ');
}

export const GRAPHIC_REALISM_CSS = `:root[data-visual='graphic-realism'] {\n  ${tokensToCssVariables(GRAPHIC_REALISM_TOKENS)}\n}`;
