// The glow behind the store screenshots: the app's dark background lit by its own colours.
// The drawing is PromoMaster's (server/backdrop.js there), so the store and the videos match.

const W = 1290, H = 2796;

// ---- The numbers of the design -------------------------------------------------------------------------------------
// Positions are fractions of the frame's width (x) and height (y). Radii are the Gaussian's sigma as a fraction of the
// frame's WIDTH (rx along the light's own axis, ry across it). rot turns that axis, in degrees (negative: it rises to the right).
const RIG = {
  key:  { x: 0.44, y: 0.400, rx: 0.46, ry: 0.30, rot: -25 },
  core: { x: 0.46, y: 0.405, rx: 0.21, ry: 0.17, rot: -25 },
  fill: { x: -0.04, y: 0.320, rx: 0.24, ry: 0.30, rot: 0 },
  kick: { x: 1.08, y: 0.800, rx: 0.20, ry: 0.22, rot: 0 },
  floor: { x: 0.30, y: 1.02, rx: 0.52, ry: 0.20, rot: 0 }, // the key's colour again, low: the frame's bottom is never dead black (seen on the end card)
};
const DARK = {
  boost: 1.4,        // each theme colour's chroma (Oklch) times this, held inside sRGB: the colour of the light it casts
  lightL: [0.50, 0.78], // ...at the theme colour's own lightness, held in this range
  keyY: 0.046,       // luminance (linear, 0-1) the key adds at its centre, for a light as dark as violet (Y 0.156); see `lift`
  coreY: 0.034,      // and its core
  fillY: 0.066,      // the fill, at its centre (just off the frame's left edge)
  floorY: 0.02,      // the floor, at its centre (just under the frame's bottom edge)
  emberY: 0.055,      // an orange or yellow kick is an ember instead: redder, and this bright (a dim amber is brown, at any strength)
  kickY: 0.15,       // the kick, at its centre (off the right edge; about 0.2 shows at the edge itself)
  lift: 0.25,        // a light of luminance Y gets (Y / 0.156) ^ lift times those: green and amber read as bright as violet does
  maxI: 0.75,        // no light is driven past this fraction of its full colour
  tailTurn: 58,      // degrees an orange or yellow light's hue turns toward red as it falls off (amber dims to ember, not to olive or brown)
  capKnee: 0.075, capY: 0.105, // where the caption sits, luminance past the knee eases toward this ceiling: white words keep 6:1 at least
  grain: 2.0,        // grain: standard deviation in 8-bit levels, the same on r, g and b (so it has no colour)
  chroma: 1.2,       // colour dither: standard deviation in 8-bit levels, in 2x2 cells (the video keeps colour at half resolution)
};
const LIGHT = {
  tintL: 0.84,       // the tint each light pulls the background toward: this lightness (or the background's less 0.10, if lower)...
  tintC: 0.10,       // ...this chroma, the theme colour's hue (Oklch)
  key: 0.75, core: 0.35, fill: 0.60, kick: 0.75, // how far (0-1) each pulls the background at its centre
  grain: 1.3, chroma: 0.8,
};
const TUNE = {
  turn: 22,          // degrees the fill is turned from the key's hue, when the app has no second colour near it
  near: 100,         // two hues this close (degrees) may blend; further apart they are kept from touching
  neutral: 0.035,    // a theme colour with less chroma than this is a grey: its light stays grey
};

