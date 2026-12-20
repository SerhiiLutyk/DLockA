"use strict";
/* Кіно: елементи перелітають між екранами, афіші проявляються крізь тліючий дим,
   карти нахиляються за курсором і переливаються фольгою.
   Кожен ефект живе частку секунди або лише під курсором: у спокої нічого не малюється. */

const Cine = (() => {
  const still = () => calm.matches || document.hidden;
  const root = document.documentElement;

  /* ---------- переходи між екранами ---------- */

  let running = null;
  const onScreen = el => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight;
  };

  /* shared: [назва, елемент зараз, () => елемент після] - такий елемент перелітає з місця на місце */
  function swap(kind, draw, shared = [], way = 1) {
    if (!document.startViewTransition || still()) return draw();
    running?.skipTransition();
    const flying = shared.filter(([, from]) => from && onScreen(from));
    root.dataset.vt = kind;
    root.style.setProperty("--way", way);
    for (const [name, from] of flying) from.style.viewTransitionName = name;
    const landed = [];
    let drawn = false;
    const apply = () => {
      if (drawn) return;
      drawn = true;
      for (const [, from] of flying) from.style.viewTransitionName = "";
      draw();
      for (const [name, , to] of flying) {
        const el = to();
        // приземлений елемент уже на місці: його власна поява зайва (і почала б з прозорого)
        if (el) { el.style.viewTransitionName = name; el.classList.add("landed"); landed.push(el); }
      }
    };
    const transition = running = document.startViewTransition(apply);
    // вікно не малює кадрів - екран однаково має змінитися, без переходу
    setTimeout(() => { if (!drawn) { transition.skipTransition(); apply(); } }, 400);
    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});
    transition.finished.finally(() => {
      for (const el of landed) el.style.viewTransitionName = "";
      if (running === transition) { running = null; delete root.dataset.vt; }
    });
  }

  /* ---------- проявлення крізь дим ---------- */

  const VERTEX = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }";
  const SMOKE = `precision highp float;
    uniform vec2 res; uniform float t; uniform vec3 tint; uniform vec2 from;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
    float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return v; }
    void main(){
      vec2 uv = gl_FragCoord.xy / res; float aspect = res.x / res.y;
      vec2 q = vec2(uv.x * aspect, uv.y) * 2.4;
      vec2 warp = vec2(fbm(q + t * 1.2), fbm(q + vec2(5.2, 1.3) - t * 0.8));
      float smoke = fbm(q + warp * 1.8 - vec2(0.0, t * 1.4));
      float far = distance(vec2(uv.x * aspect, uv.y), vec2(from.x * aspect, from.y)) / max(aspect, 1.0);
      /* край тління розходиться від точки from, рваний від шуму */
      float d = smoke * 0.85 + far * 0.8 - (t * 1.75 - 0.08);
      float fade = 1.0 - smoothstep(0.78, 1.0, t);
      float cover = smoothstep(-0.012, 0.05, d) * fade;
      float glow = exp(-abs(d) * 17.0) * fade;
      float core = exp(-abs(d) * 75.0) * fade;
      vec3 ink = mix(vec3(0.016, 0.035, 0.032), tint * 0.3, smoothstep(0.38, 0.8, warp.x) * smoothstep(0.0, 0.5, smoke));
      vec2 cell = floor(gl_FragCoord.xy / 2.0 + vec2(warp.x * 9.0, -t * 90.0));
      float ember = step(0.987, hash(cell)) * smoothstep(0.26, 0.02, d) * step(0.0, d) * fade;
      vec3 color = ink * cover + tint * glow * 1.15 + vec3(1.0, 0.9, 0.68) * core + vec3(1.0, 0.72, 0.34) * ember;
      gl_FragColor = vec4(color, clamp(cover + glow * 0.75 + core + ember, 0.0, 1.0));
    }`;

  let gl = null, canvas = null, at = {}, frame = 0, turn = 0, broken = false;

  function ignite() {
    canvas = document.createElement("canvas");
    canvas.className = "burn";
    gl = canvas.getContext("webgl", { antialias: false });
    if (!gl) return false;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, SMOKE]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    at = Object.fromEntries(["res", "t", "tint", "from"].map(n => [n, gl.getUniformLocation(program, n)]));
    return true;
  }

  /* box проявляється з диму; from - звідки починає тліти (частки ширини й висоти, знизу вгору) */
  function burn(box, { color, from = [.72, .45], time = 1250 } = {}) {
    if (!box || broken || still() || ["match", "return", "fly"].includes(root.dataset.vt)) return;
    if (!gl && !ignite()) { broken = true; return; }
    const width = box.clientWidth, height = box.clientHeight;
    if (!width || !height || gl.isContextLost()) return;
    const scale = Math.min(.7, 700 / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    const rgb = color || getComputedStyle(box).getPropertyValue("--hc").match(/\d+/g)?.map(Number) || [216, 178, 94];
    gl.uniform2f(at.res, canvas.width, canvas.height);
    gl.uniform3f(at.tint, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
    gl.uniform2f(at.from, from[0], from[1]);
    box.append(canvas);
    const mine = ++turn, started = performance.now();
    cancelAnimationFrame(frame);
    const step = now => {
      if (mine !== turn) return;
      const k = Math.min(1, Math.max(0, (now - started) / time));
      gl.uniform1f(at.t, k * .55 + k * k * (3 - 2 * k) * .45);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (k < 1 && box.isConnected) frame = requestAnimationFrame(step);
      else canvas.remove();
    };
    step(started);
    // якщо кадри перестали малюватись, дим не повинен лишитись поверх вмісту
    setTimeout(() => { if (mine === turn) canvas.remove(); }, time + 400);
  }

  /* ---------- карти, панелі й афіші під курсором ---------- */

  let pending = 0, point = null, card = null, poster = null;

  function dropCard() {
    card?.classList.remove("held");
    for (const name of ["--rx", "--ry", "--cx", "--cy"]) card?.style.removeProperty(name);
    card = null;
  }
  function dropPoster() {
    for (const name of ["--px", "--py", "--gx", "--gy"]) poster?.style.removeProperty(name);
    poster = null;
  }
  const where = el => {
    const r = el.getBoundingClientRect();
    return { x: point.clientX - r.left, y: point.clientY - r.top, w: r.width, h: r.height };
  };

  function follow() {
    pending = 0;
    const target = point.target;
    if (!target.closest) return;
    const nextCard = target.closest(".tarot");
    if (card !== nextCard) dropCard();
    card = nextCard;
    if (card) {
      const p = where(card), x = p.x / p.w, y = p.y / p.h;
      card.classList.add("held");
      card.style.setProperty("--ry", (x - .5) * 28 + "deg");
      card.style.setProperty("--rx", (.5 - y) * 22 + "deg");
      card.style.setProperty("--cx", x * 100 + "%");
      card.style.setProperty("--cy", y * 100 + "%");
    }
    const panel = target.closest(".panel,.stat");
    if (panel) {
      const p = where(panel);
      panel.style.setProperty("--sx", p.x + "px");
      panel.style.setProperty("--sy", p.y + "px");
    }
    const nextPoster = target.closest(".poster");
    if (poster !== nextPoster) dropPoster();
    poster = nextPoster;
    if (poster) {
      const p = where(poster);
      poster.style.setProperty("--px", (p.x / p.w * 2 - 1).toFixed(3));
      poster.style.setProperty("--py", (p.y / p.h * 2 - 1).toFixed(3));
      poster.style.setProperty("--gx", p.x + "px");
      poster.style.setProperty("--gy", p.y + "px");
    }
  }

  document.addEventListener("pointermove", e => {
    if (calm.matches) return;
    point = e;
    pending ||= requestAnimationFrame(follow);
  });
  document.documentElement.addEventListener("pointerleave", () => { dropCard(); dropPoster(); });

  return { swap, burn };
})();
