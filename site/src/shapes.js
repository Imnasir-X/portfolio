import { Shape, Path, ExtrudeGeometry, ShapeGeometry } from 'three';

// "M x y L x y Q x y x y C ... Z" to three.js shapes with holes
export function toShapes(d) {
  const loops = []; let p = null, x = 0, y = 0;
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = m[2].trim().split(' ').map(Number);
    if (m[1] === 'M') { p = new Path(); p.moveTo(n[0], n[1]); loops.push(p); }
    else if (m[1] === 'L') p.lineTo(n[0], n[1]);
    else if (m[1] === 'Q') p.quadraticCurveTo(...n);
    else if (m[1] === 'C') p.bezierCurveTo(...n);
  }
  const info = loops.map(l => { const pts = l.getPoints(4); let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j].x * pts[i].y - pts[i].x * pts[j].y; return { l, pts, a: a / 2 }; });
  const big = info.reduce((b, i) => Math.abs(i.a) > Math.abs(b.a) ? i : b);
  const outer = info.filter(i => Math.sign(i.a) === Math.sign(big.a));
  const shapes = outer.map(o => { const s = new Shape(); s.curves = o.l.curves; s.currentPoint = o.l.currentPoint; return s; });
  for (const h of info) if (Math.sign(h.a) !== Math.sign(big.a)) {
    let best = -1;
    outer.forEach((o, i) => { if (inside(h.pts[0], o.pts) && (best < 0 || Math.abs(o.a) < Math.abs(outer[best].a))) best = i; });
    if (best >= 0) shapes[best].holes.push(h.l);
  }
  return shapes;
}
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x) c = !c;
  return c;
}
export const MATRA = 579; // height of the hanging line inside the letter, in font units
export function solid(d, fine) {
  const g = new ExtrudeGeometry(toShapes(d), { depth: 88, bevelEnabled: true, bevelThickness: 14, bevelSize: 9, bevelOffset: -9, bevelSegments: fine ? 3 : 2, curveSegments: fine ? 7 : 4 });
  const uv = g.attributes.uv.array; for (let i = 0; i < uv.length; i++) uv[i] /= 2600;
  g.translate(0, -MATRA, -44); g.scale(.001, .001, .001);
  return g;
}
export function paint(d) { const g = new ShapeGeometry(toShapes(d), 8); g.scale(.001, .001, 1); return g; }
