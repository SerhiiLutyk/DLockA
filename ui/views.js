"use strict";
/* Екрани. Дані й тексти аналізу приходять з Rust без змін. */

const LEVELS = ["", "дрібниця", "важливо", "критично"];
const state = { trend: "winrate", result: "all", hero: "", mistake: "", sort: "new", shown: 60, phase: "all", killer: "", heroSel: null, rhero: null, rsort: "name", matchup: "lane_enemies", order: "games", current: null, boardSort: "score", people: "all", psort: "games", pname: "", person: null };

const timesIn = (text, duration) => [...String(text).matchAll(/(\d{1,3}):([0-5]\d)/g)]
  .map(q => +q[1] * 60 + +q[2]).filter(t => t <= duration);
const codeOf = title => D.recurring.find(r => r.title === title)?.code || "clean";
const seg = (key, options) => `<span class="seg">${options.map(([v, label]) => `<button data-set="${key}" data-value="${v}" class="${state[key] === v ? "on" : ""}">${label}</button>`).join("")}</span>`;
const panel = (cls, title, body, extra = "") => `<section class="panel ${cls}"><div class="head"><h2>${title}</h2>${extra}</div>${body}</section>`;
function table(head, rows) {
  if (!rows.length) return `<p class="none-found">Записів поки немає.</p>`;
  return `<div class="scrollx"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}

/* ---------- ціль ---------- */

const GOALS = "deadlock-coach-goals", GOAL_STREAK = 5;
function goals() {
  try { return JSON.parse(localStorage.getItem(GOALS)) || {}; } catch { return {}; }
}
const myGoal = () => goals()[D.profile.account_id];
/* title = null прибирає ціль; відлік починається з наступного матчу */
function setGoal(title) {
  const all = goals();
  if (title) all[D.profile.account_id] = { title, since: D.matches[0].start };
  else delete all[D.profile.account_id];
  localStorage.setItem(GOALS, JSON.stringify(all));
}

function goalBlock(goal) {
  const code = codeOf(goal.title), r = D.recurring.find(q => q.title === goal.title);
  const after = D.matches.filter(m => m.start > goal.since);
  const broken = after.findIndex(m => m.mistakes.includes(goal.title));
  const streak = broken < 0 ? after.length : broken;
  const clean = after.filter(m => !m.mistakes.includes(goal.title)).length;
  const done = streak >= GOAL_STREAK;
  return `<section class="panel c12 focus ${done ? "done" : ""}" style="--tw:132px">${tarot(done ? "clean" : code)}<div>
      <div class="over">${done ? "Ціль виконано" : "Твоя ціль"}</div><h1>${esc(goal.title)}</h1><p class="advice">${esc(r?.advice || "")}</p>
      <div class="pips" aria-label="${streak} з ${GOAL_STREAK} матчів поспіль без помилки">${Array.from({ length: GOAL_STREAK }, (_, i) => `<i class="${i < streak ? "on" : ""}" style="${delay(i, 90)}"></i>`).join("")}<span>${Math.min(streak, GOAL_STREAK)} з ${GOAL_STREAK} поспіль без помилки</span></div>
      <p class="mute">${after.length ? `Нових матчів після вибору цілі: ${after.length}, без помилки: ${clean}.` : "Зіграй матч: програма підхопить його сама."}</p>
      <div class="actions"><button class="btn" data-filter="${esc(goal.title)}">Показати матчі з помилкою</button><button class="btn ghost" data-ungoal>${done ? "Обрати нову ціль" : "Прибрати ціль"}</button></div></div></section>`;
}

/* ---------- за весь час ---------- */

const INGEST = "https://deadlock-api.com/ingest-cache";

function careerBlock() {
  const c = D.career;
  if (!c) return "";
  const total = key => D.matches.reduce((sum, m) => sum + (m[key] || 0), 0);
  const gem = (value, label, art, color, i) => `<div class="gem" style="--g:${color};${delay(i, 90)}"><i>${art}</i><b data-count="${value}">${num(value)}</b><small>${label}</small></div>`;
  const line = (value, label) => `<div><b data-count="${value}">${num(value)}</b><small>${label}</small></div>`;
  return `<section class="panel c12 career"><div class="head"><h2>За весь час</h2><span class="mute">усі герої, усі режими з бази</span></div>
    <div class="career-body"><div class="career-lines">${line(c.games, "зіграних ігор")}${line(c.wins, "виграних ігор")}${line(c.last_hits, "ласт-хіти")}${line(c.denies, "денаї")}</div>
    <div class="gems">${gem(c.kills, "вбивства", icon("target"), "#d0494d", 0)}${gem(c.assists, "асисти", icon("swords"), "#8a2bb0", 1)}${gem(c.souls, "зібрані душі", icon("coin"), "#63d3a8", 2)}
      ${gem(total("healing"), "лікування", "<span>+</span>", "#93d01f", 3)}${gem(total("damage"), "урон героям", icon("blade"), "#2f6fe0", 4)}${gem(total("obj_damage"), "урон по об'єктах", icon("tower"), "#c99a2e", 5)}</div></div>
    <p class="mute career-note">Лікування та урон — за ${D.matches.length} ${plural(D.matches.length, "розібраний матч", "розібрані матчі", "розібраних матчів")}${c.other ? ` (Street Brawl та інші режими: ${c.other}, вони лише в загальних цифрах)` : ""}.</p>
    <details class="missing"><summary>У грі ігор більше, ніж тут?</summary>
      <p>Програма бачить тільки матчі, які є в базі deadlock-api: сама гра їх туди не надсилає. Старі можна додати так:</p>
      <ol><li>Відкрий у браузері <b>${INGEST}</b> <button class="chip" data-copy="${INGEST}">скопіювати</button></li>
      <li>Натисни «Upload once instead» і вибери теку <b>C:\\Program Files (x86)\\Steam\\appcache\\httpcache</b> <button class="chip" data-copy="C:\\Program Files (x86)\\Steam\\appcache\\httpcache">скопіювати</button></li>
      <li>Трохи згодом натисни тут «Оновити дані».</li></ol>
      <p class="mute">За описом сайту, передаються лише номери матчів. Повернуться ті, що ще лишились у кеші Steam. Це сторонній сервіс, тож вирішуєш ти.</p></details></section>`;
}

/* ---------- огляд ---------- */

function ring(value, label) {
  const len = 2 * Math.PI * 60;
  return `<div class="ring"><svg viewBox="0 0 144 144"><circle class="track" cx="72" cy="72" r="60"/>${value ? `<circle class="value" cx="72" cy="72" r="60" style="--len:${len * value}"/>` : ""}</svg>
    <b><span data-count="${value * 100}" data-suffix="%">${pct(value)}</span><small>${label}</small></b></div>`;
}

/* помилка, що коштує найбільше перемог: різниця вінрейту, зважена на частоту */
function costliest() {
  const cost = r => r.wr_without == null || r.count < 3 ? 0 : (r.wr_without - r.wr_with) * r.share;
  return [...D.recurring].sort((a, b) => cost(b) - cost(a) || b.share - a.share)[0];
}

function focusBlock(r) {
  const last = D.matches[0];
  const open = `<button class="btn ghost" data-match="${last.match_id}">Розібрати останній матч (${esc(last.hero)}, ${last.won ? "перемога" : "поразка"})</button>`;
  if (!r) return `<section class="panel c12"><h2>Повторюваних помилок не знайдено</h2><p>${open}</p></section>`;
  const worse = r.wr_without != null && r.wr_without > r.wr_with;
  return `<section class="panel c12 focus" style="--tw:132px">${tarot(r.code)}<div>
      <div class="over">Почни з цього</div><h1>${esc(r.title)}</h1><p class="advice">${esc(r.advice)}</p>
      <p class="mute">Було у ${r.count} з ${D.totals.games} ${plural(D.totals.games, "матчу", "матчів", "матчів")}.${worse ? ` З цією помилкою ти перемагаєш у <b class="l">${pct(r.wr_with)}</b>, без неї у <b class="w">${pct(r.wr_without)}</b>.` : ""}</p>
      <div class="actions"><button class="btn" data-goal="${esc(r.title)}" data-tip="Програма рахуватиме нові матчі без цієї помилки">Взяти в роботу</button><button class="btn ghost" data-filter="${esc(r.title)}">Показати ці матчі</button>${open}</div></div></section>`;
}

function overview() {
  const t = D.totals;
  const last = D.matches.slice(0, 30).reverse();
  const maxSouls = Math.max(...last.map(m => m.souls), 1);
  const goal = myGoal();
  const top = costliest();
  const others = D.goals.filter(g => g.title !== (goal?.title || top?.title)).slice(0, 2).map(g => `<button class="panel c6 curse" data-filter="${esc(g.title)}" style="--tw:88px">
      ${tarot(g.code, "", "mini")}<div><div class="big">${pct(g.share)}</div><h3>${esc(g.title)}</h3><p>${esc(g.advice)}</p><p><u>показати матчі</u></p></div></button>`).join("");
  const trends = {
    winrate: () => lineChart(D.trend.map(q => [q.i, q.winrate]), { fmt: pct, xfmt: v => "матч " + v, ref: .5 }),
    souls: () => lineChart(D.trend.map(q => [q.i, q.souls_min]), { xfmt: v => "матч " + v }),
    deaths: () => lineChart(D.trend.map(q => [q.i, q.deaths]), { fmt: v => num(v, 1), xfmt: v => "матч " + v }),
  };
  return `<div class="grid">${goal ? goalBlock(goal) : focusBlock(top)}</div>
    <div class="grid">
      <section class="panel c5 ringbox">${ring(t.winrate, "вінрейт")}<div class="stat"><small>${t.games} ${plural(t.games, "матч", "матчі", "матчів")}: ${t.wins} ${plural(t.wins, "перемога", "перемоги", "перемог")}</small>
        <small style="margin-top:8px">вбивства / смерті / асисти</small><b>${num(t.kills, 1)} / ${num(t.deaths, 1)} / ${num(t.assists, 1)}</b><small>душ за матч: ${num(t.souls)}</small></div></section>
      <section class="panel c7"><div class="head"><h2>${last.length < 30 ? (last.length === 1 ? "Останній матч" : "Останні матчі") : "Останні 30"}</h2><span class="mute">натисни стовпчик, щоб відкрити матч</span></div>
        <div class="form-strip">${last.map((m, i) => `<button class="${m.won ? "" : "l"}" data-match="${m.match_id}" style="--h:${Math.max(18, m.souls / maxSouls * 100)}%;${delay(i, 22)}" data-tip="${m.won ? "перемога" : "поразка"} · ${esc(m.hero)}\n${m.kills}/${m.deaths}/${m.assists}, ${num(m.souls)} душ" aria-label="матч: ${esc(m.hero)}"></button>`).join("")}</div>
        <small class="mute">висота: душі, зелений: перемога, синій: поразка</small></section>
    </div>
    <div class="grid">${careerBlock()}</div>
    ${others ? `<h2 style="margin:4px 0 10px">Ще варто виправити</h2><div class="grid">${others}</div>` : ""}
    <div class="grid">
      ${panel("c7", state.trend === "winrate" && D.trend.length > 1 ? `Форма, середнє за ${D.window}` : "Форма", trends[state.trend](), seg("trend", [["winrate", "Вінрейт"], ["souls", "Душі/хв"], ["deaths", "Смерті"]]))}
      ${panel("c5", "Коли ти помираєш", deathBars(D.death_minutes))}
    </div>`;
}

/* ---------- матчі ---------- */

function filtered() {
  const list = D.matches.filter(m =>
    (state.result === "all" || m.won === (state.result === "win")) &&
    (!state.hero || m.hero === state.hero) &&
    (!state.mistake || m.mistakes.includes(state.mistake)));
  const by = { souls: m => -m.souls, deaths: m => -m.deaths, lane: m => m.lane_diff }[state.sort];
  return by ? [...list].sort((a, b) => by(a) - by(b)) : list;
}

/* список, по якому ходять стрілки */
function around(id) {
  const list = filtered();
  return list.some(m => m.match_id === id) ? list : D.matches;
}

function mistakeTag(titles) {
  if (!titles.length) return `<span class="tag clean">без помилок</span>`;
  const worst = [...titles].sort((a, b) => ARCANA[codeOf(b)].severity - ARCANA[codeOf(a)].severity);
  const a = ARCANA[codeOf(worst[0])];
  return `<span class="tag s${a.severity}" data-tip="${esc(worst.join("\n"))}">${icon(a.icon)}<span>${esc(worst[0])}</span>${titles.length > 1 ? `<em>+${titles.length - 1}</em>` : ""}</span>`;
}

function dayName(start) {
  const then = new Date(start * 1000), now = new Date();
  const days = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - new Date(then.getFullYear(), then.getMonth(), then.getDate())) / 86400000);
  if (days === 0) return "Сьогодні";
  if (days === 1) return "Вчора";
  return then.toLocaleDateString("uk-UA", { day: "numeric", month: "long", ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}
function dayTotals(list) {
  const out = {};
  for (const m of list) {
    const d = out[dayName(m.start)] ||= { games: 0, wins: 0 };
    d.games++;
    if (m.won) d.wins++;
  }
  return out;
}

function matches() {
  const list = filtered();
  const option = (value, label, sel) => `<option value="${esc(value)}" ${value === sel ? "selected" : ""}>${esc(label)}</option>`;
  const names = [...new Set(D.matches.map(m => m.hero))].sort();
  const days = state.sort === "new" ? dayTotals(list) : null;
  let day = "";
  const header = m => {
    const key = dayName(m.start);
    if (!days || key === day) return "";
    day = key;
    const d = days[key];
    return `<h3 class="day"><span>${key}</span><small>${d.games} ${plural(d.games, "матч", "матчі", "матчів")} · <b class="w">${d.wins}</b> : <b class="l">${d.games - d.wins}</b></small></h3>`;
  };
  const tickets = list.slice(0, state.shown).map((m, i) => header(m) + `<button class="ticket ${m.won ? "" : "lost"}" data-match="${m.match_id}" style="${delay(i % 60, 28)};${heroColor(m.hero)}${ART.heroes[m.hero]?.bg ? `;--art:url('${esc(ART.heroes[m.hero].bg)}')` : ""}"><i class="ticket-art"></i>
      <span class="portrait">${ART.heroes[m.hero] ? picture(ART.heroes[m.hero].card, "") : medal(m.hero)}</span><span><strong>${esc(m.hero)}</strong><small class="${m.won ? "w" : "l"}">${m.won ? "перемога" : "поразка"} · ${date(m.start)} · ${time(m.duration)}</small></span>
      <span><b>${m.kills} / ${m.deaths} / ${m.assists}</b><span class="kdabar"><i class="k" style="width:${m.kills / (m.kills + m.deaths + m.assists || 1) * 100}%"></i><i class="d" style="width:${m.deaths / (m.kills + m.deaths + m.assists || 1) * 100}%"></i><i class="a" style="width:${m.assists / (m.kills + m.deaths + m.assists || 1) * 100}%"></i></span></span>
      <span><b>${num(m.souls / 1000, 1)}k</b><small>душ</small></span>
      <span class="lane"><b class="${m.lane_diff < 0 ? "bad" : "good"}">${m.lane_diff > 0 ? "+" : ""}${num(m.lane_diff)}</b><small>лінія</small></span>
      ${mistakeTag(m.mistakes)}
      <span class="chev">›</span></button>`).join("");
  return `<div class="toolbar">${seg("result", [["all", "Усі"], ["win", "Перемоги"], ["loss", "Поразки"]])}
      <select data-select="hero" aria-label="Герой">${option("", "Усі герої", state.hero)}${names.map(n => option(n, n, state.hero)).join("")}</select>
      <select data-select="mistake" aria-label="Помилка">${option("", "Будь-які помилки", state.mistake)}${D.recurring.map(r => option(r.title, r.title, state.mistake)).join("")}</select>
      <select data-select="sort" aria-label="Сортування">${option("new", "Спочатку нові", state.sort)}${option("souls", "Найбільше душ", state.sort)}${option("deaths", "Найбільше смертей", state.sort)}${option("lane", "Найгірша лінія", state.sort)}</select>
      ${state.result !== "all" || state.hero || state.mistake ? `<button class="btn ghost" data-reset>Скинути фільтри</button>` : ""}
      <span class="count">${list.length} ${plural(list.length, "матч", "матчі", "матчів")} · перемог ${pct(list.length ? list.filter(m => m.won).length / list.length : 0)}</span></div>
    <div class="list">${tickets || `<p class="none-found">За цими фільтрами матчів немає.</p>`}</div>
    ${list.length > state.shown ? `<p style="text-align:center"><button class="btn ghost" data-more>Показати ще ${Math.min(60, list.length - state.shown)}</button></p>` : ""}`;
}

/* ---------- помилки ---------- */

function mistakes() {
  const recent = [...D.matches.slice(0, 20)].reverse();
  if (!D.recurring.length) return `<h1>Повторювані помилки</h1><p class="none-found">За правилами програми повторюваних помилок не знайдено. Так тримати!</p>`;
  return `<h1>Повторювані помилки</h1><p class="mute">Зверху ті, що коштують тобі найбільше перемог.</p>`
    + [...D.recurring].sort((a, b) => ((b.wr_without ?? b.wr_with) - b.wr_with) * b.share - ((a.wr_without ?? a.wr_with) - a.wr_with) * a.share).map(r => { const a = ARCANA[r.code]; return `<section class="panel trial s${a.severity}">${icon(a.icon)}
      <div><span class="mute">${a.roman} · ${a.name}</span><h3>${esc(r.title)}</h3><p class="mute" style="margin:2px 0 0;font-size:13px">${esc(r.advice)}</p></div>
      <div><small class="mute">у ${r.count} ${plural(r.count, "матчі", "матчах", "матчах")}, ${pct(r.share)}</small><div class="meter"><i style="--w:${r.share * 100}%"></i></div>
        <div class="dots" style="margin-top:8px" data-tip="Останні 20 матчів, зліва старіші. Червоний ромб — помилка була.">${recent.map(m => `<i class="${m.mistakes.includes(r.title) ? "hit" : ""}"></i>`).join("")}</div></div>
      <div><small class="mute">вінрейт з помилкою ${pct(r.wr_with)}</small><div class="meter loss"><i style="--w:${r.wr_with * 100}%"></i></div>
        <small class="mute">без неї ${pct(r.wr_without)}</small><div class="meter win"><i style="--w:${(r.wr_without || 0) * 100}%"></i></div></div>
      <span class="actions"><button class="btn ghost" data-filter="${esc(r.title)}">Матчі</button>${myGoal()?.title === r.title ? `<span class="good">твоя ціль</span>` : `<button class="btn ghost" data-goal="${esc(r.title)}">Зробити ціллю</button>`}</span></section>`; }).join("");
}

/* ---------- герої ---------- */

function heroes() {
  const h = D.heroes.find(q => q.hero_id === state.heroSel) || D.heroes[0];
  return `<div class="hero-layout"><nav class="heroes" aria-label="Мої герої">${D.heroes.map((q, i) => `<button class="hero-tile ${q === h ? "on" : ""}" data-hero="${q.hero_id}" style="${delay(i, 25)}">${medal(q.hero)}<span><strong>${esc(q.hero)}</strong>
      <small>${q.games} ${plural(q.games, "гра", "гри", "ігор")} · <span class="${q.winrate >= .5 ? "w" : "l"}">${pct(q.winrate)}</span></small></span></button>`).join("")}</nav>
    <div class="hero-detail">${heroDetail(h)}</div></div>`;
}

function heroDetail(h) {
  const value = (c, v) => c.key === "accuracy" ? pct(v) : num(v, v < 20 ? 1 : 0);
  const items = list => table(["предмет", "ти", "топи", "вінрейт у топів"], list.map(i => `<tr><td>${itemIcon(i.name)}${esc(i.name)} <span class="mute">T${i.tier}</span></td><td>${pct(i.you)}</td><td class="barcell" style="--w:${i.top * 100}%">${pct(i.top)}</td><td>${pct(i.winrate)}</td></tr>`));
  return `${poster(h.hero, `<div class="poster-stats">${ring(h.winrate, "вінрейт")}<div class="stat"><small>матчів</small><b>${h.games}</b></div><div class="stat"><small>душ за матч</small><b data-count="${h.souls}">${num(h.souls)}</b></div><div class="stat"><small>смертей</small><b>${num(h.deaths, 1)}</b></div><button class="btn ghost" data-herofilter="${esc(h.hero)}">Матчі на цьому герої</button><button class="btn ghost" data-about="${h.hero_id}">Вміння та контрпіки</button></div>`, "compact")}<div class="grid">
      ${panel("c12", "Ти проти медіани високих рангів", h.compare.map(c => `<div class="versus"><span>${c.label}</span>
        <span class="diverge" data-tip="${c.diff >= 0 ? "краще на " : "гірше на "}${pct(Math.abs(c.diff))}"><i class="${c.diff >= 0 ? "good" : "bad"}" style="--w:${Math.min(Math.abs(c.diff), 1) * 50}%"></i></span>
        <b data-tip="ти">${value(c, c.you)}</b><b class="mute" data-tip="топи">${value(c, c.top)}</b></div>`).join(""), `<span class="mute">ти · топи</span>`)}
    </div>`
    + (h.items ? `<div class="grid">${panel("c6", "Топи беруть, а ти рідко", items(h.items.missing))}${panel("c6", "Береш ти, а топи рідко", items(h.items.extra))}</div>
      <p class="mute">Відсоток у топів рахується відносно найпопулярнішого предмета цього героя.</p>` : `<p class="none-found">Порівняння предметів з'являється від 3 матчів на герої.</p>`);
}

