import { fetchJSON, fillIllos, illoHTML, escapeHTML, statusText, pageURL, ROOT } from "../global.js";

const builds = await fetchJSON(ROOT + "lib/builds.json");
const wanted = new URLSearchParams(location.search).get("b");
const build = builds.find((b) => b.id === wanted) || builds[0];

document.title = `${build.title} · Alexa Maxon`;
document.querySelector("#build-title").textContent = build.title;
document.querySelector("#build-intro").textContent = build.intro;

document.querySelector("#build-picker").innerHTML =
  builds.length > 1
    ? builds
        .map(
          (b) =>
            `<a href="?b=${encodeURIComponent(b.id)}"${b.id === build.id ? ' aria-current="page"' : ""}>${escapeHTML(b.title)}</a>`
        )
        .join("")
    : "";

document.querySelector("#build-facts").innerHTML =
  Object.entries(build.facts || {})
    .map(([k, v]) => `<dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd>`)
    .join("") +
  `<dt>Project</dt><dd><a href="${pageURL("projects/")}#${build.project}">See the project</a>, ${statusText(build.status)}</dd>`;

// ---------- panels ----------

function chartSVG(panel) {
  const W = 420, H = 240, L = 40, B = 30, T = 10, R = 10;
  const maxX = 30;
  const x = (v) => L + (v / maxX) * (W - L - R);
  const y = (v) => T + (1 - v) * (H - T - B);
  let out = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  for (const g of [0.25, 0.5, 0.75, 1]) out += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(g)}" y2="${y(g)}"/>`;
  out += `<line class="axis" x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}"/>`;
  out += `<line class="axis" x1="${L}" x2="${L}" y1="${T}" y2="${y(0)}"/>`;
  out += `<text x="${W - R}" y="${H - 6}" text-anchor="end">${escapeHTML(panel.xLabel || "")}</text>`;
  out += `<text x="${L - 6}" y="${y(1) + 4}" text-anchor="end">1</text><text x="${L - 6}" y="${y(0) + 4}" text-anchor="end">0</text>`;
  out += `<text x="${L + 6}" y="${T + 4}">${escapeHTML(panel.yLabel || "")}</text>`;
  panel.series.forEach((s, i) => {
    let d = "";
    for (let t = 0; t <= maxX; t += 0.5) {
      const p = Math.pow(2, -t / s.halfLife);
      d += `${d ? "L" : "M"}${x(t).toFixed(1)},${y(p).toFixed(1)}`;
    }
    out += `<path class="line${s.alt ? " alt" : ""}" d="${d}"/>`;
    const lx = x(s.halfLife * 1.4), ly = y(Math.pow(2, -1.4)) - 8;
    out += `<text x="${lx.toFixed(0)}" y="${ly.toFixed(0)}">${escapeHTML(s.label)}</text>`;
  });
  return out + "</svg>";
}

function panelHTML(panel = {}, i) {
  let body = "";
  if (panel.type === "code") body = `<pre><code>${escapeHTML(panel.code)}</code></pre>`;
  else if (panel.type === "chart") body = chartSVG(panel);
  else if (panel.type === "illo") body = illoHTML(panel.name, panel.hint);
  else if (panel.type === "checklist")
    body = `<ul class="checklist">${panel.items
      .map((it) => `<li class="${it.done ? "done" : ""}">${escapeHTML(it.text)}</li>`)
      .join("")}</ul>`;
  return `
    <div class="panel" data-step="${i}">
      <p class="panel-title">${String(i + 1).padStart(2, "0")}${panel.title ? " · " + escapeHTML(panel.title) : ""}</p>
      ${body}
      ${panel.caption ? `<p class="note">${escapeHTML(panel.caption)}</p>` : ""}
    </div>`;
}

const stepsEl = document.querySelector("#steps");
const stage = document.querySelector("#stage");

stepsEl.innerHTML = build.steps
  .map(
    (s, i) => `
  <section class="step" data-step="${i}">
    <p class="step-label">Step ${i + 1} of ${build.steps.length}</p>
    <h3>${escapeHTML(s.title)}</h3>
    ${(s.body || []).map((p) => `<p>${escapeHTML(p)}</p>`).join("")}
    ${panelHTML(s.panel, i)}
  </section>`
  )
  .join("");

// Desktop: one sticky stage that swaps panels as you scroll.
// Mobile: each step shows its own panel inline (CSS handles that).
stage.innerHTML = build.steps.map((s, i) => panelHTML(s.panel, i)).join("");
fillIllos();

const steps = [...stepsEl.querySelectorAll(".step")];
const panels = [...stage.querySelectorAll(".panel")];

function activate(i) {
  steps.forEach((s, j) => s.classList.toggle("is-active", j === i));
  panels.forEach((p, j) => p.classList.toggle("is-active", j === i));
}
activate(0);

const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) if (e.isIntersecting) activate(Number(e.target.dataset.step));
  },
  { rootMargin: "-45% 0px -50% 0px" }
);
steps.forEach((s) => io.observe(s));
