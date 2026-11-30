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

interface GraphicRealismPalette {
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

interface GraphicRealismTypography {
  sans: string;
  display: string;
  mono: string;
  bodySize: string;
  labelSize: string;
  tracking: string;
}

interface GraphicRealismGeometry {
  radius: string;
}

interface GraphicRealismChartTokens {
  primary: string;
  comparison: string;
  grid: string;
  axis: string;
  tooltipBackground: string;
}

interface GraphicRealismTokens {
  palette: GraphicRealismPalette;
  typography: GraphicRealismTypography;
  geometry: GraphicRealismGeometry;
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
    bodySize: '13px',
    labelSize: '10px',
    tracking: '0.16em',
  },
  geometry: {
    radius: '2px',
  },
  chart: {
    primary: '#9fc6be',
    comparison: '#5b6264',
    grid: 'rgba(235, 234, 229, 0.09)',
    axis: '#7b8283',
    tooltipBackground: 'rgba(11, 12, 13, 0.96)',
  },
};

/**
 * Emit both the GR-specific variables and the shared variables consumed by
 * Standard components, so dialogs and controls stay coherent in either mode.
 */
export function tokensToCssVariables(tokens: GraphicRealismTokens): string {
  const { palette: p, typography: t, geometry: g } = tokens;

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
    '--gr-body-size': t.bodySize,
    '--gr-label-size': t.labelSize,
    '--gr-tracking': t.tracking,

    '--gr-radius': g.radius,

    '--gr-chart-primary': tokens.chart.primary,
    '--gr-chart-comparison': tokens.chart.comparison,
    '--gr-chart-axis': tokens.chart.axis,
    '--gr-chart-tooltip-background': tokens.chart.tooltipBackground,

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
