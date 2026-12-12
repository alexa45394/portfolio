import { fetchJSON, fillIllos, escapeHTML, pageURL, statusText, visible, ROOT } from "../global.js";
import { bigHTML } from "../entries.js";
import * as d3 from "https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm";

const all = visible(await fetchJSON(ROOT + "lib/projects.json"));
const big = all.filter((p) => p.tier === "big" && p.tab === "data");
const small = all.filter((p) => p.tier !== "big");

// ---------- the long data science projects ----------

document.querySelector("#big").innerHTML = big.map(bigHTML).join("");
fillIllos();

// old links to art and puzzle entries now live on Curiosities
const id = decodeURIComponent(location.hash.slice(1));
if (["art", "games"].includes(id) || all.some((p) => p.id === id && p.tier === "big" && p.tab !== "data")) {
  location.replace(pageURL("curiosities/") + location.hash);
}

// ---------- small fry: search + year pie (from lab 5) ----------

const title = document.querySelector(".projects-title");
const list = document.querySelector(".fry-list");
const search = document.querySelector(".searchBar");
let query = "";
let selectedYear = null;

const years = [...new Set(small.map((p) => p.year))].sort().reverse();
const shades = [1, 2, 3, 4, 5].map((i) => `var(--pie-${i})`);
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
      .style("fill", colors(a.data.label))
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
