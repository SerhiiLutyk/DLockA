"use strict";
/* Усі гравці: хто як зіграв у матчі та з ким ти перетинаєшся. */

/* ---------- ніки (підвантажуються, коли вони потрібні) ---------- */

const NAMES = new Map();
const nameOf = id => NAMES.get(id) || (id > 0 ? "…" : "прихований профіль");
const nameTag = id => `<span data-name="${id}">${esc(nameOf(id))}</span>`;

function learnNames(people) {
  for (const p of people) if (p.name) NAMES.set(p.account_id, p.name);
}

async function fillNames(m) {
  const ids = m.board.map(r => r.account_id).filter(id => id > 0 && !NAMES.has(id));
  let found = {};
  if (ids.length) {
    try { found = await invoke("player_names", { ids }) || {}; } catch { /* без ніків теж зрозуміло: є герої */ }
  }
  for (const [id, name] of Object.entries(found)) NAMES.set(+id, name);
  for (const el of $$("#main [data-name]")) {
    const id = +el.dataset.name;
    el.textContent = NAMES.get(id) || (id > 0 ? "без імені" : "прихований профіль");
  }
}

/* ---------- оцінка гравця в матчі ---------- */

const SCORE_HELP = "Оцінка 0–10 відносно середнього по 12 гравцях матчу:\nдуші 30%, урон або лікування 25%,\nвбивства й асисти 20%, смерті 15%, об'єкти 10%.\n5 = середній рівень у цьому матчі.";

function rate(board) {
  const mean = value => board.reduce((sum, r) => sum + value(r), 0) / board.length || 1;
  const avg = {
    souls: mean(r => r.souls), damage: mean(r => r.damage), healing: mean(r => r.healing || 0),
    obj: mean(r => r.obj_damage), part: mean(r => r.kills + r.assists), deaths: mean(r => r.deaths),
  };
  const rel = (value, base) => Math.max(-1, Math.min(1, value / base - 1));
  return new Map(board.map(r => {
    const sum = .3 * rel(r.souls, avg.souls)
      + .25 * Math.max(rel(r.damage, avg.damage), rel(r.healing || 0, avg.healing) * .8)
      + .2 * rel(r.kills + r.assists, avg.part)
      - .15 * rel(r.deaths, avg.deaths)
      + .1 * rel(r.obj_damage, avg.obj);
    return [r, Math.max(0, Math.min(10, 5 + 5 * sum))];
  }));
}

const tier = score => score >= 6.5 ? "high" : score >= 4 ? "mid" : "low";

/* короткі ярлики: чим гравець запам'ятався в цьому матчі */
function tagsFor(r, board) {
  const best = key => r[key] > 0 && r[key] === Math.max(...board.map(q => q[key] || 0));
  const team = board.filter(q => q.ally === r.ally);
  const rivals = board.filter(q => q.ally !== r.ally && q.lane === r.lane);
  const rivalSouls = rivals.reduce((sum, q) => sum + (q.lane_souls || 0), 0) / (rivals.length || 1);
  const tags = [];
  if (r.mvp === 1) tags.push(["MVP", "gold"]);
  else if (r.mvp) tags.push(["ключовий гравець", "gold"]);
  if (best("souls")) tags.push(["найбільше душ", "good"]);
  if (best("damage")) tags.push(["найбільше урону", "good"]);
  if (best("obj_damage")) tags.push(["найбільше по об'єктах", "good"]);
  if (best("healing")) tags.push(["найбільше лікування", "good"]);
  if (r.deaths >= 6 && r.deaths === Math.max(...team.map(q => q.deaths))) tags.push(["найбільше смертей у команді", "bad"]);
  if (rivalSouls && r.lane_souls) {
    if (r.lane_souls < rivalSouls * .85) tags.push(["програна лінія", "bad"]);
    else if (r.lane_souls > rivalSouls * 1.15) tags.push(["виграна лінія", "good"]);
  }
  return tags.slice(0, 3);
}

/* ---------- команди в матчі ---------- */

const BOARD_SORTS = { score: null, souls: r => r.souls, damage: r => r.damage };

function versusRow(label, us, them, i) {
  const total = us + them || 1;
  return `<div class="tug" style="${delay(i, 60)}"><b class="${us >= them ? "w" : ""}">${num(us)}</b>
    <span class="tug-bar"><i class="us" style="width:${us / total * 100}%"></i><i class="them" style="width:${them / total * 100}%"></i></span>
    <b class="${them > us ? "l" : ""}">${num(them)}</b><small>${label}</small></div>`;
}

