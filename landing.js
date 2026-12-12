// The landing page: one letter card with the name and the menu.
import { pages, pageURL, manifest, assetURL, fillIllos } from "./global.js";

const html = document.documentElement;
const playing = html.classList.contains("intro-play");
const menu = document.querySelector("#menu");
const hint = document.querySelector("#hint");

// ---------- menu ----------

menu.innerHTML = pages
  .map(
    (p, i) => `
    <li style="--i:${i}">
      <a href="${pageURL(p.path)}">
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

// ---------- intro bookkeeping ----------

if (playing) {
  try {
    sessionStorage.introSeen = "1";
  } catch {}
  setTimeout(() => {
    html.classList.remove("intro-play");
    if (!pointer.classList.contains("is-on")) pointAt(links[0]);
  }, 1100);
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
