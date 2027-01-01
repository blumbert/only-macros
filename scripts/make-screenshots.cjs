// Generates the App Store screenshots: the app's real screens, rendered from
// its web build at iPhone size with seeded data, framed in a phone and
// captioned. Output is opaque PNG (App Store Connect rejects alpha) at the
// 6.9" (1290x2796) and 6.5" (1284x2778) sizes.
//
// The tooling stays out of the app's own dependencies:
//   npm i --prefix <dir> puppeteer-core sharp
//   npx expo start --web --port 8082          (in another terminal)
//   SHOT_DEPS=<dir> node scripts/make-screenshots.cjs [outDir]
// Uses Microsoft Edge (SHOT_BROWSER to point at another Chromium).
//
// The web build has no Vision module, so the label scan is fed a real label's
// text through `globalThis.ExpoDomWebView`, the hook expo-modules-core's web
// build reads native modules from. Everything after that is the app's own
// code path: picker, parser, form.

const fs = require('fs');
const path = require('path');

const DEPS = process.env.SHOT_DEPS;
const load = (m) => require(require.resolve(m, DEPS ? { paths: [DEPS] } : undefined));
const puppeteer = load('puppeteer-core');
const sharp = load('sharp');

// ?premium=1 unlocks Premium in the dev web build (src/premium/preview.ts), and
// makes Smart Search answer with the app's built-in example, never the server.
const APP_URL = process.env.SHOT_URL || 'http://localhost:8082/?premium=1';
const BROWSER =
  process.env.SHOT_BROWSER || 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const OUT = path.resolve(process.argv[2] || 'store-screenshots');

const SIZES = [
  { name: '6.9in', width: 1290, height: 2796 },
  { name: '6.5in', width: 1284, height: 2778 },
];

// An iPhone's logical width; the status bar is drawn by the frame above it.
const PHONE = { width: 393, height: 852, statusBar: 54 };

// A dark page with a quiet glow at the top. The glow and the highlighted line
// take turns in the app's macro colours, in its order: carbs, protein, fat.
const TONES = [
  { glow: '#33270f', fade: '#17140f', highlight: '#FFB020' },
  { glow: '#182d50', fade: '#0f1a2e', highlight: '#5B9BFF' },
  { glow: '#2b2350', fade: '#171430', highlight: '#B98BFF' },
];

// The day the pictures are taken on, so the calendar always shows a full month.
const SHOT_DAY = process.env.SHOT_DAY || '2026-12-31T16:00:00';

// Daily Targets, Smart Search, Runner fueling and Meals & Recipes need Premium.
// The captions leave that out, by choice; the App Store description says
// which features are Premium (Guideline 2.3.2). The main screen is a Premium
// user's, with its targets on.
const SHOTS = [
  { file: '1-log', title: 'Log macros<br><em>in seconds.</em>', sub: 'One screen. No sign-in.' },
  { file: '2-search', title: 'Describe it.<br><em>Get the macros.</em>', sub: 'Any food, brand or restaurant.' },
  { file: '3-runner', title: 'Daily targets<br><em>for runners.</em>', sub: 'Not a runner? You get targets too.' },
  { file: '4-meals', title: 'Whole meals<br><em>in one go.</em>', sub: 'Save your usuals once.' },
  { file: '5-targets', title: 'Know your<br><em>numbers.</em>', sub: 'Targets made from your goal.' },
  { file: '6-scan', title: 'Snap a label.<br><em>Done.</em>', sub: 'Read right on your phone.' },
  { file: '7-recipes', title: 'Save your<br><em>recipes.</em>', sub: 'Built from your foods.' },
  { file: '8-foods', title: 'Your foods,<br><em>saved.</em>', sub: 'Save once. Add any time.' },
  { file: '9-calendar', title: 'Every day<br><em>at a glance.</em>', sub: 'See your whole month.' },
];

// The FDA's sample label, as Vision returns it (see parseLabel's tests).
const LABEL_LINES = [
  'Nutrition Facts', '8 servings per container', 'Serving size', '2/3 cup (55g)',
  'Amount per serving', 'Calories', '230', '% Daily Value*', 'Total Fat 8g', '10%',
  'Saturated Fat 1g', '5%', 'Trans Fat 0g', 'Cholesterol 0mg', '0%', 'Sodium 160mg', '7%',
  'Total Carbohydrate 37g', '13%', 'Dietary Fiber 4g', '14%', 'Total Sugars 12g',
  'Includes 10g Added Sugars', '20%', 'Protein 3g',
].map((text) => ({ text }));