function laneRows(board) {
  const lanes = [...new Set(board.map(r => r.lane))].sort((a, b) => a - b);
  const mine = board.find(r => r.me)?.lane;
  const souls = list => list.reduce((sum, r) => sum + (r.lane_souls || 0), 0) / (list.length || 1);
  return lanes.map((lane, i) => {
    const us = board.filter(r => r.lane === lane && r.ally), them = board.filter(r => r.lane === lane && !r.ally);
    if (!us.length || !them.length || !souls(them)) return "";
    const diff = Math.round(souls(us) - souls(them));
    return `<div class="duel ${lane === mine ? "mine" : ""}" style="${delay(i, 90)}">
      <span class="side">${us.map(r => `<span data-tip="${esc(r.hero)}${r.me ? " (ти)" : ""}\n${num(r.lane_souls)} душ на 9:00">${medal(r.hero)}</span>`).join("")}</span>
      <span class="duel-mid"><b class="${diff < 0 ? "bad" : "good"}">${diff > 0 ? "+" : ""}${num(diff)}</b><small>${lane === mine ? "твоя лінія" : "душ на гравця"}</small>
        <span class="diverge"><i class="${diff < 0 ? "bad" : "good"}" style="--w:${Math.min(Math.abs(diff) / 4000, 1) * 50}%"></i></span></span>
      <span class="side right">${them.map(r => `<span data-tip="${esc(r.hero)}\n${num(r.lane_souls)} душ на 9:00">${medal(r.hero)}</span>`).join("")}</span></div>`;
  }).join("");
}

function historyLine(r, m) {
  const person = D.people?.find(p => p.account_id === r.account_id);
  const others = person?.met.filter(q => q.id !== m.match_id) || [];
  if (!others.length) return `<p class="mute">У завантажених матчах ви перетиналися лише тут.</p>`;
  const won = list => list.filter(q => D.matches.find(x => x.match_id === q.id)?.won).length;
  const allies = others.filter(q => q.ally), foes = others.filter(q => !q.ally);
  const part = (list, label) => list.length ? `${label} ${list.length} ${plural(list.length, "раз", "рази", "разів")} (твоїх перемог: ${won(list)})` : "";
  return `<p>Ще зустрічалися: ${[part(allies, "в одній команді"), part(foes, "проти одне одного")].filter(Boolean).join(", ")}.
    <button class="link" data-person="${r.account_id}">Уся історія</button></p>`;
}

function playerRow(r, m, score, max, i) {
  const bar = (key, label) => `<span class="stat-bar"><b>${num(r[key] / 1000, 1)}k</b><span><i style="--w:${r[key] / max[key] * 100}%"></i></span><small>${label}</small></span>`;
  const art = ART.heroes[r.hero];
  return `<details class="player ${r.ally ? "ally" : "enemy"} ${r.me ? "me" : ""}" style="${delay(i, 45)};${heroColor(r.hero)}">
    <summary>
      <span class="portrait">${art ? picture(art.card, "") : medal(r.hero)}</span>
      <span class="who"><strong>${esc(r.hero)}${r.me ? `<em>ти</em>` : ""}</strong><small>${r.me ? esc(D.profile.name || "") : nameTag(r.account_id)}</small>
        <span class="tags">${tagsFor(r, m.board).map(([t, c]) => `<i class="${c}">${t}</i>`).join("")}</span></span>
      <span class="score ${tier(score)}" style="--v:${score * 10}" data-tip="${esc(SCORE_HELP)}"><b>${num(score, 1)}</b></span>
      <span class="kda"><b>${r.kills} / ${r.deaths} / ${r.assists}</b><small>K / D / A</small></span>
      ${bar("souls", "душі")}${bar("damage", "урон")}${bar("obj_damage", "об'єкти")}
      <span class="chev">›</span>
    </summary>
    <div class="detail">
      <div class="facts">
        <span><b>${num(r.lane_souls)}</b><small>душ на 9:00</small></span>
        <span><b>${num(r.last_hits)}</b><small>ласт-хітів</small></span>
        <span><b>${num(r.denies)}</b><small>денаїв</small></span>
        <span><b>${num(r.level)}</b><small>рівень</small></span>
        <span><b>${num(r.healing)}</b><small>лікування</small></span>
        <span><b>${num(r.obj_damage)}</b><small>урон по об'єктах</small></span>
        <span><b>${num(r.taken)}</b><small>отримано урону</small></span>
        <span><b>${pct(r.accuracy)}</b><small>точність</small></span>
      </div>
      <div class="loadout">${(r.items || []).map(item => `<span data-tip="${esc(item.name)} · T${item.tier ?? "?"}">${itemIcon(item.name)}</span>`).join("") || `<span class="mute">Предметів немає.</span>`}</div>
      ${r.me || r.account_id <= 0 ? "" : `${historyLine(r, m)}<button class="btn ghost" data-account="${r.account_id}">Розібрати всі матчі цього гравця</button>`}
    </div>
  </details>`;
}

