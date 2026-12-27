// Only Macros AI food search: a Cloudflare Worker between the app and Claude.
//
// The app can't call Claude itself — the API key would ship inside it, and
// anyone could pull it out. So the app sends the typed description here; this
// checks the caller is a Premium subscriber (RevenueCat), holds them to a
// monthly search cap, and asks Claude (Haiku 5.5 with web search) to estimate
// the macros, returning one structured report.
//
// Nothing is stored except a per-subscriber monthly count and a short-lived
// entitlement cache, both keyed by RevenueCat's anonymous app user id. The
// search text itself is not logged or kept here.
//
// It also holds the owner's food inbox (/inbox): food the owner sends from
// the laptop or PC with scripts/send-food.mjs, signed with that computer's own
// key, waits here until the owner's phone picks it up. Only that phone ever asks; no
// one else's app contacts the inbox.

import Anthropic from '@anthropic-ai/sdk';

export interface Env {
  ANTHROPIC_API_KEY: string;
  REVENUECAT_SECRET_KEY: string;
  USAGE: KVNamespace;
  /** Base64 SPKI of each P-256 key that may sign inbox entries, one per computer. */
  INBOX_PUBLIC_KEYS: string[];
  /** Hex SHA-256 of the owner's RevenueCat app user id. */
  OWNER_ID_SHA256: string;
}

// Haiku 5.5 matched Opus 5.5 on branded foods (same sources, same numbers)
// in a six-food comparison in November 2026, at about a tenth of the cost:
// roughly 1.5 cents a search against 14, so even a subscriber who uses all
// 60 searches costs about $1.50 a month.
const MODEL = 'claude-haiku-5-5';
const ENTITLEMENT = 'premium';
const MONTHLY_LIMIT = 60;
const MAX_QUERY = 200;
/** A search that keeps pausing to search again is stopped after this many rounds. */
const MAX_ROUNDS = 4;

const SYSTEM = `You estimate the carbohydrate, protein and fat in a food someone ate, for a macro-tracking app.

Always search before you answer; never give figures from memory alone.
- A named brand or product: search for that product, and prefer the maker's own site or a retailer listing that shows the label. If you can't find it, base the estimate on similar products and say so.
- A generic food with no brand: look it up in USDA FoodData Central (fdc.nal.usda.gov) and, where the food is usually bought packaged, check the labels of one or two of the biggest brands too. Use figures in the middle of what you find.

Generic descriptions can cover foods with very different nutrition. "Turkey" could be deli lunch meat, which is mostly water, or roasted breast, which has nearly twice the protein by weight. Pick what the words most likely mean, and say in the explanation which one you assumed, so the person can tell at a glance if it's the wrong one.

Work out the amount the person described: convert it into servings of the label's serving size (for example "half a quart" of ice cream is 4 servings of 1/2 cup). If no amount is given, assume one serving.

When you are done, call report_nutrition exactly once with the per-serving figures and the number of servings. Keep the explanation to one or two plain sentences: what the numbers are based on, and any assumption you made about the amount. List only sources you actually used.`;

const REPORT_TOOL: Anthropic.Beta.BetaTool = {
  name: 'report_nutrition',
  description: 'Report the macro estimate for the food described. Call exactly once, at the end.',
  strict: true,
  input_schema: {
    type: 'object',
    additionalProperties: false,
    required: [
      'food_name',
      'serving_size',
      'servings',
      'per_serving',
      'basis',
      'explanation',
      'sources',
    ],
    properties: {
      food_name: { type: 'string', description: 'Short name, e.g. "Hornstra Farms Cow Tracks ice cream".' },
      serving_size: { type: 'string', description: 'One serving as the label states it, e.g. "1/2 cup (66g)".' },
      servings: { type: 'number', description: 'How many servings the described amount is.' },
      per_serving: {
        type: 'object',
        additionalProperties: false,
        required: ['carbs_g', 'protein_g', 'fat_g', 'calories'],
        properties: {
          carbs_g: { type: 'number' },
          protein_g: { type: 'number' },
          fat_g: { type: 'number' },
          calories: { type: 'number' },
        },
      },
      basis: {
        type: 'string',
        enum: ['product_label', 'similar_products', 'general_knowledge'],
        description:
          'What the per-serving numbers come from: product_label for the product\'s own label, similar_products for labels of comparable products, general_knowledge for a generic food\'s typical values from a reference such as USDA.',
      },
      explanation: { type: 'string' },
      sources: {
        type: 'array',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['title', 'url'],
          properties: { title: { type: 'string' }, url: { type: 'string' } },
        },
      },
    },
  },
};

