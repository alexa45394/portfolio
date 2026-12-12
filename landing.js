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

function Menu({ onGo }) {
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
                onClick=${(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onGo(e.currentTarget.href);
                }}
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

// The little game: cranes fly beside the menu, each in its own way:
// circling, figure eights, wandering, darting, and now and then one
// strays out across the page or lands on the name or a menu word for a
// rest. Bring the cursor close and they spook. Click one and it tumbles
// out of the sky; the rest get a little faster each time, up to a limit.
// Once the flock has thinned, new cranes fly in from the edges.
const PATTERNS = ["orbit", "eight", "wander", "dart", "orbit", "wander", "eight", "dart"];
const MAX_SPEED = 2.2;
const SPOOK = 80; // px from the cursor
const rnd = (a, b) => a + Math.random() * (b - a);

function Flock({ caughtRef, onCatch }) {
  const ref = useRef(null);

  useEffect(() => {
    const fig = ref.current;
    // Alexa's own drawing, or a labelled space for it on previews
    if (art.town) fig.insertAdjacentHTML("afterbegin", `<img class="town-art" src="${assetURL(art.town)}" alt="" />`);
    else if (DRAFT) fig.insertAdjacentHTML("afterbegin", `<div class="slot-empty town-slot">Draft: your town drawing. The cranes circle the upper middle.</div>`);

    let lastCatch = 0, nextRefill = 0;
    const cursor = { x: -9999, y: -9999 };
    const onMove = (e) => {
      cursor.x = e.clientX;
      cursor.y = e.clientY;
    };
    const onLeave = () => (cursor.x = cursor.y = -9999);
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);

    const wings = (b, on) => {
      const svg = b.el.querySelector("svg");
      if (!svg?.pauseAnimations) return;
      if (on) svg.unpauseAnimations();
      else {
        // wings up, then folded along the back by the .perched style
        svg.setCurrentTime(0);
        svg.pauseAnimations();
      }
    };

    const birds = PATTERNS.map((kind, i) => {
      const el = document.createElement("span");
      el.className = "crane orbit";
      el.innerHTML = art.crane ? `<img src="${assetURL(art.crane)}" alt="" />` : craneSVG();
      fig.append(el);
      const b = {
        el, kind, t: rnd(0, 20), a: (i / PATTERNS.length) * Math.PI * 2, r: rnd(0.65, 1),
        x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, retarget: 0, dash: 0,
        bob: rnd(0, 6), size: rnd(0.8, 1.1), state: "fly", fade: 1, rot: 0, face: 1,
        perchIn: rnd(4, 16), sit: 0, flee: 0, spot: null,
      };
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (b.state === "fall" || b.state === "gone") return;
        if (b.state === "perch") wings(b, true);
        b.state = "fall";
        b.vy = -40;
        b.vx *= 0.2;
        b.spin = (Math.random() < 0.5 ? -1 : 1) * rnd(160, 320);
        lastCatch = performance.now();
        onCatch();
      });
      return b;
    });

    // a fresh place to head for: mostly near the drawing, sometimes far off
    function pickTarget(b, W, H, box) {
      if (Math.random() < 0.2) {
        b.tx = rnd(-box.left + 40, innerWidth - box.left - 40);
        b.ty = rnd(-box.top + 40, Math.min(innerHeight, box.bottom) - box.top - 40);
      } else {
        b.tx = rnd(0.05, 0.95) * W;
        b.ty = rnd(0.05, 0.6) * H;
      }
      b.retarget = rnd(1.2, 3);
    }

    // somewhere to land: on top of the name or one of the menu words,
    // as long as no other crane is already sitting there
    function pickPerch(box) {
      const taken = birds.filter((o) => o.spot).map((o) => o.spot.el);
      const spots = [document.getElementById("name"), ...document.querySelectorAll(".game-menu .word")]
        .filter((el) => el && !taken.includes(el));
      if (!spots.length) return null;
      const el = spots[Math.floor(Math.random() * spots.length)];
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return null;
      // the letters sit lower than the top of their line box
      return { el, fx: rnd(0.15, 0.85), drop: el.id === "name" ? 0.26 : 0.42 };
    }

    function takeOff(b, from) {
      if (b.state === "perch") wings(b, true);
      b.state = "fly";
      b.spot = null;
      b.perchIn = rnd(8, 20);
      // perched birds rejoin by wandering for a bit
      b.home = b.kind;
      if (b.kind === "orbit" || b.kind === "eight") b.kind = "wander";
      b.back = rnd(2, 4);
      const away = from ? Math.atan2(b.y - from.y, b.x - from.x) : -Math.PI / 2 + rnd(-0.6, 0.6);
      b.vx = Math.cos(away) * 420;
      b.vy = Math.min(-120, Math.sin(away) * 420);
    }

    let last = performance.now(), raf;
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const speed = reduce ? 0 : Math.min(MAX_SPEED, 1 + caughtRef.current * 0.12);
      const W = fig.clientWidth, H = fig.clientHeight;
      const box = fig.getBoundingClientRect();
      const cx = ORBIT.x * W, cy = ORBIT.y * H;
      const mx = cursor.x - box.left, my = cursor.y - box.top;

      // new cranes once the flock is thin, or a while after the last catch
      const gone = birds.filter((b) => b.state === "gone");
      if (gone.length && now > nextRefill && (birds.length - gone.length <= 3 || now - lastCatch > 6000)) {
        const b = gone[0];
        b.state = "fly";
        b.fade = 0;
        b.kind = b.home || b.kind;
        b.x = Math.random() < 0.5 ? -box.left - 60 : innerWidth - box.left + 60;
        b.y = rnd(0.05, 0.45) * H;
        b.vx = b.vy = 0;
        b.retarget = 0;
        b.perchIn = rnd(6, 16);
        b.el.style.visibility = "";
        nextRefill = now + rnd(500, 900);
      }

      for (const b of birds) {
        if (b.state === "gone") continue;
        const px = b.x, py = b.y;
        const w = Math.min(110, W * 0.1) * b.size;

        // spooked by the cursor, after a split second, so a quick hand
        // can still catch one; a crane that just bolted settles first
        b.calm = Math.max(0, (b.calm || 0) - dt);
        const near = (b.state === "fly" || b.state === "toperch" || b.state === "perch") && !reduce &&
          !b.calm && Math.hypot(mx - b.x, my - b.y) < SPOOK;
        if (!near) b.react = null;
        else if (b.react == null) b.react = b.state === "perch" ? 0.12 : 0.22;
        else if ((b.react -= dt) <= 0) {
          takeOff(b, { x: mx, y: my });
          b.flee = 0.7;
          b.calm = 1.6;
          b.react = null;
        }

        if (b.state === "fall") {
          b.vy += 1300 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.rot += b.spin * dt;
          if (b.y > Math.max(H, innerHeight - box.top) + 80) {
            b.state = "gone";
            b.el.style.visibility = "hidden";
          }
        } else if (b.state === "perch") {
          b.sit -= dt;
          // stay put on the word, even if the page shifts
          const r = b.spot.el.getBoundingClientRect();
          b.x = r.left - box.left + r.width * b.spot.fx;
          b.y = r.top - box.top + r.height * b.spot.drop - w * 0.43;
          b.rot = 0;
          if (b.sit <= 0) takeOff(b);
        } else if (b.state === "toperch") {
          const r = b.spot.el.getBoundingClientRect();
          b.tx = r.left - box.left + r.width * b.spot.fx;
          b.ty = r.top - box.top + r.height * b.spot.drop - w * 0.43;
          const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy) || 1;
          const top = Math.max(60, Math.min(260 * speed, d * 3));
          b.vx += ((dx / d) * top - b.vx) * Math.min(1, dt * 5);
          b.vy += ((dy / d) * top - b.vy) * Math.min(1, dt * 5);
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (d < 6) {
            b.state = "perch";
            b.sit = rnd(2, 4.5);
            b.vx = b.vy = 0;
            wings(b, false);
          }
        } else {
          b.t += dt * speed;
          b.fade = Math.min(1, b.fade + dt * 1.5);
          b.flee = Math.max(0, b.flee - dt);
          if (b.back != null) {
            b.back -= dt;
            if (b.back <= 0) {
              b.kind = b.home;
              b.back = null;
            }
          }
          b.perchIn -= dt;
          if (b.perchIn <= 0 && !b.flee && b.fade >= 1 && speed > 0) {
            b.spot = pickPerch(box);
            if (b.spot) {
              b.state = "toperch";
              b.home = b.kind;
            } else b.perchIn = rnd(3, 8);
          }
          if (b.flee > 0) {
            // keep going the way it bolted
            b.x += b.vx * dt * speed;
            b.y += b.vy * dt * speed;
            b.vx *= 1 - dt * 1.2;
            b.vy *= 1 - dt * 1.2;
          } else if (b.kind === "orbit") {
            b.a += (dt * 0.75 * speed) / b.r;
            b.x += (cx + Math.cos(b.a) * ORBIT.rx * W * b.r - b.x) * Math.min(1, dt * 4);
            b.y += (cy + Math.sin(b.a) * ORBIT.ry * H * b.r + Math.sin(now / 400 + b.bob) * 2 - b.y) * Math.min(1, dt * 4);
          } else if (b.kind === "eight") {
            const k = b.t * 0.9;
            b.x += (cx + Math.sin(k) * W * 0.4 * b.r - b.x) * Math.min(1, dt * 4);
            b.y += (cy - 0.1 * H + Math.sin(2 * k) * H * 0.12 * b.r - b.y) * Math.min(1, dt * 4);
          } else {
            // wander and dart steer toward a target; darts sprint, then idle
            b.retarget -= dt;
            if (b.retarget <= 0 || Math.hypot(b.tx - b.x, b.ty - b.y) < 20) pickTarget(b, W, H, box);
            let top = 150 * speed;
            if (b.kind === "dart") {
              b.dash -= dt;
              if (b.dash < -0.9) b.dash = rnd(0.25, 0.5);
              top = b.dash > 0 ? 520 * speed : 60 * speed;
            }
            const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy) || 1;
            const steer = b.kind === "dart" ? 6 : 2.2;
            b.vx += ((dx / d) * top - b.vx) * Math.min(1, dt * steer);
            b.vy += ((dy / d) * top - b.vy) * Math.min(1, dt * steer);
            b.x += b.vx * dt;
            b.y += b.vy * dt + Math.sin(now / 350 + b.bob) * 0.3;
          }
        }
        if (b.state === "fly" || b.state === "toperch") {
          const mvx = (b.x - px) / (dt || 1), mvy = (b.y - py) / (dt || 1);
          if (Math.abs(mvx) > 8) b.face = mvx > 0 ? 1 : -1;
          b.rot = Math.max(-18, Math.min(18, (Math.atan2(mvy, Math.abs(mvx) + 1) * 180) / Math.PI * 0.4));
        }

        const flying = b.state === "fly" && b.kind === "orbit" && !b.flee;
        const behind = flying && Math.sin(b.a) < 0;
        const depth = flying ? 0.8 + 0.2 * Math.sin(b.a) : 1;
        const ww = w * depth;
        b.el.style.width = ww + "px";
        b.el.style.transform = `translate(${(b.x - ww / 2).toFixed(1)}px, ${(b.y - ww * 0.35).toFixed(1)}px) rotate(${(b.rot * b.face).toFixed(1)}deg)`;
        b.el.style.zIndex = behind ? 0 : 3;
        b.el.style.opacity = ((behind ? 0.7 : 1) * b.fade).toFixed(2);
        b.el.classList.toggle("westward", b.face < 0);
        b.el.classList.toggle("perched", b.state === "perch");
        const fast = (b.kind === "dart" && b.dash > 0) || b.flee > 0;
        const dur = b.state === "fall" ? "0.16s" : (0.55 / Math.max(1, speed) * (fast ? 0.6 : 1)).toFixed(2) + "s";
        b.el.querySelectorAll("animateTransform").forEach((t) => t.getAttribute("dur") !== dur && t.setAttribute("dur", dur));
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return html`<figure class="town" ref=${ref}></figure>`;
}

