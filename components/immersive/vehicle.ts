// Golfette électrique 2 places à benne, inspirée de l'EG202EH, décrite pièce par pièce.
// Repère : X vers l'avant, Y vers le haut, Z vers la droite. Unités : mètres.
import * as THREE from 'three';
import { at, cyl, ext, gear, lathe, loft, merge, rbox, rim, shape, smoothShape, soften, spring, tire, tube, type G, type P2, type P3 } from './geometry';

export type GroupId =
  | 'body' | 'roof' | 'glass' | 'seat' | 'bed' | 'frame' | 'cable'
  | 'wheelFL' | 'wheelFR' | 'wheelRL' | 'wheelRR' | 'steer'
  | 'battery' | 'charger' | 'power' | 'light' | 'cockpit' | 'motor';

export type MatId =
  | 'paint' | 'black' | 'satin' | 'rubber' | 'alu' | 'steel' | 'dark' | 'copper' | 'gold' | 'leather' | 'beige' | 'glass'
  | 'lens' | 'led' | 'red' | 'lime' | 'orange' | 'pcb' | 'blue' | 'screen' | 'cell' | 'mirror';

export type Part = {
  grp: GroupId;
  geo: string;
  mat: MatId;
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  scale: THREE.Vector3;
  /** Déplacement dans la vue éclatée. */
  ex: THREE.Vector3;
  /** Déplacement supplémentaire quand la pièce est mise en lumière (repère du groupe). */
  sp: THREE.Vector3;
};

export type Vehicle = { parts: Part[]; geos: Map<string, G>; centers: Record<GroupId, THREE.Vector3>; radius: Record<GroupId, number> };

const EX: Record<GroupId, P3> = {
  body: [0, 0.35, 0], roof: [0, 0.8, 0], glass: [0.75, 0.75, 0], seat: [-0.1, 0.8, 0], bed: [-0.95, 0.45, 0], frame: [0, -0.25, 0], cable: [0, 0.05, 0],
  wheelFL: [0.35, -0.12, -0.75], wheelFR: [0.35, -0.12, 0.75], wheelRL: [-0.35, -0.12, -0.75], wheelRR: [-0.35, -0.12, 0.75], steer: [0.45, -0.3, 0],
  battery: [0, 0.1, 0], charger: [-0.25, 0.35, 0.55], power: [-0.35, 0.3, -0.6], light: [0.75, 0.15, 0], cockpit: [0.15, 0.95, 0], motor: [-0.75, -0.35, 0],
};

