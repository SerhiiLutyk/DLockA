/* Постановка афіші: кожна відтворює те, що здібність героя робить у грі (описи - з deadlock-api.com).
   У героя своя стихія (що живе довкола), свої кольори і свій рух (головний акцент близько 1.7 с).
   Ефекти виходять із тіла, рук і зброї моделі: k.at("handR" | "handL" | "head" | "chest" | "weapon").
   Ліворуч від героя (x < 0) - вільне місце, туди летять удари. */

import { TAU, clamp, lerp, P, out, inn, io, show, hash } from "./vfx.js";

const HIT = 1.7;
const along = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2] || 0, b[2] || 0, k)];
/* дуга кидка: пряма від a до b, піднята посередині на h */
const arc = (a, b, k, h) => { const p = along(a, b, k); p[1] += h * 4 * k * (1 - k); return p; };
const bezier = (a, m, b, u) => { const v = 1 - u; return [0, 1, 2].map(i => v * v * (a[i] || 0) + 2 * v * u * (m[i] || 0) + u * u * (b[i] || 0)); };
const trail = (path, head, len, n = 24) => Array.from({ length: n }, (_, i) => path(clamp(head - len * (1 - i / (n - 1)))));
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / (n - 1), i));
const taper = w => u => w * Math.sin(Math.min(1, u) * Math.PI) ** .7;

/* стрічки у два шари: широка кольорова і тонка світла серцевина */
function duo(k, fn, [main, hot], wide, thin, max) {
  for (const [w, color] of [[wide, main], [thin, hot]]) k.ribbon(t => { const s = fn(t); return s && { pts: s.pts, width: s.taper === false ? w : taper(w), a: s.a }; }, { color, core: color === main ? main : null, max });
}

/* ---------- спільне тло: світло за спиною, промені та боке ---------- */

function backdrop(k, [main, hot, deep]) {
  const rise = t => out(P(t, 0, 1.4));
  k.particles("soft", 3, (i, t, p) => {
    const o = k.at("chest");
    p.x = o[0] + [-14, 6, 0][i]; p.y = o[1] + [-4, 12, -26][i]; p.z = -45;
    p.s = [210, 110, 170][i] * (.85 + Math.sin(t * 1.3 + i) * .04) * (.6 + rise(t) * .4); p.h = i === 2 ? .55 : 1;
    p.a = [.6, .4, .75][i] * rise(t) * (1 + .5 * show(t, HIT - .1, HIT + 1, .4)); p.c = [main, main, deep][i];
  }, { order: 0 });
  k.particles("ray", 7, (i, t, p) => {
    p.x = (i - 3) * 17 + Math.sin(t * .35 + i * 2) * 5; p.y = 66; p.z = -40 - i;
    p.s = 150; p.w = .07 + hash(i) * .11; p.r = -.34 + Math.sin(t * .27 + i) * .03;
    p.a = (.14 + hash(i + 4) * .18) * rise(t) * (.75 + .25 * Math.sin(t * 1.7 + i * 3)); p.c = i % 3 ? main : hot;
  }, { order: 0 });
  k.particles("glow", 26, (i, t, p) => {
    const q = (t * (.025 + hash(i) * .05) + hash(i + 3)) % 1, near = i % 4 === 0;
    p.x = (hash(i + 1) - .62) * (near ? 90 : 170) + Math.sin(t * .5 + i) * 4; p.y = q * 115 - 6; p.z = near ? 30 : -25;
    p.s = near ? 5 + hash(i + 2) * 8 : 1.6 + hash(i + 2) * 4; p.a = Math.sin(q * Math.PI) * rise(t) * (near ? .16 : .55); p.c = i % 3 ? main : hot;
  });
  k.light(t => ({ x: 24, y: 72, z: -18, color: main, power: .9 * rise(t) }));
}

/* ---------- стихії: те, що постійно живе довкола героя ---------- */

/* язики полум'я над кісткою */
function fire(k, where, [main, hot, deep], { size = 14, n = 40, height = 27 } = {}) {
  k.particles("flame", n, (i, t, p) => {
    const q = (t * (1.3 + hash(i) * .8) + hash(i + 4)) % 1, o = k.at(where);
    p.x = o[0] + (hash(i + 1) - .5) * size * .6 * (1 - q) + Math.sin(t * 7 + i) * 1.6 * q; p.y = o[1] + q * height - 2; p.z = o[2] + 3 + (hash(i + 2) - .5) * 5;
    p.s = size * (1 - q * .6) * (.7 + hash(i + 3) * .6); p.r = Math.sin(t * 5 + i * 2) * .3;
    p.a = .62 * (1 - q) * P(t, .15, .7); p.c = q < .28 ? hot : q < .62 ? main : deep;
  });
}

/* плавні струмені енергії, що обвивають героя: спереду й позаду */
function wisps(k, [main, , deep], { n = 4, radius = 24, width = 5.5, speed = 1.5, low = 10, gap = 17, a = .75 } = {}) {
  for (let j = 0; j < n; j++) k.ribbon(t => {
    const head = t * speed + j * TAU / n * 1.3;
    const pts = many(40, u => {
      const g = head - (1 - u) * 3, o = k.at("chest");
      const r = radius * (1 - show(k.time, HIT - .5, HIT + .1, .4) * .45) + Math.sin(g * .9 + j) * 6;
      return [o[0] + Math.cos(g) * r, low + j * gap + Math.sin(g * 1.4 + j * 2) * 7 + u * 9, Math.sin(g) * r * .75];
    });
    return { pts, width: taper(width * 1.5), a: a * .8 * P(t, .2 + j * .12, 1 + j * .12) };
  }, { color: j % 3 === 2 ? deep : main, core: main });
}

/* іскри-розряди між двома точками */
function arcs(k, from, to, color, { n = 3, rough = 5, width = 2.6, rate = 16, start = 0 } = {}) {
  for (let j = 0; j < n; j++) k.ribbon(t => {
    const frame = Math.floor(t * rate) + j * 37;
    return t > start && hash(frame) > .38 ? { pts: k.jag(from(t), to(t), frame * 3.1, rough), width, a: P(t, start, start + .2) } : null;
  }, { color });
}

/* дим довкола нижньої половини: частина позаду, трохи спереду */
function haze(k, color, { n = 36, alpha = .4, size = 30, rise = .11, spread = 34, top = 72, add = false } = {}) {
  k.particles("smoke", n, (i, t, p) => {
    const q = (t * rise * (.6 + hash(i)) + hash(i + 2)) % 1, near = i % 4 === 0;
    p.x = (hash(i + 3) - .5) * 2 * spread + Math.sin(t * .8 + i) * 6 - q * 10; p.y = q * (near ? 30 : top) - 4; p.z = near ? 20 : -22;
    p.s = size * (.6 + q * .9); p.r = i + t * (hash(i + 5) - .5) * .8; p.a = alpha * (near ? .55 : 1) * Math.sin(q * Math.PI) * P(t, 0, 1); p.c = color;
  }, { add, order: add ? 2 : 1 });
}

/* те, що падає чи кружляє: листя, пелюстки, пір'я, сніг */
function fall(k, tex, colors, { n = 46, size = 3.4, speed = .12, rise = -1, spin = 2.2, add = false, spread = 66 } = {}) {
  k.motes({ n, tex, colors, size, speed, rise, spin, add, spread, alpha: .95 });
  k.motes({ n: 7, tex, colors, size: size * 2.6, speed: speed * 1.6, rise, spin: spin * .6, add, spread: spread * .8, alpha: .42, seed: 19 });
}

/* холодна пара з долонь */
function breath(k, where, color) {
  k.particles("smoke", 18, (i, t, p) => {
    const q = (t * .7 + hash(i)) % 1, o = k.at(where);
    p.x = o[0] - q * 16 + (hash(i + 1) - .5) * 8 * q; p.y = o[1] - q * 14; p.z = o[2] + 3; p.s = 5 + q * 17; p.r = i + q * 2; p.a = .34 * (1 - q) * P(t, .3, 1.1); p.c = color;
  }, { add: false });
}

const ELEMENTS = {
  fire(k, c) {
    fire(k, "handR", c); fire(k, "handL", c);
    haze(k, 0x1a0c08, { alpha: .3 });
    k.motes({ n: 70, colors: [c[0], c[1]], size: 1.3, speed: .3, spread: 52 });
    k.light(t => ({ x: k.at("handR")[0], y: k.at("handR")[1], z: 22, color: c[0], power: .5 + Math.sin(t * 17) * .08 + Math.sin(t * 29) * .06 }));
  },
  storm(k, c) {
    haze(k, c[2], { alpha: .38, top: 100 });
    arcs(k, () => k.at("handL"), () => k.at("handR"), c[0], { rough: 7 });
    for (const [j, name] of [[0, "head"], [1, "handR"], [2, "handL"]]) arcs(k, () => k.at(name), t => { const o = k.at(name), a = Math.floor(t * 9) * 2.3 + j * 2; return [o[0] + Math.cos(a) * 17, o[1] + Math.sin(a) * 15, o[2] + 4]; }, c[1], { n: 1, rough: 4, width: 1.8 });
    k.particles("glow", 2, (i, t, p) => { const o = k.at(i ? "handR" : "handL"); p.x = o[0]; p.y = o[1]; p.z = o[2] + 4; p.s = 15 * (1 + Math.sin(t * 27 + i) * .14); p.a = .8 * P(t, 0, .7); p.c = c[1]; });
    k.light(t => ({ x: -20, y: 70, z: 25, color: c[0], power: .25 + (hash(Math.floor(t * 14)) > .72 ? .5 : 0) }));
  },
  frost(k, c) {
    fall(k, "flake", [0xffffff, c[1]], { n: 70, size: 2.4, speed: .15, spin: 1.4, add: true, spread: 80 });
    haze(k, c[1], { alpha: .24, top: 40, size: 34 });
    k.particles("star", 16, (i, t, p) => { const q = (t * .7 + hash(i)) % 1, o = k.at("chest"); p.x = o[0] + (hash(i + 1) - .5) * 56; p.y = o[1] + (hash(i + 2) - .5) * 60; p.z = 14; p.s = 8 * Math.sin(q * Math.PI); p.a = .8 * Math.sin(q * Math.PI) * P(t, .4, 1); p.c = c[1]; });
    breath(k, "handL", c[1]); breath(k, "handR", c[1]);
  },
  shadow(k, c) {
    haze(k, c[2], { n: 56, alpha: .7, size: 36, rise: .14, spread: 36, top: 100 });
    haze(k, c[0], { n: 26, alpha: .2, size: 30, rise: .2, add: true });
    k.motes({ n: 36, colors: [c[0], c[1]], size: 1.4, speed: .16 });
    k.light(t => ({ x: -28, y: 30, z: 24, color: c[0], power: .45 + Math.sin(t * 2.4) * .1 }));
  },
  spirit(k, c) {
    wisps(k, c, { n: 3, a: .6 });
    haze(k, c[2], { alpha: .26 });
    k.motes({ n: 60, colors: [c[0], c[1]], size: 1.7, speed: .15, spread: 46 });
    k.light(t => ({ x: Math.cos(t * 1.5) * 34, y: 50, z: 26, color: c[0], power: .5 }));
  },
  leaves(k, c) {
    fall(k, "leaf", [c[0], c[1], c[2]], { n: 50, size: 3.8, speed: .14, spin: 3, rise: 1 });
    haze(k, c[2], { alpha: .3, top: 36 });
    k.motes({ n: 30, colors: [c[1]], size: 1.5, speed: .1 });
  },
  petals(k, c) {
    fall(k, "petal", [c[0], c[1], 0xffffff], { n: 60, size: 3, speed: .12, spin: 2.8 });
    haze(k, c[2], { alpha: .24, top: 30 });
  },
  feathers(k, c) {
    fall(k, "feather", [c[2], c[0], c[2]], { n: 30, size: 6, speed: .1, spin: 1.3 });
    haze(k, c[2], { alpha: .42 });
    k.motes({ n: 40, colors: [c[0], c[1]], size: 1.4, speed: .12 });
  },
  sand(k, c) {
    k.particles("glow", 110, (i, t, p) => {
      const q = (hash(i) + t * .2) % 1, a = hash(i + 7) * TAU + t * (2.4 - q), r = 30 + hash(i + 3) * 26;
      p.x = Math.cos(a) * r; p.y = q * 60 + Math.sin(a * 2) * 4; p.z = Math.sin(a) * r * .6;
      p.s = .9 + hash(i + 2) * 1.6; p.w = 3; p.r = -.2 * Math.sin(a); p.a = .9 * Math.sin(q * Math.PI) * P(t, .1, 1.1); p.c = i % 3 ? c[0] : c[1];
    });
    haze(k, c[2], { alpha: .42, top: 40 });
    k.light(() => ({ x: -26, y: 20, z: 24, color: c[0], power: .45 }));
  },
  dust(k, c) {
    haze(k, c[2], { alpha: .5, top: 56 });
    k.motes({ n: 60, colors: [c[0], c[1]], size: 1.2, speed: .14, spread: 54, high: 70 });
    k.light(() => ({ x: -26, y: 20, z: 24, color: c[0], power: .4 }));
  },
  goo(k, c) {
    for (const [layer, size] of [[0, 3], [1, 1.4]]) k.particles("drop", 30, (i, t, p) => {
      const q = (t * (.1 + hash(i + layer) * .14) + hash(i + 2)) % 1, a = hash(i + 3 + layer) * TAU + t * .6;
      p.x = Math.cos(a) * (18 + hash(i + 4) * 30); p.y = q * 100 - 4; p.z = Math.sin(a) * 30;
      p.s = size * (.4 + hash(i + 5)) * Math.sin(q * Math.PI); p.h = 1 + Math.sin(t * 6 + i) * .16; p.a = .85 * P(t, .1, .9); p.c = i % 3 ? c[0] : c[1];
    });
    haze(k, c[2], { alpha: .46 });
    k.light(() => ({ x: 0, y: 6, z: 26, color: c[0], power: .7 }));
  },
  gunsmoke(k, c) {
    haze(k, 0x2a2420, { alpha: .42, top: 90 });
    k.particles("smoke", 22, (i, t, p) => {
      const q = (t * .55 + hash(i)) % 1, o = k.at("weapon");
      p.x = o[0] - q * 9 + Math.sin(q * 7 + i) * 3; p.y = o[1] + q * 34; p.z = o[2] + 2; p.s = 4 + q * 16; p.r = i + q * 3; p.a = .3 * (1 - q) * P(t, .3, 1); p.c = 0xd8d0c4;
    }, { add: false });
    k.motes({ n: 50, colors: [c[0], c[1]], size: 1.2, speed: .26, spread: 56 });
  },
  holy(k, c) {
    k.particles("ray", 4, (i, t, p) => { p.x = k.at("chest")[0] + (i - 1.5) * 13; p.y = 58; p.z = i % 2 ? -20 : 16; p.s = 140; p.w = .08 + hash(i) * .06; p.a = (i % 2 ? .28 : .12) * show(t, .3 + i * .15, 5.6, .9) * (.8 + .2 * Math.sin(t * 2 + i)); p.c = c[1]; });
    k.motes({ n: 56, colors: [c[0], c[1]], size: 1.6, speed: .14 });
    k.motes({ n: 16, tex: "star", colors: [c[1], 0xffffff], size: 5, speed: .2, spread: 40, seed: 8 });
    haze(k, c[2], { alpha: .24, top: 34 });
    k.light(() => ({ x: 0, y: 104, z: 18, color: c[1], power: .6 }));
  },
  ink(k, c) {
    haze(k, c[2], { alpha: .4 });
    k.particles("drop", 60, (i, t, p) => { const q = (t * .25 + hash(i)) % 1; p.x = (hash(i + 1) - .55) * 80; p.y = hash(i + 2) * 90 + 6 - q * q * 30; p.z = (hash(i + 3) - .5) * 44; p.s = (1 + hash(i + 4) * 3) * Math.sin(q * Math.PI); p.h = 1 + q; p.a = .95; p.c = [0x8a48f0, 0xf0409a, 0x28b0f0, 0xf0b828][i % 4]; }, { add: false });
  },
};

