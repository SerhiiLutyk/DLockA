/* Набір ефектів для 3D-афіші: м'які частинки, стрічки енергії, щити, предмети.
   Координати сцени: x = 0 по центру героя (ліворуч - від'ємні), y від 0 (низ афіші) до 100 (верх),
   z > 0 - ближче до глядача. Усе залежить лише від часу t, тож будь-який кадр можна відтворити. */

import * as THREE from "./vendor/three.module.min.js";

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const P = (t, a, b) => clamp((t - a) / (b - a));
export const out = k => 1 - (1 - k) ** 3;
export const inn = k => k ** 3;
export const io = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
export const back = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
export const show = (t, a, b, soft = .25) => Math.min(P(t, a, a + soft), 1 - P(t, b - soft, b));
export const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export { THREE };

/* ---------- текстури, намальовані один раз ---------- */

const textures = new Map();
function canvasTexture(key, w, h, paint, space = THREE.NoColorSpace) {
  if (!textures.has(key)) {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext("2d"), w, h);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = space;
    texture.anisotropy = 4;
    textures.set(key, texture);
  }
  return textures.get(key);
}

function radial(c, x, y, r, stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

const poly = (c, pts, fill = "#fff") => {
  c.fillStyle = fill; c.beginPath();
  pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath(); c.fill();
};

const PAINT = {
  glow: c => radial(c, 64, 64, 64, [[0, 1], [.2, .6], [.45, .2], [.75, .05], [1, 0]]),
  core: c => radial(c, 64, 64, 64, [[0, 1], [.3, .95], [.48, .35], [.7, .08], [1, 0]]),
  smoke: c => {
    for (let i = 0; i < 70; i++) {
      const a = hash(i) * TAU, d = hash(i + 9) * 38;
      radial(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 10 + hash(i + 3) * 18, [[0, .2], [.6, .09], [1, 0]]);
    }
  },
  flame: c => {
    for (let i = 0; i < 90; i++) {
      const k = hash(i), y = 100 - k * 82, spread = (1 - k) ** .7 * 24;
      radial(c, 64 + (hash(i + 5) - .5) * 2 * spread, y, 6 + (1 - k) * 16, [[0, .22], [.55, .09], [1, 0]]);
    }
    radial(c, 64, 92, 28, [[0, .8], [.5, .3], [1, 0]]);
  },
  spark: c => { c.translate(64, 64); c.scale(1, .12); radial(c, 0, 0, 64, [[0, 1], [.35, .7], [1, 0]]); },
  star: c => {
    c.translate(64, 64);
    for (const [sx, sy] of [[1, .045], [.045, 1]]) { c.save(); c.scale(sx, sy); radial(c, 0, 0, 62, [[0, 1], [.5, .4], [1, 0]]); c.restore(); }
    radial(c, 0, 0, 20, [[0, 1], [.4, .5], [1, 0]]);
  },
  drop: c => {
    radial(c, 64, 64, 56, [[0, .9], [.7, .85], [.82, .5], [1, 0]]);
    c.globalCompositeOperation = "destination-out"; radial(c, 76, 80, 40, [[0, .45], [1, 0]]);
    c.globalCompositeOperation = "source-over"; radial(c, 46, 42, 16, [[0, 1], [1, 0]]);
  },
  leaf: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(6, 64);
    c.bezierCurveTo(36, 14, 92, 22, 122, 64); c.bezierCurveTo(92, 106, 36, 114, 6, 64); c.fill();
    c.strokeStyle = "rgba(90,90,90,.75)"; c.lineWidth = 3; c.beginPath(); c.moveTo(12, 64); c.lineTo(112, 64);
    for (let x = 34; x < 100; x += 18) { c.moveTo(x, 64); c.lineTo(x + 14, 42); c.moveTo(x, 64); c.lineTo(x + 14, 86); }
    c.stroke();
  },
  petal: c => {
    const g = c.createLinearGradient(8, 64, 120, 64);
    g.addColorStop(0, "#fff"); g.addColorStop(1, "rgba(255,255,255,.65)");
    c.fillStyle = g; c.beginPath(); c.moveTo(8, 64);
    c.bezierCurveTo(30, 22, 96, 20, 118, 48); c.lineTo(100, 64); c.lineTo(118, 80); c.bezierCurveTo(96, 108, 30, 106, 8, 64); c.fill();
  },
  feather: c => {
    c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 2.2;
    for (let i = 0; i < 30; i++) {
      const x = 18 + i * 3.1, len = Math.sin((i + 3) / 34 * Math.PI) * 30;
      c.beginPath(); c.moveTo(x, 64); c.quadraticCurveTo(x + 8, 64 - len * .7, x + 16, 64 - len);
      c.moveTo(x, 64); c.quadraticCurveTo(x + 8, 64 + len * .7, x + 16, 64 + len); c.stroke();
    }
    c.lineWidth = 4; c.beginPath(); c.moveTo(6, 64); c.lineTo(122, 64); c.stroke();
  },
  bat: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(64, 50); c.lineTo(70, 40); c.lineTo(74, 54);
    c.bezierCurveTo(92, 34, 112, 30, 126, 44); c.bezierCurveTo(112, 50, 108, 62, 108, 76);
    c.quadraticCurveTo(98, 64, 90, 78); c.quadraticCurveTo(84, 68, 74, 80); c.quadraticCurveTo(68, 70, 64, 86);
    c.quadraticCurveTo(60, 70, 54, 80); c.quadraticCurveTo(44, 68, 38, 78); c.quadraticCurveTo(30, 64, 20, 76);
    c.bezierCurveTo(20, 62, 16, 50, 2, 44); c.bezierCurveTo(16, 30, 36, 34, 54, 54); c.lineTo(58, 40); c.closePath(); c.fill();
  },
  bird: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(20, 66);
    c.quadraticCurveTo(30, 54, 46, 60); c.bezierCurveTo(52, 34, 72, 14, 108, 8);
    for (const [x, y] of [[96, 22], [112, 22], [94, 34], [108, 38], [86, 46], [96, 52], [78, 62]]) c.lineTo(x, y);
    c.bezierCurveTo(92, 66, 108, 66, 126, 58); c.lineTo(116, 74); c.lineTo(124, 84);
    c.bezierCurveTo(100, 82, 84, 86, 64, 84); c.quadraticCurveTo(38, 84, 30, 72); c.lineTo(8, 70); c.closePath(); c.fill();
    c.fillStyle = "rgba(0,0,0,.55)"; c.beginPath(); c.arc(32, 65, 3, 0, TAU); c.fill();
  },
  wing: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(6, 74);
    c.bezierCurveTo(50, 22, 150, 6, 252, 26);
    for (const [x, y, cx, cy] of [[222, 52, 236, 46], [200, 72, 214, 68], [168, 88, 184, 86], [132, 98, 150, 98], [96, 102, 114, 104], [58, 100, 76, 106], [6, 74, 28, 100]]) { c.quadraticCurveTo(cx, cy, x, y); }
    c.fill();
    c.strokeStyle = "rgba(0,0,0,.4)"; c.lineWidth = 3;
    for (const [x, y] of [[236, 34], [216, 54], [190, 72], [156, 86], [120, 93], [84, 95]]) { c.beginPath(); c.moveTo(20, 72); c.quadraticCurveTo(x * .55, y * .55, x, y); c.stroke(); }
  },
  owl: c => {
    radial(c, 64, 64, 62, [[0, .5], [.55, .15], [1, 0]]);
    c.fillStyle = "#fff"; c.beginPath(); c.ellipse(64, 78, 22, 30, 0, 0, TAU); c.fill();
    poly(c, [[50, 100], [40, 124], [56, 112], [64, 126], [72, 112], [88, 124], [78, 100]]);
    c.beginPath(); c.arc(64, 46, 27, 0, TAU); c.fill();
    poly(c, [[40, 36], [32, 6], [56, 22]]); poly(c, [[88, 36], [96, 6], [72, 22]]);
    c.fillStyle = "rgba(0,0,0,.65)"; for (const x of [52, 76]) { c.beginPath(); c.arc(x, 45, 10.5, 0, TAU); c.fill(); }
    poly(c, [[64, 52], [58, 58], [64, 70], [70, 58]], "rgba(0,0,0,.55)");
    c.strokeStyle = "rgba(0,0,0,.3)"; c.lineWidth = 3;
    for (const y of [78, 88, 98]) for (const x of [54, 64, 74]) { c.beginPath(); c.arc(x, y - 4, 5, .2, Math.PI - .2); c.stroke(); }
  },
  skull: c => {
    radial(c, 64, 64, 62, [[0, .5], [.6, .18], [1, 0]]);
    c.fillStyle = "#fff"; c.beginPath(); c.arc(64, 54, 32, Math.PI * .82, Math.PI * 2.18);
    c.bezierCurveTo(92, 82, 84, 78, 82, 96); c.lineTo(46, 96); c.bezierCurveTo(44, 78, 36, 82, 36, 70); c.fill();
    c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000";
    for (const x of [50, 78]) { c.beginPath(); c.ellipse(x, 62, 10, 11, 0, 0, TAU); c.fill(); }
    poly(c, [[64, 70], [59, 82], [69, 82]], "#000");
    for (const x of [54, 64, 74]) c.fillRect(x - 1.5, 86, 3, 12);
  },
  flake: c => {
    c.translate(64, 64); c.strokeStyle = "#fff"; c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -54);
      c.moveTo(0, -30); c.lineTo(14, -44); c.moveTo(0, -30); c.lineTo(-14, -44); c.stroke();
    }
    radial(c, 0, 0, 22, [[0, .9], [1, 0]]);
  },
  horse: c => {
    radial(c, 128, 70, 120, [[0, .18], [1, 0]]);
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(14, 46);
    c.bezierCurveTo(26, 30, 44, 20, 62, 22); c.lineTo(66, 8); c.lineTo(72, 24);
    c.bezierCurveTo(90, 34, 96, 50, 108, 56); c.bezierCurveTo(132, 52, 160, 46, 184, 56);
    c.bezierCurveTo(206, 44, 236, 46, 252, 70); c.bezierCurveTo(228, 62, 214, 66, 204, 76);
    c.lineTo(230, 104); c.lineTo(246, 126); c.lineTo(232, 124); c.lineTo(206, 104); c.lineTo(188, 92);
    c.bezierCurveTo(166, 100, 140, 100, 122, 94); c.lineTo(108, 112); c.lineTo(78, 118); c.lineTo(76, 108); c.lineTo(100, 100);
    c.lineTo(98, 82); c.bezierCurveTo(78, 74, 72, 58, 58, 46); c.bezierCurveTo(46, 52, 32, 58, 20, 58); c.closePath(); c.fill();
    c.beginPath(); c.arc(138, 26, 10, 0, TAU); c.fill();
    poly(c, [[128, 36], [148, 36], [156, 60], [126, 60]]);
    c.strokeStyle = "#fff"; c.lineWidth = 4; c.beginPath(); c.moveTo(4, 30); c.lineTo(190, 52); c.stroke();
    poly(c, [[0, 29], [20, 26], [18, 38]]);
  },
  card: (c, w, h, suit) => {
    c.fillStyle = "#f6efe2"; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 14); c.fill();
    c.strokeStyle = "#6a3a86"; c.lineWidth = 5; c.stroke(); c.lineWidth = 1.5; c.strokeRect(12, 12, w - 24, h - 24);
    c.fillStyle = "♥♦".includes(suit) ? "#b3163c" : "#24103c"; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "84px Georgia, serif"; c.fillText(suit, w / 2, h / 2 + 4);
    c.font = "bold 26px Georgia, serif"; c.fillText("A", 25, 30); c.fillText(suit, 25, 56);
    c.translate(w, h); c.rotate(Math.PI); c.fillText("A", 25, 30); c.fillText(suit, 25, 56);
  },
  runes: c => {
    c.translate(256, 256); c.strokeStyle = "#fff"; c.fillStyle = "#fff";
    for (const [r, w] of [[248, 4], [232, 1.5], [180, 2.5], [120, 1.5]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    c.font = "34px 'Segoe UI Historic', 'Segoe UI Symbol', serif"; c.textAlign = "center"; c.textBaseline = "middle";
    for (let i = 0; i < 28; i++) { c.save(); c.rotate(i / 28 * TAU); c.fillText("ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟᚪᚫᚣᛡ"[i], 0, -206); c.restore(); }
    c.lineWidth = 2;
    for (let s = 0; s < 2; s++) { c.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3 + s / 6) * TAU; c[i ? "lineTo" : "moveTo"](Math.sin(a) * 180, -Math.cos(a) * 180); } c.stroke(); }
  },
  clock: c => {
    c.translate(256, 256); c.strokeStyle = "#fff"; c.fillStyle = "#fff";
    for (const [r, w] of [[248, 5], [228, 1.5], [150, 1.5]]) { c.lineWidth = w; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
    c.font = "40px Georgia, serif"; c.textAlign = "center"; c.textBaseline = "middle";
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => { const a = i / 12 * TAU; c.fillText(n, Math.sin(a) * 190, -Math.cos(a) * 190); });
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r = i % 5 ? 236 : 220; c.lineWidth = i % 5 ? 1.5 : 4; c.beginPath(); c.moveTo(Math.sin(a) * r, -Math.cos(a) * r); c.lineTo(Math.sin(a) * 246, -Math.cos(a) * 246); c.stroke(); }
  },
  moon: c => {
    radial(c, 128, 128, 128, [[0, .9], [.62, .85], [.66, .25], [1, 0]]);
    c.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 46; i++) {
      const a = hash(i) * TAU, d = Math.sqrt(hash(i + 4)) * 66;
      radial(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4 + hash(i + 8) ** 2 * 26, [[0, .3], [.75, .18], [1, 0]]);
    }
  },
  crest: c => {
    const g = c.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, "#6a2470"); g.addColorStop(1, "#2a0c34");
    c.fillStyle = g; c.fillRect(0, 0, 192, 256);
    c.strokeStyle = "#f4c64a"; c.lineWidth = 10; c.strokeRect(8, 8, 176, 240);
    poly(c, [[44, 150], [40, 82], [70, 112], [96, 64], [122, 112], [152, 82], [148, 150]], "#f4c64a");
    c.fillStyle = "#f4c64a"; c.fillRect(44, 160, 104, 16);
    for (const x of [40, 96, 152]) { c.beginPath(); c.arc(x, x === 96 ? 56 : 74, 9, 0, TAU); c.fill(); }
  },
  checker: c => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.12)"; c.fillRect(x * 32, y * 32, 32, 32); }
    c.globalCompositeOperation = "destination-in"; radial(c, 128, 128, 128, [[0, 1], [.55, .8], [1, 0]]);
  },
};