/* ---------- матчапи та звички ---------- */

const barRow = (r, i, badge = true) => `<div class="bar-row" style="${delay(i)}">${badge ? medal(r.name) : "<span></span>"}<span>${esc(r.name)}</span>
  <div class="meter ${r.winrate >= .5 ? "win" : "loss"}"><i style="--w:${r.winrate * 100}%"></i></div>
  <b class="${r.winrate >= .5 ? "w" : "l"}">${r.games ? pct(r.winrate) : "–"}</b><small>${r.wins} з ${r.games}</small></div>`;

function matchups() {
  const all = D[state.matchup];
  const solid = all.filter(r => r.games >= 3);
  const rows = state.order === "games" ? all : [...solid].sort((a, b) => state.order === "best" ? b.winrate - a.winrate : a.winrate - b.winrate);
  const ranked = [...solid].sort((a, b) => a.winrate - b.winrate);
  const [hard, easy] = state.matchup.includes("enemies") ? ["Найважче проти", "Найлегше проти"] : ["Найгірше разом з", "Найкраще разом з"];
  const summary = ranked.length > 1 ? `<p class="summary">${hard}: <b class="l">${esc(ranked[0].name)}</b> (${ranked[0].wins} з ${ranked[0].games}). ${easy}: <b class="w">${esc(ranked.at(-1).name)}</b> (${ranked.at(-1).wins} з ${ranked.at(-1).games}).</p>` : "";
  return `<h1>Проти кого</h1>${summary}<div class="toolbar">${seg("matchup", [["lane_enemies", "Вороги на лінії"], ["enemies", "Вороги в матчі"], ["allies", "Союзники"]])}
      ${seg("order", [["games", "Найчастіші"], ["best", "Найкращі"], ["worst", "Найгірші"]])}
      <span class="count">${state.order === "games" ? "" : "лише від 3 матчів"}</span></div>${counterPicks()}
    <section class="panel">${rows.slice(0, 24).map((r, i) => barRow(r, i)).join("") || `<p class="none-found">Замало матчів.</p>`}</section>`;
}