/* ---------- цеглинки рухів ---------- */

/* енергія стікається в точку перед ударом */
function charge(k, where, [main, hot], { from = .35, to = HIT, size = 18, reach = 34, n = 46 } = {}) {
  const spot = () => typeof where === "function" ? where() : k.at(where);
  k.particles("glow", n + 2, (i, t, p) => {
    const g = P(t, from, to), o = spot();
    if (g <= 0 || t > to + .1) return;
    p.x = o[0]; p.y = o[1]; p.z = (o[2] || 0) + 5;
    if (i < 2) { p.s = size * g * (i ? .32 : 1) * (1 + Math.sin(t * 42) * .07); p.a = i ? .5 : .75; p.c = i ? 0xffffff : main; return; }
    const q = (t * 1.9 + hash(i)) % 1, a = hash(i + 3) * TAU, d = (1 - q) * reach;
    p.x += Math.cos(a) * d; p.y += Math.sin(a) * d; p.s = 1.1; p.w = 5 * (1 - q) + 1; p.r = a; p.a = g * q; p.c = i % 2 ? main : hot;
  });
  k.light(t => { const g = P(t, from, to), o = spot(); return g > 0 && t < to ? { x: o[0], y: o[1], z: (o[2] || 0) + 16, color: main, power: g * .8 } : null; });
}

const sparks = (k, at, from, [main, hot], extra) => k.burst(at, from, { n: 90, speed: 52, size: 1.8, colors: [0xffffff, hot, main, main], ...extra });

/* вибух у точці: спалах, іскри, вогняна хмара і дим */
function boom(k, at, pos, c, { size = 70, seed = 1, smoke = 0x1a100c, n = 50, power = 1.2, shake = 1.2, lit = true } = {}) {
  k.flash(at, pos, c[0], { size: size * .66, life: .45, power, lit });
  sparks(k, at, pos, c, { n, speed: size * .6, seed });
  k.burst(at, pos, { n: 16, speed: size * 1.1, gravity: 0, life: .42, size: size * .06, stretch: 9, colors: [c[0], c[0], c[1]], seed: seed + 17 });
  k.puff(at, pos, { n: 14, spread: size * .36, size: size * .3, color: c[0], alpha: .42, add: true, life: 1, seed });
  k.puff(at + .08, pos, { n: 12, spread: size * .32, size: size * .4, color: smoke, alpha: .55, life: 1.8, seed: seed + 3 });
  if (shake) k.shake(at, shake, .35);
}

/* удар об землю під героєм: спалах, дві хвилі вздовж землі, уламки й пил */
function impact(k, at, c) {
  const ground = () => [k.at("chest")[0], 24, 12];
  k.flash(at, ground, c[0], { size: 120, life: .7, power: 1.6 }); k.shake(at, 3.4, .6);
  for (const side of [-1, 1]) duo(k, t => {
    const q = P(t, at, at + .65);
    if (q <= 0 || q >= 1) return null;
    const o = k.at("chest");
    return { pts: many(24, (u, i) => [o[0] + side * out(q) * 160 * u, 25 + Math.sin(u * 14 + t * 9) * 1.8 + (hash(i * 7 + side) - .5) * 3, 10]), a: 1 - q };
  }, c, 16, 5);
  sparks(k, at, ground, c, { n: 80, speed: 62, up: 34, gravity: 46, life: 1.3 });
  k.burst(at, ground, { n: 40, speed: 48, up: 42, gravity: 62, size: 4.2, colors: [c[2], 0x3a2c20], add: false, stretch: 1, seed: 9 });
  k.puff(at, ground, { n: 36, spread: 84, size: 30, color: c[2], alpha: .72, flat: .3, rise: 20, life: 2.2 });
}

/* дугоподібний слід удару: pos(u) - точка дуги, видно відрізок від хвоста до голови */
function sweep(k, c, at, pos, { wide = 20, thin = 6, draw = .15, hold = .75, linger = draw * .5 } = {}) {
  duo(k, t => {
    const q = t - at;
    if (q < 0 || q > hold) return null;
    const head = out(P(q, 0, draw)), tail = out(P(q, linger, hold));
    return { pts: many(34, u => pos(lerp(tail, head, u))), a: 1 - P(q, Math.max(linger, hold * .45), hold) };
  }, c, wide, thin);
}

/* промінь зі зброї вбік: три шари, сяйво біля дула, іскри вздовж */
function beam(k, c, { from = HIT, to = 3.1, width = 1, y = 0, where = "weapon" } = {}) {
  const start = () => k.at(where), end = () => { const o = start(); return [o[0] - 190, o[1] + y, 8]; };
  const on = t => show(t, from, to, .16);
  for (const [w, color, alpha] of [[66, c[0], .5], [30, c[0], 1], [4.2, c[1], .75]]) k.ribbon(t => on(t) > 0 ? {
    pts: many(30, u => { const q = u * out(P(t, from, from + .14)), [x, yy, z] = along(start(), end(), q); return [x, yy + Math.sin(q * 26 - t * 34) * .9 * q, z]; }),
    width: u => w * width * (.75 + Math.min(1, u * 6) * .25) * (1 - u * .35), a: on(t) * alpha,
  } : null, { color, core: color === c[1] ? null : color });
  k.particles("soft", 2, (i, t, p) => { if (on(t) <= 0) return; const o = start(); p.x = o[0]; p.y = o[1]; p.z = o[2] + 6; p.s = (i ? 12 : 42) * width * (1 + Math.sin(t * 46 + i) * .09); p.a = on(t) * (i ? .65 : .55); p.c = i ? c[1] : c[0]; });
  k.particles("star", 1, (i, t, p) => { if (on(t) <= 0) return; const o = start(); p.x = o[0]; p.y = o[1]; p.z = o[2] + 8; p.s = 44 * width; p.r = t * 3; p.a = on(t) * .55; p.c = c[1]; });
  k.particles("spark", 56, (i, t, p) => { const q = (t * 2.3 + hash(i)) % 1, [x, yy, z] = along(start(), end(), q * .7); p.x = x; p.y = yy + (hash(i + 1) - .5) * 17 * width; p.z = z; p.s = 2.4; p.w = 5; p.a = on(t) * (1 - q); p.c = c[1]; });
}

/* один потужний постріл: трасер, дульний спалах, віддача й дим */
function shot(k, c, at, { size = 1, y = 0, seed = 0 } = {}) {
  const start = () => k.at("weapon"), end = () => { const o = start(); return [o[0] - 230, o[1] + y, 6]; };
  duo(k, t => {
    const q = t - at;
    if (q < 0 || q > .7) return null;
    const head = out(P(q, 0, .13)), tail = P(q, .14, .7) ** 1.5;
    return { pts: many(26, u => along(start(), end(), lerp(tail * .9, head, u))), a: 1 - P(q, .28, .7) };
  }, c, 26 * size, 7 * size);
  k.particles("star", 1, (i, t, p) => { const q = t - at; if (q < 0 || q > .25) return; const o = start(); p.x = o[0]; p.y = o[1]; p.z = o[2] + 8; p.s = 80 * size * (1 - q * 2); p.r = .3 + seed; p.a = 1 - q * 4; p.c = c[1]; });
  k.flash(at, () => k.at("weapon"), c[0], { size: 58 * size, life: .4, power: 1.2 * size, lit: size > .8 });
  sparks(k, at, () => k.at("weapon"), c, { n: Math.round(34 * size), speed: 44, seed: seed * 7 + 1 });
  k.puff(at + .05, () => k.at("weapon"), { n: 9, spread: 14, size: 13, color: 0xb8b0a8, alpha: .35, life: 1.2, seed });
  k.shake(at, 2 * size, .3);
  k.onTick(t => { const q = t - at; if (q > 0 && q < .5) k.state.dx += 6 * size * (1 - q / .5) ** 2; });
}

/* кинутий снаряд з дугою та шлейфом */
function lob(k, c, at, from, to, { dur = .55, height = 30, size = 13, seed = 1 } = {}) {
  const place = t => arc(k.at(from), to, P(t, at, at + dur), height);
  k.ribbon(t => t > at && t < at + dur + .14 ? { pts: many(18, (u, i) => place(t - (17 - i) * .019)), width: u => size * .75 * u, a: 1 - P(t, at + dur, at + dur + .14) } : null, { color: c[0], core: c[0] });
  k.particles("glow", 2, (i, t, p) => { if (t < at || t > at + dur) return; const [x, y, z] = place(t); p.x = x; p.y = y; p.z = z + 1; p.s = size * (i ? .55 : 1.5); p.a = i ? 1 : .75; p.c = i ? c[1] : c[0]; });
  k.particles("spark", 14, (i, t, p) => { if (t < at || t > at + dur) return; const q = (t * 4 + hash(i + seed)) % 1, [x, y, z] = place(t - q * .12); p.x = x + (hash(i) - .5) * 9; p.y = y + (hash(i + 2) - .5) * 9; p.z = z + 3; p.s = 1.5; p.w = 4; p.r = hash(i + 3) * TAU; p.a = 1 - q; p.c = c[1]; });
}

/* зграя: кажани чи голуби, що летять кривими від точки до цілей */
function flock(k, tex, n, fn, colors, size) {
  k.particles(tex, n, (i, t, p) => {
    const s = fn(i, t);
    if (!s) return;
    const next = fn(i, t + .03) || s;
    p.x = s[0]; p.y = s[1]; p.z = s[2]; p.s = size * (.7 + hash(i + 7) * .7);
    p.h = .5 + .5 * Math.abs(Math.sin(t * 17 + i * 2)); p.w = next[0] > s[0] ? -1 : 1; p.r = Math.sin(t * 5 + i) * .22;
    p.a = 1; p.c = colors[i % colors.length];
  }, { order: 4 });
  k.particles("soft", n, (i, t, p) => { const s = fn(i, t); if (!s) return; p.x = s[0]; p.y = s[1]; p.z = s[2] - 1; p.s = size * 1.5; p.a = .3; p.c = colors[0]; });
}

