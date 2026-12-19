"use strict";
/* Ефекти, яким потрібен код: спалахи, хвиля від натиску, золота смуга при зміні вкладки.
   Кожен елемент живе частку секунди й прибирається. */

const Motion = (() => {
  const quiet = () => calm.matches || document.hidden;

  /* скалки та ударне кільце з точки (x, y) */
  function burst(x, y, { count = 22, far = 130, color = "#f4d99a" } = {}) {
    if (quiet()) return;
    const box = document.createElement("div");
    box.className = "burst";
    box.style.cssText = `left:${x}px;top:${y}px;--c:${color}`;
    box.innerHTML = "<b></b>" + "<i></i>".repeat(count);
    document.body.append(box);
    box.firstChild.animate([{ transform: "scale(.2)", opacity: 1 }, { transform: `scale(${far / 34})`, opacity: 0 }], { duration: 620, easing: "ease-out", fill: "both" });
    box.querySelectorAll("i").forEach((shard, i) => {
      const turn = i / count * Math.PI * 2, reach = far * (.55 + (i % 4) * .18);
      shard.animate([
        { transform: `translate(0,0) rotate(${turn + Math.PI / 2}rad) scale(1.2)`, opacity: 1 },
        { transform: `translate(${Math.cos(turn) * reach}px,${Math.sin(turn) * reach + 30}px) rotate(${turn + Math.PI / 2 + 2}rad) scale(.2)`, opacity: 0 },
      ], { duration: 650 + (i % 5) * 70, easing: "cubic-bezier(.1,.7,.3,1)", fill: "both" });
    });
    setTimeout(() => box.remove(), 1100);
  }

  function at(selector, options, wait = 0) {
    setTimeout(() => {
      const el = $(selector);
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) burst(r.left + r.width / 2, r.top + r.height / 2, options);
    }, wait);
  }

  /* матч відкрито: печатка «перемога/поразка» б'є, потім лягає карта */
  function match(m) {
    const color = m.won ? "#63d3a0" : "#9aabf0";
    at(".outcome", { color, count: 18, far: 110 }, 900);
    at(".lead .tarot", { count: 30, far: 190 }, 950);
  }

  function sweep() {
    if (quiet()) return;
    let line = $("#sweep");
    if (!line) document.body.append(line = Object.assign(document.createElement("div"), { id: "sweep" }));
    line.getAnimations().forEach(a => a.cancel());
    line.animate([
      { transform: "scaleX(0)", opacity: 1 },
      { transform: "scaleX(1)", opacity: 1, offset: .7 },
      { transform: "scaleX(1)", opacity: 0 },
    ], { duration: 620, easing: "cubic-bezier(.3,.7,.2,1)" });
  }

  /* хвиля з місця натиску */
  document.addEventListener("pointerdown", e => {
    const target = e.target.closest?.(".btn,.ticket,.callout,.meet,.hero-tile,.player>summary,.person>summary");
    if (!target || target.disabled || quiet()) return;
    const r = target.getBoundingClientRect(), size = Math.max(r.width, r.height) * 1.6;
    const wave = document.createElement("span");
    wave.className = "ripple";
    wave.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    if (getComputedStyle(target).position === "static") target.style.position = "relative";
    target.style.overflow = "hidden";
    target.append(wave);
    wave.animate([{ transform: "scale(.05)", opacity: 1 }, { transform: "scale(1)", opacity: 0 }], { duration: 600, easing: "ease-out" })
      .finished.finally(() => wave.remove());
  });

  return { burst, at, match, sweep };
})();
