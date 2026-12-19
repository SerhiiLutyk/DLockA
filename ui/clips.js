/* Ролики здібностей прямо з гри - лежать на тому ж сервері, що й моделі героїв. Є не для всіх:
   у кого ролика немає, той на афіші просто 3D-модель. Ролик грає один раз, повтор - кнопкою. */

const BASE = "https://assets-bucket.deadlock-api.com/assets-api-res/videos/hero_abilities/";

export const CLIPS = {
  "Abrams": ["Shoulder Charge", "atlas_shoulder_charge"],
  "Bebop": ["Grapple Arm", "bebop_hook"],
  "Calico": ["Return to Shadows", "nano_shadow_pulse"],
  "Dynamo": ["Singularity", "dynamo_singularity"],
  "Holliday": ["Crackshot", "astro_crackshot"],
  "Ivy": ["Air Drop", "tengu_airlift"],
  "Kelvin": ["Frozen Shelter", "kelvin_frozen_shelter"],
  "Lady Geist": ["Life Drain", "ghost_life_drain"],
  "Lash": ["Death Slam", "lash_death_slam"],
  "Mirage": ["Dust Devil", "mirage_tornado"],
  "Paradox": ["Paradoxical Swap", "chrono_chrono_swap"],
  "Pocket": ["Affliction", "pocket_affliction"],
  "Seven": ["Storm Cloud", "gigawatt_storm_cloud"],
  "Shiv": ["Killing Blow", "shiv_killing_blow"],
  "Vindicta": ["Assassinate", "hornet_assassinate"],
  "Viscous": ["Goo Ball", "viscous_goo_bowling_ball"],
  "Vyper": ["Lethal Venom", "viper_venom"],
  "Warden": ["Last Stand", "warden_riot_protocol"],
  "Wraith": ["Card Trick", "wraith_card_trick"],
  "Yamato": ["Power Slash", "yamato_power_slash"],
};

let live = null; // ролик на поточній афіші

/* чи ролик зараз грає (або ось-ось почне) - тоді модель під ним стоїть */
export const rolling = box => live?.box === box && live.on;

export function dropClip() {
  if (!live) return;
  const { box, video, button } = live;
  live = null;
  video.pause();
  video.removeAttribute("src");
  video.load(); // обриваємо завантаження
  video.remove();
  button.remove();
  box.classList.remove("clip-on");
}

/* поставити ролик на афішу; onDone - коли догравав або не зміг. Немає ролика - null */
export function mountClip(box, name, onDone) {
  if (live?.box === box && live.name === name) return live;
  dropClip();
  if (!CLIPS[name]) return null;
  const [ability, file] = CLIPS[name];

  const video = document.createElement("video");
  video.className = "clip";
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.preload = "none";
  video.src = BASE + file + ".webm";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "clip-tag";
  button.dataset.ability = ability;
  const title = window.abilityName?.(ability) || ability;
  button.setAttribute("aria-label", "Показати ролик: " + title);
  const icon = ART.items[ability]?.img;
  if (icon) { const img = document.createElement("img"); img.src = icon; img.alt = ""; button.append(img); }
  button.append("▶ " + title);

  box.querySelector(".poster-body").before(video);
  box.append(button);

  const me = { box, name, video, button, on: false };
  const finish = () => {
    if (live !== me || !me.on) return;
    me.on = false;
    box.classList.remove("clip-on");
    onDone();
  };
  me.play = () => {
    me.on = true;
    if (video.readyState) video.currentTime = 0;
    video.play().catch(finish);
  };
  video.addEventListener("playing", () => { if (live === me && me.on) box.classList.add("clip-on"); });
  video.addEventListener("ended", finish);
  /* без мережі кнопка ні до чого - лишається модель */
  video.addEventListener("error", () => { if (live !== me) return; button.remove(); finish(); });
  button.addEventListener("click", e => { e.stopPropagation(); me.play(); });
  live = me;
  return me;
}

document.addEventListener("visibilitychange", () => {
  if (!live?.on || !live.box.isConnected) return;
  if (document.hidden) live.video.pause();
  else live.video.play().catch(() => {});
});