/* ---------- рухи: що саме робить здібність ---------- */

/* дві дуги, що розходяться від героя вшир */
function wave(k, c, at, { reach = 150, tall = 46, life = .85, wide = 18, thin = 5 } = {}) {
  for (const side of [-1, 1]) duo(k, t => {
    const q = P(t, at, at + life);
    if (q <= 0 || q >= 1) return null;
    const o = k.at("chest"), r = 14 + out(q) * reach;
    return { pts: many(30, u => { const a = (u - .5) * 2.3; return [o[0] + side * r * Math.cos(a * .55), o[1] - 4 + Math.sin(a) * tall * (.55 + q * .45), 6]; }), a: (1 - q) ** .7 };
  }, c, wide, thin);
}

const MOVES = {
  /* жива бомба: стягує жар і вибухає всім тілом */
  burst(k, c) {
    charge(k, "chest", c, { size: 26, reach: 46, n: 60 });
    k.flash(HIT, () => k.at("chest"), c[0], { size: 74, life: .8, power: 1.1 }); k.shake(HIT, 1.6, .5);
    sparks(k, HIT, () => k.at("chest"), c, { n: 130, speed: 70 });
    k.puff(HIT, () => k.at("chest"), { n: 30, spread: 44, size: 28, color: c[0], alpha: .5, add: true, life: 1.5 });
    k.puff(HIT + .15, () => k.at("chest"), { n: 20, spread: 40, size: 30, color: 0x140c0a, alpha: .5, life: 2.2 });
    wave(k, c, HIT + .02);
  },

  /* грозова хмара, що розширюється довкола й б'є блискавками по всьому радіусу */
  cloud(k, c) {
    const grow = t => io(P(t, .6, 2.8));
    for (const [add, n, color, alpha, size] of [[false, 70, c[2], .6, 30], [false, 30, 0x2a3550, .55, 26], [true, 30, c[0], .2, 24]]) k.particles("smoke", n, (i, t, p) => {
      const g = grow(t);
      if (g <= 0) return;
      const o = k.at("chest"), a = hash(i + n) * TAU + t * (.4 + hash(i + 1) * .5), r = (16 + hash(i + 2) * 92) * (.2 + g * .8);
      p.x = o[0] - 12 + Math.cos(a) * r * 1.3; p.y = o[1] + 30 + Math.sin(a) * r * .22 + (hash(i + 3) - .5) * 14; p.z = Math.sin(a) * r * .6;
      p.s = size + hash(i + 4) * size; p.r = i + t * .3; p.a = alpha * P(t, .6, 1.3); p.c = color;
    }, { add, order: add ? 3 : 2 });
    for (let j = 0; j < 11; j++) {
      const at = HIT - .35 + j * .34, dx = (hash(j + 3) - .66) * 190 * (.35 + grow(at) * .65);
      const top = () => { const o = k.at("chest"); return [o[0] + dx * .7, o[1] + 28, -6]; }, foot = () => [k.at("chest")[0] + dx, 16, -6];
      for (const w of [5.5, 2]) k.ribbon(t => { const q = t - at; return q > 0 && q < .28 ? { pts: k.jag(top(), foot(), Math.floor(t * 24) * 7 + j * 3 + w, 9, 16), width: w, a: 1 - q / .28 } : null; }, { color: c[0] });
      k.flash(at, foot, c[0], { size: 40, life: .35, power: .7, lit: j % 4 === 0 });
      k.shake(at, .7, .2);
    }
    k.onTick(t => { k.state.dy += 4 * grow(t); });
  },

  /* снайперський постріл: приціл, довге накопичення і один удар */
  snipe(k, c) {
    const start = () => k.at("weapon");
    k.ribbon(t => t > .4 && t < HIT + .1 ? { pts: many(24, u => along(start(), [start()[0] - 230, start()[1], 6], u)), width: .8, a: P(t, .4, 1.2) * (t > 1.35 ? .55 + .45 * Math.sin(t * 34) : .7) } : null, { color: c[0] });
    charge(k, "weapon", c, { from: .6, size: 14, reach: 26 });
    k.onTick(t => { k.state.dark += .35 * show(t, .7, HIT + .05, .4); });
    shot(k, c, HIT + .15, { size: 1.6 });
    boom(k, HIT + .24, [-150, 52, 4], c, { size: 56, seed: 4, shake: 0, lit: false });
  },

  /* обмін здоров'ям: два зустрічні потоки - своє віддає, чуже забирає */
  exchange(k, c) {
    const far = [-128, 46, 0], near = () => k.at("chest"), on = t => show(t, .6, 4.8, .6), swap = HIT + .9;
    for (const [side, color, dir] of [[1, c[0], 1], [-1, 0xff2a48, -1]]) {
      for (let s = 0; s < 2; s++) k.ribbon(t => on(t) > 0 ? {
        pts: many(40, u => { const a = along(near(), far, u), env = Math.sin(u * Math.PI); return [a[0], a[1] + side * env * (22 + s * 6) + Math.sin(u * 9 - t * 6 * dir + s * 2) * 4 * env, a[2] + Math.cos(u * 6 - t * 4 * dir + s) * 10 * env]; }),
        width: taper(s ? 4 : 12), a: on(t) * (s ? .85 : .55),
      } : null, { color, core: color });
      k.particles("glow", 30, (i, t, p) => {
        const q = (t * .7 + hash(i)) % 1, u = dir > 0 ? 1 - q : q, a = along(near(), far, u), env = Math.sin(u * Math.PI);
        p.x = a[0]; p.y = a[1] + side * env * 24 + (hash(i + 1) - .5) * 9; p.z = a[2] + 2; p.s = 3 + hash(i + 2) * 6; p.a = on(t) * Math.sin(q * Math.PI); p.c = color;
      });
    }
    k.particles("soft", 3, (i, t, p) => { p.x = far[0]; p.y = far[1]; p.z = i; p.s = [56, 28, 10][i] * (1 + Math.sin(t * 6) * .09); p.a = on(t) * [.55, .9, 1][i]; p.c = i === 2 ? 0xffffff : t < swap ? c[0] : 0xff2a48; });
    k.flash(swap, far, 0xff2a48, { size: 70, power: .8 }); k.flash(swap, near, c[0], { size: 70, power: 1.1 }); k.shake(swap, 1.4, .4);
    sparks(k, swap, far, [0xff2a48, 0xffb0b8], { n: 50 }); sparks(k, swap, near, c, { n: 50, seed: 8 });
  },

  /* стрибок і приземлення всією вагою */
  slam(k, c) {
    k.onTick(t => { k.state.dy += t < HIT ? 15 * out(P(t, .55, 1.3)) * (1 - inn(P(t, 1.45, HIT))) : -6 * Math.exp(-(t - HIT) * 5) * Math.cos((t - HIT) * 12); });
    charge(k, "chest", c, { size: 16, reach: 50, to: 1.4 });
    k.particles("spark", 36, (i, t, p) => { const q = P(t, 1.4, HIT + .06); if (q <= 0 || q >= 1) return; const o = k.at("chest"); p.x = o[0] + (hash(i) - .5) * 58; p.y = o[1] + 6 + hash(i + 1) * 54; p.z = (hash(i + 2) - .5) * 30; p.s = 3.4; p.w = 8; p.r = Math.PI / 2; p.a = .85; p.c = c[1]; });
    impact(k, HIT, c);
  },

  /* карти віялом довкола, потім одна за одною в ціль */
  cards(k, c) {
    const N = 7, throwAt = i => HIT + i * .17;
    const place = (i, t) => {
      const o = k.at("chest"), a = -.12 + i / (N - 1) * 3.4 + Math.sin(t * 1.4) * .08;
      const home = [o[0] + Math.cos(a) * 36, o[1] + Math.sin(a) * 30 + 2, 12];
      return along(home, [o[0] - 205, o[1] - 24 + (i % 3) * 20, 8], inn(P(t, throwAt(i), throwAt(i) + .45)));
    };
    k.particles("card", N, (i, t, p) => {
      const born = out(P(t, .45 + i * .1, .85 + i * .1)), at = throwAt(i);
      if (born <= 0 || t > at + .45) return;
      [p.x, p.y, p.z] = place(i, t); p.s = 17 * born; p.w = .7 * Math.max(.18, Math.abs(Math.cos(t * 3 + i * .8))); p.r = t > at ? (t - at) * 20 : Math.cos(i / (N - 1) * 3.4) * -.45; p.a = 1; p.c = i % 2 ? c[1] : c[0];
    }, { order: 5 });
    k.particles("soft", N, (i, t, p) => { const born = P(t, .45 + i * .1, .85 + i * .1); if (born <= 0 || t > throwAt(i) + .45) return; [p.x, p.y, p.z] = place(i, t); p.z -= 1; p.s = 26 * born; p.a = .5; p.c = c[0]; });
    for (let i = 0; i < N; i++) {
      duo(k, t => t > throwAt(i) && t < throwAt(i) + .65 ? { pts: many(20, (u, j) => place(i, t - (19 - j) * .012)), a: 1 - P(t, throwAt(i) + .45, throwAt(i) + .65) } : null, c, 9, 2.6);
      boom(k, throwAt(i) + .42, [-150 + (i % 2) * 26, 30 + (i % 3) * 20, 4], c, { size: 30, n: 18, seed: i, shake: .4, lit: false });
    }
  },

  /* залп ракет дугою вгору, потім вибухи по площі */
  rockets(k, c) {
    for (let j = 0; j < 8; j++) {
      const at = 1.05 + j * .2, to = [-62 - hash(j + 2) * 118, 18 + hash(j) * 22, 6];
      const place = t => {
        const o = k.at("chest");
        return bezier([o[0] - 4, o[1] + 14, -6], [lerp(o[0], to[0], .3) + (hash(j + 5) - .5) * 40, 128 + hash(j + 9) * 16, 0], to, P(t, at, at + .8));
      };
      k.ribbon(t => t > at && t < at + 1.5 ? { pts: many(24, (u, i) => place(Math.min(t, at + .8) - (23 - i) * .022)), width: u => 7 - u * 3, a: .5 * (1 - P(t, at + .8, at + 1.5)) } : null, { color: 0x8a8078, core: 0xb8b0a8, add: false });
      k.ribbon(t => t > at && t < at + .8 ? { pts: many(8, (u, i) => place(t - (7 - i) * .016)), width: u => 7 * u, a: 1 } : null, { color: c[0] });
      k.particles("glow", 2, (i, t, p) => { if (t < at || t > at + .8) return; [p.x, p.y, p.z] = place(t); p.s = i ? 6 : 17; p.a = i ? 1 : .8; p.c = i ? c[1] : c[0]; });
      k.flash(at, () => { const o = k.at("chest"); return [o[0] - 4, o[1] + 16, -4]; }, c[0], { size: 24, life: .2, lit: false });
      boom(k, at + .8, to, c, { size: 44, n: 26, seed: j * 5, shake: .9, lit: j % 3 === 0 });
    }
  },

  /* стіна часу: кулі, що летять у неї, застигають у повітрі */
  wall(k, c) {
    const X = -64, born = t => out(P(t, .7, 1.4)) * (1 - P(t, 5.4, 6));
    k.particles("soft", 3, (i, t, p) => { const g = born(t); if (g <= 0) return; p.x = X + (i - 1) * 3; p.y = 56; p.z = 3 + i; p.s = [132, 140, 118][i]; p.w = [.34, .15, .06][i]; p.h = g; p.a = g * [.55, .7, .45][i]; p.c = [c[2], c[0], c[1]][i]; });
    for (const [dx, w] of [[-13, 2.6], [13, 2.6], [0, 4.4]]) k.ribbon(t => { const g = born(t); return g > 0 ? { pts: many(30, u => [X + dx + Math.sin(u * 11 + t * 3 + dx) * 1.4, 56 + (u - .5) * 110 * g, 9]), width: w * 1.5, a: g * .8 } : null; }, { color: c[0], core: c[0] });
    k.particles("spark", 16, (i, t, p) => { const q = (t * .14 + hash(i)) % 1; p.x = X; p.y = 6 + q * 100; p.z = 11; p.s = 26 + hash(i + 1) * 14; p.w = 1.5; p.a = born(t) * Math.sin(q * Math.PI) * .75; p.c = c[1]; });
    for (let j = 0; j < 10; j++) {
      const at = HIT - .15 + j * .2, y = 26 + hash(j + 1) * 64, stop = X - 14 - hash(j + 4) * 12;
      const head = t => lerp(-250, stop, P(t, at - .22, at)) + Math.max(0, t - at) * .8;
      k.ribbon(t => t > at - .22 && t < 5.7 ? { pts: many(12, u => [head(t) - (1 - u) * 34, y, 10]), width: u => 5.5 * u, a: 1 - P(t, 5.1, 5.7) } : null, { color: 0xffa040 });
      k.particles("glow", 1, (i, t, p) => { if (t < at - .22 || t > 5.7) return; p.x = head(t); p.y = y; p.z = 11; p.s = 8; p.a = 1 - P(t, 5.1, 5.7); p.c = 0xffe0a0; });
      k.flash(at, [X - 12, y, 12], c[0], { size: 34, life: .5, lit: false });
    }
    k.flash(.95, [X, 60, 12], c[0], { size: 90, life: .6, power: 1 }); k.shake(.95, .8, .3);
  },

  /* сингулярність: темне ядро, в яке все затягує */
  singularity(k, c) {
    const core = () => { const o = k.at("chest"); return [o[0] - 42, o[1] + 6, 16]; };
    const g = t => io(P(t, .5, HIT)) * (1 - P(t, 4.3, 4.45));
    k.particles("soft", 2, (i, t, p) => { const q = g(t); if (q <= 0) return; [p.x, p.y, p.z] = core(); p.s = [78, 46][i] * q * (1 + Math.sin(t * 9 + i) * .05); p.a = [.6, .9][i]; p.c = c[i]; });
    k.particles("soft", 3, (i, t, p) => { const q = g(t); if (q <= 0) return; [p.x, p.y, p.z] = core(); p.z += 2 + i; p.s = 30 * q; p.a = .95; p.c = 0x000000; }, { add: false, order: 4 });
    k.particles("spark", 110, (i, t, p) => {
      const q = (t * (.45 + hash(i) * .35) + hash(i + 1)) % 1, r = (1 - q) ** 1.5 * 150 + 13, a = hash(i + 2) * TAU + q * 4.5, o = core();
      p.x = o[0] + Math.cos(a) * r; p.y = o[1] + Math.sin(a) * r * .55; p.z = o[2] + Math.sin(a) * 12;
      p.s = 2 + hash(i + 3) * 2; p.w = 5; p.r = a + 1.9; p.a = g(t) * q; p.c = i % 3 ? c[0] : c[1];
    }, { order: 5 });
    for (let j = 0; j < 5; j++) k.ribbon(t => g(t) > 0 ? {
      pts: many(40, u => { const o = core(), r = 12 + (1 - u) ** 2 * 118, a = j * TAU / 5 + t * 3.2 + u * u * 6.4; return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * .62, o[2] - 4 + Math.sin(a) * 10]; }),
      width: u => 2 + u * 9, a: g(t) * .8,
    } : null, { color: c[0], core: c[0] });
    k.onTick(t => { k.state.dark += .3 * g(t); });
    k.shake(HIT, 1, 2.4);
    boom(k, 4.35, core, c, { size: 100, n: 100, shake: 2.4 });
  },

  /* крижаний промінь: не лазер, а струмінь морозу з памороззю */
  frostbeam(k, c) {
    charge(k, "weapon", c);
    beam(k, c, { to: 4.6, width: 1.1 });
    const on = t => show(t, HIT, 4.8, .25);
    k.particles("smoke", 60, (i, t, p) => { const q = (t * 1.1 + hash(i)) % 1, o = k.at("weapon"); p.x = o[0] - q * 175; p.y = o[1] + (hash(i + 1) - .5) * 40 * q; p.z = o[2] + 4; p.s = 7 + q * 38; p.r = i + q * 3; p.a = on(t) * .42 * (1 - q); p.c = i % 3 ? c[1] : c[0]; }, { add: false, order: 4 });
    k.particles("flake", 40, (i, t, p) => { const q = (t * 1.4 + hash(i + 5)) % 1, o = k.at("weapon"); p.x = o[0] - q * 190; p.y = o[1] + (hash(i + 6) - .5) * 52 * q; p.z = o[2] + 8; p.s = 2.6 + hash(i) * 4; p.r = t * 3 + i; p.a = on(t) * (1 - q); p.c = 0xffffff; }, { order: 5 });
    k.flash(HIT, () => k.at("weapon"), c[0], { size: 60, power: 1.4 }); k.shake(HIT, 1.4, .35); k.shake(HIT + .3, .5, 2.4);
  },

  /* вихор стрільби: крутиться і стріляє в усі боки */
  dance(k, c) {
    charge(k, "weapon", c, { from: .6, size: 13 });
    k.onTick(t => { k.state.spin += TAU * 3 * io(P(t, 1.2, 3.9)); });
    const N = 30, when = j => 1.35 + j * .085;
    for (let j = 0; j < N; j++) {
      const a = j * 2.39996, dir = [Math.cos(a), Math.sin(a) * .5];
      const at = u => { const o = k.at("chest"); return [o[0] + dir[0] * (14 + u * 190), o[1] + 4 + dir[1] * (14 + u * 150), 8]; };
      duo(k, t => { const q = P(t, when(j), when(j) + .4); return q > 0 && q < 1 ? { pts: many(10, u => at(clamp(q * 1.2 - .5 * (1 - u)))), a: 1 - q ** 4 } : null; }, c, 13, 3.2, 10);
    }
    k.particles("star", N, (j, t, p) => { const q = t - when(j); if (q < 0 || q > .12) return; const a = j * 2.39996, o = k.at("chest"); p.x = o[0] + Math.cos(a) * 17; p.y = o[1] + 4 + Math.sin(a) * 9; p.z = 16; p.s = 30; p.r = a; p.a = 1 - q / .12; p.c = c[1]; });
    for (let j = 0; j < 5; j++) k.flash(1.35 + j * .5, () => k.at("chest"), c[0], { size: 40, life: .2, power: .9, lit: j % 2 === 0 });
    k.shake(1.35, .7, 2.5);
  },

  /* порохова бочка: кидок по дузі й вибух із вогнем */
  keg(k, c) {
    charge(k, "handR", c, { to: 1.25, size: 14 });
    const to = [-112, 24, 6], land = 2.0;
    lob(k, c, 1.25, "handR", to, { dur: .75, height: 46, size: 19 });
    boom(k, land, to, c, { size: 130, n: 130, shake: 3 });
    boom(k, land + .14, [-140, 40, -6], c, { size: 70, seed: 6, shake: 0, lit: false });
    boom(k, land + .2, [-84, 32, 12], c, { size: 60, seed: 9, shake: 0, lit: false });
    k.particles("flame", 46, (i, t, p) => { const q = (t * 1.6 + hash(i)) % 1, on = show(t, land + .1, 5.4, .4); p.x = to[0] + (hash(i + 1) - .5) * 68; p.y = 17 + q * 24; p.z = (hash(i + 2) - .5) * 20; p.s = 16 * (1 - q * .6); p.a = on * (1 - q) * .8; p.c = q < .35 ? c[1] : c[0]; });
  },

  /* гіперпромінь: товстий потік енергії */
  beam(k, c) {
    charge(k, "weapon", c, { size: 26, reach: 46 });
    beam(k, c, { to: 4.4, width: 1.25 });
    arcs(k, () => k.at("weapon"), () => { const o = k.at("weapon"); return [o[0] - 150, o[1], 10]; }, c[0], { rough: 8, start: HIT, n: 2, width: 2 });
    k.flash(HIT, () => k.at("weapon"), c[0], { size: 72, power: 1.6 }); k.shake(HIT, 1.8, .35); k.shake(HIT + .3, .8, 2.2);
    sparks(k, HIT, () => k.at("weapon"), c, { n: 60 });
    k.onTick(t => { k.state.dx += 7 * show(t, HIT, 4.4, .2); });
  },

  /* ривок і круговий змах довкола себе */
  whirl(k, c) {
    charge(k, "chest", c, { size: 14, to: 1.3 });
    k.onTick(t => { k.state.dx += -26 * out(P(t, 1.3, HIT)) * (1 - io(P(t, 2.9, 3.7))); k.state.spin += TAU * io(P(t, HIT - .05, HIT + .5)) + TAU * io(P(t, HIT + .55, HIT + 1.1)); });
    k.particles("spark", 26, (i, t, p) => { const q = P(t, 1.3, HIT + .1); if (q <= 0 || q >= 1) return; const o = k.at("chest"); p.x = o[0] + hash(i) * 56; p.y = o[1] + (hash(i + 1) - .5) * 60; p.z = (hash(i + 2) - .5) * 24; p.s = 3; p.w = 9; p.a = 1 - q; p.c = c[1]; });
    for (const [at, low, r, wide] of [[HIT, -8, 48, 22], [HIT + .55, 6, 58, 18]]) {
      sweep(k, c, at, u => { const o = k.at("chest"), a = -.5 + u * TAU * 1.08; return [o[0] + Math.cos(a) * r * 1.1, o[1] + low + Math.sin(a) * r * .28, -Math.sin(a) * r * .8]; }, { wide, draw: .4, hold: .95 });
      k.flash(at + .1, () => k.at("chest"), c[0], { size: 60, power: 1 });
      sparks(k, at + .2, () => { const o = k.at("chest"); return [o[0] - 46, o[1] - 6, 14]; }, c, { n: 46, seed: low + 20 });
      k.shake(at + .05, 1.6, .35);
    }
  },

  /* добивання: темрява, випад і хрест ударів */
  execute(k, c) {
    charge(k, "weapon", c, { size: 16, from: .6 });
    k.onTick(t => { k.state.dark += .55 * show(t, .6, HIT + .06, .5); k.state.dx += -24 * out(P(t, HIT - .15, HIT)) * (1 - io(P(t, 2.9, 3.7))); });
    const mid = () => { const o = k.at("chest"); return [o[0] - 46, o[1] - 2, 18]; };
    [[HIT, 1], [HIT + .2, -1]].forEach(([at, s], n) => {
      sweep(k, c, at, u => { const o = mid(); return [o[0] + 46 - u * 92, o[1] + s * (38 - u * 76) + Math.sin(u * Math.PI) * 6, o[2]]; }, { wide: 24, thin: 7, draw: .08, hold: 1 });
      k.flash(at + .04, mid, c[0], { size: 64 + n * 20, power: 1.3 });
      k.shake(at, 2 + n, .35);
    });
    k.burst(HIT + .22, mid, { n: 90, speed: 66, gravity: 58, up: 20, size: 3.6, tex: "drop", colors: [c[0], 0xa00018], stretch: 1.6, add: false, life: 1.3 });
    sparks(k, HIT + .2, mid, c, { n: 60 });
    k.puff(HIT + .2, mid, { n: 20, spread: 40, size: 24, color: c[0], alpha: .5, add: true });
  },

  /* зарості з землі, що розходяться вшир */
  thorns(k, c) {
    charge(k, "handL", c, { size: 14, to: 1.3 });
    const N = 16;
    const vine = j => {
      const x = k.at("chest")[0] - 14 - j * 11 + (hash(j) - .5) * 9, h = 32 + hash(j + 3) * 36, lean = (hash(j + 5) - .5) * 40, z = j % 3 === 0 ? 16 : -14, at = 1.25 + j * .07;
      const turn = j % 2 ? 1 : -1;
      return { at, path: u => [x + lean * u + turn * Math.sin(u * u * 9) * 17 * u * u, 16 + h * Math.sin(u * 2.25) + Math.sin(u * 11) * 2, z] };
    };
    const vines = many(N, (u, j) => j);
    const grown = (at, t) => out(P(t, at, at + .65));
    for (const j of vines) {
      k.ribbon(t => { const v = vine(j), g = grown(v.at, t); return g > 0 ? { pts: many(40, u => v.path(u * g)), width: u => 11 * (1 - u) + 3, a: 1 - P(t, 5.2, 5.9) } : null; }, { color: 0x3d8a2e, core: 0x1f4a18, add: false });
      if (j % 4 === 0) k.flash(1.25 + j * .07, () => vine(j).path(0), c[0], { size: 34, life: .5, lit: j === 0 });
    }
    k.particles("spark", N * 7, (i, t, p) => {
      const j = i % N, s = (Math.floor(i / N) + 1) / 8.4, v = vine(j);
      if (grown(v.at, t) < s) return;
      [p.x, p.y, p.z] = v.path(s); p.z += 1; p.s = 13 * (1 - s * .5); p.w = 1.5; p.r = i % 2 ? .7 : 2.4; p.a = 1 - P(t, 5.2, 5.9); p.c = c[1];
    }, { order: 4 });
    k.particles("leaf", N * 2, (i, t, p) => { const v = vine(i % N), s = i < N ? 1 : .55; if (grown(v.at, t) < s) return; [p.x, p.y, p.z] = v.path(s); p.z += 2; p.s = 9 * out(P(t, v.at + .4, v.at + .8)); p.r = hash(i) * TAU + Math.sin(t * 2 + i) * .3; p.a = 1 - P(t, 5.2, 5.9); p.c = i % 3 ? c[0] : c[1]; }, { add: false, order: 4 });
    k.puff(1.3, () => [k.at("chest")[0] - 50, 16, 8], { n: 30, spread: 90, size: 24, color: c[2], alpha: .5, flat: .3 });
    k.shake(HIT, 1.4, .8);
  },

  /* накопичення і хвилі, що б'ють довкола */
  pulse(k, c) {
    charge(k, "chest", c, { size: 24, reach: 52, n: 64 });
    k.onTick(t => { k.state.tintColor = c[0]; k.state.tint = .28 * show(t, 1, 4.6, .5); });
    for (const [j, at] of [HIT, HIT + .65, HIT + 1.3, HIT + 1.95].entries()) {
      k.flash(at, () => k.at("chest"), c[0], { size: 82, life: .9, power: .9 });
      wave(k, c, at, { wide: 34, thin: 9, tall: 52, reach: 130 });
      sparks(k, at, () => k.at("chest"), c, { n: 40, speed: 62, gravity: -6, stretch: 1.6, life: 1.2, seed: j * 7 });
      k.shake(at, 1.2, .3);
    }
  },

  /* довге накопичення і один величезний удар */
  greatslash(k, c) {
    charge(k, "weapon", c, { from: .4, size: 24, reach: 44 });
    k.particles("star", 2, (i, t, p) => { const q = P(t, HIT - .4, HIT); if (q <= 0 || q >= 1) return; const o = k.at("weapon"); p.x = o[0]; p.y = o[1]; p.z = o[2] + 9; p.s = 46 * Math.sin(q * Math.PI) * (i ? .5 : 1); p.r = t * 2; p.a = 1; p.c = i ? 0xffffff : c[1]; });
    k.onTick(t => { k.state.dark += .5 * show(t, .7, HIT, .4); k.state.dx += -18 * out(P(t, HIT - .08, HIT + .05)) * (1 - io(P(t, 3, 3.8))); });
    const blade = u => { const o = k.at("chest"), a = (.3 + u * 1.15) * Math.PI; return [o[0] - 34 + Math.cos(a) * 88, o[1] - 2 + Math.sin(a) * 46, 22]; };
    sweep(k, c, HIT, blade, { wide: 46, thin: 13, draw: .14, hold: 1.8, linger: .7 });
    sweep(k, [0xffffff, 0xffffff], HIT + .01, blade, { wide: 7, thin: 2.5, draw: .14, hold: 1.5, linger: .6 });
    k.flash(HIT + .08, () => { const o = k.at("chest"); return [o[0] - 70, o[1], 20]; }, c[0], { size: 120, life: .7, power: 1.5 });
    sparks(k, HIT + .1, () => { const o = k.at("chest"); return [o[0] - 86, o[1], 20]; }, c, { n: 110, speed: 72 });
    k.burst(HIT + .1, () => { const o = k.at("chest"); return [o[0] - 50, o[1], 20]; }, { n: 60, speed: 58, gravity: 20, size: 5, tex: "petal", colors: [c[0], c[1]], stretch: 1, add: false, life: 2.4 });
    k.shake(HIT, 3, .5);
  },

  /* батоги чіпляють ворогів, піднімають і гатять об землю */
  whips(k, c) {
    const SLAM = 2.7, targets = [[-78, 24], [-126, 30], [-170, 22]];
    const lift = t => out(P(t, 1.35, 2.25)) * (1 - inn(P(t, 2.4, SLAM)));
    const spot = (j, t) => [targets[j][0], targets[j][1] + lift(t) * (48 + j * 5), 8];
    charge(k, "chest", c, { size: 14, to: 1.2 });
    targets.forEach((_, j) => {
      const hand = j % 2 ? "handL" : "handR", start = .75 + j * .12;
      duo(k, t => {
        if (t < start || t > SLAM + .5) return null;
        const reach = out(P(t, start, start + .4));
        return { pts: many(30, v => { const u = v * reach, a = along(k.at(hand), spot(j, t), u); return [a[0], a[1] + Math.sin(u * Math.PI) * 16 + Math.sin(u * 10 - t * 14) * 3 * (1 - u), a[2]]; }), a: 1 - P(t, SLAM + .15, SLAM + .5), taper: false };
      }, c, 7, 2.6);
      k.particles("soft", 3, (i, t, p) => { if (t < start + .35 || t > SLAM) return; [p.x, p.y, p.z] = spot(j, t); p.z += i; p.s = [40, 22, 8][i] * (1 + Math.sin(t * 14 + j) * .1); p.a = [.55, .9, 1][i]; p.c = i === 2 ? 0xffffff : c[0]; });
      boom(k, SLAM, [targets[j][0], 19, 8], c, { size: 66, n: 44, seed: j * 3, shake: j ? 0 : 3.4, lit: j === 0 });
      k.puff(SLAM, [targets[j][0], 18, 10], { n: 14, spread: 44, size: 24, color: 0x3a2c40, alpha: .65, flat: .3, seed: j });
    });
    k.onTick(t => { k.state.dy += 9 * lift(t); });
  },

  /* згустки слизу, що лишають калюжі */
  splat(k, c) {
    charge(k, "handR", c, { to: 1.2, size: 14 });
    [[HIT, -72, 24], [HIT + .4, -126, 28], [HIT + .8, -174, 22]].forEach(([land, x, y], j) => {
      lob(k, c, land - .5, j % 2 ? "handR" : "handL", [x, y, 6], { dur: .5, height: 38, size: 20, seed: j });
      k.flash(land, [x, y, 10], c[0], { size: 54, power: .8, lit: j === 0 });
      k.burst(land, [x, y, 10], { n: 46, speed: 44, gravity: 46, size: 5, tex: "drop", colors: [c[0], c[1]], stretch: 1.4, up: 20, seed: j * 5 + 2, add: false });
      k.particles("drop", 3, (i, t, p) => { const q = out(P(t, land, land + .45)); if (q <= 0) return; p.x = x + (i - 1) * 13; p.y = 18 + (i % 2) * 2; p.z = i; p.s = (30 + (i % 2) * 14) * q; p.h = .3; p.a = .9 * (1 - P(t, 5.2, 5.9)); p.c = i === 1 ? c[0] : c[2]; }, { add: false });
      k.shake(land, 1, .25);
    });
  },

  /* ховається у валізу, а за мить вистрибує з вибухом */
  vanish(k, c) {
    const gone = .95, back = HIT + 1;
    const nest = () => { const o = k.at("chest"); return [o[0], o[1] - 14, 8]; };
    k.onTick(t => { k.state.ghost = Math.min(out(P(t, gone, gone + .35)), 1 - out(P(t, back - .04, back + .2))); });
    k.particles("spark", 70, (i, t, p) => { const q = P(t, gone - .1, gone + .45); if (q <= 0 || q >= 1) return; const o = nest(), a = hash(i) * TAU, r = (1 - out(q)) * (24 + hash(i + 1) * 40); p.x = o[0] + Math.cos(a) * r; p.y = o[1] + Math.sin(a) * r; p.z = o[2]; p.s = 3; p.w = 5; p.r = a; p.a = Math.sin(q * Math.PI); p.c = i % 2 ? c[0] : c[1]; });
    k.particles("soft", 3, (i, t, p) => { if (t < gone + .2 || t > back) return; [p.x, p.y, p.z] = nest(); p.z += i; p.s = [56, 28, 11][i] * (1 + Math.sin(t * (10 + P(t, gone, back) * 30)) * .12); p.a = [.6, .95, 1][i]; p.c = i === 2 ? 0xffffff : c[i]; });
    for (let j = 0; j < 4; j++) k.ribbon(t => t > gone + .2 && t < back ? { pts: many(26, u => { const o = nest(), a = t * 9 + j * TAU / 4 + u * 3, r = 8 + u * 22 * (1 - P(t, back - .4, back)); return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * .5, o[2] + Math.sin(a) * r * .5]; }), width: taper(5), a: .9 } : null, { color: c[0], core: c[1] });
    k.flash(gone + .2, nest, c[0], { size: 48, power: .9 });
    boom(k, back, () => k.at("chest"), c, { size: 130, n: 130, shake: 3 });
    for (const x of [-60, -40, 48]) boom(k, back + .08, [x, 30, -6], c, { size: 40, seed: x, shake: 0, lit: false });
  },

  /* сам стає піщаним смерчем і несеться вперед */
  tornado(k, c) {
    const on = t => show(t, .7, 4.6, .6);
    const axis = t => k.at("chest")[0] - 14 * io(P(t, 1.7, 3));
    k.onTick(t => { const g = show(t, .9, 4.3, .5); k.state.ghost = .7 * g; k.state.dy += 8 * g; k.state.spin += TAU * 6 * io(P(t, .8, 4.4)); k.state.dx += -44 * io(P(t, 1.7, 3)) * (1 - io(P(t, 3.6, 4.6))); });
    const radius = y => 9 + (y - 12) * .42;
    for (const [tex, n, size, alpha, add, stretch] of [["glow", 220, 2.1, .7, true, 4], ["smoke", 80, 20, .42, false, 1], ["smoke", 30, 16, .12, true, 1]]) k.particles(tex, n, (i, t, p) => {
      const y = 12 + ((hash(i + n) + t * (.25 + hash(i) * .3)) % 1) * 92, a = hash(i + 7) * TAU + t * (10 - y * .05), r = radius(y) * (.75 + hash(i + 3) * .45);
      p.x = axis(t) + Math.cos(a) * r; p.y = y + Math.sin(a) * r * .16; p.z = Math.sin(a) * r * .7;
      p.s = size * (.5 + hash(i + 2)) * (tex === "smoke" ? .5 + y / 90 : 1); p.w = stretch; p.r = add && stretch > 1 ? -Math.cos(a) * .25 : a; p.a = on(t) * alpha; p.c = i % 3 ? c[0] : c[1];
    }, { add, order: add ? 4 : 3 });
    for (let j = 0; j < 6; j++) k.ribbon(t => on(t) > 0 ? { pts: many(44, u => { const y = 12 + u * 90, a = t * 10 + j * TAU / 6 + u * 7, r = radius(y); return [axis(t) + Math.cos(a) * r, y, Math.sin(a) * r * .7]; }), width: taper(4.4), a: on(t) * .42 } : null, { color: c[0], core: c[0] });
    k.puff(.9, [0, 14, 10], { n: 26, spread: 60, size: 26, color: c[2], alpha: .6, flat: .3 });
    k.shake(1.2, .9, 3);
  },

  /* бола: дві кулі на шнурі, вибух, і все довкола кам'яніє */
  bola(k, c) {
    const throwAt = HIT - .1, land = HIT + .55, to = [-122, 32, 8];
    const mid = t => { const o = k.at("handR"); return arc([o[0] - 8, o[1] + 22, o[2] + 10], to, P(t, throwAt, land), 24); };
    const ball = (t, s) => { const [x, y, z] = mid(t), a = t * 19 + s * Math.PI, r = 15 * out(P(t, .6, 1.3)); return [x + Math.cos(a) * r, y + Math.sin(a) * r * .55, z + Math.sin(a) * r * .5]; };
    const on = t => t > .6 && t < land;
    k.ribbon(t => on(t) ? { pts: many(12, u => along(ball(t, 0), ball(t, 1), u)), width: 2.2, a: .9 } : null, { color: c[1] });
    for (const s of [0, 1]) {
      k.ribbon(t => on(t) ? { pts: many(22, (u, i) => ball(t - (21 - i) * .011, s)), width: u => 11 * u, a: .9 } : null, { color: c[0], core: c[0] });
      k.particles("glow", 2, (i, t, p) => { if (!on(t)) return; [p.x, p.y, p.z] = ball(t, s); p.z += 2; p.s = i ? 9 : 22; p.a = i ? 1 : .8; p.c = i ? c[1] : c[0]; });
    }
    boom(k, land, to, c, { size: 74, n: 50, shake: 2.6, smoke: 0x6c6a60 });
    k.burst(land, to, { n: 56, speed: 56, gravity: 70, up: 26, size: 6.5, colors: [0x9a988c, 0x6c6a60], add: false, stretch: 1, life: 1.8, seed: 3 });
    k.puff(land + .1, [to[0], 24, 6], { n: 30, spread: 60, size: 30, color: 0x5e5c52, alpha: .8, flat: .45, life: 3 });
    k.particles("rock", 26, (i, t, p) => { const q = out(P(t, land, land + .3)); if (q <= 0) return; p.x = to[0] + (hash(i + 31) - .5) * 92 * q; p.y = 17 + hash(i + 32) * 16 * q; p.z = 14; p.s = (5 + hash(i + 33) * 11) * q; p.r = hash(i + 34) * TAU; p.a = 1 - P(t, 4.8, 5.6); p.c = i % 2 ? 0xb4b2a4 : 0x7c7a6e; }, { add: false, order: 5 });
  },

  /* чарівний заряд, що росте дорогою; асистент стріляє слідом */
  bolt(k, c) {
    charge(k, "handR", c, { size: 20 });
    [[HIT, 1, "handR"], [HIT + .7, .65, "handL"]].forEach(([at, s, hand], n) => {
      const dur = .85, to = [-168, 48 - n * 12, 8];
      const place = t => { const u = P(t, at, at + dur); return along(k.at(hand), to, u * u * .4 + u * .6); };
      const size = t => (9 + 26 * P(t, at, at + dur)) * s;
      for (const phase of [0, Math.PI]) k.ribbon(t => t > at && t < at + dur + .2 ? { pts: many(34, (u, i) => { const tt = t - (33 - i) * .012, [x, y, z] = place(tt), a = tt * 24 + phase, r = size(tt) * .45; return [x, y + Math.sin(a) * r, z + Math.cos(a) * r]; }), width: u => 12 * u * s, a: 1 - P(t, at + dur, at + dur + .2) } : null, { color: c[0], core: c[0] });
      k.particles("soft", 3, (i, t, p) => { if (t < at || t > at + dur) return; [p.x, p.y, p.z] = place(t); p.z += i; p.s = size(t) * [2.4, 1.2, .45][i]; p.a = [.6, .95, 1][i]; p.c = i === 2 ? 0xffffff : c[i]; });
      k.particles("star", 1, (i, t, p) => { if (t < at || t > at + dur) return; [p.x, p.y, p.z] = place(t); p.z += 4; p.s = size(t) * 2.6; p.r = t * 7; p.a = .9; p.c = c[1]; });
      k.flash(at, () => k.at(hand), c[0], { size: 48 * s, life: .3, lit: false });
      boom(k, at + dur, to, c, { size: 90 * s, n: 60, seed: n * 8, shake: 2 * s, lit: n === 0 });
    });
  },

  /* хмара кажанів, що самі шукають цілі */
  bats(k, c) {
    charge(k, "chest", c, { size: 20, to: 1.4 });
    const path = (i, t) => {
      const at = 1.25 + hash(i) * 1.4, u = P(t, at, at + 1.5 + hash(i + 1) * .7);
      if (u <= 0 || u >= 1) return null;
      const o = k.at("chest"), to = [-95 - hash(i + 2) * 110, 20 + hash(i + 3) * 70, 6];
      const [x, y, z] = bezier(o, [o[0] + (hash(i + 4) - .55) * 130, o[1] + (hash(i + 5) - .4) * 120, (hash(i + 6) - .5) * 90], to, u);
      return [x + Math.sin(t * 9 + i) * 3, y + Math.cos(t * 11 + i) * 3, z];
    };
    flock(k, "bat", 46, path, [c[0], c[1], c[0]], 14);
    k.flash(1.35, () => k.at("chest"), c[0], { size: 90, life: .7, power: 1.2 }); k.shake(1.35, 1.4, .4);
    k.puff(1.3, () => k.at("chest"), { n: 24, spread: 50, size: 26, color: c[2], alpha: .8, life: 2 });
    [[-110, 46], [-150, 66], [-186, 32]].forEach(([x, y], j) => boom(k, 3 + j * .22, [x, y, 4], c, { size: 44, n: 24, seed: j, shake: .6, lit: false }));
  },

  /* кігті: по три паралельні смуги, двічі навхрест */
  claws(k, c) {
    charge(k, "handR", c, { size: 12, from: .8 });
    k.onTick(t => { k.state.dark += .45 * show(t, .7, HIT, .4); k.state.dx += -20 * out(P(t, HIT - .12, HIT)) * (1 - io(P(t, 3.1, 3.9))); });
    [[HIT, 1], [HIT + .5, -1], [HIT + 1, 1]].forEach(([at, s], n) => {
      for (let j = 0; j < 3; j++) sweep(k, c, at + j * .025, u => { const o = k.at("chest"), bow = Math.sin(u * Math.PI); return [o[0] - 22 - u * 82 + (j - 1) * 7 * s, o[1] + s * (34 - u * 66) + (j - 1) * 15 + bow * 9 * s, 18]; }, { wide: 11, thin: 3.4, draw: .1, hold: .8 });
      const mid = () => { const o = k.at("chest"); return [o[0] - 64, o[1], 16]; };
      k.flash(at + .06, mid, c[0], { size: 56, power: 1, lit: n === 0 });
      k.burst(at + .08, mid, { n: 30, speed: 50, gravity: 50, size: 3, tex: "drop", colors: [c[0], 0x800008], stretch: 1.6, add: false, seed: n * 6 });
      k.shake(at, 1.8, .3);
    });
  },

  /* три постріли з арбалета: третій - освячений і найпотужніший */
  triple(k, c) {
    charge(k, "weapon", c, { from: .7, size: 12 });
    shot(k, c, HIT - .25, { size: .7, y: 6, seed: 1 });
    shot(k, c, HIT + .25, { size: .7, y: -5, seed: 2 });
    charge(k, "weapon", c, { from: HIT + .35, to: HIT + 1.15, size: 28, reach: 48 });
    shot(k, c, HIT + 1.15, { size: 1.8, seed: 3 });
    const holy = [-130, 46, 10];
    for (const [w, h] of [[.12, 1], [.1, 0]]) k.particles("ray", 1, (i, t, p) => { const q = P(t, HIT + 1.22, HIT + 2.6); if (q <= 0 || q >= 1) return; [p.x, p.y, p.z] = holy; p.s = h ? 140 : 78; p.w = w; p.r = h ? 0 : Math.PI / 2; p.a = 1 - q; p.c = c[1]; });
    boom(k, HIT + 1.22, holy, c, { size: 100, n: 80, shake: 0 });
  },

  /* падає замертво, а за мить повертається з розрядом */
  revive(k, c) {
    const UP = 2.5;
    k.onTick(t => { const dead = P(t, .6, 1) * (1 - out(P(t, UP - .02, UP + .1))); k.state.gray += dead; k.state.dark += .55 * dead; k.state.dy += -13 * io(P(t, .6, 1.2)) * (1 - out(P(t, UP - .08, UP + .14))); });
    k.puff(.95, () => k.at("chest"), { n: 26, spread: 90, size: 24, color: c[2], alpha: .55, add: true, life: 1.5, flat: .4 });
    charge(k, "chest", c, { from: 1.3, to: UP, size: 26, reach: 56, n: 66 });
    for (let j = 0; j < 9; j++) {
      const a = j * TAU / 9 + .3;
      for (const w of [5, 2]) k.ribbon(t => { const q = t - UP; if (q < 0 || q > 1.5) return null; const o = k.at("chest"), r = out(P(q, 0, .2)) * 82, frame = Math.floor(t * 20); return { pts: k.jag(o, [o[0] + Math.cos(a) * r * 1.2, o[1] + Math.sin(a) * r * .8, 8], frame * 5 + j + w, 7, 14), width: w, a: (1 - P(q, .3, 1.5)) * (hash(frame + j) > .3 ? 1 : .2) }; }, { color: c[0] });
    }
    boom(k, UP, () => k.at("chest"), c, { size: 130, n: 110, shake: 3 });
  },

  /* хвиля примарної кінноти, що проноситься повз */
  stampede(k, c) {
    charge(k, "chest", c, { size: 22, to: 1.35 });
    for (let j = 0; j < 20; j++) {
      const at = 1.35 + (j % 5) * .1 + Math.floor(j / 5) * .42, y = 22 + hash(j) * 56, z = (j % 3 - 1) * 20;
      const x = t => lerp(150, -290, P(t, at, at + .95));
      duo(k, t => t > at && t < at + .95 ? { pts: many(24, u => { const xx = x(t) + (1 - u) * 76; return [xx, y + Math.sin(xx * .045 + j) * 2.4, z]; }).reverse(), a: .9 } : null, j % 3 ? c : [c[1], 0xffffff], 17, 4.4);
      k.particles("spark", 3, (i, t, p) => { if (t < at || t > at + .95) return; const xx = x(t); p.x = xx - 6; p.y = y + Math.sin(xx * .045 + j) * 2.4; p.z = z + 2; p.s = i ? 26 : 40; p.w = 1; p.h = i === 2 ? 2.4 : 1.3; p.r = i === 1 ? .5 : i === 2 ? -.5 : 0; p.a = 1; p.c = i ? c[1] : 0xffffff; });
    }
    k.particles("smoke", 60, (i, t, p) => { const q = (t * .7 + hash(i)) % 1; p.x = 100 - q * 320; p.y = 17 + hash(i + 1) * 9 + q * 8; p.z = (hash(i + 2) - .5) * 40; p.s = 14 + q * 24; p.r = i; p.a = show(t, 1.5, 4.4, .4) * .42 * (1 - q); p.c = 0x8ca0c0; }, { add: false, order: 3 });
    k.flash(1.4, () => k.at("chest"), c[1], { size: 90, power: 1.2 }); k.shake(1.5, 1.2, 2.2);
  },

  /* двоє дверей: заряд влітає в одні й вилітає з інших */
  doors(k, c) {
    const A = [-56, 48], B = [-148, 60];
    const open = t => out(P(t, .6, 1.3)) * (1 - P(t, 5.3, 5.9));
    for (const [n, [cx, cy]] of [A, B].entries()) {
      const edge = u => { const a = u * TAU + Math.PI * 1.5, co = Math.cos(a), si = Math.sin(a); return [cx + Math.sign(co) * Math.abs(co) ** .3 * 16, cy + Math.sign(si) * Math.abs(si) ** .3 * 36, 8]; };
      for (const [w, color] of [[10, c[0]], [3, c[1]]]) k.ribbon(t => open(t) > 0 ? { pts: many(48, u => edge(u * open(t))), width: w, a: 1 - P(t, 5.3, 5.9) } : null, { color, core: color === c[0] ? color : null });
      k.particles("block", 2, (i, t, p) => { const g = open(t); if (g <= 0) return; p.x = cx; p.y = cy; p.z = 5 + i; p.s = 76; p.w = (i ? .3 : .42) * g; p.a = g * (i ? .3 : .45); p.c = i ? c[1] : c[0]; });
      k.particles("glow", 18, (i, t, p) => { const g = open(t), q = (t * .5 + hash(i + n * 20)) % 1; p.x = cx + (hash(i + 2) - .5) * 24; p.y = cy - 32 + q * 64; p.z = 10; p.s = 2 + hash(i) * 3; p.a = g * Math.sin(q * Math.PI); p.c = c[1]; });
    }
    for (let j = 0; j < 4; j++) {
      const at = HIT - .2 + j * .5;
      duo(k, t => { const q = P(t, at, at + .3); return q > 0 && q < 1 ? { pts: many(14, u => along(k.at("handR"), [A[0], A[1], 9], clamp(q * 1.35 - .35 * (1 - u)))), a: 1 } : null; }, c, 16, 5);
      duo(k, t => { const q = P(t, at + .3, at + .65); return q > 0 && q < 1 ? { pts: many(14, u => along([B[0], B[1], 9], [-290, 56 + (j % 2) * 24, 6], clamp(q * 1.35 - .35 * (1 - u)))), a: 1 } : null; }, c, 16, 5);
      k.flash(at + .29, [A[0], A[1], 12], c[0], { size: 52, power: .9, lit: j === 0 });
      k.flash(at + .34, [B[0], B[1], 12], c[1], { size: 52, lit: false });
      sparks(k, at + .29, [A[0], A[1], 12], c, { n: 22, seed: j });
    }
    k.shake(1, .8, .3);
  },

  /* ряди примарних рук, що виринають із землі й хапають */
  grasp(k, c) {
    charge(k, "handR", c, { size: 14, to: 1.25 });
    k.ribbon(t => t > 1.2 ? { pts: many(36, (u, i) => [k.at("chest")[0] - 14 - u * 180 * out(P(t, 1.2, 2)), 16 + (hash(i) - .5) * 4, 4]), width: taper(7), a: 1 - P(t, 5, 5.8) } : null, { color: c[0], core: c[1] });
    for (let n = 0; n < 4; n++) {
      const at = 1.35 + n * .24, x0 = -50 - n * 40;
      for (let f = 0; f < 5; f++) k.ribbon(t => {
        const g = out(P(t, at + f * .03, at + .4));
        if (g <= 0) return null;
        const grip = 1 + .6 * io(P(t, at + .45, at + .8)), h = 40 - Math.abs(f - 2) * 5 - (f === 0 ? 9 : 0) + hash(n * 5 + f) * 8, spread = (f - 2) * 5.6;
        return { pts: many(26, v => { const u = v * g; return [x0 + spread * (.35 + u * 1.2) - Math.sin(u * u * 2.6) * 11 * grip + Math.sin(t * 5 + f) * u * 2, 14 + h * Math.sin(u * 2.45), n % 2 ? 12 : -8]; }), width: u => 6.4 * (1 - u) + 1.4, a: 1 - P(t, 4.9, 5.7) };
      }, { color: c[0], core: c[1] });
      k.flash(at, [x0, 18, 10], c[0], { size: 50, life: .7, lit: n === 0 });
      k.puff(at, [x0, 17, 8], { n: 12, spread: 30, size: 20, color: c[0], alpha: .5, add: true, flat: .35, seed: n });
      k.shake(at, 1.1, .25);
    }
  },

  /* далекий удар: час завмирає, а потім шкода накриває всю лінію */
  longcut(k, c) {
    const DET = HIT + 1.2;
    charge(k, "weapon", c, { size: 20, from: .5 });
    k.onTick(t => { k.state.dx += 9 * io(P(t, .6, HIT - .1)) - 30 * out(P(t, HIT - .08, HIT + .05)) + 21 * io(P(t, 3.6, 4.4)); k.state.gray += .75 * show(t, HIT + .15, DET, .1); k.state.dark += .3 * show(t, .8, DET, .5); });
    const line = u => { const o = k.at("chest"); return [o[0] + 40 - u * 270, o[1] - 20 + u * 40, 18]; };
    duo(k, t => {
      if (t < HIT || t > DET + .7) return null;
      const head = out(P(t, HIT, HIT + .16));
      return { pts: many(40, u => line(u * head)), a: t < DET ? 1 - .55 * P(t, HIT + .15, HIT + .5) : 1 - P(t, DET + .1, DET + .7) };
    }, c, 10, 3);
    duo(k, t => t > DET && t < DET + .8 ? { pts: many(40, line), a: 1 - P(t, DET, DET + .8) } : null, c, 40, 9);
    k.flash(HIT + .05, () => line(.3), c[0], { size: 70, power: 1 }); k.shake(HIT, 1.6, .25);
    for (let j = 0; j < 5; j++) boom(k, DET + j * .05, () => line(.2 + j * .17), c, { size: 56, n: 34, seed: j * 4, shake: j ? 0 : 3.4, lit: j === 1 });
  },

  /* хапає ворога, злітає високо і врізається в землю */
  grab(k, c) {
    const DOWN = 3;
    const rise = t => io(P(t, 1.05, 2.3)) * (1 - inn(P(t, 2.55, DOWN)));
    charge(k, "handL", c, { size: 16, to: 1.05 });
    k.onTick(t => { k.state.dy += t < DOWN ? 17 * rise(t) : -7 * Math.exp(-(t - DOWN) * 5); k.state.dx += -12 * io(P(t, 1.05, 2.3)); });
    const jet = () => { const o = k.at("chest"); return [o[0] + 8, o[1] - 6, -12]; };
    k.particles("flame", 60, (i, t, p) => { const on = show(t, 1, 2.6, .15), q = (t * 2.4 + hash(i)) % 1, o = jet(); p.x = o[0] + (hash(i + 1) - .5) * 14 * (1 + q) + q * 8; p.y = o[1] - q * 56; p.z = o[2]; p.s = 17 * (1 - q * .55); p.r = Math.PI; p.a = on * (1 - q); p.c = q < .3 ? c[1] : c[0]; });
    k.puff(1.1, [0, 17, 8], { n: 24, spread: 64, size: 24, color: 0x2a1c14, alpha: .6, flat: .3 });
    k.particles("spark", 44, (i, t, p) => { const up = show(t, 1.2, 2.2, .2), down = show(t, 2.6, DOWN, .08), q = (t * 3 + hash(i)) % 1; if (up <= 0 && down <= 0) return; p.x = k.at("chest")[0] + (hash(i + 1) - .5) * 110; p.y = (down > 0 ? q : 1 - q) * 110; p.z = (hash(i + 2) - .5) * 30; p.s = 3; p.w = 9; p.r = Math.PI / 2; p.a = Math.max(up, down) * .7; p.c = c[1]; });
    impact(k, DOWN, c);
  },

  /* погляд, що пронизує все попереду й присипляє */
  gaze(k, c) {
    charge(k, "head", c, { size: 14, to: 1.35, reach: 28 });
    const on = t => show(t, 1.35, 4.9, .6);
    for (let j = 0; j < 7; j++) k.ribbon(t => on(t) > 0 ? { pts: many(30, u => { const o = k.at("head"), v = u * out(P(t, 1.35, 1.8)); return [o[0] - v * 230, o[1] + (j - 3) * 15 * v + Math.sin(u * 8 - t * 4 + j) * 2.6 * v, 10]; }), width: u => 2 + u * 30, a: on(t) * (j % 2 ? .3 : .45) } : null, { color: j % 3 ? c[0] : c[1], core: c[0] });
    k.particles("soft", 30, (i, t, p) => { const q = (t * .6 + i / 30) % 1, o = k.at("head"); p.x = o[0] - q * 220; p.y = o[1] + (hash(i) - .5) * 90 * q; p.z = 14; p.s = 6 + q * 22; p.a = on(t) * Math.sin(q * Math.PI) * .5; p.c = i % 2 ? c[0] : c[1]; });
    k.particles("star", 18, (i, t, p) => { const q = (t * .35 + hash(i + 3)) % 1, o = k.at("head"); p.x = o[0] - 20 - q * 180; p.y = o[1] + (hash(i + 4) - .5) * 80 + q * 18; p.z = 16; p.s = 4 + hash(i) * 9; p.r = t + i; p.a = on(t) * Math.sin(q * Math.PI); p.c = c[1]; });
    k.flash(1.4, () => k.at("head"), c[0], { size: 70, life: .8, power: 1.2 });
    k.onTick(t => { k.state.dark += .25 * on(t); });
  },

  /* перетворення на перевертня: місяць, серцебиття, кігті */
  transform(k, c) {
    const moon = t => out(P(t, .3, 1.6));
    k.particles("drop", 1, (i, t, p) => { const o = k.at("head"); p.x = o[0] - 34; p.y = o[1] + 6; p.z = -38; p.s = 62 * (.8 + moon(t) * .2); p.a = moon(t) * .85; p.c = 0xdce6ff; }, { add: false, order: 0 });
    k.particles("soft", 1, (i, t, p) => { const o = k.at("head"); p.x = o[0] - 34; p.y = o[1] + 6; p.z = -39; p.s = 150; p.a = moon(t) * .5; p.c = 0x8ca8ff; }, { order: 0 });
    k.onTick(t => { k.state.dark += .6 * show(t, .7, HIT + .05, .5); k.state.tintColor = c[0]; k.state.tint = .42 * show(t, HIT, 4.8, .25); k.state.dy += 5 * show(t, HIT, 2.3, .2); });
    for (const [j, at] of [.9, 1.3].entries()) { k.flash(at, () => k.at("chest"), c[0], { size: 54 + j * 16, life: .35, power: 1 }); k.shake(at, 1.2, .2); }
    boom(k, HIT, () => k.at("chest"), c, { size: 110, n: 80, shake: 2.8 });
    [[HIT + .4, 1], [HIT + .85, -1]].forEach(([at, s], n) => {
      for (let j = 0; j < 3; j++) sweep(k, c, at + j * .025, u => { const o = k.at("chest"); return [o[0] - 20 - u * 80, o[1] + s * (30 - u * 60) + (j - 1) * 14 + Math.sin(u * Math.PI) * 10 * s, 18]; }, { wide: 12, thin: 3.6, draw: .1, hold: .8 });
      k.flash(at + .06, () => { const o = k.at("chest"); return [o[0] - 62, o[1], 16]; }, c[0], { size: 56, lit: n === 0 });
      k.shake(at, 1.8, .3);
    });
  },

  /* стовпи світла з неба: набираються силу й вибухають */
  skybeam(k, c) {
    charge(k, "handR", c, { size: 14, to: 1.15 });
    [[-66, 1.1], [-124, 1.45], [-176, 1.8]].forEach(([x, at], n) => {
      const hit = at + .85, color = n % 2 ? c[1] : c[0];
      for (const [w, col, alpha] of [[40, color, .6], [13, color, 1], [3.4, 0xffffff, 1]]) k.ribbon(t => {
        if (t < at || t > hit + .75) return null;
        const form = t < hit ? .16 + .24 * P(t, at, hit) : 1 - .8 * P(t, hit + .2, hit + .75);
        return { pts: many(18, u => [x, 130 - u * 114 * out(P(t, at, at + .2)), 6]), width: w * form, a: alpha * (1 - P(t, hit + .35, hit + .75)) };
      }, { color: col, core: col });
      k.particles("soft", 2, (i, t, p) => { if (t < at || t > hit + .6) return; p.x = x; p.y = 19; p.z = i; p.s = (i ? 30 : 56) * (.5 + P(t, at, hit)); p.h = .34; p.a = 1 - P(t, hit + .2, hit + .6); p.c = i ? 0xffffff : color; });
      boom(k, hit, [x, 24, 10], [color, 0xffffff], { size: 80, n: 52, seed: n * 7, shake: 1.8, lit: n === 0 });
    });
  },

  /* уламкова граната, що вибухає кілька разів поспіль */
  scrap(k, c) {
    charge(k, "handR", c, { size: 12, to: 1.15 });
    lob(k, c, 1.15, "handR", [-108, 26, 6], { dur: .65, height: 40, size: 17 });
    [[0, -108, 30, 90], [.42, -134, 42, 66], [.78, -82, 34, 60], [1.1, -150, 24, 70]].forEach(([d, x, y, size], j) => {
      boom(k, 1.8 + d, [x, y, 6], c, { size, n: 40, seed: j * 9, shake: 2 - j * .2, lit: j === 0, smoke: 0x2a2218 });
      k.burst(1.8 + d, [x, y, 6], { n: 24, speed: 60, gravity: 80, up: 26, size: 5, tex: "rock", colors: [0x8a6a3a, 0x5a4a34], add: false, stretch: 1.3, life: 1.4, seed: j + 40 });
    });
  },

  /* дві тури летять уперед і знерухомлюють */
  rooks(k, c) {
    charge(k, "handR", c, { size: 16, to: 1.45 });
    [[1.55, -10, 1], [1.95, 18, .82]].forEach(([at, z, s], n) => {
      const run = t => out(P(t, at, at + 1.7));
      const x = t => k.at("chest")[0] - 26 - run(t) * (158 - n * 40);
      /* основа, стовбур, вінець і три зубці: [зсув, висота, розмір, ширина, зріст] */
      const body = [[0, 22, 26, 1.35, .6], [0, 42, 30, .78, 1.7], [0, 63, 24, 1.45, .66], [-13, 75, 12, .75, 1.1], [0, 75, 12, .75, 1.1], [13, 75, 12, .75, 1.1]];
      for (const [grow, alpha, color, add] of [[1.18, .9, c[2], false], [1, .96, c[0], false], [.45, .55, c[1], true]]) k.particles("block", body.length, (i, t, p) => {
        if (t < at || t > at + 2.6) return;
        const [dx, y, size, w, h] = body[i];
        p.x = x(t) + dx * s; p.y = 16 + (y - 16) * s; p.z = z; p.s = size * s * grow * out(P(t, at, at + .25)); p.w = w; p.h = h; p.a = alpha * (1 - P(t, at + 2, at + 2.6)); p.c = color;
      }, { add, order: add ? 5 : 4 });
      k.particles("soft", 1, (i, t, p) => { if (t < at || t > at + 2.6) return; p.x = x(t); p.y = 46 * s; p.z = z - 2; p.s = 80 * s; p.a = .6 * (1 - P(t, at + 2, at + 2.6)); p.c = c[0]; });
      duo(k, t => t > at && t < at + 2.2 ? { pts: many(24, u => [lerp(k.at("chest")[0] - 10, x(t), u), 19 + Math.sin(u * 20 - t * 12) * 1.4, z]), a: 1 - P(t, at + 1.4, at + 2.2) } : null, c, 12, 3.4);
      k.particles("smoke", 24, (i, t, p) => { if (t < at || t > at + 2) return; const q = (t * 1.6 + hash(i + n * 30)) % 1; p.x = x(t) + q * 46; p.y = 17 + q * 12 + hash(i) * 6; p.z = z + 4; p.s = 9 + q * 20; p.r = i; p.a = .5 * (1 - q) * (1 - P(t, at + 1.4, at + 2)); p.c = 0x9a8a66; }, { add: false, order: 3 });
      k.shake(at, 1.4, 1.1);
      boom(k, at + 1.5, [-170 + n * 40, 40, z], c, { size: 62, n: 40, seed: n * 5, shake: 1.4, lit: n === 0 });
    });
  },

  /* широкі мазки пензля через увесь кадр */
  brush(k, c) {
    charge(k, "handR", c, { size: 14, to: 1.05 });
    [0x8a48f0, 0xf0409a, 0x28b0f0, 0xf0b828].forEach((color, j) => {
      const at = 1.1 + j * .34;
      const path = u => { const o = k.at("chest"); return [o[0] + 36 - u * 262, 30 + j * 15 + Math.sin(u * 5.4 + j * 1.9) * 17, j % 2 ? 20 : -16]; };
      const head = t => io(P(t, at, at + 1));
      for (const [w, dy] of [[17, 0], [4.5, 11], [3, -11]]) k.ribbon(t => head(t) > 0 ? { pts: many(44, u => { const [x, y, z] = path(head(t) * u); return [x, y + dy, z]; }), width: u => w * (.6 + .4 * Math.sin(u * 13 + j) ** 2), a: 1 - P(t, 5.1, 5.9) } : null, { color, core: color, add: false });
      k.particles("drop", 16, (i, t, p) => { if (head(t) <= 0 || head(t) >= 1) return; const [x, y, z] = path(head(t) - hash(i) * .09); p.x = x + (hash(i + 1) - .5) * 16; p.y = y + (hash(i + 2) - .5) * 26; p.z = z + 2; p.s = 2 + hash(i + 3) * 6; p.a = 1; p.c = color; }, { add: false, order: 4 });
      k.flash(at, () => k.at("handR"), color, { size: 44, life: .35, lit: false });
      k.shake(at + .1, .8, .25);
    });
  },

  /* черга голок і зцілення довкола */
  needles(k, c) {
    charge(k, "weapon", c, { size: 14, from: .7, to: 1.35 });
    for (let j = 0; j < 14; j++) {
      const at = 1.45 + j * .11, y = (hash(j) - .5) * 30;
      const end = () => { const o = k.at("weapon"); return [o[0] - 200, o[1] - 34 + y, 8]; };
      duo(k, t => { const q = P(t, at, at + .5); return q > 0 && q < 1 ? { pts: many(10, u => along(k.at("weapon"), end(), clamp(q * 1.2 - .3 * (1 - u)))), a: 1 } : null; }, [c[0], 0xffffff], 15, 3.6, 10);
      k.shake(at, .4, .1);
    }
    k.particles("star", 15, (j, t, p) => { const q = t - 1.45 - j * .11; if (q < 0 || q > .1) return; const o = k.at("weapon"); p.x = o[0]; p.y = o[1]; p.z = o[2] + 7; p.s = 26; p.r = j; p.a = 1 - q / .1; p.c = c[1]; });
    for (const [w, h] of [[1, .3], [.3, 1]]) k.particles("block", 16, (i, t, p) => { const q = (t * .5 + hash(i)) % 1, o = k.at("chest"); p.x = o[0] + (hash(i + 1) - .5) * 62; p.y = o[1] - 34 + q * 68; p.z = 18; p.s = 7 + hash(i + 2) * 4; p.w = w; p.h = h; p.a = show(t, 1.9, 5.4, .5) * Math.sin(q * Math.PI); p.c = c[0]; }, { order: 5 });
    k.flash(1.45, () => k.at("weapon"), c[0], { size: 52, power: 1.2 }); k.flash(2.4, () => k.at("chest"), c[0], { size: 76, life: 1.2, power: .8 });
  },

  /* крихти хліба, а за ними злітаються голуби */
  birds(k, c) {
    const spot = i => [-64 - hash(i + 1) * 108, 18 + hash(i + 2) * 8, (hash(i + 3) - .5) * 30];
    k.particles("glow", 60, (i, t, p) => { const at = .75 + hash(i) * .6, q = P(t, at, at + .75); if (q <= 0) return; [p.x, p.y, p.z] = arc(k.at("handR"), spot(i), q, 34); p.s = 3.6; p.a = 1 - P(t, 3.4, 4.6); p.c = 0xffc860; });
    const path = (i, t) => {
      const at = 1.85 + hash(i + 9) * 1.3, u = P(t, at, at + 1.1), v = P(t, at + 1.25, at + 2.6);
      if (u <= 0 || v >= 1) return null;
      const to = spot(i), from = [(hash(i + 4) - .7) * 240, 128, to[2] - 20];
      if (v > 0) return bezier(to, [to[0] - 30, 70, to[2]], [to[0] - 80 - hash(i + 5) * 60, 140, to[2]], v);
      const hop = Math.abs(Math.sin(t * 13 + i)) * 4 * P(u, .9, 1);
      const [x, y, z] = bezier(from, [to[0] + 36, 56 + hash(i + 6) * 30, to[2]], to, out(u));
      return [x, y + 6 + hop, z];
    };
    flock(k, "bird", 30, path, [0xd8dce8, 0xa8b0c8, c[1]], 16);
    k.particles("feather", 36, (i, t, p) => { const q = (t * .4 + hash(i)) % 1, to = spot(i % 30); p.x = to[0] + Math.sin(t * 2 + i) * 9; p.y = 60 - q * 40; p.z = to[2] + 3; p.s = 6; p.r = t * 2 + i; p.a = show(t, 2.9, 5.4, .4) * (1 - q); p.c = 0xe8ecf8; }, { add: false, order: 4 });
    for (const [j, x] of [-86, -122, -158].entries()) { k.flash(2.9 + j * .25, [x, 26, 10], c[0], { size: 46, life: .4, lit: j === 0 }); k.puff(2.9 + j * .25, [x, 20, 10], { n: 10, spread: 30, size: 16, color: 0x9a8a70, alpha: .55, flat: .35, seed: j }); k.shake(2.9 + j * .25, .9, .2); }
  },
};

