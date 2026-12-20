"use strict";
/* Стан, навігація, завантаження та керування. */
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

let home = null, pending = null, origin = "matches", lastLoad = 0, listScroll = 0, D = null, M = null, tab = "overview", busy = false, account = null;

const TABS = [
  ["overview", "Огляд", overview, '<path d="M4 8l5-1 2 13-5 1zM10 4h6v14h-6M16 7l4 2-3 11-3-1"/>'],
  ["matches", "Матчі", matches, '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="10" cy="18" r="1.6"/>'],
  ["mistakes", "Помилки", mistakes, '<path d="M12 3l10 17H2zM12 10v5M12 17.5v.5"/>'],
  ["deaths", "Смерті", deaths, '<path d="M5 11a7 7 0 1 1 14 0c0 3-2 4-2 6H7c0-2-2-3-2-6zM9 17v4h6v-4"/><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="11" r="1.5"/>'],
  ["heroes", "Мої герої", heroes, '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3.500-8 8-8s8 3 8 8"/>'],
  ["roster", "Персонажі", roster, '<rect x="3" y="3" width="7" height="8" rx="1.5"/><rect x="14" y="3" width="7" height="8" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'],
  ["matchups", "Проти кого", matchups, '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M15 15l5 5M9 15l-5 5"/>'],
  ["people", "Гравці", people, '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c0-4.500 3-7 7-7s7 2.500 7 7M16 5.200a3.500 3.500 0 0 1 0 6.600M18 13.500c2.500.800 4 3 4 6.500"/>'],
  ["habits", "Коли грати", habits, '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 3"/>'],
];

function syncNav() {
  for (const b of $$("#nav button")) {
    b.classList.toggle("on", !!D && b.dataset.tab === tab);
    b.disabled = !D;
  }
  const on = $("#nav button.on");
  $("#ink").style.opacity = on ? 1 : 0;
  if (!on) return;
  const ink = $("#ink"), from = +(ink.dataset.y ?? on.offsetTop);
  ink.style.transform = `translateY(${on.offsetTop}px)`;
  ink.dataset.y = on.offsetTop;
  // індикатор тягнеться, поки летить, - тим сильніше, чим далі
  const far = Math.min(1, Math.abs(on.offsetTop - from) / 300);
  // хвіст тягнеться назад, туди, звідки прилетів: за краї меню не вилазить
  const tail = on.offsetTop > from ? "50% 100%" : "50% 0%";
  if (far && !calm.matches) ink.animate([{ scale: "1 1", transformOrigin: tail }, { scale: `${1 - far * .18} ${1 + far * .7}`, transformOrigin: tail, offset: .3 }, { scale: "1 1", transformOrigin: tail }], { duration: 480, easing: "ease-out" });
}

function intro() {
  const cards = [["too_many_deaths", -13, 22], ["clean", 0, 0], ["costly_death", 13, 22]]
    .map(([code, r, y], i) => tarot(code).replace('class="tarot ', `style="--r:${r}deg;--y:${y}px;--d:${i * 140}ms" class="tarot `)).join("");
  return `<div class="intro"><div class="fan">${cards}</div>
    <h1>Карти долі твоїх матчів</h1>
    <p>Назви себе, і карти розкажуть, де ти програєш.</p></div>`;
}

/* яка карта випадає у фіналі завантаження: помилка, що коштує найбільше перемог */
function fate() {
  const r = costliest();
  return r ? { code: r.code, title: r.title, note: `було у ${r.count} з ${D.totals.games} ${plural(D.totals.games, "матчу", "матчів", "матчів")}` }
    : { code: "clean", title: "Повторюваних помилок не знайдено", note: "" };
}

/* та сама карта того ж дня вдруге не показується: запуск має бути швидким */
function freshFate(id, code) {
  const key = `${id}:${code}:${new Date().toDateString()}`;
  if (localStorage.getItem("deadlock-coach-fate") === key) return false;
  localStorage.setItem("deadlock-coach-fate", key);
  return true;
}

/* повне перемальовування поточної вкладки */
function render(animate = true) {
  Chrono.stop();
  M = null;
  $("#tip").hidden = true;
  const view = D ? TABS.find(t => t[0] === tab)[2]() : intro();
  $("#main").innerHTML = `<div class="${animate ? "view" : ""}">${view}</div>`;
  document.body.classList.toggle("empty-state", !D);
  syncNav();
  if (animate) animateView();
  // після будь-якого перемальовування афіша героя оживає знову
  keepInView();
  if (D && (tab === "heroes" || tab === "roster")) {
    if (animate) Cine.burn($("#main .poster"));
    window.HeroFx?.enter($("#main .poster")?.dataset.hero, animate ? 500 : 80);
  }
}

