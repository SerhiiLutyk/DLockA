/* Постановка для кожного героя: "Ім'я": [здібність, k => {...}].
   Усюди один ритм: дух героя довкола -> замах (0-1.4 с) -> удар (близько 1.7 с) -> слід.
   Ефекти виходять із рук, голови та зброї самої моделі: k.at("handR" | "handL" | "head" | "chest" | "weapon"). */

import { THREE, TAU, clamp, lerp, P, out, inn, io, back, show, hash, sprite } from "./vfx.js";

const V = (x, y) => new THREE.Vector2(x, y);
const lathe = profile => new THREE.LatheGeometry(profile.map(([x, y]) => V(x, y)), 18);
const along = (a, b, k, lift = 0) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * Math.PI) * lift, lerp(a[2] || 0, b[2] || 0, k)];
/* рухома точка з хвостом: path(k) -> [x, y, z] */
const trail = (k, path, head, len, n = 20) => Array.from({ length: n }, (_, i) => path(clamp(head - len * (1 - i / (n - 1)))));

/* язики полум'я над кісткою */
function fire(k, where, { colors = [0xfff0b0, 0xffa020, 0xff3a10], size = 13, n = 26, height = 20, from = 0, to = 99 } = {}) {
  k.particles("flame", n, (i, t, p) => {
    const q = (t * (1.1 + hash(i) * .7) + hash(i + 4)) % 1, o = k.at(where);
    p.x = o[0] + (hash(i + 1) - .5) * size * .7 * (1 - q) + Math.sin(t * 6 + i) * 1.2 * q; p.y = o[1] + q * height - 1; p.z = o[2] + (hash(i + 2) - .5) * 6 + 2;
    p.s = size * (1 - q * .65); p.r = Math.sin(t * 5 + i * 2) * .25;
    p.a = .75 * (1 - q) * show(t, from, to, .4); p.c = colors[Math.min(colors.length - 1, Math.floor(q * colors.length * 1.2))];
  });
}
/* сяйво в долоні, що набирає силу */
function charge(k, where, color, from, to, { size = 26, n = 36, reach = 30 } = {}) {
  k.particles("glow", n + 2, (i, t, p) => {
    const g = P(t, from, to), o = k.at(where);
    if (g <= 0 || t > to + .05) return;
    p.x = o[0]; p.y = o[1]; p.z = o[2] + 4;
    if (i < 2) { p.s = size * g * (i ? .4 : 1) * (1 + Math.sin(t * 40) * .06); p.a = .9; p.c = i ? 0xffffff : color; return; }
    const q = (t * 1.9 + hash(i)) % 1, a = hash(i + 3) * TAU, d = (1 - q) * reach;
    p.x += Math.cos(a) * d; p.y += Math.sin(a) * d; p.s = 1.6; p.w = 5 * (1 - q) + 1; p.r = a; p.a = g * q; p.c = color;
  });
  k.light(t => { const g = P(t, from, to); return g > 0 && t < to ? { x: k.at(where)[0], y: k.at(where)[1], z: 20, color, power: g * .7 } : null; });
}
/* енергетичні дуги між двома точками */
function arcs(k, a, b, color, { from = 0, to = 99, n = 3, rough = 5, width = 1.6, rate = 18 } = {}) {
  for (let j = 0; j < n; j++) k.ribbon(t => {
    const frame = Math.floor(t * rate) + j * 37;
    return t > from && t < to && hash(frame) > .25 ? { pts: k.jag(a(t), b(t), frame * 3.1, rough), width, a: show(t, from, to, .15) } : null;
  }, { color });
}
/* дуга удару клинком чи пазурами */
function slash(k, at, centre, { r = 40, from = 2.4, sweep = -2.8, color = 0xffffff, width = 9, squash = .8, tilt = 0, life = .5 } = {}) {
  k.ribbon(t => {
    const q = t - at;
    if (q < 0 || q > life) return null;
    const head = out(P(q, 0, .14)), tail = out(P(q, .08, life)), pts = [];
    for (let i = 0; i <= 28; i++) {
      const a = from + sweep * lerp(tail, head, i / 28), x = Math.cos(a) * r, y = Math.sin(a) * r * squash;
      pts.push([centre[0] + x * Math.cos(tilt) - y * Math.sin(tilt), centre[1] + x * Math.sin(tilt) + y * Math.cos(tilt), 14]);
    }
    return { pts, width: u => width * Math.sin(u * Math.PI * .85 + .1) * (1 - P(q, .25, life) * .6), a: 1 - P(q, .2, life) };
  }, { color, max: 30 });
}
/* уламки породи з тінями */
function rubble(k, at, centre, { n = 22, color = 0x6a5a4c, spread = 60, up = 55, size = 4 } = {}) {
  k.many(new THREE.DodecahedronGeometry(1), k.mat(color, { rough: .9 }), n, (i, t, o) => {
    const q = t - at;
    if (q < 0 || q > 1.6) return;
    o.x = centre[0] + (hash(i + 2) - .5) * 2 * spread * out(P(q, 0, 1.1)); o.y = centre[1] + up * (.3 + hash(i + 5)) * q - 70 * q * q; o.z = centre[2] + (hash(i + 8) - .4) * 34;
    o.rx = q * 7 * hash(i); o.ry = q * 5 * hash(i + 1); o.s = size * (.3 + hash(i + 3) * .9); o.a = 1 - P(q, 1.2, 1.6);
  });
}
/* ланцюг із кілець уздовж ламаної path(t) -> [a, b] */
function chain(k, path, { n = 22, color = 0xb8b4ae, sag = 6, glow = 0 } = {}) {
  k.many(new THREE.TorusGeometry(2.1, .55, 6, 12), k.mat(color, { metal: .85, rough: .35, glow }), n, (i, t, o) => {
    const s = path(t);
    if (!s) return;
    const q = i / (n - 1), [x, y, z] = along(s.a, s.b, q, -sag * (s.slack ?? 1));
    const [x2, y2] = along(s.a, s.b, clamp(q + .04), -sag * (s.slack ?? 1));
    o.x = x; o.y = y; o.z = z; o.rz = Math.atan2(y2 - y, x2 - x) || Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]); o.rx = i % 2 ? 1.35 : .1; o.sx = 1.35; o.a = s.alpha ?? 1;
  });
}
/* клинок: лезо, гарда, руків'я; вістря вздовж +x */
function blade(add, steel, grip, { len = 18, width = 2.2 } = {}) {
  add(new THREE.ConeGeometry(width, len, 4), steel, len / 2, 0, 0, 0, 0, -Math.PI / 2).scale.z = .35;
  add(new THREE.BoxGeometry(1.2, width * 3, 1.6), grip, -.4);
  add(new THREE.CylinderGeometry(.8, .8, 6, 8), grip, -3.8, 0, 0, 0, 0, Math.PI / 2);
}
/* предмет летить з a в b і обертається */
function throwProp(k, build, { at, dur, from, to, lift = 0, spin = 0, size = 1, point = true }) {
  k.prop(build, t => {
    const q = P(t, at, at + dur);
    if (q <= 0 || q >= 1) return null;
    const a = typeof from === "function" ? from() : from, b = typeof to === "function" ? to() : to;
    const [x, y, z] = along(a, b, q, lift), [x2, y2] = along(a, b, q + .01, lift);
    return { x, y, z, rz: (point ? Math.atan2(y2 - y, x2 - x) : 0) + spin * q, ry: spin ? 0 : q * 2, s: size };
  });
}

