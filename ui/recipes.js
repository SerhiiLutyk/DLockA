/* Постановка афіші. Жодних саморобних предметів: тільки герой і явища довкола нього.
   У кожного героя своя стихія (що живе довкола), свої кольори і свій рух (головний акцент близько 1.7 с).
   Ефекти виходять із тіла, рук і зброї моделі: k.at("handR" | "handL" | "head" | "chest" | "weapon"). */

import { TAU, clamp, lerp, P, out, inn, io, show, hash } from "./vfx.js";

const HIT = 1.7;
const along = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2] || 0, b[2] || 0, k)];
const trail = (path, head, len, n = 24) => Array.from({ length: n }, (_, i) => path(clamp(head - len * (1 - i / (n - 1)))));
const taper = w => u => w * Math.sin(Math.min(1, u) * Math.PI) ** .7;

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
function wisps(k, [main, hot, deep], { n = 4, radius = 24, width = 5.5, speed = 1.5, low = 10, gap = 17, dir = 1, colors, a = .75 } = {}) {
  for (let j = 0; j < n; j++) k.ribbon(t => {
    const head = t * speed * dir + j * TAU / n * 1.3;
    const pts = Array.from({ length: 40 }, (_, i) => {
      const u = i / 39, g = head - (1 - u) * 3 * dir, o = k.at("chest");
      const r = radius * (1 - show(k.time, HIT - .5, HIT + .1, .4) * .45) + Math.sin(g * .9 + j) * 6;
      return [o[0] + Math.cos(g) * r, low + j * gap + Math.sin(g * 1.4 + j * 2) * 7 + u * 9, Math.sin(g) * r * .75];
    });
    return { pts, width: taper(width * 1.5), a: a * .8 * P(t, .2 + j * .12, 1 + j * .12) };
  }, { color: colors ? colors[j % colors.length] : j % 3 === 2 ? deep : main, core: colors ? colors[j % colors.length] : main });
}

/* іскри-розряди між двома точками */
function arcs(k, from, to, color, { n = 3, rough = 5, width = 2.6, rate = 16, start = 0 } = {}) {
  for (let j = 0; j < n; j++) k.ribbon(t => {
    const frame = Math.floor(t * rate) + j * 37;
    return t > start && hash(frame) > .38 ? { pts: k.jag(from(t), to(t), frame * 3.1, rough), width, a: P(t, start, start + .2) } : null;
  }, { color });
}

/* дим довкола нижньої половини: частина позаду, трохи спереду */
function haze(k, color, { n = 36, alpha = .4, size = 30, rise = .11, spread = 34, top = 72, front = 4, add = false } = {}) {
  k.particles("smoke", n, (i, t, p) => {
    const q = (t * rise * (.6 + hash(i)) + hash(i + 2)) % 1, near = i % front === 0;
    p.x = (hash(i + 3) - .5) * 2 * spread + Math.sin(t * .8 + i) * 6 - q * 10; p.y = q * (near ? 30 : top) - 4; p.z = near ? 20 : -22;
    p.s = size * (.6 + q * .9); p.r = i + t * (hash(i + 5) - .5) * .8; p.a = alpha * (near ? .55 : 1) * Math.sin(q * Math.PI) * P(t, 0, 1); p.c = color;
  }, { add, order: add ? 2 : 1 });
}