/* after - те, що треба зробити вже на новому екрані; fly - елемент, що перелітає туди */
function go(name, after, fly) {
  if (!D) return;
  const restore = M && name === origin ? listScroll : 0;
  const back = restore !== 0 || (M && name === origin) ? M.match_id : 0;
  const at = id => TABS.findIndex(t => t[0] === id);
  const way = at(name) < at(tab) ? -1 : 1;
  const ticket = () => $(`.ticket[data-match="${back}"]`);
  // з матчу афіша згортається назад у свій рядок
  const shared = back ? [["card", $("#main .poster"), ticket]] : fly ? [["hero", fly, () => $("#main .poster-art")]] : [];
  closeSearch();
  Cine.swap(back ? "return" : fly ? "fly" : "tab", () => {
    tab = name;
    render(!restore);
    if (restore) animateView();
    $("#scroll").scrollTop = restore;
    // рядки, повернуті на місце, мають бути видимі одразу, щоб афіші було куди летіти
    if (back) $$("#main .reveal").forEach(el => el.classList.add("in"));
    after?.();
  }, shared, way);
}

async function openMatch(id, from) {
  const m = await invoke("get_match", { matchId: id });
  if (!m) return;
  const before = M?.match_id;
  if (!M) { origin = tab; listScroll = $("#scroll").scrollTop; }
  Chrono.stop();
  M = m;
  tab = "matches";
  const order = before ? around(m.match_id).map(q => q.match_id) : [];
  const way = before && order.indexOf(before) > order.indexOf(m.match_id) ? -1 : 1;
  const row = from?.closest(".ticket");
  const shared = row ? [["card", row, () => $("#main .poster")], ["hero", from, () => $("#main .poster-art")]] : [];
  Cine.swap(row ? "match" : "slide", () => {
    $("#main").innerHTML = `<div class="${from ? "" : "view"}">${matchView(m)}</div>`;
    $("#scroll").scrollTop = 0;
    syncNav();
    animateView();
    Chrono.draw(m);
    fillNames(m);
    if (!row) Cine.burn($("#main .poster"));
    window.HeroFx?.enter(m.hero);
  }, shared, way);
}

function status(text, error = false) {
  for (const el of [$("#status"), $("#search-note")]) {
    el.classList.toggle("err", error);
    el.textContent = text;
  }
}

const PLAYERS = "deadlock-coach-players";
function recent() {
  try { return JSON.parse(localStorage.getItem(PLAYERS)) || []; } catch { return []; }
}
function remember(id, name) {
  localStorage.setItem(PLAYERS, JSON.stringify([{ id, name }, ...recent().filter(p => p.id !== id)].slice(0, 5)));
}
function showRecent() {
  $("#pick").innerHTML = recent().filter(p => p.id !== account)
    .map(p => `<button class="btn ghost" data-account="${p.id}">${esc(p.name)}</button>`).join("");
}
const openSearch = () => { if (account && !$("#who").value) $("#who").value = account; $("#search").classList.add("open"); showRecent(); setTimeout(() => $("#who").select(), 60); };
const closeSearch = () => { $("#search").classList.remove("open"); $("#pick").innerHTML = ""; };

function showProfile() {
  const p = D.profile, name = p.name || p.account_id;
  $("#profile").innerHTML = `${medal(String(name))}<div><strong>${esc(name)}</strong><small>${p.badge ? `ранг ${Math.floor(p.badge / 10)}.${p.badge % 10} · ` : ""}${num(D.totals.hours)} ${plural(Math.round(D.totals.hours), "година", "години", "годин")} у ${D.totals.games} ${plural(D.totals.games, "матчі", "матчах", "матчах")}</small></div>`;
}

const loadedNote = () => `Проаналізовано ${D.totals.games} з ${D.available} ${plural(D.available, "матчу", "матчів", "матчів")} у базі${D.failed ? `, без деталей: ${D.failed}` : ""}.`;

