/* Афіша героя: спершу ролик здібності з гри (clips.js), далі жива 3D-модель великим планом - з її власною анімацією.
   Модель і ролики - з deadlock-api.com. Малювання йде лише кілька секунд (і поки курсор над афішею),
   потім лишається останній кадр. Без мережі чи WebGL на афіші залишається звичайний арт. */

import * as THREE from "./vendor/three.module.min.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/meshopt_decoder.module.js";
import { mountClip, rolling, dropClip } from "./clips.js";

const LENGTH = 6;           // скільки модель рухається після появи, с
const KEEP_MODELS = 4;      // скільки моделей тримати в пам'яті
const FOV = 24;

/* деякі моделі стоять у файлі боком чи спиною до глядача */
const YAW = {
  "Seven": 1.2, "Abrams": -1.1, "Vindicta": -.3, "Paradox": -.4, "Kelvin": 1.6, "Haze": 1.75, "Bebop": .3, "Mirage": .2,
  "Sinclair": 1.2, "Silver": -1, "Apollo": -2.8, "Graves": 2.8,
};

/* скільки зросту героя видно в кадрі (1 - весь); менше число - крупніший план */
const SHOT = { "Mo & Krill": .9, "Rat King": .82, "Baba": .82, "Solomon": .9, "Apollo": .95, "Vyper": .92, "Rem": .9, "Silver": .86, "Ivy": .84, "Viscous": .76 };

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = new Map();
let renderer = null, broken = false, session = null, ticket = 0;

const clamp01 = v => Math.min(1, Math.max(0, v));
const P = (t, a, b) => clamp01((t - a) / (b - a));
const out = k => 1 - (1 - k) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;

function getRenderer() {
  if (!renderer && !broken) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      renderer.domElement.className = "herofx";
    } catch {
      broken = true;
    }
  }
  return renderer;
}

/* матеріали гри без карт металу виходять темними; плюс тонкий кольоровий контур по краю.
   uForm - герой збирається знизу вгору з тліючим краєм (понад 1.4 - зібраний повністю) */
function patch(material, uniforms) {
  if (material.metalness !== undefined && !material.metalnessMap) material.metalness = 0;
  material.roughness = Math.max(material.roughness ?? .7, .55);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 vForm;\n" + shader.vertexShader
      .replace("#include <project_vertex>", `#include <project_vertex>
        vForm = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    shader.fragmentShader = `uniform vec3 uRim; uniform float uForm, uLow, uSpan; varying vec3 vForm;
      float formHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float formNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(formHash(i), formHash(i + vec3(1,0,0)), f.x), mix(formHash(i + vec3(0,1,0)), formHash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(formHash(i + vec3(0,0,1)), formHash(i + vec3(1,0,1)), f.x), mix(formHash(i + vec3(0,1,1)), formHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }\n` + shader.fragmentShader
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float rimF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.4) * (0.35 + 0.65 * smoothstep(0.15, 0.85, abs(normal.x) + max(normal.y, 0.0) * 0.6));
        gl_FragColor.rgb += uRim * rimF * 0.5;
        if (uForm < 1.4) {
          vec3 at = vForm * (16.0 / uSpan);
          float k = (vForm.y - uLow) / uSpan * 0.75 + formNoise(at) * 0.28 + formNoise(at * 3.1) * 0.12;
          if (k > uForm) discard;
          float edge = smoothstep(uForm - 0.11, uForm, k);
          vec3 fire = mix(uRim * 1.7, vec3(1.0, 0.92, 0.7), smoothstep(0.6, 1.0, edge));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fire, edge);
          gl_FragColor.a = max(gl_FragColor.a, edge);
        }`);
  };
  material.customProgramCacheKey = () => "hero";
  material.needsUpdate = true;
}

function dispose(entry) {
  entry.gltf.scene.traverse(node => {
    node.geometry?.dispose();
    for (const m of [node.material].flat()) if (m) { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); }
    node.skeleton?.dispose();
  });
}