/* те, що падає чи кружляє: листя, пелюстки, пір'я, сніг */
function fall(k, tex, colors, { n = 46, size = 3.4, speed = .12, rise = -1, spin = 2.2, add = false, spread = 66 } = {}) {
  k.motes({ n, tex, colors, size, speed, rise, spin, add, spread, alpha: .95 });
  k.motes({ n: 7, tex, colors, size: size * 2.6, speed: speed * 1.6, rise, spin: spin * .6, add, spread: spread * .8, alpha: .42, seed: 19 });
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
    [.55, 1.05, 2.5, 3.3, 4.4].forEach((at, j) => {
      const x = [-52, 30, -78, -34, 24][j];
      for (const w of [5.5, 2.2]) k.ribbon(t => { const q = t - at; return q > 0 && q < .3 ? { pts: k.jag([x + 14, 112, -24], [x, 8, -24], Math.floor(t * 22) * 7 + j * 3 + w, 10, 20), width: w, a: 1 - q / .3 } : null; }, { color: c[0] });
      k.flash(at, [x, 52, -24], c[0], { size: 62, life: .35, power: .5 });
    });
    k.particles("glow", 2, (i, t, p) => { const o = k.at(i ? "handR" : "handL"); p.x = o[0]; p.y = o[1]; p.z = o[2] + 4; p.s = 15 * (1 + Math.sin(t * 27 + i) * .14); p.a = .8 * P(t, 0, .7); p.c = c[1]; });
    k.light(t => ({ x: -20, y: 70, z: 25, color: c[0], power: .25 + (hash(Math.floor(t * 14)) > .72 ? .5 : 0) }));
  },
  frost(k, c) {
    fall(k, "flake", [0xffffff, c[1]], { n: 70, size: 2.4, speed: .15, spin: 1.4, add: true, spread: 80 });
    haze(k, c[1], { alpha: .24, top: 40, size: 34 });
    k.particles("star", 16, (i, t, p) => { const q = (t * .7 + hash(i)) % 1, o = k.at("chest"); p.x = o[0] + (hash(i + 1) - .5) * 56; p.y = o[1] + (hash(i + 2) - .5) * 60; p.z = 14; p.s = 8 * Math.sin(q * Math.PI); p.a = .8 * Math.sin(q * Math.PI) * P(t, .4, 1); p.c = c[1]; });
    for (const hand of ["handL", "handR"]) haze2(k, hand, c[1]);
  },
  shadow(k, c) {
    haze(k, c[2], { n: 56, alpha: .7, size: 36, rise: .14, spread: 36, top: 100 });
    haze(k, c[0], { n: 26, alpha: .2, size: 30, rise: .2, add: true });
    wisps(k, c, { n: 3, width: 4.4, speed: 1.1, a: .55 });
    k.motes({ n: 36, colors: [c[0], c[1]], size: 1.4, speed: .16 });
    k.light(t => ({ x: -28, y: 30, z: 24, color: c[0], power: .45 + Math.sin(t * 2.4) * .1 }));
  },
  spirit(k, c) {
    wisps(k, c);
    haze(k, c[2], { alpha: .26 });
    k.motes({ n: 60, colors: [c[0], c[1]], size: 1.7, speed: .15, spread: 46 });
    k.light(t => ({ x: Math.cos(t * 1.5) * 34, y: 50, z: 26, color: c[0], power: .5 }));
  },
  leaves(k, c) {
    wisps(k, c, { n: 3, width: 3.6, a: .5 });
    fall(k, "leaf", [c[0], c[1], c[2]], { n: 50, size: 3.8, speed: .14, spin: 3, rise: 1 });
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
    for (const [layer, n] of [[0, 130], [1, 80]]) k.particles(layer ? "smoke" : "glow", n, (i, t, p) => {
      const q = (hash(i) + t * .2) % 1, a = hash(i + 7) * TAU + t * (2.4 - q), r = (layer ? 26 : 30) + hash(i + 3) * 22;
      p.x = Math.cos(a) * r; p.y = q * 74 + Math.sin(a * 2) * 4; p.z = Math.sin(a) * r * .6;
      p.s = layer ? 14 + q * 18 : .9 + hash(i + 2) * 1.6; p.w = layer ? 1 : 3; p.r = layer ? a : -.2 * Math.sin(a);
      p.a = (layer ? .16 : .9) * Math.sin(q * Math.PI) * P(t, .1, 1.1); p.c = i % 3 ? c[0] : c[1];
    }, { add: !layer });
    k.light(() => ({ x: -26, y: 20, z: 24, color: c[0], power: .45 }));
  },
  goo(k, c) {
    for (const [layer, size] of [[0, 3], [1, 1.4]]) k.particles("drop", 34, (i, t, p) => {
      const q = (t * (.1 + hash(i + layer) * .14) + hash(i + 2)) % 1, a = hash(i + 3 + layer) * TAU + t * .6;
      p.x = Math.cos(a) * (18 + hash(i + 4) * 30); p.y = q * 100 - 4; p.z = Math.sin(a) * 30;
      p.s = size * (.4 + hash(i + 5)) * Math.sin(q * Math.PI); p.h = 1 + Math.sin(t * 6 + i) * .16; p.a = .85 * P(t, .1, .9); p.c = i % 3 ? c[0] : c[1];
    });
    haze(k, c[2], { alpha: .46 });
    wisps(k, c, { n: 2, width: 7, speed: .8, a: .45, low: 16, gap: 28 });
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
    wisps(k, c, { n: 5, width: 7, speed: 1.3, low: 6, gap: 17, colors: [0x8a48f0, 0xf0409a, 0x28b0f0, 0xf0b828, 0x8a48f0], a: .9 });
    k.particles("drop", 60, (i, t, p) => { const q = (t * .25 + hash(i)) % 1; p.x = (hash(i + 1) - .55) * 80; p.y = (hash(i + 2)) * 90 + 6 - q * q * 30; p.z = (hash(i + 3) - .5) * 44; p.s = (1 + hash(i + 4) * 3) * Math.sin(q * Math.PI); p.h = 1 + q; p.a = .95; p.c = [0x8a48f0, 0xf0409a, 0x28b0f0, 0xf0b828][i % 4]; }, { add: false });
  },
};