export function sprite(name, arg) {
  const size = { wing: [256, 128], card: [160, 224], runes: [512, 512], clock: [512, 512], moon: [256, 256], crest: [192, 256], checker: [256, 256], horse: [256, 128] }[name] || [128, 128];
  const space = name === "card" || name === "crest" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  return canvasTexture(name + (arg || ""), size[0], size[1], (c, w, h) => PAINT[name](c, w, h, arg), space);
}

/* ---------- шейдери ---------- */

const NOISE = `
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
`;

const QUAD_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/* uv від -1 до 1, функція повертає колір з прозорістю */
export const SHADERS = {
  hole: `vec4 fx(vec2 p, float t){ float r = length(p), a = atan(p.y, p.x);
    float swirl = fbm(vec2(a * 2.2 + r * 7.0 - t * 2.5, r * 5.0 - t * 1.3)) + fbm(vec2(a * 4.0 + r * 11.0 - t * 4.0, r * 9.0));
    float ring = smoothstep(0.25, 0.34, r) * smoothstep(1.0, 0.36, r);
    vec3 col = mix(uColor, uColor2, smoothstep(0.7, 1.3, swirl)) * ring * swirl * 1.3 + vec3(1.0) * smoothstep(0.04, 0.0, abs(r - 0.3));
    float core = smoothstep(0.31, 0.27, r);
    return vec4(col * (1.0 - core), max(core, clamp(ring * swirl, 0.0, 1.0))); }`,
  portal: `vec4 fx(vec2 p, float t){ float m = max(abs(p.x), abs(p.y));
    float n = fbm(p * 3.0 + vec2(0.0, -t * 1.4)) * fbm(p * 5.0 + vec2(t, t * 0.6)) * 2.4;
    float edge = smoothstep(1.0, 0.75, m);
    return vec4(mix(uColor, uColor2, n) * (0.5 + n), edge * (0.45 + n * 0.5)); }`,
  pillar: `vec4 fx(vec2 p, float t){ float core = exp(-p.x * p.x * 14.0), halo = exp(-p.x * p.x * 3.0);
    float n = fbm(vec2(p.x * 5.0, p.y * 2.0 + t * 3.0));
    float fade = smoothstep(1.0, 0.55, p.y);
    vec3 col = uColor * halo * (0.5 + n) + vec3(1.0) * core * (0.5 + n * 0.6);
    return vec4(col, clamp(halo * (0.4 + n * 0.6) + core, 0.0, 1.0) * fade); }`,
  ring: `vec4 fx(vec2 p, float t){ float r = length(p); float a = atan(p.y, p.x);
    float band = exp(-pow((r - 0.86) * 14.0, 2.0)) + exp(-pow((r - 0.78) * 5.0, 2.0)) * 0.35;
    band *= 0.75 + 0.5 * noise(vec2(a * 9.0, t * 6.0));
    return vec4(mix(uColor, vec3(1.0), 0.6 * exp(-pow((r - 0.86) * 34.0, 2.0))), clamp(band, 0.0, 1.0)); }`,
  veil: `vec4 fx(vec2 p, float t){ float n = fbm(p * 2.0 + vec2(t * 0.25, -t * 0.4));
    float fade = smoothstep(1.0, 0.15, length(p));
    return vec4(mix(uColor, uColor2, n), fade * (0.35 + n * 0.75)); }`,
  hexwall: `vec4 fx(vec2 p, float t){ vec2 q = p * vec2(5.0, 9.0); q.x += mod(floor(q.y), 2.0) * 0.5;
    vec2 g = abs(fract(q) - 0.5); float line = smoothstep(0.38, 0.5, max(g.x, g.y));
    float scan = 0.5 + 0.5 * sin(p.y * 14.0 - t * 7.0);
    float edge = smoothstep(1.0, 0.6, abs(p.x)) * smoothstep(1.0, 0.8, abs(p.y));
    return vec4(uColor * (0.6 + line + scan * 0.3), (0.12 + line * 0.55 + scan * 0.08) * edge); }`,
};

