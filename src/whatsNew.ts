import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { hasEarlierData } from './premium/grandfather';

/**
 * The What's new popup: shown once, a moment after the app opens, to people
 * who already used the app. A new download skips it: that version counts seen. For the next one, change the version,
 * the release day and the pages (src/components/WhatsNew.tsx).
 */
export const WHATS_NEW_VERSION = '1.0.12';

/** The version last seen, or "all" (the screenshot script) for never. */
const SEEN_KEY = 'macrotracker.whatsNew.seen';

/** The data that only exists once someone has used the app. */
const USE_KEYS = ['macrotracker.log.v1', 'macrotracker.runner.v1', 'macrotracker.foods.v1', 'macrotracker.meals.v1'];

/**
 * Whether to show it. Never seen any version and no data from before: a new
 * download, which skips it.
 */
export function whatsNewDue(seen: string | null, used: (string | null)[]): boolean {
  if (seen === WHATS_NEW_VERSION || seen === 'all') return false;
  return seen !== null || hasEarlierData(used);
}

/** How long after the main screen is up, and nothing else is open, it waits. */
const DELAY_MS = 900;

/** The web preview's ?whatsnew=1 shows it each time, for checking it. */
const forced =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  /[?&]whatsnew=1(&|$)/.test(window.location?.search ?? '');

/**
 * Whether the popup is open. `hydrated` is the log having loaded, and `quiet`
 * that nothing else is open (a page, the menu), so it never lands on top of
 * something the person is doing.
 */
export function useWhatsNew(hydrated: boolean, quiet: boolean) {
  const [due, setDue] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    void AsyncStorage.multiGet([SEEN_KEY, ...USE_KEYS]).then(
      ([[, seen], ...used]) => {
        if (forced) return setDue(true);
        const show = whatsNewDue(seen, used.map(([, v]) => v));
        // A new download: this version counts seen, so only the next one shows.
        if (!show && seen === null) void AsyncStorage.setItem(SEEN_KEY, WHATS_NEW_VERSION).catch(() => {});
        setDue(show);
      },
      () => setDue(false),
    );
  }, []);

  useEffect(() => {
    if (!due || !hydrated) return;
    if (!quiet) return;
    const timer = setTimeout(() => {
      setDue(false);
      setOpen(true);
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [due, hydrated, quiet]);

  /** Closed by the person: only then is it counted seen. */
  const close = useCallback(() => {
    setOpen(false);
    void AsyncStorage.setItem(SEEN_KEY, WHATS_NEW_VERSION).catch(() => {});
  }, []);

  /** Opened again from Settings. */
  const show = useCallback(() => setOpen(true), []);

  return { open, close, show };
}
