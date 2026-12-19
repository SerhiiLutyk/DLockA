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
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const LEVELS = ["", "дрібниця", "важливо", "критично"];

let D = null, M = null, tab = "overview", heroSel = null, busy = false;

function table(head, rows) {
  if (!rows.length) return `<p class="empty">Записів поки немає.</p>`;
  return `<table><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr>${rows.join("")}</table>`;
}
const section = (title, body, cls = "panel") => `<section><h2>${title}</h2><div class="${cls}">${body}</div></section>`;
const recTable = (label, rows) => table([label, "ігор", "перемог", "вінрейт"],
  rows.slice(0, 15).map(r => `<tr><td>${esc(r.name)}</td><td>${r.games}</td><td>${r.wins}</td><td class="${r.winrate >= .5 ? "w" : "l"}">${r.games ? pct(r.winrate) : "–"}</td></tr>`));

/* ---------- графіки ---------- */

/* Монотонна крива: плавна, але не вигадує піків, яких немає в даних. */
function smooth(p) {
  if (p.length < 3) return p.map((q, i) => `${i ? "L" : "M"}${q[0]},${q[1]}`).join("");
  const slope = [], t = [];
  for (let i = 0; i < p.length - 1; i++) slope.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1));
  t.push(slope[0]);
  for (let i = 1; i < p.length - 1; i++) {
    const a = slope[i - 1], b = slope[i];
    t.push(a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs((a + b) / 2), 3 * Math.abs(a), 3 * Math.abs(b)));
  }
  t.push(slope.at(-1));
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    d += `C${p[i][0] + h},${p[i][1] + t[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - t[i + 1] * h} ${p[i + 1][0]},${p[i + 1][1]}`;
  }
  return d;
}

function lineChart(points, { fmt = num, xfmt = v => v, ref = null } = {}) {
  if (points.length < 2) return `<p class="empty">Замало матчів для графіка.</p>`;
  const W = 560, H = 176, L = 48, R = 8, T = 8, B = 24;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  let lo = Math.min(...ys, ref ?? Infinity), hi = Math.max(...ys, ref ?? -Infinity);
  if (hi === lo) hi = lo + 1;
  const x = v => L + (v - xs[0]) / (xs.at(-1) - xs[0] || 1) * (W - L - R);
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  for (const v of [lo, (lo + hi) / 2, hi]) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#203a34"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  s += `<text x="${L}" y="${H - 4}">${xfmt(xs[0])}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${xfmt(xs.at(-1))}</text>`;
  if (ref != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(ref)}" y2="${y(ref)}" stroke="#bbb49e" stroke-dasharray="4 4"/>`;
  s += `<path class="curve" pathLength="1" d="${smooth(points.map(p => [x(p[0]), y(p[1])]))}" fill="none" stroke="#d5ad58" stroke-width="2"/>`;
  for (const p of points) s += `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="8" fill="transparent" data-tip="${esc(xfmt(p[0]))}: ${esc(fmt(p[1]))}"/>`;
  return `<div class="chart">${s}</svg></div>`;
}

