/* Набір ефектів для 3D-афіші: м'які частинки, стрічки енергії, світло на героя та власне світіння.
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
export const show = (t, a, b, soft = .25) => Math.min(P(t, a, a + soft), 1 - P(t, b - soft, b));
export const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export { THREE };

/* ---------- м'які текстури, намальовані один раз ---------- */

const textures = new Map();

function radial(c, x, y, r, stops) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([at, a]) => g.addColorStop(at, `rgba(255,255,255,${a})`));
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

const PAINT = {
  bat: c => {
    c.fillStyle = "#fff"; c.translate(64, 66);
    c.beginPath(); c.moveTo(0, -14);
    for (const s of [1, -1]) {
      if (s < 0) c.moveTo(0, -14);
      c.lineTo(s * 7, -26); c.lineTo(s * 10, -13); c.quadraticCurveTo(s * 34, -34, s * 62, -20);
      c.quadraticCurveTo(s * 52, -8, s * 52, 8); c.quadraticCurveTo(s * 40, -4, s * 31, 10); c.quadraticCurveTo(s * 22, 0, s * 12, 14); c.quadraticCurveTo(s * 6, 20, 0, 24);
    }
    c.fill();
  },
  bird: c => {
    c.fillStyle = "#fff";
    c.beginPath(); c.moveTo(10, 70); c.quadraticCurveTo(24, 56, 42, 62); c.quadraticCurveTo(52, 22, 92, 8); c.quadraticCurveTo(76, 40, 82, 62);
    c.quadraticCurveTo(104, 64, 122, 56); c.quadraticCurveTo(112, 80, 84, 82); c.quadraticCurveTo(50, 92, 28, 76); c.closePath(); c.fill();
  },
  card: c => {
    const box = () => { c.beginPath(); c.roundRect(18, 6, 92, 116, 12); };
    box(); c.fillStyle = "rgba(255,255,255,.3)"; c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 8; c.stroke();
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(64, 34); c.lineTo(86, 64); c.lineTo(64, 94); c.lineTo(42, 64); c.fill();
  },
  rock: c => {
    const shape = [[20, 58], [38, 22], [74, 14], [108, 44], [112, 80], [82, 110], [40, 106], [16, 84]];
    c.beginPath(); shape.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = "rgba(255,255,255,.75)"; c.fill();
    c.beginPath(); c.moveTo(38, 22); c.lineTo(74, 14); c.lineTo(108, 44); c.lineTo(62, 56); c.closePath(); c.fillStyle = "#fff"; c.fill();
    c.beginPath(); c.moveTo(62, 56); c.lineTo(112, 80); c.lineTo(82, 110); c.lineTo(40, 106); c.closePath(); c.fillStyle = "rgba(150,150,150,.8)"; c.fill();
  },
  block: c => {
    c.shadowColor = "#fff"; c.shadowBlur = 16; c.fillStyle = "rgba(255,255,255,.85)";
    c.beginPath(); c.roundRect(22, 22, 84, 84, 10); c.fill();
  },
  soft: c => radial(c, 64, 64, 64, [[0, .9], [.3, .62], [.6, .24], [.82, .07], [1, 0]]),
  glow: c => radial(c, 64, 64, 64, [[0, 1], [.2, .55], [.45, .18], [.75, .04], [1, 0]]),
  smoke: c => {
    for (let i = 0; i < 90; i++) {
      const a = hash(i) * TAU, d = Math.sqrt(hash(i + 9)) * 40;
      radial(c, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 8 + hash(i + 3) * 16, [[0, .16], [.6, .07], [1, 0]]);
    }
  },
  flame: c => {
    for (let i = 0; i < 110; i++) {
      const k = hash(i), y = 102 - k * 88, spread = (1 - k) ** .8 * 22;
      radial(c, 64 + (hash(i + 5) - .5) * 2 * spread + Math.sin(k * 9) * 7 * k, y, 4 + (1 - k) * 15, [[0, .2], [.55, .08], [1, 0]]);
    }
    radial(c, 64, 94, 26, [[0, .7], [.5, .25], [1, 0]]);
  },
  spark: c => { c.translate(64, 64); c.scale(1, .12); radial(c, 0, 0, 64, [[0, 1], [.35, .7], [1, 0]]); },
  star: c => {
    c.translate(64, 64);
    for (const [sx, sy] of [[1, .04], [.04, 1]]) { c.save(); c.scale(sx, sy); radial(c, 0, 0, 62, [[0, 1], [.5, .35], [1, 0]]); c.restore(); }
    radial(c, 0, 0, 18, [[0, 1], [.4, .45], [1, 0]]);
  },
  ray: c => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.35, "rgba(255,255,255,.8)"); g.addColorStop(.75, "rgba(255,255,255,.5)"); g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = "destination-in";
    const s = c.createLinearGradient(0, 0, 128, 0);
    s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(.5, "#000"); s.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = s; c.fillRect(0, 0, 128, 128);
  },
  drop: c => {
    radial(c, 64, 64, 56, [[0, .9], [.7, .8], [.85, .4], [1, 0]]);
    radial(c, 46, 42, 16, [[0, 1], [1, 0]]);
  },
  leaf: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(8, 64);
    c.bezierCurveTo(38, 20, 90, 26, 120, 64); c.bezierCurveTo(90, 102, 38, 108, 8, 64); c.fill();
    c.strokeStyle = "rgba(100,100,100,.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(14, 64); c.lineTo(108, 64); c.stroke();
  },
  petal: c => {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(10, 64);
    c.bezierCurveTo(30, 26, 94, 24, 116, 50); c.lineTo(100, 64); c.lineTo(116, 78); c.bezierCurveTo(94, 104, 30, 102, 10, 64); c.fill();
  },
  flake: c => {
    c.translate(64, 64); c.strokeStyle = "#fff"; c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6); c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -52);
      c.moveTo(0, -30); c.lineTo(13, -43); c.moveTo(0, -30); c.lineTo(-13, -43); c.stroke();
    }
    radial(c, 0, 0, 22, [[0, .9], [1, 0]]);
  },
  feather: c => {
    c.strokeStyle = "rgba(255,255,255,.9)"; c.lineWidth = 2.4;
    for (let i = 0; i < 30; i++) {
      const x = 18 + i * 3.1, len = Math.sin((i + 3) / 34 * Math.PI) * 24;
      c.beginPath(); c.moveTo(x, 64); c.quadraticCurveTo(x + 8, 64 - len * .7, x + 16, 64 - len);
      c.moveTo(x, 64); c.quadraticCurveTo(x + 8, 64 + len * .7, x + 16, 64 + len); c.stroke();
    }
    c.lineWidth = 4; c.beginPath(); c.moveTo(6, 64); c.lineTo(122, 64); c.stroke();
  },
};