/* холодна пара з долонь */
function haze2(k, where, color) {
  k.particles("smoke", 18, (i, t, p) => {
    const q = (t * .7 + hash(i)) % 1, o = k.at(where);
    p.x = o[0] - q * 16 + (hash(i + 1) - .5) * 8 * q; p.y = o[1] - q * 14; p.z = o[2] + 3; p.s = 5 + q * 17; p.r = i + q * 2; p.a = .34 * (1 - q) * P(t, .3, 1.1); p.c = color;
  }, { add: false });
}

/* ---------- рухи: головний акцент постановки ---------- */

/* енергія стікається в точку перед ударом */
function charge(k, where, [main, hot], { from = .35, to = HIT, size = 18, reach = 34, n = 46 } = {}) {
  k.particles("glow", n + 2, (i, t, p) => {
    const g = P(t, from, to), o = k.at(where);
    if (g <= 0 || t > to + .1) return;
    p.x = o[0]; p.y = o[1]; p.z = o[2] + 5;
    if (i < 2) { p.s = size * g * (i ? .32 : 1) * (1 + Math.sin(t * 42) * .07); p.a = i ? .5 : .75; p.c = i ? 0xffffff : main; return; }
    const q = (t * 1.9 + hash(i)) % 1, a = hash(i + 3) * TAU, d = (1 - q) * reach;
    p.x += Math.cos(a) * d; p.y += Math.sin(a) * d; p.s = 1.1; p.w = 5 * (1 - q) + 1; p.r = a; p.a = g * q; p.c = i % 2 ? main : hot;
  });
  k.light(t => { const g = P(t, from, to), o = k.at(where); return g > 0 && t < to ? { x: o[0], y: o[1], z: o[2] + 16, color: main, power: g * .8 } : null; });
}

const sparks = (k, at, from, [main, hot, deep], extra) => k.burst(at, from, { n: 90, speed: 52, size: 1.8, colors: [0xffffff, hot, main, main], ...extra });