function teamsBlock(m) {
  if (!m.board.length) return "";
  const scores = rate(m.board);
  const max = key => Math.max(...m.board.map(r => r[key]), 1);
  const top = { souls: max("souls"), damage: max("damage"), obj_damage: max("obj_damage") };
  const order = BOARD_SORTS[state.boardSort] || (r => scores.get(r));
  const side = ally => m.board.filter(r => r.ally === ally).sort((a, b) => order(b) - order(a));
  const sum = (ally, key) => m.board.filter(r => r.ally === ally).reduce((total, r) => total + (r[key] || 0), 0);
  const mates = m.board.filter(r => r.ally && !r.me).sort((a, b) => scores.get(b) - scores.get(a));
  const call = (r, label, cls) => `<div class="callout ${cls}">${medal(r.hero)}<span><small>${label}</small><strong>${esc(r.hero)}</strong>${nameTag(r.account_id)}</span><b class="${tier(scores.get(r))}">${num(scores.get(r), 1)}</b></div>`;
  const column = (ally, title) => {
    const list = side(ally);
    const average = list.reduce((total, r) => total + scores.get(r), 0) / (list.length || 1);
    return `<h3 class="team-title ${ally ? "ally" : "enemy"}">${title}<small>середня оцінка ${num(average, 1)}</small></h3>
      ${list.map((r, i) => playerRow(r, m, scores.get(r), top, ally ? i : i + 6)).join("")}`;
  };

  return `<div id="sec-teams">
    <div class="grid">
      ${panel("c7", "Команда проти команди", [["kills", "вбивства"], ["souls", "душі"], ["damage", "урон по героях"], ["obj_damage", "урон по об'єктах"], ["healing", "лікування"]]
        .map(([key, label], i) => versusRow(label, sum(true, key), sum(false, key), i)).join(""), `<span class="mute"><i class="key us"></i>твоя <i class="key them"></i>вороги</span>`)}
      ${panel("c5", "Лінії на 9:00", laneRows(m.board) || `<p class="none-found">Немає даних по лініях.</p>`)}
    </div>
    ${mates.length > 1 ? `<div class="callouts">${call(mates[0], "Найсильніше в твоїй команді", "best")}${call(mates.at(-1), "Найслабше в твоїй команді", "worst")}</div>` : ""}
    <section class="panel"><div class="head"><h2>Хто як зіграв</h2>
      <span class="head-tools"><span class="mute">натисни на гравця</span>${seg("boardSort", [["score", "За оцінкою"], ["souls", "За душами"], ["damage", "За уроном"]])}</span></div>
      ${column(true, "Твоя команда")}${column(false, "Вороги")}
    </section></div>`;
}

/* ---------- вкладка «Гравці» ---------- */

const rateOf = (wins, games) => games ? wins / games : 0;

function peopleList() {
  const query = state.pname.trim().toLowerCase();
  const list = D.people.filter(p =>
    (state.people !== "ally" || p.with_games) &&
    (state.people !== "enemy" || p.vs_games) &&
    (!query || (p.name || "").toLowerCase().includes(query) || p.heroes.some(([h]) => h.toLowerCase().includes(query))));
  if (state.psort === "games") return list;
  const enemy = state.people === "enemy";
  const value = p => enemy ? rateOf(p.vs_wins, p.vs_games) : rateOf(p.with_wins, p.with_games);
  const enough = p => (enemy ? p.vs_games : p.with_games) >= 2;
  const direction = state.psort === "best" ? -1 : 1;
  return list.filter(enough).sort((a, b) => direction * (value(a) - value(b)) || b.games - a.games);
}

const split = (wins, games, label) => `<span class="split">${games
  ? `<b class="${wins * 2 >= games ? "w" : "l"}">${wins} з ${games}</b><span class="meter ${wins * 2 >= games ? "win" : "loss"}"><i style="--w:${wins / games * 100}%"></i></span>`
  : `<b class="mute">–</b>`}<small>${label}</small></span>`;