function deathBars(values) {
  const W = 560, H = 176, B = 24, T = 16, step = W / values.length, max = Math.max(...values, .001);
  let s = `<svg viewBox="0 0 ${W} ${H}">`;
  values.forEach((v, i) => {
    const h = v / max * (H - B - T), x = i * step + 4, w = step - 8, label = i === 11 ? "55+" : i * 5;
    s += `<rect x="${x}" y="${H - B - h}" width="${w}" height="${h}" fill="#c28a2c" data-tip="з ${label} хв: ${num(v, 2)} смерті за гру"/>`;
    s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${label}</text>`;
    if (v === max) s += `<text x="${x + w / 2}" y="${H - B - h - 4}" text-anchor="middle">${num(v, 2)}</text>`;
  });
  return `<div class="chart">${s}<line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="#7a6433"/></svg></div>`;
}

/* ---------- хронологія матчу ---------- */

const chronoScale = (m, W) => ({ L: 96, R: 24, x: t => 96 + t / (m.duration || 1) * (W - 120) });

function drawChronology() {
  const box = $("#chrono");
  if (!box || !M) return;
  const m = M, W = Math.max(720, Math.round(box.clientWidth - 16)), H = 408;
  const { L, R, x } = chronoScale(m, W), top = 16, bottom = 224;
  // шкала за реальними межами; іншій стороні нуля лишаємо щонайменше 15%
  let hi = Math.max(...m.timeline.map(p => p.diff), 0), lo = Math.min(...m.timeline.map(p => p.diff), 0);
  const floor = Math.max(hi - lo, 1000) * .15;
  hi = Math.max(hi, floor); lo = Math.min(lo, -floor);
  const y = v => top + (hi - v) / (hi - lo) * (bottom - top), mid = y(0);
  const line = smooth(m.timeline.map(p => [x(p.t), y(p.diff)]));
  const area = `${line}L${x(m.timeline.at(-1).t)},${mid}L${x(0)},${mid}Z`;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Хронологія матчу: перевага по душах, бої, смерті та втрачені об'єкти">`;
  for (let t = 0; t <= m.duration; t += 300)
    s += `<line x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 24}" stroke="#203a34"/><text x="${x(t)}" y="${H - 8}" text-anchor="middle">${t / 60} хв</text>`;
  s += `<clipPath id="up"><rect width="${W}" height="${mid}"/></clipPath><clipPath id="down"><rect y="${mid}" width="${W}" height="${H - mid}"/></clipPath>`;
  const fade = (id, color, from, to) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${from}" y2="${to}"><stop offset="0" stop-color="${color}" stop-opacity=".7"/><stop offset="1" stop-color="${color}" stop-opacity=".08"/></linearGradient>`;
  s += `<defs>${fade("gu", "#c28a2c", top, mid)}${fade("gd", "#4d86d6", bottom, mid)}</defs>`;
  s += `<g class="area"><path d="${area}" fill="url(#gu)" clip-path="url(#up)"/><path d="${area}" fill="url(#gd)" clip-path="url(#down)"/></g>`;
  s += `<line x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}" stroke="#7a6433"/>`;
  s += `<path class="curve" pathLength="1" d="${line}" fill="none" stroke="#c28a2c" stroke-width="3" clip-path="url(#up)"/><path class="curve" pathLength="1" d="${line}" fill="none" stroke="#4d86d6" stroke-width="3" clip-path="url(#down)"/>`;
  s += `<text x="${L - 8}" y="${top + 8}" text-anchor="end">+${num(hi)}</text><text x="${L - 8}" y="${mid + 4}" text-anchor="end">0 душ</text><text x="${L - 8}" y="${bottom}" text-anchor="end">−${num(-lo)}</text>`;
  s += `<g id="marks"></g>`;
  for (const p of m.timeline) s += `<circle cx="${x(p.t)}" cy="${y(p.diff)}" r="8" fill="transparent" data-tip="${time(p.t)}\n${p.diff >= 0 ? "Твоя команда веде на " + num(p.diff) : "Вороги ведуть на " + num(-p.diff)} душ"/>`;

  const rows = { "бої": 264, "твої смерті": 320, "втрати": 372 };
  for (const [name, cy] of Object.entries(rows))
    s += `<line x1="${L}" x2="${W - R}" y1="${cy}" y2="${cy}" stroke="#203a34"/><text x="8" y="${cy + 4}">${name}</text>`;

  const event = (cx, cy, r, color, name, tip) => `<g class="event" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><circle class="disc" cx="${cx}" cy="${cy}" r="${r}" stroke="${color}"/>
    <g class="g" transform="translate(${cx - r * .66},${cy - r * .66}) scale(${r * 1.32 / 24})" stroke="${color}">${ICONS[name]}</g></g>`;
  // сусідні події розводимо по двох рівнях, щоб значки не накладались
  const spread = () => { let last = -99, up = false; return (cx, cy) => { up = cx - last < 34 ? !up : false; last = cx; return up ? cy - 24 : cy; }; };

  const fightY = spread();
  for (const f of m.fights) {
    const lost = f.lost_us > f.lost_them, cx = x(f.t);
    const cy = fightY(cx, rows["бої"]);
    s += `<text x="${cx}" y="${cy + 30}" text-anchor="middle">${f.lost_them}:${f.lost_us}</text>`;
    s += event(cx, cy, 16, lost ? "#4d86d6" : "#c28a2c", "swords",
      `${time(f.t)} · ${lost ? "програний бій" : "виграний або рівний бій"}\nзабрали ${f.lost_them}, втратили ${f.lost_us}\nпершим загинув ${f.first}${f.first_me ? " (ти)" : ""}`);
  }
  const deathY = spread();
  for (const t of m.death_times) s += event(x(t), deathY(x(t), rows["твої смерті"]), 15, "#ff8066", "skull", `${time(t)} · твоя смерть`);
  const lossY = spread();
  for (const f of m.fights) f.objectives.forEach((name, i) => {
    const cx = x(f.t) + i * 14;
    s += event(cx, lossY(cx, rows["втрати"]), 15, "#efe6cf", "tower", `${time(f.t)} · після бою втрачено: ${name}`);
  });
  for (const note of m.team_notes) if (note.startsWith("Мід-боса"))
    for (const t of timesIn(note, m.duration)) s += event(x(t), rows["втрати"], 16, "#d5ad58", "crown", `${time(t)} · мід-боса забрали вороги`);
  box.innerHTML = s + "</svg>";
}

function highlight(times) {
  const g = $("#marks");
  if (!g || !M) return;
  const { x } = chronoScale(M, +$("#chrono svg").viewBox.baseVal.width);
  g.innerHTML = times.map(t => `<g class="mark"><rect x="${x(t) - 12}" y="16" width="24" height="368"/><line x1="${x(t)}" x2="${x(t)}" y1="16" y2="384"/></g>`).join("");
  const box = $("#chrono").getBoundingClientRect(), view = $(".scroll").getBoundingClientRect();
  if (box.top < view.top || box.bottom > view.bottom) $("#chrono").scrollIntoView({ block: "center", behavior: calm.matches ? "auto" : "smooth" });
}

/* ---------- помилки ---------- */

const timesIn = (text, duration) => [...String(text).matchAll(/(\d{1,3}):([0-5]\d)/g)]
  .map(q => +q[1] * 60 + +q[2]).filter(t => t <= duration);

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
  const team = m.team_notes.map(text => {
    const [, title, name, severity] = TEAM_TYPES.find(t => text.startsWith(t[0])) || ["", "Команда", "swords", 1];
    return { title, text, severity, icon: name, times: timesIn(text, m.duration) };
  }).sort((a, b) => b.severity - a.severity);
  // однотипні провали команди збираємо в одну картку
  const grouped = [];
  for (const q of team) {
    const same = grouped.find(g => g.title === q.title);
    if (same) { same.lines.push(q.text); same.times.push(...q.times); }
    else grouped.push({ ...q, lines: [q.text], times: [...q.times] });
  }
  return { mine, team: grouped };
}

const chips = times => times.slice(0, 6).map(t => `<button class="chip" data-at="${t}">${time(t)}</button>`).join("")
  + (times.length > 6 ? `<span class="mute more">і ще ${times.length - 6}</span>` : "");
const mistakeCard = q => `<article class="mistake s${q.severity}" data-times="${q.times.join(",")}">${icon(q.icon)}<div>
  <span class="level">${LEVELS[q.severity]}</span><h3>${esc(q.title)}${q.lines?.length > 1 ? ` × ${q.lines.length}` : ""}</h3>${(q.lines || [q.text]).map(line => `<p>${esc(line)}</p>`).join("")}
  ${q.advice ? `<p class="mute">${esc(q.advice)}</p>` : ""}${chips(q.times)}</div></article>`;

/* ---------- вкладки ---------- */

const TABS = {
  overview: ["Розклад", () => {
    const t = D.totals, p = D.profile;
    const last = D.matches.slice(0, 30).reverse();
    const curses = D.goals.map(g => `<article class="curse">${tarot(g.code, `<small>${esc(g.title)}</small>`)}
      <div class="meter"><span style="width:${g.share * 100}%"></span></div>
      <p class="mute">у ${pct(g.share)} матчів, в останніх п'яти: ${g.last5} з 5</p><p>${esc(g.advice)}</p></article>`).join("");
    return `<h1 class="title">${esc(p.name || p.account_id)}</h1>
      <p class="lede">${num(t.games)} матчів, ${num(t.hours)} годин у грі${p.badge ? `, ранг ${Math.floor(p.badge / 10)}.${p.badge % 10}` : ""}</p>
      <div class="plates" style="margin-top:24px"><div><small>вінрейт</small><b class="${t.winrate >= .5 ? "w" : "l"}">${pct(t.winrate)}</b></div>
        <div><small>вбивства / смерті / асисти</small><b>${num(t.kills, 1)} / ${num(t.deaths, 1)} / ${num(t.assists, 1)}</b></div>
        <div><small>душ за матч</small><b>${num(t.souls)}</b></div></div>
      <h2>Твої три прокляття</h2><div class="spread">${curses || `<article class="curse">${tarot("clean", "<small>Повторюваних помилок немає</small>")}</article>`}</div>
      ${section("Останні матчі", `<div class="tally">${last.map(m => `<button class="${m.won ? "" : "l"}" data-match="${m.match_id}" aria-label="${m.won ? "перемога" : "поразка"}" data-tip="${m.won ? "перемога" : "поразка"}: ${esc(m.hero)}\n${date(m.start)}"></button>`).join("")}</div><p class="lede">зліва старіші; повний ромб — перемога, порожній — поразка</p>`)}
      <div class="cols">
        ${section(`Вінрейт, середнє за ${D.window}`, lineChart(D.trend.map(q => [q.i, q.winrate]), { fmt: pct, xfmt: v => "матч " + v, ref: .5 }))}
        ${section("Душі за хвилину", lineChart(D.trend.map(q => [q.i, q.souls_min]), { xfmt: v => "матч " + v }))}
        ${section("Смерті за матч", lineChart(D.trend.map(q => [q.i, q.deaths]), { fmt: v => num(v, 1), xfmt: v => "матч " + v }))}
        ${section("Коли ти помираєш", deathBars(D.death_minutes))}
      </div>`;
  }],
  matches: ["Матчі", () => `<h1 class="title">Матчі</h1><p class="lede">Натисни на рядок, щоб відкрити розбір.</p>` + section("Журнал",
    table(["герой", "дата", "результат", "K/D/A", "душі", "лінія", "час", "зауваження"],
      D.matches.map(m => `<tr class="click" tabindex="0" data-match="${m.match_id}"><td>${esc(m.hero)}</td><td>${date(m.start)}</td><td>${seal(m.won)}</td><td>${m.kills}/${m.deaths}/${m.assists}</td><td>${num(m.souls)}</td><td class="${m.lane_diff < 0 ? "bad" : "good"}">${m.lane_diff > 0 ? "+" : ""}${num(m.lane_diff)}</td><td>${time(m.duration)}</td><td class="wrap-cell">${m.mistakes.map(esc).join("; ")}</td></tr>`)))],
  mistakes: ["Помилки", () => `<h1 class="title">Повторювані помилки</h1><p class="lede">Порівняй вінрейт із помилкою та без неї: так видно, що коштує найдорожче.</p>`
    + section("Зведення", table(["помилка", "матчів", "частка", "останні 20", "вінрейт з нею", "без неї"],
      D.recurring.map(r => `<tr><td>${esc(r.title)}</td><td>${r.count}</td><td>${pct(r.share)}</td><td>${pct(r.recent)}</td><td class="bad">${pct(r.wr_with)}</td><td class="good">${pct(r.wr_without)}</td></tr>`)))
    + `<h2>Що з цим робити</h2><div class="cards">${D.recurring.map(r => `<article class="mistake s${ARCANA[r.code].severity}">${icon(ARCANA[r.code].icon)}<div><span class="level">${LEVELS[ARCANA[r.code].severity]}</span><h3>${esc(r.title)}</h3><p>${esc(r.advice)}</p></div></article>`).join("")}</div>`],
  heroes: ["Герої", () => {
    const h = D.heroes.find(q => q.hero_id === heroSel) || D.heroes[0];
    const value = (c, v) => c.key === "accuracy" ? pct(v) : num(v, v < 20 ? 1 : 0);
    const items = list => table(["предмет", "ти", "топи", "вінрейт у топів"], list.map(i => `<tr><td>${esc(i.name)} <span class="mute">T${i.tier}</span></td><td>${pct(i.you)}</td><td>${pct(i.top)}</td><td>${pct(i.winrate)}</td></tr>`));
    return `<h1 class="title">${esc(h.hero)}</h1><p class="lede">${h.games} матчів, вінрейт ${pct(h.winrate)}. Обери іншого героя в таблиці нижче.</p><div class="cols">`
      + section("Твої герої", table(["герой", "ігор", "вінрейт", "душі", "смерті"],
        D.heroes.map(q => `<tr class="click ${q === h ? "me" : ""}" tabindex="0" data-hero="${q.hero_id}"><td>${esc(q.hero)}</td><td>${q.games}</td><td class="${q.winrate >= .5 ? "w" : "l"}">${pct(q.winrate)}</td><td>${num(q.souls)}</td><td>${num(q.deaths, 1)}</td></tr>`)))
      + section("Ти проти медіани високих рангів", table(["показник", "ти", "топи", "різниця"],
        h.compare.map(c => `<tr><td>${c.label}</td><td>${value(c, c.you)}</td><td>${value(c, c.top)}</td><td class="${c.diff >= 0 ? "good" : "bad"}">${c.diff >= 0 ? "краще на " : "гірше на "}${pct(Math.abs(c.diff))}</td></tr>`)))
      + "</div>"
      + (h.items ? `<div class="cols">${section("Топи беруть, а ти рідко", items(h.items.missing))}${section("Береш ти, а топи рідко", items(h.items.extra))}</div>
          <p class="lede">Відсоток у топів рахується відносно найпопулярнішого предмета цього героя.</p>` : `<p class="empty">Порівняння предметів з'являється від 3 матчів на герої.</p>`);
  }],
  matchups: ["Матчапи", () => `<h1 class="title">Матчапи</h1><p class="lede">Проти кого й з ким ти виграєш.</p><div class="cols">
    ${section("Вороги на твоїй лінії", recTable("герой", D.lane_enemies))}
    ${section("Вороги в матчі", recTable("герой", D.enemies))}
    ${section("Союзники", recTable("герой", D.allies))}
    ${section("Гравці, з якими грав 3+ рази", recTable("гравець", D.mates))}
  </div>`],
  habits: ["Тільт і час", () => `<h1 class="title">Тільт і час</h1><p class="lede">Коли краще зупинитися.</p><div class="cols">
    ${section("Після поразок", recTable("ситуація", D.streaks))}
    ${section("Час доби", recTable("години", D.hours))}
    ${section("Тривалість матчу", recTable("тривалість", D.lengths))}
  </div>`],
};

/* ---------- екран матчу ---------- */

const ICONS_LARGE = name => `<g transform="translate(60 64) scale(5)" style="stroke-width:.5">${ICONS[name]}</g>`;

function verdict(main) {
  if (!main) return `<div class="verdict none">${icon("crown")}<div><div class="over">Вирок матчу</div><h3>Чисто</h3><p>За правилами програми помилок не знайдено.</p></div></div>`;
  return `<div class="verdict" data-times="${main.times.join(",")}">${icon(main.icon)}<div><div class="over">Вирок матчу</div><h3>${esc(main.title)}</h3>
    <p>${esc(main.text)}</p>${main.advice ? `<p class="advice">${esc(main.advice)}</p>` : ""}${chips(main.times)}</div>
    <svg class="engraving seal-art" viewBox="0 0 240 240" aria-hidden="true">${ENGRAVING}<g class="bold">${ARCANA[main.code]?.art || ICONS_LARGE(main.icon)}</g></svg></div>`;
}

async function openMatch(id) {
  const m = await invoke("get_match", { matchId: id });
  if (!m) return;
  M = m;
  tab = "matches";
  document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  const { mine, team } = findings(m);
  const main = mine[0] || team[0];
  const board = (ally, title) => section(title, table(["герой", "K/D/A", "душі", "урон", "об'єкти", "лікув."],
    m.board.filter(r => r.ally === ally).map(r => `<tr class="${r.me ? "me" : ""}"><td>${esc(r.hero)}${r.me ? " (ти)" : ""}</td><td>${r.kills}/${r.deaths}/${r.assists}</td><td>${num(r.souls)}</td><td>${num(r.damage)}</td><td>${num(r.obj_damage)}</td><td>${num(r.healing)}</td></tr>`)));
  const cardSub = mine[0] ? `<small>${esc(mine[0].title)}</small>` : "<small>твоїх помилок немає</small>";

  $("#main").innerHTML = `<button class="btn ghost" data-back>← до списку</button>
    <div class="hero">${tarot(mine[0]?.code || "clean", cardSub, "flip tilt")}
      <div class="hero-info"><div class="mute">матч № ${m.match_id} · ${date(m.start)}</div><h1>${esc(m.hero)}</h1>
        <span class="outcome ${m.won ? "w" : "l"}">${m.won ? "перемога" : "поразка"}</span>
        <div class="plates"><div><small>K / D / A</small><b>${m.kills} / ${m.deaths} / ${m.assists}</b></div><div><small>душі</small><b>${num(m.souls)}</b></div><div><small>тривалість</small><b>${time(m.duration)}</b></div></div>
      </div></div>
    ${verdict(main)}
    <h2>Хронологія</h2><div class="panel" id="chrono"></div>
    <div class="legend"><span><i style="background:var(--us)"></i>веде твоя команда / виграний бій</span><span><i style="background:var(--them)"></i>ведуть вороги / програний бій</span><span>${icon("swords")}бій</span><span>${icon("skull", "bad")}твоя смерть</span><span>${icon("tower")}втрачений об'єкт</span><span>${icon("crown")}мід-бос</span></div>
    <div class="cols">
      <section><h2>Твої помилки</h2><div class="cards">${mine.map(mistakeCard).join("") || `<p class="empty">За правилами програми помилок не знайдено.</p>`}</div></section>
      <section><h2>Помилки команди</h2><div class="cards">${team.map(mistakeCard).join("") || `<p class="empty">Помітних провалів не знайдено.</p>`}</div></section>
    </div>
    <div class="cols teams">${board(true, "Твоя команда")}${board(false, "Вороги")}</div>
    <div class="cols">
      ${section("Твої душі", lineChart(m.timeline.map(q => [q.t, q.me]), { xfmt: time }))}
      ${section("Твої покупки", table(["предмет", "куплено", "продано"], m.build.map(b => `<tr><td>${esc(b.name)} <span class="mute">T${b.tier}</span></td><td>${time(b.t)}</td><td>${b.sold ? time(b.sold) : ""}</td></tr>`)))}
    </div>`;
  $(".scroll").scrollTop = 0;
  $("#status").textContent = "";
  drawChronology();
}

/* ---------- каркас ---------- */

function emptyScreen(loading = false) {
  return `<div class="fan ${loading ? "shuffle" : ""}">${[0, 1, 2].map(() => `<div class="tarot"><div class="tarot-inner"><div class="face"><svg class="engraving" viewBox="0 0 240 240">${ENGRAVING}<g class="bold">${ARCANA.clean.art}</g></svg></div></div></div>`).join("")}</div>
    <h1 class="title">${loading ? "Тасую колоду…" : "Карти долі твоїх матчів"}</h1>
    <p class="lede">${loading ? "Перший аналіз триває довше, далі матчі беруться з кешу." : "Назви себе, і карти розкажуть, де ти програєш."}</p>`;
}

function render() {
  M = null;
  $("#nav").innerHTML = Object.entries(TABS).map(([k, [name]]) => `<button data-tab="${k}" class="${D && k === tab ? "on" : ""}">${name}</button>`).join("");
  $("#main").innerHTML = D ? TABS[tab][1]() : emptyScreen();
}

function status(html, error = false) {
  $("#status").className = error ? "err" : "";
  $("#status").innerHTML = html;
}

async function load(accountId) {
  if (busy) return;
  busy = true;
  $("#go").disabled = true;
  $("#pick").innerHTML = "";
  M = null;
  $("#main").innerHTML = emptyScreen(true);
  try {
    D = await invoke("load", { accountId, limit: +$("#limit").value });
    heroSel = null;
    tab = "overview";
    status(`Проаналізовано ${D.totals.games} з ${D.available} матчів у базі${D.failed ? `, без деталей: ${D.failed}` : ""}.`);
    render();
  } catch (e) {
    render();
    status(esc(e), true);
  } finally {
    busy = false;
    $("#go").disabled = false;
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
    $("#pick").innerHTML = players.map(p => `<button class="btn ghost" data-account="${p.account_id}">${esc(p.name || "без імені")} (${p.account_id})</button>`).join("");
  } catch (e) {
    status(esc(e), true);
  }
}

async function checkUpdate(manual) {
  try {
    const update = await invoke("check_update");
    const badge = $("#update");
    if (update) {
      badge.hidden = false;
      badge.textContent = `Оновити до ${update.version}`;
      badge.dataset.tip = update.notes || "Вийшла нова версія";
    } else if (manual) {
      status("У тебе остання версія.");
    }
  } catch (e) {
    if (manual) status("Не вдалося перевірити оновлення: " + esc(e), true);
  }
}

document.addEventListener("click", e => {
  const el = e.target.closest("[data-tab],[data-match],[data-hero],[data-account],[data-back],[data-at]");
  if (!el) return;
  const d = el.dataset;
  if (d.tab) { if (D) { tab = d.tab; render(); $(".scroll").scrollTop = 0; } }
  else if (d.match) openMatch(+d.match);
  else if (d.hero) { heroSel = +d.hero; render(); }
  else if (d.account) load(+d.account);
  else if (d.back !== undefined) { tab = "matches"; render(); }
  else if (d.at) {
    document.querySelectorAll(".chip.on").forEach(c => c.classList.remove("on"));
    el.classList.add("on");
    highlight([+d.at]);
  }
});

/* клік по самій помилці (не по таймкоду) підсвічує всі її моменти */
document.addEventListener("click", e => {
  const box = e.target.closest("[data-times]");
  if (box && !e.target.closest("[data-at]") && box.dataset.times) highlight(box.dataset.times.split(",").map(Number));
});

document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.matches("tr[data-match],tr[data-hero]")) e.target.click();
});

