"use strict";
/* Фірмовий ефект кожного героя на його афіші. Один прохід близько 2,5 с на полотні
   розміром з афішу, після чого полотно прибирається. Клік по афіші повторює. */

const HeroFx = (() => {
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const ease = k => 1 - (1 - k) ** 3;

  /* ---------- фігури: малюються навколо (0,0), r - половина розміру ---------- */
  const path = (c, points) => {
    c.beginPath();
    points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
    c.closePath();
  };
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); };
  const star = (c, r, n, inner) => path(c, Array.from({ length: n * 2 }, (_, i) => {
    const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? r * inner : r;
    return [Math.cos(a) * d, Math.sin(a) * d];
  }));
  const G = {
    dot: (c, r) => { circle(c, 0, 0, r * .6); c.fill(); },
    flame: (c, r) => { c.beginPath(); c.moveTo(0, -r * 1.4); c.bezierCurveTo(r, -r * .3, r * .8, r, 0, r); c.bezierCurveTo(-r * .8, r, -r, -r * .1, -r * .2, -r * .6); c.quadraticCurveTo(0, -r * .2, 0, -r * 1.4); c.fill(); },
    drop: (c, r) => { c.beginPath(); c.moveTo(0, -r * 1.3); c.bezierCurveTo(r, 0, r * .8, r, 0, r); c.bezierCurveTo(-r * .8, r, -r, 0, 0, -r * 1.3); c.fill(); },
    card: (c, r) => { c.strokeRect(-r * .65, -r, r * 1.3, r * 2); star(c, r * .4, 4, .4); c.fill(); },
    gear: (c, r) => { star(c, r, 9, .72); c.stroke(); circle(c, 0, 0, r * .3); c.stroke(); },
    shard: (c, r) => { path(c, [[0, -r * 1.5], [r * .45, 0], [0, r * .8], [-r * .45, 0]]); c.fill(); },
    snow: (c, r) => { c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(-Math.cos(a) * r, -Math.sin(a) * r); } c.stroke(); },
    leaf: (c, r) => { c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(0, -r, r, 0); c.quadraticCurveTo(0, r, -r, 0); c.fill(); },
    petal: (c, r) => { c.beginPath(); c.ellipse(0, 0, r, r * .5, 0, 0, TAU); c.fill(); },
    bat: (c, r) => { const f = Math.sin(performance.now() / 60 + r) * .5; path(c, [[0, -r * .2], [r * .25, -r * .5], [r * .4, -r * .15], [r * 1.6, -r * (.6 + f)], [r * 1.1, r * .2], [r * .6, 0], [0, r * .45], [-r * .6, 0], [-r * 1.1, r * .2], [-r * 1.6, -r * (.6 + f)], [-r * .4, -r * .15], [-r * .25, -r * .5]]); c.fill(); },
    page: (c, r) => { c.fillRect(-r * .7, -r, r * 1.4, r * 2); c.save(); c.strokeStyle = "#0008"; c.beginPath(); for (let i = -2; i < 3; i++) { c.moveTo(-r * .45, i * r * .32); c.lineTo(r * .45, i * r * .32); } c.stroke(); c.restore(); },
    star: (c, r) => { star(c, r, 5, .45); c.fill(); },
    spark: (c, r) => { star(c, r * 1.3, 4, .18); c.fill(); },
    plus: (c, r) => { c.fillRect(-r * .28, -r, r * .56, r * 2); c.fillRect(-r, -r * .28, r * 2, r * .56); },
    skull: (c, r) => { circle(c, 0, -r * .15, r * .85); c.fill(); c.fillRect(-r * .45, r * .4, r * .9, r * .55); c.save(); c.fillStyle = "#06100e"; circle(c, -r * .33, -r * .1, r * .24); c.fill(); circle(c, r * .33, -r * .1, r * .24); c.fill(); c.restore(); },
    arrow: (c, r) => { c.beginPath(); c.moveTo(-r * 2, 0); c.lineTo(r, 0); c.stroke(); path(c, [[r * 1.6, 0], [r * .6, -r * .45], [r * .6, r * .45]]); c.fill(); path(c, [[-r * 2, 0], [-r * 2.5, -r * .5], [-r * 1.6, 0], [-r * 2.5, r * .5]]); c.fill(); },
    paw: (c, r) => { c.beginPath(); c.ellipse(0, r * .3, r * .6, r * .5, 0, 0, TAU); c.fill(); for (const [x, y] of [[-r * .7, -r * .3], [-r * .25, -r * .7], [r * .25, -r * .7], [r * .7, -r * .3]]) { circle(c, x, y, r * .24); c.fill(); } },
    moon: (c, r) => { c.beginPath(); c.arc(0, 0, r, .35 * Math.PI, 1.65 * Math.PI); c.quadraticCurveTo(-r * .1, 0, Math.cos(.35 * Math.PI) * r, Math.sin(.35 * Math.PI) * r); c.fill(); },
    zee: (c, r) => { c.beginPath(); c.moveTo(-r, -r); c.lineTo(r, -r); c.lineTo(-r, r); c.lineTo(r, r); c.stroke(); },
    crown: (c, r) => { path(c, [[-r, r * .6], [-r, -r * .5], [-r * .45, 0], [0, -r], [r * .45, 0], [r, -r * .5], [r, r * .6]]); c.fill(); },
    bubble: (c, r) => { circle(c, 0, 0, r); c.save(); c.globalAlpha *= .35; c.fill(); c.restore(); c.stroke(); circle(c, -r * .35, -r * .35, r * .18); c.fill(); },
    feather: (c, r) => { c.beginPath(); c.ellipse(0, 0, r * 1.4, r * .35, 0, 0, TAU); c.fill(); c.save(); c.strokeStyle = "#0007"; c.beginPath(); c.moveTo(-r * 1.6, 0); c.lineTo(r * 1.3, 0); c.stroke(); c.restore(); },
    knife: (c, r) => { path(c, [[r * 1.6, 0], [0, -r * .35], [-r * .4, 0], [0, r * .25]]); c.fill(); c.fillRect(-r * 1.2, -r * .14, r * .8, r * .28); },
    rock: (c, r) => { path(c, [[-r, r * .2], [-r * .4, -r], [r * .7, -r * .6], [r, r * .4], [0, r]]); c.fill(); },
    bullet: (c, r) => { c.beginPath(); c.moveTo(r * 1.2, 0); c.quadraticCurveTo(r * .6, -r * .5, -r * .6, -r * .4); c.lineTo(-r * .6, r * .4); c.quadraticCurveTo(r * .6, r * .5, r * 1.2, 0); c.fill(); },
    bone: (c, r) => { c.fillRect(-r, -r * .18, r * 2, r * .36); for (const [x, y] of [[-r, -r * .25], [-r, r * .25], [r, -r * .25], [r, r * .25]]) { circle(c, x, y, r * .28); c.fill(); } },
    scarab: (c, r) => { c.beginPath(); c.ellipse(0, 0, r * .6, r * .9, 0, 0, TAU); c.fill(); c.beginPath(); for (const s of [-1, 1]) for (const y of [-.4, .1, .6]) { c.moveTo(s * r * .5, y * r); c.lineTo(s * r * 1.2, (y - .25) * r); } c.stroke(); },
    rat: (c, r) => { c.beginPath(); c.ellipse(0, 0, r, r * .5, 0, 0, TAU); c.fill(); circle(c, r * .9, -r * .1, r * .32); c.fill(); c.beginPath(); c.moveTo(-r, 0); c.quadraticCurveTo(-r * 1.8, -r * .8, -r * 2.4, r * .1); c.stroke(); },
    pawn: (c, r) => { circle(c, 0, -r * .5, r * .42); c.fill(); path(c, [[-r * .3, -r * .15], [r * .3, -r * .15], [r * .6, r * .8], [-r * .6, r * .8]]); c.fill(); c.fillRect(-r * .75, r * .8, r * 1.5, r * .25); },
    blot: (c, r) => { c.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU, d = r * (i % 2 ? .65 : 1.15); c[i ? "quadraticCurveTo" : "moveTo"](...(i ? [Math.cos(a - .22) * d * 1.3, Math.sin(a - .22) * d * 1.3, Math.cos(a) * r * .8, Math.sin(a) * r * .8] : [r * .8, 0])); } c.fill(); },
  };

  /* ---------- шари: кожен повертає функцію draw(t) ---------- */
  function paint(c, color, width = 2, glow = 10) {
    c.fillStyle = c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = c.lineJoin = "round";
    c.shadowColor = color;
    c.shadowBlur = glow;
  }

  /* частинки: mode задає траєкторію */
  function swarm(s, mode, glyph, colors, { n = 36, size = 9, spin = 2, glow = 8, span = .9 } = {}) {
    const { c, w, h, x, y } = s;
    const list = Array.from({ length: n }, (_, i) => ({
      at: i / n * span, life: rnd(.9, 1.5), a: rnd(0, TAU), d: rnd(.25, 1), color: pick(colors),
      r: size * rnd(.6, 1.35), px: rnd(w * .42, w * .98), py: rnd(h * .08, h * .92), turn: rnd(-spin, spin), phase: rnd(0, TAU),
    }));
    const move = {
      rise: (p, k) => [p.px + Math.sin(p.phase + k * 6) * 14, h + 20 - k * h * (.6 + p.d * .6)],
      fall: (p, k) => [p.px + Math.sin(p.phase + k * 5) * 18, -20 + k * h * (.7 + p.d * .5)],
      burst: (p, k) => [x + Math.cos(p.a) * ease(k) * w * .3 * p.d, y + Math.sin(p.a) * ease(k) * h * .7 * p.d + k * k * 50],
      suck: (p, k) => { const d = (1 - ease(k)) * h * (.4 + p.d * .6), a = p.a + k * 5; return [x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * .8]; },
      orbit: (p, k) => { const a = p.a + k * 4.500; return [x + Math.cos(a) * h * (.2 + p.d * .4), y + Math.sin(a) * h * (.12 + p.d * .2)]; },
      right: (p, k) => [-30 + k * (w + 60) * (.8 + p.d * .4), p.py + Math.sin(p.phase + k * 8) * 10],
      left: (p, k) => [w + 30 - k * w * (.7 + p.d * .5), p.py + Math.sin(p.phase + k * 9) * 22],
      pop: p => [p.px, p.py],
      tornado: (p, k) => { const a = p.a + k * 11, lift = (p.d + k * .5) % 1; return [x + Math.cos(a) * h * (.08 + lift * .42), h - lift * h * .95 + Math.sin(a) * 8]; },
    }[mode];
    return t => {
      for (const p of list) {
        const k = (t - p.at) / p.life;
        if (k <= 0 || k >= 1) continue;
        const [px, py] = move(p, k);
        c.save();
        paint(c, p.color, 1.6, glow);
        c.globalAlpha = Math.min(1, k * 6, (1 - k) * 2.6);
        c.translate(px, py);
        const heading = mode === "right" && (glyph === "arrow" || glyph === "bullet" || glyph === "knife" || glyph === "rat");
        c.rotate(heading ? 0 : p.turn * k * 2 + (glyph === "flame" || glyph === "bat" || glyph === "zee" || glyph === "skull" || glyph === "crown" || glyph === "paw" ? 0 : p.phase));
        const grow = mode === "pop" ? Math.sin(Math.min(1, k * 1.6) * Math.PI) * 1.3 : 1;
        G[glyph](c, p.r * grow);
        c.restore();
      }
    };
  }

  /* удари клинком чи пазурами: дуги, що промальовуються */
  function slashes(s, color, { n = 3, claws = 1, start = .15, gap = .25 } = {}) {
    const { c, w, h, x, y } = s;
    const list = Array.from({ length: n }, (_, i) => ({ at: start + i * gap, tilt: rnd(-.9, .9) + (i % 2 ? Math.PI : 0), dx: rnd(-w * .1, w * .08), dy: rnd(-h * .18, h * .18) }));
    return t => {
      for (const q of list) {
        const k = (t - q.at) / .55;
        if (k <= 0 || k >= 1) continue;
        c.save();
        c.translate(x + q.dx, y + q.dy);
        c.rotate(q.tilt);
        paint(c, color, 1, 16);
        c.globalAlpha = 1 - k * k;
        const head = ease(Math.min(1, k * 2)), r = h * .52;
        for (let j = 0; j < claws; j++) {
          const off = (j - (claws - 1) / 2) * 17;
          c.beginPath();
          c.arc(0, r * .7 + off, r, -2.55, -2.55 + 1.95 * head);
          c.arc(0, r * .7 + off + 11, r, -2.55 + 1.95 * head, -2.55, true);
          c.fill();
        }
        c.restore();
      }
    };
  }

  function bolts(s, color, { n = 7, start = .1, from = "sky" } = {}) {
    const { c, w, h, x, y } = s;
    const list = Array.from({ length: n }, (_, i) => {
      const a = from === "sky" ? [rnd(w * .5, w * .95), -10] : [x, y];
      const b = from === "sky" ? [rnd(w * .5, w * .95), rnd(h * .5, h)] : [x + Math.cos(i / n * TAU) * w * .22, y + Math.sin(i / n * TAU) * h * .55];
      return { at: start + i * .14, pts: Array.from({ length: 10 }, (_, j) => [a[0] + (b[0] - a[0]) * j / 9 + (j && j < 9 ? rnd(-18, 18) : 0), a[1] + (b[1] - a[1]) * j / 9 + (j && j < 9 ? rnd(-10, 10) : 0)]) };
    });
    return t => {
      for (const b of list) {
        const k = (t - b.at) / .35;
        if (k <= 0 || k >= 1 || (k > .35 && k < .5)) continue;
        c.save();
        paint(c, color, 3.500 * (1 - k) + 1, 22);
        c.globalAlpha = 1 - k;
        c.beginPath();
        b.pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py));
        c.stroke();
        paint(c, "#fff", 1, 4);
        c.stroke();
        c.restore();
      }
    };
  }

  function rings(s, color, { n = 3, start = .1, gap = .22, flat = 1, size = .8, dash = 0 } = {}) {
    const { c, h, x, y } = s;
    return t => {
      for (let i = 0; i < n; i++) {
        const k = (t - start - i * gap) / .9;
        if (k <= 0 || k >= 1) continue;
        c.save();
        paint(c, color, 5 * (1 - k) + 1, 14);
        c.globalAlpha = 1 - k;
        if (dash) c.setLineDash([dash, dash]);
        c.beginPath();
        c.ellipse(x, flat < 1 ? h * .86 : y, ease(k) * h * size, ease(k) * h * size * flat, 0, 0, TAU);
        c.stroke();
        c.restore();
      }
    };
  }

  /* промінь через усю афішу */
  function beam(s, color, { at = .3, tilt = -.05, width = 26 } = {}) {
    const { c, w, x, y } = s;
    return t => {
      const k = (t - at) / 1.1;
      if (k <= 0 || k >= 1) return;
      const thick = width * Math.sin(k * Math.PI);
      c.save();
      c.translate(x, y - 20);
      c.rotate(tilt + Math.sin(k * 3) * .08);
      for (const [mul, col] of [[1, color], [.35, "#fff"]]) {
        paint(c, col, thick * mul, 26);
        c.globalAlpha = .85;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-w * ease(Math.min(1, k * 2.5)), 0);
        c.stroke();
      }
      c.restore();
    };
  }

  /* лоза, батіг, ланцюг, змія: крива, що росте */
  function curve(s, color, { n = 4, start = 0, width = 4, wave = 26, deco = null, dash = null, from = "bottom" } = {}) {
    const { c, w, h } = s;
    const list = Array.from({ length: n }, (_, i) => {
      const bottom = from === "bottom";
      return { at: start + i * .14, x0: bottom ? rnd(w * .5, w * .96) : w + 20, y0: bottom ? h + 10 : rnd(h * .15, h * .85), x1: bottom ? rnd(w * .45, w) : rnd(w * .3, w * .55), y1: bottom ? rnd(h * .1, h * .55) : rnd(h * .15, h * .85), phase: rnd(0, TAU) };
    });
    const point = (q, u) => {
      const bend = Math.sin(u * 9 + q.phase) * wave * Math.sin(u * Math.PI);
      return from === "bottom" ? [q.x0 + (q.x1 - q.x0) * u + bend, q.y0 + (q.y1 - q.y0) * u] : [q.x0 + (q.x1 - q.x0) * u, q.y0 + (q.y1 - q.y0) * u + bend];
    };
    return t => {
      for (const q of list) {
        const k = (t - q.at) / 1.7;
        if (k <= 0 || k >= 1) continue;
        const head = ease(Math.min(1, k * 1.8));
        c.save();
        paint(c, color, width, 10);
        c.globalAlpha = Math.min(1, (1 - k) * 3);
        if (dash) c.setLineDash(dash);
        c.beginPath();
        for (let u = 0; u <= head; u += .03) { const [px, py] = point(q, u); u ? c.lineTo(px, py) : c.moveTo(px, py); }
        c.stroke();
        if (deco) for (let u = .2; u < head; u += .2) {
          const [px, py] = point(q, u);
          c.save(); c.translate(px, py); c.rotate(u * 17); G[deco](c, width * 2.200); c.restore();
        }
        c.restore();
      }
    };
  }

  function reticle(s, color, { at = .1 } = {}) {
    const { c, h, x, y } = s;
    return t => {
      const k = (t - at) / 1.9;
      if (k <= 0 || k >= 1) return;
      const lock = ease(Math.min(1, k * 2.2)), r = h * (.62 - lock * .38);
      c.save();
      c.translate(x + Math.sin(k * 14) * 40 * (1 - lock), y - h * .08 + Math.cos(k * 11) * 30 * (1 - lock));
      paint(c, color, 2, 10);
      c.globalAlpha = Math.min(1, (1 - k) * 4);
      circle(c, 0, 0, r); c.stroke();
      circle(c, 0, 0, r * .55); c.stroke();
      c.beginPath();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(dx * r * .3, dy * r * .3); c.lineTo(dx * r * 1.35, dy * r * 1.35); }
      c.stroke();
      if (lock >= 1) { circle(c, 0, 0, 5); c.fill(); }
      c.restore();
    };
  }

  /* двері, що відчиняються в світло */
  function doors(s, color) {
    const { c, h, x } = s;
    return t => {
      for (let i = 0; i < 3; i++) {
        const k = (t - i * .28) / 1.5;
        if (k <= 0 || k >= 1) continue;
        const open = ease(Math.min(1, k * 1.7)), dw = h * .34, dh = h * .7, cx = x - i * dw * 1.5, cy = h * .2;
        c.save();
        c.globalAlpha = Math.min(1, k * 5, (1 - k) * 2.500);
        paint(c, color, 2.500, 18);
        c.strokeRect(cx - dw / 2, cy, dw, dh);
        c.save(); c.globalAlpha *= .35 * open; c.fillRect(cx - dw / 2, cy, dw, dh); c.restore();
        path(c, [[cx - dw / 2, cy], [cx - dw / 2 + dw * (1 - open * .75), cy + open * 16], [cx - dw / 2 + dw * (1 - open * .75), cy + dh - open * 16], [cx - dw / 2, cy + dh]]);
        c.stroke();
        c.restore();
      }
    };
  }

  /* ґрати клітки, що падають */
  function cage(s, color) {
    const { c, w, h, x } = s;
    return t => {
      const k = t / 2.100;
      if (k >= 1) return;
      c.save();
      paint(c, color, 5, 14);
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      for (let i = -3; i <= 3; i++) {
        const fall = ease(Math.min(1, Math.max(0, (t - Math.abs(i) * .07) / .35)));
        c.beginPath(); c.moveTo(x + i * w * .045, -10); c.lineTo(x + i * w * .045, -10 + fall * (h * .92)); c.stroke();
      }
      if (t > .55) { c.beginPath(); c.moveTo(x - w * .15, h * .2); c.lineTo(x + w * .15, h * .2); c.moveTo(x - w * .15, h * .8); c.lineTo(x + w * .15, h * .8); c.stroke(); }
      c.restore();
    };
  }

  /* годинник, що крутиться назад */
  function clock(s, color) {
    const { c, h, x, y } = s;
    return t => {
      const k = t / 2.300;
      if (k >= 1) return;
      const r = h * .42 * ease(Math.min(1, k * 3));
      c.save();
      c.translate(x, y);
      paint(c, color, 2.500, 12);
      c.globalAlpha = Math.min(1, (1 - k) * 2.500) * .9;
      circle(c, 0, 0, r); c.stroke();
      c.beginPath();
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.moveTo(Math.cos(a) * r * .86, Math.sin(a) * r * .86); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      const hand = -ease(k) * TAU * 4;
      c.moveTo(0, 0); c.lineTo(Math.sin(hand) * r * .8, -Math.cos(hand) * r * .8);
      c.moveTo(0, 0); c.lineTo(Math.sin(hand / 12) * r * .5, -Math.cos(hand / 12) * r * .5);
      c.stroke();
      c.restore();
    };
  }

  /* чорна діра */
  function hole(s, color) {
    const { c, h, x, y } = s;
    return t => {
      const k = t / 2.200;
      if (k >= 1) return;
      const r = h * .2 * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      if (r <= 0) return;
      c.save();
      paint(c, color, 4, 40);
      circle(c, x, y, r); c.fillStyle = "#030008"; c.fill(); c.stroke();
      c.restore();
    };
  }

  /* лінія серцебиття */
  function pulse(s, color) {
    const { c, w, h } = s;
    return t => {
      const k = t / 2.100;
      if (k >= 1) return;
      const head = ease(Math.min(1, k * 1.5));
      c.save();
      paint(c, color, 3, 16);
      c.globalAlpha = Math.min(1, (1 - k) * 3);
      c.beginPath();
      for (let u = 0; u <= head; u += .006) {
        const beat = (u * 3.200) % 1, spike = beat < .08 ? -beat / .08 : beat < .16 ? -1 + (beat - .08) / .04 : beat < .22 ? 1 - (beat - .16) / .06 : 0;
        const px = w * .3 + u * w * .7, py = h * .7 + spike * h * .3;
        u ? c.lineTo(px, py) : c.moveTo(px, py);
      }
      c.stroke();
      c.restore();
    };
  }

  /* сонячні промені */
  function sun(s, color) {
    const { c, h, x, y } = s;
    return t => {
      const k = t / 2.200;
      if (k >= 1) return;
      c.save();
      c.translate(x, y);
      c.rotate(k * 1.2);
      paint(c, color, 1, 10);
      c.globalAlpha = .45 * Math.sin(k * Math.PI);
      for (let i = 0; i < 16; i++) {
        c.rotate(TAU / 16);
        path(c, [[0, 0], [h * 1.2 * ease(Math.min(1, k * 2)), -h * .06], [h * 1.2 * ease(Math.min(1, k * 2)), h * .06]]);
        c.fill();
      }
      c.restore();
    };
  }

  /* ---------- почерк кожного героя ---------- */
  const HEROES = {
    "Infernus": s => [swarm(s, "rise", "flame", ["#ff5a1f", "#ff9a2e", "#ffd24a"], { n: 70, size: 12, spin: .2, glow: 16 }), rings(s, "#ff7a2e", { n: 2, flat: .25 })],
    "Seven": s => [bolts(s, "#7fd4ff", { n: 9 }), swarm(s, "burst", "spark", ["#bfeaff", "#5ab8ff"], { n: 30 })],
    "Vindicta": s => [reticle(s, "#c98bff"), swarm(s, "fall", "feather", ["#3a2a4a", "#8a6ab0"], { n: 22, size: 10 })],
    "Lady Geist": s => [swarm(s, "fall", "drop", ["#c01433", "#ff3b57", "#7a0a20"], { n: 46, size: 8, spin: 0 }), rings(s, "#d81e3f", { n: 2, start: .9 })],
    "Abrams": s => [rings(s, "#ffb35c", { n: 4, flat: .3, size: 1.5, gap: .16, start: .25 }), swarm(s, "burst", "rock", ["#8a6a4a", "#c09a6a"], { n: 34, size: 8, span: .25 })],
    "Wraith": s => [swarm(s, "right", "card", ["#e9d9ff", "#b07cff"], { n: 22, size: 16, spin: 4 }), swarm(s, "burst", "spark", ["#b07cff"], { n: 20 })],
    "McGinnis": s => [swarm(s, "pop", "gear", ["#ffcf5a", "#c9a24a"], { n: 14, size: 24, spin: 5 }), swarm(s, "burst", "spark", ["#ffe29a"], { n: 30, size: 5 })],
    "Paradox": s => [clock(s, "#8fe3ff"), rings(s, "#b58bff", { n: 3, dash: 8 }), swarm(s, "suck", "shard", ["#8fe3ff", "#d5c4ff"], { n: 24, size: 7 })],
    "Dynamo": s => [hole(s, "#8a5cff"), swarm(s, "suck", "dot", ["#ffffff", "#b79bff", "#6ad0ff"], { n: 90, size: 4 })],
    "Kelvin": s => [swarm(s, "fall", "snow", ["#ffffff", "#bfe8ff"], { n: 50, size: 8 }), swarm(s, "burst", "shard", ["#8fd8ff", "#dff5ff"], { n: 22, size: 13, spin: 0 })],
    "Haze": s => [swarm(s, "rise", "bubble", ["#8a5ad8", "#5a3a9a"], { n: 26, size: 20, glow: 24 }), swarm(s, "right", "knife", ["#e6d8ff"], { n: 9, size: 11, spin: 0 })],
    "Holliday": s => [swarm(s, "right", "bullet", ["#ffd27a", "#ffefc4"], { n: 18, size: 9, spin: 0 }), swarm(s, "pop", "star", ["#ffcf5a"], { n: 9, size: 20 })],
    "Bebop": s => [beam(s, "#ff4fd8"), swarm(s, "burst", "spark", ["#ff9ae8", "#8ff4ff"], { n: 36 })],
    "Calico": s => [slashes(s, "#ffb84a", { n: 3, claws: 3 }), swarm(s, "pop", "paw", ["#ffd9a0", "#ffb84a"], { n: 12, size: 15 })],
    "Grey Talon": s => [swarm(s, "right", "arrow", ["#d8e8b0", "#9fd070"], { n: 14, size: 10, spin: 0 }), swarm(s, "fall", "feather", ["#b0a890", "#e0d8c0"], { n: 16, size: 9 })],
    "Mo & Krill": s => [swarm(s, "burst", "rock", ["#7a5a3a", "#b08a5a", "#5a4028"], { n: 60, size: 11, span: .3 }), rings(s, "#c0905a", { n: 3, flat: .22, size: 1.3 })],
    "Shiv": s => [slashes(s, "#ff3048", { n: 5, gap: .17 }), swarm(s, "burst", "drop", ["#ff3048", "#8a0a18"], { n: 30, size: 6 })],
    "Ivy": s => [curve(s, "#5ac85a", { n: 5, deco: "leaf", width: 5 }), swarm(s, "rise", "leaf", ["#8ae06a", "#4aa84a"], { n: 30, size: 9 })],
    "Warden": s => [cage(s, "#7fc8ff"), rings(s, "#7fc8ff", { n: 2, start: .55, flat: .3 })],
    "Yamato": s => [slashes(s, "#ffffff", { n: 4, gap: .2 }), swarm(s, "left", "petal", ["#ff8aa8", "#ffc0d0", "#e05a80"], { n: 44, size: 8, spin: 5 })],
    "Lash": s => [curve(s, "#d0a0ff", { n: 3, from: "side", wave: 60, width: 4 }), rings(s, "#d0a0ff", { n: 3, flat: .26, size: 1.4, start: .5 }), swarm(s, "burst", "shard", ["#e8d0ff"], { n: 18, size: 7 })],
    "Viscous": s => [swarm(s, "rise", "bubble", ["#7affb0", "#40d890", "#b8ffd8"], { n: 40, size: 16 }), swarm(s, "burst", "blot", ["#40d890"], { n: 14, size: 14 })],
    "Pocket": s => [swarm(s, "tornado", "page", ["#8ad8c8", "#4a8a88", "#c8f0e8"], { n: 26, size: 9 }), swarm(s, "pop", "blot", ["#70e070"], { n: 12, size: 18 })],
    "Mirage": s => [swarm(s, "tornado", "dot", ["#e8c070", "#c89848", "#fff0c0"], { n: 110, size: 4, glow: 6 }), swarm(s, "tornado", "scarab", ["#40c8b0"], { n: 12, size: 9 })],
    "Vyper": s => [curve(s, "#a8e040", { n: 2, from: "side", wave: 44, width: 9, start: .1 }), swarm(s, "fall", "drop", ["#b8f040", "#60a020"], { n: 30, size: 7, spin: 0 })],
    "Sinclair": s => [swarm(s, "pop", "spark", ["#ffe070", "#c890ff", "#ffffff"], { n: 36, size: 14 }), swarm(s, "orbit", "card", ["#f0e0ff"], { n: 8, size: 17 })],
    "Mina": s => [swarm(s, "burst", "bat", ["#e8406a", "#8a1840", "#c02858"], { n: 30, size: 12, spin: .3 }), rings(s, "#c02858", { n: 2 })],
    "Drifter": s => [slashes(s, "#c84830", { n: 3, claws: 4, gap: .3 }), swarm(s, "left", "dot", ["#501818", "#c84830"], { n: 60, size: 6, glow: 16 })],
    "Venator": s => [sun(s, "#ffd870"), swarm(s, "right", "bullet", ["#fff0b0"], { n: 10, size: 11, spin: 0 }), swarm(s, "rise", "plus", ["#ffe29a"], { n: 14, size: 9, spin: 0 })],
    "Victor": s => [pulse(s, "#80ff80"), bolts(s, "#a0ffb0", { n: 6, from: "core", start: .6 })],
    "Paige": s => [swarm(s, "tornado", "page", ["#fff4d8", "#e8d0a0"], { n: 34, size: 11 }), swarm(s, "pop", "spark", ["#ffd870"], { n: 18, size: 10 })],
    "The Doorman": s => [doors(s, "#ffcf7a"), swarm(s, "rise", "spark", ["#ffe0a0"], { n: 20, size: 6 })],
    "Billy": s => [curve(s, "#c0c0c8", { n: 3, from: "side", dash: [10, 9], wave: 30, width: 6 }), slashes(s, "#ff5030", { n: 2, start: .7 }), swarm(s, "burst", "star", ["#ff7040", "#ffd040"], { n: 24, size: 9, span: .3 })],
    "Graves": s => [swarm(s, "rise", "skull", ["#a8ffc0", "#60c890", "#d8ffe0"], { n: 18, size: 17, spin: 0, glow: 18 }), rings(s, "#60c890", { n: 3, flat: .24 })],
    "Apollo": s => [sun(s, "#ffb840"), slashes(s, "#fff0c0", { n: 4, gap: .16, start: .35 })],
    "Deadman Danny": s => [swarm(s, "burst", "bone", ["#e8e0c8", "#c0b898"], { n: 22, size: 11, spin: 6 }), swarm(s, "pop", "skull", ["#90e8d0"], { n: 7, size: 20 })],
    "Rem": s => [swarm(s, "rise", "zee", ["#b8c8ff", "#e0e8ff"], { n: 14, size: 12, spin: 0 }), swarm(s, "pop", "moon", ["#fff0a8"], { n: 8, size: 17 }), swarm(s, "orbit", "star", ["#ffe880"], { n: 14, size: 6 })],
    "Silver": s => [swarm(s, "pop", "moon", ["#e8f0ff"], { n: 3, size: 38 }), slashes(s, "#d8e4ff", { n: 3, claws: 4, start: .5 })],
    "Celeste": s => [swarm(s, "right", "star", ["#ff8ad0", "#ffd060", "#70e0ff", "#a0ff90"], { n: 50, size: 9, spin: 5 }), rings(s, "#ff9ae0", { n: 3 })],
    "Rat King": s => [swarm(s, "right", "rat", ["#9a8a7a", "#c0b0a0"], { n: 18, size: 11, spin: 0 }), swarm(s, "pop", "crown", ["#ffd050"], { n: 7, size: 18 })],
    "Solomon": s => [swarm(s, "pop", "pawn", ["#f0e0b0", "#c8a860"], { n: 16, size: 18 }), rings(s, "#c8a860", { n: 3, dash: 14, flat: .3, size: 1.4 })],
    "Violet": s => [swarm(s, "pop", "blot", ["#a060ff", "#ff60b0", "#50b0ff", "#ffd050"], { n: 22, size: 24 }), curve(s, "#c080ff", { n: 3, from: "side", wave: 34, width: 7, start: .2 })],
    "Nurse Harrow": s => [pulse(s, "#ff6a7a"), swarm(s, "rise", "plus", ["#ff8a98", "#ffd0d4"], { n: 24, size: 10, spin: 0 })],
    "Baba": s => [swarm(s, "tornado", "feather", ["#c8a070", "#80c890", "#e0c090"], { n: 24, size: 11 }), swarm(s, "rise", "bubble", ["#90e070"], { n: 22, size: 13 }), swarm(s, "pop", "skull", ["#e8d8b0"], { n: 5, size: 15 })],
  };

  const running = new WeakMap();

  function play(box, name) {
    const make = HEROES[name];
    if (!box || !make || calm.matches || document.hidden) return false;
    running.get(box)?.();
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const canvas = document.createElement("canvas");
    canvas.className = "herofx";
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    box.querySelector(".poster-body").before(canvas);
    const c = canvas.getContext("2d");
    c.scale(dpr, dpr);
    const layers = make({ c, w, h, x: w * .78, y: h * .52 });
    let frame = 0, start = 0;
    const stop = () => { cancelAnimationFrame(frame); canvas.remove(); running.delete(box); };
    const tick = now => {
      start ||= now;
      const t = (now - start) / 1000;
      if (t > 2.8 || !canvas.isConnected) return stop();
      c.clearRect(0, 0, w, h);
      c.globalCompositeOperation = "source-over";
      for (const layer of layers) layer(t);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    running.set(box, stop);
    return true;
  }

  /* афіша щойно з'явилась: дати порталу долетіти й запустити ефект */
  function enter(name, wait = 420) {
    setTimeout(() => play($("#main .poster"), name), wait);
  }

  document.addEventListener("click", e => {
    const box = e.target.closest?.(".poster");
    if (box && !e.target.closest("button,a")) play(box, box.dataset.hero);
  });

  return { play, enter, has: name => name in HEROES };
})();