/* ---------- склад: здібність, стихія, кольори [основний, світлий, темний], рух ---------- */

export const CAST = {
  "Infernus": ["Concussive Combustion", "fire", [0xff6a12, 0xffd56a, 0xb81c06], "burst"],
  "Seven": ["Storm Cloud", "storm", [0x3f9bff, 0xc8ecff, 0x1c2a52], "cloud"],
  "Vindicta": ["Assassinate", "feathers", [0x9a4cf0, 0xe0c4ff, 0x1a0a30], "snipe"],
  "Lady Geist": ["Soul Exchange", "spirit", [0x2ee89a, 0xd2ffe8, 0x7a0c28], "exchange"],
  "Abrams": ["Seismic Impact", "dust", [0xff8c30, 0xffd29a, 0x4a2408], "slam"],
  "Wraith": ["Card Trick", "shadow", [0xa648f0, 0xeac8ff, 0x1c0830], "cards"],
  "McGinnis": ["Heavy Barrage", "gunsmoke", [0xff8a24, 0xffe2a0, 0x3a1c08], "rockets"],
  "Paradox": ["Time Wall", "spirit", [0x6a7cff, 0xd4f0ff, 0x1a1450], "wall"],
  "Dynamo": ["Singularity", "spirit", [0x8a54ff, 0x7ce8ff, 0x140830], "singularity"],
  "Kelvin": ["Arctic Beam", "frost", [0x5ab8ff, 0xe4f8ff, 0x10406a], "frostbeam"],
  "Haze": ["Bullet Dance", "shadow", [0x8a46d8, 0xffc48a, 0x150822], "dance"],
  "Holliday": ["Powder Keg", "gunsmoke", [0xff7a18, 0xffd890, 0x401404], "keg"],
  "Bebop": ["Hyper Beam", "storm", [0xff34c4, 0xffd0f4, 0x3a0a3a], "beam"],
  "Calico": ["Leaping Slash", "shadow", [0x9a38ff, 0xe4c8ff, 0x12041f], "whirl"],
  "Grey Talon": ["Charged Shot", "feathers", [0x3ce88a, 0xdcffe8, 0x0c3a28], "snipe"],
  "Mo & Krill": ["Sand Blast", "sand", [0xe0a04c, 0xffe4a8, 0x50341a], "spray"],
  "Shiv": ["Killing Blow", "shadow", [0xe0122e, 0xff9a9a, 0x2a0208], "execute"],
  "Ivy": ["Entangling Thorns", "leaves", [0x58c03a, 0xd2ff9a, 0x1c5020], "thorns"],
  "Warden": ["Last Stand", "spirit", [0x2e86ff, 0xc4e4ff, 0x0c1e50], "pulse"],
  "Yamato": ["Power Slash", "petals", [0xff6e92, 0xffd4de, 0x50101e], "greatslash"],
  "Lash": ["Death Slam", "shadow", [0x8c4cf0, 0xdcc4ff, 0x1a0c30], "whips"],
  "Viscous": ["Splatter", "goo", [0x34e88c, 0xc8ffdc, 0x0a4a30], "splat"],
  "Pocket": ["Enchanter's Satchel", "shadow", [0x34d8b0, 0xd0fff0, 0x0c2a2c], "vanish"],
  "Mirage": ["Dust Devil", "sand", [0xff9a2c, 0xffe4b0, 0x4a2408], "tornado"],
  "Vyper": ["Petrifying Bola", "goo", [0x8cd820, 0xeaffa0, 0x24400a], "bola"],
  "Sinclair": ["Vexing Bolt", "spirit", [0xb45cff, 0xffd878, 0x24083c], "bolt"],
  "Mina": ["Nox Nostra", "shadow", [0xf01e50, 0xffa4b4, 0x24040e], "bats"],
  "Drifter": ["Rend", "shadow", [0xd81418, 0xff7a60, 0x070102], "claws"],
  "Venator": ["Ira Domini", "holy", [0xffb428, 0xfff0b8, 0x4a2c06], "triple"],
  "Victor": ["Shocking Reanimation", "storm", [0x34e86a, 0xd0ffd8, 0x083418], "revive"],
  "Paige": ["Rallying Charge", "holy", [0x46a0ff, 0xffeab0, 0x10305a], "stampede"],
  "The Doorman": ["Doorway", "holy", [0xffa82c, 0xfff0c4, 0x402404], "doors"],
  "Billy": ["Bashdown", "fire", [0xff5a20, 0xffb860, 0x90140a], "slam"],
  "Graves": ["Grasping Hands", "spirit", [0x30e870, 0xc8ffd8, 0x083a1c], "grasp"],
  "Apollo": ["Itani Lo Sahn", "dust", [0xe81c30, 0xffd0a8, 0x3a0408], "longcut"],
  "Deadman Danny": ["Close The Deal", "fire", [0xff8a1c, 0x9affe0, 0xa03008], "grab"],
  "Rem": ["Naptime", "frost", [0x8a84ff, 0xfff0c8, 0x20185a], "gaze"],
  "Silver": ["Lycan Curse", "shadow", [0xd8203c, 0xc8d8ff, 0x141a3a], "transform"],
  "Celeste": ["Radiant Daggers", "holy", [0xff4cb4, 0x8ce8ff, 0x3a1050], "skybeam"],
  "Rat King": ["Scrap Grenade", "gunsmoke", [0xe8a030, 0xffe0a0, 0x1c0828], "scrap"],
  "Solomon": ["Rook Battery", "holy", [0xe8a830, 0xfff4d0, 0x3a2808], "rooks"],
  "Violet": ["Flow State", "ink", [0x8a48f0, 0xffd0f0, 0x1c0c38], "brush"],
  "Nurse Harrow": ["Healing Needles", "spirit", [0x38f098, 0xd8ffec, 0x063a2c], "needles"],
  "Baba": ["Feed The Birds", "feathers", [0xffb060, 0xffe8c8, 0x8a90b0], "birds"],
};

