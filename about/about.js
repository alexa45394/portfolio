import { fetchJSON, escapeHTML, pageURL, ROOT, visible } from "../global.js";

const projects = visible(await fetchJSON(ROOT + "lib/projects.json"));
const featured = projects.filter((p) => p.featured);

document.querySelector("#featured").innerHTML = featured
  .map(
    (p) => `
    <li>
      <a href="${pageURL("projects/")}#${p.id}">${escapeHTML(p.title)}</a>
      <p>${escapeHTML(p.description)}</p>
    </li>`
  )
  .join("");

// "Everything in the répertoire" link should work on previews too
document.querySelector("[data-ink-plain]").href = pageURL("projects/");
