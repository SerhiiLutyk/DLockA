"use strict";
const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => v == null ? "–" : Number(v).toLocaleString("uk-UA", { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = v => v == null ? "–" : Math.round(v * 100) + "%";
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const date = s => new Date(s * 1000).toLocaleString("uk-UA", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
const seal = won => `<span class="seal ${won ? "w" : "l"}">${won ? "перемога" : "поразка"}</span>`;

/* Карти долі: кожен тип помилки - аркан із власним знаком (намальовані для цієї програми). */
const ARCANA = {
  lane_lost: ["I", "Зламана брама", '<path d="M22 88V40a30 30 0 0 1 60 0v48M14 88h76M52 10v24l-9 14 14 12-8 14v14"/>'],
  early_deaths: ["II", "Поспішний мрець", '<path d="M30 14h44M30 90h44M34 14c0 24 36 30 36 38S34 66 34 90M70 14c0 24-36 30-36 38s36 14 36 38M8 40h16M6 52h14M10 64h12"/>'],
  too_many_deaths: ["III", "Коло повернень", '<circle cx="52" cy="52" r="38"/><path d="M82 24l2 18-18-1M38 46a14 14 0 1 1 28 0c0 8-6 9-6 15H44c0-6-6-7-6-15zM46 68h12"/><circle cx="47" cy="47" r="3"/><circle cx="57" cy="47" r="3"/>'],
  solo_deaths: ["IV", "Самітник", '<path d="M40 30h24l6 10v34l-6 10H40l-6-10V40zM44 30v-6a8 8 0 0 1 16 0v6M52 48c10 12 6 22 0 22s-10-10 0-22zM16 92h72M14 22l6 6M90 22l-6 6"/>'],
  costly_death: ["V", "Впала вежа", '<path d="M34 92l4-52h28l4 52M32 40V24h9v7h7v-7h8v7h7v-7h9v16zM22 92h60M84 6L68 26h12L64 48M46 58h12v14H46z"/>'],
  low_farm: ["VI", "Порожня чаша", '<path d="M28 24h48c0 26-10 38-24 38S28 50 28 24zM52 62v22M34 90c6-8 30-8 36 0M20 14l4 4M52 8v7M84 14l-4 4"/>'],
  low_damage: ["VII", "Сплячий клинок", '<path d="M52 8l8 12v48H44V20zM30 68h44M52 68v18M46 92h12M52 26v34M74 18h10l-10 12h10M84 38h7l-7 9h7"/>'],
  low_objective: ["VIII", "Ціла цитадель", '<path d="M52 8l38 14v28c0 22-16 36-38 46-22-10-38-24-38-46V22zM34 66V42h8v6h6v-6h8v6h6v-6h8v24zM47 66V56h10v10"/>'],
  low_accuracy: ["IX", "Сліпий стрілець", '<path d="M10 52c12-20 26-28 42-28s30 8 42 28c-12 20-26 28-42 28S22 72 10 52zM22 82l60-60"/><circle cx="52" cy="52" r="13"/>'],
  clean: ["X", "Чиста зірка", '<path d="M52 8l9 33 33 11-33 11-9 33-9-33-33-11 33-11zM26 26l10 10M78 26L68 36M26 78l10-10M78 78L68 68"/>'],
};
const card = (code, plain, body) => {
  const [roman, name, art] = ARCANA[code];
  return `<article class="card"><div class="roman">${roman}</div><svg viewBox="0 0 104 104" aria-hidden="true">${art}</svg><h3>${name}</h3><div class="plain">${esc(plain)}</div>${body}</article>`;
};

let D = null, tab = "overview", heroSel = null, busy = false;

function table(head, rows) {
  if (!rows.length) return `<p class="mute">Записів поки немає.</p>`;
  return `<table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.join("")}</table>`;
}
const section = (title, body) => `<section><h2>${title}</h2>${body}</section>`;
const recTable = (label, rows) => table([label, "ігор", "перемог", "вінрейт"],
  rows.slice(0, 15).map(r => `<tr><td>${esc(r.name)}</td><td>${r.games}</td><td>${r.wins}</td><td class="${r.winrate >= .5 ? "w" : "l"}">${r.games ? pct(r.winrate) : "–"}</td></tr>`));

function lineChart(points, { fmt = num, xfmt = v => v, ref = null } = {}) {
  if (points.length < 2) return `<p class="mute">Замало матчів для графіка.</p>`;
  const W = 640, H = 170, L = 50, R = 8, T = 8, B = 20;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  let lo = Math.min(...ys, ref ?? Infinity), hi = Math.max(...ys, ref ?? -Infinity);
  if (hi === lo) hi = lo + 1;
  const x = v => L + (v - xs[0]) / (xs.at(-1) - xs[0] || 1) * (W - L - R);
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  for (const v of [lo, (lo + hi) / 2, hi]) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#6d5a35" stroke-width=".7"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  s += `<text x="${L}" y="${H - 4}">${xfmt(xs[0])}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${xfmt(xs.at(-1))}</text>`;
  if (ref != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(ref)}" y2="${y(ref)}" stroke="#eadfc2" stroke-dasharray="4 4"/>`;
  s += `<path d="${points.map((p, i) => `${i ? "L" : "M"}${x(p[0])},${y(p[1])}`).join("")}" fill="none" stroke="#3f87d9" stroke-width="2"/>`;
  for (const p of points) s += `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="8" fill="transparent"><title>${xfmt(p[0])}: ${fmt(p[1])}</title></circle>`;
  return s + "</svg>";
}

function deathBars(values) {
  const W = 640, H = 170, B = 20, T = 16, step = W / values.length, max = Math.max(...values, .001);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  values.forEach((v, i) => {
    const h = v / max * (H - B - T), x = i * step + 2, w = step - 4, label = i === 11 ? "55+" : i * 5;
    s += `<rect x="${x}" y="${H - B - h}" width="${w}" height="${h}" fill="#e0674f"><title>з ${label} хв: ${num(v, 2)} смерті за гру</title></rect>`;
    s += `<text x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${label}</text>`;
    if (v === max) s += `<text x="${x + w / 2}" y="${H - B - h - 4}" text-anchor="middle">${num(v, 2)}</text>`;
  });
  return s + `<line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="#eadfc2"/></svg>`;
}

/* Хронологія матчу: перевага по душах, бої, мої смерті та об'єкти на одній осі часу. */
function chronology(m) {
  const W = 1200, L = 110, R = 12, H = 330, top = 14, mid = 100, half = 82;
  const x = t => L + t / (m.duration || 1) * (W - L - R);
  const max = Math.max(...m.timeline.map(p => Math.abs(p.diff)), 1000);
  const y = v => mid - v / max * half;
  const line = m.timeline.map((p, i) => `${i ? "L" : "M"}${x(p.t)},${y(p.diff)}`).join("");
  const area = `${line}L${x(m.timeline.at(-1).t)},${mid}L${x(0)},${mid}Z`;
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  for (let t = 0; t <= m.duration; t += 300)
    s += `<line x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 22}" stroke="#6d5a35" stroke-width=".7"/><text x="${x(t)}" y="${H - 6}" text-anchor="middle">${t / 60}'</text>`;
  s += `<clipPath id="up"><rect x="0" y="0" width="${W}" height="${mid}"/></clipPath><clipPath id="down"><rect x="0" y="${mid}" width="${W}" height="${mid}"/></clipPath>`;
  s += `<path d="${area}" fill="#d0821f" opacity=".35" clip-path="url(#up)"/><path d="${area}" fill="#3f87d9" opacity=".35" clip-path="url(#down)"/>`;
  s += `<path d="${line}" fill="none" stroke="#eadfc2" stroke-width="1.6"/><line x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}" stroke="#eadfc2"/>`;
  s += `<text x="${L - 8}" y="${top + 10}" text-anchor="end">+${num(max)}</text><text x="${L - 8}" y="${mid + 4}" text-anchor="end">душі</text><text x="${L - 8}" y="${mid + half}" text-anchor="end">−${num(max)}</text>`;
  for (const p of m.timeline) s += `<circle cx="${x(p.t)}" cy="${y(p.diff)}" r="9" fill="transparent"><title>${time(p.t)}: ${p.diff > 0 ? "+" : ""}${num(p.diff)} душ</title></circle>`;

  const rows = { fights: 222, deaths: 260, objects: 292 };
  s += `<text x="0" y="${rows.fights + 4}">бої</text><text x="0" y="${rows.deaths + 4}">твої смерті</text><text x="0" y="${rows.objects + 4}">втрачено</text>`;
  for (const v of Object.values(rows)) s += `<line x1="${L}" x2="${W - R}" y1="${v}" y2="${v}" stroke="#6d5a35"/>`;
  for (const f of m.fights) {
    const lost = f.lost_us > f.lost_them;
    s += `<circle cx="${x(f.t)}" cy="${rows.fights}" r="${5 + (f.lost_us + f.lost_them)}" fill="${lost ? "#3f87d9" : "#d0821f"}" stroke="#0c1515" stroke-width="2"><title>${time(f.t)}: втратили ${f.lost_us}, забрали ${f.lost_them}</title></circle>`;
  }
  for (const t of m.death_times)
    s += `<path d="M${x(t) - 6},${rows.deaths - 6}l12,12m0,-12l-12,12" stroke="#e0674f" stroke-width="3" fill="none"/><circle cx="${x(t)}" cy="${rows.deaths}" r="9" fill="transparent"><title>смерть на ${time(t)}</title></circle>`;
  for (const f of m.fights) for (const [i, name] of f.objectives.entries())
    s += `<rect x="${x(f.t) - 5 + i * 13}" y="${rows.objects - 5}" width="10" height="10" fill="#eadfc2"><title>після бою на ${time(f.t)}: ${esc(name)}</title></rect>`;
  return s + `</svg><div class="legend"><span><b class="w">▲</b> бурштин: веде твоя команда</span><span><b class="w">●</b> виграний або рівний бій</span><span><b class="l">●</b> програний бій</span><span><b class="bad">✕</b> твоя смерть</span><span><b>■</b> об'єкт, втрачений після бою</span></div>`;
}

const TABS = {
  overview: ["Розклад", () => {
    const t = D.totals, p = D.profile;
    const last = D.matches.slice(0, 30).reverse();
    const spread = D.goals.map(g => card(g.code, g.title, `<div class="meter"><span style="width:${g.share * 100}%"></span></div><p>у ${pct(g.share)} матчів, в останніх п'яти: ${g.last5} з 5</p><p>${esc(g.advice)}</p>`)).join("");
    return `<h1>${esc(p.name || p.account_id)}</h1>
      <p class="lede">${num(t.games)} матчів, ${num(t.hours)} годин у грі${p.badge ? `, ранг ${Math.floor(p.badge / 10)}.${p.badge % 10}` : ""}</p>
      <div class="facts"><div><small>вінрейт</small><b class="${t.winrate >= .5 ? "w" : "l"}">${pct(t.winrate)}</b></div>
        <div><small>вбивства / смерті / асисти</small><b>${num(t.kills, 1)} / ${num(t.deaths, 1)} / ${num(t.assists, 1)}</b></div>
        <div><small>душ за матч</small><b>${num(t.souls)}</b></div></div>
      ${section("Твої три прокляття", `<div class="spread">${spread || card("clean", "Повторюваних помилок немає", "")}</div>`)}
      ${section("Останні матчі", `<div class="tally">${last.map(m => `<button class="${m.won ? "" : "l"}" data-match="${m.match_id}" aria-label="${m.won ? "перемога" : "поразка"}" title="${m.won ? "перемога" : "поразка"}: ${esc(m.hero)}, ${date(m.start)}"></button>`).join("")}</div><p class="lede">зліва старіші; повний ромб — перемога, порожній — поразка</p>`)}
      <div class="cols">
        ${section(`Вінрейт, середнє за ${D.window}`, lineChart(D.trend.map(q => [q.i, q.winrate]), { fmt: pct, xfmt: v => "матч " + v, ref: .5 }))}
        ${section("Душі за хвилину", lineChart(D.trend.map(q => [q.i, q.souls_min]), { xfmt: v => "матч " + v }))}
        ${section("Смерті за матч", lineChart(D.trend.map(q => [q.i, q.deaths]), { fmt: v => num(v, 1), xfmt: v => "матч " + v }))}
        ${section("Коли ти помираєш", deathBars(D.death_minutes))}
      </div>`;
  }],
  matches: ["Матчі", () => `<h1>Матчі</h1><p class="lede">Натисни на рядок, щоб відкрити розбір.</p>` + section("Журнал",
    table(["герой", "дата", "вирок", "K/D/A", "душі", "лінія", "час", "зауваження"],
      D.matches.map(m => `<tr class="click" data-match="${m.match_id}"><td>${esc(m.hero)}</td><td>${date(m.start)}</td><td>${seal(m.won)}</td><td>${m.kills}/${m.deaths}/${m.assists}</td><td>${num(m.souls)}</td><td class="${m.lane_diff < 0 ? "l" : "w"}">${m.lane_diff > 0 ? "+" : ""}${num(m.lane_diff)}</td><td>${time(m.duration)}</td><td class="wrap">${m.mistakes.map(esc).join("; ")}</td></tr>`)))],
  mistakes: ["Помилки", () => `<h1>Повторювані помилки</h1><p class="lede">Порівняй вінрейт із помилкою та без неї: так видно, що коштує найдорожче.</p>`
    + section("Зведення", table(["помилка", "матчів", "частка", "останні 20", "вінрейт з нею", "без неї"],
      D.recurring.map(r => `<tr><td>${esc(r.title)}</td><td>${r.count}</td><td>${pct(r.share)}</td><td>${pct(r.recent)}</td><td class="bad">${pct(r.wr_with)}</td><td class="good">${pct(r.wr_without)}</td></tr>`)))
    + section("Що з цим робити", D.recurring.map(r => `<div class="note"><b>${esc(r.title)}</b><br>${esc(r.advice)}</div>`).join(""))],
  heroes: ["Герої", () => {
    const h = D.heroes.find(q => q.hero_id === heroSel) || D.heroes[0];
    const value = (c, v) => c.key === "accuracy" ? pct(v) : num(v, v < 20 ? 1 : 0);
    const items = list => table(["предмет", "ти", "топи", "вінрейт у топів"], list.map(i => `<tr><td>${esc(i.name)} <span class="mute">T${i.tier}</span></td><td>${pct(i.you)}</td><td>${pct(i.top)}</td><td>${pct(i.winrate)}</td></tr>`));
    return `<h1>${esc(h.hero)}</h1><p class="lede">${h.games} матчів, вінрейт ${pct(h.winrate)}. Обери іншого героя в таблиці нижче.</p><div class="cols">`
      + section("Твої герої", table(["герой", "ігор", "вінрейт", "душі", "смерті"],
        D.heroes.map(q => `<tr class="click ${q === h ? "me" : ""}" data-hero="${q.hero_id}"><td>${esc(q.hero)}</td><td>${q.games}</td><td class="${q.winrate >= .5 ? "w" : "l"}">${pct(q.winrate)}</td><td>${num(q.souls)}</td><td>${num(q.deaths, 1)}</td></tr>`)))
      + section("Ти проти медіани високих рангів", table(["показник", "ти", "топи", "різниця"],
        h.compare.map(c => `<tr><td>${c.label}</td><td>${value(c, c.you)}</td><td>${value(c, c.top)}</td><td class="${c.diff >= 0 ? "good" : "bad"}">${c.diff >= 0 ? "краще на " : "гірше на "}${pct(Math.abs(c.diff))}</td></tr>`)))
      + "</div>"
      + (h.items ? `<div class="cols">${section("Топи беруть, а ти рідко", items(h.items.missing))}${section("Береш ти, а топи рідко", items(h.items.extra))}</div>
          <p class="mute">Відсоток у топів рахується відносно найпопулярнішого предмета цього героя.</p>` : `<p class="mute">Порівняння предметів з'являється від 3 матчів на герої.</p>`);
  }],
  matchups: ["Матчапи", () => `<h1>Матчапи</h1><p class="lede">Проти кого й з ким ти виграєш.</p><div class="cols">
    ${section("Вороги на твоїй лінії", recTable("герой", D.lane_enemies))}
    ${section("Вороги в матчі", recTable("герой", D.enemies))}
    ${section("Союзники", recTable("герой", D.allies))}
    ${section("Гравці, з якими грав 3+ рази", recTable("гравець", D.mates))}
  </div>`],
  habits: ["Тільт і час", () => `<h1>Тільт і час</h1><p class="lede">Коли краще зупинитися.</p><div class="cols">
    ${section("Після поразок", recTable("ситуація", D.streaks))}
    ${section("Час доби", recTable("години", D.hours))}
    ${section("Тривалість матчу", recTable("тривалість", D.lengths))}
  </div>`],
};

async function openMatch(id) {
  const m = await invoke("get_match", { matchId: id });
  if (!m) return;
  const board = ally => table([ally ? "твоя команда" : "вороги", "K/D/A", "душі", "урон", "по об'єктах", "лікування"],
    m.board.filter(r => r.ally === ally).map(r => `<tr class="${r.me ? "me" : ""}"><td>${esc(r.hero)}${r.me ? " (ти)" : ""}</td><td>${r.kills}/${r.deaths}/${r.assists}</td><td>${num(r.souls)}</td><td>${num(r.damage)}</td><td>${num(r.obj_damage)}</td><td>${num(r.healing)}</td></tr>`));
  const main = m.mistakes[0];
  $("#main").innerHTML = `<p><button class="back" data-back>до списку</button></p>
    <div class="verdict">${card(main ? main.code : "clean", main ? main.title : "Без помилок", "<p>карта цього матчу</p>")}
      <div><h1>${esc(m.hero)}</h1><p class="lede">${seal(m.won)} ${time(m.duration)}, ${date(m.start)}, матч № ${m.match_id}</p>
      <p class="lede">рахунок ${m.kills}/${m.deaths}/${m.assists}, ${num(m.souls)} душ</p></div></div>
    ${section("Хронологія", chronology(m))}
    <div class="cols">
      ${section("Твої помилки", m.mistakes.map(q => `<div class="note mine"><b>${esc(q.title)}</b><br>${esc(q.detail)}<br><span class="mute">${esc(q.advice)}</span></div>`).join("") || `<p class="w">За правилами програми помилок не знайдено.</p>`)}
      ${section("Помилки команди", m.team_notes.map(q => `<div class="note">${esc(q)}</div>`).join("") || `<p class="mute">Помітних провалів не знайдено.</p>`)}
    </div>
    ${section("Учасники", board(true) + "<p></p>" + board(false))}
    <div class="cols">
      ${section("Твої душі", lineChart(m.timeline.map(q => [q.t, q.me]), { xfmt: time }))}
      ${section("Твої покупки", table(["предмет", "куплено", "продано"], m.build.map(b => `<tr><td>${esc(b.name)} <span class="mute">T${b.tier}</span></td><td>${time(b.t)}</td><td>${b.sold ? time(b.sold) : ""}</td></tr>`)))}
    </div>`;
  $(".scroll").scrollTop = 0;
}

function render() {
  $("#nav").innerHTML = Object.entries(TABS).map(([k, [name]]) => `<button data-tab="${k}" class="${D && k === tab ? "on" : ""}">${name}</button>`).join("");
  if (D) $("#main").innerHTML = TABS[tab][1]();
}

function status(html, error = false) {
  $("#status").className = error ? "err" : "";
  $("#status").innerHTML = html;
}

function setBusy(v) {
  busy = v;
  $("#go").disabled = v;
}

async function load(accountId) {
  if (busy) return;
  setBusy(true);
  $("#pick").innerHTML = "";
  status("Тасую колоду…");
  try {
    D = await invoke("load", { accountId, limit: +$("#limit").value });
    heroSel = null;
    tab = "overview";
    status(`Проаналізовано ${D.totals.games} з ${D.available} матчів у базі${D.failed ? `, без деталей: ${D.failed}` : ""}.`);
    render();
  } catch (e) {
    status(esc(e), true);
  } finally {
    setBusy(false);
  }
}

async function search() {
  const text = $("#who").value.trim();
  if (!text || busy) return;
  status("Шукаю профіль…");
  try {
    const players = await invoke("find", { text });
    if (!players.length) return status("Нікого не знайдено. Встав посилання на профіль Steam.", true);
    if (players.length === 1) return load(players[0].account_id);
    status("Знайдено кількох гравців, обери себе:");
    $("#pick").innerHTML = players.map(p => `<button data-account="${p.account_id}">${esc(p.name || "без імені")} (${p.account_id})</button>`).join("");
  } catch (e) {
    status(esc(e), true);
  }
}

async function checkUpdate(manual) {
  const box = $("#telegram");
  try {
    const update = await invoke("check_update");
    if (update) {
      box.hidden = false;
      box.innerHTML = `<span>Вийшла версія ${esc(update.version)}. ${esc(update.notes || "")}</span><button data-install>Оновити</button>`;
    } else if (manual) {
      status("У тебе остання версія.");
    }
  } catch (e) {
    if (manual) status("Не вдалося перевірити оновлення: " + esc(e), true);
  }
}

document.addEventListener("click", async e => {
  const el = e.target.closest("[data-tab],[data-match],[data-hero],[data-account],[data-back],[data-install]");
  if (!el) return;
  const d = el.dataset;
  if (d.tab) { if (D) { tab = d.tab; render(); $(".scroll").scrollTop = 0; } }
  else if (d.match) openMatch(+d.match);
  else if (d.hero) { heroSel = +d.hero; render(); }
  else if (d.account) load(+d.account);
  else if (d.back !== undefined) render();
  else if (d.install !== undefined) {
    el.disabled = true;
    el.textContent = "Завантажую…";
    try { await invoke("install_update"); }
    catch (err) { el.disabled = false; el.textContent = "Оновити"; status("Оновлення не встановилось: " + esc(err), true); }
  }
});

$("#form").addEventListener("submit", e => { e.preventDefault(); search(); });
$("#check").addEventListener("click", () => checkUpdate(true));

listen("progress", ({ payload: p }) => {
  if (busy) status(`${esc(p.text)} ${p.total ? `${p.done} з ${p.total} <progress max="${p.total}" value="${p.done}"></progress>` : ""}`);
});

render();
invoke("settings").then(s => {
  $("#version").textContent = "версія " + s.version;
  if (s.account_id) { $("#who").value = s.account_id; $("#limit").value = s.limit; }
});
checkUpdate(false);