function loadModel(url) {
  let entry = models.get(url);
  if (entry) { models.delete(url); models.set(url, entry); return entry.ready; }
  entry = {};
  entry.ready = loader.loadAsync(url).then(gltf => {
    const uniforms = { uRim: { value: new THREE.Color() }, uForm: { value: 2 }, uLow: { value: 0 }, uSpan: { value: 1 } };
    const bones = {};
    gltf.scene.traverse(node => {
      if (node.isBone) bones[node.name] = node;
      if (node.isMesh) { node.frustumCulled = false; for (const m of [node.material].flat()) if (!m.userData.patched) { m.userData.patched = true; patch(m, uniforms); } }
    });
    /* з кількох записів беремо той, що справді рухається */
    const clip = [...gltf.animations].sort((a, b) => b.duration - a.duration)[0];
    Object.assign(entry, { gltf, uniforms, bones, clip });
    return entry;
  });
  entry.ready.catch(() => models.delete(url));
  models.set(url, entry);
  while (models.size > KEEP_MODELS) {
    const [key, old] = models.entries().next().value;
    if (old === session?.entry) break;
    models.delete(key);
    old.ready.then(dispose).catch(() => {});
  }
  return entry.ready;
}

/* межі героя за весь рух: поза рахується по кістках, тож кілька моментів анімації */
function measure(entry, holder, mixer) {
  if (!entry.box || entry.yaw !== holder.rotation.y) {
    entry.yaw = holder.rotation.y;
    entry.box = new THREE.Box3();
    entry.head = -Infinity;
    const step = new THREE.Box3(), point = new THREE.Vector3();
    for (const at of mixer && entry.clip.duration > .5 ? [.2, 1.5, 3] : [0]) {
      mixer?.setTime(at);
      holder.updateMatrixWorld(true);
      holder.traverse(node => node.skeleton?.update());
      /* найвище положення голови за весь рух - щоб її не зрізало */
      if (entry.bones.head) entry.head = Math.max(entry.head, entry.bones.head.getWorldPosition(point).y);
      holder.traverse(node => {
        if (!node.isMesh) return;
        step.setFromObject(node, true);
        /* деякі моделі тримають запасну зброю глибоко під підлогою - її не показуємо */
        if (step.max.y < -.5) node.visible = false;
        else entry.box.union(step);
      });
    }
    mixer?.setTime(0);
  }
  return entry.box;
}

function stop() {
  if (!session) return;
  const s = session;
  session = null;
  cancelAnimationFrame(s.frame);
  s.observer.disconnect();
  s.mixer?.stopAllAction();
  s.mixer?.uncacheRoot(s.entry.gltf.scene);
  s.holder.remove(s.entry.gltf.scene);
  renderer.domElement.remove();
  s.box.classList.remove("has3d");
}

