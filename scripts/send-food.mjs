// Sends one food to the owner's phone: it waits on the AI search Worker until
// Only Macros next opens on that phone, which adds it to the day given.
//
//   node scripts/send-food.mjs --name "Chipotle chicken bowl" --carbs 95 --protein 52 --fat 38
//   node scripts/send-food.mjs --name "Oatmeal" --carbs 54 --protein 10 --fat 5 --day 2026-11-19
//
// Grams of each macro for the whole amount eaten. --day defaults to today on
// this computer's clock. The request is signed with .keys/inbox-private.pem,
// which never leaves this computer (the laptop and the PC each have their own);
// the Worker only has the public halves.

import { randomBytes, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// ONLY_MACROS_INBOX_URL points it at a local `wrangler dev` for testing.
const INBOX_URL =
  process.env.ONLY_MACROS_INBOX_URL ?? 'https://only-macros-ai-search.williamjaylumbert.workers.dev/inbox';
const KEY_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '.keys', 'inbox-private.pem');

const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const { values } = parseArgs({
  options: {
    name: { type: 'string' },
    carbs: { type: 'string', short: 'c' },
    protein: { type: 'string', short: 'p' },
    fat: { type: 'string', short: 'f' },
    day: { type: 'string' },
  },
});

const grams = (label, raw) => {
  const n = Number(raw ?? 0);
  if (!Number.isFinite(n) || n < 0 || n > 2000) throw new Error(`${label} must be 0 to 2000 grams, got "${raw}"`);
  return Math.round(n * 10) / 10;
};

const now = new Date();
const today = localDay(now);
const day = values.day ?? today;
if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`--day must look like 2026-11-20, got "${day}"`);

const entry = {
  id: `inbox-${now.getTime().toString(36)}-${randomBytes(4).toString('hex')}`,
  day,
  c: grams('carbs', values.carbs),
  p: grams('protein', values.protein),
  f: grams('fat', values.fat),
};
// Today's food keeps the time it was sent; another day's gets the app's usual
// "no particular time".
if (day === today) entry.at = now.getTime();
const name = values.name?.trim().slice(0, 60);
if (name) entry.name = name;
if (entry.c + entry.p + entry.f <= 0) throw new Error('give at least one of --carbs, --protein, --fat');

const body = JSON.stringify(entry);
const time = String(Date.now());
const signature = sign('sha256', Buffer.from(`${time}.${body}`), {
  key: readFileSync(KEY_PATH, 'utf8'),
  dsaEncoding: 'ieee-p1363',
}).toString('base64');

const res = await fetch(INBOX_URL, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'X-Inbox-Time': time, 'X-Inbox-Signature': signature },
  body,
});
const text = await res.text();
if (!res.ok) {
  console.error(`Not sent (HTTP ${res.status}): ${text}`);
  process.exit(1);
}
const kcal = Math.round(entry.c * 4 + entry.p * 4 + entry.f * 9);
console.log(
  `Sent for ${day}: ${entry.name ?? 'food'} — ${entry.c}g carbs, ${entry.p}g protein, ${entry.f}g fat (${kcal} kcal). id ${entry.id}`,
);