// ---- Colour --------------------------------------------------------------------------------------------------------
const hexRgb = h => { const n = parseInt(String(h).replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const toSrgb = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255;
const hexLin = h => hexRgb(h).map(toLin);
const lum = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const isHex = c => /^#[0-9a-f]{6}$/i.test(String(c || '').trim());
function linToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
function oklabToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
const toLch = lin => { const [L, a, b] = linToOklab(lin); return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180 / Math.PI + 360) % 360]; };
const fromLch = ([L, C, h]) => oklabToLin([L, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)]);
const inGamut = c => c.every(v => v >= -1e-4 && v <= 1 + 1e-4);
/** The most chroma sRGB holds at this lightness and hue. */
function maxChroma(L, h) { let lo = 0, hi = 0.4; for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; if (inGamut(fromLch([L, mid, h]))) lo = mid; else hi = mid; } return lo; }
/** Oklch to linear rgb, the chroma held inside sRGB. */
const lch = (L, C, h) => fromLch([L, Math.min(C, maxChroma(L, (h + 360) % 360)), (h + 360) % 360]).map(v => Math.max(0, Math.min(1, v)));
const hueGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
/** A hue turned by `deg` away from yellow (Oklch 105): toward the side where a dim colour still looks like itself. */
const deeper = (h, deg) => (h > 105 && h < 285 ? h + deg : h - deg + 360) % 360;
const linHex = c => `#${c.map(v => Math.max(0, Math.min(255, Math.round(toSrgb(Math.max(0, Math.min(1, v)))))).toString(16).padStart(2, '0')).join('')}`;

/** The light a theme colour casts on a dark background: its colour at the centre (core) and far out (tail), linear rgb, and its luminance. */
function lightFor(hex, hue = null) {
  const [L, C, h0] = toLch(hexLin(hex)), neutral = C < TUNE.neutral, h = neutral ? h0 : hue ?? h0;
  const l = Math.max(DARK.lightL[0], Math.min(DARK.lightL[1], L));
  const core = neutral ? lch(l, C, h) : lch(l, Math.max(C * DARK.boost, 0.08), h);
  // Falling off, an orange or yellow light turns toward red and stays pure: a dim yellow is olive, a dim amber is brown.
  if (neutral || !(h > 35 && h < 115)) return { core, tail: core, Y: lum(core) };
  const th = Math.max(18, h - DARK.tailTurn), tl = Math.max(0.45, Math.min(0.7, l - 0.04)), tail = lch(tl, maxChroma(tl, th), th);
  const k = lum(core) / Math.max(1e-6, lum(tail)); // the tail carries the core's luminance: only its hue and purity differ
  return { core, tail: tail.map(v => v * k), Y: lum(core) };
}

/** Which theme colour goes where: { key, fill, kick }, each { hex, hue? } (hue: the colour's hue is replaced by this one). */
function cast(colors) {
  const list = (colors || []).filter(isHex).map(c => String(c).trim()).slice(0, 3);
  if (!list.length) list.push('#8a8f98');
  const lchOf = c => toLch(hexLin(c)), hue = c => lchOf(c)[2];
  const key = list[0], kh = hue(key), turned = lchOf(key)[1] < TUNE.neutral ? null : deeper(kh, TUNE.turn);
  const own = turned == null ? { hex: key } : { hex: key, hue: turned }; // the key's own colour, turned: a fill for an app with nothing nearer
  if (list.length === 1) return { key: { hex: key }, fill: own, kick: { hex: key } };
  if (list.length === 2) {
    // Two colours near each other on the wheel (red and amber): the fill is the hue halfway between them, so the frame reads as one family.
    const h2 = hue(list[1]), mid = (kh + (((h2 - kh + 540) % 360) - 180) / 2 + 360) % 360;
    return { key: { hex: key }, fill: turned != null && lchOf(list[1])[1] >= TUNE.neutral && hueGap(kh, h2) <= TUNE.near ? { hex: key, hue: mid } : own, kick: { hex: list[1] } };
  }
  // Three: the one nearer the key in hue fills (it blends into the key); the other kicks, alone.
  // Neither near (red, green, blue): the key fills for itself and the app's second colour kicks; the third is left out rather than mixed in.
  const [a, b] = [list[1], list[2]].sort((p, q) => hueGap(hue(p), kh) - hueGap(hue(q), kh));
  return hueGap(hue(a), kh) <= TUNE.near ? { key: { hex: key }, fill: { hex: a }, kick: { hex: b } } : { key: { hex: key }, fill: own, kick: { hex: list[1] } };
}

/**
 * Everything that gets drawn, as data: { light (is it a light app), base (linear rgb), lights: [{ x, y, rx, ry, rot, I, core, tail }],
 * grain, chroma, knee, cap }. `fg` (the app's text colour) decides light or dark when given; else the background's own luminance does.
 */