/* промінь із зброї вбік: три шари, іскри вздовж */
function beam(k, c, { from = HIT, to = 3.1, width = 1, y = 0, where = "weapon" } = {}) {
  const start = () => k.at(where), end = () => { const o = start(); return [o[0] - 190, o[1] + y, 8]; };
  const on = t => show(t, from, to, .16);
  for (const [w, color, alpha] of [[66, c[0], .5], [30, c[0], 1], [4.2, c[1], .75]]) k.ribbon(t => on(t) > 0 ? {
    pts: Array.from({ length: 30 }, (_, i) => { const q = i / 29 * out(P(t, from, from + .14)), [x, yy, z] = along(start(), end(), q); return [x, yy + Math.sin(q * 26 - t * 34) * .9 * q, z]; }),
    width: u => w * width * (.75 + Math.min(1, u * 6) * .25) * (1 - u * .35), a: on(t) * alpha,
  } : null, { color, core: color === c[1] ? null : color });
  /* сяйво біля дула, поки триває промінь */
  k.particles("soft", 2, (i, t, p) => { if (on(t) <= 0) return; const o = start(); p.x = o[0]; p.y = o[1]; p.z = o[2] + 6; p.s = (i ? 12 : 42) * width * (1 + Math.sin(t * 46 + i) * .09); p.a = on(t) * (i ? .65 : .55); p.c = i ? c[1] : c[0]; });
  k.particles("star", 1, (i, t, p) => { if (on(t) <= 0) return; const o = start(); p.x = o[0]; p.y = o[1]; p.z = o[2] + 8; p.s = 44 * width; p.r = t * 3; p.a = on(t) * .55; p.c = c[1]; });
  k.particles("spark", 56, (i, t, p) => { const q = (t * 2.3 + hash(i)) % 1, [x, yy, z] = along(start(), end(), q * .7); p.x = x; p.y = yy + (hash(i + 1) - .5) * 17 * width; p.z = z; p.s = 2.4; p.w = 5; p.a = on(t) * (1 - q); p.c = c[1]; });
}

