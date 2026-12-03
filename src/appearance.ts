import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { Appearance, Platform } from 'react-native';

/** Light or dark for the whole app, or whatever the phone is set to. */
export type AppearanceChoice = 'system' | 'light' | 'dark';

const STORAGE_KEY = 'macrotracker.appearance.v1';

let choice: AppearanceChoice = 'system';
let loaded = false;
const listeners = new Set<() => void>();

const isChoice = (v: unknown): v is AppearanceChoice => v === 'system' || v === 'light' || v === 'dark';

/**
 * Tells iOS too, so its own parts of the app (the keyboard, alerts, the
 * sheets' chrome) match. The web build has no such switch; there the app's
 * own colours follow `choice` through useTheme.
 */
function apply() {
  if (Platform.OS === 'web' || typeof Appearance.setColorScheme !== 'function') return;
  Appearance.setColorScheme(choice === 'system' ? null : choice);
}

function emit() {
  for (const l of listeners) l();
}

// Read once at launch. The app waits for it (useAppearanceLoaded), so a
// chosen theme never flashes the phone's own first.
void AsyncStorage.getItem(STORAGE_KEY)
  .then((v) => {
    if (isChoice(v)) choice = v;
  })
  .catch(() => {})
  .finally(() => {
    loaded = true;
    apply();
    emit();
  });

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function setAppearance(next: AppearanceChoice) {
  if (next === choice) return;
  choice = next;
  apply();
  emit();
  void AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
}

/** The person's choice: system, light or dark. */
export function useAppearance(): AppearanceChoice {
  return useSyncExternalStore(subscribe, () => choice, () => choice);
}

/** False until the saved choice has been read. */
export function useAppearanceLoaded(): boolean {
  return useSyncExternalStore(subscribe, () => loaded, () => loaded);
}