function build(box, name, entry) {
  const turn = YAW[name] ?? 0;
  const canvas = renderer.domElement;
  let w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return null;
  renderer.setSize(w, h, false);
  box.querySelector(".poster-body").before(canvas);

  /* колір героя - той самий, що й рамка афіші */
  const hc = getComputedStyle(box).getPropertyValue("--hc").match(/\d+/g)?.map(Number);
  const color = new THREE.Color();
  if (hc?.length >= 3) color.setRGB(hc[0] / 255, hc[1] / 255, hc[2] / 255, THREE.SRGBColorSpace);
  else color.set("#d6ae5c");
  entry.uniforms.uRim.value.copy(color);
  const scene = new THREE.Scene();
  const holder = new THREE.Group(), pivot = new THREE.Group();
  holder.add(entry.gltf.scene);
  holder.rotation.y = turn;
  pivot.add(holder);
  scene.add(pivot);
  /* контрастне світло: тепле спереду-збоку, два кольорові контури ззаду */
  scene.add(new THREE.HemisphereLight(0xfff0e0, 0x1c2630, 1.35));
  const key = new THREE.DirectionalLight(0xffecd4, 2.5); key.position.set(-.55, .75, 1); scene.add(key);
  const fill = new THREE.DirectionalLight(0x8aa0ff, .55); fill.position.set(1, 0, .7); scene.add(fill);
  const rim = new THREE.DirectionalLight(color, 4); rim.position.set(1, .55, -.55); scene.add(rim);
  const back = new THREE.DirectionalLight(color, 2.2); back.position.set(-1, .3, -.7); scene.add(back);

  let mixer = null, animated = false;
  if (entry.clip) {
    mixer = new THREE.AnimationMixer(entry.gltf.scene);
    mixer.clipAction(entry.clip).play();
    mixer.update(0);
    animated = entry.clip.duration > .5;
  }
  /* застиглим позам додаємо дихання, щоб герой не виглядав статуєю */
  const breathers = animated ? [] : ["spine_1", "spine_2", "neck_0"].map(n => entry.bones[n]).filter(Boolean).map(bone => ({ bone, base: bone.quaternion.clone() }));
  const nudge = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);

  const bounds = measure(entry, holder, mixer), size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3());
  entry.uniforms.uLow.value = bounds.min.y;
  entry.uniforms.uSpan.value = size.y || 1;
  const camera = new THREE.PerspectiveCamera(FOV, w / h);
  const scratch = new THREE.Vector3(), origin = new THREE.Vector3();
  const aim = { x: 0, y: 0 }, look = { x: 0, y: 0 };
  /* v - одна одиниця постановки: сота частина висоти афіші */
  let distance, aimY, v;
  const fit = () => {
    /* великий план: від голови приблизно до колін; широким постатям не даємо вилізти за кадр */
    const shot = SHOT[name] || .68;
    const view = Math.max(size.y * shot, size.x / (.62 * w / h));
    const head = entry.head > -Infinity ? entry.head : bounds.max.y - size.y * .12;
    const top = Math.max(Math.min(bounds.max.y + view * .04, head + view * .3), head + view * .2);
    distance = view / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    aimY = top - view / 2;
    v = view / 100;
    const chest = entry.bones.spine_2 || entry.bones.head;
    const cx = chest ? lerp(chest.getWorldPosition(scratch).x, centre.x, .25) : centre.x;
    origin.set(cx, top - view, centre.z);
    camera.aspect = w / h;
    camera.near = distance / 20; camera.far = distance * 6;
    /* у вузькому вікні герой стоїть ще правіше, щоб не налазити на цифри */
    camera.setViewOffset(w, h, -w * (w / h < 2.2 ? .3 : .23), 0, w, h);
  };
  fit();
  const frame = (t, dt) => {
    mixer?.update(dt);
    for (const { bone, base } of breathers) bone.quaternion.copy(base).multiply(nudge.setFromAxisAngle(axis, Math.sin(t * 1.9) * .018));
    const arrive = calm.matches ? 1 : out(P(t, 0, 1.5));
    entry.uniforms.uForm.value = calm.matches || t >= 1.7 ? 2 : lerp(.02, 1.38, P(t, .05, 1.7) ** .85);
    /* погляд плавно тягнеться за курсором */
    const ease = Math.min(1, dt * 6);
    look.x += (aim.x - look.x) * ease;
    look.y += (aim.y - look.y) * ease;
    pivot.position.x = (1 - arrive) * 10 * v;
    /* поворот - довкола самого героя */
    holder.rotation.y = turn + (calm.matches ? 0 : (1 - arrive) * -.45 + Math.sin(t * .7) * .05) + look.x * .22;
    /* камера під'їжджає на вході й далі ледь наближається */
    const zoom = calm.matches ? 1 : 1 + (1 - arrive) * .24 - out(P(t, 1.5, LENGTH)) * .045;
    camera.position.set(origin.x - look.x * 7 * v, aimY - look.y * 4 * v, centre.z + distance * zoom);
    camera.lookAt(origin.x, aimY, centre.z);
    renderer.render(scene, camera);
  };

  const s = { box, name, entry, holder, mixer, scene, camera, aim, look, frame: 0, time: 0, last: 0, hover: false };
  s.draw = frame;
  s.observer = new ResizeObserver(() => {
    const nw = box.clientWidth, nh = box.clientHeight;
    if (session !== s || !nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    fit();
    if (!s.frame) s.draw(calm.matches ? 3 : s.time, 0);
  });
  s.observer.observe(box);
  return s;
}

