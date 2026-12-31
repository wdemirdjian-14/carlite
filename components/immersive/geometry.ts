// Boîte à outils géométrique de la scène immersive (modèle 100 % procédural : aucun fichier 3D à télécharger).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type G = THREE.BufferGeometry;
export type P2 = [number, number];
export type P3 = [number, number, number];

export const rbox = (w: number, h: number, d: number, r = 0.01, seg = 2): G =>
  new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Recalcule des normales lisses après déformation d'une géométrie. */
export const soften = (g: G, angle = 0.9): G => toCreasedNormals(g, angle);

/** Cylindre d'axe Y. */
export const cyl = (r1: number, r2: number, h: number, seg = 28): G => new THREE.CylinderGeometry(r1, r2, h, seg);

export const at = (g: G, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): G => {
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  return g;
};

export const merge = (list: G[]): G => {
  const norm = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(norm, false)!;
};

export const shape = (pts: P2[], closed = true) => {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  if (closed) s.closePath();
  return s;
};

/** Forme lissée passant par les points (contours de carrosserie, dossier…). */
export const smoothShape = (pts: P2[], tension = 0.5) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', tension);
  return new THREE.Shape(c.getPoints(pts.length * 8).map((p) => new THREE.Vector2(p.x, p.y)));
};

/** Extrusion centrée sur Z, bords chanfreinés. */
export const ext = (s: THREE.Shape, depth: number, bevel = 0.006, curve = 12): G => {
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.0005, depth - bevel * 2), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curve });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return toCreasedNormals(g, 0.55);
};

export const tube = (pts: P3[], r: number, seg = 40, radial = 10, closed = false): G =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', 0.35), seg, r, radial, closed);

export const lathe = (pts: P2[], seg = 48): G => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** Ressort hélicoïdal d'axe Y. */
export const spring = (R: number, r: number, h: number, turns: number): G => {
  class Helix extends THREE.Curve<THREE.Vector3> {
    constructor() { super(); }
    getPoint(t: number, target = new THREE.Vector3()) {
      const a = t * turns * Math.PI * 2;
      return target.set(Math.cos(a) * R, (t - 0.5) * h, Math.sin(a) * R);
    }
  }
  return new THREE.TubeGeometry(new Helix(), turns * 22, r, 8, false);
};

export type Section = { x: number; w: number; top: number; bot: number; n?: number; crown?: number };

/** Surface lissée passant par des sections transversales super-elliptiques : panneaux de carrosserie. */
export const loft = (sections: Section[], around = 56, along = 40): G => {
  const cv = (k: 'x' | 'w' | 'top' | 'bot') => new THREE.CatmullRomCurve3(sections.map((s, i) => new THREE.Vector3(i / (sections.length - 1), (s as any)[k], 0)), false, 'catmullrom', 0.5);
  const cx = cv('x'), cw = cv('w'), ct = cv('top'), cb = cv('bot');
  const pos: number[] = [];
  const idx: number[] = [];
  const sgn = (v: number) => (v < 0 ? -1 : 1);
  const ring = (t: number, shrink = 1) => {
    const x = cx.getPoint(t).y, w = cw.getPoint(t).y * shrink, top = ct.getPoint(t).y, bot = cb.getPoint(t).y;
    const n = 2 / (sections[Math.min(sections.length - 1, Math.round(t * (sections.length - 1)))].n ?? 4.5);
    const cy = (top + bot) / 2, h = ((top - bot) / 2) * shrink;
    for (let j = 0; j < around; j++) {
      const a = (j / around) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      const z = sgn(c) * Math.pow(Math.abs(c), n) * w;
      const crown = s > 0 ? 0.035 * (1 - (z / (w || 1)) ** 2) : 0;
      pos.push(x, cy + sgn(s) * Math.pow(Math.abs(s), n) * h + crown * shrink, z);
    }
  };
  // extrémités arrondies : anneaux rétrécis
  const rings: [number, number][] = [[0, 0.001], [0, 0.6], [0, 0.94]];
  for (let i = 0; i <= along; i++) rings.push([i / along, 1]);
  rings.push([1, 0.94], [1, 0.6], [1, 0.001]);
  rings.forEach(([t, s]) => ring(t, s));
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < around; j++) {
      const a = i * around + j, b = i * around + ((j + 1) % around), c = a + around, d = b + around;
      idx.push(a, b, c, b, d, c);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

export const gear = (r: number, teeth: number, depth: number, hole = 0.3): G => {
  const pts: P2[] = [];
  const h = (r * 2.2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2, st = (Math.PI * 2) / teeth;
    for (const [f, rr] of [[0, r - h], [0.22, r - h], [0.36, r + h * 0.6], [0.64, r + h * 0.6], [0.78, r - h]] as P2[]) pts.push([Math.cos(a + f * st) * rr, Math.sin(a + f * st) * rr]);
  }
  const s = shape(pts);
  const hp = new THREE.Path();
  hp.absarc(0, 0, r * hole, 0, Math.PI * 2, true);
  s.holes.push(hp);
  return ext(s, depth, 0.0015, 20);
};

/** Pneu d'axe Z, avec sculptures. */
export const tire = (R: number, w: number, rimR: number): G => {
  const h = w / 2;
  const body = lathe([[rimR, -h * 0.72], [rimR + 0.015, -h * 0.86], [R * 0.86, -h], [R * 0.955, -h * 0.9], [R * 0.985, -h * 0.66], [R * 0.99, 0], [R * 0.985, h * 0.66], [R * 0.955, h * 0.9], [R * 0.86, h], [rimR + 0.015, h * 0.86], [rimR, h * 0.72]], 72);
  body.rotateX(Math.PI / 2);
  const blocks: G[] = [body];
  const N = 34;
  for (let i = 0; i < N; i++)
    for (const [z, tw, off] of [[-0.62, 0.5, 0], [-0.2, -0.45, 0.5], [0.2, 0.45, 0], [0.62, -0.5, 0.5]] as P3[]) {
      const b = new THREE.BoxGeometry(0.012, R * 0.115, w * 0.17);
      b.rotateX(tw);
      b.translate(R * 0.99, 0, z * h);
      b.rotateZ(((i + off) / N) * Math.PI * 2);
      blocks.push(b);
    }
  return merge(blocks);
};

export const rim = (r: number, w: number): { barrel: G; spokes: G } => {
  const h = w / 2;
  const barrel = lathe([[r * 0.9, -h * 0.8], [r * 1.02, -h * 0.8], [r * 1.02, -h * 0.7], [r * 0.93, -h * 0.55], [r * 0.93, h * 0.6], [r * 1.02, h * 0.76], [r * 1.02, h * 0.88], [r * 0.95, h * 0.88], [r * 0.88, h * 0.6], [r * 0.88, -h * 0.8]], 64);
  barrel.rotateX(Math.PI / 2);
  const parts: G[] = [];
  for (let i = 0; i < 7; i++)
    for (const d of [-0.12, 0.12]) {
      const a = (i / 7) * Math.PI * 2 + d;
      const s = ext(shape([[0.03, -0.013], [r * 0.93, -0.0085], [r * 0.93, 0.0085], [0.03, 0.013]]), 0.022, 0.004);
      s.rotateZ(a);
      s.translate(0, 0, h * 0.5);
      parts.push(s);
    }
  const hub = cyl(0.046, 0.052, 0.034, 36);
  hub.rotateX(Math.PI / 2);
  hub.translate(0, 0, h * 0.5);
  parts.push(hub);
  return { barrel, spokes: merge(parts) };
};
