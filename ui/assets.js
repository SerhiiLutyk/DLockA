"use strict";
/* Арти героїв та іконки предметів із гри (deadlock-api.com). Без мережі лишаються медальйони з літерами. */

const ART = { heroes: {}, items: {} };
const ASSET_KEY = "deadlock-coach-art-4";

async function loadArt() {
  try { Object.assign(ART, JSON.parse(localStorage.getItem(ASSET_KEY) || "{}")); } catch { /* пошкоджений кеш просто перезапишемо */ }
  try {
    const [heroes, items, map] = await Promise.all(["heroes", "items", "map"].map(async kind => {
      const reply = await fetch("https://api.deadlock-api.com/v1/assets/" + kind);
      if (!reply.ok) throw new Error(reply.status);
      return reply.json();
    }));
    ART.heroes = Object.fromEntries(heroes.filter(h => h.images).map(h => [h.name, {
      card: h.images.icon_hero_card_webp, small: h.images.icon_image_small_webp, tall: h.images.top_bar_vertical_image_webp,
      id: h.id, bg: h.images.background_image_webp, logo: h.images.name_image, model: h.models?.hero_select, color: h.colors?.ui?.join(" "),
    }]));
    ART.items = Object.fromEntries(items.filter(i => i.shop_image_webp || i.image_webp)
      .map(i => [i.name, { img: i.shop_image_webp || i.image_webp, slot: i.item_slot_type, cls: i.class_name }]));
    ART.shop = Object.fromEntries(items.filter(i => i.type === "upgrade" && i.shopable !== false).map(i => [i.id, { name: i.name, tier: i.item_tier }]));
    ART.map = map.images?.minimap;
    localStorage.setItem(ASSET_KEY, JSON.stringify(ART));
    return true;
  } catch {
    return false;
  }
}

const picture = (src, cls, lazy = true) => src ? `<img class="${cls}" src="${esc(src)}" alt="" ${lazy ? 'loading="lazy"' : ""} decoding="async" draggable="false">` : "";
const heroColor = name => `--hc:${ART.heroes[name]?.color || "216 178 94"}`;
const itemIcon = name => {
  const item = ART.items[name];
  return `<span class="slot ${esc(item?.slot || "")}">${picture(item?.img, "")}</span>`;
};

/* Велика афіша героя: фон, вирізаний портрет і фірмовий напис імені. */
function poster(name, body, cls = "") {
  const art = ART.heroes[name] || {};
  return `<section class="poster ${cls}" data-hero="${esc(name)}" style="${heroColor(name)}">
    ${picture(art.bg, "poster-bg", false)}${picture(art.card, "poster-art", false)}
    <div class="poster-body"><h1 class="poster-name"><span>${esc(name)}</span>${picture(art.logo, "", false)}</h1>${body}</div></section>`;
}

/* картинка, що не завантажилась, зникає: під нею лишається текст */
document.addEventListener("error", e => { if (e.target.tagName === "IMG") e.target.remove(); }, true);
