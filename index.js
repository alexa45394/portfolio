import { fetchJSON, illoHTML, fillIllos, statusHTML, progressHTML, escapeHTML } from "./global.js";

// ---------- featured projects ----------

const projects = await fetchJSON("./lib/projects.json");
const featured = projects.filter((p) => p.featured);
const container = document.querySelector("#featured");

container.innerHTML = featured
  .map(
    (p) => `
    <article>
      <a href="projects/#${p.id}" tabindex="-1" aria-hidden="true">${illoHTML(
        p.illustration,
        p.title
      )}</a>
      <h3><a href="projects/#${p.id}">${escapeHTML(p.title)}</a></h3>
      <p>${escapeHTML(p.description)}</p>
      <div class="meta-line">${statusHTML(p.status)}${progressHTML(p.progress)}</div>
    </article>`
  )
  .join("");

fillIllos(container);

// ---------- fig. 1: noise → signal ----------

const fig = document.querySelector("#signal");
const svg = fig.querySelector("svg");
const NS = "http://www.w3.org/2000/svg";
const W = 900, H = 220, PAD = 12, N = 90;

const curve = (x) => H / 2 - 62 * Math.sin((x / W) * Math.PI * 1.6 + 0.4) - 0.04 * (x - W / 2);

function gauss() {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const axis = document.createElementNS(NS, "line");
axis.setAttribute("class", "axis");
axis.setAttribute("x1", 0);
axis.setAttribute("x2", W);
axis.setAttribute("y1", H - 1);
axis.setAttribute("y2", H - 1);
svg.append(axis);

const fit = document.createElementNS(NS, "path");
fit.setAttribute("class", "fit");
let d = "";
for (let x = PAD; x <= W - PAD; x += 6) d += `${d ? "L" : "M"}${x},${curve(x).toFixed(1)}`;
fit.setAttribute("d", d);
svg.append(fit);

const pts = Array.from({ length: N }, () => {
  const c = document.createElementNS(NS, "circle");
  c.setAttribute("class", "pt");
  c.setAttribute("r", 3.5);
  svg.append(c);
  return c;
});

function scatter() {
  fig.classList.remove("is-fit");
  for (const c of pts) {
    c.classList.remove("is-out");
    c.setAttribute("cx", (PAD + Math.random() * (W - 2 * PAD)).toFixed(1));
    c.setAttribute("cy", (PAD + Math.random() * (H - 2 * PAD)).toFixed(1));
  }
}

function settle() {
  fig.classList.add("is-fit");
  pts.forEach((c, i) => {
    const x = PAD + (i / (N - 1)) * (W - 2 * PAD) + gauss() * 3;
    const outlier = Math.random() < 0.07;
    const y = curve(x) + (outlier ? (Math.random() < 0.5 ? -1 : 1) * (45 + Math.random() * 25) : gauss() * 9);
    c.style.transitionDelay = `${Math.round(Math.random() * 300)}ms`;
    c.setAttribute("cx", x.toFixed(1));
    c.setAttribute("cy", Math.max(PAD, Math.min(H - PAD, y)).toFixed(1));
    c.classList.toggle("is-out", outlier);
  });
}

function refit() {
  scatter();
  setTimeout(settle, 700);
}

scatter();

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduce || !("IntersectionObserver" in window)) {
  settle();
} else {
  const io = new IntersectionObserver(
    (entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setTimeout(settle, 250);
        io.disconnect();
      }
    },
    { threshold: 0.3 }
  );
  io.observe(fig);
}

document.querySelector("#refit").addEventListener("click", refit);
svg.addEventListener("click", refit);