type Report = {
  food_name: string;
  serving_size: string;
  servings: number;
  per_serving: { carbs_g: number; protein_g: number; fat_g: number; calories: number };
  basis: 'product_label' | 'similar_products' | 'general_knowledge';
  explanation: string;
  sources: { title: string; url: string }[];
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const monthKey = (id: string) => `n:${id}:${new Date().toISOString().slice(0, 7)}`;

/** Whether this RevenueCat user has an active Premium entitlement. Cached briefly. */
async function isPremium(env: Env, appUserId: string): Promise<boolean> {
  const cacheKey = `e:${appUserId}`;
  const cached = await env.USAGE.get(cacheKey);
  if (cached !== null) return cached === '1';

  const res = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
    { headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}` } },
  );
  if (!res.ok) throw new Error(`RevenueCat ${res.status}`);
  const body = (await res.json()) as {
    subscriber?: { entitlements?: Record<string, { expires_date: string | null }> };
  };
  const ent = body.subscriber?.entitlements?.[ENTITLEMENT];
  const active = !!ent && (ent.expires_date === null || Date.parse(ent.expires_date) > Date.now());
  // Ten minutes: long enough to spare RevenueCat a call per search, short
  // enough that a fresh purchase or a lapse shows up quickly.
  await env.USAGE.put(cacheKey, active ? '1' : '0', { expirationTtl: 600 });
  return active;
}

async function estimate(env: Env, query: string): Promise<Report | null> {
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: query }];

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      system: SYSTEM,
      tools: [
        // Haiku has the original search tool, not the 2026 one with dynamic
        // filtering; at Haiku's prices reading whole results costs little.
        { type: 'web_search_20250305', name: 'web_search', max_uses: 3 },
        REPORT_TOOL,
      ],
      messages,
    });

    const report = response.content.find(
      (b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use' && b.name === 'report_nutrition',
    );
    if (report) return report.input as Report;

    // A long server-side search turn can pause; send the turn back as-is and
    // let it carry on.
    if (response.stop_reason === 'pause_turn') {
      messages.push({ role: 'assistant', content: response.content });
      continue;
    }
    return null;
  }
  return null;
}

// ---- The owner's food inbox ------------------------------------------------

/** How far a signed request's clock may be from ours. */
const SIGNATURE_WINDOW_MS = 5 * 60 * 1000;
/** Food the phone hasn't picked up in this long is dropped. */
const INBOX_TTL_S = 30 * 24 * 3600;
const INBOX_PREFIX = 'i:';
const ENTRY_ID = /^[a-z0-9-]{8,64}$/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_GRAMS = 2000;
const MAX_NAME_LEN = 60;

type InboxEntry = { id: string; day: string; at?: number; c: number; p: number; f: number; name?: string };

const bytes = (b64: string) => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Whether the caller is the owner's phone, by its RevenueCat id. */
async function isOwner(request: Request, env: Env): Promise<boolean> {
  const id = request.headers.get('X-App-User-Id')?.trim();
  return !!id && (await sha256Hex(id)) === env.OWNER_ID_SHA256;
}

/**
 * Whether `body` was signed by one of the owner's computers: an ECDSA P-256 signature
 * (raw r||s, base64) over `${time}.${body}`, with `time` close to now so a
 * captured request can't be replayed later.
 */
async function signedByOwner(request: Request, env: Env, body: string): Promise<boolean> {
  const time = request.headers.get('X-Inbox-Time') ?? '';
  const signature = request.headers.get('X-Inbox-Signature') ?? '';
  if (!/^\d{10,16}$/.test(time) || !signature) return false;
  if (Math.abs(Date.now() - Number(time)) > SIGNATURE_WINDOW_MS) return false;
  const signed = new TextEncoder().encode(`${time}.${body}`);
  for (const publicKey of env.INBOX_PUBLIC_KEYS) {
    try {
      const key = await crypto.subtle.importKey(
        'spki',
        bytes(publicKey),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify'],
      );
      if (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(signature), signed)) return true;
    } catch {
      // Not this one.
    }
  }
  return false;
}

const grams = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX_GRAMS;

/** The entry if it's well formed, else null. */
function toEntry(raw: unknown): InboxEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const e = raw as Record<string, unknown>;
  if (typeof e.id !== 'string' || !ENTRY_ID.test(e.id)) return null;
  if (typeof e.day !== 'string' || !DAY_KEY.test(e.day)) return null;
  if (!grams(e.c) || !grams(e.p) || !grams(e.f)) return null;
  if ((e.c as number) + (e.p as number) + (e.f as number) <= 0) return null;
  const entry: InboxEntry = { id: e.id, day: e.day, c: e.c as number, p: e.p as number, f: e.f as number };
  if (typeof e.at === 'number' && Number.isFinite(e.at) && e.at > 0) entry.at = e.at;
  const name = typeof e.name === 'string' ? e.name.trim().slice(0, MAX_NAME_LEN) : '';
  if (name) entry.name = name;
  return entry;
}

async function inbox(request: Request, env: Env, path: string): Promise<Response> {
  // Sending: from the laptop or PC, signed.
  if (path === '/inbox' && request.method === 'POST') {
    const body = await request.text();
    if (!(await signedByOwner(request, env, body))) return json({ error: 'unauthorized' }, 401);
    let entry: InboxEntry | null = null;
    try {
      entry = toEntry(JSON.parse(body));
    } catch {
      // Falls through to bad_request.
    }
    if (!entry) return json({ error: 'bad_request' }, 400);
    // The entry rides in the key's metadata, so one list call returns them
    // all. Sending the same id twice just rewrites it.
    await env.USAGE.put(INBOX_PREFIX + entry.id, '', { metadata: entry, expirationTtl: INBOX_TTL_S });
    return json({ ok: true, entry });
  }

  // Everything else is the phone, and only the owner's. Anyone else gets the
  // same answer as a path that doesn't exist.
  if (!(await isOwner(request, env))) return json({ error: 'not_found' }, 404);

  if (path === '/inbox' && request.method === 'GET') {
    const listed = await env.USAGE.list<InboxEntry>({ prefix: INBOX_PREFIX });
    const entries = listed.keys.map((k) => toEntry(k.metadata)).filter((e): e is InboxEntry => !!e);
    return json({ entries });
  }

  // Picked up: the phone has saved these, so forget them.
  if (path === '/inbox/ack' && request.method === 'POST') {
    let ids: string[] = [];
    try {
      const body = (await request.json()) as { ids?: unknown };
      if (Array.isArray(body.ids)) ids = body.ids.filter((id): id is string => typeof id === 'string' && ENTRY_ID.test(id));
    } catch {
      return json({ error: 'bad_request' }, 400);
    }
    await Promise.all(ids.slice(0, 100).map((id) => env.USAGE.delete(INBOX_PREFIX + id)));
    return json({ ok: true });
  }

  return json({ error: 'not_found' }, 404);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/inbox' || url.pathname === '/inbox/ack') return inbox(request, env, url.pathname);
    if (url.pathname !== '/search') return json({ error: 'not_found' }, 404);
    if (request.method !== 'POST') return json({ error: 'method' }, 405);

    const appUserId = request.headers.get('X-App-User-Id')?.trim();
    if (!appUserId) return json({ error: 'not_subscribed' }, 401);

    let query = '';
    try {
      const body = (await request.json()) as { query?: unknown };
      query = typeof body.query === 'string' ? body.query.trim() : '';
    } catch {
      return json({ error: 'bad_request' }, 400);
    }
    if (query.length < 2 || query.length > MAX_QUERY) return json({ error: 'bad_request' }, 400);

    try {
      if (!(await isPremium(env, appUserId))) return json({ error: 'not_subscribed' }, 403);
    } catch {
      return json({ error: 'unavailable' }, 503);
    }

    const key = monthKey(appUserId);
    const used = Number((await env.USAGE.get(key)) ?? '0');
    if (used >= MONTHLY_LIMIT) {
      return json({ error: 'limit', used, limit: MONTHLY_LIMIT }, 429);
    }

    let result: Report | null;
    try {
      result = await estimate(env, query);
    } catch {
      return json({ error: 'unavailable' }, 503);
    }
    if (!result) return json({ error: 'no_result', used, limit: MONTHLY_LIMIT }, 422);

    // Counted only once a search has actually produced an answer. Forty days
    // covers the month this belongs to with room to spare.
    await env.USAGE.put(key, String(used + 1), { expirationTtl: 40 * 24 * 3600 });
    return json({ result, used: used + 1, limit: MONTHLY_LIMIT });
  },
};
