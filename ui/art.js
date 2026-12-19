"use strict";
/* Уся графіка намальована для цієї програми: значки подій та гравюри арканів. */

const ICONS = {
  swords: '<path d="M4 4l11 11M20 4L9 15M13 17l4-4M7 13l4 4M15 15l5 5M9 15l-5 5"/>',
  skull: '<path d="M5 11a7 7 0 1 1 14 0c0 3-2 4-2 6H7c0-2-2-3-2-6zM9 17v3h6v-3M12 17v3"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/>',
  tower: '<path d="M7 21l1-11h8l1 11M6 10V4h3v2h2V4h2v2h2V4h3v6zM5 21h14M11 21v-4h2v4"/>',
  crown: '<path d="M4 18l-1-11 5 4 4-7 4 7 5-4-1 11zM4 21h16"/>',
  gate: '<path d="M5 21V10a7 7 0 0 1 14 0v11M3 21h18M12 3v6l-3 4 4 3-2 5"/>',
  coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7v10M9.5 9.5h4a1.6 1.6 0 0 1 0 3.2h-3a1.6 1.6 0 0 0 0 3.2h4"/>',
  blade: '<path d="M12 2l2.5 4v10h-5V6zM6 16h12M12 16v5M10 22h4"/>',
  target: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>',
  fall: '<path d="M4 5l6 7 4-3 6 9M20 12v6h-6"/>',
  lone: '<circle cx="12" cy="7" r="3.5"/><path d="M5 21c0-6 3-9 7-9s7 3 7 9z"/>',
};
const icon = (name, cls = "") => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.target}</svg>`;

/* severity: 3 - критично, 2 - важливо, 1 - дрібниця */
const ARCANA = {
  lane_lost: { roman: "I", name: "Зламана брама", severity: 3, icon: "gate", art: '<path d="M70 190V104a50 50 0 0 1 100 0v86M82 190v-84a38 38 0 0 1 76 0v84M120 56v38l-17 24 24 22-15 22 8 28M58 190h124M70 122h12M158 122h12M70 150h12M158 150h12"/>' },
  early_deaths: { roman: "II", name: "Поспішний мрець", severity: 2, icon: "skull", art: '<path d="M80 62h80M80 188h80M88 62c0 34 64 46 64 63s-64 30-64 63M152 62c0 34-64 46-64 63s64 30 64 63M104 82h32l-16 24zM96 184l24-20 24 20M120 110v42M44 96h28M38 112h24M46 128h18"/>' },
  too_many_deaths: { roman: "III", name: "Коло повернень", severity: 3, icon: "skull", art: '<circle cx="120" cy="124" r="66"/><circle cx="120" cy="124" r="56"/><path d="M182 68l4 30-30-4M58 180l-4-30 30 4M94 118a26 26 0 1 1 52 0c0 14-11 17-11 28h-30c0-11-11-14-11-28zM108 146v14h24v-14M120 146v14"/><circle cx="110" cy="120" r="6"/><circle cx="130" cy="120" r="6"/>' },
  solo_deaths: { roman: "IV", name: "Самітник", severity: 2, icon: "lone", art: '<path d="M94 92h52l12 18v60l-12 18H94l-12-18v-60zM102 92V78a18 18 0 0 1 36 0v14M120 52v8M120 118c22 24 13 46 0 46s-22-22 0-46zM96 106v68M144 106v68M52 190h136M60 80l14 10M180 80l-14 10M46 130h20M174 130h20"/>' },
  costly_death: { roman: "V", name: "Впала вежа", severity: 3, icon: "tower", art: '<path d="M88 190l8-100h48l8 100M84 90V60h16v12h12V60h16v12h12V60h16v30zM70 190h100M110 190v-26a10 10 0 0 1 20 0v26M108 112h8v16h-8zM126 134h8v16h-8zM186 38l-40 46h22l-32 48M70 78l-12 10 8 8M64 120l-14 6M172 142l16 10-8 10"/>' },
  low_farm: { roman: "VI", name: "Порожня чаша", severity: 1, icon: "coin", art: '<path d="M76 78h88c0 48-18 70-44 70s-44-22-44-70zM86 90h68M120 148v30M92 192c12-18 44-18 56 0zM70 192h100M76 86c-24 0-24 34 10 36M164 86c24 0 24 34-10 36M120 40v20M88 50l8 14M152 50l-8 14"/><circle cx="62" cy="164" r="8"/><circle cx="182" cy="170" r="6"/>' },
  low_damage: { roman: "VII", name: "Сплячий клинок", severity: 2, icon: "blade", art: '<path d="M120 46l14 24v86h-28V70zM120 74v74M84 156h72M96 156c-8 4-14 2-18-4M144 156c8 4 14 2 18-4M120 156v30M112 170h16M108 192h24M158 70h22l-22 24h22M62 110h16l-16 18h16"/>' },
  low_objective: { roman: "VIII", name: "Ціла цитадель", severity: 2, icon: "tower", art: '<path d="M120 48l68 24v50c0 40-28 66-68 82-40-16-68-42-68-82V72zM120 62l56 20v40c0 32-22 54-56 68-34-14-56-36-56-68V82zM88 156v-48h12v10h10v-10h20v10h10v-10h12v48zM112 156v-18a8 8 0 0 1 16 0v18"/>' },
  low_accuracy: { roman: "IX", name: "Сліпий стрілець", severity: 1, icon: "target", art: '<path d="M46 124c20-34 46-48 74-48s54 14 74 48c-20 34-46 48-74 48s-54-14-74-48zM68 176l104-104M164 68l14-2-2 14M76 168l-16 2 2 16 6-12zM120 54v12M90 60l5 11M150 60l-5 11M90 188l5-11M150 188l-5-11M120 194v-12"/><circle cx="120" cy="124" r="24"/><circle cx="120" cy="124" r="9"/>' },
  clean: { roman: "X", name: "Чиста зірка", severity: 0, icon: "crown", art: '<path d="M120 46l16 62 60 16-60 16-16 62-16-62-60-16 60-16zM76 80l22 22M164 80l-22 22M76 168l22-22M164 168l-22-22"/><circle cx="120" cy="124" r="14"/>' },
};

/* Гравюрне тло: промені, кільця, штрихована земля та зірки. */
const ENGRAVING = (() => {
  let rays = "", ground = "";
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * Math.PI * 2, r1 = 86, r2 = i % 2 ? 98 : 110;
    rays += `M${(120 + Math.cos(a) * r1).toFixed(1)} ${(124 + Math.sin(a) * r1).toFixed(1)}L${(120 + Math.cos(a) * r2).toFixed(1)} ${(124 + Math.sin(a) * r2).toFixed(1)}`;
  }
  for (let i = 0; i < 9; i++) ground += `M${40 + i * 7} ${210 + i * 3}H${200 - i * 7}`;
  const star = (x, y, r) => `M${x} ${y - r}L${x + r / 3} ${y - r / 3}L${x + r} ${y}L${x + r / 3} ${y + r / 3}L${x} ${y + r}L${x - r / 3} ${y + r / 3}L${x - r} ${y}L${x - r / 3} ${y - r / 3}Z`;
  return `<g class="fine"><path d="${rays}${ground}"/><circle cx="120" cy="124" r="80"/><circle cx="120" cy="124" r="76" stroke-dasharray="1 5"/><path d="${star(26, 30, 9)}${star(214, 30, 9)}${star(26, 220, 6)}${star(214, 220, 6)}"/></g>`;
})();

function tarot(code, sub = "", cls = "") {
  const a = ARCANA[code] || ARCANA.clean;
  return `<div class="tarot ${cls}"><div class="tarot-inner">
    <div class="face"><span class="roman">${a.roman}</span><svg class="engraving" viewBox="0 0 240 240" aria-hidden="true">${ENGRAVING}<g class="bold">${a.art}</g></svg><strong>${a.name}</strong>${sub}</div>
    <div class="face back" aria-hidden="true"><svg class="engraving" viewBox="0 0 240 240">${ENGRAVING}</svg></div>
  </div></div>`;
}
