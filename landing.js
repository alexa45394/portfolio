// The landing page: blank paper, a few drops of ink, the name, the menu.
import { pages, pageURL, manifest, assetURL, fillIllos } from "./global.js";
import { splash } from "./ink.js";

const html = document.documentElement;
const playing = html.classList.contains("intro-play");
const menu = document.querySelector("#menu");
const hint = document.querySelector("#hint");

// ---------- menu ----------

menu.innerHTML = pages
  .map(
    (p, i) => `
    <li style="--i:${i}">
      <a href="${pageURL(p.path)}" data-ink>
        <span class="word">${p.word}</span>
        <span class="plain">${p.plain}</span>
      </a>
    </li>`
  )
  .join("");

// One pointer that moves to whichever item you're on, like a game menu.
const POINTER_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C2.5 7.5 6.5 4.6 11 5.2L22 12 11 18.8C6.5 19.4 2.5 16.5 2.5 12Z"/></svg>`;
const pointer = document.createElement("span");
pointer.className = "menu-pointer";
pointer.innerHTML = POINTER_SVG;
menu.append(pointer);

const links = [...menu.querySelectorAll("a")];

function pointAt(a) {
  // offsetTop here is measured from the <ol>, which is the positioned parent
  const word = a.querySelector(".word");
  const y = word.offsetTop + word.offsetHeight / 2 - pointer.offsetHeight / 2;
  pointer.style.transform = `translate(0, ${y}px)`;
  pointer.classList.add("is-on");
}

links.forEach((a, i) => {
  a.addEventListener("pointerenter", () => {
    pointAt(a);
    try {
      sessionStorage.firstHover ||= pages[i].word;
    } catch {}
  });
  a.addEventListener("focus", () => pointAt(a));
  a.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    links[(i + d + links.length) % links.length].focus();
  });
});

// ---------- Alexa's own art, when it exists ----------

const m = await manifest();
fillIllos();

if (m.pointer) pointer.innerHTML = `<img src="${assetURL(m.pointer)}" alt="" />`;

if (m["name-handwriting"]) {
  const file = playing ? m["name-handwriting"] : m["name-handwriting-still"] || m["name-handwriting"];
  document.querySelector("#name").innerHTML = `<img src="${assetURL(file)}" alt="Alexa Maxon" />`;
}

// ---------- the first drops ----------

const W = innerWidth, H = innerHeight;
const unit = Math.min(W, H);
const drops =
  W < 640
    ? [
        [0.94, 0.4, 0.09],
        [0.05, 0.72, 0.11],
        [0.9, 0.97, 0.05],
      ]
    : [
        [0.15, 0.25, 0.08],
        [0.85, 0.72, 0.11],
        [0.79, 0.17, 0.04],
        [0.2, 0.82, 0.03],
      ];

if (m["intro-video"]) {
  const v = document.createElement("video");
  Object.assign(v, { src: assetURL(m["intro-video"]), muted: true, playsInline: true, autoplay: playing });
  v.className = "intro-video";
  document.body.prepend(v);
  if (!playing) v.addEventListener("loadeddata", () => (v.currentTime = v.duration || 0));
} else {
  drops.forEach(([fx, fy, fr], i) =>
    splash(fx * W, fy * H, {
      r: fr * unit,
      persistent: true,
      delay: playing ? 150 + i * 300 : 0,
      instant: !playing,
    })
  );
}

// ---------- intro bookkeeping ----------

function finishIntro() {
  html.classList.remove("intro-play");
  html.classList.add("intro-done");
  if (!pointer.classList.contains("is-on")) pointAt(links[0]);
}

if (playing) {
  try {
    sessionStorage.introSeen = "1";
  } catch {}
  const done = setTimeout(finishIntro, 4000);
  document.querySelector("#skip").addEventListener("click", () => {
    clearTimeout(done);
    try {
      sessionStorage.introSkipped = "1";
    } catch {}
    finishIntro();
  });
} else {
  pointAt(links[0]);
}

// the hint goes once someone has tried it
document.addEventListener(
  "click",
  (e) => {
    if (!e.target.closest("a, button")) hint.classList.add("is-gone");
  },
  { capture: true }
);
