"use strict";
/* Карта смертей і вбивці. Координати 0..1, своя база внизу. */

const PHASES = { all: [0, Infinity], lane: [0, 600], mid: [600, 1500], late: [1500, Infinity] };
const OTHERS = "крипи, вежі чи щось інше";
const ZONES = [["на ворожій половині зліва", "на ворожій половині по центру", "на ворожій половині справа"],
  ["у центрі зліва", "у самому центрі", "у центрі справа"],
  ["на своїй половині зліва", "на своїй половині по центру", "на своїй половині справа"]];

const clamp = v => Math.min(.98, Math.max(.02, v));
const zoneOf = s => [Math.min(2, Math.floor(clamp(s.y) * 3)), Math.min(2, Math.floor(clamp(s.x) * 3))];

function mapSvg(spots, { numbered = false, hot = null } = {}) {
  // що більше смертей, то прозоріша кожна пляма: інакше все зливається в білу масу
  const glow = Math.min(1, Math.max(.22, Math.sqrt(30 / (spots.length || 1)))).toFixed(2);
  const image = ART.map ? `<image href="${esc(ART.map)}" width="100" height="100"/>` : "";
  const marks = spots.map((s, i) => {
    const x = (clamp(s.x) * 100).toFixed(2), y = (clamp(s.y) * 100).toFixed(2);
    const tip = `${time(s.t)} · ${s.killer || OTHERS}`;
    return numbered
      ? `<g class="spot" data-at="${s.t}" data-tip="${esc(tip)}" tabindex="0" style="${delay(i, 70)}"><circle cx="${x}" cy="${y}" r="3"/><text x="${x}" y="${+y + 1.1}">${i + 1}</text></g>`
      : `<circle class="heat" cx="${x}" cy="${y}" r="3.6" fill="url(#heat)" opacity="${glow}"/>`;
  }).join("");
  const ring = hot ? `<rect class="hot" x="${hot[1] * 33.33 + 1}" y="${hot[0] * 33.33 + 1}" width="31.3" height="31.3" rx="4"/>` : "";
  return `<div class="map"><svg viewBox="0 0 100 100" role="img" aria-label="Карта твоїх смертей">
    <defs><radialGradient id="heat"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset=".4" stop-color="#ff5a3c" stop-opacity=".45"/><stop offset="1" stop-color="#ff2a1a" stop-opacity="0"/></radialGradient></defs>
    ${image}${ring}${marks}</svg><span class="map-top">вороги</span><span class="map-bottom">твоя база</span></div>`;
}

function killerRows(spots, limit, clickable) {
  const counts = new Map();
  for (const s of spots) counts.set(s.killer || OTHERS, (counts.get(s.killer || OTHERS) || 0) + 1);
  const rows = [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit);
  const max = rows[0]?.[1] || 1;
  return rows.map(([name, n], i) => `<${clickable ? `button data-killer="${esc(name)}" aria-pressed="${state.killer === name}"` : "div"} class="killer ${clickable && state.killer === name ? "on" : ""}" style="${delay(i)}">
    ${medal(name)}<span>${esc(name)}</span><span class="meter loss"><i style="--w:${n / max * 100}%"></i></span><b>${n}</b><small>${pct(n / spots.length)}</small></${clickable ? "button" : "div"}>`).join("")
    || `<p class="none-found">Смертей немає.</p>`;
}

function deaths() {
  const [from, to] = PHASES[state.phase];
  const games = D.matches.filter(m => (state.result === "all" || m.won === (state.result === "win")) && (!state.hero || m.hero === state.hero));
  const spots = games.flatMap(m => m.death_spots || []).filter(s => s.t >= from && s.t < to);
  const shown = state.killer ? spots.filter(s => (s.killer || OTHERS) === state.killer) : spots;

  const cells = new Map();
  for (const s of shown) { const key = zoneOf(s).join(); cells.set(key, (cells.get(key) || 0) + 1); }
  const [hotKey, hotCount] = [...cells].sort((a, b) => b[1] - a[1])[0] || [];
  const hot = hotKey ? hotKey.split(",").map(Number) : null;
  const names = [...new Set(D.matches.map(m => m.hero))].sort();
  const option = (value, label) => `<option value="${esc(value)}" ${value === state.hero ? "selected" : ""}>${esc(label)}</option>`;

  return `<h1>Смерті</h1>${hot ? `<p class="summary">${state.killer ? `<b>${esc(state.killer)}</b> вбиває тебе` : "Найчастіше ти гинеш"} <b class="bad">${ZONES[hot[0]][hot[1]]}</b>: ${hotCount} з ${shown.length} смертей.</p>` : ""}
    <div class="toolbar">${seg("phase", [["all", "Весь матч"], ["lane", "0–10 хв"], ["mid", "10–25 хв"], ["late", "Після 25 хв"]])}
      ${seg("result", [["all", "Усі"], ["win", "Перемоги"], ["loss", "Поразки"]])}
      <select data-select="hero" aria-label="Твій герой">${option("", "Усі твої герої")}${names.map(n => option(n, n)).join("")}</select>
      <span class="count">${shown.length} ${plural(shown.length, "смерть", "смерті", "смертей")} у ${games.length} ${plural(games.length, "матчі", "матчах", "матчах")}</span></div>
    <div class="grid">
      ${panel("c7", "Де ти помираєш", mapSvg(shown, { hot }))}
      ${panel("c5", "Хто тебе вбиває", `<div class="killers">${killerRows(spots, 12, true)}</div>${state.killer ? `<button class="btn ghost" data-allkillers>Показати всіх</button>` : `<p class="mute">Натисни на ворога, щоб побачити на карті тільки його вбивства.</p>`}`)}
    </div>`;
}

/* блок на екрані одного матчу */
function matchDeaths(m) {
  const spots = m.death_spots || [];
  if (!spots.length) return "";
  return `<div class="grid" id="sec-deaths">${panel("c6", "Місця твоїх смертей", mapSvg(spots, { numbered: true }), `<span class="mute">натисни номер, щоб знайти момент</span>`)}
    ${panel("c6", "Хто тебе вбив", killerRows(spots, 6, false))}</div>`;
}