function habits() {
  const block = (cls, title, rows) => panel(cls, title, rows.filter(r => r.games).map((r, i) => `<div style="margin-bottom:12px"><div class="head" style="margin:0 0 4px"><span>${esc(r.name)}</span><span><b class="num ${r.winrate >= .5 ? "w" : "l"}">${r.games ? pct(r.winrate) : "–"}</b> <small class="mute">${r.wins} з ${r.games}</small></span></div>
    <div class="meter ${r.winrate >= .5 ? "win" : "loss"}"><i style="--w:${r.winrate * 100}%;animation-delay:${i * 80}ms"></i></div></div>`).join("") || `<p class="none-found">Замало матчів.</p>`);
  const worst = [...D.streaks, ...D.hours, ...D.lengths].filter(r => r.games >= 5).sort((a, b) => a.winrate - b.winrate)[0];
  return `<h1>Коли грати</h1><p class="mute">Твій відсоток перемог залежно від серії, часу доби та довжини матчу.</p>${worst ? `<p class="summary">Найслабше тобі йде «<b>${esc(worst.name)}</b>»: перемог <b class="l">${pct(worst.winrate)}</b> (${worst.wins} з ${worst.games}).</p>` : ""}<div class="grid">
    ${block("c4", "Після поразок", D.streaks)}${block("c4", "Час доби", D.hours)}${block("c4", "Тривалість матчу", D.lengths)}</div>`;
}

