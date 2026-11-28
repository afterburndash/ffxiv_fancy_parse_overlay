import { describe, expect, it } from 'vitest';
import {
  GRAPHIC_REALISM_CSS,
  GRAPHIC_REALISM_TOKENS,
  tokensToCssVariables,
} from '@/theme/graphicRealismTokens';

describe('Graphic Realism design tokens', () => {
  it('defines every token category the presentation consumes', () => {
    const tokens = GRAPHIC_REALISM_TOKENS;

    expect(tokens.palette.background).toBeTruthy();
    expect(tokens.palette.surface).toBeTruthy();
    expect(tokens.palette.surfaceSecondary).toBeTruthy();
    expect(tokens.palette.surfaceElevated).toBeTruthy();
    expect(tokens.palette.border).toBeTruthy();
    expect(tokens.palette.divider).toBeTruthy();
    expect(tokens.palette.textPrimary).toBeTruthy();
    expect(tokens.palette.textSecondary).toBeTruthy();
    expect(tokens.palette.textMuted).toBeTruthy();
    expect(tokens.palette.accent).toBeTruthy();
    expect(tokens.palette.positive).toBeTruthy();
    expect(tokens.palette.warning).toBeTruthy();
    expect(tokens.palette.danger).toBeTruthy();
    expect(tokens.job.fallback).toBeTruthy();
    expect(tokens.typography.display).toBeTruthy();
    expect(tokens.spacing.section).toBeTruthy();
    expect(tokens.geometry.radius).toBeTruthy();
    expect(tokens.shadows.panel).toBeTruthy();
    expect(tokens.opacity.panel).toBeGreaterThan(0);
    expect(tokens.chart.primary).toBeTruthy();
  });

  it('uses a palette distinct from the Standard accent themes', () => {
    expect(GRAPHIC_REALISM_TOKENS.palette.accent).not.toBe('#7ee7f5');
    expect(GRAPHIC_REALISM_TOKENS.palette.accent).not.toBe('#b79cff');
    expect(GRAPHIC_REALISM_TOKENS.palette.accent).not.toBe('#8fc9ff');
    expect(GRAPHIC_REALISM_TOKENS.palette.background).not.toBe('#070b10');
  });

  it('emits plain custom properties scoped to the visual mode', () => {
    expect(GRAPHIC_REALISM_CSS).toContain(
      ":root[data-visual='graphic-realism']",
    );
    expect(GRAPHIC_REALISM_CSS).toContain('--gr-chart-primary');
    expect(GRAPHIC_REALISM_CSS).toContain('--gr-font-display');
    expect(tokensToCssVariables(GRAPHIC_REALISM_TOKENS)).not.toContain(
      'color-mix',
    );
  });
});
