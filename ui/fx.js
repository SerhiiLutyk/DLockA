"use strict";
/* Спільні дрібниці та ефекти: іскри, підсвітка під курсором, поява при прокручуванні, лічильники. */

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => v == null ? "–" : Number(v).toLocaleString("uk-UA", { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = v => v == null ? "–" : Math.round(v * 100) + "%";
const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const date = s => new Date(s * 1000).toLocaleString("uk-UA", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
/* 1 гра, 2 гри, 5 ігор */
function plural(n, one, few, many) {
  const d = Math.abs(n) % 10, h = Math.abs(n) % 100;
  return d === 1 && h !== 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}
const delay = (i, step = 35, max = 600) => `--d:${Math.min(i * step, max)}ms`;

/* Медальйон із літерами замість портрета: колір завжди той самий для героя. */
function medal(name) {
  const words = String(name).replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean);
  const letters = words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2);
  const hue = [...String(name)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  const art = typeof ART === "undefined" ? null : ART.heroes[name];
  return `<span class="medal" style="--h:${hue}" aria-hidden="true">${esc(letters)}${art ? picture(art.small, "") : ""}</span>`;
}

/* лічильник: <b data-count="55" data-suffix="%"> */
function countUp(el) {
  const to = +el.dataset.count, digits = +(el.dataset.digits || 0), suffix = el.dataset.suffix || "";
  const show = v => { el.textContent = num(v, digits) + suffix; };
  if (calm.matches || document.hidden) return show(to);
  const start = performance.now();
  const step = now => {
    const k = Math.min(1, Math.max(0, (now - start) / 900));
    show(to * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  };
  show(0);
  requestAnimationFrame(step);
  setTimeout(() => show(to), 1100); // якщо кадри не малюються, значення все одно правильне
}

let observer;
function animateView() {
  observer?.disconnect();
  observer = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); observer.unobserve(e.target); }
  }, { root: $("#scroll"), threshold: .06 });
  $$("#main .panel, #main .trial").forEach((el, i) => {
    el.classList.add("reveal");
    el.style.setProperty("--d", Math.min(i * 60, 360) + "ms");
    observer.observe(el);
  });
  // якщо спостерігач мовчить (вікно згорнуте), вміст усе одно з'являється
  const shown = $$("#main .reveal");
  setTimeout(() => shown.forEach(el => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add("in"); }), 500);
  $$("#main [data-count]").forEach(countUp);
}

document.addEventListener("pointermove", e => {
  const panel = e.target.closest?.(".panel");
  if (panel) {
    const r = panel.getBoundingClientRect();
    panel.style.setProperty("--mx", e.clientX - r.left + "px");
    panel.style.setProperty("--my", e.clientY - r.top + "px");
  }
  const card = e.target.closest?.(".tilt");
  const inner = $(".tilt .tarot-inner");
  if (inner && !calm.matches) {
    const r = card?.getBoundingClientRect();
    inner.style.setProperty("--ry", r ? `${((e.clientX - r.left) / r.width - .5) * 22}deg` : "0deg");
    inner.style.setProperty("--rx", r ? `${(.5 - (e.clientY - r.top) / r.height) * 18}deg` : "0deg");
  }
});

/* золоті іскри на тлі */
(() => {
  const canvas = $("#embers"), ctx = canvas.getContext("2d");
  let sparks = [];
  const resize = () => {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    sparks = Array.from({ length: 46 }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 1.6 + .4, v: Math.random() * .25 + .08, p: Math.random() * 6.3 }));
  };
  const frame = t => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of sparks) {
      s.y -= s.v;
      if (s.y < -4) { s.y = canvas.height + 4; s.x = Math.random() * canvas.width; }
      ctx.globalAlpha = .18 + .3 * Math.abs(Math.sin(t / 1400 + s.p));
      ctx.fillStyle = "#f4d99a";
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(t / 2600 + s.p) * 14, s.y, s.r, 0, 6.3);
      ctx.fill();
    }
    if (!calm.matches) requestAnimationFrame(frame);
  };
  addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
})();

function showTip(el, x, y) {
  const tip = $("#tip");
  tip.hidden = false;
  tip.textContent = el.dataset.tip;
  tip.style.left = Math.max(8, Math.min(x + 16, innerWidth - tip.offsetWidth - 8)) + "px";
  tip.style.top = Math.min(y + 16, innerHeight - tip.offsetHeight - 8) + "px";
}
document.addEventListener("mousemove", e => {
  const el = e.target.closest?.("[data-tip]");
  if (el) showTip(el, e.clientX, e.clientY);
  else $("#tip").hidden = true;
});
document.addEventListener("focusin", e => {
  if (e.target.dataset?.tip) {
    const r = e.target.getBoundingClientRect();
    showTip(e.target, r.right, r.bottom);
  }
});
document.addEventListener("focusout", () => { $("#tip").hidden = true; });

/* клік по заголовку сортує будь-яку таблицю */
document.addEventListener("click", e => {
  const th = e.target.closest?.("th");
  if (!th) return;
  const table = th.closest("table"), index = th.cellIndex;
  const down = th.getAttribute("aria-sort") !== "descending";
  table.querySelectorAll("th").forEach(h => h.removeAttribute("aria-sort"));
  th.setAttribute("aria-sort", down ? "descending" : "ascending");
  const value = row => {
    const text = row.cells[index].textContent.trim();
    const n = parseFloat(text.replace(/\s/g, "").replace(",", ".").replace(":", "."));
    return Number.isNaN(n) ? text : n;
  };
  const rows = [...table.tBodies[0].rows];
  rows.sort((a, b) => {
    const x = value(a), y = value(b);
    const r = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "uk");
    return down ? -r : r;
  });
  table.tBodies[0].append(...rows);
});