/* ---------- один матч ---------- */

const TEAM_TYPES = [
  ["Провальний бій", "Провальний бій", "swords", 3], ["Злита перевага", "Злита перевага", "fall", 3],
  ["Лінія", "Програна лінія команди", "gate", 2], ["Мід-боса", "Мід-бос у ворогів", "crown", 2],
  ["Найбільше смертей", "Найбільше смертей", "skull", 1],
];

/* Єдиний вигляд для твоїх помилок і помилок команди. */
function findings(m) {
  const mine = m.mistakes.map(q => ({
    code: q.code, title: q.title, text: q.detail, advice: q.advice,
    severity: ARCANA[q.code].severity, icon: ARCANA[q.code].icon,
    times: q.code === "too_many_deaths" ? m.death_times : timesIn(q.detail, m.duration),
  })).sort((a, b) => b.severity - a.severity);
  const team = [];
  for (const text of m.team_notes) {
    const [, title, name, severity] = TEAM_TYPES.find(t => text.startsWith(t[0])) || ["", "Команда", "swords", 1];
    let group = team.find(g => g.title === title);
    if (!group) team.push(group = { title, severity, icon: name, lines: [], times: [] });
    group.lines.push(text.replace(/^Злита перевага: на/, "На")); // заголовок картки вже це каже
    group.times.push(...timesIn(text, m.duration));
  }
  return { mine, team: team.sort((a, b) => b.severity - a.severity) };
}

