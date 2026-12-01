import {
  fetchJSON,
  fillIllos,
  illoHTML,
  statusText,
  escapeHTML,
  pageURL,
  manifest,
  visible,
  ROOT,
  DRAFT,
} from "../global.js";
import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";

const all = visible(await fetchJSON(ROOT + "lib/projects.json"));
const big = all.filter((p) => p.tier === "big");
const small = all.filter((p) => p.tier !== "big");
const art = await manifest();

// ---------- big projects, in tabs ----------

const intros = {
  data: "Passion projects where data science is the point.",
  art: "Drawings, and the other things I spend my time on.",
  games: "Puzzles and games I've made, and whatever I had to build to make them work.",
};

function linksHTML(p) {
  const l = p.links || {};
  const out = [];
  if (p.embed) out.push(`<button type="button" class="text-button embed-load" data-src="${escapeHTML(p.embed)}">Play it here</button>`);
  if (l.demo) out.push(`<a href="${escapeHTML(l.demo)}" target="_blank" rel="noopener">Live version</a>`);
  if (l.walkthrough) out.push(`<a href="${pageURL("build/")}?b=${encodeURIComponent(l.walkthrough)}">How I built it</a>`);
  if (l.repo) out.push(`<a href="${escapeHTML(l.repo)}" target="_blank" rel="noopener">Code</a>`);
  return out.length ? `<div class="links">${out.join("")}</div>` : "";
}

function bigHTML(p) {
  const rows = [];
  if (p.question) rows.push(`<dt>The question</dt><dd>${escapeHTML(p.question)}</dd>`);
  if (p.building?.length)
    rows.push(`<dt>Building</dt><dd><ul>${p.building.map((b) => `<li>${escapeHTML(b)}</li>`).join("")}</ul></dd>`);
  if (p.learning) rows.push(`<dt>Learning</dt><dd>${escapeHTML(p.learning)}</dd>`);
  if (p.stack?.length) rows.push(`<dt>Tools</dt><dd>${p.stack.map(escapeHTML).join(", ")}</dd>`);

  const hasArt = Boolean(art[p.illustration]) || DRAFT;
  return `
    <article class="big${hasArt ? " has-visual" : ""}" id="${p.id}">
      <div>
        <p class="meta">${escapeHTML(p.year)} · ${statusText(p.status)}</p>
        <h3>${escapeHTML(p.title)}</h3>
        <p>${escapeHTML(p.description)}</p>
        ${rows.length ? `<dl>${rows.join("")}</dl>` : ""}
        ${linksHTML(p)}
        ${p.draft ? `<p class="draft-note">Draft: hidden on the live site until it's filled in</p>` : ""}
      </div>
      ${hasArt ? `<div class="big-visual">${illoHTML(p.illustration, "art for " + p.title)}</div>` : ""}
    </article>`;
}

const tabs = [...document.querySelectorAll(".tab")];

for (const panel of document.querySelectorAll("[data-panel]")) {
  const name = panel.dataset.panel;
  const list = big.filter((p) => p.tab === name);
  if (!list.length) {
    // nothing real to show yet: no tab at all on the live site
    document.querySelector(`[data-tab="${name}"]`).remove();
    panel.remove();
    continue;
  }
  panel.innerHTML = `<p class="intro">${intros[name]}</p>` + list.map(bigHTML).join("");
}

fillIllos();

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".embed-load");
  if (!btn) return;
  const holder = btn.closest(".big").querySelector(".big-visual") || btn.closest(".big");
  holder.innerHTML = `<div class="embed-frame"><iframe src="${btn.dataset.src}" loading="lazy" allowfullscreen title="Embedded project"></iframe></div>`;
  btn.remove();
});

const liveTabs = tabs.filter((t) => t.isConnected);

function selectTab(name, { focus = false, push = false } = {}) {
  for (const t of liveTabs) {
    const on = t.dataset.tab === name;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    if (on && focus) t.focus();
  }
  for (const p of document.querySelectorAll("[data-panel]")) p.hidden = p.dataset.panel !== name;
  if (push) history.replaceState(null, "", `#${name}`);
}

liveTabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t.dataset.tab, { push: true }));
  t.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    selectTab(liveTabs[(i + d + liveTabs.length) % liveTabs.length].dataset.tab, { focus: true, push: true });
  });
});

if (liveTabs.length < 2) document.querySelector(".tabs").hidden = true;

// #data / #art / #games picks a tab; #<project-id> opens its tab and scrolls to it
function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (liveTabs.some((t) => t.dataset.tab === id)) return selectTab(id);
  const p = big.find((x) => x.id === id);
  selectTab(p ? p.tab : liveTabs[0]?.dataset.tab);
  if (p) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView());
}
fromHash();
addEventListener("hashchange", fromHash);

// ---------- small fry: search + year pie (from lab 5) ----------

const title = document.querySelector(".projects-title");
const list = document.querySelector(".fry-list");
const search = document.querySelector(".searchBar");
let query = "";
let selectedYear = null;

const years = [...new Set(small.map((p) => p.year))].sort().reverse();
const shades = ["#14213d", "#3d4b6b", "#6b7690", "#9ba3b6", "#c5cad6"];
const colors = d3.scaleOrdinal().domain(years).range(shades);

function searchFiltered() {
  const q = query.toLowerCase();
  return small.filter((p) => Object.values(p).join("\n").toLowerCase().includes(q));
}

function renderPie(items) {
  const data = d3
    .rollups(items, (v) => v.length, (d) => d.year)
    .sort((a, b) => d3.descending(a[0], b[0]))
    .map(([label, value]) => ({ label, value }));
  if (selectedYear && !data.some((d) => d.label === selectedYear)) selectedYear = null;

  const arc = d3.arc().innerRadius(0).outerRadius(50);
  const pie = d3.pie().value((d) => d.value).sort(null);
  const svg = d3.select("#projects-pie-plot");
  const legend = d3.select(".legend");
  svg.selectAll("path").remove();
  legend.selectAll("*").remove();

  const toggle = (year) => {
    selectedYear = selectedYear === year ? null : year;
    apply();
  };

  for (const a of pie(data)) {
    svg
      .append("path")
      .attr("d", arc(a))
      .attr("fill", colors(a.data.label))
      .attr("class", a.data.label === selectedYear ? "selected" : "")
      .on("click", () => toggle(a.data.label))
      .append("title")
      .text(`${a.data.label}: ${a.data.value}`);
  }

  for (const d of data) {
    legend
      .append("li")
      .attr("style", `--color:${colors(d.label)}`)
      .attr("class", d.label === selectedYear ? "legend-item selected" : "legend-item")
      .html(`<span class="swatch"></span> ${d.label} <em>(${d.value})</em>`)
      .on("click", () => toggle(d.label));
  }
}

function renderList(items) {
  list.innerHTML = items.length
    ? items
        .map(
          (p) => `
      <li>
        <span class="year">${escapeHTML(p.year)}</span>
        <div>
          <h3>${p.links?.repo ? `<a href="${escapeHTML(p.links.repo)}" target="_blank" rel="noopener">${escapeHTML(p.title)}</a>` : escapeHTML(p.title)}</h3>
          <p>${escapeHTML(p.description)}</p>
          <p class="meta">${escapeHTML(p.kind || "")} · ${statusText(p.status)}</p>
          ${p.draft ? `<p class="draft-note">Draft: hidden on the live site until it's filled in</p>` : ""}
        </div>
      </li>`
        )
        .join("")
    : `<li><span></span><p>Nothing matches that.</p></li>`;
}

function apply() {
  const filtered = searchFiltered();
  renderPie(filtered);
  const shown = selectedYear ? filtered.filter((p) => p.year === selectedYear) : filtered;
  renderList(shown);
  title.textContent = `Small fry (${shown.length})`;
}

search.addEventListener("input", (e) => {
  query = e.target.value;
  apply();
});

apply();