function personBody(p) {
  const rows = p.met.map(q => {
    const m = D.matches.find(x => x.match_id === q.id);
    return m ? `<button class="meet ${m.won ? "" : "lost"}" data-match="${q.id}">${medal(q.hero)}<span><strong>${esc(q.hero)}</strong><small>${q.ally ? "у твоїй команді" : "проти тебе"}</small></span>
      <b>${q.kills} / ${q.deaths} / ${q.assists}</b><span class="${m.won ? "w" : "l"}">${m.won ? "перемога" : "поразка"}</span><small>${date(m.start)} · ти на ${esc(m.hero)}</small></button>` : "";
  }).join("");
  return `<div class="facts">
      <span><b>${num(p.kills, 1)} / ${num(p.deaths, 1)} / ${num(p.assists, 1)}</b><small>середні K / D / A</small></span>
      <span><b>${num(p.souls)}</b><small>душ за матч</small></span>
      <span><b>${num(p.damage)}</b><small>урону за матч</small></span>
    </div>
    <div class="meets">${rows}</div>
    <button class="btn ghost" data-account="${p.account_id}">Розібрати всі матчі цього гравця</button>`;
}

/* вміст картки малюється лише коли її відкрили */
function peopleRows() {
  const list = peopleList();
  return list.map((p, i) => `<details class="person" data-id="${p.account_id}" ${state.person === p.account_id ? "open" : ""} style="${delay(i, 30)}">
    <summary>
      <span class="faces">${p.heroes.map(([h, n]) => `<span data-tip="${esc(h)}: ${n}">${medal(h)}</span>`).join("")}</span>
      <span class="who"><strong>${esc(p.name || "без імені")}</strong><small>${p.games} ${plural(p.games, "матч", "матчі", "матчів")} разом чи проти</small></span>
      ${split(p.with_wins, p.with_games, "перемог разом")}
      ${split(p.vs_wins, p.vs_games, "перемог проти")}
      <span class="chev">›</span>
    </summary>
    <div class="detail">${state.person === p.account_id ? personBody(p) : ""}</div></details>`).join("")
    || `<p class="none-found">Нікого не знайдено за цими умовами.</p>`;
}

function people() {
  if (!D.people?.length) {
    return `<h1>Гравці</h1><p class="none-found">У цих матчах ще ніхто не траплявся двічі. Завантаж більше матчів: «Інший гравець» → кількість.</p>`;
  }
  const mates = D.people.filter(p => p.with_games >= 2), foes = D.people.filter(p => p.vs_games >= 2);
  const pick = (list, value) => [...list].sort((a, b) => value(b) - value(a))[0];
  const cards = [
    ["Найчастіший союзник", pick(mates, p => p.with_games), p => `${p.with_games} ${plural(p.with_games, "матч", "матчі", "матчів")}, перемог ${pct(rateOf(p.with_wins, p.with_games))}`, ""],
    ["З ким тобі йде найкраще", pick(mates, p => rateOf(p.with_wins, p.with_games) * 100 + p.with_games), p => `${p.with_wins} з ${p.with_games} разом`, "best"],
    ["Найнезручніший суперник", pick(foes, p => (1 - rateOf(p.vs_wins, p.vs_games)) * 100 + p.vs_games), p => `перемог проти: ${p.vs_wins} з ${p.vs_games}`, "worst"],
  ].filter(c => c[1]);
  return `<h1>Гравці</h1><p class="mute">Усі, хто траплявся тобі хоча б двічі: ${D.people.length}.</p>
    <div class="callouts">${cards.map(([label, p, text, cls]) => `<button class="callout ${cls}" data-person="${p.account_id}">${medal(p.heroes[0][0])}<span><small>${label}</small><strong>${esc(p.name || "без імені")}</strong>${text(p)}</span></button>`).join("")}</div>
    <div class="toolbar">${seg("people", [["all", "Усі"], ["ally", "Союзники"], ["enemy", "Вороги"]])}
      ${seg("psort", [["games", "Найчастіші"], ["best", "Найкращі"], ["worst", "Найгірші"]])}
      <input id="pname" type="search" placeholder="нік або герой" value="${esc(state.pname)}" aria-label="Пошук серед гравців" autocomplete="off" spellcheck="false"></div>
    <div id="people-list">${peopleRows()}</div>`;
}

document.addEventListener("input", e => {
  if (e.target.id !== "pname") return;
  state.pname = e.target.value;
  $("#people-list").innerHTML = peopleRows();
});

/* toggle не спливає, тому слухаємо на фазі перехоплення */
document.addEventListener("toggle", e => {
  const card = e.target;
  if (!card.classList?.contains("person")) return;
  const id = +card.dataset.id;
  if (!card.open) { if (state.person === id) state.person = null; return; }
  state.person = id;
  const body = card.querySelector(".detail");
  if (!body.innerHTML.trim()) body.innerHTML = personBody(D.people.find(p => p.account_id === id));
}, true);