/* пісочний струмінь окремо від смерчу: конус уперед із долоні */
MOVES.spray = (k, c) => {
  const front = () => { const a = k.at("handL"), b = k.at("handR"), h = a[0] < b[0] ? a : b; return [h[0] - 14, Math.max(34, h[1]), h[2] + 22]; };
  charge(k, front, c, { size: 16, to: 1.4, reach: 44 });
  const on = t => show(t, 1.45, 4, .2);
  for (const [tex, n, add] of [["glow", 260, true], ["smoke", 70, false]]) k.particles(tex, n, (i, t, p) => {
    const q = (t * 1.7 + hash(i + n)) % 1, o = front(), a = Math.PI + (hash(i + 1) - .5) * .8, d = out(q) * (110 + hash(i + 2) * 100);
    p.x = o[0] + Math.cos(a) * d; p.y = o[1] + Math.sin(a) * d * .8 - 14 * q * q; p.z = o[2] + 6 + (hash(i + 3) - .5) * 40 * q;
    p.s = add ? 1.2 + hash(i + 4) * 2.6 : 9 + q * 52; p.w = add ? 4 : 1; p.r = add ? a : i + q * 2; p.a = on(t) * (1 - q) * (add ? 1 : .55); p.c = i % 3 ? c[0] : c[1];
  }, { add, order: add ? 4 : 3 });
  k.flash(1.5, front, c[0], { size: 62, power: 1.3 }); k.shake(1.5, 1.6, .4); k.shake(1.9, .7, 2);
  k.onTick(t => { k.state.dx += 6 * on(t); });
};

/* k.time - поточний момент, потрібен стрічкам, що реагують на головний акцент */
export const RECIPES = Object.fromEntries(Object.entries(CAST).map(([name, [ability, element, colors, move]]) => [name, [ability, k => {
  k.onTick(t => { k.time = t; });
  backdrop(k, colors);
  ELEMENTS[element](k, colors);
  MOVES[move](k, colors);
}]]));
