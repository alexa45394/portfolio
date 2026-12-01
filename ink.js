// Ink: the stains behind the page, click-anywhere splashes, the brush
// trail, and the flood that carries you from one page to the next.
// Everything here is a stand-in until Alexa's own ink art is listed in
// lib/illustrations.json ("splashes", "ink-flood").

const INK = "#14213d";
const DEEP = "#0b1530";
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const dpr = Math.min(2, window.devicePixelRatio || 1);
const rand = (a, b) => a + Math.random() * (b - a);

const layer = document.createElement("canvas");
layer.className = "ink-layer";
layer.setAttribute("aria-hidden", "true");
document.body.prepend(layer);
const ctx = layer.getContext("2d");

let W = 0, H = 0;
const splashes = [];
const trail = [];
let running = false;

function resize() {
  W = innerWidth;
  H = innerHeight;
  layer.width = Math.round(W * dpr);
  layer.height = Math.round(H * dpr);
  layer.style.width = W + "px";
  layer.style.height = H + "px";
  paint(performance.now());
}
addEventListener("resize", resize);

// ---------- drawing one splash (procedural stand-in) ----------

function blob(c, r, n, jag) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * (1 - jag / 2 + Math.random() * jag);
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  c.beginPath();
  const last = pts[n - 1];
  c.moveTo((last[0] + pts[0][0]) / 2, (last[1] + pts[0][1]) / 2);
  for (let i = 0; i < n; i++) {
    const p = pts[i], q = pts[(i + 1) % n];
    c.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
  }
  c.closePath();
}

