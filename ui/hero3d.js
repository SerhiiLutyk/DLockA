/* Афіша з живим героєм великим планом: модель і анімація з самої гри (deadlock-api.com), кіношне світло та постановка під здібність.
   Малювання йде лише кілька секунд (і поки курсор над афішею), потім лишається останній кадр.
   Без мережі чи WebGL на афіші залишається звичайний арт. */

import { THREE, makeKit, makeBloom, P, out, show, lerp, hash } from "./vfx.js";
import { GLTFLoader } from "./vendor/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/meshopt_decoder.module.js";
import { RECIPES, CAST } from "./recipes.js";

const LENGTH = 6;           // скільки триває постановка, с
const KEEP_MODELS = 4;      // скільки моделей тримати в пам'яті
const FOV = 24;

/* де в героя дуло, якщо в моделі немає власної точки: зсув від кисті в одиницях постановки */
const MUZZLE = { "Vindicta": [-30, 5] };

/* деякі моделі стоять у файлі боком чи спиною до глядача */
const YAW = {
  "Seven": 1.2, "Abrams": -1.1, "Vindicta": -.3, "Paradox": -.4, "Kelvin": 1.6, "Haze": 1.75, "Bebop": .3, "Mirage": .2,
  "Sinclair": 1.2, "Silver": -1, "Apollo": -2.8, "Graves": 2.8,
};

/* скільки зросту героя видно в кадрі (1 - весь); менше число - крупніший план */
const SHOT = { "Mo & Krill": .9, "Rat King": .82, "Baba": .82, "Solomon": .9, "Apollo": .95, "Vyper": .92, "Rem": .9, "Silver": .86, "Ivy": .84, "Viscous": .76 };

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = new Map();
let renderer = null, bloom = null, broken = false, session = null, ticket = 0;

function getRenderer() {
  if (!renderer && !broken) {
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
      renderer.domElement.className = "herofx";
      bloom = makeBloom();
    } catch {
      broken = true;
    }
  }
  return renderer;
}

/* зміни вигляду всієї моделі (тінь, камінь, невидимість) йдуть через спільні параметри шейдера */
function patch(material, uniforms) {
  if (material.metalness !== undefined && !material.metalnessMap) material.metalness = 0;
  material.roughness = Math.max(material.roughness ?? .7, .55);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = "uniform float uDark, uGray, uGhost, uTint, uRimAmt; uniform vec3 uTintColor, uRim;\n" + shader.fragmentShader
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
        if (uGhost > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uGhost) discard;`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float rimF = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.4) * (0.35 + 0.65 * smoothstep(0.15, 0.85, abs(normal.x) + max(normal.y, 0.0) * 0.6));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11))) * 0.95 + 0.04, uGray);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uTintColor, uTint);
        gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - uDark) + uRim * rimF * uRimAmt;`);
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
    const uniforms = { uDark: { value: 0 }, uGray: { value: 0 }, uGhost: { value: 0 }, uTint: { value: 0 }, uRimAmt: { value: .5 }, uTintColor: { value: new THREE.Color() }, uRim: { value: new THREE.Color() } };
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

function chip(box, ability) {
  box.querySelector(".herofx-label")?.remove();
  const label = document.createElement("div");
  label.className = "herofx-label";
  const icon = ability.split(" · ").map(n => ART.items[n]?.img).find(Boolean);
  if (icon) { const img = document.createElement("img"); img.src = icon; img.alt = ""; label.append(img); }
  label.append(ability);
  box.append(label);
  return label;
}

function stop() {
  if (!session) return;
  const s = session;
  session = null;
  cancelAnimationFrame(s.frame);
  s.observer.disconnect();
  s.mixer?.stopAllAction();
  s.mixer?.uncacheRoot(s.entry.gltf.scene);
  s.kit?.dispose();
  s.holder.remove(s.entry.gltf.scene);
  renderer.domElement.remove();
  s.box.classList.remove("has3d");
  s.box.querySelector(".herofx-label")?.remove();
}