function showTip(el, x, y) {
  const tip = $("#tip");
  tip.hidden = false;
  tip.textContent = el.dataset.tip;
  tip.style.left = Math.min(x + 16, innerWidth - tip.offsetWidth - 8) + "px";
  tip.style.top = Math.min(y + 16, innerHeight - tip.offsetHeight - 8) + "px";
}
document.addEventListener("mousemove", e => {
  const el = e.target.closest("[data-tip]");
  if (el) showTip(el, e.clientX, e.clientY);
  else $("#tip").hidden = true;

  const card = e.target.closest(".tilt");
  const tilted = $(".tilt .tarot-inner");
  if (!tilted || calm.matches) return;
  const r = card?.getBoundingClientRect();
  tilted.style.setProperty("--ry", r ? `${((e.clientX - r.left) / r.width - .5) * 12}deg` : "0deg");
  tilted.style.setProperty("--rx", r ? `${(.5 - (e.clientY - r.top) / r.height) * 12}deg` : "0deg");
});
document.addEventListener("focusin", e => {
  if (e.target.matches(".event")) {
    const r = e.target.getBoundingClientRect();
    showTip(e.target, r.right, r.bottom);
  }
});
document.addEventListener("focusout", () => { $("#tip").hidden = true; });

$("#update").addEventListener("click", async e => {
  const badge = e.currentTarget, label = badge.textContent;
  badge.disabled = true;
  badge.textContent = "Завантажую…";
  try { await invoke("install_update"); }
  catch (err) { badge.disabled = false; badge.textContent = label; status("Оновлення не встановилось: " + esc(err), true); }
});
$("#form").addEventListener("submit", e => { e.preventDefault(); search(); });
$("#check").addEventListener("click", () => checkUpdate(true));

let resizing;
addEventListener("resize", () => { clearTimeout(resizing); resizing = setTimeout(drawChronology, 150); });

listen("progress", ({ payload: p }) => {
  if (busy) status(`${esc(p.text)} ${p.total ? `${p.done} з ${p.total} <progress max="${p.total}" value="${p.done}"></progress>` : ""}`);
});

render();
invoke("settings").then(s => {
  $("#version").textContent = "версія " + s.version;
  if (s.account_id) { $("#who").value = s.account_id; $("#limit").value = s.limit; }
});
checkUpdate(false);
