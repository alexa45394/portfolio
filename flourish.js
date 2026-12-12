// The playful layer: a pair of red-crowned cranes that cross the paper
// when the site opens, and a fine nib trail that follows the mouse.
// Both stay off for reduced motion. Cranes are drawn stand-ins until
// Alexa's own crane drawing is listed as "crane" in lib/illustrations.json.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// ---------- cranes ----------

// One crane flying right, painted in the manner of silver ink on card:
// feathered wings that shade to pale blue at the tips, long trailing
// strokes, a red crown. Each wing is drawn from its shoulder so a
// vertical scale makes it beat.
let craneCount = 0;

function feathers(n, reach, len, id) {
  // the arm runs up and back from the shoulder; feathers lie along it,
  // swept back, longest at the tip like primaries
  const ax = -reach * 0.42, ay = -reach;
  let out = `<path d="M0 0Q${(ax * 0.2).toFixed(1)} ${(ay * 0.6).toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}Q${(ax * 0.6).toFixed(1)} ${(ay * 0.45).toFixed(1)} -8 2Z"/>`;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const bx = ax * t, by = ay * t;
    const ang = ((198 + 42 * t) * Math.PI) / 180;
    const L = len * (0.45 + 0.55 * t);
    const tx = bx + Math.cos(ang) * L, ty = by + Math.sin(ang) * L;
    const mx = (bx + tx) / 2, my = (by + ty) / 2;
    const px = -(ty - by) / L, py = (tx - bx) / L;
    const w = 2.6 + 1.2 * t;
    const dark = t < 0.45 ? ` fill="url(#${id}-k)"` : "";
    out += `<path${dark} d="M${bx.toFixed(1)} ${by.toFixed(1)}Q${(mx + px * w).toFixed(1)} ${(my + py * w).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)}Q${(mx - px * w * 0.5).toFixed(1)} ${(my - py * w * 0.5).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}Z"/>`;
  }
  return out;
}


function wing(cls, begin, shape, id) {
  return `<g class="${cls}" transform="translate(${cls === "far" ? "4 -4" : "0 -2"})">
    <g fill="url(#${id}-w)">
      ${shape}
      <animateTransform attributeName="transform" type="scale" values="1 1;1 -0.4;1 1" keyTimes="0;0.5;1"
        calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" dur="0.55s" begin="${begin}" repeatCount="indefinite"/>
    </g>
  </g>`;
}

export function craneSVG() {
  const id = "crane" + ++craneCount;
  return `<svg viewBox="-80 -64 140 104" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-w" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-30" y2="-40">
      <stop offset="0.25" class="c-silver"/><stop offset="1" class="c-blue"/>
    </linearGradient>
    <linearGradient id="${id}-k" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="-30" y2="-10">
      <stop offset="0" class="c-ink"/><stop offset="1" class="c-inkfade"/>
    </linearGradient>
    <linearGradient id="${id}-n" gradientUnits="userSpaceOnUse" x1="12" y1="0" x2="44" y2="0">
      <stop offset="0" class="c-silver"/><stop offset="0.3" class="c-ink"/><stop offset="1" class="c-ink"/>
    </linearGradient>
    <linearGradient id="${id}-b" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" class="c-silver"/><stop offset="1" class="c-shade"/>
    </linearGradient>
  </defs>
  ${wing("far", "-0.15s", feathers(8, 25, 25, id), id)}
  <path class="legs" d="M-16 1C-30 3-44 4-60 6"/>
  <path class="legs" d="M-16 2C-30 5-43 7-58 10"/>
  <path class="streak thin" d="M-22-1C-34-1-44 2-54 8"/>
  <path fill="url(#${id}-k)" d="M-16-3C-24-7-31-4-30 1C-27 3-21 2-16 0Z"/>
  <path fill="url(#${id}-b)" d="M15-3C6-9-14-8-24-1C-14 4 5 4 15-3Z"/>
  <path fill="url(#${id}-n)" d="M12-3.5C22-9 32-13 43-13.8L43.6-11.8C32-11 22-6.6 13-1.2Z"/>
  <path class="nape" d="M16-4.6C23-8.4 29-10.6 35-12"/>
  <ellipse class="face" cx="45.6" cy="-12.9" rx="3.1" ry="2.2"/>
  <ellipse class="cheek" cx="44.6" cy="-12.2" rx="1.4" ry="0.9"/>
  <circle class="crown" cx="46.2" cy="-14.7" r="1.45"/>
  <path class="beak" d="M48.4-12.6L55-10.8"/>
  ${wing("near", "0s", feathers(9, 30, 30, id), id)}
</svg>`;
}

let layer;
let paintedCrane = null;
const flying = new Set();

