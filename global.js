// Shared by every page: header menu, footer, the stationery frame,
// click stamps, day/night, illustration slots,
// and helpers other scripts import.

// The site root is wherever this file lives, so links work on
// alexamaxon.com, github.io/portfolio/, localhost, and previews.
export const ROOT = new URL("./", import.meta.url).href;

const host = location.hostname;
const PRETTY = /alexamaxon\.com$|github\.io$|^localhost$|^127\.0\.0\.1$/.test(host);

// Draft mode shows labelled placeholders for anything unfinished.
// It's on everywhere except the live site, or with ?draft.
export const DRAFT =
  !/alexamaxon\.com$|github\.io$/.test(host) || new URLSearchParams(location.search).has("draft");

export function pageURL(path) {
  if (!PRETTY && (path === "" || path.endsWith("/"))) path += "index.html";
  return ROOT + path;
}

export const pages = [
  { path: "about/", word: "Prélude", plain: "about" },
  { path: "projects/", word: "Répertoire", plain: "projects" },
  { path: "cv.html", word: "Resume", plain: "cv" },
  { path: "contact/", word: "Correspondence", plain: "contact" },
  { path: "curiosities/", word: "Curiosities", plain: "extras" },
];

const isLanding = document.body.classList.contains("landing");

// What The Deduction (on Curiosities) gets to work with. Session only.
try {
  if (!sessionStorage.entryRef) {
    let ref = "direct";
    try {
      const r = new URL(document.referrer);
      if (r.host !== location.host) ref = r.host;
    } catch {}
    sessionStorage.entryRef = ref;
  }
  const seen = (sessionStorage.pagesVisited || "").split(",").filter(Boolean);
  const here = location.pathname.split("/").slice(-2).join("/");
  if (!seen.includes(here)) sessionStorage.pagesVisited = [...seen, here].join(",");
} catch {}

function norm(p) {
  return p.replace(/index\.html$/, "");
}

function currentPage() {
  const here = norm(new URL(location.href).pathname);
  const rootPath = new URL(ROOT).pathname;
  const rel = here.startsWith(rootPath) ? here.slice(rootPath.length) : here;
  if (/^(build|meta)\//.test(rel)) return "curiosities/";
  return pages.find((p) => rel === p.path)?.path;
}

// ---------- illustration manifest ----------

let manifestPromise;
export function manifest() {
  manifestPromise ??= fetch(ROOT + "lib/illustrations.json")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));
  return manifestPromise;
}

export function assetURL(file) {
  return ROOT + "images/illustrations/" + file;
}

// <figure class="illo" data-illo="slot-name" data-hint="..."> renders the
// artwork if it exists; otherwise nothing on the live site, or a labelled
// box in draft mode.
export async function fillIllos(root = document) {
  const m = await manifest();
  for (const fig of root.querySelectorAll("figure.illo[data-illo]")) {
    if (fig.dataset.filled) continue;
    fig.dataset.filled = "1";
    const file = m[fig.dataset.illo];
    if (file) {
      const img = new Image();
      img.src = assetURL(file);
      img.alt = fig.dataset.alt || "";
      img.loading = "lazy";
      fig.append(img);
    } else if (DRAFT) {
      fig.innerHTML = `<div class="slot-empty">Draft: ${escapeHTML(fig.dataset.hint || fig.dataset.illo)}</div>`;
    } else {
      fig.remove();
    }
  }
}

if (!DRAFT) document.querySelectorAll("[data-draft]").forEach((n) => n.remove());

// ---------- header + footer (inner pages) ----------

function menuLinkHTML(p, cls = "") {
  return `<a href="${pageURL(p.path)}" class="${cls}"><span class="word">${p.word}</span><span class="plain">${p.plain}</span></a>`;
}

if (!isLanding) {
  const cur = currentPage();
  const head = document.createElement("header");
  head.className = "site-head";
  head.innerHTML = `
    <a class="site-name" href="${pageURL("")}">Alexa Maxon</a>
    <nav aria-label="Menu">
      ${pages.map((p) => menuLinkHTML(p, p.path === cur ? "current" : "")).join("")}
    </nav>`;
  document.body.prepend(head);

  const foot = document.createElement("footer");
  foot.className = "site-foot";
  foot.innerHTML = `
    <a href="mailto:almaxon@ucsd.edu">almaxon@ucsd.edu</a>
    <a href="https://github.com/alexa45394" target="_blank" rel="noopener noreferrer">GitHub</a>`;
  document.body.append(foot);

  manifest().then((m) => {
    if (m["name-handwriting"]) {
      head.querySelector(".site-name").innerHTML = `<img src="${assetURL(m["name-handwriting-still"] || m["name-handwriting"])}" alt="Alexa Maxon" />`;
    }
  });
}

// ---------- cranes and the nib trail ----------

import("./flourish.js").then(async ({ startCranes, startPenTrail }) => {
  const m = await manifest();
  // the cranes greet you once, on the landing card
  if (isLanding) startCranes({ first: 900, crane: m.crane ? assetURL(m.crane) : null });
  startPenTrail();
});

// ---------- the stationery frame ----------

