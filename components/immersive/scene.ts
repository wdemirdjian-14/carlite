// Mise en scène temps réel : une fonction du défilement (t) et du temps. Aucune vidéo.
import * as THREE from 'three';
import { buildVehicle, type GroupId, type MatId, type Part } from './vehicle';
import { CHAPTERS, CHAPTERS_END, chapterWeight, clamp01, ease, END, smooth, span, T } from './timeline';

export type Immersive = {
  count: number;
  setTarget: (t: number) => void;
  jump: (t: number) => void;
  resize: () => void;
  frame: (now: number) => void;
  /** Position écran (px) des repères du chapitre. */
  labels: (chapter: number) => { x: number; y: number }[];
  time: () => number;
  setPointer: (x: number, y: number) => void;
  dispose: () => void;
};

const LIME = 0xb8f227;
/** Ajustement de cadrage par ensemble (les encombrements sont très différents). */
const ZOOM: Partial<Record<GroupId, number>> = { battery: 1.12, charger: 1.4, power: 1.25, motor: 1.35, wheelFR: 1.2, light: 1.2, cockpit: 1.3, seat: 1.2 };

function studioEnv(renderer: THREE.WebGLRenderer) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x0b1018, side: THREE.BackSide }));
  s.add(room);
  const panel = (w: number, h: number, p: [number, number, number], c: number, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...p);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(12, 4, [0, 11, 0], 0xffffff, 9);
  panel(3, 9, [11, 4, 5], 0xdfe9ff, 6);
  panel(2, 10, [-11, 3, 6], 0xffffff, 4);
  panel(9, 1.2, [0, 2, -12], 0xcfe0ff, 6);
  panel(1.2, 8, [8, 2, -9], LIME, 3.2);
  panel(10, 3, [0, -8, 4], 0x1a2436, 1.5);
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.03).texture;
  pm.dispose();
  return t;
}

function screenTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 288;
  const g = c.getContext('2d')!;
  g.fillStyle = '#05080f'; g.fillRect(0, 0, 512, 288);
  g.strokeStyle = '#1d2738'; g.lineWidth = 16; g.beginPath(); g.arc(160, 160, 96, 2.4, 7.0); g.stroke();
  g.strokeStyle = '#b8f227'; g.beginPath(); g.arc(160, 160, 96, 2.4, 5.1); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 92px system-ui,sans-serif'; g.fillText('32', 160, 186);
  g.fillStyle = '#8b96a8'; g.font = '600 24px system-ui,sans-serif'; g.fillText('km/h', 160, 222);
  g.textAlign = 'left'; g.fillText('BATTERIE', 300, 92);
  for (let i = 0; i < 8; i++) { g.fillStyle = i < 7 ? '#b8f227' : '#1d2738'; g.fillRect(300 + i * 22, 108, 15, 40); }
  g.fillStyle = '#fff'; g.font = '800 40px system-ui,sans-serif'; g.fillText('51,2 V', 300, 206);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(235,244,255,.55)'); r.addColorStop(0.5, 'rgba(200,220,255,.12)'); r.addColorStop(1, 'rgba(200,220,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createImmersive(canvas: HTMLCanvasElement, opts: { mobile: boolean; still?: boolean; onSlow?: () => void }): Immersive {
  const { mobile } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = !mobile;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2);

  const BG = new THREE.Color(0x070b14);
  const scene = new THREE.Scene();
  // Fond : dégradé de studio plein écran
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d')!; const r = g.createRadialGradient(128, 118, 8, 128, 128, 190);
    r.addColorStop(0, '#1b2740'); r.addColorStop(0.45, '#0e1526'); r.addColorStop(1, '#060911');
    g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; scene.background = tx;
  }
  scene.fog = new THREE.Fog(BG, 9, 19);
  const env = studioEnv(renderer);
  scene.environment = env;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 60);

  // ── Matériaux
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const screen = screenTexture();
  const mats: Record<MatId, THREE.Material> = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xf1f3f5, roughness: 0.34, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }),
    black: std({ color: 0x14171d, roughness: 0.55, metalness: 0.1 }),
    satin: std({ color: 0x232833, roughness: 0.42, metalness: 0.75 }),
    rubber: std({ color: 0x0f1115, roughness: 0.86, metalness: 0 }),
    alu: std({ color: 0xc9ced6, roughness: 0.27, metalness: 1 }),
    steel: std({ color: 0x9aa2ae, roughness: 0.3, metalness: 1 }),
    dark: std({ color: 0x2a2f39, roughness: 0.4, metalness: 0.65 }),
    copper: std({ color: 0xe08a4e, roughness: 0.24, metalness: 1 }),
    gold: std({ color: 0xe3b75a, roughness: 0.28, metalness: 1 }),
    leather: std({ color: 0xb87a2c, roughness: 0.52, metalness: 0 }),
    beige: std({ color: 0xcdb596, roughness: 0.62, metalness: 0, side: THREE.DoubleSide }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe4ee, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.6 }),
    lens: new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, roughness: 0.04, transparent: true, opacity: 0.3, depthWrite: false, envMapIntensity: 1.8 }),
    led: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    red: std({ color: 0xd3202c, roughness: 0.3, metalness: 0.05, emissive: 0x4a0308 }),
    lime: std({ color: LIME, roughness: 0.38, metalness: 0.1 }),
    orange: std({ color: 0xf2700f, roughness: 0.45, metalness: 0.05 }),
    pcb: std({ color: 0x0d6b3f, roughness: 0.45, metalness: 0.2 }),
    blue: std({ color: 0x2b6cf0, roughness: 0.38, metalness: 0.1 }),
    screen: new THREE.MeshBasicMaterial({ map: screen, toneMapped: false }),
    cell: std({ color: 0xaeb8c6, roughness: 0.3, metalness: 0.85 }),
    mirror: std({ color: 0xe6edf5, roughness: 0.06, metalness: 1 }),
  };

  // ── Pièces regroupées par géométrie + matière (InstancedMesh)
  const v = buildVehicle();
  const N = v.parts.length;
  const buckets = new Map<string, number[]>();
  v.parts.forEach((p, i) => { const k = `${p.geo}|${p.mat}`; (buckets.get(k) ?? buckets.set(k, []).get(k)!).push(i); });
  const root = new THREE.Group();
  scene.add(root);
  const slot: { mesh: THREE.InstancedMesh; i: number }[] = new Array(N);
  const meshes: THREE.InstancedMesh[] = [];
  buckets.forEach((ids, k) => {
    const [geo, mat] = k.split('|') as [string, MatId];
    const m = new THREE.InstancedMesh(v.geos.get(geo)!, mats[mat], ids.length);
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.castShadow = !['glass', 'lens', 'led'].includes(mat);
    m.receiveShadow = m.castShadow;
    if (mat === 'glass' || mat === 'lens') m.renderOrder = 5;
    ids.forEach((id, i) => { slot[id] = { mesh: m, i }; m.setColorAt(i, new THREE.Color(1, 1, 1)); });
    meshes.push(m);
    root.add(m);
  });

  // ── Données aléatoires stables par pièce
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const chapterOf = new Map<GroupId, number>(CHAPTERS.map((c, i) => [c.group, i]));
  const X = v.parts.map((p, i) => {
    const size = v.geos.get(p.geo)!.boundingSphere?.radius ?? (v.geos.get(p.geo)!.computeBoundingSphere(), v.geos.get(p.geo)!.boundingSphere!.radius);
    return {
      ch: chapterOf.get(p.grp) ?? -1,
      delay: rnd(),
      angle: (i * 2.399963) % (Math.PI * 2) + rnd() * 0.4,
      rad: 1.25 + Math.pow(rnd(), 0.8) * 3.3 + size * 0.6,
      depth: rnd(),
      axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(),
      spin: 0.25 + rnd() * 0.9,
      grow: size < 0.03 ? 4.2 : size < 0.07 ? 3 : size < 0.15 ? 2 : size < 0.3 ? 1.35 : 0.85,
      size,
    };
  });

  // ── Sol, lumières, halos
  const floorTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d')!; const r = g.createRadialGradient(256, 256, 0, 256, 256, 256);
    r.addColorStop(0, 'rgba(62,78,110,.95)'); r.addColorStop(0.3, 'rgba(34,45,70,.8)'); r.addColorStop(0.7, 'rgba(14,21,38,.35)'); r.addColorStop(1, 'rgba(14,21,38,0)');
    g.fillStyle = r; g.fillRect(0, 0, 512, 512); return new THREE.CanvasTexture(c);
  })();
  const floorMat = new THREE.MeshBasicMaterial({ map: floorTex, transparent: true, fog: false, depthWrite: false });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -2;
  scene.add(floor);
  const shadowMat = new THREE.ShadowMaterial({ color: 0x000208, opacity: 0.7 });
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(4, 48), shadowMat);
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.receiveShadow = true; shadow.renderOrder = -1;
  scene.add(shadow);
  // ombre de contact sous le véhicule (seule ombre sur mobile)
  const contactMat = new THREE.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(0,2,8,.95)'); r.addColorStop(0.6, 'rgba(0,2,8,.6)'); r.addColorStop(1, 'rgba(0,2,8,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })(), transparent: true, fog: false, depthWrite: false });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.75), contactMat);
  contact.rotation.x = -Math.PI / 2; contact.position.y = 0.001; contact.renderOrder = -1;
  scene.add(contact);
  const ringMat = new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.9, toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.02, 2.034, 128), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.004;
  scene.add(ring);

  const key = new THREE.SpotLight(0xffffff, 90, 16, 0.55, 0.7, 1.8);
  key.position.set(3.2, 5.6, 3.6); key.target.position.set(0, 0.6, 0);
  key.castShadow = !mobile; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.camera.near = 2; key.shadow.camera.far = 13;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight(0xd9ff7a, 1.5); rimL.position.set(-5, 2.4, -4); scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0x9cc4ff, 2.6); rimR.position.set(4, 3, -5); scene.add(rimR);
  const camLight = new THREE.PointLight(0xffffff, 0, 14, 1.4); scene.add(camLight);

  const glowTex = glowTexture();
  const glows: THREE.Sprite[] = [];
  for (const [y, z, s] of [[0.655, 0.44, 0.6], [0.655, -0.44, 0.6]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false }));
    sp.position.set(1.19, y, z); sp.scale.setScalar(s); scene.add(sp); glows.push(sp);
  }
  // Faisceau de lumière qui aspire les pièces à la fin
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: LIME, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, opacity: 0, fog: false }));
  scene.add(flash);

  // ── État
  let target = 0, t = 0, W = 1, H = 1, aspect = 1, start = -1, last = 0, slow = 0, frames = 0;
  let px = 0, py = 0, mx = 0, my = 0;
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), scl = new THREE.Vector3(), look = new THREE.Vector3();
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qg = new THREE.Quaternion(), col = new THREE.Color(), eul = new THREE.Euler();
  const world = v.parts.map(() => new THREE.Vector3());
  const weights = new Array(CHAPTERS.length).fill(0);

  const resize = () => {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; aspect = W / H;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  };

  const render = (time: number) => {
    const portrait = clamp01((1.25 - aspect) / 0.7);
    const intro = opts.still ? 1 : smooth(clamp01(time / 2.4));
    const e1 = span(t, T.burst, T.exploded), e2 = span(t, T.tunnel - 0.15, T.chapters + 0.05), e3 = span(t, CHAPTERS_END - 0.1, END - 0.12);
    const focus = CHAPTERS.map((_, i) => (weights[i] = chapterWeight(t, i))).reduce((x, y) => Math.max(x, y), 0);

    // ── Caméra : arrivée ¾ avant → travelling rapproché → recul pour l'éclaté → axe fixe dans le nuage
    const k1 = smooth(span(t, 0, T.close)), k2 = smooth(span(t, T.close, T.exploded)), k3 = ease(span(t, T.exploded, T.chapters));
    const fit = 1 + portrait * 1.05;
    let az = THREE.MathUtils.lerp(0.62, 1.12, k1);
    az = THREE.MathUtils.lerp(az, 0.5 + Math.sin(time * 0.12) * 0.03, k2);
    az = THREE.MathUtils.lerp(az, 0.35, k3) + (1 - intro) * 0.55 + mx * 0.07 * (1 - e2);
    let dist = THREE.MathUtils.lerp(6.5, 5.0 + portrait * 1.3, k1) * fit;
    dist = THREE.MathUtils.lerp(dist, 9.2 * (1 + portrait * 0.7), k2);
    dist = THREE.MathUtils.lerp(dist, 6.5, k3) + (1 - intro) * 2.2;
    let hgt = THREE.MathUtils.lerp(1.25, 0.82, k1);
    hgt = THREE.MathUtils.lerp(hgt, 2.7, k2);
    hgt = THREE.MathUtils.lerp(hgt, 1.1, k3) - my * 0.18 * (1 - e2);
    camera.position.set(Math.cos(az) * dist, hgt, Math.sin(az) * dist);
    // décale le véhicule pour laisser la place au texte (à droite sur grand écran, en haut sur mobile)
    const side = (1 - portrait) * (1 - 0.55 * k2) * dist * (0.175 + 0.02 * k1);
    look.set(0, THREE.MathUtils.lerp(0.86, 1.28, k2) - portrait * (0.72 + 0.42 * (1 - k1)) * (1 - k3) * (1 - 0.6 * k2), 0);
    look.x += Math.sin(az) * -side; look.z += Math.cos(az) * side;
    look.x = THREE.MathUtils.lerp(look.x, 0, k3); look.z = THREE.MathUtils.lerp(look.z, 0, k3);
    camera.lookAt(look);
    (scene.fog as THREE.Fog).near = 9 + (dist > 9 ? (dist - 6) * (1 - k3) * 1.6 : 0);
    (scene.fog as THREE.Fog).far = (scene.fog as THREE.Fog).near + 10;
    camera.updateMatrixWorld();
    const camQ = camera.quaternion;

    // ── Repère de gros plan, en espace caméra
    const D = 5, hh = Math.tan((camera.fov * Math.PI) / 360) * D, hw = hh * aspect;
    const focusR = Math.min(hh * (0.78 - portrait * 0.1), hw * (0.52 + portrait * 0.36));
    const travel = Math.max(0, t - T.tunnel) * 0.16 + time * 0.006;

    v.parts.forEach((p: Part, i) => {
      const x = X[i];
      // 1. assemblé → éclaté (chaque pièce part avec un léger décalage)
      const u = ease(clamp01(e1 * 1.35 - x.delay * 0.35));
      const breathe = u * (1 - e2) * Math.sin(time * 0.7 + x.delay * 6.28) * 0.012;
      pos.copy(p.pos).addScaledVector(p.ex, u * 1.12);
      pos.y += breathe;
      q.copy(p.quat);
      let s = 1, light = 1;

      // 2. éclaté → nuage traversé par la caméra (tunnel en espace caméra)
      const c = ease(clamp01(e2 * 1.4 - x.delay * 0.4));
      if (c > 0) {
        let d = (x.depth + travel) % 1;
        const near = smooth(clamp01(d / 0.12)) * smooth(clamp01((1 - d) / 0.1));
        const z = -15 - portrait * 3 + d * (13.2 - portrait * 2.6);
        const ang = x.angle + travel * 1.4;
        const rad = (x.rad + portrait * 0.75) * (0.8 + 0.25 * aspect) * (0.75 + 0.25 * (1 - d));
        a.set(Math.cos(ang) * rad * Math.max(0.7, Math.min(1.5, aspect)), Math.sin(ang) * rad, z);
        a.applyQuaternion(camQ).add(camera.position);
        pos.lerp(a, c);
        q2.setFromAxisAngle(x.axis, (time * 0.12 + travel * 5) * x.spin * c);
        q.premultiply(q2);
        s = THREE.MathUtils.lerp(1, near * x.grow, c);
        light = THREE.MathUtils.lerp(1, 0.85 - focus * (0.5 + portrait * 0.12), c);
      }

      // 3. gros plan : l'ensemble du chapitre se réassemble devant la caméra, légèrement éclaté
      const w = x.ch >= 0 ? weights[x.ch] : 0;
      if (w > 0) {
        const g = p.grp, sideX = (x.ch % 2 ? -1 : 1) * (1 - portrait);
        const S = (focusR * (ZOOM[g] ?? 1.15)) / v.radius[g];
        const local = t - (T.chapters + x.ch * T.each);
        eul.set(0.3 + my * 0.12, -0.75 + local * 0.75 + mx * 0.25 + (x.ch % 2 ? 0.35 : -0.1) + (g === 'wheelFR' ? -0.7 : g === 'light' ? -0.95 : g === 'cockpit' ? 1.75 : g === 'motor' ? -0.2 : 0), 0, 'XYZ');
        qg.setFromEuler(eul);
        b.copy(p.pos).addScaledVector(p.sp, w).sub(v.centers[g]).multiplyScalar(S).applyQuaternion(qg);
        b.x += sideX * hw * 0.38; b.y += portrait * hh * 0.36; b.z -= D;
        b.applyQuaternion(camQ).add(camera.position);
        const k = ease(clamp01(w * 1.25 - x.delay * 0.25));
        pos.lerp(b, k);
        q2.copy(camQ).multiply(qg).multiply(p.quat);
        q.slerp(q2, k);
        s = THREE.MathUtils.lerp(s, S, k);
        light = THREE.MathUtils.lerp(light, 1.12, k);
      }

      // 4. convergence vers le moteur de recherche
      if (e3 > 0) {
        const k = ease(clamp01(e3 * 1.5 - x.delay * 0.5));
        const ang = x.angle + k * 5, rr = (1 - k) * 2.2;
        a.set(Math.cos(ang) * rr * Math.min(1.4, aspect), -hh * 0.86 * k + Math.sin(ang) * rr * 0.6, -D);
        a.applyQuaternion(camQ).add(camera.position);
        pos.lerp(a, k);
        s *= 1 - k * 0.985;
        light = THREE.MathUtils.lerp(light, 1.6, k);
      }

      world[i].copy(pos);
      scl.copy(p.scale).multiplyScalar(Math.max(0.0001, s));
      m4.compose(pos, q, scl);
      const sl = slot[i];
      sl.mesh.setMatrixAt(sl.i, m4);
      col.setScalar(light * (0.12 + 0.88 * intro));
      sl.mesh.setColorAt(sl.i, col);
    });
    for (const m of meshes) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }

    // ── Lumières et décor
    const ground = 1 - smooth(span(t, T.burst + 0.2, T.exploded));
    floorMat.opacity = ground * intro; shadowMat.opacity = 0.7 * ground; contactMat.opacity = 0.9 * (1 - smooth(span(t, T.burst, T.burst + 0.6)));
    floor.visible = shadow.visible = contact.visible = ground > 0.01;
    ringMat.opacity = 0.85 * ground * intro; ring.visible = floor.visible;
    ring.scale.setScalar(0.9 + 0.1 * intro + (1 - ground) * 0.6);
    key.intensity = 95 * intro * (1 - e2 * 0.85);
    key.castShadow = !mobile && e2 < 1;
    rimL.intensity = 1.6 * intro + focus * 0.8;
    rimR.intensity = 2.8 * intro;
    a.set(1.6, 1.8, -2.2).applyQuaternion(camQ).add(camera.position);
    camLight.position.copy(a); camLight.intensity = e2 * (12 + focus * 26) * (1 - e3 * 0.6);
    scene.environmentIntensity = (0.15 + 0.75 * intro) * (1 - e2 * 0.2 + focus * 0.5);
    const blink = opts.still ? 1 : time < 0.5 ? 0 : time < 0.62 ? 0.8 : time < 0.75 ? 0.15 : 1;
    glows.forEach((g) => { (g.material as THREE.SpriteMaterial).opacity = blink * 0.85 * (1 - smooth(span(t, T.close, T.burst + 0.4))); g.visible = g.material.opacity > 0.01; });
    flash.visible = e3 > 0.15;
    if (flash.visible) {
      a.set(0, -hh * 0.86, -D + 0.1).applyQuaternion(camQ).add(camera.position);
      flash.position.copy(a);
      const k = smooth(span(e3, 0.15, 0.9));
      flash.scale.set(hw * 2.6 * k, 0.9 * k, 1);
      (flash.material as THREE.SpriteMaterial).opacity = k * 0.9;
    }
    renderer.render(scene, camera);
  };

  resize();
  return {
    count: N,
    setTarget: (x) => { target = x; },
    jump: (x) => { target = t = x; },
    resize,
    time: () => t,
    setPointer: (x, y) => { px = x; py = y; },
    frame: (now) => {
      if (start < 0) { start = now; last = now; }
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      // inertie : le défilement devient un mouvement de caméra continu
      t += (target - t) * (1 - Math.exp(-dt * 5.5));
      if (Math.abs(target - t) < 0.0004) t = target;
      mx += (px - mx) * Math.min(1, dt * 3); my += (py - my) * Math.min(1, dt * 3);
      render((now - start) / 1000);
      // qualité adaptative : on baisse la définition si l'appareil peine
      if (++frames > 40 && dt > 0.034) slow++; else if (slow > 0) slow -= 0.5;
      if (slow > 24) {
        slow = 0;
        if (dpr > 0.9) { dpr = Math.max(0.85, dpr * 0.8); resize(); } else if (key.castShadow) { renderer.shadowMap.enabled = false; key.castShadow = false; } else opts.onSlow?.();
      }
    },
    labels: (ci) => CHAPTERS[ci].labels.map((l) => {
      let n = l.nth ?? 0;
      const i = v.parts.findIndex((p) => p.grp === CHAPTERS[ci].group && p.geo === l.geo && n-- === 0);
      if (i < 0) return { x: -999, y: -999 };
      a.copy(world[i]).project(camera);
      return { x: (a.x * 0.5 + 0.5) * W, y: (-a.y * 0.5 + 0.5) * H };
    }),
    dispose: () => {
      meshes.forEach((m) => m.dispose());
      v.geos.forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      [floorTex, glowTex, screen, env].forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}
