// Shared by every page: header menu, footer, ink, illustration slots,
// and helpers other scripts import.

import { enableClickSplashes, enableBrushTrail, inkTransition, usePaintedSplashes } from "./ink.js";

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
  return `<a href="${pageURL(p.path)}" class="${cls}" data-ink><span class="word">${p.word}</span><span class="plain">${p.plain}</span></a>`;
}

if (!isLanding) {
  const cur = currentPage();
  const head = document.createElement("header");
  head.className = "site-head";
  head.innerHTML = `
    <a class="site-name" href="${pageURL("")}" data-ink>Alexa Maxon</a>
    <nav aria-label="Menu" data-brush>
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

// ---------- ink ----------

manifest().then((m) => {
  if (Array.isArray(m.splashes) && m.splashes.length) usePaintedSplashes(m.splashes.map(assetURL));

  // brush cursor: Alexa's drawing if present, otherwise a drawn stand-in
  const brush = m["brush-cursor"]
    ? `url("${assetURL(m["brush-cursor"])}") 2 2, pointer`
    : `url("data:image/svg+xml,${encodeURIComponent(BRUSH_SVG)}") 1 1, pointer`;
  document.documentElement.style.setProperty("--brush", brush);

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-ink]");
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    inkTransition(a.href, a, e.clientX || innerWidth / 2, e.clientY || innerHeight / 2, {
      floodVideo: m["ink-flood"] ? assetURL(m["ink-flood"]) : null,
    });
  });
});

const BRUSH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32">
<line x1="13" y1="13" x2="30" y2="30" stroke="#6b4f3a" stroke-width="3" stroke-linecap="round"/>
<line x1="9.5" y1="9.5" x2="13.5" y2="13.5" stroke="#9aa0ab" stroke-width="4.5"/>
<path d="M1 1 C5 2 9 5 11 8 L8 11 C5 9 2 5 1 1 Z" fill="#14213d"/></svg>`;

for (const el of document.querySelectorAll("[data-brush]")) enableBrushTrail(el);

function bumpSplashCount() {
  try {
    sessionStorage.splashCount = String(Number(sessionStorage.splashCount || 0) + 1);
  } catch {}
}

enableClickSplashes({
  alpha: isLanding ? 0.95 : 0.4,
  small: !isLanding,
  onSplash: bumpSplashCount,
});

// arrival: drop the class once the ink has drained
if (document.documentElement.classList.contains("ink-arrive")) {
  setTimeout(() => document.documentElement.classList.remove("ink-arrive"), 2000);
}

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