// One corner piece, mirrored into the other three by CSS: a scalloped
// notch in the outer rule, a dotted echo, and a small curl.
const CORNER = `<svg viewBox="0 0 34 34" aria-hidden="true">
  <rect class="cover" x="-1" y="-1" width="32" height="32"/>
  <path d="M0.5 31V15.5A15 15 0 0 0 15.5 0.5H31" fill="none" stroke="currentColor" stroke-width="1"/>
  <path class="dots" d="M7.75 31V20.6A22 22 0 0 0 20.6 7.75H31" fill="none" stroke-width="1.5" stroke-dasharray="0.1 3.4" stroke-linecap="round"/>
  <circle cx="4.6" cy="4.6" r="2.6" fill="none" stroke="currentColor" stroke-width="1"/>
  <circle cx="4.6" cy="4.6" r="0.9" fill="currentColor"/>
</svg>`;

const frame = document.createElement("div");
frame.className = "sheet-frame";
frame.setAttribute("aria-hidden", "true");
frame.innerHTML = ["tl", "tr", "bl", "br"].map((c) => `<span class="corner ${c}">${CORNER}</span>`).join("");
document.body.prepend(frame);

// ---------- day / night ----------

const root = document.documentElement;
const toggle = document.createElement("button");
toggle.type = "button";
toggle.className = "theme-toggle";
function labelToggle() {
  const night = root.dataset.theme === "night" || root.dataset.theme === "dark";
  toggle.textContent = night ? "day" : "night";
  toggle.setAttribute("aria-label", night ? "Switch to the day theme" : "Switch to the night theme");
}
labelToggle();
toggle.addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "night" || root.dataset.theme === "dark" ? "day" : "night";
  try {
    localStorage.theme = root.dataset.theme;
  } catch {}
  labelToggle();
});
document.body.append(toggle);

// ---------- click the paper, press a small ornament ----------

// Stand-ins from the frame's own vocabulary until Alexa's drawings are
// listed under "click-stamps" in lib/illustrations.json.
// A small rubber stamp: two rings, a dotted ring between, a star in the
// middle, pressed a little unevenly so it reads as ink, not a vector.
const STAMP = `<svg viewBox="-20 -20 40 40">
  <g fill="none" stroke="currentColor">
    <circle r="17" stroke-width="1.8"/>
    <circle r="13.5" stroke-width="0.9"/>
    <circle r="10.5" stroke-width="1.4" stroke-dasharray="0.1 2.6" stroke-linecap="round"/>
  </g>
  <path fill="currentColor" d="M0-6.5L1.6-2.2 6.2-2 2.6 0.9 3.9 5.4 0 2.8-3.9 5.4-2.6 0.9-6.2-2-1.6-2.2Z"/>
</svg>`;
const STAMPS = [STAMP];

let paintedStamps = [];
manifest().then((m) => {
  if (Array.isArray(m["click-stamps"])) paintedStamps = m["click-stamps"].map(assetURL);
});

document.addEventListener("click", (e) => {
  if (e.button !== 0) return;
  if (e.target.closest("a, button, input, textarea, select, label, summary, [role=tab], iframe, svg, .no-ink")) return;
  if (String(getSelection?.() || "").length) return;
  const s = document.createElement("span");
  s.className = "stamp";
  s.setAttribute("aria-hidden", "true");
  s.style.left = e.pageX + "px";
  s.style.top = e.pageY + "px";
  s.style.setProperty("--r", Math.round(Math.random() * 90 - 45) + "deg");
  s.innerHTML = paintedStamps.length
    ? `<img src="${paintedStamps[Math.floor(Math.random() * paintedStamps.length)]}" alt="" />`
    : STAMPS[Math.floor(Math.random() * STAMPS.length)];
  s.addEventListener("animationend", () => s.remove());
  document.body.append(s);
  try {
    sessionStorage.stampCount = String(Number(sessionStorage.stampCount || 0) + 1);
  } catch {}
});

// ---------- contact form (from lab 3) ----------

const form = document.querySelector("form[action^='mailto']");
form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const params = [];
  for (const [name, value] of new FormData(form)) params.push(`${name}=${encodeURIComponent(value)}`);
  location.href = `${form.action}?${params.join("&")}`;
});

// ---------- helpers ----------

export async function fetchJSON(url) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Failed to fetch JSON: ${response.statusText}`);
    return await response.json();
  } catch (error) {
    console.error("Error fetching or parsing JSON data:", error);
    return [];
  }
}

export function escapeHTML(s = "") {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );
}

export function illoHTML(name, hint = "", alt = "") {
  return `<figure class="illo" data-illo="${escapeHTML(name)}" data-hint="${escapeHTML(hint)}" data-alt="${escapeHTML(alt)}"></figure>`;
}

export function statusText(status) {
  return { idea: "idea", building: "in progress", shipped: "finished", paused: "paused" }[status] ?? status;
}

// Unfinished entries ("draft": true) only show in draft mode.
export function visible(items) {
  return DRAFT ? items : items.filter((p) => !p.draft);
}

// Kept for the original lab pages.
export function renderProjects(projects, containerElement, headingLevel = "h2") {
  if (!containerElement) return;
  containerElement.innerHTML = projects
    .map((p) => `<article><${headingLevel}>${escapeHTML(p.title)}</${headingLevel}><p>${escapeHTML(p.description)}</p><p class="year">${escapeHTML(p.year)}</p></article>`)
    .join("");
}

export async function fetchGitHubData(username) {
  return fetchJSON(`https://api.github.com/users/${username}`);
}