/* peek - заглянути в профіль іншого гравця, не роблячи його своїм */
async function load(accountId, peek = false) {
  if (busy) {
    pending = [accountId, peek];
    closeSearch();
    status("Зараз закінчу оновлення й відкрию цього гравця…");
    return;
  }
  busy = true;
  const before = account;
  account = accountId;
  $("#go").disabled = $("#refresh").disabled = true;
  closeSearch();
  status("");
  Chrono.stop();
  M = null;
  const previous = D;
  D = null;
  Loader.start();
  $("#main").innerHTML = "";
  document.body.classList.remove("empty-state");
  document.body.classList.add("loading");
  syncNav();
  try {
    D = await invoke("load", { accountId, limit: +$("#limit").value, remember: !peek, steam: $("#steam").checked });
    if (!peek) home = accountId;
    Object.assign(state, { result: "all", hero: "", mistake: "", sort: "new", shown: 60, heroSel: null, phase: "all", killer: "", people: "all", psort: "games", pname: "", person: null });
    learnNames(D.people || []);
    tab = "overview";
    lastLoad = Date.now();
    if (!peek) remember(accountId, String(D.profile.name || accountId));
    $("#home").hidden = !home || home === accountId;
    $("#scroll").scrollTop = 0;
    showProfile();
    render(false);
    // коли фінальна карта зникає, огляд з'являється вже з анімацією
    const show = () => { if (D && !M && tab === "overview") render(); };
    const card = fate();
    if (freshFate(accountId, card.code)) Loader.finish(card).then(show);
    else { Loader.stop(); show(); }
    status(loadedNote());
    tellAboutSteam();
  } catch (e) {
    Loader.stop();
    D = previous;
    account = before;
    render();
    status(String(e), true);
  } finally {
    busy = false;
    document.body.classList.remove("loading");
    $("#go").disabled = $("#refresh").disabled = false;
    runPending();
  }
}

function runPending() {
  const next = pending;
  pending = null;
  if (next) load(...next);
}

/* оновлення без екрана завантаження: те, що на екрані, лишається на місці */
async function refresh(manual = false) {
  if (busy || !D) return;
  busy = true;
  const button = $("#refresh");
  button.disabled = $("#go").disabled = true;
  button.textContent = "Оновлюю…";
  try {
    const known = new Set(D.matches.map(m => m.match_id));
    const data = await invoke("load", { accountId: account, limit: +$("#limit").value, remember: account === home, fresh: manual, steam: $("#steam").checked });
    const fresh = data.matches.filter(m => !known.has(m.match_id));
    D = data;
    learnNames(D.people || []);
    lastLoad = Date.now();
    showProfile();
    status(loadedNote()); // прибирає помилку попередньої спроби
    if (!M && fresh.length) {
      const top = $("#scroll").scrollTop;
      render(false);
      $("#scroll").scrollTop = top;
    }
    if (fresh.length) toast(`Нових матчів: ${fresh.length}. Останній: ${fresh[0].hero}, ${fresh[0].won ? "перемога" : "поразка"}`, fresh[0].match_id);
    else if (manual) toast($("#steam").checked
      ? "Нових матчів поки немає. Щоб не чекати на сервер, відкрий катку в історії матчів у грі й натисни «Оновити дані»."
      : "Нових матчів поки немає. Вони з'являються на сервері не одразу після гри.");
  } catch (e) {
    if (manual) status(String(e), true);
  } finally {
    busy = false;
    button.disabled = $("#go").disabled = false;
    button.textContent = "Оновити дані";
    lastLoad = Date.now(); // після невдачі не смикати сервер щохвилини
    runPending();
  }
}

/* свіжі матчі з кешу Steam: увімкнено, поки не вимкнули */
$("#steam").checked = localStorage.getItem("deadlock-coach-steam") !== "0";
$("#steam").addEventListener("change", e => localStorage.setItem("deadlock-coach-steam", e.target.checked ? "1" : "0"));

/* один раз кажемо, що саме програма почала передавати */
function tellAboutSteam() {
  if (!$("#steam").checked || localStorage.getItem("deadlock-coach-steam-told")) return;
  localStorage.setItem("deadlock-coach-steam-told", "1");
  toast("Тепер програма бере свіжі матчі з кешу Steam і передає їхні номери на deadlock-api. Вимкнути можна в «Інший гравець».");
}

let toastTimer;
function toast(text, matchId) {
  const el = $("#toast");
  el.innerHTML = `<span>${esc(text)}</span>${matchId ? `<button class="btn" data-match="${matchId}">Розібрати</button>` : ""}`;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, matchId ? 20000 : 5000);
}
const stale = () => account && Date.now() - lastLoad > 10 * 60 * 1000;
setInterval(() => { if (stale()) refresh(); }, 60 * 1000);
addEventListener("focus", () => { if (stale()) refresh(); });