// Picking a page: the view drops straight down through the sky, past a
// clothesline strung between two buildings where every crane you knocked
// down got tangled up, and lands on the next page. About a second.
const DROP_MS = 1000;
function descend(href, caught) {
  if (reduce) return (location.href = href);
  const shaft = document.createElement("div");
  shaft.className = "sky-shaft";
  shaft.setAttribute("aria-hidden", "true");

  const windows = (n) => Array.from({ length: n }, () => `<i${Math.random() < 0.25 ? ' class="lit"' : ""}></i>`).join("");
  // the line sags; cranes hang off it at points along the curve
  const SAG = 70;
  const hung = Math.min(caught, 9);
  let birds = "";
  for (let i = 0; i < hung; i++) {
    const t = (i + 1) / (hung + 1) + rnd(-0.03, 0.03);
    const y = SAG * 4 * t * (1 - t);
    const w = rnd(72, 92);
    birds += `<span class="peg" style="left:${(t * 100).toFixed(1)}%;top:${y.toFixed(1)}px"></span>
      <span class="crane down hung" style="left:calc(${(t * 100).toFixed(1)}% - ${(w * 0.14).toFixed(1)}px);top:${(y - w * 0.743 * 0.69).toFixed(1)}px;width:${w.toFixed(0)}px;--tilt:${rnd(70, 110).toFixed(0)}deg;--d:${rnd(0, 0.5).toFixed(2)}s">${craneSVG()}</span>`;
  }
  let passing = "";
  for (let i = 0; i < 2; i++) {
    passing += `<span class="crane passing${i ? " westward" : ""}" style="top:${(0.68 + i * 0.1) * 100}%;width:${rnd(70, 95)}px">${craneSVG()}</span>`;
  }
  shaft.innerHTML = `
    <div class="sky-street">
      <div class="bldg left">${windows(18)}</div>
      <div class="bldg right">${windows(18)}</div>
      <div class="line">
        <svg viewBox="0 0 100 ${SAG}" preserveAspectRatio="none"><path d="M0 0Q50 ${SAG * 2} 100 0" vector-effect="non-scaling-stroke"/></svg>
        ${birds}
      </div>
    </div>${passing}`;
  document.body.append(shaft);
  document.body.classList.add("descending");
  setTimeout(() => (location.href = href), DROP_MS);
}

function Landing() {
  const caughtRef = useRef(0);

  const onCatch = useCallback(() => {
    caughtRef.current += 1;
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
      <p class="tagline">data science & other creative endeavors</p>
      <svg class="rule" viewBox="0 0 112 9" aria-hidden="true">
        <path d="M0 4.5H48M64 4.5H112" stroke="currentColor" stroke-width="1" />
        <circle cx="56" cy="4.5" r="2.2" fill="currentColor" />
      </svg>
      <${Menu} onGo=${(href) => descend(href, caughtRef.current)} />
      <figure class="illo doodle" data-illo="doodle" data-hint="your doodle"></figure>
    </div>
    <${Flock} caughtRef=${caughtRef} onCatch=${onCatch} />`;
}

ReactDOM.createRoot(document.querySelector("main")).render(html`<${Landing} />`);