function makeLayer() {
  layer = document.createElement("div");
  layer.className = "crane-sky";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
}

function launch({ y = null, size = null, delay = 0, dir = null } = {}) {
  if (flying.size >= 3) return;
  const W = innerWidth, H = innerHeight;
  const leftToRight = dir ? dir > 0 : Math.random() < 0.65;
  const w = size ?? Math.round(W < 640 ? 56 + Math.random() * 14 : 84 + Math.random() * 24);
  const el = document.createElement("span");
  el.className = "crane";
  el.style.width = w + "px";
  el.innerHTML = paintedCrane ? `<img src="${paintedCrane}" alt="" />` : craneSVG();
  if (!leftToRight) el.classList.add("westward");
  layer.append(el);

  const c = {
    el,
    dir: leftToRight ? 1 : -1,
    x: leftToRight ? -w - 20 : W + 20,
    y0: y ?? H * (0.12 + Math.random() * 0.6),
    speed: (W < 640 ? 190 : 300) + Math.random() * 70, // px per second, a crane's steady pace
    amp: 3 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2,
    climb: 0,
    born: performance.now() + delay,
    w,
  };
  flying.add(c);

  // a startled crane beats faster and climbs away
  el.addEventListener("click", (e) => {
    e.stopPropagation();
    if (c.startled) return;
    c.startled = true;
    c.vy = -60;
    c.spin = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 120);
    el.querySelectorAll("animateTransform").forEach((a) => a.setAttribute("dur", "0.18s"));
    document.dispatchEvent(new CustomEvent("cranes:caught"));
  });
  wake();
}

let running = false, last = 0;
function wake() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(fly);
}

function fly(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const c of flying) {
    if (now < c.born) continue;
    const t = (now - c.born) / 1000;
    // a caught crane tumbles out of the sky
    if (c.startled) {
      c.vy += 1400 * dt;
      c.climb -= c.vy * dt;
      c.rot = (c.rot || 0) + c.spin * dt;
      c.x += c.dir * c.speed * 0.4 * dt;
    } else c.x += c.dir * c.speed * dt;
    const y = c.y0 + Math.sin(t * 3 + c.phase) * c.amp - c.climb;
    c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(c.rot || 0).toFixed(1)}deg)`;
    if (c.x > innerWidth + 40 || c.x < -c.w - 40 || y > innerHeight + 80) {
      c.el.remove();
      flying.delete(c);
    }
  }
  if (flying.size) requestAnimationFrame(fly);
  else running = false;
}

export function startCranes({ first = 1200, crane } = {}) {
  if (reduce) return;
  paintedCrane = crane || null;
  makeLayer();
  setTimeout(() => {
    // one from each side, crossing near the middle
    launch({ y: innerHeight * 0.18, dir: 1 });
    launch({ y: innerHeight * 0.26, dir: -1 });
  }, first);
}

// ---------- the nib trail ----------

// A broad nib held at 40°: strokes along the nib are hairlines, strokes
// across it are full width, which is what makes it read as a pen.
export function startPenTrail() {
  if (reduce || !finePointer) return;
  const cv = document.createElement("canvas");
  cv.className = "pen-trail";
  cv.setAttribute("aria-hidden", "true");
  document.body.append(cv);
  const ctx = cv.getContext("2d");
  const dpr = Math.min(2, devicePixelRatio || 1);
  const pts = [];
  const LIFE = 520;
  const NIB = (40 * Math.PI) / 180;
  const MAXW = 3.2;
  let on = false;

  function size() {
    cv.width = innerWidth * dpr;
    cv.height = innerHeight * dpr;
    cv.style.width = innerWidth + "px";
    cv.style.height = innerHeight + "px";
  }
  size();
  addEventListener("resize", size);

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const p = pts[pts.length - 1];
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 2) return;
    pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (pts.length > 80) pts.shift();
    if (!on) {
      on = true;
      requestAnimationFrame(draw);
    }
  });

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    while (pts.length && now - pts[0].t > LIFE) pts.shift();
    ctx.fillStyle = css("--ink");
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const k = 1 - (now - b.t) / LIFE;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const w = 0.35 + MAXW * Math.abs(Math.sin(ang - NIB)) * k;
      const nx = (Math.cos(NIB) * w) / 2, ny = (Math.sin(NIB) * w) / 2;
      ctx.globalAlpha = Math.min(1, k * 1.4) * 0.85;
      ctx.beginPath();
      ctx.moveTo(a.x - nx, a.y - ny);
      ctx.lineTo(b.x - nx, b.y - ny);
      ctx.lineTo(b.x + nx, b.y + ny);
      ctx.lineTo(a.x + nx, a.y + ny);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (pts.length) requestAnimationFrame(draw);
    else on = false;
  }
}
