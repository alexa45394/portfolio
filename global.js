// Shared by every page: nav, theme picker, footer, illustration slots,
// the hidden-star hunt, and a few helpers other scripts import.

function $$(selector, context = document) {
  return Array.from(context.querySelectorAll(selector));
}

// Works on the custom domain (alexamaxon.com → "/"), on the old
// github.io/portfolio/ address, and on localhost.
export const BASE_PATH = location.pathname.startsWith("/portfolio/")
  ? "/portfolio/"
  : "/";

const pages = [
  { url: "", title: "Home" },
  { url: "projects/", title: "Projects" },
  { url: "build/", title: "Walkthroughs" },
  { url: "cv.html", title: "Resume" },
  { url: "meta/", title: "Meta" },
  { url: "contact/", title: "Contact" },
];

// ---------- theme picker ----------

document.body.insertAdjacentHTML(
  "afterbegin",
  `
    <label class="color-scheme">
      Theme:
      <select>
        <option value="light dark">Automatic</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  `
);

// ---------- nav ----------

const nav = document.createElement("nav");
document.body.prepend(nav);

for (const p of pages) {
  const a = document.createElement("a");
  a.href = p.url.startsWith("http") ? p.url : BASE_PATH + p.url;
  a.textContent = p.title;

  const here = location.pathname.replace(/index\.html$/, "");
  a.classList.toggle("current", a.host === location.host && a.pathname === here);

  if (a.host !== location.host) {
    a.target = "_blank";
    a.rel = "noopener noreferrer";
  }

  nav.append(a);
}

// ---------- theme ----------

const select = document.querySelector(".color-scheme select");

function setColorScheme(colorScheme) {
  document.documentElement.style.setProperty("color-scheme", colorScheme);
  select.value = colorScheme;
}

try {
  if ("colorScheme" in localStorage) setColorScheme(localStorage.colorScheme);
} catch {}

select.addEventListener("input", (event) => {
  setColorScheme(event.target.value);
  try {
    localStorage.colorScheme = event.target.value;
  } catch {}
});

// ---------- footer ----------

const STAR_TOTAL = 5;

document.body.insertAdjacentHTML(
  "beforeend",
  `
  <footer class="site-footer">
    <div class="links">
      <a href="mailto:almaxon@ucsd.edu">almaxon@ucsd.edu</a>
      <a href="https://github.com/alexa45394" target="_blank" rel="noopener noreferrer">GitHub</a>
      <a href="${BASE_PATH}cv.html">Resume</a>
    </div>
    <span class="star-count" title="There are little stars hidden around the site.">
      ☆ <span id="star-count">0</span>/${STAR_TOTAL} stars found
    </span>
  </footer>
`
);

// ---------- contact form (from lab 3) ----------

const form = document.querySelector("form[action^='mailto']");

form?.addEventListener("submit", (event) => {
  event.preventDefault();
  const params = [];
  for (const [name, value] of new FormData(form)) {
    params.push(`${name}=${encodeURIComponent(value)}`);
  }
  location.href = `${form.action}?${params.join("&")}`;
});

// ---------- hidden stars ----------
// Put <button class="star-find" data-star="some-id">★</button> anywhere.

function readStars() {
  try {
    return new Set(JSON.parse(localStorage.stars || "[]"));
  } catch {
    return new Set();
  }
}

function saveStars(set) {
  try {
    localStorage.stars = JSON.stringify([...set]);
  } catch {}
}

let toastTimer;
export function toast(message) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = message;
  requestAnimationFrame(() => el.classList.add("is-shown"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-shown"), 3200);
}

function setupStars() {
  const found = readStars();
  const counter = document.querySelector("#star-count");
  const update = () => (counter.textContent = Math.min(found.size, STAR_TOTAL));
  update();

  for (const btn of $$(".star-find")) {
    btn.setAttribute("aria-label", "A hidden star");
    if (found.has(btn.dataset.star)) {
      btn.hidden = true;
      continue;
    }
    btn.addEventListener("click", () => {
      found.add(btn.dataset.star);
      saveStars(found);
      btn.classList.add("is-found");
      update();
      toast(
        found.size >= STAR_TOTAL
          ? "You found all of them. Thanks for poking around!"
          : `Found a star (${found.size}/${STAR_TOTAL})`
      );
    });
  }
}

setupStars();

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

// Illustration slots. Drop a file in images/illustrations/ and list it in
// lib/illustrations.json; until then a labelled placeholder shows.
let illoManifest;
async function getIllos() {
  illoManifest ??= fetchJSON(BASE_PATH + "lib/illustrations.json").then((d) =>
    Array.isArray(d) ? {} : d
  );
  return illoManifest;
}

export function illoHTML(name, hint = "", alt = "") {
  return `<figure class="illo" data-illo="${escapeHTML(name)}" data-hint="${escapeHTML(
    hint
  )}" data-alt="${escapeHTML(alt)}"></figure>`;
}

export async function fillIllos(root = document) {
  const manifest = await getIllos();
  for (const fig of $$("figure.illo[data-illo]", root)) {
    if (fig.dataset.filled) continue;
    fig.dataset.filled = "1";
    const file = manifest[fig.dataset.illo];
    if (file) {
      const img = new Image();
      img.src = BASE_PATH + "images/illustrations/" + file;
      img.alt = fig.dataset.alt || "";
      img.loading = "lazy";
      fig.append(img);
    } else {
      fig.innerHTML = `<div class="illo-placeholder"><b>Illustration</b>${escapeHTML(
        fig.dataset.hint || fig.dataset.illo
      )}</div>`;
    }
  }
}

fillIllos();

export function statusHTML(status) {
  const labels = {
    idea: "Idea",
    building: "In progress",
    shipped: "Done",
    paused: "Paused",
  };
  return `<span class="status status--${status}">${labels[status] ?? status}</span>`;
}

export function progressHTML(p) {
  if (p == null) return "";
  return `<span class="progress"><meter min="0" max="100" value="${p}"></meter>${p}%</span>`;
}

// Kept for the original lab pages.
export function renderProjects(projects, containerElement, headingLevel = "h2") {
  if (!containerElement) return;
  containerElement.innerHTML = "";
  for (const project of projects) {
    const article = document.createElement("article");
    article.innerHTML = `
      <${headingLevel}>${escapeHTML(project.title)}</${headingLevel}>
      <div class="project-info">
        <p>${escapeHTML(project.description)}</p>
        <p class="project-year">${escapeHTML(project.year)}</p>
      </div>
    `;
    containerElement.appendChild(article);
  }
}

export async function fetchGitHubData(username) {
  return fetchJSON(`https://api.github.com/users/${username}`);
}