export function sprite(name) {
  if (!textures.has(name)) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    PAINT[name](canvas.getContext("2d"));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    textures.set(name, texture);
  }
  return textures.get(name);
}

/* ---------- світіння: яскраві місця кадру м'яко розпливаються ---------- */

export function makeBloom() {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  const pass = (uniforms, body, extra = {}) => new THREE.ShaderMaterial({
    uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...extra,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "varying vec2 vUv;\n" + body,
  });
  const bright = pass({ map: { value: null } }, `uniform sampler2D map;
    void main(){ vec4 c = texture2D(map, vUv); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c.rgb * smoothstep(0.74, 1.1, l), 1.0); }`);
  const blur = pass({ map: { value: null }, step: { value: new THREE.Vector2() } }, `uniform sampler2D map; uniform vec2 step;
    void main(){ vec3 s = texture2D(map, vUv).rgb * 0.227;
      s += (texture2D(map, vUv + step * 1.385).rgb + texture2D(map, vUv - step * 1.385).rgb) * 0.316;
      s += (texture2D(map, vUv + step * 3.231).rgb + texture2D(map, vUv - step * 3.231).rgb) * 0.070;
      gl_FragColor = vec4(s, 1.0); }`);
  const add = pass({ near: { value: null }, far: { value: null } }, `uniform sampler2D near, far;
    void main(){ vec3 c = texture2D(near, vUv).rgb * 0.38 + texture2D(far, vUv).rgb * 0.55; gl_FragColor = vec4(c, max(c.r, max(c.g, c.b)) * 0.55); }`,
    { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  let frame = null, targets = [], width = 0, height = 0;
  const size = new THREE.Vector2();

  return function bloom(renderer) {
    renderer.getDrawingBufferSize(size);
    if (size.x !== width || size.y !== height) {
      width = size.x; height = size.y;
      frame?.dispose();
      targets.forEach(t => t.dispose());
      frame = new THREE.FramebufferTexture(width, height);
      frame.minFilter = frame.magFilter = THREE.LinearFilter;
      targets = [3, 3, 8, 8].map(d => new THREE.WebGLRenderTarget(Math.max(1, width / d | 0), Math.max(1, height / d | 0), { depthBuffer: false }));
    }
    renderer.copyFramebufferToTexture(frame);
    const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(scene, camera); };
    const soften = (from, to) => {
      blur.uniforms.map.value = from.texture; blur.uniforms.step.value.set(1 / from.width, 0); draw(blur, to);
      blur.uniforms.map.value = to.texture; blur.uniforms.step.value.set(0, 1 / to.height); draw(blur, from);
    };
    const [a, b, c, d] = targets;
    bright.uniforms.map.value = frame; draw(bright, a);
    soften(a, b);
    blur.uniforms.map.value = a.texture; blur.uniforms.step.value.set(1 / a.width, 0); draw(blur, c);
    soften(c, d);
    add.uniforms.near.value = a.texture; add.uniforms.far.value = c.texture;
    renderer.autoClear = false;
    draw(add, null);
    renderer.autoClear = true;
  };
}

/* ---------- набір ---------- */

const flat = color => { const c = new THREE.Color(); c.setHex(color, THREE.NoColorSpace); return new THREE.Vector3(c.r, c.g, c.b); };

export function makeKit(scene, anchors) {
  const root = new THREE.Group();
  scene.add(root);
  const updates = [], shakes = [], disposables = [];
  const keep = (...things) => disposables.push(...things);

  const kit = {
    root, anchors, shakes,
    state: { rim: 0, dark: 0, gray: 0, ghost: 0, tint: 0, tintColor: 0xffffff, dx: 0, dy: 0 },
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
        uniforms: { map: { value: sprite(tex) } },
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
    ribbon(fn, { color = 0xffffff, core = null, add = true, max = 48, order = 3 } = {}) {
      const geometry = new THREE.BufferGeometry();
      const position = new THREE.BufferAttribute(new Float32Array(max * 6), 3), uv = new THREE.BufferAttribute(new Float32Array(max * 4), 2);
      position.setUsage(THREE.DynamicDrawUsage); uv.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute("position", position); geometry.setAttribute("uv", uv);
      const index = [];
      for (let i = 0; i < max - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      geometry.setIndex(index);
      const material = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: { uColor: { value: flat(color) }, uCore: { value: core === null ? flat(color).lerp(new THREE.Vector3(1, 1, 1), .4) : flat(core) }, uA: { value: 1 }, uT: { value: 0 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        /* краї мерехтять, тож стрічка схожа на енергію, а не на намальовану лінію */
        fragmentShader: `uniform vec3 uColor, uCore; uniform float uA, uT; varying vec2 vUv;
          float h(float n){ return fract(sin(n) * 43758.5453); }
          float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h(i), h(i + 1.0), f); }
          void main(){ float d = abs(vUv.y * 2.0 - 1.0);
            float wob = n1(vUv.x * 14.0 - uT * 9.0 + vUv.y * 3.0) * 0.6 + n1(vUv.x * 33.0 - uT * 17.0) * 0.4;
            float glow = pow(max(1.0 - d, 0.0), 2.2) * (0.55 + wob * 0.9);
            float hot = smoothstep(0.22, 0.0, d);
            float ends = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
            gl_FragColor = vec4(mix(uColor, uCore, hot), clamp(glow + hot * 0.8, 0.0, 1.0) * ends * uA); }`,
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
        material.uniforms.uT.value = t;
      });
    },

    /* світло від здібності, що лягає на самого героя: fn(t) -> { x, y, z, color, power } */
    light(fn) {
      const light = new THREE.PointLight(0xffffff, 0, 0, 2);
      root.add(light);
      updates.push(t => {
        const s = fn(t);
        light.intensity = (s?.power || 0) * (root.scale.x * 34) ** 2;
        if (!s) return;
        light.position.set(s.x || 0, s.y || 0, s.z ?? 28);
        light.color.set(s.color);
      });
    },
    shake(at, power = 1, dur = .4) { shakes.push({ at, power, dur }); },

    /* іскри, що розлітаються з точки */
    burst(at, from, { n = 60, speed = 40, gravity = 24, life = 1, size = 2.4, colors = [0xffffff], tex = "glow", seed = 1, stretch = 3.4, up = 0, add = true } = {}) {
      kit.particles(tex, n, (i, t, p) => {
        const k = t - at, d = life * (.5 + hash(i + seed) * .5);
        if (k <= 0 || k >= d) return;
        const q = k / d, o = typeof from === "function" ? from() : from;
        const a = hash(i * 3 + seed) * TAU, v = (.2 + hash(i * 7 + seed) * .8) * speed, lift = (hash(i * 5 + seed) - .5) * .8;
        const vx = Math.cos(a) * v, vy = Math.sin(a) * v + up;
        p.x = o[0] + vx * out(q) * .9; p.y = o[1] + vy * out(q) * .9 - gravity * q * q; p.z = (o[2] || 0) + lift * v * out(q);
        p.s = size * (1 - q * .7) * (.5 + hash(i + 4)); p.w = stretch; p.r = Math.atan2(vy - 2 * gravity * q, vx);
        p.a = 1 - q * q; p.c = colors[i % colors.length];
      }, { add });
    },
    /* клуби диму чи пилу */
    puff(at, from, { n = 22, spread = 24, size = 22, life = 1.8, color = 0x888078, alpha = .4, rise = 12, seed = 5, add = false, flat: squash = 1 } = {}) {
      kit.particles("smoke", n, (i, t, p) => {
        const k = t - at - hash(i + seed) * .12;
        if (k <= 0 || k >= life) return;
        const q = k / life, o = typeof from === "function" ? from() : from;
        const a = hash(i * 3 + seed) * TAU, d = (.2 + hash(i * 7 + seed)) * spread * out(q);
        p.x = o[0] + Math.cos(a) * d; p.y = o[1] + Math.sin(a) * d * .6 * squash + rise * q * hash(i + 2); p.z = (o[2] || 0) + Math.sin(a * 2) * d * .4;
        p.s = size * (.45 + out(q)); p.r = hash(i + 11) * TAU + q * (hash(i) - .5) * 2;
        p.a = alpha * (1 - q) * P(k, 0, .1); p.c = color;
      }, { add, order: add ? 2 : 1 });
    },
    /* спалах: м'яка куля світла, що гасне, і відблиск на герої */
    flash(at, from, color, { size = 60, life = .55, power = 1.3, lit = true } = {}) {
      kit.particles("glow", 2, (i, t, p) => {
        const q = P(t, at - .05, at + life), o = typeof from === "function" ? from() : from;
        if (q <= 0 || q >= 1) return;
        p.x = o[0]; p.y = o[1]; p.z = (o[2] || 0) + 6; p.s = size * (.4 + out(q)) * (i ? .28 : 1); p.a = (1 - q) * (i ? .3 : .4); p.c = i ? 0xffffff : color;
      }, { depth: false, order: 5 });
      /* кожне джерело світла дорожчає шейдер, тож дрібні спалахи обходяться без нього */
      if (lit) kit.light(t => {
        const q = P(t, at - .05, at + life * 1.4), o = typeof from === "function" ? from() : from;
        return q > 0 && q < 1 ? { x: o[0], y: o[1], z: (o[2] || 0) + 20, color, power: .6 * power * (1 - q) } : null;
      });
    },
    /* порошинки, що повільно пливуть довкола героя */
    motes({ n = 40, colors = [0xffffff], tex = "glow", size = 2, speed = .12, rise = 1, spread = 46, alpha = .8, seed = 3, add = true, spin = 0, low = 0, high = 100 } = {}) {
      kit.particles(tex, n, (i, t, p) => {
        const q = (t * speed * (.6 + hash(i + seed)) + hash(i * 5 + seed)) % 1, k = rise >= 0 ? q : 1 - q;
        p.x = (hash(i * 3 + seed) - .55) * 2 * spread + Math.sin(t * .9 + i) * 3;
        p.y = lerp(low, high, k); p.z = (hash(i * 7 + seed) - .5) * 50;
        p.s = size * (.4 + hash(i + 9) * 1.2); p.r = spin ? t * spin * (hash(i) - .5) * 2 + i : 0;
        p.a = alpha * Math.sin(q * Math.PI) * P(t, 0, .9); p.c = colors[i % colors.length];
      }, { add });
    },
    /* ламана блискавка між точками */
    jag(a, b, seed, rough = 6, n = 16) {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n, off = i && i < n ? Math.sin(k * Math.PI) * .6 + .4 : 0;
        pts.push([lerp(a[0], b[0], k) + (hash(seed + i) - .5) * rough * 2 * off, lerp(a[1], b[1], k) + (hash(seed + i + 71) - .5) * rough * 2 * off, lerp(a[2] || 0, b[2] || 0, k)]);
      }
      return pts;
    },
  };
  return kit;
}
