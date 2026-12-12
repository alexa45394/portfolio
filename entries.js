// One long-form entry (title, question, what's being built, art slot),
// used by Répertoire and Curiosities.
import { illoHTML, statusText, escapeHTML, pageURL, manifest, DRAFT, ROOT } from "./global.js";

const art = await manifest();

export function linksHTML(p) {
  const l = p.links || {};
  const out = [];
  if (p.embed) out.push(`<button type="button" class="text-button embed-load" data-src="${escapeHTML(p.embed)}">Play it here</button>`);
  if (l.demo) out.push(`<a href="${escapeHTML(l.demo)}" target="_blank" rel="noopener">Live version</a>`);
  if (l.walkthrough) out.push(`<a href="${pageURL("build/")}?b=${encodeURIComponent(l.walkthrough)}">How I built it</a>`);
  if (l.repo) out.push(`<a href="${escapeHTML(l.repo)}" target="_blank" rel="noopener">Code</a>`);
  return out.length ? `<div class="links">${out.join("")}</div>` : "";
}

export function bigHTML(p) {
  const rows = [];
  if (p.question) rows.push(`<dt>The question</dt><dd>${escapeHTML(p.question)}</dd>`);
  if (p.building?.length)
    rows.push(`<dt>Building</dt><dd><ul>${p.building.map((b) => `<li>${escapeHTML(b)}</li>`).join("")}</ul></dd>`);
  if (p.learning) rows.push(`<dt>Learning</dt><dd>${escapeHTML(p.learning)}</dd>`);
  // real evaluation numbers, filled in from my apps later: [{ "label": "...", "value": "..." }]
  if (p.results?.length)
    rows.push(`<dt>Results</dt><dd><ul>${p.results.map((r) => `<li>${escapeHTML(r.label)}: ${escapeHTML(String(r.value))}</li>`).join("")}</ul></dd>`);
  if (p.stack?.length) rows.push(`<dt>Tools</dt><dd>${p.stack.map(escapeHTML).join(", ")}</dd>`);

  const hasArt = !p.gallery?.length && (Boolean(art[p.illustration]) || DRAFT);
  const gallery = p.gallery?.length
    ? `<div class="gallery">${p.gallery
        .map(
          (g) => `<figure><a href="${ROOT}${escapeHTML(g.src)}" target="_blank" rel="noopener"><img src="${ROOT}${escapeHTML(g.src)}" alt="${escapeHTML(g.alt || "")}" width="${g.w || ""}" height="${g.h || ""}" loading="lazy" /></a>${g.caption ? `<figcaption>${escapeHTML(g.caption)}</figcaption>` : ""}</figure>`
        )
        .join("")}</div>`
    : "";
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
      ${gallery}
      ${hasArt ? `<div class="big-visual">${illoHTML(p.illustration, "art for " + p.title)}</div>` : ""}
    </article>`;
}

// "Play it here" swaps the art for the live project
document.addEventListener("click", (e) => {
  const btn = e.target.closest(".embed-load");
  if (!btn) return;
  const holder = btn.closest(".big").querySelector(".big-visual") || btn.closest(".big");
  holder.innerHTML = `<div class="embed-frame"><iframe src="${escapeHTML(btn.dataset.src)}" loading="lazy" allowfullscreen title="Embedded project"></iframe></div>`;
  btn.remove();
});