const chips = times => times.slice(0, 6).map(t => `<button class="chip" data-at="${t}">${time(t)}</button>`).join("")
  + (times.length > 6 ? `<span class="more">і ще ${times.length - 6}</span>` : "");
const mistakeCard = q => `<article tabindex="0" class="mistake s${q.severity}" data-times="${q.times.join(",")}">${icon(q.icon)}<div>
  <span class="level">${LEVELS[q.severity]}</span><h3>${esc(q.title)}${q.lines?.length > 1 ? ` × ${q.lines.length}` : ""}</h3><p>${esc(q.lines ? q.lines[0] : q.text)}</p>${q.lines?.length > 1 ? `<details><summary>ще ${q.lines.length - 1}</summary>${q.lines.slice(1).map(line => `<p>${esc(line)}</p>`).join("")}</details>` : ""}
  ${q.advice ? `<p class="mute">${esc(q.advice)}</p>` : ""}${chips(q.times)}</div></article>`;

function matchView(m) {
  const { mine, team } = findings(m);
  const main = mine[0] || team[0];
  const order = around(m.match_id), at = order.findIndex(q => q.match_id === m.match_id);
  const step = (offset, label, key) => `<button class="btn ghost" data-match="${order[at + offset]?.match_id}" ${order[at + offset] ? "" : "disabled"} data-tip="клавіша ${key}">${label}</button>`;

  return `<div class="matchbar"><button class="btn ghost" data-back data-tip="Esc">← ${TABS.find(t => t[0] === origin)[1]}</button>
      ${step(-1, "‹", "← (новіший матч)")}${step(1, "›", "→ (старіший матч)")}<span class="mute">${at + 1} з ${order.length}</span>
      <span class="seg jump">${[["lead", "Підсумок"], ["chrono", "Хронологія"], ["errors", "Помилки"], ["deaths", "Смерті"], ["teams", "Команди"], ["build", "Покупки"]].map(([id, label]) => `<button data-jump="${id}">${label}</button>`).join("")}</span></div>

    <div id="sec-lead">${poster(m.hero, `<div class="lead-head"><span class="outcome ${m.won ? "w" : "l"}">${m.won ? "перемога" : "поразка"}</span><span class="mute">${date(m.start)}</span><button class="chip" data-copy="${m.match_id}" data-tip="Скопіювати номер матчу, щоб відкрити повтор у грі">№ ${m.match_id} ⧉</button></div>
      <div class="numbers"><div class="stat"><small>K / D / A</small><b>${m.kills} / ${m.deaths} / ${m.assists}</b></div><div class="stat"><small>душі</small><b data-count="${m.souls}">${num(m.souls)}</b></div>
        <div class="stat"><small>лінія</small><b class="${m.lane_diff < 0 ? "bad" : "good"}">${m.lane_diff > 0 ? "+" : ""}${num(m.lane_diff)}</b></div><div class="stat"><small>тривалість</small><b>${time(m.duration)}</b></div></div>`, m.won ? "won" : "lost")}</div>

    <div class="lead">${tarot(mine[0]?.code || "clean", "", "flip tilt")}
      ${main ? `<div class="verdict" tabindex="0" data-times="${main.times.join(",")}">${icon(main.icon)}<div><div class="over">Головне в цьому матчі</div><h3>${esc(main.title)}</h3><p>${esc(main.text || main.lines[0])}</p>${main.advice ? `<p class="advice">${esc(main.advice)}</p>` : ""}${chips(main.times)}</div></div>`
        : `<div class="verdict none">${icon("crown")}<div><div class="over">Головне в цьому матчі</div><h3>Чисто</h3><p>За правилами програми помилок не знайдено.</p></div></div>`}</div>

    <div id="sec-chrono">${panel("", "Хронологія", `<div id="chrono"></div>
      <div class="replay"><button class="play" id="play" aria-label="Прокрутити матч" data-tip="Прокрутити матч (пробіл)">▶</button>
        <input type="range" id="seek" min="0" max="${m.duration}" aria-label="Момент матчу"><div class="readout" id="readout"></div></div>
      <div class="legend"><span><i style="background:var(--us)"></i>веде твоя команда / виграний бій</span><span><i style="background:var(--them)"></i>ведуть вороги / програний бій</span><span>${icon("swords")}бій</span><span>${icon("skull", "bad")}твоя смерть</span><span>${icon("tower")}втрачений об'єкт</span><span>${icon("crown")}мід-бос</span></div>`)}</div>

    <div class="grid" id="sec-errors" style="margin-top:14px;align-items:start">
      ${panel("c6", "Твої помилки", `<div class="cards">${mine.map(mistakeCard).join("") || `<p class="none-found">За правилами програми помилок не знайдено.</p>`}</div>`)}
      ${panel("c6", "Помилки команди", `<div class="cards">${team.map(mistakeCard).join("") || `<p class="none-found">Помітних провалів не знайдено.</p>`}</div>`)}
    </div>
    ${matchDeaths(m)}
    ${teamsBlock(m)}
    <div class="grid" id="sec-build">
      ${panel("c7", "Твої покупки по порядку", `<div class="items">${m.build.map((b, i) => `<div class="item ${b.sold ? "sold" : ""}" style="${delay(i, 30)}" ${b.sold ? `data-tip="продано на ${time(b.sold)}"` : ""}>${itemIcon(b.name)}<span>${esc(b.name)}<small>${time(b.t)} · T${b.tier}</small></span></div>`).join("")}</div>`)}
      ${panel("c5", "Твої душі", lineChart(m.timeline.map(q => [q.t, q.me]), { xfmt: time, width: 440 }))}
    </div>`;
}
