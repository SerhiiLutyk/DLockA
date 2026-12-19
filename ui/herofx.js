"use strict";
/* Сцени героїв: кожен розігрує на своїй афіші власну здібність (замах, удар, слід).
   Один прохід на полотні розміром з афішу, після чого полотно прибирається.
   Клік по афіші повторює. Самі сцени - у scenes.js. */

const HeroFx = (() => {
  const TAU = Math.PI * 2;
  const LENGTH = 3.6;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  /* частка проміжку [a, b], що вже минула */
  const P = (t, a, b) => clamp((t - a) / (b - a));
  const out = k => 1 - (1 - k) ** 3;
  const inn = k => k ** 3;
  const io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
  /* видно від a до b з м'якими краями */
  const show = (t, a, b, soft = .18) => Math.min(P(t, a, a + soft), 1 - P(t, b - soft, b));
  /* те саме «випадкове» число для того самого номера: кадр залежить лише від часу */
  const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

  const BASE_SHADOW = "drop-shadow(-14px 8px 24px #000b)";

  function stage(c, w, h, box) {
    const anims = [];
    const art = box.querySelector(".poster-art");
    const S = {
      c, w, h, TAU,
      G: h * .9,        // земля
      u: h / 100,       // одиниця розміру
      hx: w * .79, hy: h * .5,   // звідки герой кидає здібність
      ex: w * .55,      // де стоїть ворог
      clamp, lerp, P, out, inn, io, back, show, hash,

      /* --- анімація самого арту героя: складається з тією, що вже є --- */
      art(frames, at, dur, easing = "ease-in-out") {
        if (art) anims.push(art.animate(frames, { delay: at * 1000, duration: dur * 1000, easing }));
      },
      glowArt(color, at, dur) {
        const lit = `drop-shadow(0 0 22px ${color}) brightness(1.35)`;
        S.art([{ filter: BASE_SHADOW }, { filter: lit, offset: .5 }, { filter: BASE_SHADOW }], at, dur);
      },
      shake(at, power = 9, dur = .4) {
        const frames = Array.from({ length: 9 }, (_, i) => ({ translate: i && i < 8 ? `${(hash(i) - .5) * power * 2}px ${(hash(i + 9) - .5) * power}px` : "0 0" }));
        anims.push(box.animate(frames, { delay: at * 1000, duration: dur * 1000 }));
      },
      cancel() { anims.forEach(a => a.cancel()); },

      /* --- примітиви --- */
      line(x1, y1, x2, y2, color, width = 2, a = 1) {
        if (a <= 0) return;
        c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = width;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.globalAlpha = 1;
      },
      poly(pts, { fill, stroke, width = 2, a = 1, open = false } = {}) {
        if (a <= 0 || pts.length < 2) return;
        c.globalAlpha = a; c.beginPath();
        pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
        if (!open) c.closePath();
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.stroke(); }
        c.globalAlpha = 1;
      },
      dot(x, y, r, color, a = 1) {
        if (a <= 0 || r <= 0) return;
        c.globalAlpha = a; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha = 1;
      },
      oval(x, y, rx, ry, color, width = 2, a = 1, from = 0, to = TAU) {
        if (a <= 0 || rx <= 0 || ry <= 0) return;
        c.globalAlpha = a; c.strokeStyle = color; c.lineWidth = width;
        c.beginPath(); c.ellipse(x, y, rx, ry, 0, from, to); c.stroke(); c.globalAlpha = 1;
      },
      /* м'яке сяйво без дорогого shadowBlur */
      light(x, y, r, color, a = 1) {
        if (a <= 0 || r <= 0) return;
        const g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + "00");
        c.globalAlpha = a; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
      },
      tint(color, a) {
        if (a <= 0) return;
        c.globalAlpha = a; c.fillStyle = color; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
      },
      at(x, y, rot, fn, sx = 1, sy = sx) {
        c.save(); c.translate(x, y); c.rotate(rot); c.scale(sx, sy); fn(); c.restore();
      },
      /* уламки від удару; k - секунди після нього */
      boom(k, x, y, colors, { n = 26, reach = 30, fall = 40, size = 1.6, life = .8, seed = 1, up = 0 } = {}) {
        if (k <= 0 || k >= life) return;
        const p = k / life, u = S.u;
        for (let i = 0; i < n; i++) {
          const a = hash(i + seed) * TAU, v = (.35 + hash(i * 3 + seed)) * reach * u;
          const px = x + Math.cos(a) * v * out(p), py = y + Math.sin(a) * v * out(p) * .8 + fall * u * p * p - up * u * p;
          S.line(px, py, px - Math.cos(a) * v * .16 * (1 - p), py - Math.sin(a) * v * .13 * (1 - p), colors[i % colors.length], size * u * (1 - p) + .5, 1 - p * p);
        }
      },
      /* ударна хвиля по землі */
      wave(k, x, color, { size = 45, y = null, life = .8, width = 1.6 } = {}) {
        if (k <= 0 || k >= life) return;
        const p = out(k / life);
        S.oval(x, y ?? S.G, p * size * S.u, p * size * S.u * .22, color, width * S.u * (1 - k / life) + .5, 1 - k / life);
      },
      bolt(x1, y1, x2, y2, seed, color, width = 2, a = 1, rough = 5) {
        const pts = [], n = 9, len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
        for (let i = 0; i <= n; i++) {
          const k = i / n, off = i && i < n ? (hash(seed * 31 + i) - .5) * rough * S.u * 2 : 0;
          pts.push([lerp(x1, x2, k) + nx * off, lerp(y1, y2, k) + ny * off]);
        }
        S.poly(pts, { stroke: color, width: width * 2.6, a: a * .35, open: true });
        S.poly(pts, { stroke: "#ffffff", width: width * .8, a, open: true });
      },
      /* манекен ворога: ноги в точці (x, y) */
      dummy(x, y = S.G, { s = 1, rot = 0, a = 1, line = "#e07a68", fill = "#2a100dd9", sx = 1, sy = 1 } = {}) {
        if (a <= 0) return;
        const H = h * .42 * s;
        S.at(x, y, rot, () => {
          const style = { fill, stroke: line, width: 1.8, a };
          S.poly([[-.15, 0], [-.11, -.4], [.11, -.4], [.15, 0], [.06, 0], [0, -.27], [-.06, 0]].map(([px, py]) => [px * H, py * H]), style);
          S.poly([[-.17, -.4], [-.24, -.72], [-.09, -.76], [.09, -.76], [.24, -.72], [.17, -.4]].map(([px, py]) => [px * H, py * H]), style);
          c.globalAlpha = a; c.fillStyle = fill; c.strokeStyle = line; c.lineWidth = 1.8;
          c.beginPath(); c.arc(0, -.88 * H, .12 * H, 0, TAU); c.fill(); c.stroke(); c.globalAlpha = 1;
        }, sx, sy);
      },
      chest: (y = S.G, s = 1) => y - h * .42 * s * .56,
      head: (y = S.G, s = 1) => y - h * .42 * s * .88,
      /* зірочки оглушення */
      dizzy(t, x, y, a = 1, color = "#ffd870") {
        for (let i = 0; i < 4; i++) {
          const q = t * 5 + i * TAU / 4;
          S.star(x + Math.cos(q) * S.u * 9, y + Math.sin(q) * S.u * 3, S.u * 2.6, color, a);
        }
      },
      star(x, y, r, color, a = 1, points = 4, inner = .3) {
        S.poly(Array.from({ length: points * 2 }, (_, i) => {
          const q = i * Math.PI / points - Math.PI / 2, d = i % 2 ? r * inner : r;
          return [x + Math.cos(q) * d, y + Math.sin(q) * d];
        }), { fill: color, a });
      },
      text(str, x, y, size, color, a = 1, align = "center") {
        if (a <= 0) return;
        c.globalAlpha = a; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle";
        c.font = `600 ${size}px Oswald, "Segoe UI", sans-serif`; c.fillText(str, x, y); c.globalAlpha = 1;
      },
      bar(x, y, frac, color, a = 1) {
        const bw = S.u * 24, bh = S.u * 3.6;
        S.poly([[x - bw / 2, y], [x + bw / 2, y], [x + bw / 2, y + bh], [x - bw / 2, y + bh]], { fill: "#000c", stroke: "#fff5", width: 1, a });
        if (frac > 0) S.poly([[x - bw / 2, y], [x - bw / 2 + bw * frac, y], [x - bw / 2 + bw * frac, y + bh], [x - bw / 2, y + bh]], { fill: color, a });
      },
    };
    return S;
  }

  const running = new WeakMap();

  function play(box, name) {
    const scene = HERO_SCENES[name];
    if (!box || !scene || calm.matches || document.hidden) return false;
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
    const S = stage(c, w, h, box);
    const draw = scene[1](S);
    let frame = 0, start = 0;
    const stop = () => { cancelAnimationFrame(frame); canvas.remove(); S.cancel(); running.delete(box); };
    const tick = now => {
      start ||= now;
      const t = (now - start) / 1000;
      if (t > LENGTH || !canvas.isConnected) return stop();
      c.clearRect(0, 0, w, h);
      c.lineCap = c.lineJoin = "round";
      draw(t);
      /* назва здібності, щоб було ясно, що саме відбувається */
      S.text(scene[0].toUpperCase(), w - 16, h - 16, 13, "#f4d99a", show(t, .15, LENGTH - .1, .35) * .9, "right");
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    running.set(box, stop);
    return true;
  }

  /* афіша щойно з'явилась: дати порталу долетіти й запустити сцену */
  function enter(name, wait = 800) {
    const box = $("#main .poster");
    setTimeout(() => { if (box?.isConnected) play(box, name); }, wait);
  }

  document.addEventListener("click", e => {
    const box = e.target.closest?.(".poster");
    if (box && !e.target.closest("button,a")) play(box, box.dataset.hero);
  });

  return { play, enter, LENGTH, has: name => name in HERO_SCENES, names: () => Object.keys(HERO_SCENES) };
})();
