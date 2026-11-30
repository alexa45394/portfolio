import {
  fetchJSON,
  fillIllos,
  illoHTML,
  statusHTML,
  progressHTML,
  escapeHTML,
  BASE_PATH,
} from "../global.js";
import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";

const projects = await fetchJSON("../lib/projects.json");
const big = projects.filter((p) => p.tier === "big");
const small = projects.filter((p) => p.tier !== "big");

// ---------- big fry, in tabs ----------

function linksHTML(p) {
  const l = p.links || {};
  const out = [];
  if (l.demo) out.push(`<a href="${escapeHTML(l.demo)}" target="_blank" rel="noopener">Live demo</a>`);
  if (l.walkthrough) out.push(`<a href="${BASE_PATH}build/?b=${encodeURIComponent(l.walkthrough)}">How I built it</a>`);
  if (l.repo) out.push(`<a href="${escapeHTML(l.repo)}" target="_blank" rel="noopener">Code</a>`);
  if (!out.length) out.push(`<span class="soon">Links coming once there's something to show</span>`);
  return out.join("");
}

function visualHTML(p) {
  if (!p.embed) return illoHTML(p.illustration, p.title);
  // Embedded projects load on click so the page stays light.
  return `
    <div class="embed">
      <div class="embed-frame" data-src="${escapeHTML(p.embed)}">${illoHTML(p.illustration, p.title)}</div>
      <div class="embed-caption">
        <span>Live: ${escapeHTML(p.title)}</span>
        <button type="button" class="embed-load">Load it here</button>
      </div>
    </div>`;
}

function bigHTML(p) {
  const rows = [];
  if (p.question) rows.push(`<dt>The question</dt><dd>${escapeHTML(p.question)}</dd>`);
  if (p.building?.length)
    rows.push(`<dt>Building</dt><dd><ul>${p.building.map((b) => `<li>${escapeHTML(b)}</li>`).join("")}</ul></dd>`);
  if (p.learning) rows.push(`<dt>Learning</dt><dd>${escapeHTML(p.learning)}</dd>`);
  if (p.stack?.length) rows.push(`<dt>Tools</dt><dd>${p.stack.map(escapeHTML).join(", ")}</dd>`);

  return `
    <article class="big" id="${p.id}">
      <div>
        <div class="meta-line">${statusHTML(p.status)}${progressHTML(p.progress)}<span class="year">${escapeHTML(p.year)}</span></div>
        <h3>${escapeHTML(p.title)}</h3>
        <p>${escapeHTML(p.description)}</p>
        ${rows.length ? `<dl>${rows.join("")}</dl>` : ""}
        <div class="links">${linksHTML(p)}</div>
      </div>
      <div class="big-visual">${visualHTML(p)}</div>
    </article>`;
}

const tabs = [...document.querySelectorAll(".tab")];

for (const panel of document.querySelectorAll("[data-panel]")) {
  const list = big.filter((p) => p.tab === panel.dataset.panel);
  panel.insertAdjacentHTML("beforeend", list.map(bigHTML).join(""));
  document.querySelector(`[data-tab="${panel.dataset.panel}"] .count`).textContent = list.length;
}

fillIllos();

document.addEventListener("click", (e) => {
  const btn = e.target.closest(".embed-load");
  if (!btn) return;
  const frame = btn.closest(".embed").querySelector(".embed-frame");
  frame.innerHTML = `<iframe src="${frame.dataset.src}" loading="lazy" allowfullscreen title="Embedded project"></iframe>`;
  btn.remove();
});

function selectTab(name, { focus = false, push = false } = {}) {
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    if (on && focus) t.focus();
  }
  for (const p of document.querySelectorAll("[data-panel]")) p.hidden = p.dataset.panel !== name;
  if (push) history.replaceState(null, "", `#${name}`);
}

tabs.forEach((t, i) => {
  t.addEventListener("click", () => selectTab(t.dataset.tab, { push: true }));
  t.addEventListener("keydown", (e) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!dir) return;
    const next = tabs[(i + dir + tabs.length) % tabs.length];
    selectTab(next.dataset.tab, { focus: true, push: true });
  });
});

// #data / #art / #games picks a tab; #<project-id> opens its tab and scrolls to it.
function fromHash() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (tabs.some((t) => t.dataset.tab === id)) return selectTab(id);
  const p = big.find((x) => x.id === id);
  selectTab(p ? p.tab : "data");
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
  const colors = d3.scaleOrdinal(d3.schemeTableau10).domain(small.map((p) => p.year).sort().reverse());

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
          <div class="meta-line">${statusHTML(p.status)}<span>${escapeHTML(p.kind || "")}</span></div>
        </div>
      </li>`
        )
        .join("")
    : `<li><span></span><p>Nothing matches that.</p></li>`;
}

function apply() {
  const filtered = searchFiltered();
  renderPie(filtered);
  const visible = selectedYear ? filtered.filter((p) => p.year === selectedYear) : filtered;
  renderList(visible);
  title.textContent = `Small fry (${visible.length})`;
}

search.addEventListener("input", (e) => {
  query = e.target.value;
  apply();
});

apply();