function run(s) {
  cancelAnimationFrame(s.frame);
  s.last = 0;
  const tick = now => {
    if (session !== s) return;
    if (!s.box.isConnected) return stop();
    const dt = s.last ? Math.min(.05, (now - s.last) / 1000) : 0;
    s.last = now;
    s.time += dt;
    s.draw(s.time, dt);
    const turning = Math.abs(s.aim.x - s.look.x) + Math.abs(s.aim.y - s.look.y) > .004;
    s.frame = !rolling(s.box) && (s.time < LENGTH || s.hover || turning) ? requestAnimationFrame(tick) : 0;
  };
  s.frame = requestAnimationFrame(tick);
}

/* показати модель героя; from - з якої секунди руху. Поки грає ролик, модель готова, але стоїть */
async function play(box, name, from = 0) {
  if (!box || document.hidden) return false;
  const url = ART.heroes[name]?.model;
  const mine = ++ticket;
  if (!url || !getRenderer()) return false;
  const start = s => {
    s.time = from;
    s.mixer?.setTime(from);
    if (calm.matches) { s.draw(3, 0); return; }
    if (rolling(box)) { cancelAnimationFrame(s.frame); s.frame = 0; s.draw(1.8, 0); return; }
    s.draw(from, 0);
    if (from < LENGTH) run(s);
  };
  /* повтор на тій самій афіші - без перебудови, щоб арт не блимав */
  if (session?.box === box && session.name === name && box.classList.contains("has3d")) {
    start(session);
    return true;
  }
  let entry;
  try {
    entry = await loadModel(url);
  } catch {
    return false;
  }
  if (mine !== ticket || !box.isConnected) return false;
  stop();
  const s = build(box, name, entry);
  if (!s) return false;
  session = s;
  /* шейдери готуються у фоні, щоб перший кадр не підвисав; доти на афіші лишається арт */
  await renderer.compileAsync(s.scene, s.camera).catch(() => {});
  if (session !== s || mine !== ticket || !box.isConnected) return false;
  box.classList.add("has3d");
  start(s);
  return true;
}

/* ролик здібності (якщо є), а під ним і після нього - модель */
function present(box, name) {
  const clip = mountClip(box, name, () => { if (box.isConnected) play(box, name); });
  /* зі зменшеним рухом ролик сам не стартує - лише кнопкою */
  if (clip && !calm.matches) clip.play();
  play(box, name);
}

/* афіша щойно з'явилась: дати порталу долетіти й показати героя */
function enter(name, wait = 500) {
  const box = document.querySelector("#main .poster");
  dropClip();
  if (!box || !ART.heroes[name]) return;
  const url = ART.heroes[name].model;
  if (url && !broken) loadModel(url).catch(() => {});
  setTimeout(() => { if (box.isConnected) present(box, name); }, wait);
}

document.addEventListener("click", e => {
  const box = e.target.closest?.(".poster");
  if (box && !e.target.closest("button,a")) present(box, box.dataset.hero);
});
/* наведення оживляє героя, поки курсор на афіші */
document.addEventListener("pointerover", e => {
  if (!session || calm.matches || rolling(session.box) || !session.box.contains(e.target) || session.hover) return;
  session.hover = true;
  if (!session.frame) run(session);
});
document.addEventListener("pointerout", e => {
  if (!session?.hover || session.box.contains(e.relatedTarget)) return;
  session.hover = false;
  session.aim.x = session.aim.y = 0;
  if (!session.frame && !rolling(session.box)) run(session);
});
document.addEventListener("pointermove", e => {
  if (!session?.hover || !session.box.contains(e.target)) return;
  const r = session.box.getBoundingClientRect();
  session.aim.x = (e.clientX - r.left) / r.width * 2 - 1;
  session.aim.y = (e.clientY - r.top) / r.height * 2 - 1;
});

window.HeroFx = { enter, present, play, stop };