const flat = color => { const c = new THREE.Color(); c.setHex(color, THREE.NoColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };

function shaderMaterial(body, { color = 0xffffff, color2 = 0xffffff, add = true } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: { uT: { value: 0 }, uA: { value: 1 }, uColor: { value: flat(color) }, uColor2: { value: flat(color2) } },
    vertexShader: QUAD_VERT,
    fragmentShader: `uniform float uT, uA; uniform vec3 uColor, uColor2; varying vec2 vUv; ${NOISE} ${body}
      void main(){ vec4 c = fx(vUv * 2.0 - 1.0, uT); gl_FragColor = vec4(c.rgb, c.a * uA); }`,
  });
}

/* ---------- набір ---------- */

export function makeKit(scene, anchors) {
  const root = new THREE.Group();
  scene.add(root);
  const updates = [], shakes = [], disposables = [];
  const keep = (...things) => disposables.push(...things);
  const place = (node, s) => {
    node.visible = !!s && (s.a ?? 1) > .002;
    if (!node.visible) return false;
    node.position.set(s.x || 0, s.y || 0, s.z || 0);
    node.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0);
    const k = s.s ?? 1;
    node.scale.set((s.sx ?? 1) * k, (s.sy ?? 1) * k, (s.sz ?? 1) * k);
    return true;
  };

  const kit = {
    root, anchors, shakes,
    state: { rim: 0, dark: 0, gray: 0, ghost: 0, tint: 0, tintColor: 0xffffff, dx: 0, dy: 0, rz: 0, ry: 0 },
    at: name => anchors[name] || anchors.chest,
    update(t) { for (const fn of updates) fn(t); },
    onTick(fn) { updates.push(fn); },
    dispose() { scene.remove(root); disposables.forEach(d => d.dispose()); },

    /* м'які частинки: fn(i, t, p) заповнює p; p.a <= 0 ховає */
    particles(tex, n, fn, { add = true, order = 2, depth = true } = {}) {
      const geometry = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
      geometry.index = quad.index;
      geometry.setAttribute("position", quad.attributes.position);
      geometry.setAttribute("uv", quad.attributes.uv);
      const attr = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a; };
      const pos = attr("iPos", 3), size = attr("iSize", 2), rot = attr("iRot", 1), col = attr("iColor", 4);
      geometry.instanceCount = n;
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { map: { value: typeof tex === "string" ? sprite(tex) : tex } },
        vertexShader: `attribute vec3 iPos; attribute vec2 iSize; attribute float iRot; attribute vec4 iColor; varying vec2 vUv; varying vec4 vC;
          void main(){ vUv = uv; vC = iColor; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float s = length(modelMatrix[0].xyz);
            vec2 q = position.xy * iSize; mv.xy += mat2(cos(iRot), sin(iRot), -sin(iRot), cos(iRot)) * q * s; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vC; void main(){ vec4 c = texture2D(map, vUv) * vC; if (c.a < 0.003) discard; gl_FragColor = c; }`,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      root.add(mesh);
      keep(geometry, material);
      const p = {}, color = new THREE.Color();
      updates.push(t => {
        for (let i = 0; i < n; i++) {
          p.x = p.y = p.z = p.r = 0; p.s = 1; p.w = 1; p.h = 1; p.a = 0; p.c = 0xffffff;
          fn(i, t, p);
          const a = p.a > 0 ? Math.min(1, p.a) : 0;
          pos.setXYZ(i, p.x, p.y, p.z);
          size.setXY(i, a ? p.s * p.w : 0, a ? p.s * p.h : 0);
          rot.setX(i, p.r);
          color.setHex(p.c, THREE.NoColorSpace);
          col.setXYZW(i, color.r, color.g, color.b, a);
        }
        pos.needsUpdate = size.needsUpdate = rot.needsUpdate = col.needsUpdate = true;
      });
    },

    /* стрічка світла вздовж точок: fn(t) -> { pts, width, a } */
    ribbon(fn, { color = 0xffffff, core = null, add = true, max = 48, order = 3, soft = true } = {}) {
      const geometry = new THREE.BufferGeometry();
      const position = new THREE.BufferAttribute(new Float32Array(max * 6), 3), uv = new THREE.BufferAttribute(new Float32Array(max * 4), 2);
      position.setUsage(THREE.DynamicDrawUsage); uv.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute("position", position); geometry.setAttribute("uv", uv);
      const index = [];
      for (let i = 0; i < max - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      geometry.setIndex(index);
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uColor: { value: flat(color) }, uCore: { value: core === null ? flat(color).lerp(new THREE.Vector3(1, 1, 1), .6) : flat(core) }, uA: { value: 1 }, uSoft: { value: soft ? 1 : 0 } },
        vertexShader: QUAD_VERT,
        fragmentShader: `uniform vec3 uColor, uCore; uniform float uA, uSoft; varying vec2 vUv;
          void main(){ float d = abs(vUv.y * 2.0 - 1.0); float glow = mix(smoothstep(1.0, 0.8, d), pow(max(1.0 - d, 0.0), 1.7), uSoft);
            float hot = mix(smoothstep(0.3, 0.0, abs(vUv.y - 0.4)) * 0.6, smoothstep(0.27, 0.02, d), uSoft);
            float ends = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
            gl_FragColor = vec4(mix(uColor, uCore, hot), clamp(glow + hot * uSoft, 0.0, 1.0) * ends * uA); }`,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false; mesh.renderOrder = order;
      root.add(mesh);
      keep(geometry, material);
      updates.push(t => {
        const s = fn(t);
        mesh.visible = !!s && (s.a ?? 1) > .002 && s.pts.length > 1;
        if (!mesh.visible) return;
        const pts = s.pts, n = Math.min(pts.length, max);
        for (let i = 0; i < n; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i], k = i / (n - 1);
          let nx = -(b[1] - a[1]), ny = b[0] - a[0];
          const len = Math.hypot(nx, ny) || 1, half = (typeof s.width === "function" ? s.width(k) : s.width) / 2;
          nx = nx / len * half; ny = ny / len * half;
          position.setXYZ(i * 2, p[0] + nx, p[1] + ny, p[2] || 0); position.setXYZ(i * 2 + 1, p[0] - nx, p[1] - ny, p[2] || 0);
          uv.setXY(i * 2, k, 0); uv.setXY(i * 2 + 1, k, 1);
        }
        geometry.setDrawRange(0, (n - 1) * 6);
        position.needsUpdate = uv.needsUpdate = true;
        material.uniforms.uA.value = s.a ?? 1;
      });
    },

    /* площина з намальованою картинкою (коло рун, місяць, годинник) */
    decal(tex, fn, { color = 0xffffff, add = true, w = 1, h = 1, order = 1, depth = true } = {}) {
      const geometry = new THREE.PlaneGeometry(w, h);
      const material = new THREE.MeshBasicMaterial({ map: typeof tex === "string" ? sprite(tex) : tex, transparent: true, depthWrite: false, depthTest: depth, side: THREE.DoubleSide, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending });
      material.color.setHex(color, THREE.SRGBColorSpace);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      root.add(mesh);
      keep(geometry, material);
      updates.push(t => { const s = fn(t); if (place(mesh, s)) material.opacity = s.a ?? 1; });
      return mesh;
    },

    /* площина з шейдером: fn(t) -> { x, y, z, s, sx, sy, rz, a } */
    plane(kind, fn, { color, color2, add = true, w = 1, h = 1, order = 1, depth = true } = {}) {
      const geometry = new THREE.PlaneGeometry(w, h);
      const material = shaderMaterial(SHADERS[kind], { color, color2, add });
      material.depthTest = depth;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      root.add(mesh);
      keep(geometry, material);
      updates.push(t => { const s = fn(t); material.uniforms.uT.value = t; if (place(mesh, s)) material.uniforms.uA.value = s.a ?? 1; });
    },

    /* прозорий щит зі світлим краєм */
    shell(geometry, color, fn, { rainbow = false, order = 4 } = {}) {
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: flat(color) }, uA: { value: 1 }, uT: { value: 0 }, uRainbow: { value: rainbow ? 1 : 0 } },
        vertexShader: `varying vec3 vN, vV, vP; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uColor; uniform float uA, uT, uRainbow; varying vec3 vN, vV, vP; ${NOISE}
          void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
            float n = fbm(vP.xy * 4.0 + vec2(uT * 0.4, -uT * 0.7));
            vec3 col = mix(uColor, 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + vP.y * 0.6 + vP.x * 0.4 + uT * 0.15)), uRainbow);
            gl_FragColor = vec4(mix(col, vec3(1.0), f * 0.5), clamp(f * 1.1 + n * 0.16, 0.0, 1.0) * uA); }`,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.renderOrder = order;
      root.add(mesh);
      keep(geometry, material);
      updates.push(t => { const s = fn(t); material.uniforms.uT.value = t; if (place(mesh, s)) material.uniforms.uA.value = s.a ?? 1; });
    },

    mat(color, { glow = 0, metal = 0, rough = .6, opacity = 1, side = THREE.FrontSide, map = null } = {}) {
      const material = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, transparent: opacity < 1, opacity, side, map });
      if (map) { material.color.set(0x333333); material.emissive.set(0xffffff); material.emissiveMap = map; material.emissiveIntensity = glow || .6; }
      else if (glow) { material.emissive.set(color); material.emissiveIntensity = glow; }
      keep(material);
      return material;
    },
    geo(geometry) { keep(geometry); return geometry; },

    /* твердий предмет: build(add) складає його з деталей, fn(t) ставить на місце */
    prop(build, fn) {
      const group = new THREE.Group();
      build((geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
        keep(geometry);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz);
        group.add(mesh);
        return mesh;
      }, group);
      root.add(group);
      updates.push(t => place(group, fn(t, group)));
      return group;
    },

    /* багато однакових предметів: fn(i, t, o) */
    many(geometry, material, n, fn) {
      keep(geometry);
      const mesh = new THREE.InstancedMesh(geometry, material, n), dummy = new THREE.Object3D(), o = {};
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      root.add(mesh);
      updates.push(t => {
        for (let i = 0; i < n; i++) {
          o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; o.s = 1; o.sx = o.sy = o.sz = 1; o.a = 0;
          fn(i, t, o);
          dummy.position.set(o.x, o.y, o.z);
          dummy.rotation.set(o.rx, o.ry, o.rz);
          const k = o.a > 0 ? o.s * Math.min(1, o.a) : 0;
          dummy.scale.set(o.sx * k, o.sy * k, o.sz * k);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      });
    },

    /* світло від здібності, що лягає на самого героя: fn(t) -> { x, y, z, color, power } */
    light(fn) {
      const light = new THREE.PointLight(0xffffff, 0, 0, 2);
      root.add(light);
      updates.push(t => {
        const s = fn(t);
        const scale = root.scale.x;
        light.intensity = (s?.power || 0) * (scale * 40) ** 2;
        if (!s) return;
        light.position.set(s.x || 0, s.y || 0, s.z ?? 30);
        light.color.set(s.color);
      });
    },
    shake(at, power = 1, dur = .45) { shakes.push({ at, power, dur }); },

    /* ---------- готові прийоми ---------- */

    /* іскри, що розлітаються з точки */
    burst(at, from, { n = 60, speed = 45, gravity = 30, life = .9, size = 3, colors = [0xffffff], tex = "glow", seed = 1, stretch = 3.2, up = 0, add = true } = {}) {
      kit.particles(tex, n, (i, t, p) => {
        const k = t - at, d = life * (.55 + hash(i + seed) * .45);
        if (k <= 0 || k >= d) return;
        const q = k / d, o = typeof from === "function" ? from() : from;
        const a = hash(i * 3 + seed) * TAU, v = (.25 + hash(i * 7 + seed) * .75) * speed, lift = (hash(i * 5 + seed) - .5) * .8;
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v + up;
        p.x = o[0] + vx * out(q) * .9; p.y = o[1] + vy * out(q) * .9 - gravity * q * q; p.z = (o[2] || 0) + lift * v * out(q);
        p.s = size * (1 - q * .7); p.w = stretch; p.h = 1; p.r = Math.atan2(vy - 2 * gravity * q, vx);
        p.a = 1 - q * q; p.c = colors[i % colors.length];
      }, { add });
    },
    /* клуби диму чи пилу */
    puff(at, from, { n = 26, spread = 30, size = 26, life = 1.8, color = 0x888078, alpha = .55, rise = 12, seed = 5, add = false, flat: squash = 1 } = {}) {
      kit.particles("smoke", n, (i, t, p) => {
        const k = t - at - hash(i + seed) * .12;
        if (k <= 0 || k >= life) return;
        const q = k / life, o = typeof from === "function" ? from() : from;
        const a = hash(i * 3 + seed) * TAU, d = (.3 + hash(i * 7 + seed)) * spread * out(q);
        p.x = o[0] + Math.cos(a) * d; p.y = o[1] + Math.sin(a) * d * .5 * squash + rise * q * hash(i + 2); p.z = (o[2] || 0) + Math.sin(a * 2) * d * .4;
        p.s = size * (.5 + out(q)); p.r = hash(i + 11) * TAU + q * (hash(i) - .5) * 2;
        p.a = alpha * (1 - q) * P(k, 0, .08); p.c = color;
      }, { add, order: add ? 2 : 1 });
    },
    /* ударна хвиля */
    wave(at, from, color, { size = 120, life = .8, squash = 1, rz = 0 } = {}) {
      kit.plane("ring", t => {
        const q = P(t, at, at + life), o = typeof from === "function" ? from() : from;
        if (q <= 0 || q >= 1) return null;
        return { x: o[0], y: o[1], z: o[2] || 0, sx: size * out(q), sy: size * out(q) * squash, rz, a: 1 - q };
      }, { color, order: 4, depth: false });
    },
    /* спалах: куля світла, що гасне */
    flash(at, from, color, { size = 90, life = .5, power = 1.4 } = {}) {
      kit.particles("glow", 2, (i, t, p) => {
        const q = P(t, at - .04, at + life), o = typeof from === "function" ? from() : from;
        if (q <= 0 || q >= 1) return;
        p.x = o[0]; p.y = o[1]; p.z = (o[2] || 0) + 6; p.s = size * (.4 + out(q)) * (i ? .3 : 1); p.a = (1 - q) * (i ? .8 : .75); p.c = i ? 0xffffff : color;
      }, { depth: false, order: 5 });
      kit.light(t => {
        const q = P(t, at - .04, at + life * 1.3), o = typeof from === "function" ? from() : from;
        return q > 0 && q < 1 ? { x: o[0], y: o[1], z: (o[2] || 0) + 22, color, power: power * (1 - q) } : null;
      });
    },
    /* порошинки, що повільно пливуть довкола героя */
    motes({ n = 40, colors = [0xffffff], tex = "glow", size = 2.2, speed = .12, rise = 1, spread = 46, alpha = .8, seed = 3, add = true, spin = 0, low = 0, high = 100 } = {}) {
      kit.particles(tex, n, (i, t, p) => {
        const q = (t * speed * (.6 + hash(i + seed)) + hash(i * 5 + seed)) % 1, k = rise >= 0 ? q : 1 - q;
        p.x = (hash(i * 3 + seed) - .55) * 2 * spread + Math.sin(t * .9 + i) * 3;
        p.y = lerp(low, high, k); p.z = (hash(i * 7 + seed) - .5) * 40;
        p.s = size * (.5 + hash(i + 9)); p.r = spin ? t * spin * (hash(i) - .5) * 2 + i : 0;
        p.a = alpha * Math.sin(q * Math.PI) * P(t, 0, .8); p.c = colors[i % colors.length];
      }, { add });
    },
    /* ламана блискавка між точками */
    jag(a, b, seed, rough = 6, n = 14) {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, off = i && i < n ? 1 : 0;
        pts.push([lerp(a[0], b[0], k) + (hash(seed + i) - .5) * rough * 2 * off, lerp(a[1], b[1], k) + (hash(seed + i + 71) - .5) * rough * 2 * off, lerp(a[2] || 0, b[2] || 0, k)]);
      }
      return pts;
    },
  };
  return kit;
}