function build(box, name, entry) {
  const [ability, recipe] = RECIPES[name];
  const turn = YAW[name] ?? 0;
  const canvas = renderer.domElement;
  let w = box.clientWidth, h = box.clientHeight;
  if (!w || !h) return null;
  renderer.setSize(w, h, false);
  box.querySelector(".poster-body").before(canvas);

  const color = new THREE.Color(CAST[name][2][0]);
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
  const camera = new THREE.PerspectiveCamera(FOV, w / h);
  const anchors = {}, scratch = new THREE.Vector3(), origin = new THREE.Vector3();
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
  const boneList = { handL: "hand_L", handR: "hand_R", head: "head", chest: "spine_2", weapon: "weaponTip" };
  const refresh = () => {
    pivot.updateMatrixWorld(true);
    for (const [name2, boneName] of Object.entries(boneList)) {
      const bone = entry.bones[boneName] || (name2 === "weapon" ? entry.bones.weapon_hand_R || entry.bones.hand_R : null);
      if (!bone) continue;
      bone.getWorldPosition(scratch).sub(origin).divideScalar(v);
      (anchors[name2] ||= [0, 0, 0]).splice(0, 3, scratch.x, scratch.y, scratch.z);
      if (name2 === "weapon" && MUZZLE[name]) { anchors.weapon[0] += MUZZLE[name][0]; anchors.weapon[1] += MUZZLE[name][1]; }
    }
    anchors.chest ||= [0, 60, 0];
  };
  refresh();

  const kit = makeKit(scene, anchors);
  const settle = () => { kit.root.position.copy(origin); kit.root.scale.setScalar(v); };
  settle();
  if (!calm.matches) recipe(kit);

  const frame = (t, dt) => {
    mixer?.update(dt);
    for (const { bone, base } of breathers) bone.quaternion.copy(base).multiply(nudge.setFromAxisAngle(axis, Math.sin(t * 1.9) * .018));
    const s = kit.state;
    Object.assign(s, { dark: 0, gray: 0, ghost: 0, tint: 0, dx: 0, dy: 0, spin: 0 });
    refresh();
    kit.update(t);
    const u = entry.uniforms;
    u.uDark.value = s.dark; u.uGray.value = s.gray; u.uGhost.value = s.ghost; u.uTint.value = s.tint; u.uTintColor.value.set(s.tintColor);
    u.uRimAmt.value = .5 + .3 * show(t, 1.5, 3.2, .5);
    const arrive = out(P(t, 0, 1.5));
    pivot.position.set((s.dx + (1 - arrive) * 10) * v, s.dy * v, 0);
    /* поворот і нахил - довкола самого героя, а не початку координат */
    holder.position.set(0, 0, 0);
    holder.rotation.set(0, turn + s.spin + (calm.matches ? 0 : (1 - arrive) * -.45 + Math.sin(t * .7) * .05), 0);
    let shakeX = 0, shakeY = 0;
    for (const q of kit.shakes) {
      const k = (t - q.at) / q.dur;
      if (k > 0 && k < 1) { const n = Math.floor(t * 50); shakeX += (hash(n) - .5) * q.power * (1 - k) * 2 * v; shakeY += (hash(n + 9) - .5) * q.power * (1 - k) * 2 * v; }
    }
    /* камера під'їжджає на вході й далі ледь наближається */
    const zoom = calm.matches ? 1 : 1 + (1 - arrive) * .24 - out(P(t, 1.5, LENGTH)) * .045;
    camera.position.set(origin.x + shakeX, aimY + shakeY, centre.z + distance * zoom);
    camera.lookAt(origin.x + shakeX, aimY + shakeY, centre.z);
    renderer.render(scene, camera);
    bloom(renderer);
  };

  const s = { box, name, entry, holder, mixer, kit, ability, scene, camera, frame: 0, time: 0, last: 0, hover: false };
  s.draw = frame;
  s.observer = new ResizeObserver(() => {
    const nw = box.clientWidth, nh = box.clientHeight;
    if (session !== s || !nw || !nh || (nw === w && nh === h)) return;
    w = nw; h = nh;
    renderer.setSize(w, h, false);
    fit();
    settle();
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
    s.frame = s.time < LENGTH || s.hover ? requestAnimationFrame(tick) : 0;
  };
  s.frame = requestAnimationFrame(tick);
}

/* показати героя на афіші; from - з якої секунди постановки */
async function play(box, name, from = 0) {
  if (!box || !RECIPES[name] || document.hidden) return false;
  const url = ART.heroes[name]?.model;
  const mine = ++ticket;
  if (!url || !getRenderer()) return false;
  /* повтор на тій самій афіші - без перебудови, щоб арт не блимав */
  if (session?.box === box && session.name === name && box.classList.contains("has3d") && !calm.matches) {
    session.time = from;
    session.mixer?.setTime(from);
    session.draw(from, 0);
    if (from < LENGTH) run(session);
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
  if (calm.matches) { s.draw(3, 0); return true; }
  chip(box, s.ability);
  s.time = from;
  s.draw(from, 0);
  if (from < LENGTH) {
    renderer.domElement.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out" });
    run(s);
  }
  return true;
}

/* афіша щойно з'явилась: дати порталу долетіти й показати героя */
function enter(name, wait = 500) {
  const box = document.querySelector("#main .poster");
  if (!box || !RECIPES[name]) return;
  const url = ART.heroes[name]?.model;
  if (url && !broken) loadModel(url).catch(() => {});
  setTimeout(() => { if (box.isConnected) play(box, name); }, wait);
}

document.addEventListener("click", e => {
  const box = e.target.closest?.(".poster");
  if (box && !e.target.closest("button,a")) play(box, box.dataset.hero);
});
/* наведення оживляє героя, поки курсор на афіші */
document.addEventListener("pointerover", e => {
  if (!session || calm.matches || !session.box.contains(e.target) || session.hover) return;
  session.hover = true;
  if (!session.frame) run(session);
});
document.addEventListener("pointerout", e => {
  if (session?.hover && !session.box.contains(e.relatedTarget)) session.hover = false;
});

window.HeroFx = {
  play, enter, stop, LENGTH,
  has: name => name in RECIPES,
  names: () => Object.keys(RECIPES),
  /* для перевірок: намалювати постановку в заданий момент */
  seek(t) { if (!session) return; cancelAnimationFrame(session.frame); session.frame = 0; session.mixer?.setTime(t); session.draw(t, 0); },
  yaw: YAW,
};