export function buildVehicle(): Vehicle {
  const parts: Part[] = [];
  const geos = new Map<string, G>();
  const e = new THREE.Euler();

  const add = (grp: GroupId, key: string, make: () => G, mat: MatId, pos: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], o: { ex?: P3; sp?: P3; s?: number | P3 } = {}) => {
    if (!geos.has(key)) geos.set(key, make());
    const g = EX[grp], x = o.ex ?? [0, 0, 0], sc = o.s ?? 1;
    parts.push({
      grp, geo: key, mat,
      pos: new THREE.Vector3(...pos), quat: new THREE.Quaternion().setFromEuler(e.set(...rot)),
      scale: typeof sc === 'number' ? new THREE.Vector3(sc, sc, sc) : new THREE.Vector3(...sc),
      ex: new THREE.Vector3(g[0] + x[0], g[1] + x[1], g[2] + x[2]),
      sp: new THREE.Vector3(...(o.sp ?? [0, 0, 0])),
    });
  };
  // Vis à tête hexagonale : tête + rondelle + tige, orientée selon une normale
  const boltGeo = () => merge([at(cyl(0.009, 0.009, 0.007, 6), 0, 0.006), at(cyl(0.013, 0.013, 0.002, 20), 0, 0.0015), at(cyl(0.0048, 0.0048, 0.026, 10), 0, -0.012)]);
  const bolt = (grp: GroupId, p: P3, n: 'y' | '-y' | 'x' | '-x' | 'z' | '-z' = 'y', out = 0.25, s = 1, spOut = out * 0.5) => {
    const R: Record<string, P3> = { y: [0, 0, 0], '-y': [Math.PI, 0, 0], x: [0, 0, -Math.PI / 2], '-x': [0, 0, Math.PI / 2], z: [Math.PI / 2, 0, 0], '-z': [-Math.PI / 2, 0, 0] };
    const sgn = n.startsWith('-') ? -1 : 1, ax = n.replace('-', '');
    const v = (k: number): P3 => [ax === 'x' ? k * sgn : 0, ax === 'y' ? k * sgn : 0, ax === 'z' ? k * sgn : 0];
    add(grp, 'bolt', boltGeo, 'steel', p, R[n], { ex: v(out), sp: v(spOut), s });
  };
  const both = (f: (s: 1 | -1) => void) => { f(-1); f(1); };

  // ───────────── Châssis ─────────────
  both((s) => {
    add('frame', 'rail', () => rbox(2.15, 0.07, 0.05, 0.008), 'satin', [0, 0.3, s * 0.27], [0, 0, 0], { ex: [0, 0, s * 0.12] });
    add('frame', 'sill', () => rbox(1.02, 0.09, 0.07, 0.02, 3), 'black', [0.1, 0.33, s * 0.545], [0, 0, 0], { ex: [0, -0.05, s * 0.45] });
    add('frame', 'sillTrim', () => rbox(0.98, 0.012, 0.075, 0.005), 'alu', [0.1, 0.379, s * 0.545], [0, 0, 0], { ex: [0, 0.07, s * 0.45] });
    for (const x of [-0.3, 0, 0.3, 0.5]) bolt('frame', [x, 0.33, s * 0.582], s > 0 ? 'z' : '-z', 0.62);
  });
  for (const x of [-1.0, -0.62, -0.25, 0.12, 0.5, 0.95]) {
    add('frame', 'cross', () => rbox(0.05, 0.05, 0.5, 0.006), 'satin', [x, 0.3, 0], [0, 0, 0], { ex: [0, -0.16, 0] });
    both((s) => { bolt('frame', [x, 0.336, s * 0.27], 'y', 0.16); bolt('frame', [x, 0.264, s * 0.27], '-y', 0.34); });
  }
  both((s) => add('frame', 'brace', () => rbox(0.52, 0.03, 0.03, 0.005), 'satin', [0.31, 0.29, s * 0.1], [0, s * 0.72, 0], { ex: [0.1, -0.3, 0] }));
  add('frame', 'floor', () => rbox(0.8, 0.018, 1.02, 0.006), 'black', [0.14, 0.352, 0], [0, 0, 0], { ex: [0, 0.18, 0] });
  add('frame', 'mat', () => merge([rbox(0.7, 0.01, 0.94, 0.004), ...Array.from({ length: 15 }, (_, i) => at(new THREE.BoxGeometry(0.62, 0.006, 0.014), 0, 0.007, -0.42 + i * 0.06))]), 'rubber', [0.14, 0.366, 0], [0, 0, 0], { ex: [0, 0.36, 0] });

  // ───────────── Batterie lithium (16 cellules prismatiques, 51,2 V) ─────────────
  const by = 0.5, bx = -0.42;
  add('battery', 'batCase', () => merge([rbox(0.4, 0.02, 0.5, 0.008), at(rbox(0.4, 0.24, 0.014, 0.006), 0, 0.12, 0.243), at(rbox(0.4, 0.24, 0.014, 0.006), 0, 0.12, -0.243), at(rbox(0.014, 0.24, 0.48, 0.006), 0.193, 0.12), at(rbox(0.014, 0.24, 0.48, 0.006), -0.193, 0.12),
    ...Array.from({ length: 9 }, (_, i) => at(rbox(0.006, 0.18, 0.02, 0.002), 0.201, 0.12, -0.2 + i * 0.05))]), 'black', [bx, by - 0.12, 0], [0, 0, 0], { sp: [0, -0.24, 0] });
  add('battery', 'batLid', () => merge([rbox(0.41, 0.022, 0.51, 0.01, 3), at(rbox(0.3, 0.01, 0.4, 0.005), 0, 0.013)]), 'black', [bx, by + 0.135, 0], [0, 0, 0], { ex: [0, 0.5, 0], sp: [0, 0.42, 0] });
  add('battery', 'batBadge', () => rbox(0.2, 0.004, 0.06, 0.002), 'lime', [bx, by + 0.155, 0.08], [0, 0, 0], { ex: [0, 0.56, 0], sp: [0, 0.46, 0] });
  for (let i = 0; i < 16; i++) {
    const cx = bx + (i % 2 ? 0.092 : -0.092), cz = -0.203 + Math.floor(i / 2) * 0.058;
    const fan = (Math.floor(i / 2) - 3.5) * 0.05;
    add('battery', 'cell', () => rbox(0.174, 0.19, 0.052, 0.005), 'cell', [cx, by, cz], [0, 0, 0], { ex: [(i % 2 ? 1 : -1) * 0.05, 0.14, fan], sp: [(i % 2 ? 1 : -1) * 0.02, 0, fan * 0.32] });
    add('battery', 'cellTop', () => rbox(0.172, 0.006, 0.05, 0.002), 'blue', [cx, by + 0.098, cz], [0, 0, 0], { ex: [(i % 2 ? 1 : -1) * 0.05, 0.17, fan], sp: [(i % 2 ? 1 : -1) * 0.02, 0.02, fan * 0.32] });
    for (const t of [-0.05, 0.05]) add('battery', 'stud', () => cyl(0.008, 0.008, 0.014, 16), t < 0 ? 'alu' : 'copper', [cx + t, by + 0.107, cz], [0, 0, 0], { ex: [(i % 2 ? 1 : -1) * 0.05, 0.2, fan], sp: [(i % 2 ? 1 : -1) * 0.02, 0.05, fan * 0.32] });
  }
  for (let i = 0; i < 15; i++) {
    const row = i % 2 ? 1 : -1, k = Math.floor(i / 2);
    add('battery', 'busbar', () => merge([rbox(0.022, 0.003, 0.07, 0.001), at(cyl(0.009, 0.009, 0.004, 16), 0, 0.002, 0.026), at(cyl(0.009, 0.009, 0.004, 16), 0, 0.002, -0.026)]), 'copper', [bx + row * 0.092 + (k % 2 ? 0.05 : -0.05), by + 0.117, -0.174 + k * 0.05], [0, 0, 0], { ex: [row * 0.05, 0.27, 0], sp: [row * 0.02, 0.11, (k - 3.5) * 0.012] });
  }
  add('battery', 'bms', () => rbox(0.13, 0.006, 0.32, 0.002), 'pcb', [bx, by + 0.123, 0], [0, 0, 0], { ex: [0, 0.38, 0], sp: [0, 0.24, 0] });
  for (let i = 0; i < 14; i++) add('battery', i % 3 ? 'chip' : 'chipBig', () => (i % 3 ? rbox(0.016, 0.007, 0.022, 0.001) : rbox(0.034, 0.01, 0.034, 0.002)), i % 5 === 2 ? 'gold' : 'dark', [bx - 0.035 + (i % 2) * 0.07, by + 0.131, -0.14 + i * 0.021], [0, 0, 0], { ex: [0, 0.41, 0], sp: [0, 0.27, 0] });
  both((s) => {
    add('battery', 'terminal', () => merge([cyl(0.016, 0.018, 0.03, 24), at(cyl(0.024, 0.024, 0.006, 6), 0, 0.01)]), s > 0 ? 'red' : 'dark', [bx + 0.12, by + 0.16, s * 0.18], [0, 0, 0], { ex: [0, 0.62, 0], sp: [0, 0.5, 0] });
    add('battery', 'handle', () => tube([[-0.07, 0, 0], [-0.06, 0.035, 0], [0.06, 0.035, 0], [0.07, 0, 0]], 0.007, 24), 'rubber', [bx, by + 0.05, s * 0.256], [s * 1.2, 0, 0], { ex: [0, 0.1, s * 0.25], sp: [0, -0.1, s * 0.1] });
    for (const x of [-0.18, 0, 0.18]) bolt('battery', [bx + x, by + 0.15, s * 0.235], 'y', 0.62, 0.8, 0.52);
  });

  // ───────────── Motorisation arrière ─────────────
  const mx = -0.74, my = 0.27;
  add('motor', 'motorBody', () => { const f = Array.from({ length: 30 }, (_, i) => at(new THREE.BoxGeometry(0.012, 0.23, 0.004), 0, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationY((i / 30) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(0.108, 0, 0)))); return merge([cyl(0.105, 0.105, 0.24, 48), ...f]); }, 'alu', [mx - 0.02, my + 0.03, -0.17], [Math.PI / 2, 0, 0], { ex: [0, 0, -0.32], sp: [0, 0, -0.1] });
  add('motor', 'motorCap', () => merge([cyl(0.112, 0.112, 0.018, 48), at(cyl(0.05, 0.06, 0.03, 32), 0, 0.02)]), 'dark', [mx - 0.02, my + 0.03, -0.3], [-Math.PI / 2, 0, 0], { ex: [0, 0, -0.55], sp: [0, 0, -0.28] });
  add('motor', 'rotor', () => merge([cyl(0.07, 0.07, 0.18, 40), at(cyl(0.012, 0.012, 0.34, 16)), ...Array.from({ length: 16 }, (_, i) => at(new THREE.BoxGeometry(0.004, 0.17, 0.012), 0).applyMatrix4(new THREE.Matrix4().makeRotationY((i / 16) * Math.PI * 2).multiply(new THREE.Matrix4().makeTranslation(0.071, 0, 0))))]), 'copper', [mx - 0.02, my + 0.03, -0.17], [Math.PI / 2, 0, 0], { ex: [0, 0.3, -0.32], sp: [0, 0.29, -0.1] });
  for (let i = 0; i < 3; i++) add('motor', 'phase', () => merge([cyl(0.009, 0.009, 0.03, 16), at(cyl(0.015, 0.015, 0.008, 6), 0, -0.004)]), 'copper', [mx + 0.03 - i * 0.045, my + 0.15, -0.22], [0, 0, 0], { ex: [0, 0.14, -0.32], sp: [0, 0.08, -0.1] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; bolt('motor', [mx - 0.02 + Math.cos(a) * 0.095, my + 0.03 + Math.sin(a) * 0.095, -0.31], '-z', 0.72, 0.8, 0.38); }
  add('motor', 'diff', () => merge([at(cyl(0.085, 0.1, 0.11, 40)), at(cyl(0.12, 0.12, 0.014, 40), 0, 0.045), at(cyl(0.05, 0.05, 0.16, 32))]), 'steel', [mx, my, 0.03], [Math.PI / 2, 0, 0], { ex: [0.1, 0, 0.05], sp: [0, 0, 0.16] });
  [[0.075, 30, 0.018], [0.042, 17, 0.026], [0.028, 12, 0.034]].forEach(([r, t, d], i) => add('motor', `gear${i}`, () => gear(r, t, d), 'gold', [mx + 0.04 - i * 0.06, my + 0.02, 0.01 + i * 0.02], [0, 0, 0], { ex: [0.28 - i * 0.18, 0.3 + i * 0.05, 0.05], sp: [0.1 - i * 0.1, 0.27, 0.13] }));
  both((s) => {
    add('motor', 'axleTube', () => cyl(0.032, 0.032, 0.26, 28), 'satin', [mx, my, s * 0.27], [Math.PI / 2, 0, 0], { ex: [0, 0, s * 0.2], sp: [0, 0, s * 0.2 + 0.06] });
    add('motor', 'halfShaft', () => merge([cyl(0.013, 0.013, 0.42, 20), at(cyl(0.045, 0.045, 0.01, 32), 0, 0.2)]), 'steel', [mx, my, s * 0.24], [s * Math.PI / 2, 0, 0], { ex: [0, -0.18, s * 0.32], sp: [0, -0.2, s * 0.24 + 0.04] });
    add('motor', 'seal', () => new THREE.TorusGeometry(0.036, 0.007, 12, 40), 'rubber', [mx, my, s * 0.4], [0, 0, 0], { ex: [0, 0, s * 0.3], sp: [0, 0, s * 0.26 + 0.05] });
  });

  // ───────────── Électronique de puissance ─────────────
  const px = -0.92, py = 0.5, pz = -0.2;
  add('power', 'ctrlBase', () => merge([rbox(0.2, 0.022, 0.16, 0.004), ...Array.from({ length: 13 }, (_, i) => at(new THREE.BoxGeometry(0.004, 0.034, 0.155), -0.09 + i * 0.015, -0.026))]), 'alu', [px, py, pz], [0, 0, 0], { sp: [0, -0.1, 0] });
  add('power', 'ctrlPcb', () => rbox(0.17, 0.004, 0.13, 0.002), 'pcb', [px, py + 0.02, pz], [0, 0, 0], { ex: [0, 0.12, 0], sp: [0, 0, 0] });
  for (let i = 0; i < 12; i++) add('power', 'mosfet', () => merge([rbox(0.016, 0.014, 0.006, 0.001), at(rbox(0.014, 0.008, 0.002, 0.0005), 0, 0.01)]), 'dark', [px - 0.066 + (i % 6) * 0.026, py + 0.03, pz + (i < 6 ? -0.045 : 0.045)], [0, 0, 0], { ex: [0, 0.16, 0], sp: [0, 0.03, 0] });
  for (let i = 0; i < 5; i++) add('power', 'capa', () => merge([cyl(0.011, 0.011, 0.03, 24), at(cyl(0.0095, 0.0095, 0.002, 24), 0, 0.016)]), 'blue', [px - 0.05 + i * 0.026, py + 0.036, pz], [0, 0, 0], { ex: [0, 0.22, 0], sp: [0, 0.07, 0] });
  add('power', 'ctrlCover', () => merge([rbox(0.2, 0.05, 0.16, 0.012, 3), at(rbox(0.1, 0.004, 0.05, 0.001), 0.02, 0.026)]), 'black', [px, py + 0.045, pz], [0, 0, 0], { ex: [0, 0.36, 0], sp: [0, 0.22, 0] });
  add('power', 'ctrlPlate', () => rbox(0.085, 0.003, 0.036, 0.001), 'lime', [px + 0.02, py + 0.074, pz], [0, 0, 0], { ex: [0, 0.38, 0], sp: [0, 0.24, 0] });
  for (let i = 0; i < 5; i++) add('power', 'lug', () => merge([rbox(0.022, 0.006, 0.034, 0.001), at(cyl(0.0075, 0.0075, 0.022, 6), 0, 0.01, -0.006)]), 'copper', [px - 0.076 + i * 0.038, py + 0.03, pz + 0.092], [0, 0, 0], { ex: [0, 0.14, 0.18], sp: [0, 0.02, 0.09] });
  both((s) => both((t) => bolt('power', [px + s * 0.088, py + 0.074, pz + t * 0.068], 'y', 0.52, 0.7, 0.31)));
  add('power', 'contactor', () => merge([cyl(0.034, 0.034, 0.07, 36), at(rbox(0.075, 0.03, 0.05, 0.006), 0, 0.045), at(cyl(0.008, 0.008, 0.03, 12), -0.025, 0.07), at(cyl(0.008, 0.008, 0.03, 12), 0.025, 0.07)]), 'steel', [px, py + 0.02, 0.0], [0, 0, 0], { ex: [0, 0.18, 0.2], sp: [-0.18, 0.05, 0.07] });
  add('power', 'coil', () => lathe([[0.02, -0.03], [0.042, -0.03], [0.042, 0.03], [0.02, 0.03]], 36), 'copper', [px, py + 0.01, 0.0], [0, 0, 0], { ex: [0, -0.02, 0.2], sp: [-0.18, -0.12, 0.07] });
  add('power', 'fuseBox', () => merge([rbox(0.13, 0.02, 0.06, 0.004), ...Array.from({ length: 8 }, (_, i) => at(rbox(0.003, 0.012, 0.05, 0.001), -0.056 + i * 0.016, 0.014))]), 'black', [px + 0.02, py, 0.13], [0, 0, 0], { ex: [0.05, 0.1, 0.35], sp: [0.2, -0.05, -0.12] });
  for (let i = 0; i < 7; i++) add('power', 'fuse', () => merge([rbox(0.009, 0.016, 0.028, 0.002), at(rbox(0.002, 0.012, 0.006, 0.0005), 0, -0.012, 0.007), at(rbox(0.002, 0.012, 0.006, 0.0005), 0, -0.012, -0.007)]), (['red', 'blue', 'gold', 'orange', 'lime', 'red', 'blue'] as MatId[])[i], [px - 0.028 + i * 0.016, py + 0.022, 0.13], [0, 0, 0], { ex: [0.05, 0.24, 0.35], sp: [0.2, 0.05, -0.12] });
  add('power', 'dcdc', () => merge([rbox(0.13, 0.05, 0.09, 0.006), ...Array.from({ length: 9 }, (_, i) => at(new THREE.BoxGeometry(0.004, 0.018, 0.088), -0.056 + i * 0.014, 0.034))]), 'alu', [px + 0.02, py - 0.09, 0.05], [0, 0, 0], { ex: [0.15, -0.1, 0.1], sp: [0.22, 0.24, -0.1] });
  for (let i = 0; i < 4; i++) add('power', 'relay', () => rbox(0.028, 0.032, 0.028, 0.003), i % 2 ? 'dark' : 'blue', [px - 0.05 + i * 0.034, py + 0.01, 0.2], [0, 0, 0], { ex: [0, 0.2, 0.4], sp: [-0.12, 0.2, -0.16] });

  // ───────────── Chargeur et prise ─────────────
  const cx = -0.95, cy = 0.45, cz = 0.34;
  add('charger', 'chgBody', () => merge([rbox(0.24, 0.075, 0.14, 0.01, 3), ...Array.from({ length: 11 }, (_, i) => at(new THREE.BoxGeometry(0.23, 0.02, 0.004), 0, 0.046, -0.058 + i * 0.0116))]), 'orange', [cx, cy, cz], [0, 0, 0], { sp: [0, 0.02, 0] });
  add('charger', 'chgEnd', () => rbox(0.012, 0.085, 0.15, 0.004), 'dark', [cx + 0.125, cy, cz], [0, 0, 0], { ex: [0.16, 0, 0], sp: [0.12, 0.02, 0] });
  add('charger', 'chgEnd', () => rbox(0.012, 0.085, 0.15, 0.004), 'dark', [cx - 0.125, cy, cz], [0, 0, 0], { ex: [-0.16, 0, 0], sp: [-0.12, 0.02, 0] });
  both((s) => add('charger', 'fan', () => merge([lathe([[0.027, -0.007], [0.031, -0.007], [0.031, 0.007], [0.027, 0.007]], 36), cyl(0.009, 0.009, 0.012, 20), ...Array.from({ length: 7 }, (_, i) => at(rbox(0.02, 0.0015, 0.012, 0.0005), 0.016, 0, 0, 0.6, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationY((i / 7) * Math.PI * 2)))]), 'black', [cx + 0.136, cy, cz + s * 0.036], [0, 0, -Math.PI / 2], { ex: [0.3, 0, s * 0.05], sp: [0.24, 0.02, s * 0.02] }));
  add('charger', 'chgPcb', () => rbox(0.2, 0.004, 0.11, 0.001), 'pcb', [cx, cy - 0.01, cz], [0, 0, 0], { ex: [0, -0.16, 0], sp: [0, -0.17, 0] });
  for (let i = 0; i < 6; i++) add('charger', 'capa', () => cyl(0.01, 0.01, 0.03, 20), 'dark', [cx - 0.07 + i * 0.028, cy + 0.007, cz + (i % 2 ? 0.03 : -0.03)], [0, 0, 0], { ex: [0, -0.14, 0], sp: [0, -0.145, 0] });
  add('charger', 'transfo', () => merge([rbox(0.05, 0.04, 0.04, 0.004), at(rbox(0.036, 0.046, 0.052, 0.006))]), 'copper', [cx + 0.06, cy + 0.014, cz], [0, 0, 0], { ex: [0, -0.13, 0], sp: [0, -0.13, 0] });
  add('charger', 'chgPlate', () => rbox(0.002, 0.03, 0.05, 0.0005), 'lime', [cx + 0.121, cy - 0.052, cz], [0, 0, 0], { ex: [0.05, 0, 0], sp: [0.01, 0.055, 0] });
  add('charger', 'plug', () => merge([cyl(0.034, 0.034, 0.05, 36), at(cyl(0.028, 0.02, 0.05, 28), 0, -0.05), at(cyl(0.039, 0.039, 0.012, 36), 0, 0.02), ...Array.from({ length: 5 }, (_, i) => at(cyl(0.0045, 0.0045, 0.02, 12), Math.cos((i / 5) * 6.283) * 0.018, 0.034, Math.sin((i / 5) * 6.283) * 0.018))]), 'black', [cx + 0.06, cy + 0.12, cz + 0.13], [0.9, 0, -0.5], { ex: [0.1, 0.2, 0.3], sp: [0.06, 0.12, 0.04] });
  add('charger', 'chgCable', () => tube([[-0.12, 0.02, 0], [-0.24, -0.03, 0.06], [-0.2, -0.1, 0.2], [0, -0.06, 0.26], [0.12, 0.06, 0.24], [0.09, 0.13, 0.16]], 0.009, 90), 'orange', [cx, cy, cz], [0, 0, 0], { ex: [0, 0.08, 0.18], sp: [0, 0.03, 0.02] });
  both((s) => both((t) => bolt('charger', [cx + s * 0.1, cy + 0.045, cz + t * 0.075], 'y', 0.2, 0.7, 0.16)));

  // ───────────── Roues, freins, suspension ─────────────
  const R = 0.268, W = 0.21;
  const r = rim(0.155, W);
  const wheel = (id: GroupId, x: number, s: 1 | -1) => {
    const f = s; // vers l'extérieur
    const flip: P3 = [0, s > 0 ? 0 : Math.PI, 0];
    const z = s * 0.49;
    add(id, 'tire', () => tire(R, W, 0.155), 'rubber', [x, R, z], flip, { ex: [0, 0, 0], sp: [0, 0, 0] });
    add(id, 'rimBarrel', () => r.barrel, 'dark', [x, R, z], flip, { ex: [0, 0, f * 0.24], sp: [0, 0, f * 0.24] });
    add(id, 'rimSpokes', () => r.spokes, 'alu', [x, R, z], flip, { ex: [0, 0, f * 0.33], sp: [0, 0, f * 0.36] });
    add(id, 'hubcap', () => at(merge([cyl(0.03, 0.034, 0.018, 32), at(cyl(0.02, 0.02, 0.005, 6), 0, 0.011)]), 0, 0, 0, Math.PI / 2), 'lime', [x, R, z + f * 0.082], flip, { ex: [0, 0, f * 0.5], sp: [0, 0, f * 0.54] });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; add(id, 'nut', () => at(merge([cyl(0.009, 0.009, 0.016, 6), at(cyl(0.012, 0.012, 0.004, 16), 0, -0.006)]), 0, 0, 0, Math.PI / 2), 'steel', [x + Math.cos(a) * 0.036, R + Math.sin(a) * 0.036, z + f * 0.066], flip, { ex: [0, 0, f * 0.44], sp: [0, 0, f * 0.47] }); }
    add(id, 'disc', () => { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.112, 0, 6.2832); const h = new THREE.Path(); h.absarc(0, 0, 0.05, 0, 6.2832, true); sh.holes.push(h); for (let i = 0; i < 18; i++) { const c = new THREE.Path(), a = (i / 18) * 6.2832, q = i % 2 ? 0.092 : 0.074; c.absarc(Math.cos(a) * q, Math.sin(a) * q, 0.0048, 0, 6.2832, true); sh.holes.push(c); } return ext(sh, 0.008, 0.001, 40); }, 'steel', [x, R, z - f * 0.05], flip, { ex: [0, 0, -f * 0.16], sp: [0, 0, -f * 0.2] });
    add(id, 'caliper', () => { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.128, -0.55, 0.55); sh.absarc(0, 0, 0.078, 0.55, -0.55, true); return ext(sh, 0.05, 0.006, 16); }, 'lime', [x, R, z - f * 0.05], [0, 0, 1.1], { ex: [0, 0.14, -f * 0.16], sp: [0.04, 0.1, -f * 0.2] });
    add(id, 'hub', () => at(merge([cyl(0.05, 0.05, 0.012, 32), at(cyl(0.028, 0.034, 0.05, 28), 0, -0.024), ...Array.from({ length: 5 }, (_, i) => at(cyl(0.005, 0.005, 0.04, 12), Math.cos((i / 5) * 6.283) * 0.036, 0.016, Math.sin((i / 5) * 6.283) * 0.036))]), 0, 0, 0, Math.PI / 2), 'steel', [x, R, z - f * 0.03], flip, { ex: [0, 0, -f * 0.26], sp: [0, 0, -f * 0.34] });
    add(id, 'bearing', () => at(merge([lathe([[0.03, -0.008], [0.036, -0.008], [0.036, 0.008], [0.03, 0.008]], 32), lathe([[0.018, -0.008], [0.023, -0.008], [0.023, 0.008], [0.018, 0.008]], 32), ...Array.from({ length: 9 }, (_, i) => at(new THREE.SphereGeometry(0.0045, 10, 8) as G, Math.cos((i / 9) * 6.283) * 0.0265, 0, Math.sin((i / 9) * 6.283) * 0.0265))]), 0, 0, 0, Math.PI / 2), 'steel', [x, R, z - f * 0.07], flip, { ex: [0, 0, -f * 0.36], sp: [0, 0, -f * 0.45] });
  };
  wheel('wheelFL', 0.8, -1); wheel('wheelFR', 0.8, 1); wheel('wheelRL', -0.74, -1); wheel('wheelRR', -0.74, 1);
  for (const x of [0.8, -0.74]) both((s) => {
    const z = s * 0.34;
    add('steer', 'spring', () => spring(0.034, 0.006, 0.2, 7), 'lime', [x + 0.02, 0.45, z], [s * 0.22, 0, 0], { ex: [0, 0.25, s * 0.2] });
    add('steer', 'damper', () => merge([cyl(0.017, 0.017, 0.14, 24), at(cyl(0.007, 0.007, 0.12, 12), 0, 0.11), at(cyl(0.026, 0.026, 0.008, 24), 0, 0.1)]), 'dark', [x + 0.02, 0.42, z], [s * 0.22, 0, 0], { ex: [0, 0.1, s * 0.36] });
    if (x > 0) {
      const arm = () => merge([tube([[0.1, 0, 0], [0.04, 0, 0.1], [0, 0, 0.17]], 0.011, 20), tube([[-0.1, 0, 0], [-0.04, 0, 0.1], [0, 0, 0.17]], 0.011, 20)]);
      add('steer', 'arm', arm, 'satin', [x, 0.25, s * 0.22], [0, s > 0 ? 0 : Math.PI, 0], { ex: [0.1, -0.12, s * 0.2] });
      add('steer', 'arm', arm, 'satin', [x, 0.34, s * 0.22], [0, s > 0 ? 0 : Math.PI, 0], { ex: [0.1, 0.08, s * 0.2] });
      add('steer', 'tierod', () => merge([cyl(0.008, 0.008, 0.22, 14), at(new THREE.SphereGeometry(0.014, 16, 12) as G, 0, 0.11)]), 'steel', [x + 0.1, 0.29, s * 0.22], [s * Math.PI / 2, 0, 0], { ex: [0.3, 0, s * 0.12] });
    }
  });
  add('steer', 'rack', () => merge([cyl(0.02, 0.02, 0.24, 24), at(cyl(0.03, 0.03, 0.05, 24), 0, -0.05)]), 'alu', [0.9, 0.29, 0], [Math.PI / 2, 0, 0], { ex: [0.3, 0.05, 0] });

  // ───────────── Carrosserie ─────────────
  add('body', 'cowl', () => loft([{ x: 0.42, w: 0.5, top: 0.93, bot: 0.42, n: 6 }, { x: 0.52, w: 0.53, top: 0.925, bot: 0.47, n: 6 }, { x: 0.64, w: 0.555, top: 0.9, bot: 0.565, n: 6 }, { x: 0.8, w: 0.565, top: 0.855, bot: 0.61, n: 6 }, { x: 0.95, w: 0.555, top: 0.8, bot: 0.58, n: 6 }, { x: 1.08, w: 0.51, top: 0.735, bot: 0.49, n: 6 }, { x: 1.17, w: 0.42, top: 0.685, bot: 0.44, n: 6 }, { x: 1.2, w: 0.37, top: 0.655, bot: 0.45, n: 6 }], 72, 56), 'paint', [0, 0, 0], [0, 0, 0], { ex: [0.5, 0.25, 0] });
  add('body', 'rear', () => loft([{ x: -1.12, w: 0.47, top: 0.63, bot: 0.45 }, { x: -1.06, w: 0.51, top: 0.665, bot: 0.47 }, { x: -0.94, w: 0.54, top: 0.68, bot: 0.55 }, { x: -0.74, w: 0.55, top: 0.685, bot: 0.59 }, { x: -0.55, w: 0.545, top: 0.68, bot: 0.55 }, { x: -0.44, w: 0.535, top: 0.675, bot: 0.42 }, { x: -0.3, w: 0.525, top: 0.665, bot: 0.375 }, { x: -0.21, w: 0.5, top: 0.65, bot: 0.375 }], 72, 56), 'paint', [0, 0, 0], [0, 0, 0], { ex: [-0.1, 0.15, 0] });
  add('body', 'grille', () => { const g = ext(smoothShape([[-0.29, 0.1], [0.29, 0.1], [0.2, -0.13], [-0.2, -0.13]], 0.12), 0.03, 0.006); const m: G[] = [g]; for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.push(at(rbox(0.17 - i * 0.012, 0.011, 0.014, 0.003), s * 0.085, 0.078 - i * 0.036, 0.02, 0, 0, s * 0.3)); return merge(m); }, 'black', [1.205, 0.565, 0], [0, Math.PI / 2, 0], { ex: [0.95, 0.05, 0] });
  add('body', 'badge', () => ext(shape([[-0.02, -0.022], [0.02, -0.022], [0.016, 0.022], [-0.016, 0.022]]), 0.008, 0.002), 'lime', [1.2, 0.71, 0], [0, Math.PI / 2, 0.35], { ex: [1.15, 0.2, 0] });
  add('body', 'bumper', () => rbox(0.13, 0.14, 0.52, 0.035, 4), 'black', [1.13, 0.37, 0], [0, 0, -0.12], { ex: [0.8, -0.35, 0] });
  add('body', 'skid', () => rbox(0.3, 0.012, 0.42, 0.004), 'alu', [1.0, 0.285, 0], [0, 0, 0.12], { ex: [0.75, -0.55, 0] });
  both((s) => {
    for (const x of [0.8, -0.74]) add('body', 'liner', () => { const sh = new THREE.Shape(); sh.absarc(0, 0, 0.325, 0.12, Math.PI - 0.12); sh.absarc(0, 0, 0.308, Math.PI - 0.12, 0.12, true); return ext(sh, 0.24, 0.004, 40); }, 'black', [x, R, s * 0.45], [0, 0, 0], { ex: [x > 0 ? 0.4 : -0.2, 0.05, s * 0.42] });
    add('body', 'legTrim', () => ext(smoothShape([[0, 0], [0.09, 0], [0.13, 0.34], [0.11, 0.55], [0.05, 0.55], [0.045, 0.3]], 0.3), 0.045, 0.01), 'black', [0.37, 0.37, s * 0.515], [0, 0, 0], { ex: [0.15, 0.2, s * 0.35] });
    add('body', 'reflector', () => rbox(0.004, 0.028, 0.07, 0.002), 'red', [-1.13, 0.5, s * 0.36], [0, 0, 0], { ex: [-0.5, 0, s * 0.2] });
    for (const x of [-0.95, -0.5]) bolt('body', [x, 0.675, s * 0.44], 'y', 0.42, 0.8);
    for (const x of [0.62, 0.96]) bolt('body', [x, 0.6, s * 0.5], '-y', 0.3, 0.8);
    // lignes de capot
    add('body', 'seam', () => tube([[0.5, 0.958, 0.4], [0.7, 0.925, 0.37], [0.9, 0.862, 0.32], [1.06, 0.79, 0.25], [1.16, 0.735, 0.19]], 0.0042, 48, 8), 'dark', [0, 0, 0], [0, 0, 0], { ex: [0.5, 0.25, 0], s: [1, 1, s] });
  });

  // ───────────── Poste de conduite ─────────────
  add('cockpit', 'dash', () => ext(smoothShape([[-0.07, -0.09], [0.1, -0.1], [0.12, 0.05], [0.03, 0.075], [-0.06, 0.03]], 0.3), 0.98, 0.012), 'black', [0.42, 0.93, 0], [0, 0, 0], { ex: [0, -0.1, 0], sp: [0.02, -0.17, 0] });
  add('cockpit', 'column', () => merge([cyl(0.022, 0.028, 0.32, 28), at(rbox(0.07, 0.08, 0.07, 0.014), 0, 0.09)]), 'black', [0.3, 0.99, -0.25], [0, 0, 0.75], { ex: [0, 0.05, 0], sp: [0, 0, 0] });
  add('cockpit', 'wheel', () => { const m: G[] = [at(new THREE.TorusGeometry(0.17, 0.0155, 18, 72) as G, 0, 0, 0, Math.PI / 2)]; for (const a of [0.0, 2.35, 3.93]) m.push(at(rbox(0.15, 0.012, 0.03, 0.005), 0.085, -0.012, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(a + Math.PI / 2 + 0.785))); m.push(at(cyl(0.045, 0.055, 0.035, 36), 0, -0.012)); return merge(m); }, 'rubber', [0.185, 1.105, -0.25], [0, 0, 0.75], { ex: [-0.15, 0.3, 0], sp: [-0.09, 0.09, 0] });
  add('cockpit', 'horn', () => cyl(0.026, 0.028, 0.012, 32), 'lime', [0.172, 1.119, -0.25], [0, 0, 0.75], { ex: [-0.25, 0.4, 0], sp: [-0.17, 0.17, 0] });
  add('cockpit', 'dispCase', () => rbox(0.03, 0.12, 0.2, 0.012, 3), 'dark', [0.36, 1.04, 0.02], [0, 0, 0.35], { ex: [0, 0.35, 0.1], sp: [0.02, 0.1, 0.1] });
  add('cockpit', 'dispPcb', () => rbox(0.004, 0.095, 0.17, 0.001), 'pcb', [0.352, 1.043, 0.02], [0, 0, 0.35], { ex: [-0.09, 0.38, 0.1], sp: [-0.045, 0.125, 0.1] });
  add('cockpit', 'dispScreen', () => { const g = new THREE.PlaneGeometry(0.182, 0.102); g.rotateY(-Math.PI / 2); return g as G; }, 'screen', [0.344, 1.046, 0.02], [0, 0, 0.35], { ex: [-0.2, 0.42, 0.1], sp: [-0.12, 0.155, 0.1] });
  add('cockpit', 'dispGlass', () => rbox(0.003, 0.108, 0.188, 0.0015), 'glass', [0.341, 1.047, 0.02], [0, 0, 0.35], { ex: [-0.3, 0.46, 0.1], sp: [-0.18, 0.18, 0.1] });
  add('cockpit', 'key', () => merge([cyl(0.017, 0.017, 0.018, 28), at(rbox(0.004, 0.03, 0.018, 0.001), 0, 0.022)]), 'steel', [0.35, 0.965, 0.2], [0, 0, 1.3], { ex: [-0.2, 0.2, 0.2], sp: [-0.12, 0.02, 0.06] });
  for (let i = 0; i < 4; i++) add('cockpit', 'btn', () => merge([rbox(0.022, 0.012, 0.03, 0.004), at(rbox(0.012, 0.004, 0.004, 0.001), 0, 0.007)]), i === 0 ? 'red' : i === 3 ? 'lime' : 'dark', [0.35, 0.965, 0.27 + i * 0.045], [0, 0, 1.3], { ex: [-0.2, 0.15 + i * 0.03, 0.25], sp: [-0.1, 0.02, 0.05 + i * 0.012] });
  ['pedalA', 'pedalB'].forEach((k, i) => add('cockpit', k, () => merge([ext(shape([[-0.035, -0.055], [0.035, -0.055], [0.03, 0.055], [-0.03, 0.055]]), 0.012, 0.003), at(rbox(0.012, 0.12, 0.012, 0.003), 0, 0.09, 0.02, -0.4), ...Array.from({ length: 4 }, (_, j) => at(rbox(0.05, 0.005, 0.005, 0.001), 0, -0.036 + j * 0.022, -0.007))]), 'alu', [0.47, 0.47, -0.2 - i * 0.12], [0, Math.PI / 2, -0.5], { ex: [-0.1, -0.35, 0], sp: [-0.02, 0.14, 0.02 - i * 0.05] }));
  add('cockpit', 'lever', () => merge([cyl(0.006, 0.006, 0.12, 12), at(new THREE.SphereGeometry(0.018, 24, 18) as G, 0, 0.066)]), 'dark', [0.3, 1.0, -0.13], [0.9, 0, 0.5], { ex: [-0.1, 0.25, 0.1], sp: [-0.04, 0.06, 0.05] });

  // ───────────── Éclairage ─────────────
  both((s) => {
    const hx = 1.112, hy = 0.655, hz = s * 0.42, ry = Math.PI / 2 - s * 0.72;
    const hs = (): THREE.Shape => smoothShape([[-0.13, 0.02], [-0.02, 0.055], [0.12, 0.05], [0.13, 0.015], [0.03, -0.045], [-0.09, -0.03]], 0.25);
    const d = (k: number): P3 => [0.16 * k, 0.02 * k, s * 0.12 * k];
    const key = s > 0 ? 'R' : 'L';
    const mk = (f: () => G) => () => { const g = f(); if (s < 0) { g.scale(-1, 1, 1); const i = g.index; if (i) { const a = i.array as any; for (let k = 0; k < a.length; k += 3) { const t = a[k]; a[k] = a[k + 2]; a[k + 2] = t; } } else { const p = g.attributes.position.array as Float32Array; for (let k = 0; k < p.length; k += 9) for (let c = 0; c < 3; c++) { const t = p[k + c]; p[k + c] = p[k + 6 + c]; p[k + 6 + c] = t; } } g.computeVertexNormals(); } return g; };
    add('light', 'hlCase' + key, mk(() => ext(hs(), 0.07, 0.006)), 'black', [hx, hy, hz], [0, ry, 0], { ex: d(1), sp: [-0.02, 0, s * 0.02] });
    add('light', 'hlRefl' + key, mk(() => ext(hs(), 0.012, 0.004)), 'mirror', [hx + 0.024, hy, hz + s * 0.017], [0, ry, 0], { ex: d(2.2), sp: [0.05, 0, s * 0.04] });
    for (let i = 0; i < 3; i++) add('light', 'hlLed', () => at(merge([cyl(0.019, 0.013, 0.016, 28), at(new THREE.SphereGeometry(0.013, 20, 12) as G, 0, 0.008)]), 0, 0, 0, Math.PI / 2), 'led', [hx + 0.036 - i * 0.03, hy + 0.012 - (1 - i) * 0.006, hz + s * (0.014 + (i - 1) * 0.05 + 0.012)], [0, ry, 0], { ex: d(3.2), sp: [0.12, 0, s * 0.065] });
    add('light', 'hlLens' + key, mk(() => ext(hs(), 0.012, 0.005)), 'lens', [hx + 0.046, hy, hz + s * 0.033], [0, ry, 0], { ex: d(4.6), sp: [0.22, 0, s * 0.1] });
    add('light', 'drl', () => rbox(0.014, 0.21, 0.02, 0.005), 'led', [1.215, 0.565, s * 0.265], [s * 0.42, 0, 0], { ex: [0.45, 0, s * 0.06], sp: [0.14, 0, s * 0.02] });
    add('light', 'tail', () => rbox(0.022, 0.075, 0.1, 0.01, 3), 'black', [-1.11, 0.585, s * 0.38], [0, 0, 0], { ex: [-1.6, 0.2, 0], sp: [2.0, -0.28, -s * 0.12] });
    add('light', 'tailLens', () => rbox(0.012, 0.062, 0.086, 0.005, 3), 'red', [-1.124, 0.585, s * 0.38], [0, 0, 0], { ex: [-1.75, 0.2, 0], sp: [2.12, -0.28, -s * 0.12] });
    add('light', 'barFoot', () => merge([rbox(0.03, 0.05, 0.012, 0.003), at(rbox(0.05, 0.008, 0.03, 0.002), 0, -0.026)]), 'steel', [0.5, 1.81, s * 0.3], [0, 0, 0], { ex: [-0.05, 0.4, 0], sp: [0.4, -0.96, 0] });
    bolt('light', [0.5, 1.83, s * 0.31], s > 0 ? 'z' : '-z', 0.3, 0.8, 0.1);
  });
  // la vis de la rampe suit la rampe en gros plan
  parts.filter((p) => p.grp === 'light' && p.geo === 'bolt').forEach((p) => { p.sp.add(new THREE.Vector3(0.4, -0.96, 0)); p.ex.add(new THREE.Vector3(-0.05, 0.4, 0)); });
  add('light', 'barCase', () => merge([rbox(0.055, 0.06, 0.66, 0.012, 3), ...Array.from({ length: 22 }, (_, i) => at(new THREE.BoxGeometry(0.03, 0.05, 0.004), -0.035, 0, -0.305 + i * 0.029))]), 'black', [0.53, 1.845, 0], [0, 0, 0], { ex: [0, 0.45, 0], sp: [0.4, -0.96, 0] });
  for (let i = 0; i < 12; i++) add('light', 'barLed', () => merge([at(cyl(0.02, 0.012, 0.014, 24), 0, 0, 0, 0, 0, -Math.PI / 2)]), 'led', [0.56, 1.845, -0.286 + i * 0.052], [0, 0, 0], { ex: [0.12, 0.45, 0], sp: [0.5, -0.96, 0] });
  add('light', 'barLens', () => rbox(0.006, 0.052, 0.645, 0.002), 'lens', [0.569, 1.845, 0], [0, 0, 0], { ex: [0.26, 0.45, 0], sp: [0.6, -0.96, 0] });

  // ───────────── Sellerie ─────────────
  both((s) => {
    const z = s * 0.245;
    add('seat', 'cushion', () => { const g = rbox(0.47, 0.13, 0.485, 0.055, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) - 0.018 * Math.cos((p.getZ(i) / 0.24) * 1.4) + 0.012 * Math.sin(p.getX(i) * 5)); return soften(g); }, 'leather', [-0.43, 0.775, z], [0, 0, 0.05], { ex: [0.1, 0, s * 0.12], sp: [0.06, 0.02, s * 0.05] });
    add('seat', 'back', () => { const g = ext(smoothShape([[-0.235, -0.21], [0.235, -0.21], [0.24, 0.08], [0.15, 0.225], [-0.15, 0.225], [-0.24, 0.08]], 0.35), 0.11, 0.035, 10); const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0) p.setZ(i, p.getZ(i) - 0.03 * Math.cos((p.getX(i) / 0.24) * 1.35)); return soften(g); }, 'leather', [-0.715, 1.09, z], [0, Math.PI / 2, 0], { ex: [-0.15, 0.35, s * 0.12], sp: [-0.05, 0.06, s * 0.05] });
    add('seat', 'backShell', () => ext(smoothShape([[-0.22, -0.2], [0.22, -0.2], [0.225, 0.08], [0.14, 0.21], [-0.14, 0.21], [-0.225, 0.08]], 0.35), 0.016, 0.005), 'black', [-0.785, 1.08, z], [0, Math.PI / 2, 0], { ex: [-0.4, 0.35, s * 0.12], sp: [-0.2, 0.06, s * 0.05] });
    add('seat', 'piping', () => tube([[-0.2, 0, -0.2], [0, 0, -0.215], [0.2, 0, -0.2], [0.215, 0, 0], [0.2, 0, 0.2], [0, 0, 0.215], [-0.2, 0, 0.2], [-0.21, 0, 0]], 0.004, 90, 8, true), 'lime', [-0.43, 0.838, z], [0, 0, 0.05], { ex: [0.1, 0.12, s * 0.12], sp: [0.06, 0.12, s * 0.05] });
    add('seat', 'armLoop', () => tube([[0.13, -0.1, 0], [0.1, 0.09, 0], [-0.02, 0.17, 0], [-0.13, 0.14, 0], [-0.16, 0, 0], [-0.13, -0.1, 0]], 0.018, 70, 14, true), 'black', [-0.45, 0.88, s * 0.535], [0, 0, 0], { ex: [0, 0, s * 0.35], sp: [0, 0.02, s * 0.14] });
    add('seat', 'seatRail', () => rbox(0.4, 0.022, 0.03, 0.004), 'steel', [-0.44, 0.7, z], [0, 0, 0], { ex: [0, -0.1, s * 0.12], sp: [0.05, -0.1, s * 0.05] });
    add('seat', 'buckle', () => merge([rbox(0.03, 0.06, 0.02, 0.005), at(rbox(0.02, 0.012, 0.022, 0.003), 0, 0.028)]), 'red', [-0.58, 0.87, s * 0.03], [0.1 * s, 0, 0.3], { ex: [0, 0.35, 0], sp: [0.04, 0.24, s * 0.02] });
    for (const x of [-0.6, -0.28]) bolt('seat', [x, 0.69, z], '-y', 0.24, 1, 0.2);
  });
  add('seat', 'seatBase', () => rbox(0.44, 0.03, 0.98, 0.008), 'black', [-0.45, 0.715, 0], [0, 0, 0], { ex: [0, -0.2, 0], sp: [0.03, -0.16, 0] });

  // ───────────── Pavillon, montants, pare-brise, rétroviseurs ─────────────
  add('roof', 'roof', () => { const g = loft([{ x: -1.0, w: 0.5, top: 1.77, bot: 1.735, n: 9 }, { x: -0.9, w: 0.57, top: 1.795, bot: 1.735, n: 9 }, { x: -0.2, w: 0.585, top: 1.81, bot: 1.745, n: 9 }, { x: 0.45, w: 0.57, top: 1.795, bot: 1.735, n: 9 }, { x: 0.56, w: 0.5, top: 1.765, bot: 1.73, n: 9 }], 88, 40); return g; }, 'beige', [0, 0, 0], [0, 0, 0], { ex: [0, 0.22, 0] });
  for (let i = 0; i < 6; i++) add('roof', 'rib', () => rbox(0.022, 0.03, 1.0, 0.006), 'beige', [-0.82 + i * 0.24, 1.735, 0], [0, 0, 0], { ex: [0, 0.12, 0] });
  both((s) => {
    add('roof', 'pillarF', () => tube([[0.24, -0.82, 0], [0.2, -0.68, 0], [0.06, -0.12, 0], [-0.02, 0, 0], [-0.2, 0.015, 0], [-0.45, 0.01, 0]], 0.0185, 70, 14), 'black', [0.36, 1.71, s * 0.485], [0, 0, 0], { ex: [0.35, -0.4, s * 0.3] });
    add('roof', 'pillarR', () => tube([[0.1, -0.98, 0], [0.06, -0.86, 0], [-0.08, -0.3, 0], [-0.06, -0.06, 0], [0.06, 0, 0], [0.3, 0.005, 0]], 0.0185, 70, 14), 'black', [-0.87, 1.71, s * 0.485], [0, 0, 0], { ex: [-0.35, -0.4, s * 0.3] });
    for (const x of [-0.75, -0.45, 0.0, 0.25]) bolt('roof', [x, 1.8, s * 0.485], 'y', 0.55);
    add('glass', 'mirArm', () => tube([[0, 0, 0], [0.01, 0.02, 0.05], [0, 0.04, 0.1]], 0.009, 18), 'black', [0.47, 1.17, s * 0.5], [0, s > 0 ? 0 : Math.PI, 0], { ex: [-0.2, 0, s * 0.4] });
    add('glass', 'mirCase', () => rbox(0.05, 0.17, 0.12, 0.022, 4), 'black', [0.47, 1.26, s * 0.645], [0, s * 0.15, 0], { ex: [-0.2, 0.05, s * 0.55] });
    add('glass', 'mirGlass', () => rbox(0.004, 0.145, 0.098, 0.0018, 3), 'mirror', [0.443, 1.26, s * 0.641], [0, s * 0.15, 0], { ex: [-0.45, 0.05, s * 0.55] });
    for (const y of [0.16, 0.62]) add('glass', 'clip', () => rbox(0.03, 0.03, 0.04, 0.006), 'rubber', [0.585 - y * 0.235, 0.92 + y, s * 0.455], [0, 0, 0.23], { ex: [0.35, 0.1, s * 0.3] });
  });
  const ws = Math.atan2(0.2, 0.8);
  add('glass', 'shield', () => { const s = new THREE.Shape(); const w = 0.455, h = 0.385, q = 0.05; s.moveTo(-w + q, -h); s.lineTo(w - q, -h); s.quadraticCurveTo(w, -h, w, -h + q); s.lineTo(w * 0.97, h - q); s.quadraticCurveTo(w * 0.97, h, w * 0.97 - q, h); s.lineTo(-w * 0.97 + q, h); s.quadraticCurveTo(-w * 0.97, h, -w * 0.97, h - q); s.lineTo(-w, -h + q); s.quadraticCurveTo(-w, -h, -w + q, -h); return at(ext(s, 0.006, 0.0015, 10), 0, 0, 0, 0, Math.PI / 2); }, 'glass', [0.49, 1.32, 0], [0, 0, ws], { ex: [0.3, 0.05, 0] });
  add('glass', 'shieldTrim', () => rbox(0.018, 0.02, 0.9, 0.006), 'rubber', [0.585, 0.94, 0], [0, 0, ws], { ex: [0.15, -0.15, 0] });
  add('glass', 'wiper', () => merge([rbox(0.008, 0.36, 0.01, 0.002), at(rbox(0.006, 0.34, 0.004, 0.001), 0.008), at(cyl(0.014, 0.014, 0.02, 20), 0, -0.18, 0, 0, 0, Math.PI / 2)]), 'dark', [0.565, 1.13, -0.1], [0.7, 0, ws], { ex: [0.6, -0.05, 0] });

  // ───────────── Benne ─────────────
  const ex0 = -1.02, ey = 0.72;
  add('bed', 'bedFloor', () => merge([rbox(0.46, 0.014, 0.98, 0.004), ...Array.from({ length: 11 }, (_, i) => at(rbox(0.44, 0.008, 0.016, 0.003), 0, 0.009, -0.45 + i * 0.09))]), 'black', [ex0, ey, 0], [0, 0, 0], {});
  both((s) => {
    add('bed', 'bedSide', () => merge([rbox(0.46, 0.21, 0.016, 0.004), at(rbox(0.47, 0.022, 0.03, 0.006), 0, 0.1), at(rbox(0.38, 0.05, 0.022, 0.004), 0, -0.01)]), 'black', [ex0, ey + 0.11, s * 0.485], [0, 0, 0], { ex: [0, 0.08, s * 0.35] });
    add('bed', 'latch', () => merge([rbox(0.03, 0.04, 0.012, 0.003), at(cyl(0.005, 0.005, 0.06, 12), 0, 0.01, 0.01, 0, 0, 1.2)]), 'steel', [ex0 - 0.215, ey + 0.17, s * 0.505], [0, 0, 0], { ex: [-0.25, 0.2, s * 0.45] });
    add('bed', 'strut', () => merge([cyl(0.011, 0.011, 0.16, 18), at(cyl(0.005, 0.005, 0.14, 12), 0, 0.14)]), 'steel', [ex0 + 0.06, ey - 0.06, s * 0.3], [0, 0, 1.3], { ex: [0.1, -0.3, s * 0.1] });
    add('bed', 'hinge', () => merge([rbox(0.05, 0.006, 0.05, 0.002), at(cyl(0.008, 0.008, 0.055, 16), 0.025, 0.004, 0, Math.PI / 2)]), 'steel', [ex0 - 0.2, ey - 0.014, s * 0.32], [0, 0, 0], { ex: [-0.2, -0.22, s * 0.1] });
    for (const x of [-0.17, 0, 0.17]) bolt('bed', [ex0 + x, ey + 0.02, s * 0.496], s > 0 ? 'z' : '-z', 0.55);
  });
  add('bed', 'bedGate', () => merge([rbox(0.016, 0.21, 0.97, 0.004), at(rbox(0.03, 0.022, 0.98, 0.006), 0, 0.1), at(rbox(0.022, 0.06, 0.8, 0.004), 0, -0.01)]), 'black', [ex0 - 0.228, ey + 0.11, 0], [0, 0, 0], { ex: [-0.45, 0.08, 0] });
  add('bed', 'bedFront', () => merge([rbox(0.016, 0.21, 0.97, 0.004), at(rbox(0.03, 0.022, 0.98, 0.006), 0, 0.1)]), 'black', [ex0 + 0.228, ey + 0.11, 0], [0, 0, 0], { ex: [0.2, 0.3, 0] });

  // ───────────── Câblage ─────────────
  ([[[-0.35, 0.62, 0.18], [-0.6, 0.6, 0.12], [-0.85, 0.56, -0.1]], [[-0.35, 0.62, -0.18], [-0.6, 0.62, -0.2], [-0.84, 0.56, -0.14]], [[-0.9, 0.52, -0.12], [-0.84, 0.46, -0.24], [-0.74, 0.42, -0.22]], [[-0.96, 0.52, -0.12], [-0.94, 0.42, -0.28], [-0.79, 0.42, -0.22]]] as P3[][]).forEach((pts, i) =>
    add('cable', `hv${i}`, () => tube(pts, 0.011, 40), i === 1 ? 'dark' : 'orange', [0, 0, 0], [0, 0, 0], { ex: [-0.1 * i, 0.25 + i * 0.12, 0.2 - i * 0.12] }));
  ([[[0.4, 0.88, -0.3], [0.3, 0.5, -0.36], [-0.2, 0.34, -0.34], [-0.8, 0.45, -0.3]], [[0.45, 0.86, 0.3], [0.7, 0.75, 0.34], [1.0, 0.66, 0.33]], [[0.45, 0.86, -0.3], [0.7, 0.75, -0.34], [1.0, 0.66, -0.33]], [[-0.8, 0.45, 0.3], [-1.0, 0.5, 0.36], [-1.08, 0.58, 0.36]]] as P3[][]).forEach((pts, i) =>
    add('cable', `lv${i}`, () => tube(pts, 0.007, 50), i ? 'red' : 'dark', [0, 0, 0], [0, 0, 0], { ex: [0.1, 0.2 + i * 0.1, (i % 2 ? 1 : -1) * 0.25] }));

  // Centre et rayon de chaque ensemble, pour le cadrage des gros plans
  const centers = {} as Record<GroupId, THREE.Vector3>, radius = {} as Record<GroupId, number>;
  for (const id of Object.keys(EX) as GroupId[]) {
    const box = new THREE.Box3();
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const p of parts) if (p.grp === id) {
      const g = geos.get(p.geo)!;
      if (!g.boundingBox) g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(m.compose(v.copy(p.pos).add(p.sp), p.quat, p.scale)));
    }
    centers[id] = box.getCenter(new THREE.Vector3());
    radius[id] = box.getSize(new THREE.Vector3()).length() / 2;
  }
  return { parts, geos, centers, radius };
}