const MOVES = {
  burst(k, c) {
    charge(k, "chest", c, { size: 26, reach: 46, n: 60 });
    k.flash(HIT, () => k.at("chest"), c[0], { size: 74, life: .8, power: 1.1 }); k.shake(HIT, 1.6, .5);
    sparks(k, HIT, () => k.at("chest"), c, { n: 130, speed: 70 });
    k.puff(HIT, () => k.at("chest"), { n: 30, spread: 44, size: 28, color: c[0], alpha: .5, add: true, life: 1.5 });
    k.puff(HIT + .15, () => k.at("chest"), { n: 20, spread: 40, size: 30, color: 0x140c0a, alpha: .5, life: 2.2 });
  },
  beam(k, c) {
    charge(k, "weapon", c);
    beam(k, c);
    k.flash(HIT, () => k.at("weapon"), c[0], { size: 72, power: 1.6 }); k.shake(HIT, 1.5, .35); k.shake(HIT + .3, .5, 1.1);
    sparks(k, HIT, () => k.at("weapon"), c, { n: 60 });
  },
  volley(k, c) {
    charge(k, "weapon", c, { from: .7, size: 13 });
    for (let j = 0; j < 11; j++) {
      const at = HIT + j * .13, y = (hash(j) - .5) * 30, hand = j % 2 ? "weapon" : "handL";
      const end = () => { const o = k.at(hand); return [o[0] - 180, o[1] + y, 6]; };
      for (const [w, color] of [[17, c[0]], [3, c[1]]]) k.ribbon(t => { const q = P(t, at, at + .34); return q > 0 && q < 1 ? { pts: trail(u => along(k.at(hand), end(), u), q * 1.25, .44, 14), width: taper(w), a: 1 - q * .4 } : null; }, { color, core: color === c[0] ? color : null });
      k.particles("star", 1, (i, t, p) => { const q = t - at; if (q < 0 || q > .11) return; const o = k.at(hand); p.x = o[0]; p.y = o[1]; p.z = o[2] + 7; p.s = 24; p.r = hash(j + 3) * TAU; p.a = 1 - q / .11; p.c = c[1]; });
      k.flash(at, () => k.at(hand), c[0], { size: 26, life: .16, power: .6 });
      k.shake(at, .55, .12);
    }
  },
  slash(k, c) {
    charge(k, "weapon", c, { size: 14 });
    [[HIT, 2.3, -3.6, .25, 50, 1], [HIT + .34, .5, 3.3, -.4, 42, .75], [HIT + .7, 2.7, -3.9, -.1, 58, .9]].forEach(([at, a0, sweep, tilt, r, size], j) => {
      for (const [w, color, back] of [[22, c[0], 0], [6, c[1], .02]]) k.ribbon(t => {
        const q = t - at - back;
        if (q < 0 || q > .7) return null;
        const head = out(P(q, 0, .16)), tail = out(P(q, .07, .7)), o = k.at("chest");
        const pts = Array.from({ length: 34 }, (_, i) => {
          const a = a0 + sweep * lerp(tail, head, i / 33), x = Math.cos(a) * r, y = Math.sin(a) * r * .55;
          return [o[0] - 6 + x * Math.cos(tilt) - y * Math.sin(tilt), o[1] - 4 + x * Math.sin(tilt) + y * Math.cos(tilt), 18 + Math.sin(a) * 5];
        });
        return { pts, width: u => w * size * u ** 1.6 * (1 - P(q, .25, .7) * .5), a: 1 - P(q, .28, .7) };
      }, { color });
      k.flash(at + .08, () => { const o = k.at("chest"); return [o[0] - 28, o[1], 14]; }, c[0], { size: 58, power: 1.1 });
      sparks(k, at + .08, () => { const o = k.at("chest"); return [o[0] - 30, o[1] - 4, 16]; }, c, { n: 36, seed: j * 9 });
      k.shake(at + .04, 1.1 + j * .3, .28);
    });
  },
  surge(k, c) {
    charge(k, "chest", c, { size: 16, reach: 52 });
    for (let j = 0; j < 11; j++) {
      const x = (j - 5) * 7.4 + (hash(j) - .5) * 5, z = j % 3 === 0 ? 16 : -16, at = HIT + Math.abs(j - 5) * .05;
      k.ribbon(t => {
        const q = P(t, at, at + .9);
        return q > 0 && q < 1 ? { pts: trail(u => [x + Math.sin(u * 7 + j) * 3 - u * 8 * (j < 5 ? 1 : -.6), -8 + u * (70 + hash(j + 2) * 55), z], out(q), .7, 20), width: taper(13 + hash(j + 4) * 10), a: (1 - q) * .6 } : null;
      }, { color: j % 3 ? c[0] : c[1], core: j % 3 ? c[0] : c[1] });
    }
    k.flash(HIT, [0, 8, 14], c[0], { size: 100, life: .8, power: 1.1 }); k.shake(HIT, 2.2, .55);
    k.puff(HIT, [0, 4, 10], { n: 34, spread: 62, size: 30, color: c[2], alpha: .7, flat: .35, rise: 30, life: 2.4 });
    sparks(k, HIT, [0, 6, 14], c, { n: 100, speed: 66, up: 30, gravity: 40 });
  },
  vortex(k, c) {
    for (let j = 0; j < 6; j++) k.ribbon(t => {
      const gather = io(P(t, .5, HIT)), away = P(t, HIT - .05, HIT + .2), o = k.at("chest");
      if (t < .5 || away >= 1) return null;
      const pts = Array.from({ length: 34 }, (_, i) => {
        const u = i / 33, a = j * TAU / 6 + t * (2 + gather * 5) - u * 1.5;
        const r = lerp(58, 14, gather) + (1 - u) * 26;
        return [o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * .62, Math.sin(a + j) * 18];
      });
      return { pts, width: taper(9), a: gather * (1 - away) * .8 };
    }, { color: c[0], core: c[0] });
    charge(k, "chest", c, { size: 24, reach: 60, n: 60 });
    k.flash(HIT, () => k.at("chest"), c[0], { size: 92, life: .9, power: 1.1 }); k.shake(HIT, 1.8, .55);
    sparks(k, HIT, () => k.at("chest"), c, { n: 120, speed: 85, gravity: 6 });
  },
  orbit(k, c) {
    for (let j = 0; j < 5; j++) {
      const at = HIT + .1 + j * .14;
      const place = t => {
        const a = t * 2.6 + j * TAU / 5, o = k.at("chest"), home = [o[0] + Math.cos(a) * 31, o[1] + 6 + Math.sin(a * 2) * 6, Math.sin(a) * 27];
        return along(home, [o[0] - 185, o[1] - 24 + j * 12, 8], inn(P(t, at, at + .5)));
      };
      for (const [w, color] of [[7.5, c[0]], [2.6, c[1]]]) k.ribbon(t => t > .4 && t < at + .5 ? { pts: Array.from({ length: 22 }, (_, i) => place(Math.min(t, at + .5) - (21 - i) * .016)), width: u => w * u, a: P(t, .4 + j * .1, .9 + j * .1) } : null, { color });
      k.particles("glow", 2, (i, t, p) => { if (t < .4 || t > at + .5) return; const [x, y, z] = place(t); p.x = x; p.y = y; p.z = z; p.s = (i ? 5 : 15) * P(t, .4 + j * .1, .9 + j * .1); p.a = i ? 1 : .7; p.c = i ? 0xffffff : c[0]; });
      k.flash(at, () => k.at("chest"), c[0], { size: 44, life: .3, power: .7 });
    }
    k.shake(HIT + .1, .7, .7);
  },
  pulse(k, c) {
    charge(k, "chest", c, { size: 20 });
    for (const [j, at] of [HIT, HIT + .7, HIT + 1.4].entries()) {
      k.flash(at, () => k.at("chest"), c[0], { size: 82, life: 1, power: .9 });
      sparks(k, at, () => k.at("chest"), c, { n: 46, speed: 60, gravity: -10, stretch: 1.6, life: 1.4, seed: j * 7 });
      k.puff(at, () => k.at("chest"), { n: 18, spread: 52, size: 24, color: c[0], alpha: .34, add: true, life: 1.4, seed: j });
    }
  },
};

