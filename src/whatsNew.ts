import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { DayKey } from './date';
import type { Log } from './storage';
import { TEST_KEY } from './updates';

/**
 * The What's new popup: shown once, a moment after the app opens, to people
 * who had the app before this version. For the next one, change the version,
 * the release day and the pages (src/components/WhatsNew.tsx).
 */
export const WHATS_NEW_VERSION = '1.0.12';

/**
 * The day it came out. Anyone with food logged before it had the app already;
 * anyone newer has nothing to compare with, so they aren't shown it.
 */
const RELEASED: DayKey = '2026-12-16';

/** The version last seen, or "all" (the screenshot script) for never. */
const SEEN_KEY = 'macrotracker.whatsNew.seen';

/** How long after the main screen is up, and nothing else is open, it waits. */
const DELAY_MS = 900;

/** The web preview's ?whatsnew=1 shows it each time, for checking it. */
const forced =
  Platform.OS === 'web' &&
  typeof window !== 'undefined' &&
  /[?&]whatsnew=1(&|$)/.test(window.location?.search ?? '');

export function hadAppBefore(log: Log, released: DayKey = RELEASED): boolean {
  return Object.keys(log).some((day) => day < released && log[day as DayKey].length > 0);
}

/**
 * Whether the popup is open. `hydrated` is the log having loaded, and `quiet`
 * that nothing else is open (a page, the menu), so it never lands on top of
 * something the person is doing.
 */
export function useWhatsNew(hydrated: boolean, log: Log, quiet: boolean) {
  const [due, setDue] = useState<boolean | null>(null);
  const [open, setOpen] = useState(false);
  // A phone on the test channel sees it every time the app opens, for checking it.
  const [always, setAlways] = useState(forced);

  useEffect(() => {
    void AsyncStorage.multiGet([SEEN_KEY, TEST_KEY]).then(
      ([[, seen], [, test]]) => {
        const every = forced || test === '1';
        setAlways(every);
        setDue(every || (seen !== WHATS_NEW_VERSION && seen !== 'all'));
      },
      () => setDue(false),
    );
  }, []);

  useEffect(() => {
    if (!due || !hydrated) return;
    if (!always && !hadAppBefore(log)) {
      // New since this version: everything's new, so there's nothing to tell.
      setDue(false);
      void AsyncStorage.setItem(SEEN_KEY, WHATS_NEW_VERSION).catch(() => {});
      return;
    }
    if (!quiet) return;
    const timer = setTimeout(() => {
      setDue(false);
      setOpen(true);
    }, DELAY_MS);
    return () => clearTimeout(timer);
  }, [due, always, hydrated, log, quiet]);

  /** Closed by the person: only then is it counted seen. */
  const close = useCallback(() => {
    setOpen(false);
    void AsyncStorage.setItem(SEEN_KEY, WHATS_NEW_VERSION).catch(() => {});
  }, []);

  /** Opened again from Settings. */
  const show = useCallback(() => setOpen(true), []);

  return { open, close, show };
}
