"use strict";
/* Вкладка «Персонажі»: усі герої гри, їхні вміння, предмети й контрпіки високих рангів.
   Дані з deadlock-api.com; копія лежить добу, а без мережі береться стара. */

const RANKS = "min_average_badge=90"; // ті самі «топи», що й у порівнянні на вкладці «Мої герої»
const DAY = 24 * 3600 * 1000;
const MIN_DUELS = 200; // менше зустрічей - випадковість, а не контрпік
const ROSTER = { heroes: null, meta: {}, counters: {}, builds: {}, failed: false };
let rosterLoading = null;

async function cached(key, path, shrink) {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(key)); } catch { /* пошкоджену копію перезапишемо */ }
  if (old && Date.now() - old.at < DAY) return old.data;
  try {
    const replies = await Promise.all([path].flat().map(async p => {
      const reply = await fetch("https://api.deadlock-api.com" + p);
      if (!reply.ok) throw new Error(reply.status);
      return reply.json();
    }));
    const data = shrink(...replies);
    try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), data })); } catch { /* сховище повне - обійдемось без копії */ }
    return data;
  } catch (e) {
    if (old) return old.data;
    throw e;
  }
}

/* тексти з гри приходять із розміткою та службовими вставками */
const clean = text => String(text || "")
  .replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<br\s*\/?>/g, " ").replace(/<[^>]*>/g, "")
  .replace(/_icon:'\s*[a-z ]+/g, "").replace(/\{s\}%/g, "певний відсоток").replace(/\{[a-z_]+\}/g, "…")
  .replace(/([.!?])(?=[А-ЯІЇЄҐ])/g, "$1 ").replace(/\s+/g, " ").replace(/ ([,.;:!?])/g, "$1").trim();

function shrinkHeroes(heroes, items) {
  const byClass = new Map(items.map(i => [i.class_name, i]));
  const ability = a => {
    const info = a.tooltip_details?.info_sections?.map(s => s.loc_string).filter(Boolean).join(" ");
    return {
      cls: a.class_name, name: a.name, img: a.image_webp || a.image,
      desc: clean(a.description?.desc) || clean(info),
      up: [a.description?.t2_desc, a.description?.t3_desc].map(clean).filter(Boolean),
      cooldown: +a.properties?.AbilityCooldown?.value || 0,
    };
  };
  return heroes.filter(h => h.player_selectable && !h.disabled).map(h => ({
    id: h.id, local: h.name,
    role: clean(h.description?.role), playstyle: clean(h.description?.playstyle),
    // новіші герої ще без опису гри - тоді перший абзац історії
    lore: clean(String(h.description?.lore || "").split(/(?:<br\s*\/?>\s*){2,}|\n\n/)[0]),
    tags: (h.tags || []).concat(h.gun_tag || []), complexity: h.complexity || 0,
    abilities: [1, 2, 3, 4].map(n => byClass.get(h.items?.["signature" + n])).filter(Boolean).map(ability),
  }));
}

const shrinkMeta = rows => {
  const total = rows.reduce((sum, r) => sum + r.matches, 0) / 12 || 1;
  return Object.fromEntries(rows.map(r => [r.hero_id, { games: r.matches, winrate: r.matches ? r.wins / r.matches : 0, pick: r.matches / total }]));
};

const shrinkCounters = rows => {
  const out = {};
  for (const r of rows) (out[r.hero_id] ||= []).push([r.enemy_hero_id, r.wins, r.matches_played]);
  return out;
};

/* повторний виклик під час завантаження чекає той самий запит */
function loadRoster() {
  if (ROSTER.heroes) return Promise.resolve(true);
  return rosterLoading ||= (async () => {
    try {
      const [heroes, meta, counters] = await Promise.all([
        cached("dc-roster-3", ["/v1/assets/heroes?language=ukrainian", "/v1/assets/items?language=ukrainian"], shrinkHeroes),
        cached("dc-meta-1", "/v1/analytics/hero-stats?" + RANKS, shrinkMeta),
        cached("dc-counters-1", "/v1/analytics/hero-counter-stats?" + RANKS, shrinkCounters),
      ]);
      Object.assign(ROSTER, { heroes, meta, counters, failed: false });
      // ролик міг з'явитися раніше за українські назви
      $$(".clip-tag").forEach(b => {
        const title = abilityName(b.dataset.ability);
        b.lastChild.textContent = "▶ " + title;
        b.setAttribute("aria-label", "Показати ролик: " + title);
      });
      return true;
    } catch {
      ROSTER.failed = true;
      return false;
    } finally {
      rosterLoading = null;
    }
  })();
}

async function loadBuild(id) {
  return ROSTER.builds[id] ||= await cached("dc-build-1-" + id, `/v1/analytics/item-stats?hero_ids=${id}&${RANKS}`,
    rows => rows.map(r => [r.item_id, r.matches, r.wins, Math.round(r.avg_buy_time_s)]));
}

/* українська назва вміння за англійською (нею підписані ролики) */
function abilityName(english) {
  const cls = ART.items[english]?.cls;
  return ROSTER.heroes?.flatMap(h => h.abilities).find(a => a.cls === cls)?.name || english;
}

/* англійські імена - ті самі, що в матчах і на артах */
const heroNames = () => new Map(Object.entries(ART.heroes).map(([name, h]) => [h.id, name]));

function rosterList() {
  const names = heroNames();
  const list = (ROSTER.heroes || []).filter(h => names.has(h.id)).map(h => ({ ...h, name: names.get(h.id), ...(ROSTER.meta[h.id] || { games: 0, winrate: null, pick: null }) }));
  const by = { name: (a, b) => a.name.localeCompare(b.name), winrate: (a, b) => b.winrate - a.winrate, pick: (a, b) => b.pick - a.pick }[state.rsort];
  return list.sort(by);
}

function abilitiesBlock(h) {
  return panel("c12", "Вміння", `<div class="abilities">${h.abilities.map((a, i) => `<article class="ability">
      <span class="ability-icon">${picture(a.img, "")}</span>
      <div><h3>${esc(a.name)}</h3><small>${i === 3 ? "ультимейт" : "вміння " + (i + 1)}${a.cooldown ? ` · перезарядка ${num(a.cooldown, a.cooldown % 1 ? 1 : 0)} с` : ""}</small>
        <p>${esc(a.desc || "Гра не дає опису.")}</p>
        ${a.up.length ? `<details><summary>Покращення</summary>${a.up.map(u => `<p>${esc(u)}</p>`).join("")}</details>` : ""}</div></article>`).join("")}</div>`,
    `<span class="mute">натискай «Покращення», щоб розгорнути</span>`);
}

function countersBlock(h, names) {
  const duels = (ROSTER.counters[h.id] || []).filter(([enemy, , played]) => played >= MIN_DUELS && names.has(enemy))
    .map(([enemy, wins, played]) => ({ enemy, name: names.get(enemy), winrate: wins / played, played })).sort((a, b) => b.winrate - a.winrate);
  const rows = list => list.map(r => `<button class="duel" data-roster="${r.enemy}" data-tip="${esc(h.name)} проти ${esc(r.name)}: ${num(r.played)} зустрічей">
      ${medal(r.name)}<span>${esc(r.name)}</span><b class="${r.winrate >= .5 ? "w" : "l"}">${pct(r.winrate)}</b></button>`).join("") || `<p class="none-found">Замало матчів.</p>`;
  return panel("c6", "Сильний проти", rows(duels.slice(0, 5)), `<span class="mute">вінрейт героя</span>`)
    + panel("c6", "Слабкий проти", rows(duels.slice(-5).reverse()), `<span class="mute">вінрейт героя</span>`);
}

const BUILD_PHASES = [["Початок", "до 9 хв", 540], ["Середина", "9–20 хв", 1200], ["Пізня гра", "після 20 хв", Infinity]];

function buildBody(h) {
  const rows = ROSTER.builds[h.id];
  if (!rows) return `<p class="none-found">Завантажую предмети…</p>`;
  const picked = rows.map(([id, games, wins, at]) => ({ ...ART.shop?.[id], games, wins, at, share: h.games ? games / h.games : 0 }))
    .filter(i => i.name && i.share >= .2).sort((a, b) => b.share - a.share).slice(0, 18);
  if (!picked.length) return `<p class="none-found">Замало матчів, щоб порадити предмети.</p>`;
  let from = 0;
  return `<div class="phases">${BUILD_PHASES.map(([title, when, to]) => {
    const list = picked.filter(i => i.at >= from && i.at < to).sort((a, b) => a.at - b.at);
    from = to;
    return `<div><h3>${title} <small>${when}</small></h3>${list.map(i => `<div class="pick-item">${itemIcon(i.name)}<span><strong>${esc(i.name)}</strong>
        <small>беруть ${pct(i.share)} · вінрейт ${pct(i.games ? i.wins / i.games : 0)}</small></span></div>`).join("") || `<p class="mute">—</p>`}</div>`;
  }).join("")}</div><p class="mute build-note">Предмети, які беруть пізно, мають завищений вінрейт: до них частіше доживають у вдалих матчах.</p>`;
}

function rosterDetail(h) {
  const names = heroNames();
  const mine = D.heroes.find(q => q.hero_id === h.id);
  const against = D.enemies.find(q => q.name === h.name);
  const stat = (label, value) => `<div class="stat"><small>${label}</small><b>${value}</b></div>`;
  const body = `<div class="poster-stats">${h.winrate == null ? "" : ring(h.winrate, "вінрейт")}${stat("беруть топи", pct(h.pick))}
    ${stat("твоїх матчів", mine?.games || 0)}${mine ? stat("твій вінрейт", pct(mine.winrate)) : ""}
    ${mine ? `<button class="btn ghost" data-herofilter="${esc(h.name)}">Матчі на цьому герої</button>` : ""}</div>`;
  return `${poster(h.name, body, "compact")}
    <div class="grid">${panel("c12", esc(h.role || (h.playstyle ? "Як грати" : "Про героя")), `<p class="playstyle">${esc(h.playstyle || h.lore)}</p>
      <p class="tags">${h.tags.map(t => `<span>${esc(t)}</span>`).join("")}${h.complexity ? `<span data-tip="Складність героя за оцінкою гри">складність ${"◆".repeat(h.complexity)}</span>` : ""}</p>
      ${against?.games ? `<p class="mute">Проти тебе цей герой грав ${against.games} ${plural(against.games, "раз", "рази", "разів")}: перемог у тебе ${pct(against.winrate)}.</p>` : ""}`)}</div>
    <div class="grid">${abilitiesBlock(h)}</div>
    <div class="grid">${panel("c12", "Що беруть на високих рангах", `<div id="build">${buildBody(h)}</div>`)}</div>
    <div class="grid">${countersBlock(h, names)}</div>`;
}

/* предмети довантажуються, коли героя вже показано */
function fillBuild(h) {
  if (ROSTER.builds[h.id]) return;
  loadBuild(h.id).then(() => {
    const box = $("#build");
    if (box && tab === "roster" && state.rhero === h.id) box.innerHTML = buildBody(h);
  }).catch(() => {
    const box = $("#build");
    if (box && state.rhero === h.id) box.innerHTML = `<p class="none-found">Не вдалося отримати предмети. Перевір інтернет і відкрий героя ще раз.</p>`;
  });
}

function roster() {
  if (!ROSTER.heroes || !Object.keys(ART.heroes).length) {
    if (ROSTER.failed) return `<h1>Персонажі</h1><p class="none-found">Не вдалося завантажити героїв. Перевір інтернет.</p><p style="text-align:center"><button class="btn ghost" data-retry>Спробувати ще раз</button></p>`;
    // перемальовуємо лише з готовими даними або з помилкою, інакше вийшло б коло без кінця
    loadRoster().then(async ok => {
      if (ok && !Object.keys(ART.heroes).length) await loadArt();
      if (!Object.keys(ART.heroes).length) ROSTER.failed = true;
      if (D && !M && tab === "roster") render(false);
    });
    return `<h1>Персонажі</h1><p class="none-found">Завантажую героїв…</p>`;
  }
  const list = rosterList();
  const h = list.find(q => q.id === state.rhero) || list[0];
  state.rhero = h.id;
  setTimeout(() => fillBuild(h));
  const option = (value, label) => `<option value="${value}" ${state.rsort === value ? "selected" : ""}>${label}</option>`;
  return `<div class="hero-layout"><nav class="heroes roster" aria-label="Персонажі">
      <input id="rsearch" type="search" aria-label="Пошук героя" placeholder="Пошук героя" autocomplete="off" spellcheck="false">
      <select id="rsort" aria-label="Порядок героїв">${option("name", "За абеткою")}${option("winrate", "За вінрейтом")}${option("pick", "За популярністю")}</select>
      ${list.map(q => `<button class="hero-tile ${q.id === h.id ? "on" : ""}" data-roster="${q.id}" data-find="${esc((q.name + " " + q.local).toLowerCase())}">${medal(q.name)}<span><strong>${esc(q.name)}</strong>
        <small>${q.winrate == null ? "немає даних" : `<span class="${q.winrate >= .5 ? "w" : "l"}">${pct(q.winrate)}</span> · беруть ${pct(q.pick)}`}</small></span></button>`).join("")}
      <p id="rnone" class="none-found" hidden>Нікого не знайдено.</p></nav>
    <div class="hero-detail">${rosterDetail(h)}</div></div>`;
}

/* перемикання героя міняє тільки праву частину: список не блимає і не стрибає */
function swapHero(tile, html, name) {
  $$(".hero-tile.on").forEach(el => el.classList.remove("on"));
  tile?.classList.add("on");
  tile?.scrollIntoView({ block: "nearest" });
  $(".hero-detail").innerHTML = html;
  $("#scroll").scrollTop = 0;
  $("#tip").hidden = true;
  animateView();
  Cine.burn($(".hero-detail .poster"));
  window.HeroFx?.enter(name, 80);
}

function showHero(id) {
  const h = D.heroes.find(q => q.hero_id === id);
  if (!h) return;
  state.heroSel = id;
  swapHero($(`.hero-tile[data-hero="${id}"]`), heroDetail(h), h.hero);
}

function showRoster(id) {
  const h = rosterList().find(q => q.id === id);
  if (!h) return;
  state.rhero = id;
  const tile = $(`.hero-tile[data-roster="${id}"]`);
  if (tile?.hidden) { $("#rsearch").value = ""; filterRoster(""); } // суперника не видно через пошук
  swapHero(tile, rosterDetail(h), h.name);
  fillBuild(h);
}

/* обраний герой лишається на очах, коли вкладку малюють заново */
function keepInView() {
  const tile = $(".hero-tile.on"), list = tile?.parentElement;
  if (!list) return;
  const at = tile.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (at < 0 || at + tile.offsetHeight > list.clientHeight) list.scrollTop += at - (list.clientHeight - tile.offsetHeight) / 2;
}

function filterRoster(text) {
  const tiles = $$(".roster .hero-tile");
  tiles.forEach(el => { el.hidden = !el.dataset.find.includes(text); });
  $("#rnone").hidden = tiles.some(el => !el.hidden);
}

document.addEventListener("input", e => {
  if (e.target.id === "rsearch") filterRoster(e.target.value.trim().toLowerCase());
});
/* сортування лише переставляє плитки: пошук і відкритий герой лишаються */
document.addEventListener("change", e => {
  if (e.target.id !== "rsort") return;
  state.rsort = e.target.value;
  const list = $(".roster");
  rosterList().forEach(h => list.append($(`.hero-tile[data-roster="${h.id}"]`)));
  list.scrollTop = 0;
  keepInView();
});

/* «Проти кого»: ким із твоїх героїв брати тих, кому найчастіше програєш */
function counterPicks() {
  if (!state.matchup.includes("enemies")) return "";
  if (!ROSTER.heroes) {
    if (!ROSTER.failed) loadRoster().then(ok => {
      const box = $("#picks");
      if (ok && box && D && tab === "matchups") box.outerHTML = counterPicks();
    });
    return `<div id="picks"></div>`;
  }
  const names = heroNames();
  const ids = new Map([...names].map(([id, name]) => [name, id]));
  const often = D.heroes.filter(h => h.games >= 3);
  const pool = new Set((often.length ? often : D.heroes).map(h => h.hero_id));
  const chip = q => `<button class="pick-chip" data-about="${q.id}">${medal(q.name)}<span>${esc(q.name)}</span><b class="${q.winrate >= .5 ? "w" : "l"}">${pct(q.winrate)}</b></button>`;
  const rows = D[state.matchup].filter(r => r.games >= 3 && r.winrate < .5 && ids.has(r.name))
    .sort((a, b) => a.winrate - b.winrate || b.games - a.games).slice(0, 3).map(r => {
      const enemy = ids.get(r.name);
      const against = [...names].map(([id, name]) => {
        const duel = ROSTER.counters[id]?.find(d => d[0] === enemy);
        return duel && duel[2] >= MIN_DUELS && { id, name, winrate: duel[1] / duel[2] };
      }).filter(Boolean).sort((a, b) => b.winrate - a.winrate);
      const mine = against.filter(q => pool.has(q.id)).slice(0, 2);
      const best = against[0];
      if (!best) return "";
      return `<div class="counter-row"><button class="pick-chip enemy" data-about="${enemy}">${medal(r.name)}<span>${esc(r.name)}<small>у тебе ${r.wins} з ${r.games}</small></span></button>
        <div><small>з твоїх героїв</small>${mine.map(chip).join("") || `<span class="mute">замало даних</span>`}</div>
        ${mine.some(q => q.id === best.id) ? "" : `<div><small>найкращий з усіх</small>${chip(best)}</div>`}</div>`;
    }).join("");
  return rows ? panel("picks", "Ким грати проти них", rows, `<span class="mute">вінрейт проти суперника на високих рангах</span>`) : "";
}
document.addEventListener("keydown", e => {
  if (e.target.id !== "rsearch" || e.key !== "Enter") return;
  const first = $(".roster .hero-tile:not([hidden])");
  if (first) showRoster(+first.dataset.roster);
});