function backdropPlan({ bg = '#111111', fg = null, colors = [] } = {}) {
  const base = hexLin(isHex(bg) ? bg : '#111111'), baseY = lum(base);
  const light = isHex(fg) ? lum(hexLin(fg)) < baseY : baseY > 0.35;
  const c = cast(colors), R = RIG;
  if (light) {
    const L = Math.min(LIGHT.tintL, linToOklab(base)[0] - 0.10);
    const tint = (o, pull) => { const [, C, h0] = toLch(hexLin(o.hex)), col = C < TUNE.neutral ? lch(L, 0, 0) : lch(L, LIGHT.tintC, o.hue ?? h0); return { core: col, tail: col, I: pull }; };
    return { light, base, grain: LIGHT.grain, chroma: LIGHT.chroma, knee: null, cap: null, lights: [{ ...R.key, ...tint(c.key, LIGHT.key) }, { ...R.core, ...tint(c.key, LIGHT.core) }, { ...R.fill, ...tint(c.fill, LIGHT.fill) }, { ...R.kick, ...tint(c.kick, LIGHT.kick) }] };
  }
  const kh = toLch(hexLin(c.kick.hex)), ember = kh[1] >= TUNE.neutral && kh[2] > 35 && kh[2] < 115;
  const key = lightFor(c.key.hex), fill = lightFor(c.fill.hex, c.fill.hue ?? null), kick = lightFor(c.kick.hex, ember ? Math.max(18, kh[2] - DARK.tailTurn) : null);
  // A background that is not near black (a mid blue, a grey) has less room for light before white words stop reading: the lights are turned down.
  const room = Math.max(0.15, Math.min(1, 1 - (baseY - 0.02) / 0.16));
  const I = (y, l, lifted = true) => Math.min(DARK.maxI, room * y * (lifted ? (l.Y / 0.156) ** DARK.lift : 1) / l.Y);
  return { light, base, grain: DARK.grain, chroma: DARK.chroma, knee: baseY + DARK.capKnee * room, cap: baseY + DARK.capY * room, lights: [
    { ...R.key, ...key, I: I(DARK.keyY, key) }, { ...R.core, ...key, I: I(DARK.coreY, key) },
    { ...R.fill, ...fill, I: I(DARK.fillY, fill) }, { ...R.kick, ...kick, I: I(ember ? DARK.emberY : DARK.kickY, kick, false) }, { ...R.floor, ...key, I: I(DARK.floorY, key) },
  ] };
}

// ---- Drawing -------------------------------------------------------------------------------------------------------
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SRGB = new Float32Array(4097); for (let i = 0; i <= 4096; i++) SRGB[i] = toSrgb(i / 4096);
const enc = v => { const t = Math.max(0, Math.min(1, v)) * 4096, i = Math.min(4095, t | 0); return SRGB[i] + (SRGB[i + 1] - SRGB[i]) * (t - i); };

/** Where the caption sits: the top fifth of the frame, eased to 0 by 0.26. */
const captionZone = yf => Math.max(0, Math.min(1, (0.26 - yf) / 0.06));

/**
 * The backdrop as raw 8-bit RGB (width * height * 3 bytes).
 * `seed` fixes the grain: the same seed gives the same picture, so every part of a video shares one grain and nothing flickers at a cut.
 * `grain` / `chroma`: override the plan's amounts (0 for none). `nodither`: plain rounding (only for showing what banding it prevents).
 */
function backdropRaw(app, o = {}) {
  for (const rows = drawRows(app, o); ;) { const r = rows.next(); if (r.done) return r.value; }
}

