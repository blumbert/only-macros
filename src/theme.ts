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
  text: string;
  muted: string;
  faint: string;
  accent: string;
  onAccent: string;
  macro: Record<MacroKey, string>;
};

const dark: Palette = {
  bg: '#0A0B0E',
  surface: '#14171F',
  surfaceAlt: '#1C202B',
  border: '#262B37',
  text: '#F3F5F9',
  muted: '#8C94A5',
  faint: '#5A6172',
  accent: '#F3F5F9',
  onAccent: '#0A0B0E',
  macro: { c: '#FFB020', p: '#5B9BFF', f: '#B98BFF' },
};

const light: Palette = {
  bg: '#F3F4F7',
  surface: '#FFFFFF',
  surfaceAlt: '#EDEFF4',
  border: '#E1E5EC',
  text: '#0D1117',
  muted: '#666E7D',
  faint: '#9AA1AF',
  accent: '#0D1117',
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

/**
 * A soft lift for the main cards. Light mode only: on dark the cards stand
 * out by their colour alone.
 */
export function lift(isDark: boolean): ViewStyle {
  if (isDark) return {};
  return {
    shadowColor: '#0D1117',
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  };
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