/** Runs in the page before the app: the stand-in Vision module and tap helpers. */
function beforeApp(lines, day) {
  // The clock starts at the pictures' day and runs on from there.
  const RealDate = Date;
  const shift = new RealDate(day).getTime() - RealDate.now();
  globalThis.Date = class extends RealDate {
    constructor(...args) {
      if (args.length) super(...args);
      else super(RealDate.now() + shift);
    }
    static now() {
      return RealDate.now() + shift;
    }
  };
  // The scan button opens the app's own camera straight away; a headless
  // browser has no camera, so it gets a blank one to open and close.
  if (navigator.mediaDevices) {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = 480;
      c.getContext('2d').fillRect(0, 0, 640, 480);
      return c.captureStream();
    };
  }
  globalThis.ExpoDomWebView = {
    expoModulesProxy: { LabelText: { recognize: async () => lines } },
  };
  window.__wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.__set = (label, value) => {
    const el = [...document.querySelectorAll(`[aria-label="${label}"]`)].pop();
    if (!el) throw new Error('no field ' + label);
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // Icons are font glyphs in the private-use range, so a button's text is
  // compared with them stripped out.
  const label = (e) => e.textContent.replace(/[-]/g, '').trim();
  // The last match, not the first: an open sheet is appended after the main
  // screen, and the main screen's own controls stay mounted underneath it.
  window.__find = (sel) =>
    (/^[\[.#]/.test(sel) && [...document.querySelectorAll(sel)].pop()) ||
    [...document.querySelectorAll('[role=button],[role=menuitem]')]
      .filter((e) => label(e) === sel)
      .pop();
  window.__press = (sel) => {
    const b = typeof sel === 'string' ? window.__find(sel) : sel;
    if (!b) throw new Error('nothing to press: ' + sel);
    const r = b.getBoundingClientRect();
    const o = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
    b.dispatchEvent(new PointerEvent('pointerdown', o));
    b.dispatchEvent(new MouseEvent('mousedown', o));
    b.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 }));
    b.dispatchEvent(new MouseEvent('mouseup', { ...o, buttons: 0 }));
    b.click();
  };
  window.__menu = async (label) => {
    window.__press('[aria-label="Menu"]');
    await window.__wait(400);
    const item = [...document.querySelectorAll('[role=menuitem]')].find((e) => e.textContent.includes(label));
    window.__press(item);
    await window.__wait(900);
  };
}

