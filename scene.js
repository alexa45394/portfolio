// The isometric tower beside the landing menu, drawn as an engraving:
// flat faces in the site's blues with scratched hatching on the shaded
// side. Blocks are listed in tower units and projected here.

const S = 30; // px per unit
const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const P = (x, y, z) => [(x - y) * C30 * S, (x + y) * S30 * S - z * S];
const pts = (list) => list.map((p) => P(...p).map((n) => n.toFixed(1)).join(",")).join(" ");

// [x, y, z, w, d, h]
const BLOCKS = [
  [0, 0, 0, 6, 6, 1], // the base
  [1.5, 1.5, 1, 3, 3, 3],
  [2, 2, 4, 2, 2, 2.4],
  [2.3, 2.3, 6.4, 1.4, 1.4, 1.8],
  [6.8, 0.4, 0, 1.2, 1.2, 5.6], // the far pillar
  [4.5, 0.6, 4.6, 2.3, 0.8, 0.35], // the bridge across
  ...[0, 1, 2, 3, 4].map((i) => [0.4 + i * 0.5, 4.6, 1, 0.5, 1, (i + 1) * 0.5]), // stairs up the front
];

function box([x, y, z, w, d, h]) {
  const top = [[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]];
  const left = [[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]];
  const right = [[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]];
  return `<g>
    <polygon class="f-top" points="${pts(top)}"/>
    <polygon class="f-left" points="${pts(left)}"/>
    <polygon class="f-right" points="${pts(right)}"/>
    <polygon class="hatch" points="${pts(right)}"/>
  </g>`;
}

// shapes laid on a front (+y) or side (+x) face, in face units
function onFront(y, x0, z0, w, h, arch = false) {
  if (!arch) return pts([[x0, y, z0], [x0 + w, y, z0], [x0 + w, y, z0 + h], [x0, y, z0 + h]]);
  const steps = 8;
  const out = [[x0, y, z0], [x0, y, z0 + h - w / 2]];
  for (let i = 1; i < steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI;
    out.push([x0 + w / 2 + Math.cos(a) * (w / 2), y, z0 + h - w / 2 + Math.sin(a) * (w / 2)]);
  }
  out.push([x0 + w, y, z0 + h - w / 2], [x0 + w, y, z0]);
  return pts(out);
}

function onSide(x, y0, z0, d, h) {
  return pts([[x, y0, z0], [x, y0 + d, z0], [x, y0 + d, z0 + h], [x, y0, z0 + h]]);
}

// painter's order: back blocks first
const order = [...BLOCKS].sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]));
const apex = [3, 3, 10.1];
const roofL = pts([[2.3, 3.7, 8.2], [3.7, 3.7, 8.2], apex]);
const roofR = pts([[3.7, 2.3, 8.2], [3.7, 3.7, 8.2], apex]);
const [ax, ay] = P(...apex);

const details = `
  <polygon class="door" points="${onFront(4.5, 2.6, 1, 0.8, 1.5, true)}"/>
  <polygon class="win" points="${onFront(4, 2.6, 4.7, 0.8, 1.1, true)}"/>
  <polygon class="win" points="${onSide(4.5, 2.2, 2, 0.6, 0.9)}"/>
  <polygon class="win" points="${onSide(4.5, 3.4, 2, 0.6, 0.9)}"/>
  <polygon class="win" points="${onFront(3.7, 2.75, 6.9, 0.5, 0.8, true)}"/>
  <polygon class="win" points="${onSide(8, 0.7, 3.4, 0.6, 1.2)}"/>
  <polygon class="f-left" points="${roofL}"/>
  <polygon class="f-right" points="${roofR}"/>
  <polygon class="hatch" points="${roofR}"/>
  <line class="pole" x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${ax.toFixed(1)}" y2="${(ay - 22).toFixed(1)}"/>
  <polygon class="flag" points="${ax.toFixed(1)},${(ay - 22).toFixed(1)} ${(ax + 15).toFixed(1)},${(ay - 17.5).toFixed(1)} ${ax.toFixed(1)},${(ay - 13).toFixed(1)}"/>`;

// bounds for the viewBox
const corners = BLOCKS.flatMap(([x, y, z, w, d, h]) =>
  [[x, y, z], [x + w, y, z], [x, y + d, z], [x + w, y + d, z], [x, y, z + h], [x + w, y + d, z + h]].map((p) => P(...p))
).concat([[ax, ay - 30]]);
const minX = Math.min(...corners.map((p) => p[0])) - 24;
const maxX = Math.max(...corners.map((p) => p[0])) + 24;
const minY = Math.min(...corners.map((p) => p[1])) - 50;
const maxY = Math.max(...corners.map((p) => p[1])) + 12;
const VW = maxX - minX, VH = maxY - minY;

// where the cranes circle, as fractions of the drawing: round the upper tower
export const ORBIT = (() => {
  const [x, y] = P(3, 3, 6.5);
  return { x: (x - minX) / VW, y: (y - minY) / VH, rx: 0.46, ry: 0.07 };
})();

export const TOWER_SVG = `<svg class="town-art" viewBox="${minX.toFixed(0)} ${minY.toFixed(0)} ${VW.toFixed(0)} ${VH.toFixed(0)}" role="img" aria-label="A small drawn tower with stairs and a bridge">
  <defs>
    <pattern id="scratch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
      <line x1="0" y1="0" x2="0" y2="5" class="scratch-line"/>
    </pattern>
  </defs>
  <g class="moon" transform="translate(${(maxX - 50).toFixed(0)} ${(minY + 30).toFixed(0)})"><path d="M0 -16a16 16 0 1 0 12 26a13 13 0 1 1 -12 -26Z"/></g>
  ${order.map(box).join("")}
  ${details}
  <path class="ground" d="M${(minX + 10).toFixed(0)} ${(maxY - 4).toFixed(0)}H${(maxX - 10).toFixed(0)}"/>
</svg>`;