async function search() {
  const text = $("#who").value.trim();
  if (!text) return;
  status("Шукаю профіль…");
  try {
    const players = await invoke("find", { text });
    if (!players.length) return status("Нікого не знайдено. Встав посилання на профіль Steam.", true);
    if (players.length === 1) return load(players[0].account_id);
    status("Знайдено кількох гравців, обери себе:");
    $("#pick").innerHTML = players.map(p => `<button class="btn ghost" data-account="${p.account_id}">${esc(p.name || "без імені")} (${p.account_id})</button>`).join("");
  } catch (e) {
    status(String(e), true);
  }
}

async function checkUpdate(manual) {
  try {
    const update = await invoke("check_update");
    const badge = $("#update");
    if (update) {
      badge.hidden = false;
      badge.textContent = `Оновити ${update.version}`;
      badge.dataset.tip = update.notes || "Вийшла нова версія";
    } else if (manual) {
      status("У тебе остання версія.");
    }
  } catch (e) {
    if (manual) status("Не вдалося перевірити оновлення: " + e, true);
  }
}

/* ---------- події ---------- */

$("#nav").insertAdjacentHTML("beforeend", TABS.map(([id, name, , art], i) =>
  `<button data-tab="${id}" data-tip="клавіша ${i + 1}"><svg viewBox="0 0 24 24">${art}</svg>${name}</button>`).join(""));

document.addEventListener("click", e => {
  if (!e.target.closest("#search,#change")) closeSearch();
  if (e.target.closest("summary")) return; // картки гравців відкриваються самі
  const el = e.target.closest("button,[data-times],[data-at]");
  if (!el) return;
  const d = el.dataset;
  if (el.closest("#toast")) $("#toast").hidden = true;
  if (d.at) {
    $$(".chip.on").forEach(c => c.classList.remove("on"));
    el.classList.add("on");
    Chrono.highlight([+d.at]);
  }
  else if (d.tab) go(d.tab);
  else if (d.goal) {
    setGoal(d.goal);
    tab = "overview";
    render();
    $("#scroll").scrollTop = 0;
    // карта цілі загартовується: проступає з золотого вогню
    Cine.burn($(".focus .tarot"), { color: [236, 190, 92], from: [.5, .5], time: 1500 });
    toast("Ціль обрано. Рахую матчі, зіграні після цього.");
  }
  else if (d.killer) { state.killer = state.killer === d.killer ? "" : d.killer; const top = $("#scroll").scrollTop; render(false); $("#scroll").scrollTop = top; }
  else if (d.ungoal !== undefined) { setGoal(null); render(); }
  else if (d.match) openMatch(+d.match, el.querySelector(".portrait img"));
  else if (d.hero) showHero(+d.hero);
  else if (d.roster) showRoster(+d.roster);
  else if (d.about) { state.rhero = +d.about; go("roster", null, el.querySelector(".medal")); }
  else if (d.retry !== undefined) { ROSTER.failed = false; render(false); }
  else if (d.copy) {
    navigator.clipboard.writeText(d.copy).then(() => toast("Скопійовано: " + d.copy), () => toast("Не вдалося скопіювати. Виділи текст і натисни Ctrl+C."));
  }
  else if (d.account) load(+d.account, !el.closest("#pick"));
  else if (d.person) {
    Object.assign(state, { person: +d.person, people: "all", psort: "games", pname: "" });
    M = null;
    go("people", () => $(`.person[data-id="${d.person}"]`)?.scrollIntoView({ block: "center" }));
  }
  else if (d.back !== undefined) go(origin);
  else if (d.reset !== undefined) { Object.assign(state, { result: "all", hero: "", mistake: "", shown: 60 }); render(false); }
  else if (d.allkillers !== undefined) { state.killer = ""; const top = $("#scroll").scrollTop; render(false); $("#scroll").scrollTop = top; }
  else if (d.more !== undefined) { state.shown += 60; const top = $("#scroll").scrollTop; render(false); $("#scroll").scrollTop = top; }
  else if (d.herofilter) { Object.assign(state, { hero: d.herofilter, mistake: "", result: "all", shown: 60 }); M = null; go("matches"); }
  else if (d.filter) { Object.assign(state, { mistake: d.filter, result: "all", hero: "", shown: 60 }); M = null; go("matches"); }
  else if (d.jump) $("#sec-" + d.jump)?.scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
  else if (d.set === "boardSort") {
    state.boardSort = d.value;
    $("#sec-teams").outerHTML = teamsBlock(M);
    fillNames(M);
  }
  else if (d.set) {
    state[d.set] = d.value;
    state.shown = 60;
    const top = $("#scroll").scrollTop;
    render(false);
    $("#scroll").scrollTop = top;
  }
  else if (el.id === "play") Chrono.play();
  else if (d.times) Chrono.highlight(d.times.split(",").map(Number));
});