/** Runs in the page: a believable few weeks of use, all relative to today. */
function seed() {
  const pad = (n) => String(n).padStart(2, '0');
  const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const t = today.getTime();
  const h = 3600e3;

  let s = 11;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const log = {};
  for (let back = 1; back <= 45; back++) {
    if (back % 9 === 4) continue; // the odd day off
    const d = new Date(today);
    d.setDate(d.getDate() - back);
    log[key(d)] = [{
      id: `seed-${back}`,
      at: d.getTime() + 12 * h,
      c: Math.round(230 + rnd() * 130),
      p: Math.round(130 + rnd() * 45),
      f: Math.round(55 + rnd() * 30),
    }];
  }
  log[key(today)] = [
    { id: 't1', at: t + 7.5 * h, c: 54, p: 12, f: 6, name: 'Oatmeal ×1.5' },
    { id: 't2', at: t + 9 * h, c: 9, p: 20, f: 4, name: 'Greek yogurt' },
    { id: 't3', at: t + 12.75 * h, c: 62, p: 48, f: 14 },
    { id: 't4', at: t + 15.25 * h, c: 44, p: 10, f: 5.5, name: 'Granola bar' },
  ];

  const foods = [
    { id: 'f1', name: 'Greek yogurt', c: 9, p: 20, f: 4, serving: '1 cup (227g)', usedAt: t + 9 * h },
    { id: 'f2', name: 'Oatmeal', c: 36, p: 8, f: 4, serving: '1/2 cup dry (40g)', usedAt: t + 7.5 * h },
    { id: 'f3', name: 'Granola bar', c: 44, p: 10, f: 5.5, serving: '1 bar (68g)', usedAt: t + 15.25 * h },
    { id: 'f4', name: 'Chicken breast', c: 0, p: 31, f: 3.6, serving: '100g cooked' },
    { id: 'f5', name: 'Jasmine rice', c: 45, p: 4, f: 0.5, serving: '1 cup cooked' },
    { id: 'f6', name: 'Whey protein shake', c: 3, p: 24, f: 1.5, serving: '1 scoop (30g)' },
    { id: 'f7', name: 'Banana', c: 27, p: 1.3, f: 0.4, serving: '1 medium' },
    { id: 'f8', name: 'Peanut butter', c: 7, p: 7, f: 16, serving: '2 tbsp (32g)' },
    { id: 'f9', name: 'Egg', c: 0.4, p: 6.3, f: 4.8, serving: '1 large' },
    { id: 'f10', name: '2% milk', c: 12, p: 8, f: 4.8, serving: '1 cup' },
    { id: 'f11', name: 'Butter', c: 0, p: 0.1, f: 11.5, serving: '1 tbsp' },
    { id: 'f12', name: 'Blueberries', c: 21, p: 1.1, f: 0.5, serving: '1 cup' },
    { id: 'f13', name: 'Broccoli', c: 6, p: 2.6, f: 0.3, serving: '1 cup' },
  ];

  // Meals & Recipes: scrambled eggs (a recipe) inside the usual breakfast.
  const byId = Object.fromEntries(foods.map((x) => [x.id, x]));
  const item = (id, servings) => {
    const x = byId[id];
    return { ref: id, servings, name: x.name, c: x.c, p: x.p, f: x.f };
  };
  const perServing = (r) => {
    const sum = (k) => r.items.reduce((a, i) => a + i[k] * i.servings, 0);
    const one = (k) => Math.round((sum(k) / r.makes) * 10) / 10;
    return { ref: r.id, name: r.name, c: one('c'), p: one('p'), f: one('f') };
  };
  const scrambled = {
    id: 'r1', kind: 'recipe', name: 'Scrambled eggs', makes: 1,
    items: [item('f9', 3), item('f10', 0.125), item('f11', 1)],
  };
  const oats = {
    id: 'r2', kind: 'recipe', name: 'Overnight oats', makes: 2,
    items: [item('f2', 2), item('f10', 1), item('f6', 1), item('f12', 1)],
  };
  const meals = [
    scrambled,
    oats,
    {
      id: 'm1', kind: 'meal', name: 'Usual breakfast', makes: 1, usedAt: t - 2 * h,
      items: [{ ...perServing(scrambled), servings: 1 }, item('f1', 1), item('f12', 1)],
    },
    {
      id: 'm2', kind: 'meal', name: 'Chicken & rice bowl', makes: 1, usedAt: t - 22 * h,
      items: [item('f4', 1.5), item('f5', 1), item('f13', 1)],
    },
    {
      id: 'm3', kind: 'meal', name: 'Post-run shake', makes: 1, usedAt: t - 46 * h,
      items: [item('f6', 1), item('f7', 1), item('f8', 1), item('f10', 1)],
    },
  ];

  // Training weeks run Monday to Sunday.
  const monday = new Date(today);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const lastMonday = new Date(monday);
  lastMonday.setDate(lastMonday.getDate() - 7);
  // Today is a workout day whichever weekday this runs on, to match the 5 mi
  // set for it below: it trades places with the week's first workout.
  const days = ['easy', 'workout', 'easy', 'workout', 'rest', 'long', 'rest'];
  const todayIndex = (today.getDay() + 6) % 7;
  if (days[todayIndex] !== 'workout') {
    const swap = days.indexOf('workout');
    const moved = days[todayIndex];
    days[todayIndex] = 'workout';
    // A long run stays on the weekend: the other weekend day takes it, and
    // that day's own type goes to the workout's old place.
    const weekend = todayIndex === 6 ? 5 : 6;
    if (moved === 'long' && todayIndex !== weekend) {
      days[swap] = days[weekend];
      days[weekend] = 'long';
    } else {
      days[swap] = moved;
    }
  }
  const week = {
    km: 70 * 1.609344,
    longRunKm: 18 * 1.609344,
    days,
    // Cross-training planned on two days, so This week shows it filled in.
    xt: { min: [45, 0, 0, 30, 0, 0, 0], effort: [5, 5, 5, 6, 5, 5, 5] },
  };
  const runner = {
    // On their feet all day: a desk job at maintenance lands just under the
    // "adequate" energy availability line and shows a warning.
    profile: { sex: 'male', age: 32, weightKg: 72, lifestyle: 'onFeet', goal: 'maintain', bone: 'none', boneLongLayoff: false, cycle: 'notApplicable' },
    units: 'imperial',
    weeks: { [key(lastMonday)]: week, [key(monday)]: week },
    // Today's run and cross-training set by hand, so they show as picked (white).
    dayKm: { [key(today)]: 10 * 1.609344 },
    dayXt: { [key(today)]: { min: 45, effort: 5 } },
  };

  localStorage.setItem('macrotracker.log.v1', JSON.stringify(log));
  localStorage.setItem('macrotracker.foods.v1', JSON.stringify(foods));
  localStorage.setItem('macrotracker.meals.v1', JSON.stringify(meals));
  // Daily Targets from the questionnaire, the same person as the runner,
  // shown on the main screen as a Premium user has them, and setting the
  // targets on running days too until the Runner shot hands them back.
  const targets = {
    mode: 'auto',
    profile: { sex: 'male', age: 32, heightCm: 178, weightKg: 72, activity: 'moderate', goal: 'maintain', pregnant: false },
    manual: null,
    units: 'imperial',
    onMain: true,
    runnerFirst: false,
    health: { forTargets: false, forRunner: false, days: {} },
  };

  localStorage.setItem('macrotracker.runner.v1', JSON.stringify(runner));
  localStorage.setItem('macrotracker.targets.v1', JSON.stringify(targets));
  // A fresh runner, not one moved from Sunday weeks: no "weeks now start on
  // Monday" note, which on the web is a blocking alert().
  localStorage.setItem('macrotracker.notice.mondayWeeks.v2', 'seen');
  // Never the What's new popup (src/whatsNew.ts), whatever the version.
  localStorage.setItem('macrotracker.whatsNew.seen', 'all');
}

