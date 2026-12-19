"use strict";
/* Графіки та хронологія матчу з перемоткою. */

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

function lineChart(points, { fmt = num, xfmt = v => v, ref = null, height = 190, width = 620 } = {}) {
  if (points.length < 2) return `<p class="none-found">Замало матчів для графіка.</p>`;
  const W = width, H = height, L = 48, R = 10, T = 10, B = 24;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  let lo = Math.min(...ys, ref ?? Infinity), hi = Math.max(...ys, ref ?? -Infinity);
  if (hi === lo) hi = lo + 1;
  const x = v => L + (v - xs[0]) / (xs.at(-1) - xs[0] || 1) * (W - L - R);
  const y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const line = smooth(points.map(p => [x(p[0]), y(p[1])]));
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">
    <defs><linearGradient id="lc" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#d8b25e" stop-opacity=".35"/><stop offset="1" stop-color="#d8b25e" stop-opacity="0"/></linearGradient></defs>`;
  for (const v of [lo, (lo + hi) / 2, hi]) s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#1f3833"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  s += `<text x="${L}" y="${H - 4}">${xfmt(xs[0])}</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${xfmt(xs.at(-1))}</text>`;
  if (ref != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(ref)}" y2="${y(ref)}" stroke="#aaa590" stroke-dasharray="4 5"/>`;
  s += `<path class="area" d="${line}L${x(xs.at(-1))},${H - B}L${x(xs[0])},${H - B}Z" fill="url(#lc)"/>`;
  s += `<path class="curve" pathLength="1" d="${line}" fill="none" stroke="#d8b25e" stroke-width="2.5"/>`;
  for (const p of points) s += `<circle cx="${x(p[0])}" cy="${y(p[1])}" r="7" fill="transparent" data-tip="${esc(xfmt(p[0]))}: ${esc(fmt(p[1]))}"/>`;
  return s + "</svg>";
}

function deathBars(values) {
  const W = 500, H = 190, B = 24, T = 18, step = W / values.length, max = Math.max(...values, .001);
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block">`;
  values.forEach((v, i) => {
    const h = v / max * (H - B - T), x = i * step + 4, w = step - 8, label = i === 11 ? "55+" : i * 5;
    s += `<rect class="area" x="${x}" y="${H - B - h}" width="${w}" height="${h}" rx="3" fill="${v === max ? "#ff7a63" : "#cd9130"}" data-tip="з ${label} хв: ${num(v, 2)} смерті за гру"/>`;
    s += `<text x="${x + w / 2}" y="${H - 8}" text-anchor="middle">${label}</text>`;
    if (v === max) s += `<text x="${x + w / 2}" y="${H - B - h - 5}" text-anchor="middle">${num(v, 2)}</text>`;
  });
  return s + `<line x1="0" x2="${W}" y1="${H - B}" y2="${H - B}" stroke="#776033"/></svg>`;
}

/* ---------- хронологія ---------- */

