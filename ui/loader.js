"use strict";
/* Екран завантаження: колода тасується, розходиться колом, карти відкриваються разом із прогресом,
   а наприкінці випадає твоя карта. Рухаються лише transform та opacity, і все зникає разом з екраном. */

const Loader = (() => {
  const CODES = Object.keys(ARCANA);
  const STEP = 360 / CODES.length;
  const DEAL = 1600; // поки колода тасується й розходиться, коло стоїть
  let box = null, frame = 0, goal = 0, shown = 0, lit = 0, angle = 0, started = 0, timers = [], done = null, ending = false, pace = null;

  /* скільки ще чекати - за темпом уже завантажених матчів */
  function left(p) {
    pace ||= { at: performance.now(), done: p.done };
    const spent = performance.now() - pace.at, got = p.done - pace.done;
    if (spent < 4000 || !got) return "";
    const seconds = (p.total - p.done) * spent / got / 1000;
    return seconds > 90 ? ` · ще ≈ ${Math.round(seconds / 60)} хв` : seconds > 20 ? " · ще менше двох хвилин" : "";
  }

  const art = (code, cls = "") => {
    const a = ARCANA[code];
    return `<span class="roman">${a.roman}</span><svg class="engraving ${cls}" viewBox="0 0 240 240">${ENGRAVING}<g class="bold">${a.art}</g></svg><strong>${a.name}</strong>`;
  };
  const SEAL = `<svg class="engraving" viewBox="0 0 240 240">${ENGRAVING}<g class="bold"><path d="M120 66l58 58-58 58-58-58zM120 86l38 38-38 38-38-38z"/><circle cx="120" cy="124" r="14"/></g></svg>`;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const many = (n, html) => Array.from({ length: n }, (_, i) => html(i)).join("");

  function markup() {
    const cards = CODES.map((code, i) => `<div class="oc" style="--i:${i};--a:${i * STEP}deg;--side:${i % 2 ? 1 : -1}">
      <div class="oc-flip"><div class="oc-side seal">${SEAL}</div><div class="oc-side art">${art(code)}</div></div></div>`).join("");
    const sparks = many(22, i => `<i style="--x:${(i * 4.6 + (i % 5) * 2.3) % 100}%;--t:${3.4 + (i % 7) * .55}s;--w:${-(i % 11) * .47}s;--s:${2 + i % 3}px"></i>`);
    return `<div class="ld-sparks">${sparks}</div>
      <div class="ld-astro"><i></i><i></i><i></i></div>
      <div class="ld-scene">
        <div class="ld-floor"></div>
        <div class="ld-tilt">
          <div class="ld-ring">${cards}</div>
          <div class="ld-eye"><svg viewBox="0 0 120 120"><circle class="track" cx="60" cy="60" r="52"/><circle class="arc" cx="60" cy="60" r="52" pathLength="100"/></svg><b><span id="ld-pct">0</span><small>%</small></b></div>
        </div>
      </div>
      <div class="ld-text">
        <h1>Тасую колоду…</h1>
        <p id="ld-status" role="status">Готуюся читати твої матчі</p>
        <p id="ld-flavor">Перший аналіз триває довше, далі матчі беруться з кешу.</p>
      </div>`;
  }

  function light(i) {
    const card = box.querySelectorAll(".oc")[i];
    if (!card || card.classList.contains("lit")) return;
    card.classList.add("lit");
    const a = ARCANA[CODES[i]];
    box.querySelector("#ld-flavor").innerHTML = `Відкрито <b>${a.roman} · ${a.name}</b>`;
  }

  /* коло повертає щойно відкриту карту обличчям до глядача */
  function tick(now) {
    if (!box || ending) return;
    const dealt = Math.max(0, now - started - DEAL);
    shown += Math.min(Math.max(0, goal - shown) * .07, .011);
    if (dealt) while (lit < Math.min(CODES.length, Math.floor(shown * CODES.length + .02))) light(lit++);
    if (!lit) angle -= dealt ? .35 : 0;
    else {
      let target = -STEP * (lit - 1);
      if (target > angle + 1) target -= 360 * Math.ceil((target - angle - 1) / 360);
      angle += (target - angle) * .06;
    }
    const turn = angle + Math.sin(dealt / 1100) * 6;
    box.querySelector(".ld-ring").style.transform = `rotateY(${turn}deg)`;
    box.querySelectorAll(".oc").forEach((card, i) => {
      const depth = (Math.cos((turn + i * STEP) * Math.PI / 180) + 1) / 2;
      card.style.setProperty("--dim", (.3 + .7 * depth).toFixed(3));
    });
    box.querySelector("#ld-pct").textContent = Math.round(shown * 100);
    box.querySelector(".arc").style.strokeDashoffset = 100 - shown * 100;
    frame = requestAnimationFrame(tick);
  }

  function close() {
    cancelAnimationFrame(frame);
    timers.forEach(clearTimeout);
    timers = [];
    box?.remove();
    box = null;
    const resolve = done;
    done = null;
    ending = false;
    resolve?.();
  }

  function leave() {
    if (!box || box.classList.contains("out")) return;
    box.classList.add("out");
    later(calm.matches ? 0 : 480, close);
  }

  function gather(fate) {
    ending = true;
    cancelAnimationFrame(frame);
    const cards = [...box.querySelectorAll(".oc")];
    box.querySelector("#ld-pct").textContent = "100";
    box.querySelector(".arc").style.strokeDashoffset = 0;
    cards.forEach((c, i) => later(i * 45, () => light(i)));
    later(520, () => {
      const ring = box.querySelector(".ld-ring");
      cards.forEach(c => c.classList.add("set"));
      ring.classList.add("home");
      void ring.offsetWidth;
      ring.style.transform = `rotateY(${Math.round(angle / 360) * 360}deg)`;
      box.classList.add("gather");
    });
    later(1180, () => reveal(fate));
    later(4100, leave);
  }

  function reveal(fate) {
    const a = ARCANA[fate.code];
    const shards = many(30, i => {
      const turn = i / 30 * Math.PI * 2, far = 190 + (i % 4) * 55;
      return `<i style="--dx:${Math.round(Math.cos(turn) * far)}px;--dy:${Math.round(Math.sin(turn) * far)}px;--r:${i * 47}deg;--d:${(i % 5) * 25}ms"></i>`;
    });
    box.classList.add("revealed");
    box.insertAdjacentHTML("beforeend", `<div class="ld-fate">
      <div class="ld-stage"><div class="ld-rays"></div><div class="ld-wave"></div><div class="ld-wave two"></div><div class="ld-shards">${shards}</div>
        <div class="ld-card"><div class="oc-side art">${art(fate.code)}</div><div class="oc-side seal">${SEAL}</div></div></div>
      <div class="ld-verdict"><small>Твоя карта</small><h2>${a.name}</h2><p>${esc(fate.title)}</p><p class="mute">${esc(fate.note)}</p>
        <span class="ld-hint">натисни, щоб відкрити розклад</span></div></div>`);
  }

  return {
    start() {
      close();
      goal = .02; shown = 0; lit = 0; angle = 0; pace = null;
      started = performance.now();
      document.body.insertAdjacentHTML("beforeend", `<div id="loader">${markup()}</div>`);
      box = $("#loader");
      box.addEventListener("click", () => { if (done) leave(); });
      frame = requestAnimationFrame(tick);
    },

    progress(p) {
      if (!box || done) return;
      const value = p.total ? .06 + .86 * p.done / p.total : p.text.startsWith("Порівнюю") ? .95 : .05;
      goal = Math.max(goal, value);
      box.querySelector("#ld-status").textContent = p.total ? `${p.text} ${p.done} з ${p.total}${left(p)}` : p.text;
    },

    /* дані готові: дати колоді розійтися, зібрати її та показати карту */
    finish(fate) {
      if (!box) return Promise.resolve();
      return new Promise(resolve => {
        done = resolve;
        if (calm.matches || document.hidden) return close();
        goal = 1;
        box.querySelector("#ld-status").textContent = "Колода зібрана";
        later(Math.max(0, DEAL + 500 - (performance.now() - started)), () => gather(fate));
      });
    },

    /* клавіша під час фіналу пропускає його */
    skip() {
      if (!done || !box) return false;
      leave();
      return true;
    },

    stop: close,
  };
})();