/**
 * Runs in the page: swap the web build's fallback system font for Inter, the
 * closest freely available match to iOS's San Francisco, and its numbers'
 * rounded face (SF Pro Rounded on an iPhone) for Nunito. Icon glyphs keep
 * their own font.
 */
async function iosFont() {
  if (!document.getElementById('inter')) {
    const link = document.createElement('link');
    link.id = 'inter';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Inter:wght@400..900&family=Nunito:wght@400..900&display=block';
    document.head.appendChild(link);
    await new Promise((r) => (link.onload = r));
  }
  // Read every element's face before changing any, since a span inherits
  // its parent's.
  const faces = [...document.querySelectorAll('div, span, input, textarea')].map((el) => [
    el,
    getComputedStyle(el).fontFamily,
  ]);
  for (const [el, face] of faces) {
    if (/ionicons/i.test(face)) continue;
    el.style.fontFamily = /ui-rounded/i.test(face) ? 'Nunito, Inter, sans-serif' : 'Inter, sans-serif';
  }
  await document.fonts.ready;
}

async function captureApp(page, step) {
  await page.evaluate(step);
  await page.evaluate(iosFont);
  // A sheet focuses its first button on open, and the browser draws a focus
  // ring an iPhone never would.
  await page.evaluate(() => document.activeElement?.blur());
  // The (?) help buttons stay out of the pictures: 25 wide, one icon in them.
  await page.evaluate(() => {
    for (const b of document.querySelectorAll('[role=button]')) {
      if (Math.round(b.getBoundingClientRect().width) === 25 && [...b.textContent].length === 1) {
        b.style.visibility = 'hidden';
      }
    }
  });
  await new Promise((r) => setTimeout(r, 400));
  return page.screenshot({ type: 'png' });
}

const STATUS_ICONS = `
  <svg width="18" height="12" viewBox="0 0 18 12"><g fill="#fff">
    <rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/>
    <rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></g></svg>
  <svg width="16" height="12" viewBox="0 0 16 12"><g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round">
    <path d="M1.5 4.2a9.5 9.5 0 0 1 13 0"/><path d="M4.2 7a5.6 5.6 0 0 1 7.6 0"/></g>
    <circle cx="8" cy="10.2" r="1.6" fill="#fff"/></svg>
  <svg width="27" height="13" viewBox="0 0 27 13"><rect x="0.5" y="0.5" width="23" height="12" rx="3.5" fill="none" stroke="#fff" stroke-opacity="0.45"/>
    <rect x="2.5" y="2.5" width="19" height="8" rx="2" fill="#fff"/><path d="M25 4.5v4a2 2 0 0 0 0-4z" fill="#fff" fill-opacity="0.45"/></svg>`;

/**
 * The camera's old hint line, "Pinch to zoom · Tap to focus", is gone from the
 * app, so it comes out of the photo too: the line's letters are filled in from
 * the picture around them, and the title moves down to where the app now
 * centers it on its own.
 */
