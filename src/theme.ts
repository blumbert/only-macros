import { Platform, StyleSheet, useColorScheme, type ViewStyle } from 'react-native';

import { useAppearance } from './appearance';

export type MacroKey = 'c' | 'p' | 'f';

export const MACROS: { key: MacroKey; letter: string; name: string; kcalPerGram: number }[] = [
  { key: 'c', letter: 'C', name: 'Carbs', kcalPerGram: 4 },
  { key: 'p', letter: 'P', name: 'Protein', kcalPerGram: 4 },
  { key: 'f', letter: 'F', name: 'Fat', kcalPerGram: 9 },
];

export type Palette = {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  /** A recessed section, set into the page: darker than the page around it. */
  well: string;
  wellLine: string;
  /** An empty progress track inside a well. */
  track: string;
  text: string;
  muted: string;
  faint: string;
  accent: string;
  onAccent: string;
  macro: Record<MacroKey, string>;
};

const dark: Palette = {
  bg: '#000000',
  surface: '#1C1C1F',
  surfaceAlt: '#2A2A2E',
  border: '#2C2C30',
  well: '#131315',
  wellLine: '#131315',
  track: '#2A2A2E',
  text: '#FFFFFF',
  muted: '#8E8E95',
  faint: '#5C5C63',
  accent: '#FFFFFF',
  onAccent: '#000000',
  macro: { c: '#FFB020', p: '#5B9BFF', f: '#B98BFF' },
};

const light: Palette = {
  bg: '#F2F2F6',
  surface: '#E6E6EB',
  surfaceAlt: '#E6E6EB',
  border: '#DCDCE2',
  well: '#FFFFFF',
  wellLine: '#FFFFFF',
  track: 'rgba(0,0,0,0.07)',
  text: '#000000',
  muted: '#6C6C73',
  faint: '#A1A1A8',
  accent: '#000000',
  onAccent: '#FFFFFF',
  macro: { c: '#B7791F', p: '#2563EB', f: '#7C3AED' },
};

/** Every border in the app: one thin line. */
export const LINE = StyleSheet.hairlineWidth;

/**
 * Numbers are set in SF Pro Rounded on iPhone, the face Apple's own Fitness
 * and Health apps use for theirs. Words stay in SF Pro.
 */
export const NUMBERS = Platform.select({
  ios: 'ui-rounded',
  web: 'ui-rounded, -apple-system, system-ui, sans-serif',
  default: undefined,
});

/** Corner sizes: page cards, buttons and fields, and small things inside them. */
export const RADIUS = { card: 22, button: 16, field: 14, small: 10 };

/** The page itself: one flat colour, no effects. */
export function page(c: Palette, _isDark?: boolean): ViewStyle {
  return { backgroundColor: c.bg };
}

/**
 * Buttons and other tappable things: a flat fill a step lighter than the
 * sections in dark mode, a soft grey against the white sections in light.
 */
export function lift(isDark: boolean): ViewStyle {
  return { backgroundColor: isDark ? dark.surface : light.surface };
}

/**
 * Sections (the macro fields, totals, recent entries): flat cards, no border
 * or shadow, set apart from the page by colour alone.
 */
export function inset(c: Palette, _isDark?: boolean): ViewStyle {
  return { backgroundColor: c.well, borderWidth: 0, borderColor: c.wellLine, boxShadow: 'none' };
}

/**
 * A main button's colours: the accent, or a quiet grey while it can't be
 * used yet, rather than the accent faded out.
 */
export function primary(c: Palette, enabled: boolean): { fill: string; ink: string } {
  return enabled ? { fill: c.accent, ink: c.onAccent } : { fill: c.surfaceAlt, ink: c.faint };
}

export function useTheme() {
  const system = useColorScheme();
  // Settings can pick light or dark for the app, whatever the phone is set to.
  const choice = useAppearance();
  const scheme = choice === 'system' ? system : choice;
  const isDark = scheme !== 'light';
  return { isDark, c: isDark ? dark : light };
}

/** Thousands separator without relying on Intl being present in the JS engine. */
export function formatNumber(n: number): string {
  const rounded = Math.round(n);
  const s = String(Math.abs(rounded));
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += ',';
    out += s[i];
  }
  return rounded < 0 ? `-${out}` : out;
}

/** Grams render as whole numbers unless the user actually typed a fraction. */
export function formatGrams(n: number): string {
  return Number.isInteger(n) ? formatNumber(n) : (Math.round(n * 10) / 10).toFixed(1);
}
