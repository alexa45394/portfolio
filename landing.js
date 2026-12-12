// The landing card, in React: the name, the menu with its game pointer,
// and a flock of cranes circling beside it that you can try to catch.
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

function Menu() {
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
            <li key=${p.path}>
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

// The little game: cranes circle the spot beside the menu. Click one and
// it tumbles out of the sky; the rest fly a little faster each time, up
// to a limit, and a new crane joins after a moment.
const FLOCK = 6;
const MAX_SPEED = 2.4;

function Flock({ caught, onCatch }) {
  const ref = useRef(null);
  const caughtRef = useRef(caught);
  caughtRef.current = caught;

  useEffect(() => {
    const fig = ref.current;
    // Alexa's own drawing, or a labelled space for it on previews
    if (art.town) fig.insertAdjacentHTML("afterbegin", `<img class="town-art" src="${assetURL(art.town)}" alt="" />`);
    else if (DRAFT) fig.insertAdjacentHTML("afterbegin", `<div class="slot-empty town-slot">Draft: your town drawing. The cranes circle the upper middle.</div>`);

    const birds = Array.from({ length: FLOCK }, (_, i) => {
      const el = document.createElement("span");
      el.className = "crane orbit";
      el.innerHTML = art.crane ? `<img src="${assetURL(art.crane)}" alt="" />` : craneSVG();
      fig.append(el);
      const b = { el, a: (i / FLOCK) * Math.PI * 2, r: 0.7 + (i % 3) * 0.15, lift: (i % 2) * 0.12, bob: Math.random() * 6, state: "fly", fade: 1 };
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (b.state !== "fly") return;
        b.state = "fall";
        b.vy = -40;
        b.rot = 0;
        b.spin = (Math.random() < 0.5 ? -1 : 1) * (160 + Math.random() * 160);
        onCatch();
      });
      return b;
    });

    let last = performance.now(), raf;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speed = Math.min(MAX_SPEED, 1 + caughtRef.current * 0.15);
      const W = fig.clientWidth, H = fig.clientHeight;
      const cx = ORBIT.x * W, cy = ORBIT.y * H;
      for (const b of birds) {
        if (b.state === "fly" || b.state === "back") {
          if (!reduce) b.a += dt * 0.7 * speed / b.r;
          b.x = cx + Math.cos(b.a) * ORBIT.rx * W * b.r;
          b.y = cy + Math.sin(b.a) * ORBIT.ry * H * b.r - b.lift * H + Math.sin(now / 400 + b.bob) * 2;
          b.rot = 0;
          if (b.state === "back") {
            b.fade = Math.min(1, b.fade + dt * 1.5);
            if (b.fade >= 1) b.state = "fly";
          }
        } else if (b.state === "fall") {
          b.vy += 1300 * dt;
          b.y += b.vy * dt;
          b.rot += b.spin * dt;
          if (b.y > H + 80) {
            // a new crane joins the circle somewhere else
            b.state = "gone";
            b.el.style.visibility = "hidden";
            setTimeout(() => {
              b.a = Math.random() * Math.PI * 2;
              b.fade = 0;
              b.state = "back";
              b.el.style.visibility = "";
            }, 900);
          }
        }
        if (b.state === "gone") continue;
        const near = Math.sin(b.a) > 0;
        const depth = 0.78 + 0.22 * Math.sin(b.a);
        const w = W * 0.1 * depth * (0.85 + 0.15 * b.r);
        b.el.style.width = w + "px";
        b.el.style.transform = `translate(${(b.x - w / 2).toFixed(1)}px, ${(b.y - w * 0.35).toFixed(1)}px) rotate(${b.rot.toFixed(1)}deg)`;
        b.el.style.zIndex = near || b.state === "fall" ? 2 : 0;
        b.el.style.opacity = ((near || b.state === "fall" ? 1 : 0.7) * b.fade).toFixed(2);
        b.el.classList.toggle("westward", near);
        const dur = b.state === "fall" ? "0.16s" : (0.55 / speed).toFixed(2) + "s";
        b.el.querySelectorAll("animateTransform").forEach((t) => t.getAttribute("dur") !== dur && t.setAttribute("dur", dur));
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return html`<figure class="town" ref=${ref}>
    ${caught > 0 && html`<p class="crane-tally" aria-live="polite">${caught} ${caught === 1 ? "crane" : "cranes"} caught</p>`}
  </figure>`;
}

function Landing() {
  const [caught, setCaught] = useState(0);

  const onCatch = useCallback(() => {
    setCaught((n) => n + 1);
    try {
      sessionStorage.cranesCaught = String(Number(sessionStorage.cranesCaught || 0) + 1);
    } catch {}
  }, []);

  // the pair crossing the card when it opens can be caught too
  useEffect(() => {
    document.addEventListener("cranes:caught", onCatch);
    return () => document.removeEventListener("cranes:caught", onCatch);
  }, [onCatch]);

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
    <div class="card-text">
      <h1 class="name" id="name">
        ${nameFile ? html`<img src=${assetURL(nameFile)} alt="Alexa Maxon" />` : "Alexa Maxon"}
      </h1>
      <p class="tagline">data science, illustration & puzzles</p>
      <svg class="rule" viewBox="0 0 112 9" aria-hidden="true">
        <path d="M0 4.5H48M64 4.5H112" stroke="currentColor" stroke-width="1" />
        <circle cx="56" cy="4.5" r="2.2" fill="currentColor" />
      </svg>
      <${Menu} />
      <figure class="illo doodle" data-illo="doodle" data-hint="your doodle"></figure>
      <p class="hint">Click anywhere on the paper. Try catching a crane.</p>
    </div>
    <${Flock} caught=${caught} onCatch=${onCatch} />`;
}

ReactDOM.createRoot(document.querySelector("main")).render(html`<${Landing} />`);