function withoutHint(data, W) {
  const out = Buffer.from(data);
  const lift = 28; // Half the hint line's height, in pixels: the title's new place.
  const title = { x0: 320, x1: 860, y0: 460, y1: 510 };
  const hint = { x0: 300, x1: 880, y0: 526, y1: 574 };
  const area = { x0: 280, x1: 900, y0: 450, y1: 584 };
  const lum = (i) => Math.min(data[i], data[i + 1], data[i + 2]);
  // Letters: light gray or white on the dimmed picture, grown a little for their soft edges.
  const hole = new Uint8Array(W * 600);
  for (const r of [title, hint]) {
    for (let y = r.y0; y < r.y1; y++) for (let x = r.x0; x < r.x1; x++) {
      if (lum((y * W + x) * 3) <= 70) continue;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) hole[(y + dy) * W + x + dx] = 1;
    }
  }
  // Fill the holes by spreading in the colors around them.
  const f = new Float32Array(W * 600 * 3);
  for (let y = area.y0; y < area.y1; y++) for (let x = area.x0; x < area.x1; x++) {
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) f[i + c] = hole[y * W + x] ? 0 : data[i + c];
  }
  for (let pass = 0; pass < 300; pass++) {
    for (let y = area.y0 + 1; y < area.y1 - 1; y++) for (let x = area.x0 + 1; x < area.x1 - 1; x++) {
      if (!hole[y * W + x]) continue;
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) {
        f[i + c] = (f[i - 3 + c] + f[i + 3 + c] + f[i - W * 3 + c] + f[i + W * 3 + c]) / 4;
      }
    }
  }
  for (let y = area.y0; y < area.y1; y++) for (let x = area.x0; x < area.x1; x++) {
    if (!hole[y * W + x]) continue;
    const i = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(f[i + c]);
  }
  // The title, white, set back down lower over the filled picture.
  const filled = Buffer.from(out);
  for (let y = title.y0; y < title.y1; y++) for (let x = title.x0 - 4; x < title.x1 + 4; x++) {
    const i = (y * W + x) * 3;
    const bg = Math.min(filled[i], filled[i + 1], filled[i + 2]);
    const a = Math.min(1, Math.max(0, (lum(i) - bg) / (255 - bg)));
    if (!a) continue;
    const j = ((y + lift) * W + x) * 3;
    for (let c = 0; c < 3; c++) out[j + c] = Math.round(out[j + c] * (1 - a) + 255 * a);
  }
  return out;
}

/**
 * The glare streak down the label, over "servings", "Serving" and "Calories".
 * The label is only black ink on white paper, and the glare is blue-green and
 * barely touches red, so each pixel is rebuilt from its red channel, less what
 * the glare added (measured by how blue-green it is), as ink or paper. The
 * green strip above the label is filled across from either side.
 */
function labelWithoutGlare(data, W) {
  const out = Buffer.from(data);
  const ink = [45, 43, 45];
  const paper = [214, 209, 204];
  const area = { x0: 455, x1: 550, y0: 905, y1: 1260 };
  for (let y = area.y0; y < area.y1; y++) {
    for (let x = area.x0; x < area.x1; x++) {
      const i = (y * W + x) * 3;
      const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
      const veil = Math.max(0, b - r + 6, (g - r + 4) * 1.2);
      const w = Math.min(1, Math.max(0, (veil - 10) / 30));
      if (!w) continue;
      let v = r - 0.38 * veil;
      v = 45 + (v - 45) * (1 + 0.25 * Math.min(1, veil / 60));
      const t = Math.min(1, Math.max(0, (v - ink[0]) / (paper[0] - ink[0])));
      for (let c = 0; c < 3; c++) {
        out[i + c] = Math.round(data[i + c] * (1 - w) + (ink[c] + t * (paper[c] - ink[c])) * w);
      }
    }
  }
  for (let y = 882; y < 905; y++) {
    const a = (y * W + 478) * 3;
    const b = (y * W + 515) * 3;
    for (let x = 479; x < 515; x++) {
      const t = (x - 478) / (515 - 478);
      const i = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) out[i + c] = Math.round(data[a + c] * (1 - t) + data[b + c] * t);
    }
  }
  return out;
}

/**
 * Takes the glass's glare off the jar in scan-camera.png: first the streak
 * across the label, then the highlights on the sauce, where pixels far
 * brighter than the sauce around them are filled from their surroundings.
 * Returns the whole screenshot as raw 8-bit RGB.
 */
async function withoutGlare(src) {
  const read = await sharp(src).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const { info } = read;
  const { width: W, height: H } = info;
  const data = withoutHint(labelWithoutGlare(read.data, W), W);
  const one = { raw: { width: W, height: H, channels: 1 } };
  const luma = (b, i) => 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
  const local = await sharp(data, { raw: info }).blur(18).raw().toBuffer();
  // The sauce, inside the jar's edges, and the label with a margin round it.
  const jar = { x0: 380, x1: 720, y0: 640, y1: 1800 };
  const label = { x0: 392, x1: 745, y0: 884, y1: 1618 };
  const mask = Buffer.alloc(W * H);
  for (let y = jar.y0; y < jar.y1; y++) {
    for (let x = jar.x0; x < jar.x1; x++) {
      if (x >= label.x0 && x < label.x1 && y >= label.y0 && y < label.y1) continue;
      const i = (y * W + x) * 3;
      const l = luma(data, i);
      const red = local[i] > local[i + 1] * 1.35;
      if (red && l > luma(local, i) + 30 && l > 120) mask[y * W + x] = 255;
    }
  }
  // Grown a little to take the glow round each highlight, then feathered.
  // (A one-channel blur comes back as three channels: keep the first.)
  const grown = await sharp(mask, one).blur(3).extractChannel(0).raw().toBuffer();
  for (let k = 0; k < grown.length; k++) grown[k] = grown[k] > 12 ? 255 : 0;
  const soft = await sharp(grown, one).blur(2).extractChannel(0).raw().toBuffer();
  // Each masked pixel takes the average of the unmasked ones near it.
  const kept = Buffer.alloc(W * H * 3);
  const weight = Buffer.alloc(W * H);
  for (let k = 0; k < W * H; k++) {
    if (grown[k]) continue;
    weight[k] = 255;
    for (let c = 0; c < 3; c++) kept[k * 3 + c] = data[k * 3 + c];
  }
  const sum = await sharp(kept, { raw: info }).blur(10).raw().toBuffer();
  const count = await sharp(weight, one).blur(10).extractChannel(0).raw().toBuffer();
  const out = Buffer.from(data);
  for (let k = 0; k < W * H; k++) {
    const m = soft[k] / 255;
    if (!m || !count[k]) continue;
    for (let c = 0; c < 3; c++) {
      const fill = Math.min(255, (sum[k * 3 + c] * 255) / count[k]);
      out[k * 3 + c] = Math.round(data[k * 3 + c] * (1 - m) + fill * m);
    }
  }
  return { data: out, info };
}