/* ---------- склад: здібність, стихія, кольори [основний, світлий, темний], рух ---------- */

export const CAST = {
  "Infernus": ["Concussive Combustion", "fire", [0xff6a12, 0xffd56a, 0xb81c06], "burst"],
  "Seven": ["Storm Cloud", "storm", [0x3f9bff, 0xc8ecff, 0x1c2a52], "pulse"],
  "Vindicta": ["Assassinate", "feathers", [0x9a4cf0, 0xe0c4ff, 0x1a0a30], "beam"],
  "Lady Geist": ["Soul Exchange", "spirit", [0x2ee89a, 0xd2ffe8, 0x7a0c28], "vortex"],
  "Abrams": ["Seismic Impact", "sand", [0x46c8ff, 0xd0f2ff, 0x123248], "surge"],
  "Wraith": ["Card Trick", "shadow", [0xa648f0, 0xeac8ff, 0x1c0830], "volley"],
  "McGinnis": ["Heavy Barrage", "gunsmoke", [0xff8a24, 0xffe2a0, 0x3a1c08], "volley"],
  "Paradox": ["Time Wall", "spirit", [0x6a7cff, 0xd4f0ff, 0x1a1450], "beam"],
  "Dynamo": ["Singularity", "spirit", [0x8a54ff, 0x7ce8ff, 0x140830], "vortex"],
  "Kelvin": ["Arctic Beam", "frost", [0x5ab8ff, 0xe4f8ff, 0x10406a], "beam"],
  "Haze": ["Bullet Dance", "shadow", [0x8a46d8, 0xffc48a, 0x150822], "volley"],
  "Holliday": ["Powder Keg", "gunsmoke", [0xff7a18, 0xffd890, 0x401404], "burst"],
  "Bebop": ["Hyper Beam", "storm", [0xff34c4, 0xffd0f4, 0x3a0a3a], "beam"],
  "Calico": ["Leaping Slash", "shadow", [0x9a38ff, 0xe4c8ff, 0x12041f], "slash"],
  "Grey Talon": ["Charged Shot", "feathers", [0x3ce88a, 0xdcffe8, 0x0c3a28], "beam"],
  "Mo & Krill": ["Sand Blast", "sand", [0xe0a04c, 0xffe4a8, 0x50341a], "surge"],
  "Shiv": ["Killing Blow", "shadow", [0xe0122e, 0xff9a9a, 0x2a0208], "slash"],
  "Ivy": ["Kudzu Bomb", "leaves", [0x58c03a, 0xd2ff9a, 0x1c5020], "surge"],
  "Warden": ["Binding Word", "spirit", [0x2e86ff, 0xc4e4ff, 0x0c1e50], "surge"],
  "Yamato": ["Power Slash", "petals", [0xff6e92, 0xffd4de, 0x50101e], "slash"],
  "Lash": ["Death Slam", "shadow", [0x8c4cf0, 0xdcc4ff, 0x1a0c30], "orbit"],
  "Viscous": ["The Cube", "goo", [0x34e88c, 0xc8ffdc, 0x0a4a30], "burst"],
  "Pocket": ["Enchanter's Satchel", "shadow", [0x34d8b0, 0xd0fff0, 0x0c2a2c], "burst"],
  "Mirage": ["Dust Devil", "sand", [0xff9a2c, 0xffe4b0, 0x4a2408], "vortex"],
  "Vyper": ["Petrifying Bola", "goo", [0x8cd820, 0xeaffa0, 0x24400a], "orbit"],
  "Sinclair": ["Rabbit Hex", "spirit", [0xb45cff, 0xffd878, 0x24083c], "orbit"],
  "Mina": ["Nox Nostra", "shadow", [0xd81440, 0xffa4b4, 0x24040e], "vortex"],
  "Drifter": ["Eternal Night", "shadow", [0xc80c10, 0xff7a60, 0x070102], "slash"],
  "Venator": ["Ira Domini", "holy", [0xffb428, 0xfff0b8, 0x4a2c06], "beam"],
  "Victor": ["Shocking Reanimation", "storm", [0x34e86a, 0xd0ffd8, 0x083418], "burst"],
  "Paige": ["Rallying Charge", "holy", [0x46a0ff, 0xffeab0, 0x10305a], "pulse"],
  "The Doorman": ["Doorway", "holy", [0xffa82c, 0xfff0c4, 0x402404], "orbit"],
  "Billy": ["Bashdown", "fire", [0xff5a20, 0xffb860, 0x90140a], "surge"],
  "Graves": ["Grasping Hands", "spirit", [0x30e870, 0xc8ffd8, 0x083a1c], "surge"],
  "Apollo": ["Itani Lo Sahn", "petals", [0xe81c30, 0xffd0a8, 0x3a0408], "slash"],
  "Deadman Danny": ["Close The Deal", "fire", [0xff8a1c, 0x9affe0, 0xa03008], "volley"],
  "Rem": ["Naptime", "frost", [0x8a84ff, 0xfff0c8, 0x20185a], "pulse"],
  "Silver": ["Lycan Curse", "shadow", [0xd8203c, 0xc8d8ff, 0x141a3a], "slash"],
  "Celeste": ["Radiant Daggers", "holy", [0xff4cb4, 0x8ce8ff, 0x3a1050], "orbit"],
  "Rat King": ["Rule, Ratannia!", "shadow", [0xb048d8, 0xffc858, 0x1c0828], "surge"],
  "Solomon": ["Rook Battery", "holy", [0xe8a830, 0xfff4d0, 0x3a2808], "volley"],
  "Violet": ["Living Ink", "ink", [0x8a48f0, 0xffd0f0, 0x1c0c38], "vortex"],
  "Nurse Harrow": ["Healing Needles", "spirit", [0x38f098, 0xd8ffec, 0x063a2c], "volley"],
  "Baba": ["Feed The Birds", "feathers", [0xffb060, 0xffe8c8, 0x8a90b0], "pulse"],
};

/* k.time - поточний момент, потрібен стрічкам, що реагують на головний акцент */
export const RECIPES = Object.fromEntries(Object.entries(CAST).map(([name, [ability, element, colors, move]]) => [name, [ability, k => {
  k.onTick(t => { k.time = t; });
  backdrop(k, colors);
  ELEMENTS[element](k, colors);
  MOVES[move](k, colors);
}]]));
