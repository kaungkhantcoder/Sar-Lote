import type { ColorMode, StickyColor, ThemeId } from '../../lib/schemas.ts';

export interface ThemePaletteMeta {
  id: ThemeId;
  defaultMode: ColorMode;
  swatches: {
    light: { canvas: string; surface: string; accent: string; ink: string };
    dark: { canvas: string; surface: string; accent: string; ink: string };
  };
}

export const THEME_PALETTES: readonly ThemePaletteMeta[] = [
  {
    id: 'matcha',
    defaultMode: 'light',
    swatches: {
      light: { canvas: '#FAF9F6', surface: '#FFFFFF', accent: '#1F6F54', ink: '#1B1E1A' },
      dark: { canvas: '#101411', surface: '#171D18', accent: '#6EE7B7', ink: '#EEF2EE' },
    },
  },
  {
    id: 'strawberry',
    defaultMode: 'light',
    swatches: {
      light: { canvas: '#FFF8FA', surface: '#FFFFFF', accent: '#BE3060', ink: '#26161C' },
      dark: { canvas: '#161013', surface: '#1F161A', accent: '#F48FB1', ink: '#F7EFF2' },
    },
  },
  {
    id: 'blueberry',
    defaultMode: 'light',
    swatches: {
      light: { canvas: '#F6F8FC', surface: '#FFFFFF', accent: '#2B54D1', ink: '#131B2E' },
      dark: { canvas: '#0E121A', surface: '#151B26', accent: '#82A8FF', ink: '#EFF3FA' },
    },
  },
  {
    id: 'midnight',
    defaultMode: 'dark',
    swatches: {
      light: { canvas: '#F4F5F8', surface: '#FFFFFF', accent: '#181B24', ink: '#111318' },
      dark: { canvas: '#0B0C10', surface: '#14161D', accent: '#7CE69E', ink: '#F3F4F6' },
    },
  },
] as const;

export const STICKY_SWATCH_META: Record<
  StickyColor,
  { label: string; dotHex: string; bgVar: string; inkVar: string }
> = {
  mint: {
    label: 'Mint',
    dotHex: '#6EE7B7',
    bgVar: 'var(--sticky-mint-bg)',
    inkVar: 'var(--sticky-mint-ink)',
  },
  rose: {
    label: 'Rose',
    dotHex: '#F9A8D4',
    bgVar: 'var(--sticky-rose-bg)',
    inkVar: 'var(--sticky-rose-ink)',
  },
  butter: {
    label: 'Butter',
    dotHex: '#FDE047',
    bgVar: 'var(--sticky-butter-bg)',
    inkVar: 'var(--sticky-butter-ink)',
  },
  sky: {
    label: 'Sky',
    dotHex: '#7DD3FC',
    bgVar: 'var(--sticky-sky-bg)',
    inkVar: 'var(--sticky-sky-ink)',
  },
  lavender: {
    label: 'Lavender',
    dotHex: '#C4B5FD',
    bgVar: 'var(--sticky-lavender-bg)',
    inkVar: 'var(--sticky-lavender-ink)',
  },
};

export const TYPOGRAPHY_TOKENS = [
  { role: 'Display', family: 'Bricolage Grotesque', spec: '600 / 700 · balance' },
  { role: 'Body & UI', family: 'Plus Jakarta Sans', spec: '400 / 600 · 15px / 1.6' },
  { role: 'Tabular Metrics', family: 'JetBrains Mono', spec: 'tabular-nums · 12px–14px' },
] as const;

export const RADII_TOKENS = [
  { name: '--radius-sm', value: '8px', usage: 'Buttons, inputs, segmented controls' },
  { name: '--radius-md', value: '14px', usage: 'Surface cards & sticky notes' },
  { name: '--radius-lg', value: '20px', usage: 'Modals & drawer panels' },
  { name: '--radius-sticker', value: '24px', usage: 'Die-cut sticker badges' },
] as const;