document.addEventListener("change", e => {
  const key = e.target.dataset?.select;
  if (!key) return;
  state[key] = e.target.value;
  state.shown = 60;
  state.killer = "";
  render(false);
});

let scrubbing = false;
document.addEventListener("pointerdown", e => {
  if (e.button !== 0 || !e.target.closest?.("#chrono svg")) return;
  scrubbing = true;
  Chrono.seekAt(e.clientX);
});
document.addEventListener("pointermove", e => { if (scrubbing) Chrono.seekAt(e.clientX); });
for (const type of ["pointerup", "pointercancel"]) document.addEventListener(type, () => { scrubbing = false; });

document.addEventListener("input", e => {
  if (e.target.id === "seek") { Chrono.stop(); Chrono.seek(+e.target.value); }
});

document.addEventListener("keydown", e => {
  if (Loader.skip()) { e.preventDefault(); return; }
  if (e.ctrlKey && e.code === "KeyK") { e.preventDefault(); openSearch(); return; }
  if (e.key === "F5") { e.preventDefault(); refresh(true); return; }
  if (e.key === "Escape") { if ($("#search").classList.contains("open")) closeSearch(); else if (M) go(origin); return; }
  if (e.target.closest?.("input,select,textarea") || e.ctrlKey || e.altKey) return;
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-at]:not(button),[data-times]")) {
    e.preventDefault();
    e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    return;
  }
  if (!M && (tab === "heroes" || tab === "roster") && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const tiles = $$(".hero-tile:not([hidden])"), at = tiles.findIndex(t => t.classList.contains("on"));
    tiles[at + (e.key === "ArrowLeft" ? -1 : 1)]?.click();
  }
  const number = +e.key;
  if (number >= 1 && number <= TABS.length) go(TABS[number - 1][0]);
  if (M && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
    const order = around(M.match_id), at = order.findIndex(q => q.match_id === M.match_id);
    const next = order[at + (e.key === "ArrowLeft" ? -1 : 1)];
    if (next) openMatch(next.match_id);
  }
  if (M && e.key === " " && !e.target.closest?.("button")) { e.preventDefault(); Chrono.play(); }
});

$("#scroll").addEventListener("scroll", () => { $("#up").hidden = $("#scroll").scrollTop < 700; }, { passive: true });
$("#up").addEventListener("click", () => $("#scroll").scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }));
$("#update").addEventListener("click", async e => {
  const badge = e.currentTarget, label = badge.textContent;
  badge.disabled = true;
  badge.textContent = "Чекай…";
  try { await invoke("install_update"); }
  catch (err) { badge.disabled = false; badge.textContent = label; status("Оновлення не встановилось: " + err, true); }
});
$("#form").addEventListener("submit", e => { e.preventDefault(); search(); });
$("#change").addEventListener("click", openSearch);
$("#home").addEventListener("click", () => load(home));
$("#refresh").addEventListener("click", () => refresh(true));
$("#check").addEventListener("click", () => checkUpdate(true));

let resizing;
addEventListener("resize", () => {
  clearTimeout(resizing);
  resizing = setTimeout(() => { syncNav(); if (M) Chrono.draw(M); }, 150);
});

listen("progress", ({ payload: p }) => {
  if (busy) Loader.progress(p);
});

render();
showRecent();
loadArt().then(ok => {
  if (ok && D && !busy) { showProfile(); if (M) openMatch(M.match_id); else render(false); animateView(); }
  if (ok) loadRoster(); // щоб вкладка «Персонажі» відкривалась одразу
});
invoke("settings").then(s => {
  $("#version").textContent = "v" + s.version;
  if (s.account_id) {
    $("#who").value = s.account_id;
    $("#limit").value = s.limit;
    load(s.account_id); // останній гравець відкривається сам
  }
});
checkUpdate(false);