export const RECIPES = {
  "Infernus": ["Concussive Combustion", k => {
    fire(k, "handR"); fire(k, "handL");
    k.motes({ n: 60, colors: [0xffb030, 0xff5a10], size: 1.6, speed: .3 });
    charge(k, "chest", 0xff7a18, .25, 1.7, { size: 44, n: 60, reach: 55 });
    k.flash(1.75, () => k.at("chest"), 0xff6a14, { size: 150, life: .8, power: 2 }); k.shake(1.75, 2.2, .6);
    k.wave(1.75, () => k.at("chest"), 0xff8a2a, { size: 230, life: .9 });
    k.burst(1.75, () => k.at("chest"), { n: 150, speed: 100, size: 2.6, colors: [0xfff0b0, 0xff9020, 0xff4010] });
    k.puff(1.8, () => k.at("chest"), { color: 0x3a241c, n: 34, spread: 55, size: 30, alpha: .5 });
    k.particles("flame", 90, (i, t, p) => {
      const q = P(t, 1.75, 2.5 + hash(i) * .4);
      if (q <= 0 || q >= 1) return;
      const o = k.at("chest"), a = hash(i + 2) * TAU, d = out(q) * (20 + hash(i + 3) * 60);
      p.x = o[0] + Math.cos(a) * d; p.y = o[1] + Math.sin(a) * d * .75; p.z = (hash(i) - .5) * 30; p.s = 26 * (1 - q) + 6; p.r = a - Math.PI / 2; p.a = 1 - q; p.c = i % 3 ? 0xff7a14 : 0xffd060;
    });
    k.light(t => ({ x: -10, y: 8, z: 25, color: 0xff5a10, power: .35 + Math.sin(t * 9) * .06 }));
  }],

  "Seven": ["Storm Cloud", k => {
    k.particles("smoke", 60, (i, t, p) => {
      p.x = -150 * hash(i) + 40 + Math.sin(t * .4 + i) * 6; p.y = 96 + (hash(i + 1) - .5) * 20 + Math.sin(t * .7 + i * 2) * 2; p.z = -30 + hash(i + 2) * 30;
      p.s = 34 + hash(i + 3) * 30; p.r = t * .12 * (hash(i + 4) - .5) * 3 + i; p.a = .6 * out(P(t, 0, 1.1)); p.c = i % 3 ? 0x34405c : 0x5a6e92;
    }, { add: false, order: 1 });
    const strikes = [[1.1, -100], [1.75, -55], [2.4, -125], [3.1, -40], [3.9, -90], [5, -60]];
    strikes.forEach(([at, x], j) => {
      for (const w of [5, 2]) k.ribbon(t => {
        const q = t - at;
        return q > 0 && q < .28 ? { pts: k.jag([x + 14, 92, -10], [x, 6, 0], Math.floor(t * 24) * 7 + j + w, 9, 18), width: w, a: 1 - q / .28 } : null;
      }, { color: 0x4aa8ff });
      k.flash(at, [x, 10, 0], 0x6ac0ff, { size: 70, life: .4, power: 1.1 });
      k.burst(at, [x, 7, 0], { n: 26, speed: 36, size: 2, colors: [0xbfe8ff, 0x4aa8ff], up: 14, life: .6, seed: j * 9 });
      k.shake(at, .7, .25);
    });
    arcs(k, () => k.at("handL"), () => k.at("handR"), 0x5ab8ff, { rough: 7, width: 1.8 });
    arcs(k, () => k.at("head"), t => { const h = k.at("head"), a = Math.floor(t * 9) * 2.3; return [h[0] + Math.cos(a) * 22, h[1] + Math.sin(a) * 16, h[2]]; }, 0x8ad0ff, { n: 2, rough: 4, width: 1.2, rate: 14 });
    k.particles("glow", 3, (i, t, p) => { const o = k.at("handL"); p.x = o[0]; p.y = o[1]; p.z = o[2] + 3; p.s = [20, 10, 5][i] * (1 + Math.sin(t * 27 + i) * .12); p.a = .9 * P(t, 0, .7); p.c = [0x3a8aff, 0x8ad8ff, 0xffffff][i]; });
    k.light(t => ({ x: -30, y: 80, z: 20, color: 0x6ab8ff, power: .25 + (hash(Math.floor(t * 14)) > .7 ? .3 : 0) }));
  }],

  "Vindicta": ["Assassinate", k => {
    k.particles("bird", 11, (i, t, p) => {
      const a = t * (.7 + hash(i) * .4) + hash(i + 3) * TAU, burst = out(P(t, 1.85, 2.6));
      p.x = Math.cos(a) * (32 + hash(i) * 30 + burst * 40) - 14 * burst; p.y = 58 + Math.sin(a * 1.4) * 14 + (hash(i + 5) - .4) * 46 + burst * 8; p.z = Math.sin(a) * 36;
      p.s = 9 + hash(i + 7) * 7; p.w = Math.sin(a) > 0 ? 1 : -1; p.h = .55 + .45 * Math.sin(t * 14 + i * 2); p.a = .9 * P(t, 0, .9); p.c = 0x1c0f2c;
    }, { add: false, order: 2 });
    k.motes({ n: 40, colors: [0xb070ff, 0x6a3ab0], size: 2, speed: .09 });
    charge(k, "weapon", 0xa858ff, .5, 1.75, { size: 24, reach: 26 });
    const muzzle = () => k.at("weapon");
    for (const [w, c] of [[11, 0x8a40e0], [2.6, 0xd8b0ff]]) k.ribbon(t => {
      const q = t - 1.78;
      return q > 0 && q < .75 ? { pts: [muzzle(), along(muzzle(), [-240, 72, 10], out(P(q, 0, .1)))], width: w * (1 - P(q, .1, .75) * .8), a: 1 - P(q, .15, .75) } : null;
    }, { color: c, max: 2 });
    k.flash(1.78, muzzle, 0xb070ff, { size: 80, life: .45, power: 1.8 }); k.shake(1.78, 1.6, .35);
    k.wave(1.78, muzzle, 0xc8a0ff, { size: 60, life: .5, squash: 1.6 });
    k.burst(1.78, muzzle, { n: 50, speed: 60, size: 2, colors: [0xffffff, 0xb070ff] });
    k.particles("feather", 22, (i, t, p) => {
      const q = P(t, 1.9 + hash(i) * .5, 4.6 + hash(i + 2));
      if (q <= 0 || q >= 1) return;
      p.x = (hash(i + 1) - .6) * 130 + Math.sin(q * 8 + i) * 6; p.y = 100 - q * 110; p.z = (hash(i + 4) - .5) * 40; p.s = 7; p.r = Math.sin(q * 9 + i) * .9; p.a = .8 * (1 - q); p.c = 0x3a2058;
    }, { add: false });
  }],

  "Lady Geist": ["Soul Exchange", k => {
    [[0x30ffa0, 1, 0], [0xff2048, -1, Math.PI]].forEach(([color, dir, phase]) => {
      const path = (t, q) => {
        const a = q * 7 * dir + phase + t * 2.2 * dir, r = 24 + Math.sin(q * Math.PI) * 16 * (1 - P(t, 1.8, 2.2) * .5);
        return [Math.cos(a) * r, q * 104 - 2, Math.sin(a) * r * .8];
      };
      k.ribbon(t => ({ pts: Array.from({ length: 40 }, (_, i) => path(t, i / 39 * out(P(t, .2, 1.3)))), width: u => 5.5 * Math.sin(u * Math.PI), a: show(t, .2, 4.2, .6) * .85 }), { color });
      k.particles("glow", 34, (i, t, p) => {
        const q = (t * .35 + hash(i)) % 1, [x, y, z] = path(t, q);
        p.x = x + (hash(i + 1) - .5) * 5; p.y = y; p.z = z; p.s = 2 + hash(i + 2) * 3; p.a = show(t, .4, 4.6, .6) * .8; p.c = color;
      });
    });
    k.many(new THREE.OctahedronGeometry(1), k.mat(0xc0142c, { glow: .5, rough: .2, metal: .3 }), 9, (i, t, o) => {
      const a = t * 1.3 + i / 9 * TAU, shoot = inn(P(t, 2.1 + i * .04, 2.5 + i * .04));
      o.x = lerp(Math.cos(a) * 36, -220, shoot); o.y = lerp(64 + Math.sin(a * 2) * 6, 40 + i * 5, shoot); o.z = Math.sin(a) * 30 * (1 - shoot);
      o.sx = 1.5; o.sy = 5 + shoot * 4; o.sz = 1.5; o.rz = lerp(a, Math.PI / 2, shoot); o.a = P(t, .5, 1.1) * (1 - P(t, 2.45, 2.55)) + P(t, 3.3, 4);
    });
    k.flash(1.9, () => k.at("chest"), 0xff2a50, { size: 120, life: .7 }); k.wave(1.9, () => k.at("chest"), 0x40ffb0, { size: 170 }); k.wave(2.05, () => k.at("chest"), 0xff2a50, { size: 140 });
    k.light(t => ({ x: -30, y: 40, z: 25, color: t < 1.9 ? 0x30ffa0 : 0xff2048, power: .45 }));
  }],

  "Abrams": ["Seismic Impact", k => {
    k.onTick(t => { k.state.dy = Math.sin(P(t, .9, 1.7) * Math.PI) ** .7 * 22 * (t < 1.7 ? 1 : 0); });
    k.motes({ n: 24, colors: [0x6ad8ff, 0x2a70a0], size: 2, speed: .1 });
    k.flash(1.7, [0, 4, 6], 0xffc890, { size: 120, life: .55, power: 1.6 }); k.shake(1.7, 3.2, .7);
    k.wave(1.7, [0, 7, 10], 0xffd8a8, { size: 250, life: .9, squash: .2 }); k.wave(1.82, [0, 7, 10], 0x7ad8ff, { size: 190, life: .9, squash: .2 });
    k.puff(1.7, [0, 6, 8], { n: 55, spread: 80, size: 32, color: 0x9a8268, alpha: .65, squash: .25, rise: 26, life: 2.4 });
    rubble(k, 1.7, [0, 3, 0], { n: 38, spread: 90, up: 80, size: 4.6 });
    k.burst(1.7, [0, 5, 10], { n: 60, speed: 70, gravity: 10, size: 2.2, colors: [0xffe0b0, 0xffa040], up: 25 });
    /* викрадене життя тече назад у груди */
    k.particles("glow", 70, (i, t, p) => {
      const q = (t * .65 + hash(i)) % 1, o = k.at("chest"), from = [-140 + hash(i + 2) * 60, 10 + hash(i + 3) * 70, (hash(i + 4) - .5) * 30];
      const [x, y, z] = along(from, o, io(q), (hash(i + 5) - .5) * 30);
      p.x = x; p.y = y; p.z = z; p.s = 3.2 * Math.sin(q * Math.PI) + .6; p.w = 2.6; p.r = Math.atan2(o[1] - from[1], o[0] - from[0]); p.a = show(t, 2.2, 5.6, .5); p.c = i % 2 ? 0x50ff90 : 0xc0ffd8;
    });
  }],

  "Wraith": ["Card Trick", k => {
    const suits = ["♠", "♥", "♣", "♦"];
    for (let i = 0; i < 16; i++) {
      const face = sprite("card", suits[i % 4]);
      k.prop(add => { add(new THREE.PlaneGeometry(9, 12.6), k.mat(0xffffff, { map: face, side: THREE.DoubleSide, glow: .75 })); }, t => {
        const a = t * 1.5 + i / 16 * TAU, gather = out(P(t, .1 + i * .03, .9 + i * .03)), shot = inn(P(t, 1.9 + i * .07, 2.45 + i * .07));
        const x = lerp(Math.cos(a) * 46 * gather, -250, shot), y = lerp(52 + Math.sin(a) * 9 + Math.sin(t * 2 + i) * 3, 30 + (i % 7) * 9, shot), z = Math.sin(a) * 34 * (1 - shot);
        return shot >= 1 && t < 3.4 ? null : { x, y, z, ry: a + Math.PI / 2 + shot * 12, rz: shot * 8 + Math.sin(t + i) * .2, s: gather };
      });
      if (i % 2 === 0) k.ribbon(t => {
        const head = P(t, 1.9 + i * .07, 2.45 + i * .07), a = (1.9 + i * .07) * 1.5 + i / 16 * TAU;
        const path = q => [lerp(Math.cos(a) * 46, -250, inn(q)), lerp(52 + Math.sin(a) * 9, 30 + (i % 7) * 9, inn(q)), Math.sin(a) * 34 * (1 - q)];
        return head > 0 && head < 1 ? { pts: trail(t, path, head, .35), width: u => 4 * u, a: .85 } : null;
      }, { color: 0xa840ff });
    }
    fire(k, "handR", { colors: [0xe8c0ff, 0xa040ff, 0x5a20a0], size: 10, height: 14 }); fire(k, "handL", { colors: [0xe8c0ff, 0xa040ff, 0x5a20a0], size: 10, height: 14 });
    k.decal("runes", t => ({ x: 0, y: 55, z: -40, s: 110 * out(P(t, 1.2, 2)), rz: t * .25, a: .4 * show(t, 1.2, 4.6, .8) }), { color: 0x9a4ae0 });
    k.flash(1.9, () => k.at("handR"), 0xb050ff, { size: 70 }); k.shake(1.95, .8);
  }],

  "McGinnis": ["Heavy Barrage", k => {
    const body = k.mat(0xc8442c, { metal: .5, rough: .4 }), nose = k.mat(0xf0d8a0, { metal: .6, rough: .3 });
    for (let i = 0; i < 9; i++) {
      const at = .9 + i * .22, end = [-70 - hash(i) * 130, 6 + hash(i + 1) * 26, (hash(i + 2) - .5) * 30];
      const path = q => { const s = [10, 70, -18], c = [-20 - i * 6, 150 + hash(i + 4) * 30, -10]; return [0, 1, 2].map(a => (1 - q) ** 2 * s[a] + 2 * (1 - q) * q * c[a] + q * q * end[a]); };
      k.prop(add => {
        add(new THREE.CylinderGeometry(1.5, 1.5, 8, 10), body, 0, 0, 0, 0, 0, Math.PI / 2);
        add(new THREE.ConeGeometry(1.5, 3.6, 10), nose, 5.6, 0, 0, 0, 0, -Math.PI / 2);
        for (const a of [0, 1, 2]) add(new THREE.BoxGeometry(2.4, 3.4, .3), body, -3.6, Math.cos(a * TAU / 3) * 1.8, Math.sin(a * TAU / 3) * 1.8, a * TAU / 3);
      }, t => {
        const q = P(t, at, at + 1);
        if (q <= 0 || q >= 1) return null;
        const [x, y, z] = path(q), [x2, y2] = path(q + .01);
        return { x, y, z, rz: Math.atan2(y2 - y, x2 - x) };
      });
      k.ribbon(t => { const q = P(t, at, at + 1); return q > 0 && q < 1 ? { pts: trail(t, path, q, .16), width: u => 4.5 * u, a: .9 } : null; }, { color: 0xff8a20 });
      k.particles("smoke", 16, (j, t, p) => {
        const born = at + j * .06, age = t - born;
        if (born > at + 1 || age < 0 || age > .9) return;
        const [x, y, z] = path(clamp(born - at));
        p.x = x; p.y = y + age * 4; p.z = z; p.s = 6 + age * 16; p.r = j + i; p.a = .4 * (1 - age / .9); p.c = 0xb8b0a8;
      }, { add: false, order: 1 });
      k.flash(at + 1, end, 0xff8a28, { size: 80, life: .5, power: .8 });
      k.burst(at + 1, end, { n: 34, speed: 40, size: 2.2, colors: [0xffe8a0, 0xff7020], seed: i * 11, up: 14 });
      k.puff(at + 1.02, end, { n: 12, spread: 22, size: 20, color: 0x50443c, alpha: .55, seed: i });
      k.shake(at + 1, .9, .25);
    }
    k.particles("star", 3, (i, t, p) => { if (t < .2 || t > 3.2) return; const o = k.at("weapon"); p.x = o[0] - 3; p.y = o[1]; p.z = o[2] + 8; p.s = [26, 14, 8][i] * (.6 + hash(Math.floor(t * 26) + i) * .7); p.r = hash(Math.floor(t * 26)) * TAU; p.a = .9; p.c = [0xff9a30, 0xffe090, 0xffffff][i]; });
    k.light(t => t > .2 && t < 3.2 ? { x: -20, y: 60, z: 25, color: 0xffa040, power: hash(Math.floor(t * 26)) * .5 } : null);
  }],

  "Paradox": ["Time Wall", k => {
    k.decal("clock", t => ({ x: -4, y: 56, z: -42, s: 108 * back(P(t, .1, .9)), rz: t * .05, a: .5 * show(t, .1, 5.4, .6) }), { color: 0x58d8ff });
    for (const [len, w, speed] of [[34, 2.4, -.5], [46, 1.4, -4]]) k.ribbon(t => {
      const a = io(P(t, .4, 2.2)) * speed * TAU + P(t, 2.2, 6) * speed * .3;
      return { pts: [[-4, 56, -40], [-4 + Math.sin(a) * len, 56 + Math.cos(a) * len, -40]], width: w * 1.8, a: show(t, .5, 5.4, .4) };
    }, { color: 0xb080ff, max: 2 });
    k.plane("hexwall", t => ({ x: -92, y: 50, z: 4, sx: 46 * out(P(t, 1.3, 1.8)), sy: 94 * back(P(t, 1.3, 1.8)), ry: .6, a: show(t, 1.3, 4.6, .4) }), { color: 0x8a6cff });
    k.plane("veil", t => ({ x: -92, y: 50, z: 2, sx: 54, sy: 110, ry: .6, a: .7 * show(t, 1.4, 4.6, .4) }), { color: 0x6a40e0, color2: 0x40c8ff });
    /* кулі летять у стіну й завмирають у повітрі */
    k.particles("spark", 26, (i, t, p) => {
      const at = 1.5 + hash(i) * 1.6, q = P(t, at, at + .25);
      if (q <= 0) return;
      p.y = 18 + hash(i + 1) * 70; p.z = (hash(i + 2) - .5) * 24 + 4;
      p.x = lerp(-240, -100 - hash(i + 3) * 8, out(q)); p.s = 3; p.w = 6 - q * 3; p.a = 1 - P(t, 4.2, 4.7); p.c = q < 1 ? 0xffe0a0 : 0xffb050;
      if (t > 4.3) p.y -= (t - 4.3) ** 2 * 60;
    });
    for (let i = 0; i < 4; i++) k.wave(1.6 + i * .45, [-92, 30 + hash(i) * 45, 6], 0x9a80ff, { size: 34, life: .5 });
    charge(k, "weapon", 0x8a60ff, .4, 1.3, { size: 22 });
    k.flash(1.32, () => k.at("weapon"), 0x9a70ff, { size: 70 }); k.wave(3.9, () => k.at("chest"), 0x58d8ff, { size: 200, life: 1 });
    k.motes({ n: 36, colors: [0x58d8ff, 0xb080ff], size: 1.8, speed: .1, rise: -1 });
  }],

  "Dynamo": ["Singularity", k => {
    const hole = () => { const a = k.at("handL"), b = k.at("handR"); return [(a[0] + b[0]) / 2 - 48, (a[1] + b[1]) / 2 + 4, 6]; };
    const size = t => back(P(t, .4, 1.4)) * (1 - inn(P(t, 3.3, 3.55)));
    k.plane("hole", t => { const [x, y, z] = hole(); return { x, y, z, sx: 72 * size(t), sy: 56 * size(t), rz: .25, a: size(t) > 0 ? 1 : 0 }; }, { color: 0x6a30e0, color2: 0x50d0ff, add: false, order: 3 });
    k.particles("spark", 150, (i, t, p) => {
      if (t < .5 || t > 3.4) return;
      const q = (t * .7 + hash(i)) % 1, a = hash(i + 5) * TAU + q * 5, d = (1 - q) * (45 + hash(i + 9) * 70) + 9, [x, y] = hole();
      p.x = x + Math.cos(a) * d; p.y = y + Math.sin(a) * d * .7; p.z = 6 + Math.sin(a) * 8; p.s = 2.4; p.w = 2 + q * 4; p.r = a + 1.9; p.a = q * size(t); p.c = i % 3 ? 0xb090ff : 0x60d8ff;
    });
    k.many(new THREE.DodecahedronGeometry(1), k.mat(0x6a5a8a, { rough: .8, glow: .15 }), 18, (i, t, o) => {
      const pull = io(P(t, .9 + hash(i) * .8, 3.2)), a = hash(i + 5) * TAU + t * 1.4 + pull * 5, [x, y] = hole();
      const d = lerp(60 + hash(i + 2) * 60, 4, pull);
      o.x = x + Math.cos(a) * d; o.y = lerp(4, y + Math.sin(a) * d * .5, P(t, .9, 2)); o.z = 6 + Math.sin(a) * d * .3; o.rx = t * 3 + i; o.ry = t * 2; o.s = 2 + hash(i + 3) * 3; o.a = show(t, .8, 3.35, .25);
    });
    k.flash(3.55, hole, 0x9a70ff, { size: 190, life: .9, power: 2 }); k.wave(3.55, hole, 0xc0a0ff, { size: 280, life: 1 }); k.shake(3.55, 3, .7);
    k.burst(3.55, hole, { n: 130, speed: 120, gravity: 6, size: 2.4, colors: [0xffffff, 0xb090ff, 0x60d8ff] });
    k.light(t => { const [x, y] = hole(); return t < 3.5 ? { x, y, z: 25, color: 0x8a50ff, power: .7 * size(t) } : null; });
  }],

  "Kelvin": ["Frozen Shelter", k => {
    k.motes({ n: 110, tex: "flake", colors: [0xffffff, 0xb8e8ff], size: 2.2, speed: .14, rise: -1, spread: 160, spin: 1.5 });
    const nozzle = () => k.at("weapon"), aim = [-200, 34, 8];
    const beam = t => show(t, .5, 2.1, .25);
    for (const [w, c] of [[16, 0x3aa0ff], [5, 0xc8f0ff]]) k.ribbon(t => ({ pts: Array.from({ length: 20 }, (_, i) => { const q = i / 19 * out(P(t, .5, .85)), [x, y, z] = along(nozzle(), aim, q); return [x, y + Math.sin(q * 16 - t * 14) * 2 * q, z]; }), width: u => w * (.3 + u * 1.2), a: beam(t) * .7 }), { color: c });
    k.particles("flake", 90, (i, t, p) => {
      const q = (t * 1.5 + hash(i)) % 1, [x, y, z] = along(nozzle(), aim, q);
      p.x = x; p.y = y + (hash(i + 1) - .5) * 30 * q; p.z = z; p.s = 2 + q * 5; p.r = t * 4 + i; p.a = beam(t) * (1 - q * .5); p.c = 0xd8f4ff;
    });
    const ice = k.mat(0x9ad8ff, { rough: .08, metal: .2, opacity: .8, glow: .25 });
    k.many(new THREE.OctahedronGeometry(1), ice, 34, (i, t, o) => {
      const grow = back(P(t, .9 + i * .035, 1.4 + i * .035));
      o.x = -40 - hash(i) * 130; o.y = 2 + hash(i + 2) * 5; o.z = (hash(i + 3) - .4) * 34; o.rz = (hash(i + 4) - .5) * 1.1; o.ry = i; o.sx = 3 + hash(i + 5) * 3; o.sz = o.sx; o.sy = (10 + hash(i + 6) * 22) * grow; o.a = P(t, .9 + i * .035, 1 + i * .035) * (1 - P(t, 5.2, 5.8));
    });
    k.shell(new THREE.SphereGeometry(1, 40, 28, 0, TAU, 0, Math.PI * .62), 0x6ac8ff, t => { const s = back(P(t, 2.2, 2.9)); return { x: 0, y: 30, z: 0, sx: 50 * s, sy: 68 * s, sz: 44 * s, a: show(t, 2.2, 5.6, .4) }; });
    k.flash(2.25, [0, 50, 0], 0x8ad8ff, { size: 110, life: .7 }); k.wave(2.25, [0, 8, 12], 0xc8f0ff, { size: 200, squash: .2 }); k.shake(2.25, 1.6);
    k.light(() => ({ x: -40, y: 50, z: 30, color: 0x7ac8ff, power: .45 }));
  }],

  "Haze": ["Smoke Bomb · Bullet Dance", k => {
    k.puff(.35, [0, 34, 10], { n: 50, spread: 55, size: 44, color: 0x5a3a86, alpha: .7, life: 2.6 });
    k.puff(.6, [-14, 14, 14], { n: 30, spread: 60, size: 34, color: 0x2e1c48, alpha: .75, life: 2.4, seed: 21 });
    k.onTick(t => { k.state.ghost = .82 * show(t, .55, 2.3, .35); k.state.tint = .5 * show(t, .5, 2.4, .35); k.state.tintColor = 0x9a60e0; });
    /* виходить із диму й відкриває вогонь навсібіч */
    for (let j = 0; j < 22; j++) {
      const at = 2.35 + j * .07, a = hash(j) * TAU, end = () => { const o = k.at("handR"); return [o[0] + Math.cos(a) * 200, o[1] + Math.sin(a) * 70, o[2]]; };
      const hand = j % 2 ? "handR" : "handL";
      k.ribbon(t => { const q = P(t, at, at + .16); return q > 0 && q < 1 ? { pts: [along(k.at(hand), end(), q), along(k.at(hand), end(), clamp(q + .22))], width: 2.8, a: 1 } : null; }, { color: 0xffb060, max: 2 });
      k.particles("star", 1, (i, t, p) => { const q = t - at; if (q < 0 || q > .08) return; const o = k.at(hand); p.x = o[0]; p.y = o[1]; p.z = o[2] + 6; p.s = 22; p.r = a; p.a = 1 - q / .08; p.c = 0xffd8a0; });
    }
    k.light(t => t > 2.35 && t < 3.9 ? { x: -20, y: 55, z: 30, color: 0xffa050, power: hash(Math.floor(t * 28)) * .7 } : { x: -40, y: 30, z: 20, color: 0x8a50d0, power: .3 });
    k.motes({ n: 26, tex: "smoke", colors: [0x6a4a96], size: 9, speed: .08, alpha: .3 });
    k.shake(2.35, .5, 1.5);
  }],

  "Holliday": ["Spirit Lasso · Powder Keg", k => {
    const hand = () => k.at("handR"), target = [-125, 36, 6];
    const loop = t => {
      const fly = io(P(t, 1.2, 1.75)), c = along([hand()[0] - 6, 92, 6], target, fly, 14), r = lerp(22, 13, fly), spin = t * 13;
      return { c, pts: Array.from({ length: 30 }, (_, i) => { const a = i / 29 * TAU + spin; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * .34, c[2] + Math.sin(a) * r * .5]; }) };
    };
    for (const [w, c] of [[4.4, 0xff9020], [1.4, 0xfff0c0]]) {
      k.ribbon(t => ({ pts: loop(t).pts, width: w, a: show(t, .15, 2.6, .25) }), { color: c });
      k.ribbon(t => { const l = loop(t); return { pts: Array.from({ length: 16 }, (_, i) => along(hand(), l.c, i / 15, -10 * (1 - P(t, 1.75, 2)) + Math.sin(i * .8 - t * 16) * 1.5)), width: w * .75, a: show(t, .15, 2.6, .25) }; }, { color: c });
    }
    k.particles("glow", 40, (i, t, p) => { const l = loop(t).pts, q = (t * 2 + hash(i)) % 1, pt = l[Math.floor(q * 29)]; p.x = pt[0] + (hash(i + 1) - .5) * 4; p.y = pt[1] - (t * 1.4 + hash(i)) % 1 * 8; p.z = pt[2]; p.s = 2; p.a = show(t, .3, 2.6); p.c = 0xffc050; });
    const wood = k.mat(0x7a4420, { rough: .75 }), iron = k.mat(0x40382f, { metal: .8, rough: .4 });
    [[-130, 0], [-172, .12], [-92, .2]].forEach(([x, delay], i) => {
      const boom = 2.45 + delay;
      k.prop(add => {
        add(lathe([[0, -9], [6, -9], [7.6, -4], [8, 0], [7.6, 4], [6, 9], [0, 9]]), wood);
        for (const y of [-6, 6]) add(new THREE.TorusGeometry(7.1, .5, 6, 24), iron, 0, y, 0, Math.PI / 2);
      }, t => t < boom ? { x, y: lerp(130, 12, inn(P(t, .7 + delay, 1.2 + delay))), z: i * 3, rz: Math.sin(t * 9 + i) * .06 * P(t, 1.2, 2.4) } : null);
      k.particles("star", 1, (j, t, p) => { if (t < 1.2 || t > boom) return; p.x = x; p.y = 23; p.z = 8 + i * 3; p.s = 8 + hash(Math.floor(t * 30)) * 8; p.r = t * 9; p.a = 1; p.c = 0xffd060; });
      k.flash(boom, [x, 14, 4], 0xff7a18, { size: 130, life: .65, power: 1.3 });
      k.burst(boom, [x, 14, 6], { n: 56, speed: 66, size: 2.6, colors: [0xfff0b0, 0xff8a20, 0xff4a10], up: 24, seed: i * 17 });
      k.puff(boom + .04, [x, 16, 0], { n: 18, spread: 30, size: 28, color: 0x40302a, alpha: .6, seed: i * 3, rise: 24 });
      rubble(k, boom, [x, 10, 0], { n: 9, color: 0x7a4420, spread: 40, size: 2.8 });
      k.shake(boom, 1.8, .4);
    });
  }],

  "Bebop": ["Hyper Beam", k => {
    const gun = () => k.at("weapon"), aim = [-270, 44, 14];
    const on = t => show(t, 2, 4.2, .18);
    charge(k, "weapon", 0xff30c0, .2, 2, { size: 46, n: 80, reach: 52 });
    arcs(k, gun, t => { const o = gun(), a = Math.floor(t * 12) * 2.1; return [o[0] + Math.cos(a) * 20, o[1] + Math.sin(a) * 16, o[2]]; }, 0x70e8ff, { from: .7, to: 4.2, rough: 3, width: 1 });
    for (const [w, c, wob] of [[34, 0x9a1088, 2], [19, 0xff40d0, 1.2], [8, 0xffc0f0, .6]]) k.ribbon(t => ({
      pts: Array.from({ length: 36 }, (_, i) => { const q = i / 35 * out(P(t, 2, 2.14)), [x, y, z] = along(gun(), aim, q); return [x, y + Math.sin(q * 22 - t * 40) * wob * q, z]; }),
      width: u => w * (.55 + Math.min(1, u * 5) * .45) * (1 + Math.sin(t * 50 + u * 30) * .08), a: on(t),
    }), { color: c });
    k.particles("spark", 90, (i, t, p) => { const q = (t * 2.6 + hash(i)) % 1, [x, y, z] = along(gun(), aim, q); p.x = x; p.y = y + (hash(i + 1) - .5) * 24; p.z = z + 2; p.s = 3; p.w = 6; p.r = Math.atan2(aim[1] - y, aim[0] - x) + Math.PI; p.a = on(t) * (hash(i + 2) * .6 + .4); p.c = i % 2 ? 0x80f0ff : 0xffffff; });
    for (let i = 0; i < 5; i++) k.plane("ring", t => { const q = (t * 1.7 + i / 5) % 1, [x, y, z] = along(gun(), aim, q * .8); return { x, y, z, sx: 14 + q * 8, sy: 32 + q * 22, a: on(t) * (1 - q) }; }, { color: 0x60e0ff, order: 4 });
    k.flash(2, gun, 0xff50d0, { size: 130, life: .6, power: 1.6 }); k.shake(2, 2.2, .4); k.shake(2.3, .8, 1.9);
    k.onTick(t => { k.state.dx = 6 * on(t) + Math.sin(t * 60) * .5 * on(t); k.state.rz = -.03 * on(t); });
    k.light(t => ({ x: -50, y: 55, z: 35, color: 0xff40c8, power: on(t) * (1 + Math.sin(t * 44) * .15) }));
  }],

  "Calico": ["Return to Shadows · Leaping Slash", k => {
    k.onTick(t => { k.state.dark = .92 * show(t, .35, 2.5, .45); k.state.ghost = .45 * show(t, .6, 2.3, .4); });
    k.particles("smoke", 56, (i, t, p) => {
      const q = (t * (.28 + hash(i) * .2) + hash(i + 2)) % 1;
      p.x = (hash(i + 3) - .5) * 60 + Math.sin(t + i) * 5; p.y = q * 90; p.z = (hash(i + 4) - .45) * 36;
      p.s = 18 + q * 20; p.r = i + t * .3; p.a = .6 * Math.sin(q * Math.PI) * show(t, .2, 4.6, .6); p.c = i % 3 ? 0x1a0630 : 0x52168a;
    }, { add: false, order: 3 });
    /* очі Ави в темряві */
    k.particles("glow", 4, (i, t, p) => { const j = i % 2, blink = (t * .8) % 1 > .93 ? .15 : 1; p.x = -82 + j * 9; p.y = 30; p.z = 10; p.s = i < 2 ? 5 : 16; p.h = i < 2 ? .7 * blink : blink; p.a = show(t, .8, 1.75, .2) + show(t, 3.2, 4.8, .3); p.c = i < 2 ? 0xfff0a0 : 0xffa020; }, { depth: false });
    k.ribbon(t => { const q = P(t, 1.75, 2.15); const path = u => [lerp(-84, 10, u), 30 + Math.sin(u * Math.PI) * 34, 14]; return q > 0 && q < 1 ? { pts: trail(t, path, q, .55), width: u => 13 * u, a: 1 - P(q, .7, 1) } : null; }, { color: 0x9a30ff });
    for (let i = 0; i < 3; i++) slash(k, 2.1 + i * .09, [-30, 52], { r: 52 + i * 9, from: 2.2 + i * .9, sweep: -4.6, color: i ? 0x9a40ff : 0xe0c0ff, width: 13 - i * 2, squash: .55, tilt: -.25 + i * .2, life: .8 });
    k.flash(2.12, [-4, 52, 10], 0xa040ff, { size: 110 }); k.shake(2.12, 1.7);
    k.ribbon(t => { const q = P(t, 2.85, 3.2); const path = u => [lerp(30, -150, u), 36 + Math.sin(u * Math.PI) * 30, 14]; return q > 0 && q < 1 ? { pts: trail(t, path, q, .55), width: u => 13 * u, a: 1 - P(q, .7, 1) } : null; }, { color: 0x9a30ff });
    for (let i = 0; i < 3; i++) slash(k, 3.18 + i * .07, [-150 + i * 12, 46 - i * 3], { r: 46, from: .7, sweep: 2.8, color: i === 1 ? 0xe0c0ff : 0x9a40ff, width: 9, tilt: -.5, life: .8 });
    k.flash(3.2, [-145, 46, 12], 0xa040ff, { size: 90 }); k.shake(3.2, 1.3, .35);
    k.burst(3.22, [-145, 46, 14], { n: 60, speed: 65, size: 2.2, colors: [0xffffff, 0xc080ff, 0x7010d0], seed: 41 });
    k.burst(2.14, [-4, 52, 12], { n: 80, speed: 80, size: 2.2, colors: [0xffffff, 0xc080ff, 0x7010d0] });
    k.light(() => ({ x: -40, y: 70, z: 25, color: 0x8a30e0, power: .5 }));
  }],

  "Grey Talon": ["Charged Shot · Guided Owl", k => {
    const nock = () => k.at("weapon"), aim = [-260, 56, 10];
    charge(k, "weapon", 0x58ff90, .2, 1.6, { size: 26, n: 46, reach: 34 });
    for (const [w, c] of [[13, 0x1a9a50], [5, 0x8affb8], [1.6, 0xffffff]]) k.ribbon(t => {
      const q = t - 1.65;
      const path = u => along(nock(), aim, u);
      return q > 0 && q < 1.1 ? { pts: trail(t, path, out(P(q, 0, .22)), 1), width: u => w * (.3 + u * .7), a: 1 - P(q, .25, 1.1) } : null;
    }, { color: c });
    for (let i = 0; i < 3; i++) k.wave(1.68 + i * .06, () => along(nock(), aim, .12 + i * .2), 0x9affc0, { size: 34 + i * 8, life: .45, squash: 2 });
    k.flash(1.65, nock, 0x60ff98, { size: 90, life: .5, power: 1.6 }); k.shake(1.65, 1.4, .3);
    k.burst(1.65, nock, { n: 46, speed: 48, size: 2, colors: [0xffffff, 0x60ff98] });
    /* дух сови: широкі крила, що змахують, і яскраві очі */
    const owl = t => { const q = P(t, 2.3, 4.8); return [lerp(-20, -205, q), 72 - Math.sin(q * Math.PI) * 30 + Math.sin(t * 8) * 3, 12]; };
    for (let ghost = 2; ghost >= 0; ghost--) k.particles("wing", 2, (i, t, p) => {
      const late = t - ghost * .09;
      if (late < 2.3 || t > 4.8) return;
      const [x, y, z] = owl(late), side = i ? 1 : -1, flap = Math.sin(late * 8) * .55 + .12, len = 36 - ghost * 3;
      p.x = x + side * (3 + Math.cos(flap) * len / 2); p.y = y + Math.sin(flap) * len / 2; p.z = z - ghost;
      p.s = len; p.w = side; p.h = .5; p.r = side * flap; p.a = show(t, 2.3, 4.8, .3) * (ghost ? .28 / ghost : .95); p.c = ghost ? 0x30c080 : 0xa8ffd8;
    });
    k.particles("owl", 2, (i, t, p) => {
      if (t < 2.3 || t > 4.8) return;
      const [x, y, z] = owl(t);
      p.x = x; p.y = y; p.z = z + 1; p.s = i ? 22 : 40; p.a = show(t, 2.3, 4.8, .3) * (i ? 1 : .25); p.c = i ? 0xc8ffe8 : 0x40e8a0;
    });
    k.particles("glow", 4, (i, t, p) => {
      if (t < 2.3 || t > 4.8) return;
      const [x, y, z] = owl(t), side = i % 2 ? 3 : -3;
      p.x = x + side; p.y = y + 3.4; p.z = z + 3; p.s = i < 2 ? 3.6 : 10; p.a = show(t, 2.3, 4.8, .3) * (i < 2 ? 1 : .6); p.c = i < 2 ? 0xffffff : 0xffd040;
    });
    k.particles("feather", 26, (i, t, p) => {
      const age = hash(i) * .9, born = t - age;
      if (born < 2.4 || t > 5.2 || born > 4.7) return;
      const [x, y, z] = owl(born);
      p.x = x + (hash(i + 1) - .5) * 26; p.y = y - age * 16 + (hash(i + 2) - .5) * 14; p.z = z; p.s = 6; p.r = i + age * 5; p.a = .8 * (1 - age / .9); p.c = 0x70f0b0;
    });
    k.flash(4.75, owl(4.75), 0x60ffb0, { size: 100, life: .6 });
    k.motes({ n: 30, tex: "leaf", colors: [0x2a7a48, 0x50a060], size: 3.4, speed: .07, rise: -1, spin: 1, add: false });
  }],

  "Mo & Krill": ["Burrow · Sand Blast", k => {
    k.particles("glow", 200, (i, t, p) => {
      const q = (t * .5 + hash(i)) % 1, a = hash(i + 5) * TAU + t * 2.2, r = 24 + q * 34;
      p.x = Math.cos(a) * r; p.y = q * 46 * hash(i + 1) + 2; p.z = Math.sin(a) * r * .5; p.s = 1.4 + hash(i + 2) * 1.6; p.a = .9 * show(t, .2, 4.6, .6) * (1 - q * .5); p.c = i % 3 ? 0xd8a860 : 0x8a6030;
    }, { add: false });
    k.onTick(t => { k.state.dy = -34 * show(t, .7, 1.75, .35); });
    k.puff(.75, [0, 5, 14], { n: 34, spread: 44, size: 28, color: 0x9a7a50, alpha: .7, squash: .2, rise: 20 });
    rubble(k, .75, [0, 3, 10], { n: 20, color: 0x7a5a38, spread: 45, up: 55, size: 3.4 });
    k.flash(1.65, [0, 10, 10], 0xffb050, { size: 110 }); k.shake(.75, 1.5); k.shake(1.65, 2.8, .6);
    k.puff(1.65, [0, 8, 14], { n: 46, spread: 66, size: 34, color: 0xb08a58, alpha: .7, squash: .35, rise: 36, seed: 8 });
    rubble(k, 1.65, [0, 4, 8], { n: 30, color: 0x8a6840, spread: 75, up: 90, size: 4.4 });
    k.wave(1.65, [0, 8, 14], 0xffd090, { size: 220, squash: .22 });
    /* піщаний струмінь із рота Крілла */
    k.particles("smoke", 110, (i, t, p) => {
      const q = (t * 1.3 + hash(i)) % 1, o = k.at("head");
      p.x = o[0] - q * 190; p.y = o[1] - q * 18 + (hash(i + 1) - .5) * 52 * q; p.z = o[2] + (hash(i + 2) - .5) * 30 * q + 6;
      p.s = 6 + q * 28; p.r = i + t * 2; p.a = .6 * (1 - q) * show(t, 2.3, 3.9, .3); p.c = i % 3 ? 0xc89858 : 0xe8c888;
    }, { add: false });
    k.particles("spark", 70, (i, t, p) => { const q = (t * 2 + hash(i)) % 1, o = k.at("head"); p.x = o[0] - q * 210; p.y = o[1] - q * 20 + (hash(i + 3) - .5) * 58 * q; p.z = o[2] + 8; p.s = 2; p.w = 6; p.a = (1 - q) * show(t, 2.3, 3.9, .3); p.c = 0xffe0a0; });
  }],

  "Shiv": ["Serrated Knives · Killing Blow", k => {
    const steel = k.mat(0xd8dce4, { metal: .9, rough: .25, glow: .12 }), grip = k.mat(0x2a1a18, { rough: .7 });
    for (let i = 0; i < 6; i++) throwProp(k, add => blade(add, steel, grip, { len: 13, width: 2 }), { at: .7 + i * .16, dur: .38, from: () => k.at(i % 2 ? "handR" : "handL"), to: [-200, 24 + hash(i) * 60, 10], lift: 6, size: 1.15 });
    for (let i = 0; i < 6; i++) k.ribbon(t => { const q = P(t, .7 + i * .16, 1.08 + i * .16), a = k.at(i % 2 ? "handR" : "handL"), b = [-200, 24 + hash(i) * 60, 10]; return q > 0 && q < 1 ? { pts: trail(t, u => along(a, b, u, 6), q, .3), width: u => 2.6 * u, a: .8 } : null; }, { color: 0xc01830 });
    k.onTick(t => { k.state.dx = -16 * show(t, 2.15, 2.9, .12); k.state.ghost = .5 * show(t, 2.1, 2.5, .1); k.state.tint = .45 * show(t, 2.1, 3.4, .2); k.state.tintColor = 0x8a0010; });
    slash(k, 2.25, [-62, 50], { r: 58, from: 2.5, sweep: -2.6, color: 0xff1838, width: 13, tilt: .35, life: .65 });
    slash(k, 2.42, [-62, 50], { r: 52, from: .7, sweep: 2.7, color: 0xff6070, width: 9, tilt: -.45, life: .6 });
    k.flash(2.3, [-62, 50, 12], 0xff1030, { size: 130, life: .5 }); k.shake(2.3, 2.6, .5);
    k.particles("drop", 80, (i, t, p) => {
      const q = P(t, 2.34, 3.2 + hash(i) * .6);
      if (q <= 0 || q >= 1) return;
      const a = hash(i + 1) * 2.4 + 1.9, v = 25 + hash(i + 2) * 75;
      p.x = -62 + Math.cos(a) * v * out(q); p.y = 50 + Math.sin(a) * v * .6 * out(q) - 55 * q * q; p.z = 14; p.s = 1.2 + hash(i + 3) * 3; p.a = 1 - q * q; p.c = i % 3 ? 0x8a0818 : 0xe01830;
    }, { add: false });
    k.puff(.1, [0, 8, 6], { n: 20, spread: 40, size: 34, color: 0x30060c, alpha: .5, life: 3.4 });
    k.light(t => ({ x: -55, y: 45, z: 25, color: 0xd01028, power: .35 + show(t, 2.2, 3, .2) * .5 }));
  }],

  "Ivy": ["Kudzu · Stone Form", k => {
    const vines = 6;
    for (let v = 0; v < vines; v++) {
      const path = (t, q) => { const a = v / vines * TAU + q * 5.4, r = 36 - q * 14 + Math.sin(q * 9 + v) * 3; return [Math.cos(a) * r, q * (50 + v * 7) - 4, Math.sin(a) * r * .75]; };
      const grown = t => out(P(t, .15 + v * .07, 1.7 + v * .07)) * (1 - P(t, 4.6, 5.4));
      k.ribbon(t => ({ pts: Array.from({ length: 34 }, (_, i) => path(t, i / 33 * grown(t))), width: u => 3.8 * (1 - u * .75), a: grown(t) > .02 ? 1 : 0 }), { color: 0x2e6a26, core: 0x86c050, add: false, soft: false, order: 1 });
      k.particles("leaf", 14, (i, t, p) => {
        const q = (i + .5) / 14;
        if (q > grown(t)) return;
        const [x, y, z] = path(t, q), side = i % 2 ? 1 : -1;
        p.x = x + side * 2.4; p.y = y + 1.4; p.z = z + .5; p.s = 6.5 * back(P(grown(t) - q, 0, .12)); p.r = side > 0 ? .5 : Math.PI - .5; p.a = 1; p.c = i % 3 ? 0x5aa838 : 0x9ad860;
      }, { add: false });
    }
    k.motes({ n: 46, tex: "leaf", colors: [0x70c048, 0xb8e070, 0x3a8a30], size: 3.6, speed: .13, spin: 2.4, add: false, spread: 70 });
    k.onTick(t => { k.state.gray = .95 * show(t, 2, 3.9, .3); k.state.dy = Math.sin(P(t, 2.2, 3) * Math.PI) * 26 * (t < 3 ? 1 : 0); });
    k.flash(3, [0, 5, 12], 0xc8ffa0, { size: 110, life: .5 }); k.shake(3, 3, .6);
    k.wave(3, [0, 7, 12], 0xd8d0c0, { size: 230, squash: .2 }); k.puff(3, [0, 6, 10], { n: 40, spread: 70, size: 30, color: 0x8a8478, alpha: .65, squash: .25, rise: 20 });
    rubble(k, 3, [0, 3, 6], { n: 30, color: 0x8a867c, spread: 80, up: 65 });
  }],

  "Warden": ["Binding Word", k => {
    k.decal("runes", t => ({ x: 0, y: 54, z: -40, s: 118 * back(P(t, .1, 1)), rz: -t * .3, a: .55 * show(t, .1, 5.2, .5) }), { color: 0x3a90ff });
    k.decal("runes", t => ({ x: -130, y: 42, z: 0, s: 58 * out(P(t, .9, 1.5)), rz: t * .7, a: .8 * show(t, .9, 4.4, .4) }), { color: 0x70c0ff });
    const target = [-130, 42, 4];
    [[-230, 98], [-226, -4], [-46, 104], [-34, 2]].forEach(([x, y], i) => chain(k, t => {
      const q = out(P(t, 1.55 + i * .06, 1.85 + i * .06));
      return q > 0 && t < 4.3 ? { a: [x, y, 0], b: along([x, y, 0], target, q), slack: 1 - P(t, 1.85, 2.05), alpha: 1 - P(t, 4, 4.3) } : null;
    }, { n: 30, color: 0xc8dcf8, glow: .35, sag: 9 }));
    k.flash(1.9, target, 0x58a8ff, { size: 100, life: .7, power: 1.2 }); k.shake(1.9, 2);
    k.wave(1.9, target, 0x90d0ff, { size: 130 }); k.burst(1.9, target, { n: 60, speed: 55, size: 2, colors: [0xffffff, 0x60b0ff] });
    k.shell(new THREE.SphereGeometry(1, 40, 30), 0x3a80e0, t => { const s = back(P(t, 2.5, 3.1)); return { x: 0, y: 48, z: 0, sx: 40 * s, sy: 60 * s, sz: 34 * s, a: .7 * show(t, 2.5, 4.8, .4) }; });
    fire(k, "handR", { colors: [0xd8f0ff, 0x50a0ff, 0x2040c0], size: 10, height: 13 });
    k.motes({ n: 34, colors: [0x70b8ff, 0xffffff], size: 1.6, speed: .14 });
    k.light(() => ({ x: -45, y: 60, z: 30, color: 0x4a90ff, power: .5 }));
  }],

  "Yamato": ["Power Slash", k => {
    const petals = { tex: "petal", size: 3.2, spin: 2.6, add: false, rise: -1 };
    k.motes({ ...petals, n: 60, colors: [0xffc0d0, 0xff8aa8, 0xffe0e8], speed: .11, spread: 170 });
    charge(k, "weapon", 0xff3050, .25, 1.7, { size: 20, n: 50, reach: 44 });
    k.onTick(t => { k.state.dark = .35 * show(t, .6, 1.9, .4); });
    slash(k, 1.85, [-46, 54], { r: 120, from: -.55, sweep: 3.9, color: 0xff3858, width: 22, squash: .55, tilt: .06, life: .8 });
    slash(k, 1.87, [-46, 54], { r: 112, from: -.5, sweep: 3.8, color: 0xffffff, width: 7, squash: .55, tilt: .06, life: .6 });
    for (const [w, c] of [[5, 0xd0103a], [1.4, 0xffffff]]) k.ribbon(t => { const q = t - 2.3, len = out(P(q, 0, .1)); return q > 0 && q < 1 ? { pts: [[-240, 28, 20], along([-240, 28, 20], [50, 82, 20], len)], width: w * (1 - P(q, .35, 1)), a: 1 - P(q, .5, 1) } : null; }, { color: c, max: 2 });
    k.flash(2.32, [-70, 55, 15], 0xff4060, { size: 150, life: .5, power: 1.6 }); k.shake(2.32, 2.4, .5);
    k.particles("petal", 110, (i, t, p) => {
      const q = P(t, 2.32, 3.9 + hash(i));
      if (q <= 0 || q >= 1) return;
      const u = hash(i + 1), x = lerp(-240, 50, u), y = lerp(28, 82, u), a = hash(i + 2) * TAU, v = 10 + hash(i + 3) * 38;
      p.x = x + Math.cos(a) * v * out(q) - 18 * q; p.y = y + Math.sin(a) * v * out(q) - 40 * q * q; p.z = (hash(i + 4) - .5) * 30 + 10; p.s = 3 + hash(i + 5) * 2.5; p.r = a + q * 9; p.a = 1 - q * q; p.c = i % 2 ? 0xffa0bc : 0xffe0e8;
    }, { add: false });
    k.light(() => ({ x: -50, y: 60, z: 25, color: 0xff3858, power: .35 }));
  }],

  "Lash": ["Death Slam", k => {
    const targets = [[-185, 30, 0], [-135, 44, 10], [-88, 28, -6]];
    const lift = t => io(P(t, 1.1, 2)) * (1 - inn(P(t, 2.35, 2.55)));
    const aim = (i, t) => { const [x, y, z] = targets[i]; return [x, y + lift(t) * 44 - 24 * inn(P(t, 2.35, 2.55)), z]; };
    targets.forEach((_, i) => {
      for (const [w, c] of [[5, 0x6a30c0], [1.6, 0xe8c8ff]]) k.ribbon(t => {
        const hand = k.at(i % 2 ? "handL" : "handR"), reach = out(P(t, .35 + i * .1, .95 + i * .1)), to = aim(i, t);
        return t < 3 ? { pts: Array.from({ length: 30 }, (_, j) => { const u = j / 29 * reach, [x, y, z] = along(hand, to, u); return [x, y + Math.sin(u * 9 - t * 15 + i) * 8 * Math.sin(u * Math.PI) * (1 - lift(t) * .7), z]; }), width: u => w * (1 - u * .4), a: 1 - P(t, 2.6, 3) } : null;
      }, { color: c });
      k.shell(new THREE.SphereGeometry(1, 24, 18), 0x9a50f0, t => { const [x, y, z] = aim(i, t); return { x, y, z, s: 13 * back(P(t, .9 + i * .1, 1.2 + i * .1)), a: show(t, .9 + i * .1, 2.55, .12) }; });
      k.particles("glow", 1, (j, t, p) => { const [x, y, z] = aim(i, t); p.x = x; p.y = y; p.z = z; p.s = 30; p.a = .65 * show(t, .9 + i * .1, 2.55, .2); p.c = 0x8a40e0; });
      const ground = [targets[i][0], 8, targets[i][2] + 8];
      k.flash(2.55, ground, 0xa860ff, { size: 80, power: .8 }); k.burst(2.55, ground, { n: 40, speed: 52, size: 2.2, colors: [0xffffff, 0xb070ff], up: 26, seed: i * 7 });
      rubble(k, 2.55, [ground[0], 4, ground[2]], { n: 12, color: 0x5a5066, spread: 34, size: 3.4 });
      k.puff(2.55, ground, { n: 14, spread: 30, size: 24, color: 0x6a5a80, alpha: .6, squash: .3, seed: i });
    });
    k.onTick(t => { k.state.dy = 14 * lift(t); });
    k.wave(2.55, [-135, 7, 14], 0xc090ff, { size: 260, squash: .2 }); k.shake(2.55, 3.2, .6);
    k.light(() => ({ x: -50, y: 50, z: 25, color: 0x8a40e0, power: .4 }));
  }],

  "Viscous": ["The Cube · Puddle Punch", k => {
    const goo = k.mat(0x40e088, { rough: .08, metal: .1, opacity: .88, glow: .3 });
    k.many(new THREE.SphereGeometry(1, 18, 14), goo, 26, (i, t, o) => {
      const q = (t * (.12 + hash(i) * .1) + hash(i + 2)) % 1, a = hash(i + 3) * TAU + t * .5;
      o.x = Math.cos(a) * (28 + hash(i + 4) * 30); o.y = q * 104 - 4; o.z = Math.sin(a) * 30;
      o.s = (1 + hash(i + 5) * 3.6) * Math.sin(q * Math.PI); o.sy = 1 + Math.sin(t * 6 + i) * .18; o.a = P(t, .2, 1);
    });
    k.shell(new THREE.BoxGeometry(1, 1, 1, 8, 8, 8), 0x40e890, t => { const s = back(P(t, 1, 1.6)) * (1 - inn(P(t, 2.7, 3))), w = Math.sin(t * 9) * .03; return { x: 0, y: 48, z: 0, sx: 62 * s * (1 + w), sy: 90 * s * (1 - w), sz: 40 * s, ry: .5 + Math.sin(t) * .1, a: s > 0 ? 1 : 0 }; });
    /* велетенський кулак із калюжі */
    const rise = t => back(P(t, 1.9, 2.35)) * (1 - inn(P(t, 3.7, 4.2)));
    k.prop(add => {
      const ball = new THREE.SphereGeometry(1, 24, 18);
      add(new THREE.CylinderGeometry(8, 13, 36, 20), goo, 0, 10, 0);
      add(ball, goo, 0, 34, 0).scale.set(17, 13, 13);
      for (let i = 0; i < 4; i++) add(new THREE.CapsuleGeometry(3.4, 6, 6, 12), goo, -11 + i * 7.4, 43, 6, .5);
      add(new THREE.CapsuleGeometry(4, 9, 6, 12), goo, 15, 33, 8, 0, 0, .9);
    }, t => ({ x: -130, y: lerp(-62, 16, rise(t)), z: 0, rz: Math.sin(t * 12) * .04, sy: 1 + Math.sin(P(t, 2.2, 2.9) * Math.PI * 3) * .06, a: rise(t) > .01 ? 1 : 0 }));
    k.particles("glow", 14, (i, t, p) => { p.x = -130 + (i - 6.5) * 6.5; p.y = 4; p.z = 4; p.s = 24 + hash(i) * 14; p.h = .4; p.a = .7 * show(t, 1.3, 4.4, .4); p.c = 0x20c060; });
    k.burst(1.95, [-130, 8, 10], { n: 70, speed: 60, size: 4, colors: [0xa0ffc8, 0x30d070], tex: "drop", stretch: 1, up: 44, gravity: 60, life: 1.2, add: false });
    k.wave(1.95, [-130, 8, 10], 0x70f0a8, { size: 190, squash: .22 }); k.flash(2.05, [-130, 40, 10], 0x40e880, { size: 110 }); k.shake(2.05, 2.4, .5);
    k.light(() => ({ x: -50, y: 40, z: 30, color: 0x40e880, power: .45 }));
  }],

  "Pocket": ["Enchanter's Satchel", k => {
    const leather = k.mat(0x2e4268, { rough: .55 }), brass = k.mat(0xd8b060, { metal: .85, rough: .3 });
    const open = t => out(P(t, 2.25, 2.45));
    k.prop((add, group) => {
      add(new THREE.BoxGeometry(34, 16, 14), leather, 0, 8, 0);
      for (const x of [-10, 10]) add(new THREE.BoxGeometry(3, 16.6, 14.6), brass, x, 8, 0);
      const lid = new THREE.Group(); lid.position.set(-17, 16, 0); group.add(lid);
      const top = add(new THREE.BoxGeometry(34, 6, 14), leather, 17, 3, 0); lid.add(top);
      const handle = add(new THREE.TorusGeometry(6, 1.2, 8, 20, Math.PI), brass, 17, 6, 0); lid.add(handle);
      group.userData.lid = lid;
    }, (t, group) => {
      group.userData.lid.rotation.z = open(t) * 2.1 + show(t, .5, 1.1, .2) * .8;
      const shiver = Math.sin(t * 60) * .07 * P(t, 1.2, 2.25) * (1 - open(t));
      return { x: -112, y: lerp(120, 6, back(P(t, .2, .7))), z: 2, ry: .45, rz: shiver, a: 1 - P(t, 4.8, 5.4) };
    });
    /* герой пірнає у валізу */
    k.onTick(t => { k.state.ghost = show(t, .8, 2.3, .3); });
    k.ribbon(t => { const q = P(t, .75, 1.15); const path = u => along(k.at("chest"), [-112, 20, 6], u, 30); return q > 0 && q < 1 ? { pts: trail(t, path, q, .5), width: u => 12 * u, a: 1 - P(q, .8, 1) } : null; }, { color: 0x60f0c8 });
    k.ribbon(t => { const q = P(t, 2.3, 2.7); const path = u => along([-112, 20, 6], k.at("chest"), u, 40); return q > 0 && q < 1 ? { pts: trail(t, path, q, .5), width: u => 12 * u, a: 1 - P(q, .8, 1) } : null; }, { color: 0x60f0c8 });
    k.flash(2.3, [-112, 20, 8], 0x60ffc8, { size: 160, life: .7, power: 1.6 }); k.shake(2.3, 2.4, .5);
    k.wave(2.3, [-112, 22, 8], 0x90ffd8, { size: 200 }); k.burst(2.3, [-112, 22, 10], { n: 80, speed: 80, size: 2.4, colors: [0xffffff, 0x60ffc8, 0x60c040] });
    k.puff(2.4, [-112, 18, 0], { n: 40, spread: 66, size: 34, color: 0x3a8a48, alpha: .55, life: 2.6 });
    k.many(new THREE.PlaneGeometry(6, 8), k.mat(0xf0ecd8, { side: THREE.DoubleSide, glow: .3 }), 22, (i, t, o) => {
      const q = P(t, 2.3 + hash(i) * .15, 4.8);
      if (q <= 0 || q >= 1) return;
      o.x = -112 + (hash(i + 1) - .5) * 130 * out(q); o.y = 24 + (hash(i + 2) * 90) * out(q) - 60 * q * q; o.z = 10 + (hash(i + 3) - .5) * 40; o.rx = q * 9 + i; o.ry = q * 7; o.a = 1 - P(q, .8, 1);
    });
    for (let j = 0; j < 3; j++) k.ribbon(t => ({ pts: Array.from({ length: 30 }, (_, i) => { const u = i / 29, a = u * 4 + t * 2.4 + j * 2.1; return [Math.cos(a) * (30 + u * 10), 20 + j * 22 + Math.sin(u * 7 - t * 5) * 5 + u * 12, Math.sin(a) * 30]; }), width: u => 7 * Math.sin(u * Math.PI), a: show(t, 2.8, 5.6, .6) * .8 }), { color: 0x20284a, core: 0x4a5a90, add: false, soft: false });
  }],

  "Mirage": ["Dust Devil · Fire Scarabs", k => {
    const power = t => out(P(t, .1, 1.2)) * (1 - P(t, 2.7, 3.3));
    const spot = t => -125 * io(P(t, 1.6, 2.7));
    k.particles("glow", 260, (i, t, p) => {
      const q = (hash(i) + t * .55) % 1, a = hash(i + 7) * TAU + t * (9 - q * 3), r = (8 + q * 40) * power(t);
      p.x = spot(t) + Math.cos(a) * r + Math.sin(t * 4 + q * 5) * 4; p.y = q * 100; p.z = Math.sin(a) * r * .55; p.s = 1.5 + hash(i + 2) * 2.2; p.w = 2.6; p.r = -.15 * Math.sin(a); p.a = power(t); p.c = i % 3 ? 0xd8a860 : 0xfff0c8;
    });
    k.particles("smoke", 40, (i, t, p) => {
      const q = i / 40, a = t * 7 + i * 2.4, r = (6 + q * 30) * power(t);
      p.x = spot(t) + Math.cos(a) * r; p.y = q * 100; p.z = Math.sin(a) * r * .5 - 6; p.s = 20 + q * 30; p.r = a; p.a = .34 * power(t); p.c = 0xa07840;
    }, { add: false, order: 1 });
    k.onTick(t => { k.state.ghost = .6 * show(t, .5, 1.7, .3); });
    const shell = k.mat(0x20c8a8, { metal: .8, rough: .25, glow: .55 });
    k.many(new THREE.SphereGeometry(1, 12, 10), shell, 12, (i, t, o) => {
      const q = P(t, 2.9 + i * .06, 5.6), a = t * 3 + i * TAU / 12;
      if (q <= 0) return;
      o.x = lerp(k.at("handR")[0], -70 + Math.cos(a) * 75, out(P(q, 0, .4))); o.y = lerp(k.at("handR")[1], 55 + Math.sin(a * 1.6) * 32, out(P(q, 0, .4))); o.z = Math.sin(a) * 30; o.sx = 3.6; o.sy = 2.4; o.sz = 1.6; o.rz = a + Math.PI / 2; o.a = 1 - P(q, .85, 1);
    });
    k.particles("glow", 72, (i, t, p) => {
      const j = i % 12, q = P(t, 2.9 + j * .06, 5.6), age = Math.floor(i / 12) * .045, a = (t - age) * 3 + j * TAU / 12;
      if (q <= 0 || q >= 1) return;
      p.x = lerp(k.at("handR")[0], -70 + Math.cos(a) * 75, out(P(q, 0, .4))); p.y = lerp(k.at("handR")[1], 55 + Math.sin(a * 1.6) * 32, out(P(q, 0, .4))); p.z = Math.sin(a) * 30 - 2; p.s = 11 - Math.floor(i / 12) * 1.5; p.a = .8 - age * 2.4; p.c = 0xff7a20;
    });
    k.flash(2.75, [-125, 40, 8], 0xffb050, { size: 100 }); k.shake(2.75, 1.4);
    k.puff(2.75, [-125, 20, 8], { n: 30, spread: 55, size: 30, color: 0xb08a50, alpha: .6 });
    k.light(() => ({ x: -55, y: 40, z: 30, color: 0xffa040, power: .45 }));
  }],

  "Vyper": ["Petrifying Bola", k => {
    const stone = k.mat(0x6a8a30, { rough: .5, glow: .35 }), hit = [-130, 46, 6];
    const centre = t => { const q = inn(P(t, 1.45, 1.9)); return along([k.at("handR")[0] - 16, 88, 8], hit, q, 8); };
    const ball = (t, s) => { const c = centre(t), a = t * (8 + P(t, 0, 1.4) * 12) + (s > 0 ? 0 : Math.PI), r = 17 * out(P(t, .2, .8)); return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r * .4, c[2] + Math.sin(a) * r * .7]; };
    for (const s of [1, -1]) {
      k.prop(add => add(new THREE.IcosahedronGeometry(4.2, 0), stone), t => t > .2 && t < 1.9 ? { x: ball(t, s)[0], y: ball(t, s)[1], z: ball(t, s)[2], rx: t * 8, ry: t * 6 } : null);
      k.ribbon(t => t > .2 && t < 1.9 ? { pts: Array.from({ length: 20 }, (_, i) => ball(t - (19 - i) * .009, s)), width: u => 7 * u, a: .9 } : null, { color: 0x80e020 });
      k.ribbon(t => t > .2 && t < 1.9 ? { pts: [centre(t), ball(t, s)], width: 1.4, a: 1 } : null, { color: 0xc8c090, max: 2 });
    }
    k.flash(1.9, hit, 0xa0ff30, { size: 110, life: .6, power: 1.2 }); k.shake(1.9, 2);
    k.burst(1.9, hit, { n: 70, speed: 70, size: 2.4, colors: [0xe0ffa0, 0x70c020] });
    /* кам'яна кірка наростає на місці удару */
    k.many(new THREE.DodecahedronGeometry(1), k.mat(0x8a8f84, { rough: .95 }), 40, (i, t, o) => {
      const grow = back(P(t, 1.92 + i * .015, 2.2 + i * .015)), fall = P(t, 3.9 + hash(i) * .5, 5);
      const a = hash(i) * TAU, b = hash(i + 1) * 2 - 1, r = Math.sqrt(1 - b * b);
      o.x = hit[0] + Math.cos(a) * r * 15; o.y = hit[1] + b * 24 - fall * fall * 70; o.z = hit[2] + Math.sin(a) * r * 12; o.rx = i; o.ry = i * 2; o.s = (4 + hash(i + 2) * 5) * grow; o.a = P(t, 1.92, 2) * (1 - P(fall, .8, 1));
    });
    /* отруйна змія повзе понад землею */
    for (const [w, c] of [[8, 0x40700c], [2.4, 0xb8ff40]]) k.ribbon(t => { const head = lerp(40, -215, io(P(t, .4, 4.6))); return { pts: Array.from({ length: 40 }, (_, i) => { const x = head + (39 - i) * 2.6; return [x, 9 + Math.sin(x / 9) * 5, 16]; }), width: u => w * (.2 + u * .8), a: show(t, .4, 5.2, .5) }; }, { color: c, add: false, soft: false });
    fire(k, "handL", { colors: [0xe8ffa0, 0x80d020, 0x306008], size: 8, height: 11 });
    k.motes({ n: 30, tex: "drop", colors: [0x90e030, 0x508a10], size: 1.8, speed: .25, rise: -1 });
    k.light(() => ({ x: -60, y: 50, z: 30, color: 0x80e030, power: .4 }));
  }],

  "Sinclair": ["Rabbit Hex", k => {
    k.decal("runes", t => ({ x: -130, y: 52, z: -10, s: 76 * back(P(t, .5, 1.3)), rz: t * .9, a: .75 * show(t, .5, 3.6, .4) }), { color: 0xb060ff });
    k.decal("runes", t => ({ x: k.at("handR")[0], y: k.at("handR")[1], z: k.at("handR")[2] + 6, s: 30 * out(P(t, .2, .8)), rz: -t * 2, a: .7 * show(t, .2, 2.1, .3) }), { color: 0xffd060 });
    charge(k, "handR", 0xc060ff, .3, 1.7, { size: 22 });
    for (let j = 0; j < 3; j++) k.ribbon(t => {
      const q = P(t, 1.4 + j * .1, 1.95 + j * .1);
      const path = u => { const [x, y, z] = along(k.at("handR"), [-130, 40, 6], u), a = u * 12 + j * TAU / 3, r = Math.sin(u * Math.PI) * 14; return [x, y + Math.sin(a) * r, z + Math.cos(a) * r]; };
      return q > 0 && q < 1 ? { pts: trail(t, path, q, .45), width: u => 4.4 * u, a: 1 - P(q, .8, 1) } : null;
    }, { color: j ? 0xb050ff : 0xffd060 });
    k.flash(2, [-130, 40, 8], 0xd080ff, { size: 130, life: .7, power: 1.2 }); k.shake(2, 1.4);
    k.puff(2, [-130, 30, 6], { n: 30, spread: 34, size: 30, color: 0xc8a8f0, alpha: .75, add: false, life: 1.5 });
    k.burst(2, [-130, 40, 10], { n: 70, speed: 66, size: 3.4, colors: [0xffffff, 0xffd860, 0xc070ff], tex: "star", stretch: 1, gravity: 20, life: 1.5 });
    /* кролик: білий, округлий, стрибає */
    const fur = k.mat(0xf4f0fa, { rough: .95, glow: .18 }), pink = k.mat(0xff9ac0, { rough: .8, glow: .25 }), black = k.mat(0x201018, { rough: .3 });
    for (const [x0, delay, size] of [[-130, 0, 1.45], [-180, .25, 1], [-86, .4, .85]]) k.prop(add => {
      const ball = new THREE.SphereGeometry(1, 22, 18);
      add(ball, fur, 2, 8, 0).scale.set(9, 7.4, 7);
      add(ball, fur, -6, 15, 0).scale.set(5.6, 5.4, 5.2);
      add(ball, fur, 11, 9, 0).scale.setScalar(3);
      for (const z of [-2.4, 2.4]) {
        add(new THREE.CapsuleGeometry(1.5, 8, 6, 10), fur, -4.4, 24, z, z * .1, 0, -.3);
        add(new THREE.CapsuleGeometry(.7, 6.4, 4, 8), pink, -5, 23.8, z + Math.sign(z) * 1.1, z * .1, 0, -.3);
        add(ball, black, -10, 16.4, z * 1.5).scale.setScalar(.95);
        add(ball, fur, -3, 1.8, z * 2).scale.set(4.4, 1.9, 2);
      }
      add(ball, pink, -11.7, 14.4, 0).scale.setScalar(.9);
    }, t => {
      const q = t - 2.08 - delay;
      if (q < 0 || t > 5.6) return null;
      const hop = Math.abs(Math.sin(q * 5.2)), land = 1 - (1 - hop) * .14;
      return { x: x0 - Math.max(0, q - .6) * 14, y: 8 + hop * 14 * P(q, .4, .7), z: 6, ry: -.35, s: size * back(P(q, 0, .3)), sy: land, a: 1 - P(t, 5.2, 5.6) };
    });
    k.motes({ n: 30, tex: "star", colors: [0xc070ff, 0xffd860], size: 3, speed: .1 });
    k.light(() => ({ x: -60, y: 50, z: 30, color: 0xa850f0, power: .45 }));
  }],

  "Mina": ["Nox Nostra", k => {
    k.decal("moon", t => ({ x: -72, y: 74 + out(P(t, 0, 1.4)) * 6, z: -55, s: 46, a: .9 * show(t, 0, 5.8, .8) }), { color: 0xd02848, order: 0 });
    k.particles("bat", 90, (i, t, p) => {
      const born = .7 + hash(i) * 1.6, q = P(t, born, born + 1.7 + hash(i + 1));
      if (q <= 0 || q >= 1) return;
      const o = k.at("chest"), a = hash(i + 2) * TAU;
      p.x = o[0] - q * (150 + hash(i + 3) * 120) + Math.sin(q * 7 + i) * 14; p.y = o[1] + Math.sin(a + q * 6) * (10 + q * 45) + (hash(i + 4) - .5) * 10; p.z = Math.cos(a + q * 6) * 28;
      p.s = 5 + hash(i + 5) * 11; p.h = .35 + .65 * Math.abs(Math.sin(t * 17 + i)); p.r = Math.sin(q * 9 + i) * .3; p.a = P(q, 0, .12) * (1 - P(q, .85, 1)); p.c = i % 4 ? 0x16040a : 0xa0142c;
    }, { add: false });
    k.puff(.5, () => k.at("chest"), { n: 34, spread: 40, size: 30, color: 0x50081c, alpha: .65, life: 2.4 });
    k.onTick(t => { k.state.ghost = .7 * show(t, .9, 2.2, .4); k.state.tint = .35 * show(t, .7, 2.4, .4); k.state.tintColor = 0xa01030; });
    k.flash(2.5, [-120, 55, 6], 0xff2048, { size: 130, life: .8 }); k.wave(2.5, [-120, 55, 8], 0xff4060, { size: 190, life: 1 }); k.shake(2.5, 1.5);
    k.motes({ n: 36, tex: "drop", colors: [0xc01830, 0x70081c], size: 1.6, speed: .22, rise: -1 });
    k.light(() => ({ x: -50, y: 80, z: 20, color: 0xd01838, power: .55 }));
  }],

  "Drifter": ["Eternal Night", k => {
    k.particles("smoke", 80, (i, t, p) => {
      const close = out(P(t, .2, 1.3)) * (1 - P(t, 4.4, 5.4)), a = hash(i) * TAU + t * .16;
      p.x = -70 + Math.cos(a) * (70 + hash(i + 1) * 130) * (1.5 - close * .5); p.y = 50 + Math.sin(a) * (34 + hash(i + 2) * 34); p.z = -30 + hash(i + 3) * 20;
      p.s = 50 + hash(i + 4) * 40; p.r = a + t * .2; p.a = .85 * close; p.c = i % 5 ? 0x030101 : 0x24060a;
    }, { add: false, order: 1 });
    k.onTick(t => { k.state.dark = .7 * show(t, .5, 2.6, .5); });
    const spots = [[-150, 68, .9], [-86, 40, 1.5], [-190, 36, 2.1]];
    k.particles("glow", 12, (i, t, p) => {
      const j = Math.floor(i / 4), side = i % 2 ? 4.5 : -4.5, halo = i % 4 > 1, [x, y, at] = spots[j];
      p.x = x + side; p.y = y; p.z = 0; p.s = halo ? 15 : 5.5; p.h = halo ? 1 : .5; p.r = side > 0 ? .3 : -.3; p.a = show(t, at, at + .75, .1) * (halo ? .6 : 1); p.c = halo ? 0xc00808 : 0xffc0a0;
    }, { depth: false });
    [[1.75, [-82, 54], -.6], [2.3, [-150, 56], 3.6], [2.95, [-40, 52], -.9]].forEach(([at, c, tilt], j) => {
      for (let i = -1; i <= 1; i++) slash(k, at + Math.abs(i) * .02, [c[0] + i * 9, c[1] - i * 4], { r: 58, from: 2.3, sweep: -2.4, color: 0xff1808, width: 9, tilt, squash: .7, life: .75 });
      k.flash(at + .04, [c[0], c[1], 14], 0xff2010, { size: 90, power: 1.2 }); k.shake(at + .04, 1.2 + j * .6);
      k.burst(at + .06, [c[0], c[1], 14], { n: 40, speed: 55, size: 2, colors: [0xff5030, 0x900800], seed: j * 13 });
    });
    k.motes({ n: 40, colors: [0xff2a18, 0x8a0808], size: 1.5, speed: .1 });
    k.light(t => ({ x: 30, y: 80, z: -10, color: 0xff1808, power: .8 * show(t, .5, 5, .6) }));
  }],

  "Venator": ["Ira Domini", k => {
    const gold = k.mat(0xffd060, { metal: .7, rough: .25, glow: .6 }), wood = k.mat(0x8a5a30, { rough: .7 }), steel = k.mat(0xd0ccc0, { metal: .85, rough: .3 });
    const hit = [-150, 40, 6];
    const stake = holy => add => {
      add(new THREE.CylinderGeometry(1.1, 1.1, 16, 8), holy ? gold : wood, 0, 0, 0, 0, 0, Math.PI / 2);
      add(new THREE.ConeGeometry(2.2, 6, 4), holy ? gold : steel, 11, 0, 0, 0, 0, -Math.PI / 2);
      if (holy) add(new THREE.BoxGeometry(1.2, 9, 1.2), gold, -4, 0, 0);
    };
    [.9, 1.45, 2.3].forEach((at, i) => {
      const holy = i === 2;
      k.prop(stake(holy), t => { const load = back(P(t, .15 + i * .2, .5 + i * .2)); return t < at ? { x: -36 - i * 13, y: 88 + Math.sin(t * 3 + i) * 2, z: 8, rz: Math.PI, s: load * (holy ? 1.2 : 1), a: load > 0 ? 1 : 0 } : null; });
      throwProp(k, stake(holy), { at, dur: .2, from: () => k.at("weapon"), to: hit, size: holy ? 1.7 : 1.1 });
      k.ribbon(t => { const q = P(t, at, at + .42); return q > 0 && q < 1 ? { pts: trail(t, u => along(k.at("weapon"), hit, u), P(q, 0, .48), 1), width: u => (holy ? 11 : 4) * u, a: 1 - P(q, .48, 1) } : null; }, { color: holy ? 0xffc030 : 0xc8b080 });
      k.flash(at, () => k.at("weapon"), holy ? 0xffd060 : 0xffc890, { size: holy ? 70 : 40, power: holy ? 1.2 : .6 });
      k.burst(at + .2, hit, { n: holy ? 100 : 26, speed: holy ? 90 : 38, size: 2.2, colors: [0xffffff, 0xffd870], seed: i * 7 });
      k.shake(at, holy ? 2 : .6, .3);
    });
    k.plane("pillar", t => { const a = show(t, 2.5, 4, .15); return { x: hit[0], y: 60, z: 2, sx: 52 * (1 - P(t, 3.3, 4) * .6), sy: 120, a }; }, { color: 0xffb830, order: 4, depth: false });
    k.decal("runes", t => ({ x: hit[0], y: 10, z: 8, rx: -1.25, s: 90 * out(P(t, 2.5, 3)), rz: t * .5, a: show(t, 2.5, 4.6, .3) }), { color: 0xffc040 });
    k.flash(2.5, hit, 0xffd060, { size: 170, life: .9, power: 1.6 }); k.wave(2.5, hit, 0xffe090, { size: 220 }); k.shake(2.5, 2.8, .6);
    k.motes({ n: 34, tex: "star", colors: [0xffd870, 0xfff4c8], size: 2.6, speed: .12 });
    k.light(() => ({ x: -60, y: 70, z: 30, color: 0xffc860, power: .35 }));
  }],

  "Victor": ["Shocking Reanimation", k => {
    const revive = 2.3;
    k.onTick(t => {
      const down = io(P(t, .6, 1.2)) * (1 - back(P(t, revive, revive + .35)));
      k.state.rz = .28 * down; k.state.dy = -16 * down; k.state.dark = .75 * show(t, .7, revive + .05, .4); k.state.gray = .9 * show(t, .7, revive + .05, .4);
      k.state.tint = .55 * (1 - P(t, revive, revive + .9)) * P(t, revive - .05, revive); k.state.tintColor = 0x60ff90;
    });
    /* кардіограма: б'ється, завмирає, оживає */
    const beat = time => { const dead = time > 1 && time < revive, q = (time * 1.6) % 1; return dead ? 0 : q < .08 ? q / .08 : q < .18 ? 1 - (q - .08) / .05 : q < .28 ? -1 + (q - .18) / .1 : 0; };
    for (const [w, c, from, to] of [[3.4, 0xff2840, 0, revive], [3.4, 0x40ff80, revive, 9]]) k.ribbon(t => {
      const head = lerp(-200, -30, (t * .34) % 1);
      return t >= from && t < to ? { pts: Array.from({ length: 48 }, (_, i) => { const x = head - 100 + i * 100 / 47, time = t - (head - x) / 62; return [x, 18 + beat(time) * (time > revive ? 26 : 15), 10]; }), width: u => w * (.3 + u * .9), a: 1 } : null;
    }, { color: c });
    for (let j = 0; j < 6; j++) for (const w of [4.4, 1.8]) k.ribbon(t => {
      const q = t - revive + .25;
      if (q < 0 || q > 1.3) return null;
      const top = [(j - 2.5) * 34, 108, -6], frame = Math.floor(t * 22) * 5 + j;
      return hash(frame) > .3 || q < .4 ? { pts: k.jag(top, k.at(j % 2 ? "chest" : "head"), frame + w, 8, 16), width: w, a: 1 - P(q, .5, 1.3) } : null;
    }, { color: 0x40ff70 });
    arcs(k, () => k.at("handL"), () => k.at("handR"), 0x60ff90, { from: revive, n: 4, rough: 9 });
    arcs(k, () => k.at("head"), t => { const h = k.at("chest"), a = Math.floor(t * 8) * 2.4; return [h[0] + Math.cos(a) * 26, h[1] + Math.sin(a) * 30, h[2]]; }, 0xa0ffc0, { from: revive, n: 3 });
    k.flash(revive, () => k.at("chest"), 0x50ff80, { size: 170, life: .9, power: 2.2 }); k.shake(revive, 3, .7);
    k.wave(revive, () => k.at("chest"), 0x80ffa0, { size: 260, life: 1 }); k.wave(revive + .3, () => k.at("chest"), 0x40d060, { size: 220, life: 1 });
    k.burst(revive, () => k.at("chest"), { n: 100, speed: 90, size: 2.2, colors: [0xffffff, 0x60ff90] });
    k.light(t => t > revive ? { x: -30, y: 60, z: 30, color: 0x40ff70, power: .4 + (hash(Math.floor(t * 18)) > .6 ? .35 : 0) } : null);
  }],

  "Paige": ["Rallying Charge", k => {
    const book = () => { const o = k.at("handL"); return [o[0] - 30, o[1] + 10, o[2] + 4]; };
    const paper = k.mat(0xf4ead0, { side: THREE.DoubleSide, glow: .45 }), cover = k.mat(0x7a2a30, { rough: .6 });
    k.prop(add => {
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(14, 19, 1.4), cover, s * 7, 0, -1.6 + .2, 0, -s * .35);
        add(new THREE.BoxGeometry(12.6, 17, 1), paper, s * 6.4, 0, 0, 0, -s * .35);
      }
    }, t => { const [x, y, z] = book(); return { x, y: y + Math.sin(t * 2.4) * 1.6, z, rx: -.35, s: back(P(t, .15, .7)) }; });
    k.particles("glow", 2, (i, t, p) => { const [x, y, z] = book(); p.x = x; p.y = y + 5; p.z = z - 3; p.s = i ? 26 : 56; p.a = (i ? .9 : .5) * P(t, .3, 1); p.c = i ? 0xfff0c0 : 0x50a8ff; });
    k.many(new THREE.PlaneGeometry(4.6, 6), paper, 34, (i, t, o) => {
      const q = (t * .42 + hash(i)) % 1, [x, y, z] = book(), a = q * 9 + i, r = 6 + q * 34;
      o.x = x + Math.cos(a) * r; o.y = y + q * 56; o.z = z + Math.sin(a) * r * .5; o.rx = a; o.ry = a * 1.4; o.a = Math.sin(q * Math.PI) * show(t, .6, 5, .5);
    });
    /* примарна кіннота */
    for (let layer = 0; layer < 3; layer++) k.particles("horse", 3, (i, t, p) => {
      const at = 1.5 + i * .5 + layer * .17, q = P(t, at, at + 1.6);
      if (q <= 0 || q >= 1) return;
      const s = 1 - layer * .2, gallop = Math.sin(t * 14 + i * 2 + layer);
      p.x = lerp(20, -280, q); p.y = 20 + layer * 15 + Math.abs(gallop) * 4; p.z = 10 - layer * 16; p.s = 58 * s; p.h = .5; p.r = gallop * .05;
      p.a = Math.min(1, q * 7) * (1 - P(q, .85, 1)) * (.95 - layer * .2); p.c = layer ? 0x3a80d8 : 0x90d0ff;
    }, { add: true });
    k.particles("glow", 80, (i, t, p) => { const q = (t * 1.2 + hash(i)) % 1; p.x = lerp(0, -260, q); p.y = 6 + hash(i + 1) * 22; p.z = 6; p.s = 3 + hash(i + 2) * 5; p.w = 3; p.a = .7 * show(t, 1.6, 4, .4) * (1 - q); p.c = 0x60b0ff; });
    k.wave(1.5, book, 0x90d0ff, { size: 120 }); k.flash(1.5, book, 0x60b0ff, { size: 100 }); [1.7, 2.2, 2.7, 3.2].forEach(at => k.shake(at, .8, .35));
    k.light(() => { const [x, y] = book(); return { x, y, z: 30, color: 0x80c0ff, power: .5 }; });
  }],

  "The Doorman": ["Doorway · Luggage Cart", k => {
    const brass = k.mat(0xe8bc60, { metal: .85, rough: .28, glow: .2 }), wood = k.mat(0x5a3018, { rough: .55 }), red = k.mat(0x8a2a30, { rough: .5 }), blue = k.mat(0x2a5068, { rough: .5 });
    const near = -62, far = -168, open = t => back(P(t, .2, .9)) * (1 - inn(P(t, 4.2, 4.7)));
    for (const [x, turn] of [[near, -.45], [far, .45]]) {
      k.plane("portal", t => ({ x, y: 36, z: -2, ry: turn, sx: 28 * open(t), sy: 56 * open(t), a: open(t) > .02 ? 1 : 0 }), { color: 0xffa830, color2: 0xfff0c0, add: false, order: 0 });
      k.prop(add => {
        for (const s of [-1, 1]) add(new THREE.BoxGeometry(3.4, 58, 5), brass, s * 15.6, 29, 0);
        add(new THREE.TorusGeometry(15.6, 1.7, 8, 32, Math.PI), brass, 0, 58, 0);
        add(new THREE.BoxGeometry(37, 3, 6), brass, 0, 1, 0);
        add(new THREE.BoxGeometry(14, 55, 2), wood, -21, 29, 7, 0, 1.15);
        add(new THREE.SphereGeometry(1.7, 12, 10), brass, -23, 29, 13);
      }, t => ({ x, y: 6, z: -1, ry: turn, s: open(t) }));
      k.particles("glow", 1, (i, t, p) => { p.x = x; p.y = 38; p.z = -8; p.s = 100; p.a = .42 * open(t); p.c = 0xffb040; });
    }
    /* візок заїжджає в одні двері й вилітає з інших */
    const cart = add => {
      add(new THREE.BoxGeometry(22, 2, 12), brass, 0, 5, 0);
      add(new THREE.BoxGeometry(14, 9, 9), red, -2, 11, 0); add(new THREE.BoxGeometry(10, 7, 8), blue, -1, 19, 0);
      add(new THREE.TorusGeometry(9, .8, 8, 24, Math.PI), brass, 2, 24, 0);
      for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(.8, .8, 20, 8), brass, s * 9 + 2, 15, 0); add(new THREE.TorusGeometry(2.6, 1, 8, 16), wood, s * 8, 2.6, 5); }
    };
    k.prop(cart, t => { const q = P(t, 1, 1.7); return q > 0 && q < 1 ? { x: lerp(-6, near, inn(q)), y: 2, z: 14, s: 1 - P(q, .75, 1), rz: .05 } : null; });
    k.prop(cart, t => { const q = P(t, 2, 2.6); return q > 0 ? { x: lerp(far, -245, out(q)), y: 2 + Math.sin(q * Math.PI) * 10, z: 14, s: back(P(q, 0, .3)), rz: -.12 * (1 - q), a: 1 - P(t, 3.2, 3.6) } : null; });
    for (const [at, x] of [[1.6, near], [2, far]]) { k.flash(at, [x, 24, 12], 0xffc050, { size: 90, power: 1 }); k.burst(at, [x, 24, 14], { n: 50, speed: 55, size: 2, colors: [0xfff0c0, 0xffb040], seed: x }); k.shake(at, 1.2, .3); }
    for (let i = 0; i < 3; i++) k.wave(3 + i * .22, () => k.at("handR"), 0xffd880, { size: 70 + i * 24, life: .8 });
    k.motes({ n: 26, colors: [0xffd070], size: 1.6, speed: .09 });
    k.light(() => ({ x: -60, y: 40, z: 30, color: 0xffb040, power: .45 }));
  }],

  "Billy": ["Bashdown · Chain Gang", k => {
    k.onTick(t => { const up = Math.sin(P(t, .7, 1.45) * Math.PI); k.state.dy = up > 0 && t < 1.45 ? up * 24 : 0; k.state.rz = -.1 * show(t, 1.4, 1.9, .1); });
    k.flash(1.45, [-18, 6, 14], 0xff8040, { size: 140, life: .6, power: 1.6 }); k.shake(1.45, 3.4, .7);
    k.wave(1.45, [-20, 8, 14], 0xff7030, { size: 280, squash: .22, life: .9 }); k.wave(1.55, [-20, 8, 14], 0xffd050, { size: 220, squash: .22 });
    k.puff(1.45, [-20, 6, 10], { n: 44, spread: 75, size: 30, color: 0x8a6450, alpha: .65, squash: .25, rise: 22 });
    rubble(k, 1.45, [-20, 3, 6], { n: 30, color: 0x6a4838, spread: 85, up: 75 });
    k.burst(1.45, [-18, 6, 16], { n: 70, speed: 75, size: 2.4, colors: [0xfff0b0, 0xff8030], up: 30 });
    [[-190, 46], [-138, 24], [-112, 66], [-70, 30]].forEach(([x, y], i) => {
      const end = t => { const pull = io(P(t, 3, 3.6)); return [lerp(x, k.at("handR")[0] - 40 + i * 7, pull), lerp(y, 40 + i * 6, pull), 4]; };
      chain(k, t => {
        const q = out(P(t, 2.1 + i * .08, 2.45 + i * .08));
        return q > 0 && t < 4.8 ? { a: k.at("handR"), b: along(k.at("handR"), end(t), q), slack: 1.2 - P(t, 3, 3.4), alpha: 1 - P(t, 4.4, 4.8) } : null;
      }, { n: 34, sag: 9, glow: .18 });
      k.flash(2.45 + i * .08, [x, y, 8], 0xff9040, { size: 46, power: .5 }); k.burst(2.45 + i * .08, [x, y, 8], { n: 22, speed: 32, size: 1.8, colors: [0xffffff, 0xffb040], seed: i * 5 });
      k.particles("glow", 1, (j, t, p) => { const [px, py] = end(t); p.x = px; p.y = py; p.z = 6; p.s = 20; p.a = .85 * show(t, 2.45 + i * .08, 4.5, .15); p.c = 0xff6a20; });
    });
    fire(k, "handR", { size: 9, height: 12, from: .2 });
    k.motes({ n: 30, colors: [0xff8a40], size: 1.6, speed: .2 });
    k.light(() => ({ x: -40, y: 30, z: 30, color: 0xff7030, power: .4 }));
  }],

  "Graves": ["Jar of Dead · Grasping Hands", k => {
    const glass = k.mat(0x60ffa0, { opacity: .55, rough: .05, glow: .6 }), lid = k.mat(0x3a3020, { metal: .6, rough: .5 }), hit = [-120, 10, 8];
    const jar = add => { add(lathe([[0, -6], [4.6, -6], [5.4, -3], [5.4, 2], [3, 5], [3, 6], [0, 6]]), glass); add(new THREE.CylinderGeometry(3.4, 3.4, 2, 16), lid, 0, 6.6, 0); };
    throwProp(k, jar, { at: .6, dur: .55, from: () => k.at("handR"), to: hit, lift: 46, spin: 7, size: 1.3, point: false });
    k.flash(1.15, hit, 0x50ff90, { size: 110, life: .6, power: 1.4 }); k.shake(1.15, 1.8);
    k.burst(1.15, hit, { n: 60, speed: 58, size: 2.2, colors: [0xd0ffe0, 0x40e080], up: 24 });
    k.particles("skull", 18, (i, t, p) => {
      const q = P(t, 1.2 + i * .11, 3.4 + i * .11);
      if (q <= 0 || q >= 1) return;
      p.x = hit[0] + (hash(i) - .5) * 110 * out(q) + Math.sin(q * 9 + i) * 7; p.y = hit[1] + q * 96; p.z = (hash(i + 2) - .5) * 30 + 8; p.s = 8 + hash(i + 3) * 9; p.r = Math.sin(q * 6 + i) * .3; p.a = (1 - q) * P(q, 0, .1); p.c = 0x90ffc0;
    });
    /* примарні руки проростають із землі */
    const hands = [[-200, 1.9, 1], [-166, 1.5, .8], [-134, 2.1, 1.2], [-94, 1.7, .95], [-60, 2.3, .8], [-228, 2.4, .75]];
    hands.forEach(([x, at, s], h) => {
      const grow = t => back(P(t, at, at + .55)) * (1 - P(t, 4.6, 5.4));
      const wrist = t => [x + Math.sin(t * 2.6 + h) * 4 * s, 42 * s * grow(t), 6 + (h % 3) * 5];
      k.ribbon(t => grow(t) > .02 ? { pts: Array.from({ length: 12 }, (_, i) => along([x, -4, wrist(t)[2]], wrist(t), i / 11, 0)), width: u => (12 - u * 4.6) * s, a: .95 } : null, { color: 0x1a7a48, core: 0x90ffc0 });
      [-1.05, -.45, .05, .55, 1.3].forEach((spread, f) => k.ribbon(t => {
        const g = grow(t), len = (f === 4 ? 10 : 17) * s * g, curl = P(t, at + .5, at + 1.1) * (.9 + Math.sin(t * 4 + h) * .25);
        if (g <= .02) return null;
        let [px, py, pz] = wrist(t), ang = Math.PI / 2 - spread * .6;
        const pts = [[px, py, pz]];
        for (let i = 1; i <= 8; i++) { ang += curl * .2 * (spread >= 0 ? 1 : -1); px += Math.cos(ang) * len / 8; py += Math.sin(ang) * len / 8; pts.push([px, py, pz]); }
        return { pts, width: u => 4.8 * s * (1 - u * .8), a: .95 };
      }, { color: 0x2ab068, core: 0xd0ffe4 }));
      k.puff(at, [x, 4, 10], { n: 8, spread: 14, size: 18, color: 0x1a4a30, alpha: .7, seed: h * 3 });
    });
    k.motes({ n: 40, colors: [0x50ff90, 0x208a50], size: 1.8, speed: .15 });
    k.puff(1.15, [-120, 8, -6], { n: 34, spread: 90, size: 40, color: 0x0c3a22, alpha: .6, life: 4, squash: .2, rise: 8 });
    k.light(t => ({ x: -55, y: 20, z: 30, color: 0x30ff80, power: t > 1.15 ? .55 : .2 }));
  }],

  "Apollo": ["Riposte · Itani Lo Sahn", k => {
    const sword = () => k.at("weapon");
    /* відбита куля */
    k.ribbon(t => { const q = P(t, .35, .75); return q > 0 && q < 1 ? { pts: trail(t, u => along([-230, 40, 8], sword(), u), q, .35), width: u => 4 * u, a: 1 } : null; }, { color: 0xffa040 });
    k.ribbon(t => { const q = P(t, .75, 1.05); return q > 0 && q < 1 ? { pts: trail(t, u => along(sword(), [-180, 118, 8], u), q, .4), width: u => 4 * u, a: 1 - q * .5 } : null; }, { color: 0xffc860 });
    k.flash(.75, sword, 0xffd880, { size: 80, power: 1.2 }); k.burst(.75, sword, { n: 46, speed: 50, size: 1.8, colors: [0xffffff, 0xffc040] }); k.shake(.75, 1, .25);
    /* усе завмирає перед випадом */
    k.onTick(t => { k.state.gray = .9 * show(t, 1.3, 2.55, .3); k.state.dark = .45 * show(t, 1.3, 2.55, .3); k.state.dx = 14 * show(t, 1.6, 2.5, .3) - 30 * show(t, 2.55, 3.4, .08); });
    charge(k, "weapon", 0xff2838, 1.35, 2.55, { size: 22, n: 54, reach: 48 });
    k.particles("glow", 50, (i, t, p) => { p.x = -200 + hash(i) * 230; p.y = hash(i + 1) * 100; p.z = (hash(i + 2) - .5) * 30; p.s = 1.6; p.a = .8 * show(t, 1.4, 2.55, .3); p.c = 0xffe8d8; });
    for (const [w, c] of [[22, 0x8a0818], [9, 0xff2838], [2.4, 0xffffff]]) k.ribbon(t => {
      const q = t - 2.58;
      return q > 0 && q < 1 ? { pts: trail(t, u => along(sword(), [-280, 50, 14], u), out(P(q, 0, .12)), 1), width: u => w * (.2 + Math.sin(u * Math.PI) * .9) * (1 - P(q, .3, 1)), a: 1 - P(q, .4, 1) } : null;
    }, { color: c });
    k.flash(2.62, [-130, 55, 14], 0xff3040, { size: 140, life: .5, power: 1.6 }); k.shake(2.62, 2.8, .5);
    k.wave(2.62, [-130, 55, 10], 0xff6070, { size: 100, squash: 1.7, life: .7 });
    slash(k, 3.05, [-130, 54], { r: 46, from: 2.3, sweep: -2.7, color: 0xff2838, width: 11, tilt: .2, life: .65 });
    k.burst(3.08, [-130, 54, 14], { n: 80, speed: 80, size: 2.2, colors: [0xffffff, 0xff6050, 0xc01020] }); k.shake(3.08, 1.6, .35);
    k.motes({ n: 24, colors: [0xff6050, 0xffd0a0], size: 1.5, speed: .08 });
    k.light(t => ({ x: -45, y: 70, z: 30, color: 0xff3040, power: .25 + show(t, 1.5, 3, .3) * .4 }));
  }],

  "Deadman Danny": ["Close The Deal", k => {
    const height = t => io(P(t, .9, 2)) * (1 - inn(P(t, 2.55, 2.8)));
    k.onTick(t => { k.state.dy = height(t) * 30; k.state.rz = .1 * height(t) - .05 * show(t, 2.75, 3.3, .1); });
    const pack = () => { const o = k.at("chest"); return [o[0] + 7, o[1] - 4, o[2] - 5]; };
    k.particles("flame", 80, (i, t, p) => {
      const q = (t * 2.4 + hash(i)) % 1, [x, y, z] = pack(), on = show(t, .75, 2.75, .2);
      p.x = x + (i % 2 ? 13 : -13) + (hash(i + 1) - .5) * 11 * q; p.y = y - q * 40; p.z = z + 10; p.s = 22 * (1 - q) + 4; p.r = Math.PI + (hash(i + 2) - .5) * .3; p.a = on * (1 - q); p.c = q < .3 ? 0xfff0c0 : q < .65 ? 0xff8a20 : 0xd83a10;
    });
    k.particles("smoke", 40, (i, t, p) => {
      const q = (t * 1.2 + hash(i)) % 1, [x, y, z] = pack();
      p.x = x + (hash(i + 1) - .5) * 40 * q; p.y = y - 20 - q * 52; p.z = z; p.s = 10 + q * 28; p.r = i + q * 3; p.a = .45 * (1 - q) * show(t, .9, 2.8, .3); p.c = 0x5a5450;
    }, { add: false, order: 1 });
    k.light(t => t > .75 && t < 2.8 ? { x: 10, y: 20, z: -5, color: 0xff7a20, power: .8 + hash(Math.floor(t * 20)) * .3 } : null);
    k.flash(2.8, [-6, 8, 16], 0xff8a28, { size: 190, life: .8, power: 2 }); k.shake(2.8, 4, .8);
    k.wave(2.8, [-10, 9, 14], 0xffc080, { size: 300, squash: .22 }); k.wave(2.92, [-10, 9, 14], 0x60e8c8, { size: 230, squash: .22 });
    k.burst(2.8, [-8, 8, 16], { n: 130, speed: 100, size: 2.6, colors: [0xfff0b0, 0xff7020, 0x80ffe0], up: 40 });
    k.puff(2.82, [-8, 8, 8], { n: 50, spread: 80, size: 36, color: 0x4a3a34, alpha: .65, squash: .35, rise: 34 });
    rubble(k, 2.8, [-8, 3, 6], { n: 36, spread: 100, up: 90 });
    /* духовні снаряди вздовж лінії */
    for (let j = 0; j < 6; j++) {
      const at = .3 + j * .14, x = -70 - j * 28;
      k.ribbon(t => { const q = P(t, at, at + .4); return q > 0 && q < 1 ? { pts: trail(t, u => along([x + 36, 112, 0], [x, 8, 6], u), q, .45), width: u => 5 * u, a: 1 } : null; }, { color: 0x40e8c0 });
      k.flash(at + .4, [x, 10, 8], 0x50ffd0, { size: 40, power: .4 }); k.burst(at + .4, [x, 10, 10], { n: 18, speed: 28, size: 1.8, colors: [0xffffff, 0x50ffd0], seed: j * 3, up: 10 });
    }
  }],

  "Rem": ["Pillow Toss · Naptime", k => {
    k.decal("moon", t => ({ x: -150, y: 76, z: -50, s: 40 * out(P(t, 0, 1.2)), a: .9 * show(t, 0, 5.8, .8) }), { color: 0xffe8a0, order: 0 });
    k.particles("star", 46, (i, t, p) => {
      p.x = -220 + hash(i) * 260; p.y = 30 + hash(i + 1) * 70; p.z = -45 + hash(i + 2) * 20; p.s = 2 + hash(i + 3) * 5; p.a = show(t, .2, 5.8, .9) * (.55 + .45 * Math.sin(t * 3 + i * 2)); p.c = i % 3 ? 0xfff0b0 : 0xb0c8ff;
    });
    k.motes({ n: 40, colors: [0x8a90ff, 0xd8b8ff, 0xfff0c8], size: 4.5, speed: .05, alpha: .45, spread: 150 });
    const cloth = k.mat(0xf4f0ff, { rough: .95, glow: .2 }), trim = k.mat(0x8a78d8, { rough: .9, glow: .2 });
    const pillow = add => {
      const soft = new THREE.SphereGeometry(1, 28, 20);
      add(soft, cloth).scale.set(13, 8.4, 5.4);
      for (const [x, y] of [[-11, 6], [11, 6], [-11, -6], [11, -6]]) add(soft, cloth, x, y).scale.set(3.4, 3, 2.2);
      add(new THREE.TorusGeometry(1, .06, 8, 40), trim, 0, 0, 5.2).scale.set(9, 5.6, 5);
    };
    const hit = [-135, 40, 8];
    for (const [at, to, size] of [[.9, hit, 1.2], [1.5, [-190, 28, 0], .8], [1.9, [-88, 56, 4], .7]]) {
      throwProp(k, pillow, { at, dur: .6, from: () => k.at("handR"), to, lift: 32, spin: 9, size, point: false });
      k.particles("feather", 36, (i, t, p) => {
        const q = P(t, at + .6, at + 3.4);
        if (q <= 0 || q >= 1) return;
        const a = hash(i + at) * TAU, v = 12 + hash(i + 2) * 42;
        p.x = to[0] + Math.cos(a) * v * out(P(q, 0, .35)) + Math.sin(q * 11 + i) * 5 * q; p.y = to[1] + Math.sin(a) * v * .7 * out(P(q, 0, .35)) - 40 * q * q; p.z = to[2] + (hash(i + 3) - .5) * 24; p.s = 5 + hash(i + 4) * 5; p.r = a + Math.sin(q * 7 + i) * 1.2; p.a = 1 - q * q; p.c = 0xffffff;
      }, { add: false });
      k.flash(at + .6, to, 0xb8b0ff, { size: 60, power: .5 });
      k.prop(pillow, t => { const q = P(t, at + .6, at + 1.15); return q > 0 ? { x: to[0] - 8 * q, y: lerp(to[1], 8 + size * 3, q * q) + Math.sin(P(t, at + 1.15, at + 1.45) * Math.PI) * 5, z: to[2], rz: .4 - q * .3 * size, s: size, a: 1 - P(t, 5.2, 5.8) } : null; });
    }
    k.shake(1.5, .8, .3);
    for (let i = 0; i < 4; i++) k.wave(2.8 + i * .5, () => k.at("head"), 0xa8b0ff, { size: 150, life: 1.3, squash: .85 });
    k.light(() => ({ x: -70, y: 85, z: 20, color: 0x8a90ff, power: .45 }));
  }],

  "Silver": ["Lycan Curse", k => {
    k.decal("moon", t => ({ x: -20, y: lerp(30, 72, out(P(t, 0, 1.5))), z: -55, s: 76, a: .95 * show(t, 0, 5.8, .8) }), { color: 0xc8d8ff, order: 0 });
    k.particles("smoke", 36, (i, t, p) => { const q = (t * .09 + hash(i)) % 1; p.x = lerp(80, -200, q); p.y = 4 + hash(i + 1) * 20; p.z = -20 + hash(i + 2) * 40; p.s = 30 + hash(i + 3) * 24; p.a = .32 * Math.sin(q * Math.PI); p.c = 0x6a7ab0; }, { add: false, order: 1 });
    k.onTick(t => {
      const beast = show(t, 1.5, 4.4, .25);
      k.state.tint = .42 * beast; k.state.tintColor = 0xa00c20; k.state.dx = -10 * show(t, 1.9, 3.1, .15);
      k.state.ry = 0;
    });
    for (let i = 0; i < 4; i++) k.wave(1.45 + i * .16, () => k.at("head"), i % 2 ? 0xff4050 : 0xc0d0ff, { size: 110 + i * 40, life: .8 });
    k.flash(1.5, () => k.at("head"), 0xff2838, { size: 120, life: .7, power: 1.6 }); k.shake(1.45, 2.2, .9);
    k.particles("glow", 4, (i, t, p) => { const o = k.at("head"), j = i % 2 ? 2.4 : -2.4; p.x = o[0] + j - 1; p.y = o[1] + 2; p.z = o[2] + 14; p.s = i < 2 ? 3.2 : 11; p.a = show(t, 1.55, 4.4, .2); p.c = i < 2 ? 0xffd0d0 : 0xff1020; }, { depth: false });
    [[2.3, [-84, 56], -.55], [2.62, [-120, 48], 3.7], [2.94, [-60, 46], -1.2]].forEach(([at, c, tilt], j) => {
      for (let i = -1; i <= 1; i++) slash(k, at, [c[0] + i * 10, c[1] - i * 3], { r: 60, from: 2.3, sweep: -2.5, color: 0xff2038, width: 9.4, tilt, squash: .66, life: .75 });
      k.flash(at + .05, [c[0], c[1], 14], 0xff3040, { size: 80 }); k.shake(at + .05, 1.4 + j * .5);
      k.burst(at + .07, [c[0], c[1], 14], { n: 36, speed: 55, size: 2, colors: [0xff4858, 0xe0e8ff], seed: j * 11 });
    });
    k.motes({ n: 30, colors: [0xa8c0ff], size: 1.6, speed: .08 });
    k.light(() => ({ x: -10, y: 85, z: -30, color: 0xa0b8ff, power: .7 }));
  }],

  "Celeste": ["Radiant Daggers", k => {
    const rainbow = [0xff5aa8, 0xffc040, 0x70ee70, 0x40c8ff, 0xb070ff], hit = [-135, 30, 6];
    k.shell(new THREE.IcosahedronGeometry(1, 0), 0xc0a0ff, t => { const s = back(P(t, .15, .9)); return { x: 0, y: 52, z: 0, sx: 40 * s, sy: 58 * s, sz: 34 * s, ry: t * .5, a: .8 * show(t, .15, 5.6, .6) }; }, { rainbow: true });
    k.motes({ n: 50, tex: "star", colors: rainbow, size: 3, speed: .1, spread: 90 });
    k.plane("pillar", t => { const form = P(t, .9, 2.35); return { x: hit[0], y: 62, z: 0, sx: (8 + form * 26) * (1 - P(t, 2.6, 3.3)), sy: 130, a: show(t, .9, 3.3, .2) }; }, { color: 0xff70d0, order: 3, depth: false });
    k.decal("runes", t => ({ x: hit[0], y: 10, z: 6, rx: -1.25, s: 80 * out(P(t, 1, 1.7)), rz: t * .8, a: show(t, 1, 3.6, .3) }), { color: 0xff80d0 });
    rainbow.forEach((color, i) => {
      const crystal = k.mat(color, { glow: .7, rough: .1, metal: .4 }), silver = k.mat(0xffffff, { glow: .5, metal: .6, rough: .2 });
      const orbit = t => { const a = t * 2.6 + i * TAU / 5, r = 34 - P(t, 1, 2.3) * 16; return [hit[0] + Math.cos(a) * r, 82 + Math.sin(a) * 8, hit[2] + Math.sin(a) * r * .6]; };
      const to = [hit[0] + (i - 2) * 11, 16, hit[2]], at = 2.3 + i * .09;
      k.prop(add => blade(add, crystal, silver, { len: 17, width: 2.6 }), t => {
        if (t < .9) return null;
        const fall = inn(P(t, at, at + .22)), [x, y, z] = along(orbit(Math.min(t, at)), to, fall);
        return { x, y, z, rz: -Math.PI / 2, ry: t * 4, s: back(P(t, .9 + i * .08, 1.4 + i * .08)), a: 1 - P(t, 4.4, 5) };
      });
      k.flash(at + .22, to, color, { size: 70, power: .7 }); k.burst(at + .22, to, { n: 30, speed: 45, size: 2.6, colors: [color, 0xffffff], tex: "star", stretch: 1, seed: i * 7, up: 16 }); k.shake(at + .22, .8, .2);
      k.wave(3 + i * .07, [hit[0], 26, 8], color, { size: 130 + i * 30, life: 1 });
    });
    k.flash(3, [hit[0], 30, 10], 0xffffff, { size: 160, life: .7, power: 1.5 }); k.shake(3, 2.4, .5);
    k.light(t => ({ x: -55, y: 60, z: 30, color: rainbow[Math.floor(t * 2.5) % 5], power: .4 }));
  }],

  "Rat King": ["Rule, Ratannia!", k => {
    const pole = k.mat(0xd8a848, { metal: .85, rough: .3, glow: .15 }), crest = sprite("crest");
    const rise = t => back(P(t, .2, .95));
    k.prop((add, group) => {
      add(new THREE.CylinderGeometry(1.1, 1.3, 96, 10), pole, 0, 48, 0);
      add(new THREE.SphereGeometry(2.8, 16, 12), pole, 0, 97, 0);
      add(new THREE.CylinderGeometry(.7, .7, 32, 8), pole, 14, 92, 0, 0, 0, Math.PI / 2);
      const cloth = add(new THREE.PlaneGeometry(27, 38, 10, 12), k.mat(0xffffff, { map: crest, side: THREE.DoubleSide, glow: .8 }), 15, 72.5, 0);
      group.userData.cloth = cloth;
    }, (t, group) => {
      const geometry = group.userData.cloth.geometry, pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) { const hang = (19 - pos.getY(i)) / 38; pos.setZ(i, Math.sin(pos.getX(i) * .22 - t * 5 + pos.getY(i) * .1) * 3.4 * hang); }
      pos.needsUpdate = true; geometry.computeVertexNormals();
      return { x: -66, y: lerp(-110, 0, rise(t)), z: -6, ry: .25, a: rise(t) > 0 ? 1 : 0 };
    });
    k.wave(.95, [-66, 10, 4], 0xffd050, { size: 210, squash: .22 }); k.flash(.95, [-66, 90, 4], 0xffd050, { size: 90 }); k.shake(.95, 2);
    k.puff(.95, [-66, 6, 6], { n: 30, spread: 55, size: 26, color: 0x7a6448, alpha: .6, squash: .25 });
    /* орда щурів */
    const fur = k.mat(0x8a7a80, { rough: .9, glow: .12 }), skin = k.mat(0xe89aa0, { rough: .7, glow: .2 }), eye = k.mat(0xff3020, { glow: 2 });
    const rats = 14;
    for (let i = 0; i < rats; i++) {
      const at = 1.2 + hash(i) * 2.2, row = 3 + hash(i + 1) * 9, size = .8 + hash(i + 2) * .55;
      k.prop((add, group) => {
        const ball = new THREE.SphereGeometry(1, 16, 12);
        add(ball, fur, 1, 5, 0).scale.set(7, 4.6, 4.4);
        add(new THREE.ConeGeometry(3.4, 8, 14), fur, -8, 5.4, 0, 0, 0, Math.PI / 2);
        for (const z of [-2.2, 2.2]) { add(ball, skin, -5.4, 9.4, z).scale.set(1.4, 2.2, 2); add(ball, eye, -8.6, 6.6, z * .7).scale.setScalar(.6); }
        add(ball, skin, -12, 5.2, 0).scale.setScalar(.8);
        const tail = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(7, 4, 0), new THREE.Vector3(12, 2.4, 2), new THREE.Vector3(17, 4.6, -1), new THREE.Vector3(21, 7, 0)]), 18, .6, 6), skin);
        group.userData.tail = tail;
        group.userData.legs = [-4, 5].flatMap(x => [-2.6, 2.6].map(z => add(ball, skin, x, 1.2, z)));
        group.userData.legs.forEach(leg => leg.scale.set(1, 1.5, 1));
      }, (t, group) => {
        const q = t - at;
        if (q < 0 || t > 5.8) return null;
        group.userData.legs.forEach((leg, j) => { leg.position.y = 1.2 + Math.abs(Math.sin(t * 22 + j * 1.6 + i)) * 1.6; });
        group.userData.tail.rotation.y = Math.sin(t * 9 + i) * .25;
        const x = 20 - q * (70 + hash(i + 3) * 40);
        return { x, y: row - 3 + Math.abs(Math.sin(t * 11 + i)) * 1.4, z: 24 - row * 2.6, rz: Math.sin(t * 11 + i) * .06, s: size * P(q, 0, .2) };
      });
    }
    k.motes({ n: 30, tex: "star", colors: [0xffd860, 0xc060d0], size: 2.6, speed: .09 });
    k.light(() => ({ x: -60, y: 70, z: 30, color: 0xffc050, power: .45 }));
  }],

  "Solomon": ["Rook Battery", k => {
    const ivory = k.mat(0xf0e4c4, { rough: .35, metal: .15, glow: .18 }), ebony = k.mat(0x8a6a38, { rough: .3, metal: .55, glow: .18 });
    const rook = add => {
      add(lathe([[0, 0], [12, 0], [12, 3], [8.6, 5], [7, 20], [10.4, 23], [10.4, 25], [0, 25]]), ebony);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; add(new THREE.BoxGeometry(4.4, 6, 3), ebony, Math.sin(a) * 8.8, 28, Math.cos(a) * 8.8, 0, a); }
    };
    const bishop = add => {
      add(lathe([[0, 0], [8.4, 0], [8.4, 2.4], [5, 4.4], [3, 14], [5.6, 16], [3.2, 18], [5.6, 24], [3.6, 30], [0, 34]]), ivory);
      add(new THREE.SphereGeometry(2.2, 14, 12), ivory, 0, 35.6, 0);
    };
    const queen = add => {
      add(lathe([[0, 0], [9.6, 0], [9.6, 2.6], [6, 5], [3.4, 24], [6.6, 27], [4, 29], [7.6, 40], [0, 40]]), ivory);
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(new THREE.ConeGeometry(1.5, 6, 8), ebony, Math.sin(a) * 6.4, 42, Math.cos(a) * 6.4); }
      add(new THREE.SphereGeometry(2.6, 14, 12), ebony, 0, 44, 0);
    };
    k.decal("checker", t => ({ x: -110, y: 7, z: -2, rx: -1.32, s: 190 * out(P(t, .1, .9)), a: .5 * show(t, .1, 5.6, .6) }), { color: 0xd8b878 });
    k.prop(bishop, t => { const q = back(P(t, .5, 1.1)); return { x: -62, y: 6 + (1 - Math.min(1, q)) * 110, z: 6, ry: t, a: P(t, .5, .6) * (1 - P(t, 5, 5.6)) }; });
    k.prop(queen, t => { const q = back(P(t, .9, 1.5)); return { x: -205, y: 6 + (1 - Math.min(1, q)) * 120, z: -4, ry: -t * .5, a: P(t, .9, 1) * (1 - P(t, 5, 5.6)) }; });
    for (const [from, to, z] of [[10, -112, 14], [-240, -148, -8]]) {
      k.prop(rook, t => { const roll = inn(P(t, 1.8, 2.4)); return { x: lerp(from, to, roll), y: 6, z, s: back(P(t, 1.2, 1.6)), ry: t * .7, rz: Math.sin(roll * Math.PI) * (from > to ? .12 : -.12), a: P(t, 1.2, 1.3) * (1 - P(t, 5, 5.6)) }; });
      k.ribbon(t => { const roll = inn(P(t, 1.8, 2.4)), x = lerp(from, to, roll); return roll > .02 && roll < 1 ? { pts: [[x + (from - to) * .45, 22, z], [x, 22, z]], width: 16, a: .7 } : null; }, { color: 0xffc860, max: 2 });
    }
    k.flash(2.4, [-130, 24, 8], 0xffd880, { size: 130, life: .6, power: 1.4 }); k.shake(2.4, 3, .6);
    k.wave(2.4, [-130, 10, 12], 0xffe0a0, { size: 230, squash: .22 }); k.burst(2.4, [-130, 26, 12], { n: 80, speed: 75, size: 2.2, colors: [0xffffff, 0xffd060] });
    k.puff(2.4, [-130, 8, 8], { n: 24, spread: 50, size: 24, color: 0x8a7450, alpha: .5, squash: .3 });
    for (const [w, c] of [[6, 0xe0a030], [1.8, 0xfff4d0]]) k.ribbon(t => { const q = P(t, 2.9, 3.15); return q > 0 && t < 3.8 ? { pts: [[-62, 32, 8], along([-62, 32, 8], [-205, 46, -4], out(q))], width: w, a: 1 - P(t, 3.3, 3.8) } : null; }, { color: c, max: 2 });
    k.flash(3.1, [-205, 46, 4], 0xffd060, { size: 90 });
    k.motes({ n: 26, tex: "star", colors: [0xffe0a0], size: 2.4, speed: .08 });
    k.light(() => ({ x: -60, y: 50, z: 35, color: 0xffd080, power: .4 }));
  }],

  "Violet": ["Living Ink · Still Life", k => {
    const inks = [0x8a48f0, 0xf0409a, 0x28b0f0, 0xf0b828];
    inks.forEach((ink, j) => {
      const path = (t, u) => { const a = u * 6.4 + j * TAU / 4 + t * .5, r = 30 + j * 4 + Math.sin(u * 7 + j) * 6; return [Math.cos(a) * r - u * 10, 12 + j * 17 + u * 34 + Math.sin(u * 11 + t * 2) * 3, Math.sin(a) * r * .7]; };
      const drawn = t => io(P(t, .15 + j * .28, 1.5 + j * .28)), gone = t => io(P(t, 3.4 + j * .15, 5 + j * .15));
      k.ribbon(t => ({ pts: Array.from({ length: 46 }, (_, i) => path(t, lerp(gone(t), drawn(t), i / 45))), width: u => 8 * (.35 + Math.sin(u * Math.PI) * .65) * (1 + Math.sin(u * 23 + j) * .18), a: drawn(t) - gone(t) > .02 ? .97 : 0 }), { color: ink, core: 0xffffff, add: false, soft: false });
      k.particles("drop", 24, (i, t, p) => {
        const born = .15 + j * .28 + (i / 24) * 1.35, age = t - born;
        if (age < 0 || age > 1.6) return;
        const [x, y, z] = path(born, drawn(born));
        p.x = x + (hash(i + j) - .5) * 9; p.y = y - age * age * 26 - 2; p.z = z + 1; p.s = 1.4 + hash(i + 3) * 3.4; p.h = 1 + age; p.a = 1 - age / 1.6; p.c = ink;
      }, { add: false });
    });
    /* ворог опиняється на картині */
    const gold = k.mat(0xd8a848, { metal: .85, rough: .3, glow: .2 }), canvas = k.mat(0x231a2e, { rough: .9, glow: .2 });
    k.prop(add => {
      add(new THREE.PlaneGeometry(38, 50), canvas, 0, 0, -1);
      for (const s of [-1, 1]) { add(new THREE.BoxGeometry(4.6, 56, 3.4), gold, s * 21, 0, 0); add(new THREE.BoxGeometry(46, 4.6, 3.4), gold, 0, s * 27, 0); }
    }, t => { const q = back(P(t, 1.7, 2.2)); return { x: -135, y: 50 + Math.sin(t * 1.6) * 1.6, z: 4, ry: .3, rz: Math.sin(t) * .03, s: q * (1 + .5 * (1 - P(t, 1.7, 2.2))), a: (q > 0 ? 1 : 0) * (1 - P(t, 5, 5.6)) }; });
    inks.forEach((ink, j) => k.burst(2.5 + j * .1, [-135 + (j - 1.5) * 9, 50 + (j % 2 ? 10 : -10), 10], { n: 26, speed: 42, size: 4, colors: [ink], tex: "drop", stretch: 1, gravity: 20, life: 1.1, seed: j * 9, add: false }));
    k.particles("smoke", 24, (i, t, p) => { const q = out(P(t, 2.5 + hash(i) * .5, 3.3 + hash(i) * .5)); if (q <= 0) return; p.x = -135 + (hash(i + 1) - .5) * 26; p.y = 50 + (hash(i + 2) - .5) * 36; p.z = 6 + i * .1; p.s = (8 + hash(i + 3) * 14) * q; p.r = i; p.a = .85 * (1 - P(t, 5, 5.6)); p.c = inks[i % 4]; }, { add: false, order: 3 });
    k.flash(2.5, [-135, 50, 12], 0xffffff, { size: 110, power: 1 }); k.shake(2.5, 1.4);
    fire(k, "handR", { colors: [0xf0c0ff, 0x9a50f0, 0x5020a0], size: 8, height: 10 });
    k.light(t => ({ x: -55, y: 55, z: 35, color: inks[Math.floor(t * 1.8) % 4], power: .4 }));
  }],

  "Nurse Harrow": ["Healing Needles · Lurking Terrors", k => {
    const glass = k.mat(0xc8f4ff, { opacity: .5, rough: .05, glow: .3 }), liquid = k.mat(0x40ff90, { glow: .9 }), steel = k.mat(0xd8e0e8, { metal: .9, rough: .2, glow: .15 });
    const syringe = add => {
      add(new THREE.CylinderGeometry(2, 2, 12, 14), glass, 0, 0, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(1.4, 1.4, 8, 12), liquid, 1, 0, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(.25, .25, 9, 6), steel, 10.5, 0, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(2.8, 2.8, .8, 14), steel, -6.4, 0, 0, 0, 0, Math.PI / 2);
      add(new THREE.CylinderGeometry(.6, .6, 5, 8), steel, -9, 0, 0, 0, 0, Math.PI / 2); add(new THREE.CylinderGeometry(2.2, 2.2, .8, 14), steel, -11.6, 0, 0, 0, 0, Math.PI / 2);
    };
    for (let i = 0; i < 6; i++) {
      const at = 1.5 + i * .13, slot = t => { const a = lerp(.5, 2.75, i / 5); return [Math.cos(a) * 44 - 6, 50 + Math.sin(a) * 40 + Math.sin(t * 3 + i) * 1.6, 10]; }, to = [-190, 24 + i * 11, 6];
      k.prop(syringe, t => {
        const form = back(P(t, .2 + i * .1, .7 + i * .1)), fly = inn(P(t, at, at + .4));
        if (fly >= 1) return null;
        const [x, y, z] = along(slot(t), to, fly), s0 = slot(t);
        return { x, y, z, rz: Math.atan2(to[1] - s0[1], to[0] - s0[0]), s: form * 1.25, a: form > 0 ? 1 : 0 };
      });
      k.ribbon(t => { const q = P(t, at, at + .55); return q > 0 && q < 1 ? { pts: trail(t, u => along(slot(at), to, inn(u)), P(q, 0, .73), .5), width: u => 4.4 * u, a: 1 - P(q, .73, 1) } : null; }, { color: 0x40ff90 });
      k.burst(at + .4, to, { n: 18, speed: 26, size: 1.8, colors: [0xd0ffe0, 0x40e080], seed: i * 5 });
    }
    /* жахи з саквояжа */
    k.puff(2.5, [-40, 8, 6], { n: 40, spread: 46, size: 34, color: 0x06241a, alpha: .8, life: 3 });
    for (let j = 0; j < 6; j++) {
      const path = (t, u) => [-30 - u * (50 + j * 26) + Math.sin(u * 7 - t * 4 + j) * 9 * u, 4 + Math.sin(u * 2.4) * (38 + j * 9) + Math.sin(u * 9 + t * 3 + j) * 4 * u, 12 - j * 5];
      const grow = t => out(P(t, 2.6 + j * .08, 3.5 + j * .08)) * (1 - P(t, 4.8, 5.6));
      k.ribbon(t => grow(t) > .02 ? { pts: Array.from({ length: 30 }, (_, i) => path(t, i / 29 * grow(t))), width: u => 13 * (1 - u * .85), a: .96 } : null, { color: 0x14684a, core: 0x58e0a8, add: false, soft: false, order: 2 });
      k.particles("glow", 4, (i, t, p) => { if (grow(t) <= .05) return; const [x, y, z] = path(t, grow(t)), side = i % 2 ? 2.2 : -2.2, blink = (t * 1.3 + hash(j)) % 1 > .9 ? .15 : 1; p.x = x + side; p.y = y; p.z = z + 3; p.s = i < 2 ? 5.4 : 17; p.h = i < 2 ? .7 * blink : 1; p.a = grow(t) * (i < 2 ? 1 : .5); p.c = i < 2 ? 0xfff0f0 : 0xff2048; });
    }
    k.flash(2.55, [-40, 10, 10], 0x30e890, { size: 110, power: 1.2 }); k.shake(2.6, 1.6, 1);
    k.motes({ n: 34, tex: "smoke", colors: [0x2a8a5a, 0x50b880], size: 8, speed: .08, alpha: .34 });
    k.light(() => ({ x: -55, y: 30, z: 30, color: 0x40ff90, power: .45 }));
  }],

  "Baba": ["Feed The Birds", k => {
    k.particles("drop", 90, (i, t, p) => {
      const at = .45 + hash(i) * .5, q = P(t, at, at + .75);
      if (q <= 0 || t > 2.2 + hash(i + 5) * 1.6) return;
      const to = [-135 + (hash(i + 2) - .5) * 100, 7 + hash(i + 3) * 8, (hash(i + 6) - .5) * 26], [x, y, z] = along(k.at("handR"), to, q, 30 + hash(i + 4) * 24);
      p.x = x; p.y = y; p.z = z; p.s = 1.6 + hash(i + 7) * 1.8; p.r = q * 6; p.a = 1; p.c = i % 2 ? 0xf0c878 : 0xc89048;
    }, { add: false });
    /* зграя: кожен голуб прилітає здалеку, клює й злітає */
    for (const [layer, color] of [[0, 0xaeb8d8], [1, 0x7a86aa]]) k.particles("bird", 15, (i, t, p) => {
      const id = i + layer * 31, at = 1 + hash(id) * 1.3, down = P(t, at, at + .9), leave = inn(P(t, 4.1 + hash(id + 1) * .5, 5.6));
      if (down <= 0) return;
      const from = [-290 + hash(id + 2) * 370, 110 + hash(id + 3) * 30], to = [-135 + (hash(id + 4) - .5) * 116, 13 + layer * 9 + hash(id + 5) * 20];
      const peck = down >= 1 && !leave ? Math.max(0, Math.sin(t * 13 + id * 2)) : 0, flying = down < 1 || leave > 0;
      p.x = lerp(from[0], to[0], out(down)) + leave * (hash(id + 6) - .5) * 260;
      p.y = lerp(from[1], to[1], io(down)) - peck * 3 + leave * (90 + hash(id + 7) * 40);
      p.z = 14 - layer * 24; p.s = (15 - layer * 3) * (.8 + hash(id + 8) * .4);
      p.w = (down < 1 ? from[0] > to[0] : to[0] > -135) ? 1 : -1;
      p.h = flying ? .35 + .65 * Math.abs(Math.sin(t * 13 + id)) : .68; p.r = peck * .35 * p.w; p.a = 1; p.c = color;
    }, { add: false });
    k.particles("feather", 30, (i, t, p) => {
      const at = 1.9 + hash(i) * 2.4, q = P(t, at, at + 1.3);
      if (q <= 0 || q >= 1) return;
      p.x = -135 + (hash(i + 1) - .5) * 130 + Math.sin(q * 9 + i) * 6; p.y = 34 + hash(i + 2) * 30 - q * 40; p.z = 18; p.s = 6; p.r = Math.sin(q * 8 + i) * 1.1; p.a = 1 - q; p.c = 0xd8dcf0;
    }, { add: false });
    /* чайник із парою */
    const tin = k.mat(0x8a3a50, { metal: .5, rough: .3, glow: .15 }), brass = k.mat(0xe0b060, { metal: .85, rough: .3, glow: .15 });
    const pot = () => { const o = k.at("handL"); return [o[0] - 4, o[1] + 14, o[2] + 4]; };
    k.prop(add => {
      add(lathe([[0, -8], [6, -8], [9.6, -3], [9.6, 2], [6.4, 6.4], [3.4, 7], [0, 7]]), tin);
      add(new THREE.SphereGeometry(1.8, 12, 10), brass, 0, 8.6, 0);
      add(new THREE.CylinderGeometry(1.1, 2.4, 13, 10), tin, -11, 1, 0, 0, 0, .95);
      add(new THREE.TorusGeometry(5.6, 1.1, 8, 20, Math.PI * 1.2), brass, 9.4, 0, 0, 0, 0, -1.9);
    }, t => { const [x, y, z] = pot(); return { x, y: y + Math.sin(t * 2.6) * 2, z, rz: .12 + Math.sin(t * 2) * .08, s: back(P(t, .1, .6)) }; });
    k.particles("smoke", 24, (i, t, p) => { const q = (t * .55 + hash(i)) % 1, [x, y, z] = pot(); p.x = x - 16 - q * 14 + Math.sin(q * 8 + i) * 4; p.y = y + 4 + q * 42; p.z = z; p.s = 5 + q * 20; p.r = i + q * 3; p.a = .5 * (1 - q) * P(t, .5, 1); p.c = 0xf4ece8; }, { add: false });
    [1.9, 2.3, 2.7].forEach(at => k.shake(at, .7, .3));
    k.puff(1.9, [-135, 8, 4], { n: 30, spread: 66, size: 22, color: 0xa89070, alpha: .45, squash: .2, life: 2.6 });
    k.motes({ n: 26, colors: [0xffc890], size: 1.6, speed: .09 });
    k.light(() => ({ x: -55, y: 55, z: 30, color: 0xffb070, power: .35 }));
  }],
};
