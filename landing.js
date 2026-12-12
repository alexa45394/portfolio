// The landing card, in React: the name, the menu with its game pointer,
// and the tower with cranes circling it. Clicking a crane scatters the
// cranes and drops all the writing off the card; it settles back.
import { pages, pageURL, manifest, assetURL, fillIllos } from "./global.js";
import { craneSVG } from "./flourish.js";
import { DRAFT } from "./global.js";

// where the cranes circle, as fractions of the drawing
const ORBIT = { x: 0.5, y: 0.38, rx: 0.46, ry: 0.07 };

const { useState, useEffect, useRef, useCallback } = React;
const html = htm.bind(React.createElement);
const root = document.documentElement;
const playing = root.classList.contains("intro-play");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const art = await manifest();

const POINTER = html`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12C2.5 7.5 6.5 4.6 11 5.2L22 12 11 18.8C6.5 19.4 2.5 16.5 2.5 12Z"/></svg>`;

// each falling piece gets its own little tilt and delay
const tilt = () => ({ "--rot": `${Math.round(Math.random() * 50 - 25)}deg`, "--d": `${Math.round(Math.random() * 160)}ms` });

function Menu({ falling }) {
  const [on, setOn] = useState(0);
  const listRef = useRef(null);
  const [y, setY] = useState(null);

  useEffect(() => {
    const word = listRef.current?.querySelectorAll(".word")[on];
    if (word) setY(word.offsetTop + word.offsetHeight / 2 - 12);
  }, [on]);

  const keys = (i) => (e) => {
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    listRef.current.querySelectorAll("a")[(i + d + pages.length) % pages.length].focus();
  };

  return html`
    <nav class="game-menu" aria-label="Menu">
      <ol ref=${listRef}>
        ${pages.map(
          (p, i) => html`
            <li key=${p.path} class="fall" style=${falling[i + 3]}>
              <a
                href=${pageURL(p.path)}
                onPointerEnter=${() => {
                  setOn(i);
                  try {
                    sessionStorage.firstHover ||= p.word;
                  } catch {}
                }}
                onFocus=${() => setOn(i)}
                onKeyDown=${keys(i)}
              >
                <span class="word">${p.word}</span>
                <span class="plain">${p.plain}</span>
              </a>
            </li>`
        )}
        <span class="menu-pointer is-on" style=${{ transform: `translate(0, ${y ?? 0}px)`, opacity: y == null ? 0 : 1 }}>
          ${art.pointer ? html`<img src=${assetURL(art.pointer)} alt="" />` : POINTER}
        </span>
      </ol>
    </nav>`;
}

function Tower({ scatter, onCrane }) {
  const ref = useRef(null);
  const scatterRef = useRef(scatter);
  scatterRef.current = scatter;

  useEffect(() => {
    const fig = ref.current;
    // Alexa's own drawing, or a labelled space for it on previews
    if (art.town) fig.insertAdjacentHTML("afterbegin", `<img class="town-art" src="${assetURL(art.town)}" alt="" />`);
    else if (DRAFT) fig.insertAdjacentHTML("afterbegin", `<div class="slot-empty town-slot">Draft: your town drawing. The cranes circle the upper middle.</div>`);
    const birds = [0, 2.1, 4.2].map((phase, i) => {
      const el = document.createElement("span");
      el.className = "crane orbit";
      el.innerHTML = art.crane ? `<img src="${assetURL(art.crane)}" alt="" />` : craneSVG();
      el.addEventListener("click", onCrane);
      fig.append(el);
      return { el, phase, r: 1 - i * 0.14, bob: Math.random() * 6, out: 0, vx: 0, vy: 0 };
    });

    let theta = 0, last = performance.now(), raf;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reduce) theta += dt * 0.7;
      const W = fig.clientWidth, H = fig.clientHeight;
      const cx = ORBIT.x * W, cy = ORBIT.y * H;
      for (const b of birds) {
        const a = theta + b.phase;
        const near = Math.sin(a) > 0;
        const depth = 0.78 + 0.22 * Math.sin(a);
        let x = cx + Math.cos(a) * ORBIT.rx * W * b.r;
        let y = cy + Math.sin(a) * ORBIT.ry * H * b.r - 30 * (1 - b.r) + Math.sin(now / 400 + b.bob) * 2;
        // scattering: each bird bolts outward and up, then drifts home
        if (scatterRef.current) b.out = Math.min(1, b.out + dt * 1.6);
        else b.out = Math.max(0, b.out - dt * 0.5);
        const dir = Math.cos(a) >= 0 ? 1 : -1;
        x += dir * b.out * W * 0.9;
        y -= b.out * H * 0.5;
        const w = W * 0.11 * depth;
        b.el.style.width = w + "px";
        b.el.style.transform = `translate(${(x - w / 2).toFixed(1)}px, ${(y - w * 0.35).toFixed(1)}px)`;
        b.el.style.zIndex = near ? 2 : 0;
        b.el.style.opacity = (near ? 1 : 0.7) * (1 - b.out * 0.6);
        b.el.classList.toggle("westward", b.out > 0.05 ? dir < 0 : near);
        b.el.querySelectorAll("animateTransform").forEach((t) => t.setAttribute("dur", b.out > 0.05 ? "0.28s" : "0.55s"));
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return html`<figure class="town" ref=${ref}></figure>`;
}

function Landing() {
  const [dropped, setDropped] = useState(false);
  const [falling, setFalling] = useState(() => Array.from({ length: 12 }, tilt));
  const timer = useRef(null);

  const scatter = useCallback(() => {
    setFalling(Array.from({ length: 12 }, tilt));
    setDropped(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDropped(false), 1700);
    try {
      sessionStorage.cranesStartled = String(Number(sessionStorage.cranesStartled || 0) + 1);
    } catch {}
  }, []);

  // the cranes crossing the card when it opens can be clicked too
  useEffect(() => {
    document.addEventListener("cranes:scatter", scatter);
    return () => document.removeEventListener("cranes:scatter", scatter);
  }, [scatter]);

  useEffect(() => {
    fillIllos();
    if (playing) {
      try {
        sessionStorage.introSeen = "1";
      } catch {}
      setTimeout(() => root.classList.remove("intro-play"), 1100);
    }
  }, []);

  const nameFile = art["name-handwriting"] && (playing ? art["name-handwriting"] : art["name-handwriting-still"] || art["name-handwriting"]);

  return html`
    <div class=${`card-text ${dropped ? "dropping" : "settling"}`}>
      <h1 class="name fall" id="name" style=${falling[0]}>
        ${nameFile ? html`<img src=${assetURL(nameFile)} alt="Alexa Maxon" />` : "Alexa Maxon"}
      </h1>
      <p class="tagline fall" style=${falling[1]}>data science, illustration & puzzles</p>
      <svg class="rule fall" style=${falling[2]} viewBox="0 0 112 9" aria-hidden="true">
        <path d="M0 4.5H48M64 4.5H112" stroke="currentColor" stroke-width="1" />
        <circle cx="56" cy="4.5" r="2.2" fill="currentColor" />
      </svg>
      <${Menu} falling=${falling} />
      <figure class="illo doodle fall" style=${falling[9]} data-illo="doodle" data-hint="your doodle"></figure>
      <p class="hint fall" style=${falling[10]}>Click anywhere on the paper, or on a crane.</p>
    </div>
    <${Tower} scatter=${dropped} onCrane=${scatter} />`;
}

ReactDOM.createRoot(document.querySelector("main")).render(html`<${Landing} />`);
