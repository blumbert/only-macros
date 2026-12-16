// PromoMaster live capture: runs in the app's web build before each capture,
// so the app opens with a believable few weeks of use (all relative to today).
// Lifted from scripts/make-screenshots.cjs's seed(). The storage keys are the
// app's own (src/storage.ts).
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
  { id: 'f11', name: 'Blueberries', c: 21, p: 1.1, f: 0.5, serving: '1 cup' },
  { id: 'f12', name: 'Butter', c: 0, p: 0.1, f: 11.5, serving: '1 tbsp' },
];

// Meals & Recipes (src/meals.ts): each item copies its food's numbers, as saving does.
const item = (id, servings) => {
  const f = foods.find((x) => x.id === id);
  return { ref: id, servings, name: f.name, c: f.c, p: f.p, f: f.f };
};
const scrambled = { id: 'r1', kind: 'recipe', name: 'Scrambled eggs', makes: 1, items: [item('f9', 3), item('f10', 0.125), item('f12', 1)] };
const meals = [
  scrambled,
  { id: 'r2', kind: 'recipe', name: 'Chicken & rice', makes: 2, items: [item('f4', 3), item('f5', 2)] },
  {
    id: 'm1',
    kind: 'meal',
    name: 'Usual breakfast',
    makes: 1,
    items: [
      { ref: 'r1', servings: 1, name: 'Scrambled eggs', c: 2.7, p: 20, f: 26.5 },
      item('f1', 1),
      item('f11', 1),
    ],
  },
  { id: 'm2', kind: 'meal', name: 'Post-run shake', makes: 1, items: [item('f6', 2), item('f7', 1), item('f8', 1)] },
];

const sunday = new Date(today);
sunday.setDate(sunday.getDate() - sunday.getDay());
const lastSunday = new Date(sunday);
lastSunday.setDate(lastSunday.getDate() - 7);
const week = {
  km: 32 * 1.609344,
  longRunKm: 12 * 1.609344,
  days: ['rest', 'easy', 'workout', 'easy', 'workout', 'rest', 'long'],
};
const runner = {
  // On their feet all day: a desk job at maintenance lands just under the
  // "adequate" energy availability line and shows a warning.
  profile: { sex: 'male', age: 32, weightKg: 72, lifestyle: 'onFeet', goal: 'maintain', bone: 'none', boneLongLayoff: false, cycle: 'notApplicable' },
  units: 'imperial',
  weeks: { [key(lastSunday)]: week, [key(sunday)]: week },
  dayKm: {},
};

localStorage.setItem('macrotracker.log.v1', JSON.stringify(log));
localStorage.setItem('macrotracker.foods.v1', JSON.stringify(foods));
localStorage.setItem('macrotracker.meals.v1', JSON.stringify(meals));
localStorage.setItem('macrotracker.runner.v1', JSON.stringify(runner));
// Never the What's new popup (src/whatsNew.ts), whatever the version: it would
// cover the screen in every capture.
localStorage.setItem('macrotracker.whatsNew.seen', 'all');