/**
 * The label camera, from a screenshot taken on an iPhone (the web build has no
 * camera): store-source/scan-camera.png, 1170x2532 with its status bar, which
 * the frame draws itself. Only the box, where the label is, is cleaned up:
 * shadows lifted, then sharpened. Null when there's no such file.
 */
async function realScanScreen() {
  const src = path.join(__dirname, 'store-source', 'scan-camera.png');
  if (!fs.existsSync(src)) return null;
  const full = await withoutGlare(src);
  const raw = await sharp(full.data, { raw: full.info })
    .extract({ left: 0, top: 141, width: 1170, height: 2391 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const open = () => sharp(raw.data, { raw: { ...raw.info } });
  // The box in the screenshot, inside its corner brackets.
  const box = { left: 131, top: 484, width: 908, height: 1272 };
  const inside = await sharp(await open().extract(box).png().toBuffer())
    .clahe({ width: 96, height: 96, maxSlope: 2 })
    .modulate({ brightness: 1.08, saturation: 1.08 })
    .linear(1.08, -6)
    .sharpen({ sigma: 1.3, m1: 1.2, m2: 3 })
    .png()
    .toBuffer();
  const base = await open().linear(1.1, -8).modulate({ saturation: 1.05 }).png().toBuffer();
  // Sized to the screen the web shots fill, below the drawn status bar.
  return sharp(base)
    .composite([{ input: inside, left: box.left, top: box.top }])
    .png()
    .toBuffer()
    .then((png) =>
      sharp(png).resize(PHONE.width * 3, (PHONE.height - PHONE.statusBar) * 3, { fit: 'cover' }).png().toBuffer(),
    );
}

function frameHtml(shot, screenPng, tone, size) {
  const w = size.width / 3;
  const h = size.height / 3;
  const screenW = 362;
  const bezel = 5;
  const scale = screenW / PHONE.width;
  return `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400..900&display=block">
<style>
  * { margin: 0; box-sizing: border-box; }
  body {
    width: ${w}px; height: ${h}px; overflow: hidden; font-family: Inter, sans-serif; color: #fff;
    background: radial-gradient(120% 46% at 50% 0%, ${tone.glow} 0%, ${tone.fade} 45%, #090c13 100%);
  }
  .caption { padding: 32px 16px 0; text-align: center; }
  h1 { font-size: 40px; line-height: 1.1; font-weight: 800; letter-spacing: -1.4px; }
  h1 em { font-style: normal; color: ${tone.highlight}; }
  p { margin-top: 10px; font-size: 16.5px; font-weight: 500; color: #C9CEDA; }
  .phone {
    position: absolute; top: 168px; left: ${(w - screenW) / 2 - bezel}px;
    width: ${screenW + 2 * bezel}px; padding: ${bezel}px; border-radius: 56px;
    background: #20242e; box-shadow: 0 0 0 1.5px #3b4252;
  }
  .screen { position: relative; border-radius: 51px; overflow: hidden; background: #000; }
  .status { height: ${PHONE.statusBar * scale}px; display: flex; align-items: center; justify-content: space-between; padding: 0 26px 0 38px; }
  .time { font-size: 16.5px; font-weight: 600; }
  .icons { display: flex; gap: 6px; align-items: center; }
  .island { position: absolute; top: 11px; left: 50%; transform: translateX(-50%); width: 120px; height: 35px; border-radius: 99px; background: #000; box-shadow: 0 0 0 1px #15171c; }
  .app { display: block; width: 100%; }
</style></head><body>
  <div class="caption"><h1>${shot.title}</h1><p>${shot.sub}</p></div>
  <div class="phone"><div class="screen">
    <div class="status"><span class="time">9:41</span><span class="icons">${STATUS_ICONS}</span></div>
    <div class="island"></div>
    <img class="app" src="data:image/png;base64,${screenPng.toString('base64')}">
  </div></div>
</body></html>`;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  // A pipe rather than a websocket: more reliable when the browser is also open normally.
  const browser = await puppeteer.launch({ executablePath: BROWSER, headless: true, pipe: true });
  try {
    const page = await browser.newPage();
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await page.setViewport({
      width: PHONE.width,
      height: PHONE.height - PHONE.statusBar,
      deviceScaleFactor: 3,
    });
    await page.evaluateOnNewDocument(beforeApp, LABEL_LINES, SHOT_DAY);
    await page.goto(APP_URL, { waitUntil: 'networkidle0' });
    await page.evaluate(seed);
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('[aria-label="Menu"]');
    await new Promise((r) => setTimeout(r, 800));

    // Any image will do for the picker; the stand-in module supplies the text.
    const photo = path.join(OUT, '.label.png');
    await sharp({ create: { width: 8, height: 8, channels: 3, background: '#ffffff' } }).png().toFile(photo);

    const screens = {};

    // Grams typed straight in, so nobody takes saved foods to be required, and
    // the Saved food and Smart Search links under the fields stay in view.
    screens['1-log'] = await captureApp(page, async () => {
      __set('Carbs in grams', '45');
      await __wait(150);
      __set('Protein in grams', '32');
      await __wait(150);
      __set('Fat in grams', '12');
      await __wait(400);
    });

    // The usual breakfast ticked in Saved food: its totals, and everything in it
    // listed underneath, with one egg fewer than usual.
    // A little shorter, so its Add to today button clears the frame's edge.
    const short = { width: PHONE.width, height: 758, deviceScaleFactor: 3 };
    await page.setViewport(short);
    screens['4-meals'] = await captureApp(page, async () => {
      __press('[aria-label="Pick a saved food"]');
      await __wait(900);
      __press('[aria-label="Pick Usual breakfast"]');
      await __wait(900);
      // The first stepper is the whole meal's servings; the next is the first
      // row in it, the eggs from the scrambled eggs recipe.
      const less = [...document.querySelectorAll('[aria-label="One less serving"]')];
      __press(less[1]);
      await __wait(400);
    });
    await page.evaluate(async () => { __press('Cancel'); await __wait(700); });
    await page.setViewport({ ...short, height: PHONE.height - PHONE.statusBar });

    // A recipe's own page: Meals & Recipes, the Recipes tab, scrambled eggs.
    screens['7-recipes'] = await captureApp(page, async () => {
      await __menu('Meals & Recipes');
      const tab = [...document.querySelectorAll('[role=radio]')].find((e) => e.textContent.includes('Recipes'));
      __press(tab);
      await __wait(500);
      __press('[aria-label="Edit Scrambled eggs"]');
      await __wait(900);
      // Down to the buttons, so the whole recipe is in view.
      const scroller = [...document.querySelectorAll('div')].filter(
        (d) => d.scrollHeight > d.clientHeight + 4 && getComputedStyle(d).overflowY !== 'visible',
      ).pop();
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
      await __wait(300);
    });
    await page.evaluate(async () => { __press('Done'); await __wait(700); });

    // Smart Search from the menu. The preview answers with the app's built-in
    // example.
    screens['2-search'] = await captureApp(page, async () => {
      await __menu('Smart Search');
      __set('Describe what you ate', 'Chipotle chicken bowl with white rice, black beans, mild salsa and cheese');
      await __wait(200);
      __press('[aria-label="Search"]');
      for (let i = 0; i < 60; i++) {
        if (document.querySelector('[aria-label="Per serving Carbs in grams"]')?.value === '67') break;
        await __wait(100);
      }
      await __wait(400);
      // An iPhone grows the field to fit what's typed; the web never does.
      const box = [...document.querySelectorAll('[aria-label="Describe what you ate"]')].pop();
      box.style.height = `${box.scrollHeight + 2}px`;
      await __wait(200);
    });
    await page.evaluate(async () => { __press('Done'); await __wait(700); });

    // Scan a label is the button beside the menu; it opens the camera first.
    await page.evaluate(async () => {
      __press('[aria-label="Scan a label"]');
      await __wait(1800);
      const close = document.querySelector('[aria-label="Close the camera"]');
      if (close) __press(close);
      await __wait(900);
    });
    const [chooser] = await Promise.all([
      page.waitForFileChooser(),
      page.evaluate(() => __press('Choose photo')),
    ]);
    await chooser.accept([photo]);
    await page.waitForFunction(
      () => document.querySelector('[aria-label="Per serving Carbs in grams"]')?.value === '37',
    );
    await page.evaluate(() => __wait(300));
    screens['6-scan'] = await captureApp(page, async () => {
      __press('[aria-label="One more serving"]');
      await __wait(200);
      __press('[aria-label="One more serving"]');
      await __wait(200);
      __set('Food name', 'Granola');
      document.querySelector('input[role=switch][aria-label="Save to my foods"]').click();
      await __wait(400);
    });

    // A real photo of the camera at work, when there is one, in place of the form.
    const scanPhoto = await realScanScreen();
    if (scanPhoto) screens['6-scan'] = scanPhoto;

    await page.evaluate(async () => { __press('Done'); await __wait(700); });
    screens['8-foods'] = await captureApp(page, () => __menu('Saved foods'));

    await page.evaluate(async () => { __press('Done'); await __wait(700); });
    // Early in a month the calendar's own month is nearly empty, so the shot
    // shows the month before, with its last logged day picked.
    screens['9-calendar'] = await captureApp(page, async () => {
      await __menu('Calendar');
      if (new Date().getDate() < 15) {
        __press('[aria-label="Previous month"]');
        await __wait(500);
        const logged = [...document.querySelectorAll('[role=button][aria-label$=" calories"]')];
        if (logged.length) __press(logged[logged.length - 1]);
        await __wait(400);
      }
    });

    await page.evaluate(async () => { __press('Done'); await __wait(700); });
    // Runner fueling is the second tab behind the targets button. Daily Targets
    // set the seed's targets, so its page first hands them back to Runner
    // fueling, the usual state for someone with a training plan.
    screens['3-runner'] = await captureApp(page, async () => {
      __press('[aria-label="Targets"]');
      await __wait(1200);
      __press('[aria-label="Runner fueling"]');
      await __wait(900);
      __press('Use Runner fueling instead');
      await __wait(900);
      // The sample day's numbers are hand-set (the web preview has no Apple
      // Health), which shows the Use Plan links. On a phone, numbers from Health
      // look the same without them, so the screenshot shows that clean state.
      for (const el of document.querySelectorAll('div, span')) {
        if (/^Use (Plan|Health)$/.test(el.textContent || '') && !el.querySelector('div')) {
          (el.closest('[role="button"]') || el).style.visibility = 'hidden';
        }
      }
      // Down past Today's Training, so Today's Targets and the whole Weekly
      // Plan fit on one screen.
      const heading = [...document.querySelectorAll('div, span')].find(
        (el) => /^Today.s Targets$/.test(el.textContent || '') && !el.querySelector('div, span'),
      );
      let scroller = heading && heading.parentElement;
      while (scroller && !(scroller.scrollHeight > scroller.clientHeight + 4 && getComputedStyle(scroller).overflowY !== 'visible')) {
        scroller = scroller.parentElement;
      }
      if (heading && scroller) {
        scroller.scrollTop += heading.getBoundingClientRect().top - scroller.getBoundingClientRect().top - 16;
      }
      await __wait(300);
    });

    // Daily Targets as someone who doesn't run sees it: with no runner profile,
    // the page has no Runner fueling card.
    await page.evaluate(() => localStorage.removeItem('macrotracker.runner.v1'));
    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('[aria-label="Menu"]');
    screens['5-targets'] = await captureApp(page, async () => {
      await __wait(800);
      __press('[aria-label="Targets"]');
      await __wait(1200);
    });

    fs.rmSync(photo);

    const framer = await browser.newPage();
    for (const size of SIZES) {
      const dir = path.join(OUT, size.name);
      fs.mkdirSync(dir, { recursive: true });
      // Last run's set goes first, so a renamed or dropped shot can't linger.
      for (const f of fs.readdirSync(dir)) if (f.endsWith('.png')) fs.rmSync(path.join(dir, f));
      await framer.setViewport({ width: size.width / 3, height: size.height / 3, deviceScaleFactor: 3 });
      for (const [i, shot] of SHOTS.entries()) {
        const { width, height } = size;
        await framer.setContent(frameHtml(shot, screens[shot.file], TONES[i % 3], size), {
          waitUntil: 'load',
          timeout: 60000,
        });
        await framer.evaluate(() => document.fonts.ready);
        const png = await framer.screenshot({ type: 'png' });
        const file = path.join(dir, `${shot.file}.png`);
        // Flattened and alpha-free: App Store Connect rejects screenshots with an alpha channel.
        await sharp(png).flatten({ background: '#0A0B0E' }).removeAlpha().png().toFile(file);
        const meta = await sharp(file).metadata();
        console.log(`${path.relative(process.cwd(), file)}  ${meta.width}x${meta.height}  channels=${meta.channels}`);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