const Chrono = {
  m: null, W: 900, t: 0, frame: 0,
  x(t) { return 92 + t / (this.m.duration || 1) * (this.W - 112); },

  draw(m) {
    const box = $("#chrono");
    if (!box) return;
    this.stop();
    this.m = m;
    this.t = m.duration;
    const W = this.W = Math.max(680, Math.round(box.clientWidth)), H = 372, L = 92, R = 20, top = 14, bottom = 206;
    const x = t => this.x(t);
    let hi = Math.max(...m.timeline.map(p => p.diff), 0), lo = Math.min(...m.timeline.map(p => p.diff), 0);
    const floor = Math.max(hi - lo, 1000) * .18;
    hi = Math.max(hi, floor);
    lo = Math.min(lo, -floor);
    const y = v => top + (hi - v) / (hi - lo) * (bottom - top), mid = y(0);
    const line = smooth(m.timeline.map(p => [x(p.t), y(p.diff)]));
    const area = `${line}L${x(m.timeline.at(-1).t)},${mid}L${x(0)},${mid}Z`;
    const grad = (id, color, from, to) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${from}" y2="${to}"><stop offset="0" stop-color="${color}" stop-opacity=".75"/><stop offset="1" stop-color="${color}" stop-opacity=".06"/></linearGradient>`;

    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Хронологія матчу"><defs>${grad("gu", "#cd9130", top, mid)}${grad("gd", "#5590de", bottom, mid)}
      <clipPath id="up"><rect width="${W}" height="${mid}"/></clipPath><clipPath id="down"><rect y="${mid}" width="${W}" height="${H - mid}"/></clipPath></defs>`;
    for (let t = 0; t <= m.duration; t += 300)
      s += `<line x1="${x(t)}" x2="${x(t)}" y1="${top}" y2="${H - 20}" stroke="#1f3833"/><text x="${x(t)}" y="${H - 4}" text-anchor="middle">${t / 60} хв</text>`;
    s += `<g class="area"><path d="${area}" fill="url(#gu)" clip-path="url(#up)"/><path d="${area}" fill="url(#gd)" clip-path="url(#down)"/></g>`;
    s += `<line x1="${L}" x2="${W - R}" y1="${mid}" y2="${mid}" stroke="#776033"/>`;
    for (const [clip, color] of [["up", "#cd9130"], ["down", "#5590de"]])
      s += `<path class="curve" pathLength="1" d="${line}" fill="none" stroke="${color}" stroke-width="3" clip-path="url(#${clip})"/>`;
    s += `<text x="${L - 8}" y="${top + 8}" text-anchor="end">+${num(hi)}</text><text x="${L - 8}" y="${mid + 4}" text-anchor="end">0 душ</text><text x="${L - 8}" y="${bottom}" text-anchor="end">−${num(-lo)}</text>`;
    s += `<g id="marks"></g>`;
    for (const p of m.timeline) s += `<circle cx="${x(p.t)}" cy="${y(p.diff)}" r="8" fill="transparent" data-tip="${time(p.t)}\n${p.diff >= 0 ? "Твоя команда веде на " + num(p.diff) : "Вороги ведуть на " + num(-p.diff)} душ"/>`;

    const rows = { "бої": 248, "твої смерті": 298, "втрати": 334 };
    for (const [name, cy] of Object.entries(rows)) s += `<line x1="${L}" x2="${W - R}" y1="${cy}" y2="${cy}" stroke="#1f3833"/><text x="4" y="${cy + 4}">${name}</text>`;

    let n = 0;
    const event = (t, cx, cy, r, color, name, tip) => `<g class="event" tabindex="0" data-t="${t}" data-tip="${esc(tip)}" aria-label="${esc(tip)}"><g class="pop" style="--d:${600 + n++ * 30}ms">
      <circle class="disc" cx="${cx}" cy="${cy}" r="${r}" stroke="${color}"/><g class="g" transform="translate(${cx - r * .66},${cy - r * .66}) scale(${r * 1.32 / 24})" stroke="${color}">${ICONS[name]}</g></g></g>`;
    // сусідні події розводимо по двох рівнях, щоб значки не накладались
    const spread = () => { let last = -99, up = false; return (cx, cy) => { up = cx - last < 30 ? !up : false; last = cx; return up ? cy - 22 : cy; }; };

    const fightY = spread();
    for (const f of m.fights) {
      const lost = f.lost_us > f.lost_them, cx = x(f.t), cy = fightY(cx, rows["бої"]);
      s += `<text x="${cx}" y="${cy + 28}" text-anchor="middle">${f.lost_them}:${f.lost_us}</text>`;
      s += event(f.t, cx, cy, 14, lost ? "#5590de" : "#cd9130", "swords",
        `${time(f.t)} · ${lost ? "програний бій" : "виграний або рівний бій"}\nзабрали ${f.lost_them}, втратили ${f.lost_us}\nпершим загинув ${f.first}${f.first_me ? " (ти)" : ""}`);
    }
    const deathY = spread();
    for (const t of m.death_times) s += event(t, x(t), deathY(x(t), rows["твої смерті"]), 13, "#ff7a63", "skull", `${time(t)} · твоя смерть`);
    const lossY = spread();
    for (const f of m.fights) f.objectives.forEach((name, i) => {
      const cx = x(f.t) + i * 14;
      s += event(f.t, cx, lossY(cx, rows["втрати"]), 13, "#f0e8d2", "tower", `${time(f.t)} · після бою втрачено: ${name}`);
    });
    for (const note of m.team_notes) if (note.startsWith("Мід-боса"))
      for (const t of timesIn(note, m.duration)) s += event(t, x(t), rows["втрати"], 14, "#f4d99a", "crown", `${time(t)} · мід-боса забрали вороги`);
    s += `<g id="cursor" style="display:none"><line y1="${top}" y2="${H - 20}" stroke="#f4d99a" stroke-width="1.5"/><circle r="6" fill="#f4d99a" stroke="#070e0d" stroke-width="2"/></g>`;
    box.innerHTML = s + "</svg>";
    this.y = y;
    this.seek(m.duration, false);
  },

  /* перевага в момент t (між знімками - лінійно) */
  diffAt(t) {
    const p = this.m.timeline, i = p.findIndex(q => q.t >= t);
    if (i <= 0) return i === 0 ? p[0].diff : p.at(-1).diff;
    const a = p[i - 1], b = p[i];
    return a.diff + (b.diff - a.diff) * (t - a.t) / (b.t - a.t || 1);
  },

  seek(t, show = true) {
    const m = this.m, cursor = $("#cursor");
    if (!m || !cursor) return;
    this.t = t;
    const diff = Math.round(this.diffAt(t)), cx = this.x(t);
    cursor.style.display = show ? "" : "none";
    cursor.firstElementChild.setAttribute("x1", cx);
    cursor.firstElementChild.setAttribute("x2", cx);
    cursor.lastElementChild.setAttribute("cx", cx);
    cursor.lastElementChild.setAttribute("cy", this.y(diff));
    for (const e of $$("#chrono .event")) e.classList.toggle("future", +e.dataset.t > t);
    const range = $("#seek");
    range.value = Math.round(t);
    range.style.setProperty("--p", t / m.duration * 100 + "%");
    const fights = m.fights.filter(f => f.t <= t);
    const taken = fights.reduce((a, f) => a + f.lost_them, 0), lost = fights.reduce((a, f) => a + f.lost_us, 0);
    $("#readout").innerHTML = `${time(t)} · <span style="color:${diff >= 0 ? "#cd9130" : "#5590de"}">${diff >= 0 ? "+" : "−"}${num(Math.abs(diff))}</span>
      <small>у боях ${taken}:${lost}, твоїх смертей ${m.death_times.filter(d => d <= t).length}</small>`;
  },

  /* клік або протягування по графіку */
  seekAt(clientX) {
    const svg = $("#chrono svg");
    const box = svg.getBoundingClientRect();
    const x = (clientX - box.left) / box.width * this.W;
    this.stop();
    this.seek(Math.min(this.m.duration, Math.max(0, (x - 92) / (this.W - 112) * this.m.duration)));
  },

  play() {
    if (this.frame) return this.stop();
    const from = this.t >= this.m.duration - 1 ? 0 : this.t, start = performance.now(), speed = this.m.duration / 14;
    $("#play").textContent = "❚❚";
    const step = now => {
      const t = from + Math.max(0, now - start) / 1000 * speed;
      this.seek(Math.min(t, this.m.duration));
      if (t < this.m.duration && $("#cursor")) this.frame = requestAnimationFrame(step);
      else this.stop();
    };
    this.frame = requestAnimationFrame(step);
  },

  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if ($("#play")) $("#play").textContent = "▶";
  },

  highlight(times) {
    const g = $("#marks");
    if (!g) return;
    this.stop();
    this.seek(this.m.duration, false);
    g.innerHTML = times.map(t => `<g class="mark"><rect x="${this.x(t) - 11}" y="14" width="22" height="334" rx="4"/><line x1="${this.x(t)}" x2="${this.x(t)}" y1="14" y2="348"/></g>`).join("");
    $("#sec-chrono").scrollIntoView({ block: "start", behavior: calm.matches ? "auto" : "smooth" });
  },
};