/** backdropRaw's own work, a few rows at a time: it stops (yields) every 16 rows, so whoever runs it can let other work in between. Returns the picture. */
function* drawRows(app, { width = W, height = H, grain = null, chroma = null, seed = 20261, plan = null, nodither = false } = {}) {
  const p = plan || backdropPlan(app), w = width, h = height;
  const L = p.lights.map(l => { const t = (l.rot || 0) * Math.PI / 180; return { ...l, cos: Math.cos(t), sin: Math.sin(t), cx: l.x * w, cy: l.y * h, sx: l.rx * w, sy: l.ry * w, lab: p.light ? linToOklab(l.core) : null }; });
  const baseLab = p.light ? linToOklab(p.base) : null, out = Buffer.alloc(w * h * 3), rnd = rng(seed);
  const g = grain ?? p.grain, cz = chroma ?? p.chroma, dz = nodither ? 0 : 0.5;
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-9, rnd()))) * Math.cos(2 * Math.PI * rnd());
  const cw = Math.ceil(w / 2), nr = new Float32Array(cw), nb = new Float32Array(cw);
  for (let y = 0; y < h; y++) {
    const zone = p.cap ? captionZone(y / h) : 0;
    if (cz && y % 2 === 0) for (let i = 0; i < cw; i++) { nr[i] = gauss() * cz; nb[i] = gauss() * cz; }
    for (let x = 0; x < w; x++) {
      let r, gg, b;
      if (!p.light) {
        r = p.base[0]; gg = p.base[1]; b = p.base[2];
        for (const l of L) {
          const dx = x - l.cx, dy = y - l.cy, u = (dx * l.cos + dy * l.sin) / l.sx, v = (-dx * l.sin + dy * l.cos) / l.sy;
          const f = Math.exp(-0.5 * (u * u + v * v)), k = l.I * f;
          r += k * (l.tail[0] + (l.core[0] - l.tail[0]) * f); gg += k * (l.tail[1] + (l.core[1] - l.tail[1]) * f); b += k * (l.tail[2] + (l.core[2] - l.tail[2]) * f);
        }
        if (zone > 0) { // white words must read: where they sit, luminance past the knee eases toward the cap
          const Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
          if (Y > p.knee) { const s = (p.knee + (p.cap - p.knee) * Math.tanh((Y - p.knee) / (p.cap - p.knee))) / Y, m = 1 + (s - 1) * zone; r *= m; gg *= m; b *= m; }
        }
      } else {
        let A = baseLab[0], B = baseLab[1], C = baseLab[2];
        for (const l of L) {
          const dx = x - l.cx, dy = y - l.cy, u = (dx * l.cos + dy * l.sin) / l.sx, v = (-dx * l.sin + dy * l.cos) / l.sy;
          const k = l.I * Math.exp(-0.5 * (u * u + v * v));
          A += k * (l.lab[0] - A); B += k * (l.lab[1] - B); C += k * (l.lab[2] - C);
        }
        [r, gg, b] = oklabToLin([A, B, C]);
      }
      // Grain: one value for all three channels (no colour speckle); colour dither in 2x2 cells; and half a level of
      // dither on each channel, so no gradient ever rounds into steps.
      const n = g ? gauss() * g : 0, i = (y * w + x) * 3, cr = cz ? nr[x >> 1] : 0, cb = cz ? nb[x >> 1] : 0;
      out[i] = Math.max(0, Math.min(255, Math.round(enc(r) + n + cr + (rnd() - rnd()) * dz)));
      out[i + 1] = Math.max(0, Math.min(255, Math.round(enc(gg) + n - 0.3 * cr - 0.1 * cb + (rnd() - rnd()) * dz)));
      out[i + 2] = Math.max(0, Math.min(255, Math.round(enc(b) + n + cb + (rnd() - rnd()) * dz)));
    }
    if ((y & 15) === 15) yield;
  }
  return out;
}

/** How far the lights (key, core, fill, kick) move across a set, as in PromoMaster's videos. */
const DRIFT = [[0.56, -0.10], [0.74, -0.14], [0.10, 0.30], [-0.12, -0.36]];

/** The backdrop at `u` (0 to 1) of the way through the set, as raw 8-bit RGB. */
function backdropAt(app, u, size) {
  const plan = backdropPlan(app);
  const lights = plan.lights.map((l, i) => ({
    ...l,
    x: l.x + (DRIFT[i]?.[0] || 0) * (u - 0.5),
    y: l.y + (DRIFT[i]?.[1] || 0) * (u - 0.5),
  }));
  return backdropRaw(app, { ...size, plan: { ...plan, lights } });
}

module.exports = { backdropAt };
