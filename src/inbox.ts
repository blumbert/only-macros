// Food the owner sends from the laptop (scripts/send-food.mjs) waits on the AI
// search Worker until the owner's phone picks it up, the next time the app opens.
//
// Only the owner's phone ever asks. The app compares a fingerprint of its
// RevenueCat id with the owner's; on anyone else's phone nothing here contacts the
// server. Sending needs a key that never leaves the laptop, so knowing the
// phone's id doesn't let anyone add food.

import AsyncStorage from '@react-native-async-storage/async-storage';

import { fromDayKey, isDayKey, type DayKey } from './date';
import { AI_SEARCH_URL } from './links';
import { sha256Hex } from './sha256';
import { MAX_NAME, type Entry, type Log } from './storage';

/** SHA-256 of the owner's RevenueCat app user id. The id itself isn't written anywhere public. */
const OWNER_ID_SHA256 = 'c3c5af489b4324da9bcd64f2d515d9a88c38c5a31bae226eb7cfce6dae10c14a';

export const INBOX_URL = AI_SEARCH_URL.replace(/\/search$/, '/inbox');

const SEEN_KEY = 'macrotracker.inbox.seen.v1';
const MAX_SEEN = 200;
const TIMEOUT_MS = 15_000;
const MAX_GRAMS = 2000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type InboxEntry = {
  id: string;
  day: DayKey;
  /** When it was sent, for food sent for the day it was eaten. */
  at?: number;
  c: number;
  p: number;
  f: number;
  name?: string;
};

export const isOwner = (appUserId: string | null | undefined): boolean =>
  !!appUserId && sha256Hex(appUserId) === OWNER_ID_SHA256;

const grams = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_GRAMS;

/** What the server sent, keeping only entries that are well formed. */
export function parseInbox(raw: unknown): InboxEntry[] {
  const list = (raw as { entries?: unknown } | null)?.entries;
  if (!Array.isArray(list)) return [];
  const out: InboxEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    if (typeof e.id !== 'string' || !/^[a-z0-9-]{8,64}$/.test(e.id)) continue;
    if (!isDayKey(e.day) || !grams(e.c) || !grams(e.p) || !grams(e.f)) continue;
    if (e.c + e.p + e.f <= 0) continue;
    const entry: InboxEntry = { id: e.id, day: e.day, c: e.c, p: e.p, f: e.f };
    if (typeof e.at === 'number' && Number.isFinite(e.at)) entry.at = e.at;
    const name = typeof e.name === 'string' ? e.name.trim().slice(0, MAX_NAME) : '';
    if (name) entry.name = name;
    out.push(entry);
  }
  return out;
}

/**
 * The entries as log rows, by day. A row keeps the time it was sent when that
 * falls on its own day, and otherwise gets local noon, the app's usual "no
 * particular time" for a day filled in later.
 */
export function inboxToLog(entries: InboxEntry[]): Log {
  const log: Log = {};
  for (const e of entries) {
    const start = fromDayKey(e.day).getTime();
    const at = e.at !== undefined && e.at >= start && e.at < start + DAY_MS ? e.at : start + DAY_MS / 2;
    const row: Entry = { id: e.id, at, c: e.c, p: e.p, f: e.f };
    if (e.name) row.name = e.name;
    (log[e.day] = log[e.day] ?? []).push(row);
  }
  for (const rows of Object.values(log)) rows.sort((x, y) => x.at - y.at);
  return log;
}

async function call(path: string, appUserId: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(INBOX_URL + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', 'X-App-User-Id': appUserId },
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchInbox(appUserId: string): Promise<InboxEntry[]> {
  const res = await call('', appUserId);
  if (!res.ok) return [];
  return parseInbox(await res.json());
}

/** Tells the server these are saved on the phone, so it can forget them. */
export async function ackInbox(appUserId: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await call('/ack', appUserId, { method: 'POST', body: JSON.stringify({ ids }) });
}

/**
 * Ids already received. The server can take a minute to forget an entry after
 * it's picked up, and one deleted from the log in that minute mustn't come back.
 */
export async function loadSeen(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((id) => typeof id === 'string') : []);
  } catch {
    return new Set();
  }
}

export async function markSeen(ids: string[]): Promise<void> {
  const seen = await loadSeen();
  const next = [...seen].filter((id) => !ids.includes(id)).concat(ids).slice(-MAX_SEEN);
  try {
    await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(next));
  } catch {
    // Without it, the worst case is a deleted entry coming back once.
  }
}
