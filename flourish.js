// The playful layer: little red-crowned cranes that cross the paper now
// and then, and a fine nib trail that follows the mouse.
// Both stay off for reduced motion. Cranes are drawn stand-ins until
// Alexa's own crane drawing is listed as "crane" in lib/illustrations.json.

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const finePointer = matchMedia("(pointer: fine)").matches;
const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// ---------- cranes ----------

// One crane flying right, drawn round its body. Each wing is drawn from
// its shoulder so a vertical scale makes it beat.
function wing(cls, begin) {
  return `<g class="${cls}" transform="translate(-2 -3)">
    <g>
      <path class="feathers" d="M2 0C6-14 2-30-12-45L-16-40-19-43-22-38-26-40-29-35-33-36-35-31-39-31C-30-21-19-9-10 2Z"/>
      <path class="tips" d="M-16-40-19-43-22-38-26-40-29-35-33-36-35-31-39-31C-35-27-31-23-27-19C-24-26-20-33-16-40Z"/>
      <animateTransform attributeName="transform" type="scale" values="1 1;1 -0.38;1 1" keyTimes="0;0.5;1"
        calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" dur="1.1s" begin="${begin}" repeatCount="indefinite"/>
    </g>
  </g>`;
}

export const CRANE_SVG = `<svg viewBox="-62 -48 124 64" aria-hidden="true">
  ${wing("far", "-0.12s")}
  <path class="legs" d="M-14 2L-50 5M-14 1L-49 2"/>
  <path class="black" d="M-17-2C-25-6-32-3-31 2C-29 5-22 4-17 2Z"/>
  <ellipse class="body" cx="0" cy="0" rx="19" ry="5.6"/>
  <path class="neck" d="M15-2C25-5 35-8 45-9"/>
  <path class="nape" d="M17-3.2C25-5.4 31-7.2 37-8.2"/>
  <ellipse class="black" cx="47" cy="-9.4" rx="3" ry="2.3"/>
  <circle class="crown" cx="47.6" cy="-11" r="1.35"/>
  <path class="beak" d="M49.5-9.2L58-7.4"/>
  ${wing("near", "0s")}
</svg>`;

let layer;
let paintedCrane = null;
const flying = new Set();

function makeLayer() {
  layer = document.createElement("div");
  layer.className = "crane-sky";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
}

function launch({ y = null, size = null, delay = 0 } = {}) {
  if (flying.size >= 3) return;
  const W = innerWidth, H = innerHeight;
  const leftToRight = Math.random() < 0.65;
  const w = size ?? Math.round(W < 640 ? 70 + Math.random() * 24 : 96 + Math.random() * 44);
  const el = document.createElement("span");
  el.className = "crane";
  el.style.width = w + "px";
  el.innerHTML = paintedCrane ? `<img src="${paintedCrane}" alt="" />` : CRANE_SVG;
  if (!leftToRight) el.classList.add("westward");
  layer.append(el);

  const c = {
    el,
    dir: leftToRight ? 1 : -1,
    x: leftToRight ? -w - 20 : W + 20,
    y0: y ?? H * (0.12 + Math.random() * 0.6),
    speed: (W < 640 ? 40 : 55) + Math.random() * 30, // px per second
    amp: 6 + Math.random() * 10,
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
    c.speed *= 2.2;
    el.querySelectorAll("animateTransform").forEach((a) => a.setAttribute("dur", "0.45s"));
    try {
      sessionStorage.cranesStartled = String(Number(sessionStorage.cranesStartled || 0) + 1);
    } catch {}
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
    c.x += c.dir * c.speed * dt;
    if (c.startled) c.climb += 70 * dt;
    const y = c.y0 + Math.sin(t * 1.1 + c.phase) * c.amp - c.climb;
    c.el.style.transform = `translate(${c.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (c.x > innerWidth + 40 || c.x < -c.w - 40 || y < -80) {
      c.el.remove();
      flying.delete(c);
    }
  }
  if (flying.size) requestAnimationFrame(fly);
  else running = false;
}

function schedule() {
  setTimeout(() => {
    if (!document.hidden) {
      launch();
      // sometimes a pair, flying together
      if (Math.random() < 0.35) {
        const lead = [...flying].pop();
        if (lead) launch({ y: lead.y0 + 18 + Math.random() * 14, delay: 500 + Math.random() * 700 });
      }
    }
    schedule();
  }, 12000 + Math.random() * 14000);
}

export function startCranes({ first = 1200, crane } = {}) {
  if (reduce) return;
  paintedCrane = crane || null;
  makeLayer();
  setTimeout(() => {
    launch({ y: innerHeight * 0.18 });
    launch({ y: innerHeight * 0.18 + 22, delay: 900, size: null });
  }, first);
  schedule();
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