export function makeSplat(r, color = INK, { pool = true } = {}) {
  const S = Math.ceil(r * 6);
  const off = document.createElement("canvas");
  off.width = off.height = Math.ceil(S * dpr);
  const c = off.getContext("2d");
  c.scale(dpr, dpr);
  c.translate(S / 2, S / 2);
  c.fillStyle = color;

  // soft bleed into the wet paper
  c.save();
  c.globalAlpha = pool ? 0.12 : 0;
  c.filter = "blur(5px)";
  blob(c, r * 1.2, 26, 0.3);
  c.fill();
  c.restore();

  blob(c, r, 24, 0.3);
  c.fill();

  // a few thin runs thrown outward, tapering, each ending in a bead
  const streaks = 2 + Math.floor(Math.random() * 4);
  for (let i = 0; i < streaks; i++) {
    const a = Math.random() * Math.PI * 2;
    const len = r * rand(0.25, 0.9);
    const w = r * rand(0.035, 0.09);
    const bend = rand(-0.25, 0.25) * len;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(r * 0.75, -w);
    c.quadraticCurveTo(r + len * 0.5, bend - w * 0.4, r + len, bend * 0.6);
    c.quadraticCurveTo(r + len * 0.5, bend + w * 0.4, r * 0.75, w);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(r + len, bend * 0.6, w * rand(0.7, 1.2), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // satellite droplets, smaller the further they flew
  const drops = 8 + Math.floor(Math.random() * 12);
  for (let i = 0; i < drops; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = r * rand(1.15, 2.7);
    const s = Math.max(0.8, r * rand(0.02, 0.12) * ((2.9 - d / r) / 1.7));
    c.beginPath();
    c.ellipse(Math.cos(a) * d, Math.sin(a) * d, s, s * rand(0.6, 1), a, 0, Math.PI * 2);
    c.fill();
  }

  // pooling: faint lighter patches where the ink thinned out
  if (!pool) return { img: off, size: S };
  c.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 3; i++) {
    const x = rand(-r, r) * 0.5, y = rand(-r, r) * 0.5, rr = r * rand(0.2, 0.5);
    const g = c.createRadialGradient(x, y, 0, x, y, rr);
    g.addColorStop(0, "rgba(0,0,0,0.08)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }

  return { img: off, size: S };
}

// Alexa's painted splashes, when she adds them
let paintedSplashes = [];
export function usePaintedSplashes(urls) {
  paintedSplashes = urls.map((u) => {
    const img = new Image();
    img.src = u;
    return img;
  });
}

function artFor(r) {
  const ready = paintedSplashes.filter((i) => i.complete && i.naturalWidth);
  if (ready.length) {
    const img = ready[Math.floor(Math.random() * ready.length)];
    return { img, size: r * 3, painted: true };
  }
  return makeSplat(r);
}

// ---------- the animation loop ----------

const ease = (k) => 1 - Math.pow(1 - k, 3);

function paint(now) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);
  let busy = false;

  for (let i = splashes.length - 1; i >= 0; i--) {
    const s = splashes[i];
    const age = now - s.born;
    if (age < 0) {
      busy = true;
      continue;
    }
    const k = Math.min(1, age / s.grow);
    // fast impact, then a slow creep outward like wet paper
    const creep = 1 + 0.05 * Math.min(1, Math.max(0, age - s.grow) / 2600);
    const scale = (0.3 + 0.7 * ease(k)) * creep;
    let alpha = s.alpha;
    if (Number.isFinite(s.hold)) {
      const t = age - s.grow - s.hold;
      if (t > 0) alpha *= Math.max(0, 1 - t / s.fade);
      if (alpha <= 0) {
        splashes.splice(i, 1);
        continue;
      }
      busy = true;
    } else if (age < s.grow + 2600) {
      busy = true;
    }
    const x = s.fx != null ? s.fx * W : s.x;
    const y = s.fy != null ? s.fy * H : s.y;
    const size = s.art.size * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(s.rot);
    ctx.drawImage(s.art.img, -size / 2, -size / 2, size, size);
    ctx.restore();
  }

  // brush trail
  for (let i = trail.length - 1; i >= 0; i--) {
    if (now - trail[i].t > 700) trail.splice(i, 1);
  }
  if (trail.length > 1) {
    busy = true;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1], b = trail[i];
      ctx.globalAlpha = 0.35 * (1 - (now - b.t) / 700);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  return busy;
}

function tick(now) {
  if (paint(now)) requestAnimationFrame(tick);
  else running = false;
}

function wake() {
  if (!running) {
    running = true;
    requestAnimationFrame(tick);
  }
}

resize();

// ---------- public API ----------

// A splash at (x, y). persistent: stays forever and follows resizes.
export function splash(x, y, { r = 30, persistent = false, alpha = 1, delay = 0, instant = false } = {}) {
  const s = {
    art: artFor(r),
    born: performance.now() + delay - (instant ? 99999 : 0),
    grow: reduce ? 1 : rand(220, 320),
    hold: persistent ? Infinity : 1400,
    fade: 3800,
    alpha,
    rot: Math.random() * Math.PI * 2,
  };
  if (persistent) {
    s.fx = x / W;
    s.fy = y / H;
  } else {
    s.x = x;
    s.y = y;
  }
  splashes.push(s);
  while (splashes.filter((t) => Number.isFinite(t.hold)).length > 30) {
    splashes.splice(splashes.findIndex((t) => Number.isFinite(t.hold)), 1);
  }
  wake();
}

// Click anywhere that isn't a control to leave a splash that fades.
export function enableClickSplashes({ alpha = 1, small = false, onSplash } = {}) {
  document.addEventListener("click", (e) => {
    if (e.button !== 0) return;
    if (e.target.closest("a, button, input, textarea, select, label, summary, [role=tab], iframe, svg, .no-ink")) return;
    if (String(getSelection?.() || "").length) return;
    const r = small ? rand(14, 30) : rand(24, 52);
    splash(e.clientX, e.clientY, { r, alpha });
    onSplash?.();
  });
}

// A short fading paint line that follows the pointer over `el`.
export function enableBrushTrail(el) {
  if (reduce || !matchMedia("(pointer: fine)").matches) return;
  el.addEventListener("pointermove", (e) => {
    trail.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (trail.length > 60) trail.shift();
    wake();
  });
}

// The page change: ink floods out from the click, the chosen word stays
// on top in paper white, then fades, then we go.
export function inkTransition(href, chosen, x, y, { floodVideo } = {}) {
  if (reduce) {
    location.href = href;
    return;
  }

  // lift the chosen link above the flood (clear anything that would trap it)
  for (let el = chosen; el && el !== document.body; el = el.parentElement) {
    el.style.animation = "none";
    el.style.opacity = "1";
    el.style.filter = "none";
    el.style.clipPath = "none";
  }
  chosen.classList.add("ink-chosen");

  const flood = document.createElement("canvas");
  flood.className = "ink-flood";
  flood.width = Math.round(W * dpr);
  flood.height = Math.round(H * dpr);
  flood.style.width = W + "px";
  flood.style.height = H + "px";
  document.body.append(flood);
  const c = flood.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);

  const base = 150;
  const art = makeSplat(base, DEEP, { pool: false });
  const far = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
  const target = (far / (base * 0.75)) * 1.05;
  const t0 = performance.now();
  const DUR = 900;

  function step(now) {
    const k = Math.min(1, (now - t0) / DUR);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    const s = 0.15 + (target - 0.15) * e;
    c.clearRect(0, 0, W, H);
    const size = art.size * s;
    c.drawImage(art.img, x - size / 2, y - size / 2, size, size);
    if (k < 1) return requestAnimationFrame(step);
    c.fillStyle = DEEP;
    c.fillRect(0, 0, W, H);
    try {
      sessionStorage.inkArrive = "1";
    } catch {}
    setTimeout(() => chosen.classList.add("is-leaving"), 300);
    setTimeout(() => (location.href = href), 800);
  }

  if (floodVideo) {
    const v = document.createElement("video");
    Object.assign(v, { src: floodVideo, muted: true, playsInline: true, autoplay: true });
    v.className = "ink-flood";
    v.style.objectFit = "cover";
    document.body.append(v);
    flood.remove();
    v.addEventListener("ended", () => {
      try {
        sessionStorage.inkArrive = "1";
      } catch {}
      chosen.classList.add("is-leaving");
      setTimeout(() => (location.href = href), 500);
    });
    v.play().catch(() => (location.href = href));
    return;
  }

  requestAnimationFrame(step);
}

// Coming back with the browser's back button: clear the flood.
addEventListener("pageshow", (e) => {
  if (!e.persisted) return;
  document.querySelectorAll(".ink-flood").forEach((n) => n.remove());
  document.querySelectorAll(".ink-chosen").forEach((n) => n.classList.remove("ink-chosen", "is-leaving"));
});
