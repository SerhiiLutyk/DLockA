"use strict";
/* Сцени: "Герой": [назва здібності, S => t => кадр]. S - сцена з herofx.js.
   Дія йде від героя (праворуч, S.hx) до ворога (S.ex); зліва лежить текст афіші. */

const HERO_SCENES = {

  /* жива бомба: жар стягується, пауза, вибух і оглушені вороги */
  "Infernus": ["Concussive Combustion", S => {
    const { c, u, G, hx, hy, P, out, lerp, hash } = S, foes = [S.w * .5, S.w * .62];
    S.glowArt("#ff5a1f", 0, 1.4); S.shake(1.35, 14, .5);
    return t => {
      const charge = P(t, 0, 1.3), k = t - 1.35;
      for (let i = 0; i < 40 && k < 0; i++) {
        const p = (charge * 2.2 + hash(i)) % 1, a = hash(i + 7) * S.TAU + p * 2, d = (1 - p) * 55 * u;
        S.dot(hx + Math.cos(a) * d, hy + Math.sin(a) * d, (1 + p) * u, i % 2 ? "#ffb12e" : "#ff5a1f", charge * p);
      }
      if (k < 0) {
        S.light(hx, hy, (10 + charge * 26) * u, "#ff6a1fcc", charge);
        S.oval(hx, G, 58 * u * charge, 12 * u * charge, "#ff5a1f", 1 + Math.sin(t * t * 22), charge);
      }
      foes.forEach((x, i) => {
        const hit = P(k, .1, .55), x2 = x - hit * 7 * u;
        S.dummy(x2, G - Math.sin(hit * Math.PI) * 12 * u, { rot: -Math.sin(hit * Math.PI) * .5, line: k > .1 ? "#ffb060" : "#e07a68" });
        if (k > .3) {
          for (let j = 0; j < 5; j++) S.at(x2 + (hash(i + j) - .5) * 12 * u, S.chest() - ((t * 1.6 + hash(j + i * 9)) % 1) * 16 * u, 0, () => S.poly([[0, -3 * u], [1.6 * u, 0], [0, 1.6 * u], [-1.6 * u, 0]], { fill: "#ff8a2e", a: .85 }));
          S.dizzy(t, x2, S.head() - 5 * u, 1 - P(k, 1.6, 2));
        }
      });
      if (k > 0) {
        const r = out(P(k, 0, .5));
        S.tint("#ffdca0", .7 * (1 - P(k, 0, .25)));
        S.light(hx, hy, r * 90 * u, "#ff7a2ecc", 1 - P(k, .2, .9));
        for (let i = 0; i < 22; i++) {
          const a = i / 22 * S.TAU, d = r * (40 + 20 * hash(i)) * u, s = lerp(7, 1, P(k, 0, .9)) * u;
          S.at(hx + Math.cos(a) * d, hy + Math.sin(a) * d * .7, a + Math.PI / 2, () => S.poly([[0, -s * 1.8], [s, s * .4], [0, s], [-s, s * .4]], { fill: i % 2 ? "#ff5a1f" : "#ffc24a", a: 1 - P(k, .35, .9) }));
        }
        S.wave(k, hx, "#ffb060", { size: 90 }); S.boom(k, hx, hy, ["#ffd070", "#ff6a1f"], { n: 34, reach: 55 });
      }
    };
  }],

  /* грозова хмара: росте над полем і б'є блискавками */
  "Seven": ["Storm Cloud", S => {
    const { u, G, w, P, out, show, hash } = S, foes = [w * .46, w * .58, w * .68];
    S.glowArt("#7fd4ff", .2, 2.6); [.8, 1.35, 1.9, 2.4].forEach(at => S.shake(at, 6, .2));
    return t => {
      const grow = out(P(t, 0, .9)), a = show(t, 0, 3.5, .4);
      S.tint("#050a18", .45 * a);
      for (let i = 0; i < 16; i++) {
        const x = w * .62 + (hash(i) - .5) * w * .5 * grow + Math.sin(t + i) * 3 * u;
        S.light(x, 10 * u + hash(i + 3) * 10 * u, (12 + hash(i + 5) * 10) * u * grow, i % 3 ? "#5a6c8ccc" : "#8aa0c8cc", a * .8);
      }
      S.oval(w * .6, G, grow * 80 * u, grow * 14 * u, "#7fd4ff", 1.5, a * .7);
      foes.forEach((x, i) => {
        const hits = [.8 + i * .12, 1.9 + i * .1];
        const zap = hits.map(h => t - h).find(k => k >= 0 && k < .3);
        const struck = zap !== undefined;
        S.dummy(x + (struck ? (hash(Math.floor(t * 40) + i) - .5) * 2 * u : 0), G, { line: struck ? "#ffffff" : "#e07a68", fill: struck ? "#bfe8ffcc" : "#2a100dd9" });
        if (struck) {
          S.bolt(x + (hash(i) - .5) * 20 * u, 14 * u, x, S.head(), Math.floor(t * 30) + i * 7, "#7fd4ff", 2.5, 1 - zap / .3);
          S.light(x, S.chest(), 24 * u, "#9fe0ffaa", 1 - zap / .3);
          S.boom(zap, x, G, ["#bfeaff", "#5ab8ff"], { n: 10, reach: 14, life: .3, seed: i });
        }
      });
      if (t > 1.35 && t < 1.55) { S.tint("#dff4ff", .25); S.bolt(w * .72, 12 * u, w * .76, G, Math.floor(t * 30), "#9fd8ff", 3); }
    };
  }],

  /* снайперський постріл: приціл шукає голову, заряд, трасер, ворони */
  "Vindicta": ["Assassinate", S => {
    const { u, G, w, hx, hy, ex, P, out, io, lerp, show, hash } = S;
    S.art([{ translate: "0 0" }, { translate: "14px 0", offset: .7 }, { translate: "-6px 0", offset: .76 }, { translate: "0 0" }], 0, 2.2);
    S.glowArt("#c98bff", .9, .9);
    return t => {
      const lock = io(P(t, .1, 1.2)), k = t - 1.55, head = S.head();
      S.tint("#0a0512", .55 * show(t, 0, 2.5, .3));
      const fall = out(P(k, .05, .6));
      S.dummy(ex - fall * 6 * u, G, { rot: -fall * 1.35, a: 1 - P(k, 1.4, 1.9), line: k > 0 && k < .15 ? "#fff" : "#e07a68" });
      if (k < 0) {
        const rx = lerp(ex - 30 * u, ex, lock) + Math.sin(t * 9) * 8 * u * (1 - lock), ry = lerp(head + 22 * u, head, lock) + Math.cos(t * 7) * 5 * u * (1 - lock);
        const r = lerp(22, 9, lock) * u, color = lock > .97 ? "#ff5a70" : "#c98bff";
        S.oval(rx, ry, r, r, color, 1.6); S.oval(rx, ry, r * .25, r * .25, color, 1.2);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) S.line(rx + dx * r * .6, ry + dy * r * .6, rx + dx * r * 1.6, ry + dy * r * 1.6, color, 1.6);
        S.oval(rx, ry, r * 1.25, r * 1.25, "#fff", 2.4, .9, -Math.PI / 2, -Math.PI / 2 + S.TAU * P(t, .5, 1.5));
        S.line(hx, hy, rx, ry, "#ff5a70", 1, .5 * P(t, .9, 1.2));
        S.light(hx, hy, 14 * u * P(t, .7, 1.5), "#c98bffee", 1);
      } else {
        const fade = 1 - P(k, 0, .7);
        S.line(hx, hy, ex - (ex - hx) * -1.9, head + (head - hy) * 1.9, "#c98bff", 7 * u * fade, fade * .5);
        S.line(hx, hy, ex - 40 * u, head - (hy - head) * .9, "#fff", 1.6 * u * fade + .5, fade);
        S.light(hx, hy, 30 * u, "#ffffffee", 1 - P(k, 0, .18));
        S.boom(k, ex, head, ["#fff", "#c98bff", "#ff5a70"], { n: 30, reach: 26, seed: 4 });
        for (let i = 0; i < 7; i++) {
          const p = P(k, .2 + i * .05, 1.8 + i * .05);
          if (p <= 0 || p >= 1) continue;
          const side = (i - 3) / 3;
          S.at(ex - 6 * u + side * out(p) * 62 * u, G - 14 * u - out(p) * (52 - Math.abs(side) * 20 + hash(i) * 14) * u, side * .35, () => {
            const flap = Math.sin(t * 17 + i * 2) * 4.6 * u, z = .8 + hash(i + 2) * .6;
            S.poly([[-9 * u, -flap], [-4 * u, -1.4 * u - flap * .3], [-u, -u], [0, -2.6 * u], [u, -u], [4 * u, -1.4 * u - flap * .3], [9 * u, -flap], [4 * u, u - flap * .2], [u, 2.4 * u], [-u, 2.4 * u], [-4 * u, u - flap * .2]].map(([x, y]) => [x * z, y * z]), { fill: "#08040e", stroke: "#b888e8", width: 1.2, a: 1 - p * p });
          });
        }
      }
    };
  }],

  /* обмін душами: смуги здоров'я героя та ворога міняються місцями */
  "Lady Geist": ["Soul Exchange", S => {
    const { u, G, hx, ex, P, io, out, lerp, show, hash } = S;
    S.glowArt("#38d890", .3, 1.8);
    return t => {
      const swap = io(P(t, .7, 2)), a = show(t, 0, 3.5, .3);
      const mine = lerp(.14, .92, io(P(t, 1.2, 2.1))), theirs = lerp(.92, .14, io(P(t, 1.2, 2.1)));
      S.tint("#02140d", .4 * a);
      S.dummy(ex, G, { line: swap > .5 ? "#ff3b57" : "#e07a68", sy: 1 - .07 * P(t, 1.8, 2.2) });
      S.bar(ex, S.head() - 14 * u, theirs, theirs > .5 ? "#4ad890" : "#e8304a", a);
      S.bar(hx - 10 * u, 16 * u, mine, mine > .5 ? "#4ad890" : "#e8304a", a);
      const from = [hx - 10 * u, 28 * u], to = [ex, S.chest()];
      for (let i = 0; i < 24; i++) {
        const p = P(t, .55 + i * .035, 1.55 + i * .035);
        if (p <= 0 || p >= 1) continue;
        const red = i % 2, k = red ? p : 1 - p, bend = Math.sin(p * Math.PI) * (red ? 26 : -26) * u;
        const x = lerp(from[0], to[0], k), y = lerp(from[1], to[1], k) + bend + Math.sin(p * 14 + i) * 2 * u;
        S.light(x, y, 8 * u, red ? "#ff3b57cc" : "#4affa8cc", .9);
        S.dot(x, y, 1.4 * u, "#fff", .9);
      }
      S.line(from[0], from[1], to[0], to[1], "#5affb0", 1, .35 * show(t, .4, 2.2));
      const k = t - 2.15;
      if (k > 0) {
        S.wave(k, ex, "#ff3b57"); S.boom(k, ex, S.chest(), ["#ff3b57", "#8a0a20"], { n: 22, reach: 20 });
        for (let i = 0; i < 9; i++) S.text("+", hx - 16 * u + hash(i) * 26 * u, S.G - ((k * .9 + hash(i + 3)) % 1) * 60 * u, 7 * u, "#6affb8", out(P(k, 0, .3)) * a);
      }
    };
  }],

  /* плечовий таран: розгін, удар ворога об стіну */
  "Abrams": ["Shoulder Charge", S => {
    const { u, G, w, P, inn, out, lerp, hash } = S, wall = w * .42;
    S.art([{ translate: "0 0" }, { translate: "34px 0", offset: .25 }, { translate: `-${w * .16}px 0`, offset: .55 }, { translate: `-${w * .16}px 0`, offset: .68 }, { translate: "0 0" }], .1, 2.4);
    S.shake(1.45, 18, .55);
    return t => {
      const run = inn(P(t, .75, 1.45)), k = t - 1.45;
      const rise = out(P(t, 0, .35)) * (1 - P(t, 3, 3.5));
      for (let row = 0; row < 7; row++) for (let col = 0; col < 3; col++) {
        const bh = 9 * u, x = wall - (col + 1) * 9 * u + (row % 2) * 4 * u, y = G - (row + 1) * bh * rise;
        const crack = k > 0 ? (hash(row * 3 + col) - .5) * 2 * u * Math.max(0, 1 - k * 3) : 0;
        S.poly([[x + crack, y], [x + 8 * u + crack, y], [x + 8 * u + crack, y + bh - u], [x + crack, y + bh - u]], { fill: "#3a2a22", stroke: "#8a6a52", width: 1, a: rise });
      }
      const x = lerp(S.ex + 4 * u, wall + 6 * u, run);
      const front = lerp(S.hx - 14 * u, x + 12 * u, P(t, .75, 1.1));
      if (t > .75 && k < .15) {
        for (let i = 0; i < 8; i++) S.line(front + (6 + hash(i) * 30) * u, G - hash(i + 4) * 42 * u, front + 2 * u, G - hash(i + 4) * 42 * u, "#7fd8ee", 1.5, .8);
        S.oval(front, S.chest(), 9 * u, 24 * u, "#9ff0ff", 2.5, .9, Math.PI * .5, Math.PI * 1.5);
      }
      for (let i = 0; i < 16; i++) {
        const p = P(t, .7 + i * .045, 1.4 + i * .045);
        if (p > 0 && p < 1) S.dot(lerp(S.hx, wall, i / 16) + hash(i) * 8 * u, G - p * 7 * u, (2 + p * 5) * u, "#c8a878", .35 * (1 - p));
      }
      S.dummy(x, G - (run > 0 && k < 0 ? Math.sin(run * Math.PI) * 6 * u : 0), { sx: k > 0 && k < .25 ? .6 : 1, rot: run * -.25 * (1 - P(k, 0, .2)) + out(P(k, .7, 1.2)) * 1.2 });
      if (k > 0) {
        for (let i = 0; i < 9; i++) {
          let px = wall, py = S.chest();
          const a = i / 9 * S.TAU + .3;
          const pts = [[px, py]];
          for (let j = 1; j < 4; j++) { px += Math.cos(a + (hash(i * 5 + j) - .5)) * 7 * u * out(P(k, 0, .15)); py += Math.sin(a + (hash(i + j * 5) - .5)) * 7 * u * out(P(k, 0, .15)); pts.push([px, py]); }
          S.poly(pts, { stroke: "#ffe0b0", width: 1.6, a: 1 - P(k, .8, 1.6), open: true });
        }
        S.tint("#fff", .5 * (1 - P(k, 0, .15)));
        S.boom(k, wall, S.chest(), ["#ffd8a0", "#b08060", "#fff"], { n: 36, reach: 34, fall: 55, size: 2.2 });
        S.wave(k, wall, "#e0b080", { size: 55 });
        S.dizzy(t, wall + 6 * u, S.head() - 4 * u, P(k, .15, .3) * (1 - P(k, .7, .9)));
      }
    };
  }],

  /* телекінез: карти влітають, ворог злітає й гримить об землю */
  "Wraith": ["Card Trick + Telekinesis", S => {
    const { u, G, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S;
    const card = (x, y, rot, a, suit) => S.at(x, y, rot, () => {
      S.poly([[-3 * u, -4.6 * u], [3 * u, -4.6 * u], [3 * u, 4.6 * u], [-3 * u, 4.6 * u]], { fill: "#f4ecff", stroke: "#a870d8", width: 1.4, a });
      S.text(suit, 0, 0, 5 * u, suit === "♥" || suit === "♦" ? "#c0284a" : "#2a1440", a);
    });
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -10px", rotate: "-2deg", offset: .5 }, { translate: "0 0", rotate: "0deg" }], .3, 2.2);
    S.glowArt("#b060e0", .9, 1.2); S.shake(2.2, 15, .45);
    return t => {
      const lift = io(P(t, 1, 1.7)) * (1 - inn(P(t, 1.95, 2.2))), k = t - 2.2;
      const dy = G - lift * 30 * u;
      for (let i = 0; i < 4; i++) {
        const fan = out(P(t, i * .08, .45 + i * .08)), fly = inn(P(t, .55 + i * .12, .95 + i * .12));
        const sx = hx - 12 * u + (i - 1.5) * 8 * u * fan, sy = hy - 8 * u - Math.sin((i + .5) / 4 * Math.PI) * 6 * u * fan;
        if (fly < 1) card(lerp(sx, ex, fly), lerp(sy, S.chest(), fly), (i - 1.5) * .25 * fan + fly * 9, fan, "♠♥♣♦"[i]);
        else S.boom(t - .95 - i * .12, ex, S.chest(), ["#e0b0ff", "#fff"], { n: 10, reach: 12, life: .35, seed: i });
      }
      S.dummy(ex, dy, { rot: Math.sin(t * 6) * .18 * lift, line: lift > .1 ? "#d890ff" : "#e07a68", sy: k > 0 && k < .18 ? .7 : 1 });
      if (lift > .02) {
        S.light(ex, S.chest(dy), 26 * u, "#a860e0aa", lift);
        for (let i = 0; i < 7; i++) { const q = t * 5 + i * S.TAU / 7; card(ex + Math.cos(q) * 16 * u, S.chest(dy) + Math.sin(q) * 6 * u, q, lift * (Math.sin(q) > -.4 ? 1 : .35), "♠♥♣♦"[i % 4]); }
        S.line(hx - 8 * u, hy, ex, S.chest(dy), "#c880ff", 1.4, lift * .6);
      }
      if (k > 0) {
        S.wave(k, ex, "#c880ff", { size: 55 }); S.wave(k - .12, ex, "#fff", { size: 40 });
        S.boom(k, ex, G, ["#c880ff", "#8a60a0", "#fff"], { n: 30, reach: 28, up: 20 });
        for (let i = -3; i <= 3; i++) S.line(ex + i * 5 * u, G, ex + i * 9 * u, G + Math.abs(i % 2) * 4 * u + 2 * u, "#d8a0ff", 1.5, 1 - P(k, .6, 1.2));
        S.dizzy(t, ex, S.head() - 4 * u, 1 - P(k, .8, 1.1));
      }
    };
  }],

  /* турель розкладається й стріляє, потім залп самонавідних ракет */
  "McGinnis": ["Mini Turret + Heavy Barrage", S => {
    const { u, G, hx, hy, ex, P, out, back, lerp, show, hash } = S, tx = S.w * .68;
    [1.55, 1.75, 1.95, 2.15, 2.35].forEach(at => S.shake(at, 8, .2));
    return t => {
      const build = back(P(t, 0, .45)), aim = Math.atan2(S.chest() - (G - 14 * u), ex - tx), kick = t > .5 && t < 2.6 ? (t * 9) % 1 : 1;
      const gone = 1 - P(t, 2.9, 3.3);
      S.line(tx - 8 * u, G, tx, G - 10 * u, "#c8a060", 2.4 * u * .5, build * gone);
      S.line(tx + 8 * u, G, tx, G - 10 * u, "#c8a060", 2.4 * u * .5, build * gone);
      S.at(tx, G - 14 * u, aim + Math.PI, () => {
        S.poly([[-7 * u, -5 * u], [6 * u, -5 * u], [6 * u, 5 * u], [-7 * u, 5 * u]], { fill: "#3a3226", stroke: "#e8c070", a: gone });
        S.line(-7 * u, 0, -(15 - (kick < .3 ? 2 : 0)) * u, 0, "#e8c070", 2.6 * u, gone);
      }, build, build);
      for (let i = 0; i < 14; i++) {
        const p = P(t, .55 + i * .11, .75 + i * .11);
        if (p > 0 && p < 1) { const x = lerp(tx - 16 * u, ex, p), y = lerp(G - 14 * u, S.chest(), p); S.line(x, y, x - Math.cos(aim) * 7 * u, y - Math.sin(aim) * 7 * u, "#ffe29a", 1.6, 1); }
        S.boom(t - .75 - i * .11, ex, S.chest() + (hash(i) - .5) * 8 * u, ["#ffe29a"], { n: 5, reach: 8, life: .18, seed: i });
      }
      S.dummy(ex, G, { rot: t > .75 && t < 2.6 ? Math.sin(t * 40) * .03 - P(t, 1.5, 2.4) * .3 : -.3 * P(t, 1.5, 2.4) });
      for (let i = 0; i < 5; i++) {
        const t0 = .9 + i * .2, p = P(t, t0, t0 + .65);
        const endX = ex + (hash(i + 2) - .5) * 22 * u;
        const path = q => [(1 - q) ** 2 * hx + 2 * (1 - q) * q * (S.w * .66 + i * 3 * u) + q * q * endX, (1 - q) ** 2 * hy + 2 * (1 - q) * q * (-30 * u - hash(i) * 20 * u) + q * q * (G - 4 * u)];
        if (p > 0 && p < 1) {
          for (let j = 1; j < 9; j++) { const q = p - j * .035; if (q > 0) { const [sx, sy] = path(q); S.dot(sx, sy, (1 + j * .45) * u, "#b0a898", .4 * (1 - j / 9)); } }
          const [x, y] = path(p), [nx, ny] = path(Math.min(1, p + .02));
          S.at(x, y, Math.atan2(ny - y, nx - x), () => { S.poly([[5 * u, 0], [0, -2 * u], [-4 * u, -2 * u], [-4 * u, 2 * u], [0, 2 * u]], { fill: "#d84a3a", stroke: "#ffd0a0", width: 1 }); S.light(-6 * u, 0, 5 * u, "#ffb040ee"); });
        }
        const k = t - t0 - .65;
        if (k > 0 && k < .7) { S.light(endX, G - 6 * u, 26 * u, "#ffa030dd", 1 - k / .4); S.boom(k, endX, G - 4 * u, ["#ffd070", "#ff7030", "#fff"], { n: 18, reach: 22, life: .7, up: 10, seed: i * 9 }); S.wave(k, endX, "#ffb060", { size: 24, life: .6 }); }
      }
    };
  }],

  /* парадоксальний обмін: заряд часу, годинник назад, герой і ворог міняються місцями */
  "Paradox": ["Paradoxical Swap", S => {
    const { u, G, w, hx, hy, ex, P, out, io, lerp, show, hash } = S;
    const jump = -(hx - ex);
    S.art([{ translate: "0 0", opacity: 1 }, { opacity: 0, offset: .08 }, { translate: `${jump * .6}px 0`, opacity: 0, offset: .12 }, { translate: `${jump * .6}px 0`, opacity: 1, offset: .2 }, { translate: `${jump * .6}px 0`, opacity: 1, offset: .72 }, { opacity: 0, offset: .8 }, { translate: "0 0", opacity: 0, offset: .84 }, { translate: "0 0", opacity: 1 }], 1.05, 2.3, "linear");
    return t => {
      const shot = P(t, .45, 1.05), k = t - 1.15;
      const dx = k > 0 && t < 2.95 ? hx - 6 * u : ex;
      S.light(hx - 8 * u, hy, 16 * u * P(t, 0, .45), "#b070ffdd", t < .45 ? 1 : 0);
      if (shot > 0 && shot < 1) {
        const x = lerp(hx - 8 * u, ex, shot);
        S.light(x, hy + 4 * u, 14 * u, "#c890ffee");
        for (let i = 0; i < 3; i++) S.oval(x + i * 9 * u, hy + 4 * u, (6 - i) * u, (11 - i * 2) * u, "#8fe3ff", 1.6, .8 - i * .25);
      }
      S.dummy(dx, G, { line: k > 0 && k < 1.6 ? "#8fe3ff" : "#e07a68", a: k > -.05 && k < .12 ? 0 : 1 });
      const face = show(t, .9, 3.2, .3), r = 34 * u * out(P(t, .9, 1.3)), mid = (hx + ex) / 2;
      S.oval(mid, 46 * u, r, r, "#8fe3ff", 1.4, face * .7);
      for (let i = 0; i < 12; i++) { const a = i / 12 * S.TAU; S.line(mid + Math.cos(a) * r * .86, 46 * u + Math.sin(a) * r * .86, mid + Math.cos(a) * r, 46 * u + Math.sin(a) * r, "#d8c0ff", 2, face * .8); }
      const spin = -io(P(t, .9, 2.6)) * S.TAU * 3;
      S.line(mid, 46 * u, mid + Math.sin(spin) * r * .8, 46 * u - Math.cos(spin) * r * .8, "#fff", 1.6, face);
      S.line(mid, 46 * u, mid + Math.sin(spin / 12) * r * .5, 46 * u - Math.cos(spin / 12) * r * .5, "#fff", 2.6, face);
      for (const [at, x1, x2] of [[1.15, ex, hx - 6 * u], [2.95, hx - 6 * u, ex]]) {
        const q = t - at;
        if (q > -.02 && q < .5) for (const x of [x1, x2]) {
          S.light(x, S.chest(), 30 * u, "#a080ffcc", 1 - q / .35);
          for (let i = 0; i < 7; i++) S.line(x - 9 * u, G - hash(i) * 46 * u, x + 9 * u * (1 - q), G - hash(i) * 46 * u, i % 2 ? "#8fe3ff" : "#c890ff", 2.5, 1 - q / .5);
        }
      }
    };
  }],

  /* сингулярність: чорна діра в руках затягує трьох і схлопується */
  "Dynamo": ["Singularity", S => {
    const { u, G, w, P, out, inn, io, lerp, show, hash } = S, hole = [w * .6, 44 * u], foes = [w * .42, w * .5, w * .71];
    S.glowArt("#8a5cff", .2, 2.4); S.shake(2.45, 20, .5);
    return t => {
      const open = out(P(t, .1, .8)) * (1 - inn(P(t, 2.3, 2.5))), pull = io(P(t, .8, 2.3)), k = t - 2.5;
      S.tint("#06001a", .55 * show(t, 0, 2.9, .35));
      for (let i = 0; i < 60 && k < 0; i++) {
        const p = (t * .8 + hash(i)) % 1, a = hash(i + 5) * S.TAU + p * 4.5, d = (1 - p) * (60 + hash(i + 9) * 40) * u * open + 6 * u;
        S.line(hole[0] + Math.cos(a) * d, hole[1] + Math.sin(a) * d * .6, hole[0] + Math.cos(a + .18) * d * 1.06, hole[1] + Math.sin(a + .18) * d * .64, i % 3 ? "#b79bff" : "#6ad0ff", 1.5, open * p);
      }
      foes.forEach((x, i) => {
        const a = t * 4 + i * S.TAU / 3;
        const px = lerp(x, hole[0] + Math.cos(a) * 15 * u, pull), py = lerp(G, hole[1] + Math.sin(a) * 7 * u + 16 * u, pull);
        if (k < 0) S.dummy(px, py, { s: 1 - pull * .45, rot: pull * a, line: pull > .2 ? "#c0a0ff" : "#e07a68" });
        else { const q = out(P(k, 0, .6)); S.dummy(lerp(hole[0], x, q), lerp(hole[1] + 16 * u, G, inn(P(k, 0, .6))), { s: lerp(.55, 1, q), rot: (1 - q) * 6 }); S.dizzy(t, x, S.head() - 4 * u, P(k, .5, .7)); }
      });
      if (open > 0) {
        S.light(hole[0], hole[1], 34 * u * open, "#7a3affdd");
        for (let i = 0; i < 3; i++) S.oval(hole[0], hole[1], (17 + i * 6) * u * open, (5 + i * 2.4) * u * open, "#d0b0ff", 1.6, .8 - i * .2, t * (3 - i), t * (3 - i) + 4.6);
        S.dot(hole[0], hole[1], 10 * u * open * (1 + Math.sin(t * 12) * .05), "#02000a");
        S.oval(hole[0], hole[1], 10.5 * u * open, 10.5 * u * open, "#fff", 1.4, open);
      }
      if (k > 0) {
        S.tint("#e8dcff", .8 * (1 - P(k, 0, .3)));
        for (let i = 0; i < 2; i++) S.oval(hole[0], hole[1], out(P(k, i * .1, .7)) * 80 * u, out(P(k, i * .1, .7)) * 55 * u, "#b79bff", 3, 1 - P(k, .1, .7));
        S.boom(k, hole[0], hole[1], ["#fff", "#b79bff", "#6ad0ff"], { n: 44, reach: 60, fall: 5 });
      }
    };
  }],

  /* крижаний купол над своїми; ворог зовні промерзає в брилу, яка тріскає */
  "Kelvin": ["Arctic Beam + Frozen Shelter", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, back, lerp, show, hash } = S, mouth = hx - 12 * u;
    S.art([{ translate: "0 0" }, { translate: "-12px 0", offset: .25 }, { translate: "0 0" }], 0, 1.4);
    S.glowArt("#9fe8ff", 1.7, 1.4); S.shake(2.55, 12, .35);
    return t => {
      const beam = show(t, .2, 1.7, .2), freeze = P(t, .4, 1.6), k = t - 2.55;
      for (let i = 0; i < 46; i++) {
        const p = (t * .5 + hash(i)) % 1;
        S.dot(hash(i + 1) * w, p * S.h + Math.sin(t * 2 + i) * 2 * u, (.5 + hash(i + 2)) * u, "#eaf8ff", .7 * show(t, 0, 3.5, .4));
      }
      S.dummy(ex, G, { line: freeze > .6 ? "#d8f4ff" : "#e07a68", fill: freeze > .6 ? "#5a98c0cc" : "#2a100dd9" });
      if (beam > 0) {
        const tip = lerp(mouth, ex, out(P(t, .2, .55)));
        S.poly([[mouth, hy - 2 * u], [tip, S.chest() - 11 * u], [tip, S.chest() + 11 * u], [mouth, hy + 2 * u]], { fill: "#8fd8ff", a: beam * .35 });
        for (let i = 0; i < 30; i++) { const p = (t * 2.2 + hash(i + 40)) % 1; const x = lerp(mouth, tip, p); S.star(x, lerp(hy, S.chest(), p) + (hash(i) - .5) * 20 * u * p, (1 + p * 2) * u, "#fff", beam * (1 - p * .5), 6, .25); }
      }
      if (k < 0 && freeze > .5) {
        const grow = back(P(t, 1.2, 1.7)), H = 46 * u;
        S.poly([[-13, 0], [-15, -.55], [-6, -1], [9, -.9], [15, -.4], [12, 0]].map(([x, y]) => [ex + x * u * grow, G + y * H * grow]), { fill: "#a8e4ff55", stroke: "#e8faff", width: 2, a: P(t, 1.2, 1.4) });
        S.line(ex - 6 * u, G - H * .9 * grow, ex - 11 * u, G - H * .3, "#fff", 2, .6 * P(t, 1.4, 1.7));
      }
      if (k > 0) {
        for (let i = 0; i < 18; i++) {
          const a = hash(i) * S.TAU, d = out(P(k, 0, .7)) * (20 + hash(i + 3) * 22) * u;
          S.at(ex + Math.cos(a) * d, S.chest() + Math.sin(a) * d * .7 + inn(P(k, 0, .8)) * 22 * u, a + k * 7, () => S.poly([[0, -4 * u], [2.4 * u, 2 * u], [-2 * u, 3 * u]], { fill: "#bfeaffcc", stroke: "#fff", width: 1, a: 1 - P(k, .5, .9) }));
        }
        S.tint("#dff6ff", .45 * (1 - P(k, 0, .2)));
      }
      const dome = out(P(t, 1.7, 2.3)) * (1 - P(t, 3.3, 3.6)), r = 46 * u * dome, cx = hx + 2 * u;
      if (dome > 0) {
        S.light(cx, G - 20 * u, r * 1.3, "#7fd0ff66");
        for (let i = 0; i < 4; i++) S.oval(cx, G, r * (1 - i * .24), r * 1.45, "#d8f6ff", i ? 1 : 2.6, dome * (i ? .4 : .95), Math.PI, S.TAU);
        for (const y of [.45, .9, 1.25]) S.oval(cx, G - r * y, r * Math.cos(Math.asin(y / 1.45)), r * .07, "#bfeaff", 1, dome * .5);
        S.oval(cx, G, r, r * .2, "#d8f6ff", 2, dome);
      }
    };
  }],

  /* димова завіса й сонний кинджал: герой зникає, ворог засинає */
  "Haze": ["Smoke Bomb + Sleep Dagger", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ opacity: 1 }, { opacity: .06, offset: .14 }, { opacity: .06, offset: .76 }, { opacity: 1 }], .15, 3);
    return t => {
      const a = show(t, 0, 3.5, .4);
      S.tint("#0c0618", .4 * a);
      for (let i = 0; i < 34; i++) {
        const p = P(t, .1 + hash(i) * .45, 2.4 + hash(i + 1));
        if (p <= 0 || p >= 1) continue;
        const x = hx + 6 * u + (hash(i + 2) - .62) * 92 * u * out(p), y = S.G - 6 * u - hash(i + 3) * 58 * u * out(p);
        const r = (4 + hash(i + 4) * 5 + out(p) * 7) * u;
        S.light(x, y, r * 1.5, i % 3 ? "#6a4890cc" : "#a880d8cc", .55 * (1 - p));
        S.oval(x, y, r, r * .85, "#c8a8f0", 1.4, .35 * (1 - p), t * 2 + i, t * 2 + i + 3.6);
      }
      const flight = inn(P(t, .95, 1.4)), k = t - 1.4, sleep = out(P(k, .1, .9));
      S.dummy(ex - sleep * 3 * u, G, { rot: -sleep * .42, sy: 1 - sleep * .14, line: sleep > .3 ? "#b890ff" : "#e07a68" });
      if (t > .8 && k < 0) {
        const x = lerp(hx - 10 * u, ex + 3 * u, flight), y = lerp(hy - 8 * u, S.chest(), flight);
        S.line(x + 26 * u * flight, y - 4 * u * flight, x, y, "#c8a0ff", 2.5, .5 * flight);
        S.at(x, y, -flight * S.TAU * 3, () => { S.poly([[-9 * u, 0], [-2 * u, -2.2 * u], [1 * u, 0], [-2 * u, 2.2 * u]], { fill: "#f0e8ff", stroke: "#a070e0", width: 1 }); S.line(u, 0, 7 * u, 0, "#7a50a8", 2.4 * u); });
      }
      if (k > 0) {
        S.boom(k, ex, S.chest(), ["#e0c8ff", "#9a70d0"], { n: 16, reach: 16, life: .5 });
        if (k < .25) S.line(ex - 12 * u, S.chest() - 9 * u, ex + 10 * u, S.chest() + 8 * u, "#fff", 2.4, 1 - k / .25);
        for (let i = 0; i < 3; i++) {
          const p = (k * .65 + i / 3) % 1;
          if (k > i * .25) S.text("Z", ex - 12 * u - p * 14 * u + Math.sin(p * 9) * 3 * u, S.head() - p * 34 * u, (5 + p * 8) * u, "#e0ccff", Math.sin(p * Math.PI) * (1 - P(k, 1.8, 2.2)));
        }
      }
    };
  }],

  /* ласо крутиться над головою, ловить ворога й тягне на порохову бочку */
  "Holliday": ["Spirit Lasso + Powder Keg", S => {
    const { u, G, w, hx, ex, P, out, inn, io, lerp, show, hash } = S, hand = [hx - 8 * u, 40 * u], keg = w * .65;
    S.art([{ rotate: "0deg" }, { rotate: "4deg", offset: .3 }, { rotate: "-5deg", offset: .5 }, { rotate: "0deg" }], 0, 1.8);
    S.shake(2.05, 17, .5);
    return t => {
      const thrown = out(P(t, .7, 1.15)), pull = io(P(t, 1.3, 2)), k = t - 2.05;
      const fx = lerp(ex, keg - 9 * u, pull);
      const drop = inn(P(t, .1, .5));
      if (k < 0) {
        S.at(keg, lerp(-10 * u, G, drop), 0, () => {
          S.poly([[-6 * u, 0], [-8 * u, -8 * u], [-6 * u, -16 * u], [6 * u, -16 * u], [8 * u, -8 * u], [6 * u, 0]], { fill: "#5a3018", stroke: "#e0a060" });
          for (const y of [-4, -12]) S.line(-7.4 * u, y * u, 7.4 * u, y * u, "#c8c0b0", 1.6);
          S.line(0, -16 * u, 3 * u, -21 * u, "#d8d0c0", 1.4);
          S.star(3 * u, -21 * u, (2 + hash(Math.floor(t * 30)) * 2.4) * u, "#ffd060", 1, 6, .35);
        });
      }
      const spin = t * 17, loopX = lerp(hand[0], fx, thrown), loopY = lerp(hand[1] - 14 * u, S.chest(G - Math.sin(pull * Math.PI) * 8 * u), thrown);
      S.dummy(fx, G - Math.sin(pull * Math.PI) * 8 * u - (k > 0 ? Math.sin(P(k, 0, .7) * Math.PI) * 32 * u : 0), { rot: pull * .5 * (1 - P(k, 0, .1)) + P(k, 0, .7) * S.TAU, line: thrown >= 1 ? "#ffb870" : "#e07a68" });
      if (k < 0) {
        S.poly([[hand[0], hand[1]], [(hand[0] + loopX) / 2, (hand[1] + loopY) / 2 + 10 * u * (1 - pull)], [loopX, loopY]], { stroke: "#ffcf80", width: 2, open: true });
        const rx = lerp(16, 8, thrown) * u, ry = thrown < 1 ? rx * (.3 + .1 * Math.sin(spin)) : 3 * u;
        S.oval(loopX, loopY, rx, ry, "#ffcf80", 2.4);
        S.oval(loopX, loopY, rx, ry, "#fff6d8", 1, 1, spin, spin + 2);
        if (thrown >= 1) S.oval(loopX, loopY + 5 * u, rx * .9, ry, "#ffcf80", 2);
      }
      if (k > 0) {
        S.light(keg, G - 10 * u, 55 * u * out(P(k, 0, .2)), "#ff9020ee", 1 - P(k, .1, .7));
        S.tint("#ffd090", .5 * (1 - P(k, 0, .18)));
        S.boom(k, keg, G - 8 * u, ["#ffd060", "#ff6020", "#fff0c0"], { n: 36, reach: 42, up: 25, life: 1 });
        for (let i = 0; i < 6; i++) S.at(keg + (hash(i) - .5) * 70 * u * out(P(k, 0, .8)), G - 8 * u - Math.sin(P(k, 0, .9) * Math.PI) * (20 + hash(i + 2) * 30) * u, k * 9 + i, () => S.poly([[-4 * u, -u], [4 * u, -u], [4 * u, u], [-4 * u, u]], { fill: "#8a5028", a: 1 - P(k, .7, 1.1) }));
        S.wave(k, keg, "#ffb060", { size: 55 });
      }
    };
  }],

  /* рука-гак притягує ворога, далі гіперпромінь */
  "Bebop": ["Grapple Arm + Hyper Beam", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S, near = hx - 22 * u, arm = [hx - 8 * u, hy + 6 * u];
    S.art([{ translate: "0 0" }, { translate: "0 0", offset: .5 }, { translate: "22px 0", offset: .6 }, { translate: "14px 0", offset: .85 }, { translate: "0 0" }], .5, 2.8);
    S.glowArt("#ff4fd8", 1.5, 1.8); S.shake(1.95, 7, 1.1);
    return t => {
      const go = out(P(t, .15, .65)), pull = io(P(t, .75, 1.3)), charge = P(t, 1.35, 1.9), beam = show(t, 1.95, 3.1, .12);
      const fx = lerp(ex - 8 * u, near, pull), push = out(P(t, 1.95, 3)) * (near - ex + 8 * u);
      const x = fx - push;
      S.dummy(x, G, { rot: beam > 0 ? -.25 + Math.sin(t * 50) * .04 : pull * (1 - pull) * .7, line: beam > 0 ? "#fff" : "#e07a68", fill: beam > 0 ? "#ff60d888" : "#2a100dd9" });
      if (t > .15 && pull < 1) {
        const tipX = pull > 0 ? fx + 6 * u : lerp(arm[0], ex - 2 * u, go), tipY = lerp(arm[1], S.chest(), go);
        for (let i = 1; i < 14; i++) S.oval(lerp(arm[0], tipX, i / 14), lerp(arm[1], tipY, i / 14), 2.2 * u, 1.3 * u, "#c8c4b8", 1.5);
        S.at(tipX, tipY, 0, () => {
          S.poly([[5 * u, -4 * u], [-u, -5 * u], [-u, 5 * u], [5 * u, 4 * u]], { fill: "#6a5a50", stroke: "#e8d8c0" });
          const grip = go >= 1 ? .4 : 1;
          for (const s of [-1, 0, 1]) S.poly([[-u, s * 3.4 * u], [-6 * u, s * 6 * u * grip], [-10 * u, s * 2.4 * u * grip]], { stroke: "#e8d8c0", width: 2.2, open: true });
        });
        S.boom(t - .65, ex, S.chest(), ["#ffe0a0", "#fff"], { n: 14, reach: 14, life: .35 });
      }
      const gun = [hx - 10 * u, hy - 6 * u];
      if (charge > 0 && beam <= 0 && t < 2) {
        S.light(gun[0], gun[1], 20 * u * charge, "#ff4fd8ee");
        for (let i = 0; i < 16; i++) { const p = (charge * 3 + hash(i)) % 1, a = hash(i + 4) * S.TAU; S.line(gun[0] + Math.cos(a) * (1 - p) * 28 * u, gun[1] + Math.sin(a) * (1 - p) * 28 * u, gun[0] + Math.cos(a) * (1 - p) * 20 * u, gun[1] + Math.sin(a) * (1 - p) * 20 * u, "#8ff4ff", 1.6, charge * p); }
      }
      if (beam > 0) {
        const thick = 13 * u * beam * (1 + Math.sin(t * 55) * .12), end = -10;
        const ey = S.chest();
        S.tint("#2a0030", .35 * beam);
        S.line(gun[0], gun[1], end, ey + 5 * u, "#ff2fc8", thick * 1.9, .35 * beam);
        S.line(gun[0], gun[1], end, ey + 5 * u, "#ff7ae0", thick, .9 * beam);
        S.line(gun[0], gun[1], end, ey + 5 * u, "#fff", thick * .4, beam);
        for (let i = 0; i < 3; i++) { const p = (t * 2.6 + i / 3) % 1; S.oval(lerp(gun[0], end, p), lerp(gun[1], ey + 5 * u, p), 4 * u, thick * 1.3, "#8ff4ff", 1.6, beam * (1 - p)); }
        S.light(x, ey, 26 * u, "#ffb0f0cc", beam);
        S.boom((t * 2.4) % 1 * .4, x + 4 * u, ey, ["#fff", "#8ff4ff", "#ff7ae0"], { n: 9, reach: 20, life: .4, seed: Math.floor(t * 2.4) });
      }
    };
  }],

  /* стає тінню, кішка Ава пролітає крізь ворога, коловий розтин */
  "Calico": ["Return to Shadows + Leaping Slash", S => {
    const { u, G, w, hx, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ filter: "brightness(1)", opacity: 1 }, { filter: "brightness(0)", opacity: .9, offset: .1 }, { filter: "brightness(0)", opacity: .1, offset: .2 }, { filter: "brightness(0)", opacity: .1, offset: .7 }, { filter: "brightness(1)", opacity: 1, offset: .9 }, { filter: "brightness(1)", opacity: 1 }], .1, 3.2);
    S.shake(1.6, 13, .35);
    const cat = (x, y, stretch, a) => S.at(x, y, 0, () => {
      const run = Math.sin(x / (3 * u));
      S.poly([[-9, -7], [-13, -9], [-14, -6], [-10, -5], [-7, -10], [-2, -9], [6, -10], [10, -13], [15, -9], [20, -15], [18, -8], [21, -3], [15, -5], [13 + run * 3, 1], [11 + run * 3, 0], [11, -5], [3, -4], [-1 - run * 3, 1], [-3 - run * 3, 0], [-3, -5], [-8, -4]].map(([px, py]) => [px * u * .9, py * u]), { fill: "#0a0414", stroke: "#b060ff", width: 1.6, a });
      S.dot(-9.5 * u, -7.5 * u, 1.1 * u, "#ffd84a", a);
    }, stretch, 1);
    return t => {
      const a = show(t, 0, 3.4, .3), dash = io(P(t, .7, 1.45)), k = t - 1.6;
      S.tint("#12001e", .45 * a);
      S.dummy(ex, G, { rot: k > 0 ? -.2 * (1 - P(k, .6, 1.2)) : 0 });
      for (let i = 0; i < 18; i++) { const p = (t * .9 + hash(i)) % 1; S.light(hx + (hash(i + 3) - .5) * 30 * u, G - p * 60 * u, (4 + p * 6) * u, "#4a1080cc", a * (1 - p) * P(t, .2, .5) * (1 - P(t, 2.4, 2.9))); }
      if (dash > 0 && dash < 1) {
        const at = q => [lerp(hx - 8 * u, ex - 34 * u, q), G - Math.sin(q * Math.PI) * 34 * u];
        for (let j = 4; j > 0; j--) if (dash - j * .06 > 0) cat(...at(dash - j * .06), 1.25, .14 * (5 - j));
        cat(...at(dash), 1.25, 1);
      } else if (t > 1.45) cat(ex - 34 * u, G, 1, 1 - P(t, 2.6, 3));
      if (k > 0) {
        const cy = S.chest(), spin = out(P(k, 0, .35)), fade = 1 - P(k, .35, .8);
        for (let i = 0; i < 3; i++) S.oval(ex, cy, (24 + i * 5) * u, (15 + i * 3) * u, i ? "#c080ff" : "#fff", (3.4 - i) * u * fade + .5, fade * (1 - i * .25), -1.2 + i * .9, -1.2 + i * .9 + spin * 5.6);
        S.boom(k, ex, cy, ["#e0b0ff", "#8020d0", "#fff"], { n: 28, reach: 32 });
        S.wave(k, ex, "#b060ff", { size: 40 });
        S.dot(hx - 4 * u, 32 * u, 1.3 * u, "#ffd84a", show(t, 1.9, 2.7)); S.dot(hx + 3 * u, 32 * u, 1.3 * u, "#ffd84a", show(t, 1.9, 2.7));
      }
    };
  }],

  /* натяг тятиви, заряджена стріла прошиває трьох, злітає сова */
  "Grey Talon": ["Charged Shot + Guided Owl", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S, bow = hx - 14 * u, foes = [w * .63, w * .54, w * .45];
    S.art([{ translate: "0 0" }, { translate: "18px 0", offset: .7 }, { translate: "-8px 0", offset: .76 }, { translate: "0 0" }], .1, 1.6);
    S.shake(1.3, 8, .25);
    return t => {
      const draw = io(P(t, .1, 1.1)), k = t - 1.25, y = S.chest();
      const a = show(t, 0, 1.6, .2);
      S.oval(bow + 6 * u, y, 10 * u, 22 * u, "#a8d890", 3, a, Math.PI * .6, Math.PI * 1.4);
      const tipY = 21 * u, nock = bow + (k < 0 ? draw * 15 : 0) * u + 3 * u;
      S.poly([[bow + 3 * u, y - tipY], [nock, y], [bow + 3 * u, y + tipY]], { stroke: "#f0f8e0", width: 1.2, a, open: true });
      if (k < 0) {
        S.line(nock, y, nock - 24 * u, y, "#e8f0d0", 1.6, a);
        S.poly([[nock - 29 * u, y], [nock - 23 * u, y - 2.6 * u], [nock - 23 * u, y + 2.6 * u]], { fill: "#b8f090", a });
        S.light(nock - 27 * u, y, 14 * u * draw, "#8affb0ee", draw);
        for (let i = 0; i < 12; i++) { const p = (t * 1.8 + hash(i)) % 1, q = hash(i + 3) * S.TAU; S.dot(nock - 27 * u + Math.cos(q) * (1 - p) * 18 * u, y + Math.sin(q) * (1 - p) * 18 * u, u, "#c8ffd0", p * draw); }
      } else {
        const x = bow - out(P(k, 0, .4)) * (bow + 20);
        S.line(x + 46 * u, y, x, y, "#8affb0", 6 * u * (1 - P(k, .2, .8)), .5 * (1 - P(k, .2, .8)));
        S.line(x + 22 * u, y, x, y, "#fff", 2.4, 1 - P(k, .35, .5));
        S.line(bow, y, x, y, "#c8ffd8", 1.6, .7 * (1 - P(k, 0, .7)));
      }
      foes.forEach((fx, i) => {
        const hit = .05 + i * .07, q = k - hit;
        S.dummy(fx - (q > 0 ? out(P(q, 0, .3)) * 5 * u : 0), G, { rot: q > 0 ? -Math.sin(P(q, 0, .5) * Math.PI) * .35 : 0, line: q > 0 && q < .15 ? "#fff" : "#e07a68" });
        if (q > 0) S.boom(q, fx, y, ["#c8ffd0", "#6ad090"], { n: 14, reach: 17, life: .55, seed: i * 5 });
      });
      const fly = P(t, 1.85, 3.3);
      if (fly > 0 && fly < 1) {
        const ox = lerp(hx - 4 * u, ex - 30 * u, fly), oy = 34 * u - Math.sin(fly * Math.PI) * 20 * u + inn(P(fly, .7, 1)) * 40 * u, flap = Math.sin(t * 16) * 9 * u;
        S.light(ox, oy, 20 * u, "#8affd8aa");
        S.at(ox, oy, inn(P(fly, .7, 1)) * -.5, () => {
          for (const s of [-1, 1]) S.poly([[s * 3 * u, -2 * u], [s * 11 * u, -flap - 3 * u], [s * 20 * u, -flap * 1.4], [s * 12 * u, -flap * .3 + 3 * u], [s * 3 * u, 3 * u]], { fill: "#1c5a4ecc", stroke: "#a8ffe0", width: 1.4 });
          S.oval(0, u, 4 * u, 6 * u, "#a8ffe0", 2);
          S.dot(-1.6 * u, -1.6 * u, 1.3 * u, "#fff"); S.dot(1.6 * u, -1.6 * u, 1.3 * u, "#fff");
        });
      }
    };
  }],

  /* зариватися в землю, виринути під ворогом і тримати в захваті */
  "Mo & Krill": ["Burrow + Combo", S => {
    const { u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0", opacity: 1 }, { translate: "0 110%", opacity: 1, offset: .16 }, { translate: "0 110%", opacity: 0, offset: .2 }, { translate: "0 110%", opacity: 0, offset: .8 }, { translate: "0 0", opacity: 1 }], .05, 3.35);
    [.3, 1.5, 1.85, 2.1, 2.35, 2.6].forEach((at, i) => S.shake(at, i < 2 ? 14 : 7, .2));
    return t => {
      const dig = P(t, .15, .6), travel = io(P(t, .6, 1.5)), k = t - 1.5;
      S.line(0, G, w, G, "#8a6a48", 1.5, .7 * show(t, 0, 3.4));
      S.boom(t - .3, hx, G, ["#b08a5a", "#6a4a30"], { n: 30, reach: 28, up: 30, fall: 55, size: 2.4 });
      const mx = lerp(hx, ex, travel);
      if (dig > 0 && k < 0) {
        for (let i = 0; i < 26; i++) S.dot(mx + (hash(i) - .5) * 22 * u, G - Math.abs(Math.sin(t * 26 + i)) * 7 * u * hash(i + 2), (1 + hash(i + 3) * 1.8) * u, "#a8845a", .9);
        S.poly([[mx - 14 * u, G], [mx - 6 * u, G - 7 * u], [mx + u, G - 5 * u], [mx + 7 * u, G - 8 * u], [mx + 15 * u, G]], { fill: "#5a4028", stroke: "#c09a68" });
        for (let i = 1; i < 12; i++) S.line(mx + i * 4 * u, G, mx + (i * 4 + 2) * u, G - 2 * u, "#c09a68", 1.4, Math.max(0, 1 - i / 12) * travel);
      }
      const up = back(P(k, 0, .3)), held = k > 0 && t < 2.9;
      const shakeX = held ? Math.sin(t * 46) * 1.4 * u : 0;
      S.dummy(ex + shakeX, G - up * 22 * u * (1 - inn(P(t, 2.9, 3.15))), { rot: held ? Math.sin(t * 23) * .12 : 0, line: held ? "#e0b0ff" : "#e07a68" });
      if (k > 0) {
        const out2 = 1 - P(t, 3, 3.4);
        for (const s of [-1, 1]) {
          const grip = 1 - Math.abs(Math.sin(t * 11)) * .3;
          S.poly([[ex + s * 22 * u, G], [ex + s * 20 * u, G - 26 * u * up], [ex + s * 12 * u * grip, G - 40 * u * up], [ex + s * 4 * u * grip, G - 37 * u * up], [ex + s * 12 * u, G - 31 * u * up], [ex + s * 12 * u, G - 6 * u]], { fill: "#3a2a52", stroke: "#c8a0ff", width: 2, a: out2 });
        }
        S.boom(k, ex, G, ["#c09a68", "#7a5838", "#d8b888"], { n: 36, reach: 36, up: 35, fall: 60, size: 2.6, life: 1 });
        S.wave(k, ex, "#c09a68", { size: 50 });
        for (let i = 0; i < 4; i++) { const q = t - 1.85 - i * .25; if (q > 0 && q < .2) { S.star(ex + (hash(i) - .5) * 14 * u, S.chest(G - 22 * u) + (hash(i + 1) - .5) * 14 * u, 11 * u * (1 - q * 3), "#fff0c0", 1 - q / .2, 7, .4); S.text(String(i + 1), ex + 24 * u, 26 * u, 10 * u, "#ffe0a0"); } }
      }
    };
  }],

  /* добивання: поріг здоров'я, ривок крізь ворога, розтин навпіл */
  "Shiv": ["Killing Blow", S => {
    const { c, u, G, w, hx, ex, P, out, inn, lerp, show, hash } = S, far = ex - 34 * u;
    S.art([{ translate: "0 0", opacity: 1 }, { translate: "20px 0", opacity: 1, offset: .3 }, { translate: `-${w * .2}px 0`, opacity: 0, offset: .42 }, { translate: "30px 0", opacity: 0, offset: .7 }, { translate: "0 0", opacity: 1 }], .6, 2.4, "linear");
    S.shake(1.45, 14, .3);
    return t => {
      const k = t - 1.45, split = out(P(k, .35, .9)), y = S.chest();
      S.tint("#180006", .5 * show(t, 0, 2.9, .25));
      if (split <= 0) S.dummy(ex, G, { line: k > 0 ? "#fff" : "#e07a68" });
      else {
        const fade = 1 - P(k, 1.1, 1.7);
        for (const s of [-1, 1]) {
          c.save(); c.beginPath();
          if (s < 0) { c.moveTo(0, 0); c.lineTo(w, 0); c.lineTo(w, y - 9 * u); c.lineTo(ex + 14 * u, y - 9 * u); c.lineTo(ex - 14 * u, y + 7 * u); c.lineTo(0, y + 7 * u); }
          else { c.moveTo(0, S.h); c.lineTo(w, S.h); c.lineTo(w, y - 9 * u); c.lineTo(ex + 14 * u, y - 9 * u); c.lineTo(ex - 14 * u, y + 7 * u); c.lineTo(0, y + 7 * u); }
          c.closePath(); c.translate(s * split * 7 * u, s < 0 ? -split * 6 * u : split * u); c.clip();
          S.dummy(ex, G, { line: "#ff3048", a: fade });
          c.restore();
        }
      }
      const hp = lerp(.55, .16, P(t, .15, .6)) * (1 - P(k, .1, .25));
      const bx = ex, by = S.head() - 15 * u;
      S.bar(bx, by, hp, hp <= .2 ? "#ff3048" : "#e8e0d0", show(t, .1, 2.2));
      S.line(bx - 12 * u + 24 * u * .2, by - 2 * u, bx - 12 * u + 24 * u * .2, by + 5.6 * u, "#ffd870", 2, show(t, .1, 2));
      for (let i = 0; i < 3; i++) {
        const p = inn(P(t, .15 + i * .14, .42 + i * .14));
        if (p > 0 && p < 1) S.at(lerp(hx - 10 * u, ex, p), lerp(S.hy - 10 * u + i * 8 * u, y, p), Math.PI + (i - 1) * -.12, () => S.poly([[9 * u, 0], [-u, -1.8 * u], [-7 * u, 0], [-u, 1.2 * u]], { fill: "#f0e8f0", stroke: "#a0304a", width: 1 }));
        S.boom(t - .42 - i * .14, ex, y, ["#ff3048"], { n: 8, reach: 11, life: .3, seed: i });
      }
      const dash = P(t, 1.3, 1.5);
      if (dash > 0 && t < 2.3) {
        const tip = lerp(hx - 10 * u, far, out(dash)), fade = 1 - P(t, 1.5, 2.2);
        S.poly([[hx - 10 * u, y + 2 * u], [tip, y - 3 * u], [tip - 12 * u, y], [tip, y + 2 * u]], { fill: "#ff3048", a: fade });
        S.line(ex + 22 * u, y - 15 * u, ex - 22 * u, y + 13 * u, "#fff", 2.6 * u * (1 - P(t, 1.5, 2)) + .5, 1 - P(t, 1.7, 2.3));
      }
      if (k > 0) {
        S.tint("#ff1030", .4 * (1 - P(k, 0, .2)));
        for (let i = 0; i < 40; i++) { const p = P(k, .3 + hash(i) * .1, 1.3); if (p > 0 && p < 1) S.dot(ex + (hash(i + 2) - .5) * 70 * u * out(p), y + (hash(i + 3) - .7) * 34 * u * out(p) + p * p * 40 * u, (1.8 - p) * u, i % 3 ? "#c01028" : "#ff4058", 1 - p * p); }
      }
    };
  }],

  /* терни обплутують ворога, герой каменіє й гримить об землю */
  "Ivy": ["Entangling Thorns + Stone Form", S => {
    const { u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0", filter: "grayscale(0)" }, { translate: "0 0", filter: "grayscale(1) brightness(.8)", offset: .12 }, { translate: "0 -24%", filter: "grayscale(1) brightness(.8)", offset: .36 }, { translate: "0 4%", filter: "grayscale(1) brightness(.8)", offset: .46 }, { translate: "0 0", filter: "grayscale(1) brightness(.8)", offset: .75 }, { translate: "0 0", filter: "grayscale(0)" }], 1.2, 2.2);
    S.shake(2.2, 18, .5);
    return t => {
      const grow = out(P(t, .15, 1.1)), wither = 1 - P(t, 2.9, 3.4);
      S.dummy(ex, G, { rot: Math.sin(t * 9) * .05 * show(t, .8, 2.2), sy: t > 2.2 && t < 2.35 ? .8 : 1, line: grow > .8 ? "#a0e870" : "#e07a68" });
      for (let v = 0; v < 6; v++) {
        const s = v % 2 ? 1 : -1, base = ex + s * (6 + v * 4.5) * u, pts = [];
        for (let q = 0; q <= grow + .001; q += .05) {
          const coil = Math.sin(q * 8 + v) * 11 * u * q;
          pts.push([lerp(base, ex, q * q) + coil, G - q * (20 + v * 4) * u]);
        }
        S.poly(pts, { stroke: "#2e6a2c", width: 2.6 * u, a: wither, open: true });
        S.poly(pts, { stroke: "#7ad860", width: 1.2, a: wither, open: true });
        pts.forEach(([x, y], i) => { if (i % 3 === 2) S.poly([[x, y - u], [x + s * 4.6 * u, y - 2.4 * u], [x, y + u]], { fill: "#c8f090", a: wither }); });
      }
      for (let i = 0; i < 20; i++) { const p = (t * .5 + hash(i)) % 1; S.at(ex + (hash(i + 2) - .5) * 60 * u + Math.sin(p * 7 + i) * 5 * u, G - p * 70 * u, p * 6 + i, () => S.oval(0, 0, 2.6 * u, 1.1 * u, "#8ae06a", 1.6, grow * (1 - p) * wither)); }
      const k = t - 2.2;
      if (k > 0) {
        const cx = hx - 4 * u;
        S.wave(k, cx, "#c8c0b0", { size: 85 }); S.wave(k - .12, cx, "#8ae06a", { size: 65 });
        S.boom(k, cx, G, ["#b8b0a0", "#787068", "#d8d0c0"], { n: 34, reach: 36, up: 24, fall: 55, size: 2.8 });
        for (let i = -5; i <= 5; i++) if (i) { const x = cx + i * 8 * u * out(P(k, 0, .35)); S.poly([[x - 3 * u, G], [x, G - (13 - Math.abs(i) * 1.6) * u * show(k, 0, 1, .15)], [x + 3 * u, G]], { fill: "#6a625a", stroke: "#c8c0b0", width: 1 }); }
        S.dizzy(t, ex, S.head() - 4 * u, show(k, .15, 1.1));
      }
    };
  }],

  /* закляття прив'язує: коло з відліком, спроба втекти, кайдани */
  "Warden": ["Binding Word", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "-14px 0", rotate: "-3deg", offset: .5 }, { translate: "0 0", rotate: "0deg" }], 0, 1);
    S.glowArt("#7fc8ff", 1.9, 1); S.shake(2, 14, .4);
    return t => {
      const flask = inn(P(t, .05, .45)), cast = out(P(t, .45, .8)), flee = io(P(t, .9, 1.95)), k = t - 2;
      if (flask > 0 && flask < 1) S.at(lerp(hx - 10 * u, ex, flask), lerp(hy, G - 6 * u, flask) - Math.sin(flask * Math.PI) * 30 * u, flask * 8, () => { S.dot(0, 2 * u, 3.6 * u, "#9a70ff"); S.line(0, -u, 0, -6 * u, "#d8c8ff", 2.4); });
      S.boom(t - .45, ex, G, ["#b890ff", "#6a50c0"], { n: 22, reach: 24, up: 16 });
      const x = ex - flee * 17 * u + (k > 0 ? out(P(k, 0, .25)) * 17 * u : 0);
      const a = cast * (1 - P(t, 3, 3.5));
      for (let i = 0; i < 2; i++) S.oval(ex, G, (22 - i * 5) * u * cast, (5.6 - i * 1.3) * u * cast, "#8fd0ff", 2 - i * .6, a);
      for (let i = 0; i < 9; i++) { const q = t * 1.4 + i * S.TAU / 9; S.text("ᚠᚱᚦᚨᛟᛉᛏᛒᛗ"[i], ex + Math.cos(q) * 26 * u, G + Math.sin(q) * 6.6 * u, 4.6 * u, "#c8e8ff", a); }
      S.oval(ex, S.head() - 13 * u, 7 * u, 7 * u, "#fff", 2.6, a * (1 - P(k, 0, .1)), -Math.PI / 2, -Math.PI / 2 + S.TAU * (1 - P(t, .8, 2)));
      S.dummy(x, G, { rot: flee > 0 && k < 0 ? -.22 + Math.sin(t * 16) * .05 : 0, line: k > 0 ? "#8fd0ff" : "#e07a68" });
      if (flee > .05 && k < 0) S.line(x, S.chest(), ex, G, "#8fd0ff", 1.2, .6);
      if (k > 0) {
        const snap = out(P(k, 0, .2)), fade = 1 - P(k, 1.1, 1.5);
        for (const [sx, sy] of [[-34, 0], [34, 0], [-24, -58], [24, -58]]) {
          const fromX = ex + sx * u, fromY = G + sy * u, tx = lerp(fromX, ex, snap), ty = lerp(fromY, S.chest(), snap);
          for (let i = 0; i <= 9; i++) S.oval(lerp(fromX, tx, i / 9), lerp(fromY, ty, i / 9), (i % 2 ? 2.4 : 1.4) * u, (i % 2 ? 1.4 : 2.4) * u, "#d0ecff", 1.6, fade);
        }
        S.light(ex, S.chest(), 30 * u, "#6ab8ffcc", 1 - P(k, 0, .6));
        S.tint("#cfe8ff", .4 * (1 - P(k, 0, .18)));
        S.boom(k, ex, S.chest(), ["#fff", "#8fd0ff"], { n: 24, reach: 26 });
      }
    };
  }],

  /* накопичення сили й один удар катаною: розтин з'являється із затримкою */
  "Yamato": ["Power Slash", S => {
    const { u, G, w, h, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ translate: "0 0" }, { translate: "20px 4px", offset: .5 }, { translate: "20px 4px", offset: .58 }, { translate: `-${w * .1}px 0`, offset: .64 }, { translate: `-${w * .1}px 0`, offset: .8 }, { translate: "0 0" }], .1, 2.9);
    S.glowArt("#ff5a7a", .4, 1.2); S.shake(2.15, 16, .4);
    return t => {
      const charge = P(t, .2, 1.6), swing = t - 1.7, cut = t - 2.15, gx = hx - 4 * u, gy = hy + 6 * u;
      S.tint("#000", .65 * show(t, .3, 2.5, .35));
      S.dummy(ex, G, { line: cut > 0 && cut < .25 ? "#fff" : "#e07a68", a: 1 - P(cut, .7, 1.2), rot: -out(P(cut, .1, .8)) * .9 });
      if (swing < 0) {
        const lift = io(P(t, .1, .9)), ang = lerp(2.6, -1.1, lift), tipX = gx + Math.cos(ang) * 42 * u, tipY = gy + Math.sin(ang) * 42 * u;
        S.line(gx, gy, tipX, tipY, "#f8f8ff", 1.5 * u);
        S.line(gx, gy, gx - Math.cos(ang) * 9 * u, gy - Math.sin(ang) * 9 * u, "#c02848", 2.6 * u);
        S.line(gx, gy, tipX, tipY, "#ff4a6a", 6 * u * charge, .45 * charge);
        for (let i = 0; i < 26; i++) { const p = (charge * 2.4 + hash(i)) % 1, a = hash(i + 3) * S.TAU, d = (1 - p) * 46 * u; S.line(gx + Math.cos(a) * d, gy + Math.sin(a) * d, gx + Math.cos(a) * d * .82, gy + Math.sin(a) * d * .82, "#ffb0c0", 1.5, charge * p); }
        S.oval(gx, gy, 16 * u, 16 * u, "#fff", 2, charge, -Math.PI / 2, -Math.PI / 2 + S.TAU * charge);
      } else {
        const sweep = out(P(swing, 0, .16)), fade = 1 - P(swing, .2, .7), r = (gx - ex) + 14 * u;
        const arc = (rr, from, to) => Array.from({ length: 24 }, (_, i) => { const a = lerp(from, to, i / 23); return [gx + Math.cos(a) * rr, gy + Math.sin(a) * rr * .75]; });
        S.poly([...arc(r * 1.12, 4.45, 4.45 - 2.4 * sweep), ...arc(r * .78, 4.45 - 2.4 * sweep, 4.45)], { fill: "#fff", a: fade });
        S.poly(arc(r * 1.2, 4.45, 4.45 - 2.4 * sweep), { stroke: "#ff4a6a", width: 3, a: fade, open: true });
      }
      if (cut > 0) {
        const open = 1 - P(cut, .35, .9);
        S.line(ex - 70 * u, S.chest() + 24 * u, ex + 70 * u, S.chest() - 22 * u, "#ff3a5a", 4 * u * open + .5, open);
        S.line(ex - 70 * u, S.chest() + 24 * u, ex + 70 * u, S.chest() - 22 * u, "#fff", 1.4 * u * open + .5, open);
        S.tint("#fff", .7 * (1 - P(cut, 0, .2)));
        S.boom(cut, ex, S.chest(), ["#ff6a84", "#fff"], { n: 24, reach: 34 });
      }
      for (let i = 0; i < 34; i++) {
        const p = P(t, 1.7 + hash(i) * .5, 3.6);
        if (p > 0 && p < 1) S.at(ex + (hash(i + 2) - .35) * 90 * u - p * 30 * u, S.chest() - (hash(i + 3) - .3) * 40 * u + p * p * 46 * u + Math.sin(p * 9 + i) * 4 * u, p * 7 + i, () => S.poly([[-2.6 * u, 0], [0, -1.5 * u], [2.6 * u, -.4 * u], [u, u], [-u, 1.2 * u]], { fill: i % 2 ? "#ffa0bc" : "#ffd8e4", a: 1 - p * p }));
      }
    };
  }],

  /* батоги чіпляються до трьох, піднімають і разом гримлять об землю */
  "Lash": ["Death Slam", S => {
    const { u, G, w, hx, hy, P, out, inn, io, back, lerp, show, hash } = S, foes = [w * .43, w * .54, w * .65];
    S.art([{ translate: "0 0" }, { translate: "0 -13%", offset: .55 }, { translate: "0 -13%", offset: .66 }, { translate: "0 5%", offset: .74 }, { translate: "0 0" }], .2, 2.8);
    S.shake(2.15, 22, .55);
    return t => {
      const link = out(P(t, .2, .7)), lift = io(P(t, .9, 1.65)), slam = inn(P(t, 1.95, 2.15)), k = t - 2.15;
      const hand = [hx - 6 * u, hy - 10 * u - lift * 12 * u + slam * 26 * u];
      foes.forEach((x, i) => {
        const y = G - lift * (30 + i * 4) * u * (1 - slam), wob = Math.sin(t * 8 + i * 2) * lift * (1 - slam);
        S.dummy(x + wob * 2 * u, y, { s: .92, rot: wob * .3, sy: k > 0 && k < .16 ? .65 : 1, line: link >= 1 && k < .4 ? "#d8b0ff" : "#e07a68" });
        if (link > 0 && k < .4) {
          const tx = x + wob * 2 * u, ty = S.chest(y, .92), pts = [];
          for (let q = 0; q <= link + .001; q += .05) pts.push([lerp(hand[0], tx, q), lerp(hand[1], ty, q) + Math.sin(q * 9 - t * 14 + i) * 6 * u * Math.sin(q * Math.PI) * (1 - lift * .75)]);
          const fade = 1 - P(k, .1, .4);
          S.poly(pts, { stroke: "#7a50b0", width: 3.4, a: fade, open: true });
          S.poly(pts, { stroke: "#f0e0ff", width: 1.1, a: fade, open: true });
          if (link >= 1) S.oval(tx, ty, 7 * u, 3 * u, "#d8b0ff", 2.2, fade);
        }
        if (k > 0) { S.boom(k, x, G, ["#d8b0ff", "#8a7a9a", "#fff"], { n: 18, reach: 22, up: 20, seed: i * 7 }); S.wave(k, x, "#c8a0ff", { size: 26 }); S.dizzy(t + i, x, S.head() - 4 * u, show(k, .1, 1.1)); }
      });
      if (k > 0) {
        S.tint("#e8d8ff", .5 * (1 - P(k, 0, .18)));
        S.wave(k, w * .54, "#fff", { size: 95, width: 2.4 });
        for (let i = -6; i <= 6; i++) S.poly([[w * .54 + i * 9 * u, G], [w * .54 + i * 10.5 * u, G + (i % 2 ? 4 : 7) * u], [w * .54 + i * 12 * u, G + 2 * u]], { stroke: "#c8a8e8", width: 1.6, a: 1 - P(k, .5, 1.3), open: true });
      }
    };
  }],

  /* калюжа слизу під ворогом і велетенський кулак із неї */
  "Viscous": ["Splatter + Puddle Punch", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    const goo = (x, y, r, a = 1) => { S.dot(x, y, r, "#3ac878", a); S.dot(x, y, r * .7, "#74f0a8", a); S.dot(x - r * .3, y - r * .3, r * .2, "#e8fff0", a); };
    S.art([{ scale: "1 1" }, { scale: "1.08 .9", offset: .2 }, { scale: ".94 1.07", offset: .4 }, { scale: "1.04 .97", offset: .6 }, { scale: "1 1" }], 0, 1.4);
    S.shake(1.55, 17, .45);
    return t => {
      const ball = P(t, .1, .65), spread = out(P(t, .65, 1.1)) * (1 - P(t, 2.7, 3.3)), k = t - 1.55;
      if (ball > 0 && ball < 1) {
        const x = lerp(hx - 8 * u, ex, ball), y = lerp(hy, G, ball * ball) - Math.sin(ball * Math.PI) * 26 * u;
        goo(x, y, 7 * u);
        for (let i = 1; i < 6; i++) goo(x + i * 5 * u, y + Math.sin(i + t * 20) * 2 * u, (4 - i * .6) * u, .8);
      }
      S.boom(t - .65, ex, G, ["#74f0a8", "#3ac878"], { n: 24, reach: 24, up: 22, size: 3 });
      for (let i = 0; i < 11; i++) S.light(ex + (i - 5) * 5.6 * u * spread, G, (6 + hash(i) * 4) * u * spread, "#3ad880ee", spread);
      S.oval(ex, G, 34 * u * spread, 6 * u * spread, "#a8ffc8", 2, spread);
      for (let i = 0; i < 8 && t < 1.55; i++) { const p = (t * 2 + hash(i)) % 1; S.oval(ex + (hash(i + 4) - .5) * 40 * u * spread, G - p * 9 * u, (1 + p * 2.4) * u, (1 + p * 2.4) * u, "#c8ffd8", 1.3, spread * (1 - p)); }
      const punch = back(P(k, 0, .28)) * (1 - inn(P(k, .8, 1.25)));
      const fly = P(k, .08, 1.2);
      S.dummy(ex - fly * 8 * u, G - Math.sin(fly * Math.PI) * 52 * u, { rot: fly > 0 && fly < 1 ? fly * S.TAU : 0, line: k > 0 && k < 1 ? "#a8ffc8" : "#e07a68" });
      if (punch > 0) {
        const top = G - punch * 40 * u;
        S.poly([[ex - 12 * u, G], [ex - 9 * u, top + 10 * u], [ex + 9 * u, top + 10 * u], [ex + 13 * u, G]], { fill: "#3ac878", stroke: "#a8ffc8", width: 2 });
        S.poly([[ex - 15 * u, top + 12 * u], [ex - 17 * u, top - 2 * u], [ex - 10 * u, top - 8 * u], [ex + 12 * u, top - 8 * u], [ex + 17 * u, top], [ex + 14 * u, top + 12 * u]], { fill: "#54de90", stroke: "#d8ffe4", width: 2.2 });
        for (let i = -1; i <= 1; i++) S.line(ex + i * 7 * u, top - 8 * u, ex + i * 7 * u + u, top + u, "#1a8a50", 2);
        S.oval(ex + 14 * u, top + 8 * u, 5 * u, 8 * u, "#d8ffe4", 2);
      }
      if (k > 0) { S.boom(k, ex, G - 30 * u, ["#d8ffe4", "#74f0a8"], { n: 28, reach: 34, size: 3 }); S.wave(k, ex, "#74f0a8", { size: 55 }); }
    };
  }],

  /* герой ховається у валізу, вона тремтить і вибухає */
  "Pocket": ["Enchanter's Satchel", S => {
    const { u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S, sx = w * .66, foes = [w * .52, w * .79];
    const dx = sx - hx;
    S.art([{ translate: "0 0", scale: "1", rotate: "0deg", opacity: 1 }, { translate: `${dx}px 30%`, scale: ".05", rotate: "-540deg", opacity: 1, offset: .2 }, { translate: `${dx}px 30%`, scale: ".05", rotate: "-540deg", opacity: 0, offset: .21 }, { translate: `${dx}px 30%`, scale: ".05", opacity: 0, offset: .66 }, { translate: "0 0", scale: "1.12", opacity: 1, offset: .8 }, { translate: "0 0", scale: "1", opacity: 1 }], .25, 3, "ease-in-out");
    S.shake(2.25, 18, .5);
    return t => {
      const drop = inn(P(t, 0, .3)), k = t - 2.25;
      const open = P(t, .1, .35) * (1 - P(t, .8, .95)) + out(P(k, 0, .15));
      const tremble = t > 1.1 && k < 0 ? Math.sin(t * 70) * P(t, 1.1, 2.25) * 2.4 * u : 0;
      const by = lerp(-20 * u, G, drop), gone = 1 - P(t, 3, 3.5);
      if (open > 0) S.light(sx, by - 14 * u, 30 * u * open, "#8ae8d8dd", gone);
      S.at(sx + tremble, by - (k > 0 ? Math.sin(P(k, 0, .4) * Math.PI) * 8 * u : 0), tremble * .02, () => {
        S.poly([[-13 * u, -13 * u], [13 * u, -13 * u], [13 * u, 0], [-13 * u, 0]], { fill: "#2a3a58", stroke: "#c8a860", width: 2, a: gone });
        for (const x of [-7, 7]) S.line(x * u, -13 * u, x * u, 0, "#c8a860", 2.4, gone);
        S.at(-13 * u, -13 * u, -open * 2, () => {
          S.poly([[0, 0], [26 * u, 0], [26 * u, -5 * u], [0, -5 * u]], { fill: "#364a70", stroke: "#c8a860", width: 2, a: gone });
          S.oval(13 * u, -5 * u, 5 * u, 3.4 * u, "#c8a860", 2, gone, Math.PI, S.TAU);
        });
      });
      foes.forEach((x, i) => { const q = out(P(k, 0, .6)), dir = x < sx ? -1 : 1; S.dummy(x + dir * q * 9 * u, G - Math.sin(P(k, 0, .6) * Math.PI) * 14 * u, { rot: dir * q * .7 * (1 - P(k, .9, 1.3)), a: show(t, .2, 3.5, .3) }); });
      if (k < 0 && t > 1.1) for (let i = 0; i < 14; i++) { const p = (t * 2.5 + hash(i)) % 1; S.line(sx + (hash(i + 2) - .5) * 26 * u, by - 12 * u, sx + (hash(i + 2) - .5) * (26 + p * 40) * u, by - (12 + p * 30) * u, "#a8f8e8", 1.5, (1 - p) * P(t, 1.1, 2)); }
      if (k > 0) {
        S.tint("#d8fff4", .55 * (1 - P(k, 0, .2)));
        for (let i = 0; i < 3; i++) S.oval(sx, by - 10 * u, out(P(k, i * .1, .7)) * 60 * u, out(P(k, i * .1, .7)) * 42 * u, i % 2 ? "#70e070" : "#a8f8e8", 3, 1 - P(k, .1, .8));
        S.boom(k, sx, by - 12 * u, ["#a8f8e8", "#70e070", "#fff"], { n: 34, reach: 50, up: 10 });
        for (let i = 0; i < 12; i++) { const p = P(k, 0, 1.2); S.at(sx + (hash(i) - .5) * 90 * u * out(p), by - 16 * u - (20 + hash(i + 1) * 30) * u * out(p) + p * p * 50 * u, p * 9 + i, () => S.poly([[-2.4 * u, -3 * u], [2.4 * u, -3 * u], [2.4 * u, 3 * u], [-2.4 * u, 3 * u]], { fill: "#f0f8f0", a: 1 - p })); }
      }
    };
  }],

  /* піщаний смерч іде вперед, підхоплює ворога; скарабеї */
  "Mirage": ["Dust Devil + Fire Scarabs", S => {
    const { u, G, w, hx, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ opacity: 1, scale: "1" }, { opacity: 0, scale: ".7", offset: .14 }, { opacity: 0, scale: ".7", offset: .62 }, { opacity: 1, scale: "1" }], .1, 2.9);
    S.shake(2.5, 10, .35);
    return t => {
      const form = out(P(t, 0, .5)), move = io(P(t, .5, 2)), a = form * (1 - P(t, 2.1, 2.6)), x = lerp(hx - 4 * u, ex - 8 * u, move);
      const caught = P(t, 1.4, 1.75), k = t - 2.5;
      for (let i = 0; i < 130; i++) {
        const lift = (hash(i) + t * .7) % 1, q = hash(i + 7) * S.TAU + t * 11, r = (3 + lift * 25) * u * form;
        const px = x + Math.cos(q) * r + Math.sin(t * 5 + lift * 4) * 4 * u, py = G - lift * 66 * u + Math.sin(q) * r * .2;
        S.line(px, py, px - Math.sin(q) * 4 * u, py, i % 3 ? "#d8b070" : "#fff0c8", 1.6 * u * .7, a * (Math.sin(q) > 0 ? .95 : .4));
      }
      for (let i = 0; i < 6; i++) S.oval(x + Math.sin(t * 5 + i) * 3 * u, G - i * 12 * u, (4 + i * 4.4) * u * form, (1.4 + i * .8) * u * form, "#c89850", 1.6, a * .7);
      const up = io(caught) * (1 - inn(P(t, 2.25, 2.5)));
      S.dummy(lerp(ex, x + Math.cos(t * 9) * 8 * u, caught * (1 - P(t, 2.1, 2.4))), G - up * 34 * u, { rot: up * t * 7, line: k > 0 ? "#ffa050" : "#e07a68" });
      if (k > -.3) {
        for (let i = 0; i < 9; i++) {
          const p = out(P(t, 2.2 + i * .04, 2.55 + i * .04));
          const q = i / 9 * S.TAU + t * 3, px = lerp(hx - 10 * u, ex + Math.cos(q) * (9 + (i % 3) * 3) * u, p), py = lerp(20 * u, S.chest() + Math.sin(q) * (14 + (i % 2) * 5) * u, p);
          if (p <= 0) continue;
          const fade = 1 - P(t, 3.1, 3.5);
          S.light(px, py, 7 * u, "#ff7020cc", fade);
          S.at(px, py, q + Math.PI, () => { S.oval(0, 0, 1.8 * u, 2.8 * u, "#40e0c0", 2.4, fade); for (const s of [-1, 1]) for (const y of [-1.4, .4, 2]) S.line(s * 1.6 * u, y * u, s * 4 * u, (y - .9) * u, "#40e0c0", 1, fade); });
        }
        S.boom(k, ex, G, ["#e8c880", "#a87838"], { n: 30, reach: 30, up: 18 });
        S.wave(k, ex, "#e8c070", { size: 45 });
      }
    };
  }],

  /* бола крутиться, летить і кам'янить ворога; повзе змія */
  "Vyper": ["Petrifying Bola", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S, hand = [hx - 12 * u, 30 * u];
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "12px 0", rotate: "4deg", offset: .5 }, { translate: "-14px 0", rotate: "-5deg", offset: .65 }, { translate: "0 0", rotate: "0deg" }], 0, 1.5);
    S.shake(1.3, 11, .35);
    return t => {
      const thrown = inn(P(t, .8, 1.25)), k = t - 1.25, stone = out(P(k, 0, .45)) * (1 - P(t, 3, 3.4));
      const snake = [], head = lerp(w + 30, ex - 40 * u, io(P(t, .3, 3)));
      for (let i = 0; i < 34; i++) { const x = head + i * 2.6 * u; snake.push([x, G - 3 * u + Math.sin(x / (7 * u)) * 4 * u]); }
      const sa = show(t, .3, 3.3, .3);
      S.poly(snake, { stroke: "#4a8a20", width: 3.8 * u, a: sa, open: true });
      S.poly(snake, { stroke: "#b8f050", width: 1.4 * u, a: sa, open: true });
      S.at(snake[0][0], snake[0][1], 0, () => { S.poly([[-6 * u, 0], [-u, -3.4 * u], [3 * u, 0], [-u, 3.4 * u]], { fill: "#8ac830", stroke: "#e0ff90", a: sa }); S.dot(-2 * u, -u, .8 * u, "#ff3020", sa); if ((t * 6 % 1) < .5) S.poly([[-10 * u, -1.4 * u], [-6 * u, 0], [-10 * u, 1.4 * u]], { stroke: "#ff5060", width: 1.3, a: sa, open: true }); });
      S.dummy(ex, G, { line: stone > .5 ? "#d8e0d0" : "#e07a68", fill: stone > .5 ? "#6a7268e6" : "#2a100dd9" });
      if (stone > .3) for (let i = 0; i < 6; i++) { const x = ex + (hash(i) - .5) * 14 * u, y = G - (6 + hash(i + 2) * 30) * u; S.poly([[x, y], [x + (hash(i + 3) - .5) * 7 * u, y + 5 * u], [x + (hash(i + 4) - .5) * 8 * u, y + 10 * u]], { stroke: "#1a201a", width: 1.6, a: stone, open: true }); }
      if (k < 0) {
        const cx = lerp(hand[0], ex, thrown), cy = lerp(hand[1], S.chest(), thrown), q = t * 19, r = (8 + 6 * P(t, 0, .8)) * u * P(t, 0, .2);
        S.oval(cx, cy, r, r * .45, "#c8f060", 1, .35 * (1 - thrown));
        for (const s of [1, -1]) { const bx = cx + Math.cos(q) * r * s, by = cy + Math.sin(q) * r * .45 * s; S.line(cx, cy, bx, by, "#d8d0a0", 1.6); S.light(bx, by, 7 * u, "#a8f040cc"); S.dot(bx, by, 2.8 * u, "#587828"); }
      } else {
        S.tint("#c8ff70", .35 * (1 - P(k, 0, .2)));
        S.boom(k, ex, S.chest(), ["#c8f060", "#6a9820", "#fff"], { n: 30, reach: 32 });
        for (let i = 0; i < 10; i++) S.light(ex + (hash(i) - .5) * 44 * u * out(P(k, 0, .8)), G - hash(i + 1) * 30 * u, (6 + k * 8) * u, "#80c030aa", 1 - P(k, .2, 1.2));
      }
    };
  }],

  /* фокус: чарівне коло, пуф - і ворог уже кролик, що тікає */
  "Sinclair": ["Rabbit Hex", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ rotate: "0deg", translate: "0 0" }, { rotate: "-5deg", translate: "-8px -6px", offset: .5 }, { rotate: "0deg", translate: "0 0" }], 0, 1.4);
    S.glowArt("#c890ff", .5, 1.1);
    const rabbit = (x, y, squash, a) => S.at(x, y, 0, () => {
      const f = "#f4ecff";
      S.poly([[7, -2], [9, -8], [5, -12], [-2, -11], [-4, -13], [-6, -22], [-9, -22], [-8, -13], [-10, -21], [-13, -20], [-11, -11], [-15, -8], [-13, -4], [-8, -4], [-7, 0], [-3, 0], [-2, -3], [3, -2], [4, 0], [10, 0]].map(([px, py]) => [px * u, py * u]), { fill: f, stroke: "#a870e0", width: 1.4, a });
      S.dot(10 * u, -7 * u, 2.6 * u, "#fff", a); S.dot(-10.5 * u, -8 * u, u, "#c02060", a);
    }, 1, squash);
    return t => {
      const cast = out(P(t, .2, .9)), k = t - 1.25;
      const hat = [hx - 6 * u, 16 * u];
      S.at(hat[0], hat[1] - Math.sin(P(t, 0, .5) * Math.PI) * 6 * u, -.2, () => {
        const a = show(t, 0, 3.4, .3);
        S.poly([[-7 * u, 0], [-6 * u, -13 * u], [6 * u, -13 * u], [7 * u, 0]], { fill: "#140a20", stroke: "#c890ff", a });
        S.line(-12 * u, 0, 12 * u, 0, "#c890ff", 2.4, a); S.line(-6.6 * u, -3 * u, 6.6 * u, -3 * u, "#ffd060", 2, a);
      });
      for (let i = 0; i < 16; i++) { const p = P(t, .15 + i * .04, .75 + i * .04); if (p > 0 && p < 1) S.star(lerp(hat[0], ex, p), lerp(hat[1], G - 4 * u, p) - Math.sin(p * Math.PI) * (16 + (i % 3) * 6) * u, (1.4 + (i % 3)) * u, i % 2 ? "#ffe070" : "#c890ff", 1 - p * .4); }
      const ring = cast * (1 - P(t, 2.1, 2.6));
      S.oval(ex, G, 24 * u * cast, 5.4 * u * cast, "#c890ff", 2, ring);
      S.poly(Array.from({ length: 5 }, (_, i) => { const q = t * 2 + i * S.TAU * 2 / 5; return [ex + Math.cos(q) * 23 * u * cast, G + Math.sin(q) * 5 * u * cast]; }), { stroke: "#ffe070", width: 1.2, a: ring });
      if (k < 0) S.dummy(ex, G, { rot: Math.sin(t * 30) * .08 * P(t, .9, 1.25), s: 1 - .3 * P(t, 1.05, 1.25) });
      else {
        const hops = k * 2.4, air = Math.abs(Math.sin(hops * Math.PI)), run = Math.max(0, k - .45);
        const back2 = P(t, 3.05, 3.25);
        if (back2 <= 0) rabbit(ex - run * 24 * u, G - air * 13 * u * (k > .45 ? 1 : 0), 1 - (1 - air) * .12, 1);
        else S.dummy(ex, G, { a: back2 });
        for (let i = 0; i < 14; i++) { const q = out(P(k, 0, .5)), a = i / 14 * S.TAU; S.light(ex + Math.cos(a) * 19 * u * q, S.chest() + Math.sin(a) * 15 * u * q, (9 + q * 6) * u, i % 2 ? "#e8d8ffee" : "#b890e8ee", 1 - P(k, .15, .8)); }
        S.boom(k, ex, S.chest(), ["#ffe070", "#fff", "#c890ff"], { n: 26, reach: 34, up: 8 });
        S.text("♥", ex - run * 24 * u + 2 * u, G - 34 * u, 7 * u, "#ff7aa8", show(k, .5, 1.4));
      }
    };
  }],

  /* зграя кажанів вилітає й самонаводиться на кожного: мовчанка */
  "Mina": ["Nox Nostra", S => {
    const { u, G, w, hx, hy, P, out, inn, io, lerp, show, hash } = S, foes = [w * .42, w * .53, w * .64];
    S.art([{ filter: "brightness(1)", opacity: 1 }, { filter: "brightness(.2)", opacity: .25, offset: .2 }, { filter: "brightness(.2)", opacity: .25, offset: .65 }, { filter: "brightness(1)", opacity: 1 }], .15, 2.9);
    S.glowArt("#ff3060", 0, .5); S.shake(1.65, 9, .3);
    const bat = (x, y, s, flap, a) => S.at(x, y, 0, () => S.poly([[0, -1], [1.4, -2.6], [2, -.8], [8, -3 - flap], [6.4, .2], [4.6, -.4], [3.4, 1.4], [1.6, .6], [0, 2.4], [-1.6, .6], [-3.4, 1.4], [-4.6, -.4], [-6.4, .2], [-8, -3 - flap], [-2, -.8], [-1.4, -2.6]].map(([px, py]) => [px * u * s, py * u * s]), { fill: "#150408", stroke: "#e8406a", width: 1.2, a }));
    return t => {
      S.tint("#14000a", .5 * show(t, 0, 3.4, .35));
      S.light(S.w * .5, 14 * u, 24 * u, "#c02040aa", show(t, 0, 3.4, .5));
      S.dot(S.w * .5, 14 * u, 8 * u, "#e8c8c8", .8 * show(t, .1, 3.3, .5));
      foes.forEach((x, i) => {
        const hit = t - 1.55 - i * .14;
        S.dummy(x, G, { rot: hit > 0 && hit < .8 ? Math.sin(t * 34) * .07 : 0, line: hit > 0 ? "#ff5a80" : "#e07a68" });
        if (hit > 0) {
          const a = back01(hit) * (1 - P(hit, 1.2, 1.6)), y = S.head() - 14 * u;
          S.oval(x, y, 9 * u * a, 6.4 * u * a, "#fff", 2, a);
          S.poly([[x - 2 * u, y + 6 * u], [x - 5 * u, y + 10 * u], [x + 2 * u, y + 6 * u]], { stroke: "#fff", width: 2, a, open: true });
          S.line(x - 4 * u, y - 4 * u, x + 4 * u, y + 4 * u, "#ff3060", 2.6, a); S.line(x + 4 * u, y - 4 * u, x - 4 * u, y + 4 * u, "#ff3060", 2.6, a);
          S.boom(hit, x, S.chest(), ["#ff3060", "#8a1030"], { n: 14, reach: 18, life: .5, seed: i });
        }
      });
      function back01(k) { return S.back(P(k, 0, .3)); }
      for (let i = 0; i < 36; i++) {
        const t0 = .25 + hash(i) * .6, p = P(t, t0, t0 + 1.1 + hash(i + 1) * .4);
        if (p <= 0 || p >= 1) continue;
        const target = foes[i % 3], mx = hx - 34 * u - hash(i + 2) * 40 * u, my = -8 * u + hash(i + 3) * 70 * u, q = io(p);
        const x = (1 - q) ** 2 * (hx - 4 * u) + 2 * (1 - q) * q * mx + q * q * target + Math.sin(t * 9 + i) * 3 * u;
        const y = (1 - q) ** 2 * hy + 2 * (1 - q) * q * my + q * q * S.chest() + Math.cos(t * 11 + i) * 3 * u;
        bat(x, y, .7 + hash(i + 5) * .7, Math.sin(t * 24 + i) * 3, 1 - P(p, .92, 1));
      }
    };
  }],

  /* вічна ніч: темрява, червоні очі, пазурі з темряви */
  "Drifter": ["Eternal Night", S => {
    const { u, G, w, h, hx, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ filter: "brightness(1)" }, { filter: "brightness(0)", offset: .18 }, { filter: "brightness(0)", offset: .72 }, { filter: "brightness(1.2) drop-shadow(0 0 18px #c83020)", offset: .84 }, { filter: "brightness(1)" }], .1, 3.2);
    [1.2, 1.65, 2.2].forEach((at, i) => S.shake(at, i === 2 ? 18 : 9, .3));
    const eyes = (x, y, s, a) => { for (const d of [-1, 1]) { S.light(x + d * 3.2 * u * s, y, 4 * u * s, "#ff2010dd", a); S.at(x + d * 3.2 * u * s, y, d * -.3, () => S.poly([[-2 * u * s, 0], [0, -u * s], [2 * u * s, 0], [0, .7 * u * s]], { fill: "#ffd0b0", a })); } };
    return t => {
      const dark = show(t, .05, 3.2, .45), r = lerp(w, 34 * u, out(P(t, .2, 1)));
      S.tint("#000", .72 * dark);
      S.light(ex, S.chest(), r, "#6a1010aa", dark * .8);
      const claws = [[1.2, -.5, -8], [1.65, Math.PI + .6, 8], [2.2, -1.2, 0]];
      let flinch = 0;
      claws.forEach(([at], i) => { const q = t - at; if (q > 0 && q < .25) flinch = (i % 2 ? 1 : -1) * (1 - q / .25); });
      S.dummy(ex + flinch * 5 * u, G, { rot: flinch * .3 - out(P(t, 2.25, 2.8)) * 1.1 * (1 - P(t, 3.1, 3.4)), line: flinch ? "#ffb0a0" : "#e07a68" });
      const glide = [[hx - 4 * u, 30 * u, .2], [ex + 44 * u, 38 * u, 1], [ex - 42 * u, 44 * u, 1.45], [ex + 4 * u, 18 * u, 1.95]];
      for (let i = glide.length - 1; i >= 0; i--) { const [x, y, at] = glide[i], next = glide[i + 1]?.[2] ?? 3.1; if (t >= at && t < next) eyes(x, y, i === 3 ? 1.5 : 1, show(t, at, next, .08)); }
      claws.forEach(([at, ang, dx], i) => {
        const q = t - at;
        if (q <= 0 || q > .8) return;
        const sweep = out(P(q, 0, .14)), fade = 1 - P(q, .25, .8), size = i === 2 ? 1.6 : 1;
        S.at(ex + dx * u, S.chest(), ang, () => {
          for (let j = -1.5; j <= 1.5; j++) S.poly([[-24 * u * size, j * 6 * u - 4 * u], [lerp(-24, 26, sweep) * u * size, j * 6 * u + j * u], [-22 * u * size, j * 6 * u - u]], { fill: "#ff3020", stroke: "#ffb090", width: 1, a: fade });
        });
        S.boom(q, ex, S.chest(), ["#ff4020", "#801008"], { n: 18, reach: 26, fall: 45, seed: i * 11 });
      });
      if (t > 2.2) S.tint("#c01008", .3 * (1 - P(t, 2.2, 2.6)));
    };
  }],

  /* три кілки в арбалет по черзі, третій - благословенний */
  "Venator": ["Ira Domini", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S, bow = [hx - 14 * u, hy];
    S.art([{ translate: "0 0" }, { translate: "8px 0", offset: .42 }, { translate: "-4px 0", offset: .46 }, { translate: "8px 0", offset: .56 }, { translate: "-4px 0", offset: .6 }, { translate: "22px 0", offset: .8 }, { translate: "-10px 0", offset: .85 }, { translate: "0 0" }], 0, 2.6, "linear");
    S.glowArt("#ffd870", 1.6, 1); S.shake(2.2, 20, .55);
    const stake = (x, y, gold, len = 1) => {
      if (gold) S.light(x - 8 * u, y, 14 * u, "#ffd870ee");
      S.line(x, y, x + 15 * u * len, y, gold ? "#fff0b0" : "#c89858", (gold ? 2.4 : 1.6) * u);
      S.poly([[x - 6 * u * len, y], [x, y - 2.4 * u], [x, y + 2.4 * u]], { fill: gold ? "#fff" : "#d8d0c0" });
    };
    return t => {
      const shots = [1, 1.4, 2.05], k = t - 2.2, a = show(t, 0, 2.6, .2);
      S.line(bow[0] - 2 * u, bow[1], bow[0] + 18 * u, bow[1], "#8a6438", 3 * u, a);
      S.oval(bow[0] + 4 * u, bow[1], 7 * u, 18 * u, "#e0c070", 3, a, Math.PI * .55, Math.PI * 1.45);
      S.line(bow[0] + 3 * u, bow[1] - 17 * u, bow[0] + 9 * u, bow[1], "#f0e8d0", 1.1, a); S.line(bow[0] + 3 * u, bow[1] + 17 * u, bow[0] + 9 * u, bow[1], "#f0e8d0", 1.1, a);
      for (let i = 0; i < 3; i++) {
        const loaded = out(P(t, .1 + i * .22, .35 + i * .22)), x = hx - 20 * u + i * 9 * u, y = 14 * u;
        const used = t > shots[i];
        S.oval(x, y, 3.6 * u, 3.6 * u, i === 2 ? "#ffd870" : "#c8b890", 1.6, a);
        if (!used) S.dot(x, y, 2.4 * u * back01(loaded), i === 2 ? "#ffe890" : "#e8dcc0", a);
        const p = P(t, shots[i], shots[i] + .15);
        if (p > 0 && p < 1) stake(lerp(bow[0], ex, p), lerp(bow[1], S.chest(), p), i === 2, i === 2 ? 1.8 : 1);
      }
      function back01(v) { return Math.max(0, S.back(v)); }
      const push = (t > 1.15 ? 3 : 0) + (t > 1.55 ? 3 : 0);
      S.dummy(ex - push * u - out(P(k, 0, .4)) * 9 * u, G, { rot: k > 0 ? -out(P(k, 0, .4)) * 1.3 * (1 - P(t, 3.2, 3.5)) : (t > 1.15 && t < 1.3) || (t > 1.55 && t < 1.7) ? -.2 : 0, line: k > 0 ? "#ffd870" : "#e07a68" });
      S.boom(t - 1.15, ex, S.chest(), ["#e8d0a0"], { n: 14, reach: 16, life: .45 });
      S.boom(t - 1.55, ex, S.chest(), ["#e8d0a0"], { n: 14, reach: 16, life: .45, seed: 5 });
      if (k > 0) {
        const pillar = show(k, 0, 1.2, .1), wide = (6 + 10 * out(P(k, 0, .2))) * u;
        S.poly([[ex - wide, 0], [ex + wide, 0], [ex + wide, G], [ex - wide, G]], { fill: "#ffe090", a: pillar * .35 });
        S.poly([[ex - wide * .35, 0], [ex + wide * .35, 0], [ex + wide * .35, G], [ex - wide * .35, G]], { fill: "#fff8e0", a: pillar * .8 });
        S.line(ex - 20 * u, 22 * u, ex + 20 * u, 22 * u, "#fff8d8", 2.6 * u, pillar); S.line(ex, 4 * u, ex, 52 * u, "#fff8d8", 2.6 * u, pillar);
        for (let i = 0; i < 16; i++) { const p = (k * 1.2 + hash(i)) % 1; S.star(ex + (hash(i + 2) - .5) * 54 * u, G - p * 80 * u, 1.8 * u, "#ffe8a0", pillar * (1 - p)); }
        S.tint("#fff0c0", .55 * (1 - P(k, 0, .22)));
        S.wave(k, ex, "#ffe090", { size: 60 }); S.boom(k, ex, S.chest(), ["#fff", "#ffd870"], { n: 30, reach: 40 });
      }
    };
  }],

  /* смерть і реанімація: кардіограма завмирає, розряди, серце б'ється знову */
  "Victor": ["Shocking Reanimation", S => {
    const { u, G, w, h, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S;
    S.art([{ filter: "grayscale(0) brightness(1)", rotate: "0deg", translate: "0 0" }, { filter: "grayscale(1) brightness(.35)", rotate: "9deg", translate: "0 12%", offset: .2 }, { filter: "grayscale(1) brightness(.35)", rotate: "9deg", translate: "0 12%", offset: .5 }, { filter: "grayscale(0) brightness(2.4)", rotate: "-3deg", translate: "0 -4%", offset: .55 }, { filter: "grayscale(0) brightness(1.2) drop-shadow(0 0 24px #60ff80)", rotate: "0deg", translate: "0 0", offset: .7 }, { filter: "grayscale(0) brightness(1)", rotate: "0deg", translate: "0 0" }], .2, 3.2);
    [1.95, 2.55, 3].forEach((at, i) => S.shake(at, i ? 7 : 18, .3));
    return t => {
      const k = t - 1.95, alive = k > 0, color = alive ? "#70ff90" : "#ff4050";
      S.tint("#000", .5 * show(t, .5, 2, .3));
      const y0 = 82 * u, from = w * .3, pts = [];
      const head = P(t, 0, 3.3);
      for (let q = 0; q <= head; q += .004) {
        const x = lerp(from, w * .97, q), time = q * 3.3, dead = time > .75 && time < 1.95;
        const beat = (time * 1.9) % 1, sp = dead ? 0 : beat < .1 ? beat / .1 : beat < .22 ? 1 - (beat - .1) / .05 : beat < .3 ? -1.4 + (beat - .22) / .08 * 1.4 : 0;
        pts.push([x, y0 - clamp01(Math.abs(sp), 1.4) * Math.sign(sp) * (time > 1.95 ? 22 : 13) * u]);
      }
      function clamp01(v, max) { return Math.min(v, max); }
      const line = 1 - P(t, 3.2, 3.6);
      S.poly(pts, { stroke: color, width: 5, a: .25 * line, open: true });
      S.poly(pts, { stroke: color, width: 1.8, a: line, open: true });
      if (pts.length) S.light(...pts[pts.length - 1], 9 * u, alive ? "#80ffa0ee" : "#ff6070ee", line);
      S.dummy(ex, G, { a: .95, rot: alive ? -out(P(k, 0, .5)) * .5 * (1 - P(k, 1.2, 1.6)) : 0, line: alive ? "#90ffb0" : "#e07a68" });
      if (t > 1.4 && k < 0) for (let i = 0; i < 2; i++) S.bolt(hx - (i ? -26 : 34) * u, 4 * u, hx - 2 * u, hy, Math.floor(t * 24) + i, "#90ffb0", 1.4, P(t, 1.4, 1.9));
      if (alive) {
        S.tint("#e0ffe8", .8 * (1 - P(k, 0, .25)));
        for (let i = 0; i < 7; i++) { const a = i / 7 * S.TAU + .4, len = (26 + hash(i) * 30) * u; S.bolt(hx - 2 * u, hy, hx + Math.cos(a) * len * 1.4, hy + Math.sin(a) * len, Math.floor(t * 26) + i * 13, "#60ff80", 2, 1 - P(k, .15, .8)); }
        for (let i = 0; i < 3; i++) { const q = out(P(k, i * .2, 1 + i * .2)); S.oval(hx - 2 * u, hy, q * 100 * u, q * 62 * u, "#70ff90", 3, (1 - q) * .9); }
        S.boom(k, hx - 2 * u, hy, ["#c8ffd0", "#50e870"], { n: 30, reach: 50 });
      }
    };
  }],

  /* книга розкривається, і примарна кіннота мчить крізь усе поле */
  "Paige": ["Rallying Charge", S => {
    const { u, G, w, h, hx, hy, P, out, inn, io, back, lerp, show, hash } = S, book = [hx - 12 * u, hy + 8 * u];
    S.art([{ translate: "0 0" }, { translate: "0 -12px", offset: .35 }, { translate: "0 -12px", offset: .7 }, { translate: "0 0" }], 0, 3);
    S.glowArt("#8fd8ff", .3, 2.2); [1.3, 1.6, 1.9, 2.2].forEach(at => S.shake(at, 7, .25));
    const knight = (x, y, s, gallop, a) => S.at(x, y, 0, () => {
      const l = Math.sin(gallop) * 3;
      const style = { fill: "#3a78a855", stroke: "#bfeaff", width: 1.4, a };
      S.poly([[-16, -16], [-21, -22], [-18, -26], [-13, -22], [-9, -19], [4, -19], [10, -22], [15, -16], [11, -15], [9, -10], [13 + l, -4], [11 + l, 0], [8, -5], [5, -9], [-4, -9], [-8 - l, -4], [-6 - l, 0], [-10 - l, -3], [-10, -10]].map(([px, py]) => [px * u * s, py * u * s]), style);
      S.poly([[-4, -19], [-5, -28], [-2, -31], [2, -28], [1, -19]].map(([px, py]) => [px * u * s, py * u * s]), style);
      S.oval(-1.6 * u * s, -34 * u * s, 3 * u * s, 3 * u * s, "#bfeaff", 1.4, a);
      S.line(-3 * u * s, -23 * u * s, -30 * u * s, -28 * u * s, "#eaf8ff", 1.6, a);
      S.poly([[-30 * u * s, -28 * u * s], [-22 * u * s, -31 * u * s], [-23 * u * s, -26 * u * s]], { fill: "#8fd8ff", a });
    });
    return t => {
      const open = back(P(t, .05, .6)), a = show(t, 0, 3.4, .3);
      S.tint("#041224", .45 * a);
      S.light(book[0], book[1] - 4 * u, 30 * u * open, "#8fd8ffbb", a);
      S.at(book[0], book[1], 0, () => {
        for (const s of [-1, 1]) {
          S.poly([[0, 3 * u], [s * 17 * u * open, -2 * u], [s * 17 * u * open, -13 * u * open - 2 * u], [0, -8 * u]], { fill: "#f4ead0", stroke: "#8a6a3a", width: 1.8, a });
          for (let i = 0; i < 3; i++) S.line(s * 3 * u, (-4 + i * 3) * u - 2 * u, s * 13 * u * open, (-8 + i * 3) * u - 2 * u, "#8a7a5a", 1, a);
        }
      });
      for (let i = 0; i < 24; i++) { const p = (t * 1.1 + hash(i)) % 1; S.at(book[0] - p * (20 + hash(i + 1) * 40) * u, book[1] - 8 * u - p * (30 + hash(i + 2) * 30) * u, p * 7 + i, () => S.poly([[-2 * u, -2.6 * u], [2 * u, -2.6 * u], [2 * u, 2.6 * u], [-2 * u, 2.6 * u]], { fill: "#fff6dc", a: (1 - p) * P(t, .4, .7) * (1 - P(t, 2.2, 2.8)) })); }
      for (let i = 0; i < 3; i++) S.dummy(w * (.34 + i * .09), G, { rot: -out(P(t, 1.75 + (2 - i) * .2, 2.15 + (2 - i) * .2)) * 1.3, a: 1 - P(t, 2.9, 3.3) });
      for (let row = 2; row >= 0; row--) for (let i = 0; i < 2; i++) {
        const t0 = .7 + row * .16 + i * .45, p = P(t, t0, t0 + 1.7);
        if (p <= 0 || p >= 1) continue;
        const s = .75 + (2 - row) * .2, x = lerp(hx + 4 * u, -40 * u, p), y = G - row * 9 * u - Math.abs(Math.sin(t * 13 + row + i)) * 4 * u;
        S.light(x, y - 18 * u * s, 22 * u * s, "#5ab0ff77", .8);
        knight(x, y, s, t * 13 + row + i, Math.min(1, p * 8) * (1 - row * .22));
        for (let j = 1; j < 5; j++) S.dot(x + (14 + j * 7) * u, y - 2 * u - hash(j + i) * 6 * u, (1 + j) * u, "#8fd8ff", .18 * (1 - j / 5));
      }
    };
  }],

  /* двоє дверей: візок заїжджає в одні й вилітає з інших у спину */
  "The Doorman": ["Doorway + Luggage Cart", S => {
    const { c, u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S, inX = w * .69, outX = w * .4;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "0 4px", rotate: "-4deg", offset: .3 }, { translate: "0 0", rotate: "0deg" }], 0, 1.5);
    S.shake(2.05, 16, .45);
    const door = (x, open, a, mirror) => {
      const dw = 22 * u, dh = 54 * u * open, y = G - dh;
      S.light(x, G - dh / 2, 34 * u * open, "#ffcf7a88", a);
      S.poly([[x - dw / 2, G], [x - dw / 2, y], [x + dw / 2, y], [x + dw / 2, G]], { fill: "#ffd89040", stroke: "#ffcf7a", width: 2.6, a });
      S.oval(x, y, dw / 2, 7 * u * open, "#ffcf7a", 2.6, a, Math.PI, S.TAU);
      const hinge = x + mirror * dw / 2, swing = x + mirror * dw / 2 - mirror * dw * (1 - io(P(open, .5, 1)) * .8);
      S.poly([[hinge, y], [swing, y + 4 * u], [swing, G - 4 * u], [hinge, G]], { fill: "#3a2414e6", stroke: "#e0b068", a });
      S.dot(lerp(hinge, swing, .8), G - dh * .45, 1.3 * u, "#ffe8b0", a);
    };
    const cart = (x, a) => S.at(x, G, 0, () => {
      S.poly([[-9 * u, -7 * u], [9 * u, -7 * u], [9 * u, -4 * u], [-9 * u, -4 * u]], { fill: "#c89848", a });
      S.poly([[-7 * u, -16 * u], [5 * u, -16 * u], [5 * u, -7 * u], [-7 * u, -7 * u]], { fill: "#7a3a2a", stroke: "#f0c880", a });
      S.poly([[-4 * u, -23 * u], [4 * u, -23 * u], [4 * u, -16 * u], [-4 * u, -16 * u]], { fill: "#2a4a5a", stroke: "#f0c880", a });
      S.poly([[9 * u, -6 * u], [11 * u, -30 * u], [4 * u, -30 * u]], { stroke: "#e8c060", width: 2.2, a, open: true });
      for (const d of [-6, 6]) { S.oval(d * u, -2 * u, 2.6 * u, 2.6 * u, "#f8e8c0", 1.6, a); S.line(d * u, -2 * u, d * u + Math.cos(x / u) * 2.6 * u, -2 * u + Math.sin(x / u) * 2.6 * u, "#f8e8c0", 1, a); }
    });
    return t => {
      const open = back(P(t, .1, .65)), a = 1 - P(t, 2.8, 3.3), k = t - 2.05;
      door(inX, open, a, 1); door(outX, open, a, -1);
      const into = inn(P(t, .9, 1.45)), from = P(t, 1.65, 2.05);
      if (into > 0 && into < 1) { c.save(); c.beginPath(); c.rect(inX, 0, w - inX, S.h); c.clip(); cart(lerp(hx + 8 * u, inX - 12 * u, into), 1); c.restore(); S.line(lerp(hx + 8 * u, inX - 12 * u, into) + 12 * u, G - 10 * u, lerp(hx + 8 * u, inX - 12 * u, into) + 26 * u, G - 10 * u, "#ffe0a0", 1.6, into); }
      S.boom(t - 1.4, inX, G - 14 * u, ["#ffe8b0", "#ffcf7a"], { n: 18, reach: 20, life: .5 });
      const x = lerp(outX, ex, inn(from));
      S.dummy(ex + (k > 0 ? out(P(k, 0, .45)) * 9 * u : 0), G - (k > 0 ? Math.sin(P(k, 0, .6) * Math.PI) * 24 * u : 0), { rot: k > 0 ? out(P(k, 0, .6)) * 1.4 * (1 - P(k, 1, 1.4)) : 0 });
      if (from > 0 && k < .5) { c.save(); c.beginPath(); c.rect(outX, 0, w - outX, S.h); c.clip(); cart(x + (k > 0 ? out(P(k, 0, .5)) * 6 * u : 0), 1 - P(k, .2, .5)); c.restore(); }
      S.boom(t - 1.65, outX, G - 14 * u, ["#ffe8b0", "#ffcf7a"], { n: 18, reach: 20, life: .5, seed: 3 });
      if (k > 0) { S.boom(k, ex, G - 14 * u, ["#ffcf7a", "#fff", "#c87838"], { n: 30, reach: 36, up: 14 }); S.wave(k, ex, "#ffcf7a", { size: 45 }); S.text("ДЗИНЬ!", ex, 18 * u, 9 * u, "#ffe8b0", show(k, 0, .9, .12)); }
    };
  }],

  /* удар битою об землю й ланцюги, що стягують усіх до героя */
  "Billy": ["Bashdown + Chain Gang", S => {
    const { u, G, w, hx, hy, P, out, inn, io, back, lerp, show, hash } = S, foes = [w * .4, w * .5, w * .6], post = hx - 10 * u;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -12%", rotate: "8deg", offset: .24 }, { translate: "-20px 5%", rotate: "-9deg", offset: .34 }, { translate: "0 0", rotate: "0deg" }], 0, 2);
    S.shake(.68, 20, .45); S.shake(2.05, 9, .3);
    return t => {
      const raise = io(P(t, .05, .45)), swing = inn(P(t, .45, .68)), k = t - .68;
      if (k < .35) {
        const ang = lerp(lerp(-.6, -1.9, raise), -3.55, swing), bx = hx - 14 * u, by = hy + 4 * u;
        const tip = [bx + Math.cos(ang) * 30 * u, by + Math.sin(ang) * 30 * u];
        S.line(bx, by, ...tip, "#e8c088", 2 * u, 1 - P(k, .15, .35));
        S.line(lerp(bx, tip[0], .5), lerp(by, tip[1], .5), ...tip, "#c89058", 4.6 * u, 1 - P(k, .15, .35));
        if (swing > 0 && k < 0) for (let i = 1; i < 5; i++) { const g = ang + i * .24; S.line(bx + Math.cos(g) * 16 * u, by + Math.sin(g) * 16 * u, bx + Math.cos(g) * 30 * u, by + Math.sin(g) * 30 * u, "#ffd0a0", 2.4, .5 - i * .1); }
      }
      const link = out(P(t, 1.05, 1.5)), pull = io(P(t, 1.85, 2.45));
      if (k > 0) { S.tint("#ffc8a0", .4 * (1 - P(k, 0, .15))); S.wave(k, hx - 40 * u, "#ff6040", { size: 110, width: 2.6 }); S.wave(k - .1, hx - 40 * u, "#ffd040", { size: 85 }); S.boom(k, hx - 40 * u, G, ["#ff7040", "#ffd040", "#a87858"], { n: 36, reach: 40, up: 30, size: 2.6 }); }
      foes.forEach((x, i) => {
        const hop = Math.sin(P(k, (2 - i) * .05, .45 + (2 - i) * .05) * Math.PI) * 14 * u;
        const px = lerp(x, post - (58 - i * 21) * u, pull), y = G - hop;
        S.dummy(px, y, { s: .9, rot: pull * (1 - pull) * 1.6 + (link >= 1 && pull < 1 ? Math.sin(t * 20 + i) * .06 : 0), line: link >= 1 ? "#ff9060" : "#e07a68" });
        if (link > 0) {
          const from = [post, hy + 4 * u], tx = lerp(from[0], px, link), ty = lerp(from[1], S.chest(y, .9), link), fade = 1 - P(t, 2.9, 3.4);
          const sag = ((1 - pull) * 9 + (i - 1) * 4) * u * link;
          for (let j = 0; j <= 16; j++) { const q = j / 16; S.oval(lerp(from[0], tx, q), lerp(from[1], ty, q) + Math.sin(q * Math.PI) * sag, (j % 2 ? 2.3 : 1.3) * u, (j % 2 ? 1.3 : 2.3) * u, j % 2 ? "#f0ece8" : "#a8a4a0", 1.6, fade); }
          S.oval(tx, ty, 5 * u, 3 * u, "#f0ece8", 2.2, fade);
          if (i === 0) { S.light(...from, 9 * u, "#ff7040dd", fade); S.dot(...from, 2.6 * u, "#ffd8c0", fade); }
        }
        S.boom(t - 1.5, px, S.chest(y, .9), ["#fff", "#ffd040"], { n: 10, reach: 12, life: .35, seed: i });
        S.dizzy(t + i, px, S.head(y, .9) - 4 * u, show(t, 2.45, 3.3));
      });
    };
  }],

  /* банка смерті, з землі лізуть руки й хапають ворога */
  "Graves": ["Jar of Dead + Grasping Hands", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "-12px 0", rotate: "-4deg", offset: .5 }, { translate: "0 0", rotate: "0deg" }], 0, 1);
    S.glowArt("#60ffa0", .8, 1.8); [.95, 1.2, 1.45, 1.75].forEach(at => S.shake(at, 7, .25));
    const hand = (x, rise, lean, s, a) => S.at(x, G, lean, () => {
      const H = 24 * u * s * rise;
      S.line(0, 0, 0, -H, "#8ad8a0", 3 * u * s, a);
      S.oval(0, -H, 3.6 * u * s, 3 * u * s, "#d8ffe0", 2, a);
      for (let f = -2; f <= 2; f++) {
        const curl = P(rise, .6, 1) * f * -1.4;
        S.poly([[f * 1.6 * u * s, -H - 1.6 * u * s], [f * 3.4 * u * s, -H - 7 * u * s], [(f * 3.4 + curl) * u * s, -H - 11 * u * s]], { stroke: "#d8ffe0", width: 1.8 * s, a, open: true });
      }
    });
    return t => {
      const jar = inn(P(t, .1, .7)), k = t - .7, sink = P(t, 2.7, 3.4);
      S.tint("#001a0c", .5 * show(t, .5, 3.4, .35));
      if (jar > 0 && jar < 1) S.at(lerp(hx - 10 * u, ex + 26 * u, jar), lerp(hy, G - 6 * u, jar) - Math.sin(jar * Math.PI) * 28 * u, jar * 7, () => { S.light(0, 0, 9 * u, "#60ffa0cc"); S.poly([[-3.4 * u, 4 * u], [-3.4 * u, -3 * u], [-2 * u, -5 * u], [2 * u, -5 * u], [3.4 * u, -3 * u], [3.4 * u, 4 * u]], { fill: "#2a7a50cc", stroke: "#d8ffe0" }); });
      if (k > 0) {
        S.boom(k, ex + 26 * u, G, ["#a8ffc0", "#d8ffe0"], { n: 24, reach: 28, up: 20 });
        for (let i = 0; i < 9; i++) { const p = P(k, i * .08, 1.6 + i * .08); if (p > 0 && p < 1) { const x = ex + (hash(i) - .5) * 70 * u + Math.sin(p * 8 + i) * 5 * u, y = G - p * 72 * u; S.light(x, y, 9 * u, "#70ffb0bb", 1 - p); S.dot(x, y - u, 2.6 * u, "#e8fff0", 1 - p); S.dot(x - u, y - 1.6 * u, .6 * u, "#002810", 1 - p); S.dot(x + u, y - 1.6 * u, .6 * u, "#002810", 1 - p); } }
      }
      const crack = out(P(t, .7, 1.6));
      S.poly(Array.from({ length: 14 }, (_, i) => [ex + 40 * u - i * 6 * u * crack, G + (i % 2 ? 2.4 : -.6) * u]), { stroke: "#60ffa0", width: 2.4, a: crack * (1 - sink), open: true });
      const grab = P(t, 1.45, 1.75);
      S.dummy(ex, G + grab * 5 * u * (1 - sink), { rot: grab * Math.sin(t * 13) * .09, line: grab > .5 ? "#a8ffc0" : "#e07a68" });
      [[30, .85, -.25, .8], [18, 1.05, .2, .9], [8, 1.35, .55, 1.15], [-8, 1.4, -.55, 1.15], [-20, 1.6, .15, .85], [-30, 1.75, -.2, .7]].forEach(([dx, at, lean, s]) => {
        const rise = back(P(t, at, at + .4)) * (1 - sink);
        if (rise > 0) { hand(ex + dx * u, rise, lean + Math.sin(t * 5 + dx) * .07, s, 1); S.boom(t - at, ex + dx * u, G, ["#8a7a5a"], { n: 8, reach: 10, up: 12, life: .45, seed: dx + 40 }); }
      });
    };
  }],

  /* відбиває кулю, а далі довгий випад у сповільненому часі */
  "Apollo": ["Riposte + Itani Lo Sahn", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, lerp, show, hash } = S, guard = [hx - 16 * u, hy];
    S.art([{ translate: "0 0", filter: "saturate(1)" }, { translate: "-10px 0", offset: .16 }, { translate: "26px 0", filter: "saturate(.1)", offset: .4 }, { translate: "26px 0", filter: "saturate(.1)", offset: .56 }, { translate: `-${w * .15}px 0`, filter: "saturate(1.6)", offset: .62 }, { translate: `-${w * .15}px 0`, offset: .8 }, { translate: "0 0", filter: "saturate(1)" }], .15, 3.1);
    S.shake(.55, 7, .2); S.shake(2.2, 15, .4);
    return t => {
      const come = P(t, .1, .55), parry = t - .55, charge = P(t, 1.1, 1.9), k = t - 1.95, after = t - 2.3;
      S.tint("#1a1008", .65 * show(t, 1.2, 2.55, .25));
      S.dummy(ex, G, { line: k > 0 && after < 0 ? "#d8d8d8" : "#e07a68", fill: k > 0 && after < 0 ? "#555c" : "#2a100dd9", rot: after > 0 ? -out(P(after, 0, .5)) * 1.3 * (1 - P(t, 3.2, 3.5)) : 0 });
      if (come > 0 && come < 1) { const x = lerp(ex + 8 * u, guard[0], come), y = lerp(S.chest(), guard[1], come); S.line(x - 14 * u, y + 2 * u, x, y, "#ffb060", 3); S.dot(x, y, 2.2 * u, "#fff0c0"); }
      const blade = (ang, len, a = 1) => {
        const tip = [guard[0] + 6 * u + Math.cos(ang) * len * u, guard[1] + Math.sin(ang) * len * u];
        S.line(guard[0] + 6 * u, guard[1], ...tip, "#fff8e8", 1.3 * u, a);
        S.oval(guard[0] + 6 * u, guard[1], 3.4 * u, 4.4 * u, "#ffd060", 2.2, a);
      };
      if (t < 1.95) blade(t < .55 ? lerp(-.3, -1.5, out(P(t, .25, .55))) - .2 : lerp(-1.7, Math.PI, io(P(t, .8, 1.15))), 34, show(t, .05, 2, .08));
      if (parry > 0) {
        S.light(guard[0], guard[1], 22 * u, "#fff0b0ee", 1 - P(parry, 0, .25));
        S.boom(parry, guard[0], guard[1], ["#fff", "#ffd060"], { n: 22, reach: 24, life: .5 });
        S.line(guard[0], guard[1], guard[0] + 34 * u * out(P(parry, 0, .3)), guard[1] - 30 * u * out(P(parry, 0, .3)), "#ffb060", 2.4, 1 - P(parry, .1, .4));
      }
      if (charge > 0 && k < 0) {
        S.light(guard[0] - 28 * u, guard[1], 16 * u * charge, "#ff5030dd");
        for (let i = 0; i < 18; i++) { const p = (charge * 2 + hash(i)) % 1; S.line(guard[0] + 6 * u - p * 34 * u, guard[1] - 7 * u * (1 - p), guard[0] + 6 * u - p * 34 * u - 5 * u, guard[1] - 6 * u * (1 - p), "#ff8050", 1.4, charge * (1 - p)); }
      }
      if (k > 0) {
        const reach = out(P(k, 0, .22)), fade = 1 - P(k, .4, 1.1), tip = lerp(guard[0], -20, reach), y = S.chest();
        S.poly([[guard[0], guard[1] - 3 * u], [tip, y], [guard[0], guard[1] + 3 * u]], { fill: "#ff3838", a: fade });
        S.line(guard[0], guard[1], tip, y, "#fff", 2, fade);
        S.oval(ex, y, 13 * u, 24 * u, "#fff", 1.6, show(k, .05, .4));
      }
      if (after > 0) { S.tint("#fff", .5 * (1 - P(after, 0, .18))); S.line(ex - 26 * u, S.chest() - 20 * u, ex + 26 * u, S.chest() + 18 * u, "#ff5040", 3 * u * (1 - P(after, 0, .6)) + .5, 1 - P(after, .2, .6)); S.boom(after, ex, S.chest(), ["#ff5040", "#ffd0a0", "#fff"], { n: 34, reach: 40 }); }
    };
  }],

  /* хапає ворога, злітає на реактивному ранці й вганяє в землю */
  "Deadman Danny": ["Close The Deal", S => {
    const { u, G, w, hx, ex, P, out, inn, io, lerp, show, hash } = S;
    const dx = ex + 14 * u - hx;
    S.art([{ translate: "0 0" }, { translate: `${dx}px 0`, offset: .16 }, { translate: `${dx}px -45%`, offset: .46 }, { translate: `${dx}px -48%`, offset: .56 }, { translate: `${dx}px 6%`, offset: .66 }, { translate: `${dx}px 0`, offset: .76 }, { translate: "0 0" }], .1, 3.2);
    S.shake(2.2, 24, .65);
    return t => {
      const up = io(P(t, .65, 1.5)), down = inn(P(t, 1.95, 2.2)), k = t - 2.2;
      const height = up * 46 * u * (1 - down), x = ex + Math.sin(t * 30) * .6 * u * up * (1 - down);
      S.dummy(x, G - height, { rot: k > 0 ? -1.5 : up * .5 + down * 2.6, sy: k > 0 && k < .2 ? .7 : 1, line: up > .1 ? "#90e8d0" : "#e07a68" });
      if (up > 0 && down < 1) for (let i = 0; i < 40; i++) {
        const p = (t * 3 + hash(i)) % 1;
        const px = x + 18 * u + (hash(i + 2) - .5) * (4 + p * 16) * u, py = G - height - 12 * u + p * 34 * u;
        if (py < G) S.light(px, py, (5 - p * 3) * u * 1.6, p < .35 ? "#fff0a0ee" : p < .7 ? "#ff7020cc" : "#60606099", 1 - p);
      }
      if (t > .6 && k < 0) for (let i = 0; i < 9; i++) { const y = hash(i) * 90 * u; S.line(x + (hash(i + 1) - .5) * 60 * u, y, x + (hash(i + 1) - .5) * 60 * u, y + 12 * u, "#c8f8e8", 1.3, .5 * (down > 0 ? down : up * (1 - P(t, 1.3, 1.6)))); }
      S.boom(t - .5, ex, S.chest(), ["#c8f8e8", "#fff"], { n: 16, reach: 18, life: .4 });
      if (t > 1.5 && t < 1.95) S.text("!", x - 16 * u, 16 * u, 16 * u, "#ffe070", show(t, 1.5, 1.95, .08));
      if (k > 0) {
        S.tint("#ffd8a0", .65 * (1 - P(k, 0, .2)));
        S.light(ex, G, 60 * u * out(P(k, 0, .2)), "#ff8020ee", 1 - P(k, .1, .6));
        for (let i = 0; i < 3; i++) S.wave(k - i * .1, ex, i ? "#90e8d0" : "#fff", { size: 90 - i * 18, width: 2.4 });
        S.boom(k, ex, G, ["#ffd060", "#ff6020", "#c8c0b0"], { n: 46, reach: 48, up: 40, fall: 65, size: 2.8, life: 1.1 });
        for (let i = -5; i <= 5; i++) S.line(ex + i * 3 * u, G, ex + i * 9 * u, G + (Math.abs(i) % 3 + 1) * 2 * u, "#e8d8b0", 1.6, 1 - P(k, .7, 1.3));
      }
    };
  }],

  /* подушка збиває з ніг, ворога вкриває сон під пильним поглядом */
  "Rem": ["Pillow Toss + Naptime", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ rotate: "0deg", scale: "1" }, { rotate: "7deg", offset: .12 }, { rotate: "-6deg", offset: .2 }, { rotate: "0deg", offset: .3 }, { rotate: "3deg", scale: "1.04", offset: .65 }, { rotate: "0deg", scale: "1" }], 0, 3.4);
    S.shake(.9, 9, .25);
    const pillow = (x, y, rot, s, a) => S.at(x, y, rot, () => S.poly([[-10, -6], [-3, -5], [3, -5], [10, -6], [8, 0], [10, 6], [3, 5], [-3, 5], [-10, 6], [-8, 0]].map(([px, py]) => [px * u * s, py * u * s]), { fill: "#f4f0ff", stroke: "#9a80c8", width: 1.8, a }));
    return t => {
      const fly = P(t, .35, .9), k = t - .9, lie = out(P(k, 0, .6)) * (1 - P(t, 3.2, 3.5)), night = show(t, 1.2, 3.5, .4);
      S.tint("#0a0828", .55 * night);
      S.dot(S.w * .4, 18 * u, 8 * u, "#fff0a8", night); S.dot(S.w * .4 + 4 * u, 15.6 * u, 7 * u, "#0d0b2a", night);
      for (let i = 0; i < 18; i++) S.star(S.w * (.3 + hash(i) * .4), (6 + hash(i + 1) * 34) * u, (1 + hash(i + 2) * 1.4) * u * (1 + Math.sin(t * 5 + i) * .3), "#ffe880", night);
      S.dummy(ex - lie * 6 * u, G, { rot: -lie * 1.45, line: lie > .5 ? "#b8c8ff" : "#e07a68" });
      if (fly > 0 && fly < 1) pillow(lerp(hx - 10 * u, ex + 4 * u, fly), lerp(hy, S.chest(), fly) - Math.sin(fly * Math.PI) * 24 * u, -fly * 10, 1.2, 1);
      if (k > 0) {
        if (k < .7) pillow(ex + out(P(k, 0, .7)) * 18 * u, S.chest() - Math.sin(P(k, 0, .7) * Math.PI) * 24 * u + inn(P(k, 0, .7)) * 16 * u, k * 8, 1.2, 1 - P(k, .45, .7));
        for (let i = 0; i < 22; i++) { const p = P(k, 0, 1.6); S.at(ex + (hash(i) - .5) * 56 * u * out(p) + Math.sin(p * 9 + i) * 3 * u, S.chest() - (hash(i + 1) * 30 - 6) * u * out(p) + p * p * 26 * u, p * 5 + i, () => S.oval(0, 0, 2.8 * u, .9 * u, "#fff", 1.5, 1 - p)); }
        const cover = out(P(t, 1.5, 2));
        const bx = ex - 6 * u - 20 * u;
        S.poly([[bx - 14 * u * cover, G], [bx - 10 * u, G - 10 * u * cover], [bx + 2 * u, G - 7 * u * cover], [bx + 16 * u, G - 11 * u * cover], [bx + 22 * u * cover, G]], { fill: "#5a68c8", stroke: "#c8d0ff", a: cover * (1 - P(t, 3.2, 3.5)) });
        for (let i = 0; i < 3; i++) { const p = (t * .55 + i / 3) % 1; S.text("z", ex - 42 * u - p * 10 * u + Math.sin(p * 8) * 3 * u, G - 22 * u - p * 38 * u, (6 + p * 9) * u, "#d8e0ff", Math.sin(p * Math.PI) * show(t, 1.6, 3.4)); }
      }
      const gaze = show(t, 1.8, 3.2, .3), eye = [hx - 8 * u, 26 * u];
      if (gaze > 0) {
        S.poly([[eye[0], eye[1]], [ex - 50 * u, G - 26 * u], [ex - 26 * u, G]], { fill: "#b8c8ff", a: gaze * .18 });
        S.oval(eye[0], eye[1], 9 * u, 4.6 * u * gaze, "#e0e8ff", 2, gaze); S.dot(eye[0] - 2 * u, eye[1] + u, 2.6 * u * gaze, "#b8c8ff", gaze);
      }
    };
  }],

  /* повний місяць, тінь вовка за спиною, шалений розрив пазурами */
  "Silver": ["Lycan Curse", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ scale: "1", translate: "0 0", filter: "brightness(1)" }, { filter: "brightness(1.5) drop-shadow(0 0 20px #bfd0ff)", offset: .26 }, { scale: "1.16", translate: "-10px -4%", filter: "brightness(.8) drop-shadow(0 0 24px #ff3040)", offset: .4 }, { scale: "1.16", translate: `-${w * .12}px 0`, filter: "brightness(.9) drop-shadow(0 0 24px #ff3040)", offset: .55 }, { scale: "1.16", translate: `-${w * .12}px 0`, offset: .72 }, { scale: "1", translate: "0 0", filter: "brightness(1)" }], .2, 3.2);
    [1.55, 1.85, 2.15].forEach((at, i) => S.shake(at, 10 + i * 4, .28));
    return t => {
      const moon = out(P(t, 0, .9)), a = show(t, 0, 3.4, .35), mx = S.w * .5, my = lerp(70, 24, moon) * u;
      S.tint("#060a1e", .55 * a);
      S.light(mx, my, 40 * u, "#c8d8ff99", a); S.dot(mx, my, 15 * u, "#eef2ff", a);
      for (const [dx, dy, r] of [[-5, -3, 3.4], [4, 4, 2.4], [6, -6, 1.6]]) S.dot(mx + dx * u, my + dy * u, r * u, "#c4ccE8", a);
      const howl = P(t, .9, 1.5);
      for (let i = 0; i < 4 && t > .9; i++) { const q = P(t, .9 + i * .13, 1.6 + i * .13); if (q > 0 && q < 1) S.oval(hx - 6 * u, 26 * u, q * 50 * u, q * 34 * u, "#e0e8ff", 2.4, 1 - q, -2.6, -.5); }
      const wolf = show(t, .8, 2.9, .3), wx = hx - 2 * u, wy = 40 * u;
      const z = u * (1 + howl * .1);
      const shape = list => list.map(([px, py]) => [wx + px * z, wy + py * z]);
      S.poly(shape([[-21, -32], [-9, -17], [0, -19], [9, -17], [21, -32], [19, -10], [27, -2], [19, 0], [25, 10], [14, 10], [15, 18], [7, 15], [5, 25], [0, 29], [-5, 25], [-7, 15], [-15, 18], [-14, 10], [-25, 10], [-19, 0], [-27, -2], [-19, -10]]), { fill: "#0a1030e6", stroke: "#9ab0f8", width: 1.8, a: wolf });
      for (const d of [-1, 1]) {
        S.poly(shape([[d * 18, -27], [d * 11, -17], [d * 16, -13]]), { fill: "#40508c", a: wolf });
        S.light(wx + d * 8 * z, wy - 5 * z, 5 * u, "#ff3040ee", wolf);
        S.poly(shape([[d * 12, -8], [d * 4, -3], [d * 9, -2.4]]), { fill: "#ffd0d0", a: wolf });
        S.poly(shape([[d * 4.4, 19], [d * 3, 24.6], [d * 1.8, 19.4]]), { fill: "#fff", a: wolf });
      }
      S.poly(shape([[-3, -2], [0, 14], [3, -2]]), { stroke: "#9ab0f8", width: 1.2, a: wolf * .7, open: true });
      S.poly(shape([[-4, 12], [4, 12], [0, 17]]), { fill: "#c8d4ff", a: wolf });
      const rakes = [[1.55, -.75, 0], [1.85, -2.4, 4], [2.15, -1.55, -2]];
      let hit = 0;
      rakes.forEach(([at], i) => { const q = t - at; if (q > 0 && q < .2) hit = i % 2 ? 1 : -1; });
      S.dummy(ex + hit * 4 * u, G, { rot: hit * .25 - out(P(t, 2.25, 2.75)) * 1.3 * (1 - P(t, 3.2, 3.5)), line: hit ? "#fff" : "#e07a68" });
      rakes.forEach(([at, ang, dx], i) => {
        const q = t - at;
        if (q <= 0 || q > 1) return;
        const sweep = out(P(q, 0, .12)), fade = 1 - P(q, .3, 1);
        S.at(ex + dx * u, S.chest(), ang, () => {
          for (let j = -1; j <= 1; j++) {
            const off = j * 7 * u, end = lerp(-28, 30, sweep) * u;
            S.poly([[-28 * u, off], [(-28 * u + end) / 2, off - 2.6 * u], [end, off], [(-28 * u + end) / 2, off + .6 * u]], { fill: "#fff", stroke: "#ff4858", width: 1.6, a: fade });
          }
        });
        S.boom(q, ex, S.chest(), ["#ff4858", "#e0e8ff"], { n: 20, reach: 28, seed: i * 13 });
      });
    };
  }],

  /* стовп світла з неба росте й вибухає веселковою призмою */
  "Celeste": ["Radiant Daggers", S => {
    const { u, G, w, h, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S, rainbow = ["#ff7ab8", "#ffd060", "#90ff90", "#60d8ff", "#c090ff"];
    S.art([{ translate: "0 0" }, { translate: "0 -9%", offset: .3 }, { translate: "0 -9%", offset: .7 }, { translate: "0 0" }], 0, 3.2);
    S.glowArt("#ff9ae0", .1, 1.8); S.shake(1.75, 13, .4);
    const dagger = (x, y, color, a) => S.at(x, y, 0, () => { S.poly([[0, 8 * u], [-1.8 * u, -2 * u], [0, -4 * u], [1.8 * u, -2 * u]], { fill: color, stroke: "#fff", width: 1, a }); S.line(-3 * u, -4 * u, 3 * u, -4 * u, "#fff", 1.6, a); S.line(0, -4 * u, 0, -8 * u, "#fff", 1.6, a); });
    return t => {
      const form = P(t, .35, 1.75), k = t - 1.75;
      const prism = out(P(t, .1, .7)) * (1 - P(t, 3, 3.5));
      const hex = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * S.TAU + t * .5; return [hx + Math.cos(a) * 26 * u * prism, hy + Math.sin(a) * 34 * u * prism]; });
      S.poly(hex, { fill: "#ffffff14", stroke: "#e8d8ff", width: 1.6, a: prism });
      hex.forEach(([x, y], i) => S.line(x, y, hx, hy, rainbow[i % 5], 1, prism * .35));
      if (form > 0 && k < 0) {
        const wide = (2 + form * 9) * u;
        S.poly([[ex - wide, 0], [ex + wide, 0], [ex + wide * .7, G], [ex - wide * .7, G]], { fill: "#ffd8f4", a: .15 + form * .35 });
        S.line(ex, 0, ex, G, "#fff", 1.5 + form * 3, form);
        S.oval(ex, G, (30 - form * 14) * u, (7 - form * 3) * u, "#ff9ae0", 2.4, 1);
        S.oval(ex, G, 16 * u, 4 * u, "#fff", 2, form, -Math.PI / 2, -Math.PI / 2 + S.TAU * form);
        for (let i = 0; i < 5; i++) { const a = t * 4 + i * S.TAU / 5; dagger(ex + Math.cos(a) * (28 - form * 14) * u, 24 * u + Math.sin(a) * 6 * u, rainbow[i], form); }
      }
      S.dummy(ex, G, { line: form > .5 && k < 0 ? "#ffd0f0" : "#e07a68", rot: k > 0 ? -Math.sin(P(k, 0, .9) * Math.PI) * .5 : 0 });
      if (k > -.18) for (let i = 0; i < 5; i++) { const p = inn(P(k, -.18, .02)); if (p < 1) dagger(ex + (i - 2) * 9 * u, lerp(10 * u, G - 8 * u, p), rainbow[i], 1); }
      if (k > 0) {
        S.tint("#fff0fa", .7 * (1 - P(k, 0, .25)));
        rainbow.forEach((color, i) => { const q = out(P(k, i * .05, .8 + i * .05)); S.oval(ex, G, q * (62 - i * 5) * u, q * (62 - i * 5) * u * .75, color, 3, 1 - P(k, .2, 1), Math.PI, S.TAU); });
        for (let i = 0; i < 24; i++) { const a = i / 24 * S.TAU, d = out(P(k, 0, .7)) * (30 + hash(i) * 34) * u; S.star(ex + Math.cos(a) * d, S.chest() + Math.sin(a) * d * .75 + k * k * 14 * u, 3 * u * (1 - P(k, .2, 1.2)), rainbow[i % 5]); }
        S.wave(k, ex, "#ffc8ec", { size: 58 });
      }
    };
  }],

  /* прапор щуриного королівства й орда, що навалюється на ворога */
  "Rat King": ["Rule, Ratannia! + Rat Swarm", S => {
    const { c, u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S, pole = w * .68;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "0 -8%", rotate: "-3deg", offset: .25 }, { translate: "0 0", rotate: "0deg", offset: .4 }, { translate: "0 0" }], 0, 2.2);
    S.glowArt("#ffd050", .3, 1.4); S.shake(.6, 12, .35); [1.7, 2, 2.3].forEach(at => S.shake(at, 6, .2));
    const rat = (x, y, s, run, rot, a) => S.at(x, y, rot, () => {
      const l = Math.sin(run) * 2.2 * u * s, z = u * s;
      S.poly([[5 * z, -3 * z], [10 * z, -6 * z + l], [14 * z, -2 * z - l], [18 * z, -5 * z]], { stroke: "#e8a0a8", width: 1.8, a, open: true });
      for (const dx of [-3, 3]) S.line(dx * z, -z, dx * z + (dx < 0 ? -l : l), 1.6 * z, "#e8a0a8", 1.6, a);
      c.globalAlpha = a; c.fillStyle = "#8a7a82"; c.strokeStyle = "#f0e0e8"; c.lineWidth = 1.2;
      c.beginPath(); c.ellipse(0, -3.4 * z, 6 * z, 3.6 * z, 0, 0, S.TAU); c.fill(); c.stroke();
      c.beginPath(); c.moveTo(-4 * z, -6 * z); c.lineTo(-11 * z, -2.6 * z); c.lineTo(-4 * z, -z); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.arc(-3.6 * z, -7 * z, 1.9 * z, 0, S.TAU); c.fillStyle = "#e8a0a8"; c.fill(); c.stroke();
      c.globalAlpha = 1;
      S.dot(-6.6 * z, -3.8 * z, .8 * z, "#ff3020", a);
    });
    return t => {
      const rise = back(P(t, .15, .65)), a = 1 - P(t, 3.1, 3.5);
      const top = G - 66 * u * rise;
      S.line(pole, G, pole, top, "#c89848", 2 * u, a);
      const flag = [];
      for (let i = 0; i <= 8; i++) flag.push([pole + i * 3.4 * u, top + Math.sin(i * .7 - t * 9) * i * .35 * u]);
      for (let i = 8; i >= 0; i--) flag.push([pole + i * 3.4 * u, top + 24 * u + Math.sin(i * .7 - t * 9) * i * .35 * u - (i === 8 ? 8 * u : 0)]);
      S.poly(flag, { fill: "#5a1e5ce6", stroke: "#ffd050", width: 1.8, a: a * P(t, .3, .5) });
      S.at(pole + 12 * u, top + 12 * u, 0, () => S.poly([[-6, 4], [-6, -4], [-3, 0], [0, -6], [3, 0], [6, -4], [6, 4]].map(([x, y]) => [x * u, y * u]), { fill: "#ffd050", a: a * P(t, .45, .7) }));
      S.wave(t - .6, pole, "#ffd050", { size: 70 }); S.boom(t - .6, pole, G, ["#ffd050", "#a88858"], { n: 24, reach: 28, up: 20 });
      const buried = P(t, 1.6, 2.3);
      S.dummy(ex, G, { rot: Math.sin(t * 24) * .08 * show(t, 1.5, 2.6) - out(P(t, 2.45, 2.95)) * 1.3 * (1 - P(t, 3.2, 3.5)), line: buried > .4 ? "#ffd880" : "#e07a68" });
      for (let i = 0; i < 15; i++) {
        const t0 = .75 + hash(i) * .9, run = P(t, t0, t0 + .7), jump = P(t, t0 + .7, t0 + 1);
        if (run <= 0) continue;
        const tx = ex + (hash(i + 2) - .5) * 30 * u, ty = G - hash(i + 3) * 38 * u;
        const x0 = hx + 20 * u, x1 = ex + 16 * u + hash(i + 4) * 14 * u;
        if (jump <= 0) rat(lerp(x0, x1, run), G - Math.abs(Math.sin(t * 16 + i)) * 2.4 * u, 1.05 + hash(i + 5) * .4, t * 26 + i, 0, 1);
        else {
          const off = P(t, 2.55, 3.1);
          rat(lerp(x1, tx, jump) - off * (20 + hash(i) * 40) * u, lerp(G, ty, jump) - Math.sin(jump * Math.PI) * 16 * u + inn(off) * (G - ty), 1.05 + hash(i + 5) * .4, t * 30 + i, off > 0 ? 0 : (hash(i + 6) - .5) * 1.6 + Math.sin(t * 30 + i) * .2, a);
        }
      }
    };
  }],

  /* шахова дошка: дві тури мчать і затискають, падає корона */
  "Solomon": ["Rook Battery + Setup Bishop", S => {
    const { u, G, w, hx, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0" }, { translate: "-10px 0", offset: .3 }, { translate: "0 0" }], 0, 1.4);
    S.glowArt("#ffe0a0", 1.9, 1.2); S.shake(1.6, 17, .45); S.shake(2.45, 10, .3);
    const rook = (x, y, s, a) => S.at(x, y, 0, () => {
      const style = { fill: "#3a2c18", stroke: "#ffe0a0", width: 2, a };
      S.poly([[-9, 0], [-9, -3], [-6, -5], [-5, -20], [-8, -23], [-8, -30], [-5, -30], [-5, -27], [-1.6, -27], [-1.6, -30], [1.6, -30], [1.6, -27], [5, -27], [5, -30], [8, -30], [8, -23], [5, -20], [6, -5], [9, -3], [9, 0]].map(([px, py]) => [px * u * s, py * u * s]), style);
    });
    const bishop = (x, y, a) => S.at(x, y, 0, () => {
      S.poly([[-7, 0], [-7, -3], [-4, -5], [-2.6, -14], [-5, -20], [-3, -26], [0, -29], [3, -26], [5, -20], [2.6, -14], [4, -5], [7, -3], [7, 0]].map(([px, py]) => [px * u, py * u]), { fill: "#e8d8b0", stroke: "#8a6a30", width: 1.6, a });
      S.dot(0, -31.4 * u, 2 * u, "#e8d8b0", a); S.line(-u, -25 * u, 2.4 * u, -20 * u, "#8a6a30", 1.6, a);
    });
    return t => {
      const board = out(P(t, 0, .6)), a = board * (1 - P(t, 3.1, 3.5)), cx = (ex + hx) / 2 - 8 * u;
      for (let row = 0; row < 3; row++) for (let col = -5; col < 6; col++) {
        const y0 = G + row * 3.4 * u - 4 * u, y1 = y0 + 3.4 * u, s0 = 1 + row * .12, s1 = 1 + (row + 1) * .12;
        if ((row + col + 10) % 2) S.poly([[cx + col * 11 * u * s0 * board, y0], [cx + (col + 1) * 11 * u * s0 * board, y0], [cx + (col + 1) * 11 * u * s1 * board, y1], [cx + col * 11 * u * s1 * board, y1]], { fill: "#e8d0a0", a: a * .45 });
      }
      const drop = back(P(t, .35, .8)), bx = hx - 26 * u;
      bishop(bx, lerp(-10 * u, G, Math.min(1, drop)), P(t, .35, .5) * a);
      const ray = show(t, 2.05, 2.8, .15);
      S.line(bx, G - 24 * u, ex - 34 * u, G - 24 * u + (bx - ex + 34 * u) * .42, "#ffe890", 3 * u, ray * .5);
      S.line(bx, G - 24 * u, ex, S.chest(), "#fff8d8", 2.4, ray);
      const roll = inn(P(t, 1.05, 1.6)), k = t - 1.6;
      rook(lerp(hx - 6 * u, ex + 14 * u, roll), G, 1.1, P(t, .8, 1) * a);
      rook(lerp(ex - 54 * u, ex - 14 * u, roll), G, 1.1, P(t, .8, 1) * a);
      if (roll > 0 && roll < 1) for (let i = 0; i < 5; i++) S.line(lerp(hx, ex + 26 * u, roll) + i * 3 * u, G - (6 + i * 4) * u, lerp(hx, ex + 26 * u, roll) + (i * 3 + 14) * u, G - (6 + i * 4) * u, "#ffe0a0", 1.4, roll * .7);
      S.dummy(ex, G, { sx: k > 0 && k < 1.2 ? .72 : 1, line: k > 0 ? "#ffe0a0" : "#e07a68", rot: -out(P(t, 2.75, 3.1)) * 1.3 * (1 - P(t, 3.3, 3.6)) });
      if (k > 0) { S.boom(k, ex, S.chest(), ["#fff0c0", "#e0b060"], { n: 30, reach: 32 }); S.wave(k, ex, "#ffe0a0", { size: 45 }); }
      const crown = P(t, 2.1, 2.45);
      if (crown > 0) {
        S.at(ex, lerp(-12 * u, S.head() - 10 * u, inn(crown)), Math.sin(t * 8) * .08, () => S.poly([[-7, 3], [-8, -5], [-4, -1], [0, -8], [4, -1], [8, -5], [7, 3]].map(([x, y]) => [x * u, y * u]), { fill: "#ffd860", stroke: "#fff4c0", width: 1.4, a }));
        S.boom(t - 2.45, ex, S.head() - 8 * u, ["#ffd860", "#fff"], { n: 20, reach: 22 });
        S.text("МАТ", ex - 30 * u, 20 * u, 11 * u, "#ffe8a0", show(t, 2.5, 3.4, .15));
      }
    };
  }],

  /* пензель малює кільце фарби й бере ворога в раму */
  "Violet": ["Abstract Landscape + Still Life", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S, inks = ["#a060ff", "#ff60b0", "#50c8ff", "#ffd050"];
    S.art([{ rotate: "0deg", translate: "0 0" }, { rotate: "-6deg", translate: "-14px -4px", offset: .2 }, { rotate: "5deg", translate: "6px 2px", offset: .4 }, { rotate: "-4deg", translate: "-8px -2px", offset: .55 }, { rotate: "0deg", translate: "0 0" }], 0, 2.4);
    S.shake(2.5, 9, .3);
    return t => {
      const a = 1 - P(t, 3.1, 3.5), cy = S.chest();
      const frame = back(P(t, 2.05, 2.45)), k = t - 2.45;
      const stroke = (i, from, to) => {
        const p = io(P(t, from, to)), pts = [], rx = (30 + i * 4.5) * u, ry = (26 + i * 3.4) * u, start = -.5 + i * 1.7;
        for (let q = 0; q <= p + .001; q += .025) { const ang = start + q * 5.6; pts.push([ex + Math.cos(ang) * rx + Math.sin(q * 23 + i) * u, cy + Math.sin(ang) * ry + Math.cos(q * 19 + i) * u]); }
        S.poly(pts, { stroke: inks[i], width: 4.4 * u, a: a * .85, open: true });
        S.poly(pts, { stroke: "#ffffff", width: .8 * u, a: a * .4, open: true });
        const last = pts[pts.length - 1];
        if (p > 0 && p < 1 && last) S.at(last[0], last[1], -.7, () => { S.poly([[0, 0], [3 * u, -6 * u], [-3 * u, -6 * u]], { fill: inks[i] }); S.line(0, -6 * u, 0, -22 * u, "#c89858", 2.6 * u); S.line(-2.4 * u, -7 * u, 2.4 * u, -7 * u, "#e8e8f0", 3 * u); });
        if (p > .5) for (let j = 0; j < 3; j++) { const [x, y] = pts[Math.floor(hash(i * 3 + j) * (pts.length - 1))], run = out(P(t, to + j * .1, to + 1 + j * .1)); S.line(x, y, x, y + run * (7 + hash(j + i) * 10) * u, inks[i], 1.6 * u, a * .8); S.dot(x, y + run * (7 + hash(j + i) * 10) * u, 1.3 * u, inks[i], a * .8); }
      };
      S.dummy(ex, G, { line: k > 0 ? "#f0e0ff" : "#e07a68", fill: k > 0 ? "#6a4a8ae6" : "#2a100dd9" });
      [[0, .15, .85], [1, .5, 1.2], [2, .85, 1.55], [3, 1.2, 1.9]].forEach(([i, from, to]) => stroke(i, from, to));
      for (let i = 0; i < 16; i++) { const at = .3 + i * .1, q = t - at; if (q > 0) S.dot(ex + (hash(i) - .5) * 96 * u, cy + (hash(i + 1) - .6) * 70 * u, (1.4 + hash(i + 2) * 3.4) * u * out(P(q, 0, .15)), inks[i % 4], a * .8); }
      if (frame > 0) {
        const fw = 26 * u * (2 - frame), fh = 31 * u * (2 - frame), fy = G - 24 * u;
        for (const [grow, color, width] of [[0, "#c8a050", 4.6 * u], [2.6, "#ffe8a0", 1.4], [-2.4, "#8a6428", 1.6]]) S.poly([[ex - fw - grow * u, fy - fh - grow * u], [ex + fw + grow * u, fy - fh - grow * u], [ex + fw + grow * u, fy + fh + grow * u], [ex - fw - grow * u, fy + fh + grow * u]], { stroke: color, width, a });
        if (k > 0) { S.tint("#fff", .45 * (1 - P(k, 0, .2))); S.boom(k, ex, cy, inks, { n: 36, reach: 46, size: 2.8 }); S.text("натюрморт", ex, fy + fh + 6 * u, 6 * u, "#ffe8a0", show(t, 2.6, 3.5, .15)); }
      }
    };
  }],

  /* саквояж розкривається, з нього рвуться жахи; шприци */
  "Nurse Harrow": ["Lurking Terrors + Healing Needles", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S, bag = [hx - 18 * u, G];
    S.art([{ translate: "0 0", filter: "brightness(1)" }, { translate: "-6px 3px", offset: .2 }, { filter: "brightness(.75) drop-shadow(0 0 22px #60e8b0)", offset: .45 }, { filter: "brightness(.75) drop-shadow(0 0 22px #60e8b0)", offset: .65 }, { translate: "0 0", filter: "brightness(1)" }], 0, 3);
    S.shake(1, 10, .3); S.shake(1.45, 8, .8);
    return t => {
      const open = back(P(t, .35, .8)), burst = out(P(t, .9, 1.45)) * (1 - inn(P(t, 2.35, 2.8))), a = 1 - P(t, 3.1, 3.5);
      S.tint("#001410", .55 * show(t, .7, 2.9, .35));
      const hit = P(t, 1.3, 1.5) * (1 - P(t, 2.4, 2.6));
      S.dummy(ex - hit * 4 * u, G, { rot: hit * Math.sin(t * 27) * .1 - hit * .2, line: hit > .5 ? "#80ffc0" : "#e07a68" });
      if (burst > 0) for (let i = 0; i < 6; i++) {
        const endX = ex + (hash(i) - .6) * 30 * u, endY = 16 * u + i * 12 * u, pts = [];
        for (let q = 0; q <= burst + .001; q += .05) pts.push([lerp(bag[0], endX, q), lerp(bag[1] - 14 * u, endY, q) + Math.sin(q * 8 - t * 9 + i * 2) * 8 * u * q - Math.sin(q * Math.PI) * 22 * u]);
        S.poly(pts, { stroke: "#06100e", width: 4.6 * u, open: true });
        S.poly(pts, { stroke: "#3a9878", width: 1.3, a: .9, open: true });
        const [x, y] = pts[pts.length - 1] || bag;
        const blink = (t * 1.7 + hash(i + 3)) % 1 > .9 ? .2 : 1;
        S.light(x, y, 8 * u, "#60ffb0bb", burst);
        S.oval(x, y, 3.8 * u, 2.6 * u * blink, "#d8ffe8", 1.6, burst); S.dot(x - u, y, 1.2 * u * blink, "#ff3050", burst);
        if (i % 2 === 0) for (let j = 0; j < 5; j++) S.poly([[x - 6 * u + j * 2.4 * u, y + 4 * u], [x - 5 * u + j * 2.4 * u, y + 7 * u], [x - 4 * u + j * 2.4 * u, y + 4 * u]], { fill: "#f0f8f0", a: burst });
      }
      S.at(bag[0], bag[1], 0, () => {
        const drop = inn(P(t, 0, .3));
        const y = -(1 - drop) * 70 * u;
        S.poly([[-13 * u, y], [-11 * u, y - 14 * u], [11 * u, y - 14 * u], [13 * u, y]], { fill: "#2a1814", stroke: "#c8a878", width: 2, a });
        S.line(-u * 4, y - 7 * u, 4 * u, y - 7 * u, "#e84858", 2 * u, a); S.line(0, y - 11 * u, 0, y - 3 * u, "#e84858", 2 * u, a);
        for (const s of [-1, 1]) S.at(s * 11 * u, y - 14 * u, s * open * 2.1, () => S.poly([[0, 0], [-s * 11 * u, 0], [-s * 9 * u, -4 * u], [-s * u, -3 * u]], { fill: "#3a241c", stroke: "#c8a878", width: 1.6, a }));
      });
      if (burst > .1) S.light(bag[0], G - 14 * u, 22 * u, "#60ffb0aa", burst);
      for (let i = 0; i < 4; i++) {
        const t0 = 2.3 + i * .14, p = P(t, t0, t0 + .28);
        if (p > 0 && p < 1) { const x = lerp(hx - 8 * u, ex, p), y = lerp(20 * u + i * 6 * u, S.chest(), p), ang = Math.atan2(S.chest() - 20 * u - i * 6 * u, ex - hx + 8 * u); S.at(x, y, ang, () => { S.poly([[-8 * u, -1.8 * u], [2 * u, -1.8 * u], [2 * u, 1.8 * u], [-8 * u, 1.8 * u]], { fill: "#d8f8ff88", stroke: "#fff", width: 1 }); S.line(2 * u, 0, 8 * u, 0, "#fff", 1); S.line(-8 * u, 0, -11 * u, 0, "#ff6878", 2); }); }
        const q = t - t0 - .28;
        if (q > 0 && q < .7) S.text("+", ex + (hash(i) - .5) * 20 * u, S.chest() - q * 34 * u, 10 * u, "#80ffa8", 1 - q / .7);
      }
    };
  }],

  /* розсипає крихти, і зграя голубів пікірує на ворога */
  "Baba": ["Feed The Birds", S => {
    const { u, G, w, hx, hy, ex, P, out, inn, io, back, lerp, show, hash } = S;
    S.art([{ translate: "0 0", rotate: "0deg" }, { translate: "8px 0", rotate: "5deg", offset: .1 }, { translate: "-12px 0", rotate: "-6deg", offset: .18 }, { translate: "0 0", rotate: "0deg", offset: .28 }, { translate: "0 -6px", rotate: "3deg", offset: .5 }, { translate: "0 0", rotate: "0deg" }], 0, 3.2);
    [1.6, 1.85, 2.1, 2.35].forEach(at => S.shake(at, 7, .22));
    const pigeon = (x, y, s, flap, rot, a, face) => S.at(x, y, rot, () => {
      const z = u * s, map = list => list.map(([px, py]) => [px * z, py * z]);
      S.poly(map([[-7, 0], [-4, -3], [3, -2.4], [8, -1], [13, -3], [12, 1], [6, 2.6], [-3, 2.8]]), { fill: "#7c88a8", stroke: "#eef0ff", width: 1.2, a });
      S.poly(map([[-2, -2], [0, -7 - flap * 5], [5, -9 - flap * 6], [8, -4 - flap * 4], [4, -1]]), { fill: "#b8c4e0", stroke: "#eef0ff", width: 1.2, a });
      S.dot(-7 * z, -2.4 * z, 2.6 * z, "#9aa6c8", a);
      S.dot(-8 * z, -3 * z, .7 * z, "#ff7020", a);
      S.poly(map([[-9.4, -3], [-13, -1.6], [-9.4, -1]]), { fill: "#ffb040", a });
    }, face, 1);
    return t => {
      const a = 1 - P(t, 3.15, 3.55);
      for (let i = 0; i < 40; i++) {
        const t0 = .3 + hash(i) * .35, p = P(t, t0, t0 + .6);
        if (p <= 0) continue;
        const tx = ex + (hash(i + 2) - .5) * 44 * u, x = lerp(hx - 12 * u, tx, p), y = lerp(hy, G - hash(i + 3) * 2 * u, p * p) - Math.sin(p * Math.PI) * (14 + hash(i + 4) * 18) * u;
        const eaten = P(t, 1.7 + hash(i + 5) * .8, 1.75 + hash(i + 5) * .8);
        S.at(x, y, p * 8 + i, () => S.poly([[-1.5 * u, -u], [1.2 * u, -1.3 * u], [1.6 * u, .9 * u], [-u, 1.2 * u]], { fill: i % 2 ? "#e8c070" : "#c89048", a: (1 - eaten) * a }));
      }
      const mobbed = show(t, 1.55, 2.75, .15);
      S.dummy(ex + mobbed * Math.sin(t * 31) * 2.4 * u, G, { rot: mobbed * Math.sin(t * 19) * .13 - out(P(t, 2.7, 3.1)) * 1.35 * (1 - P(t, 3.3, 3.6)), line: mobbed > .5 ? "#fff" : "#e07a68" });
      for (let i = 0; i < 12; i++) {
        const t0 = .9 + i * .08, down = P(t, t0, t0 + .65);
        if (down <= 0) continue;
        const sx = S.w * (.2 + hash(i + 12) * .7), sy = -14 * u;
        const tx = ex + ((i % 6) - 2.5) * 15 * u + (hash(i + 13) - .5) * 6 * u, ty = G - (i < 6 ? 3 : 24 + hash(i + 14) * 18) * u;
        const leave = inn(P(t, 2.75 + hash(i) * .2, 3.5)), peck = down >= 1 ? Math.max(0, Math.sin(t * 17 + i)) : 0;
        const x = lerp(sx, tx, out(down)) + leave * (hash(i + 15) - .5) * 180 * u;
        const y = lerp(sy, ty, io(down)) + peck * 3 * u - leave * 90 * u;
        const right = down < 1 ? tx > sx : tx < ex;
        pigeon(x, y, .8 + hash(i + 16) * .3, Math.sin(t * (down < 1 || leave > 0 ? 22 : 9) + i), down < 1 ? (right ? .4 : -.4) : peck * (right ? .3 : -.3), a, right ? -1 : 1);
        if (i % 3 === 0) { const q = t - t0 - .65; if (q > 0 && q < 1) S.at(tx + q * 10 * u * (i % 2 ? 1 : -1), ty + q * q * 30 * u, q * 6, () => S.oval(0, 0, 3 * u, u, "#d8dcf0", 1.5, 1 - q)); }
      }
    };
  }],
};
