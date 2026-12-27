import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { firstOpened, GRANDFATHER_KEY, hasEarlierData } from './premium/grandfather';

/**
 * The What's New popup: shown once, a moment after the app opens, to people
 * who already used the app, with only what they haven't seen. A new download
 * skips it. Its pages, oldest first; each is drawn in
 * src/components/WhatsNew.tsx. For the next one, add it here (with when
 * everyone got it) and there, and drop the ones that are no longer news.
 */
const NEWS = [
  { key: 'days', version: '1.0.13', at: Date.UTC(2026, 11, 27, 6) },
  { key: 'several', version: '1.0.13.1', at: Date.UTC(2026, 11, 27, 15) },
  { key: 'calendar', version: '1.0.13.1', at: Date.UTC(2026, 11, 27, 15) },
] as const;

export type NewsKey = (typeof NEWS)[number]['key'];

const ALL_NEWS: NewsKey[] = NEWS.map((n) => n.key);

/** Stored once it's been seen. */
export const WHATS_NEW_VERSION = NEWS[NEWS.length - 1].version;

/** The version last seen, or "all" (the screenshot script) for never. */
const SEEN_KEY = 'macrotracker.whatsNew.seen';

/** The data that only exists once someone has used the app. */
const USE_KEYS = ['macrotracker.log.v1', 'macrotracker.runner.v1', 'macrotracker.foods.v1', 'macrotracker.meals.v1'];

/**
 * The pages to show: those since the version last seen, leaving out what was
 * already in the app when this person first opened it (`opened`). Never seen
 * any version and no data from before: a new download, which skips it.
 */
export function newsFor(seen: string | null, opened: number | null, used: (string | null)[]): NewsKey[] {
  if (seen === 'all' || (seen === null && !hasEarlierData(used))) return [];
  const last = NEWS.map((n): string => n.version).lastIndexOf(seen ?? '');
  return NEWS.slice(last + 1)
    .filter((n) => opened === null || opened < n.at)
    .map((n) => n.key);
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
  // The pages in it. Kept after it closes, while it fades out.
  const [keys, setKeys] = useState<NewsKey[]>(ALL_NEWS);
  useEffect(() => {
    void AsyncStorage.multiGet([SEEN_KEY, GRANDFATHER_KEY, ...USE_KEYS]).then(
      ([[, seen], [, opened], ...used]) => {
        if (forced) return setDue(true);
        const news = newsFor(seen, firstOpened(opened), used.map(([, v]) => v));
        // A new download: this version counts seen, so only the next one shows.
        if (!news.length && seen === null) void AsyncStorage.setItem(SEEN_KEY, WHATS_NEW_VERSION).catch(() => {});
        if (news.length) setKeys(news);
        setDue(news.length > 0);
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

  /** Opened again from Settings: all of it. */
  const show = useCallback(() => {
    setKeys(ALL_NEWS);
    setOpen(true);
  }, []);

  return { open, keys, close, show };
}
