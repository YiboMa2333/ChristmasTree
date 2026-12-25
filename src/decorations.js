import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { rnd, range, lerp, clamp, matrix, instanced, canvasTexture, glowSprite } from './util.js';
import { BASE, TOP } from './tree.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
export const gold = new THREE.MeshStandardMaterial({ color: 0xf0b040, metalness: 1, roughness: 0.24 });

function choose(tips, count, minDist) {
  const pool = [...tips].map((t) => [rnd(), t]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  const out = [];
  for (const t of pool) {
    const md = minDist * lerp(1.12, 0.62, t.u);
    if (t.u > 0.93 || out.some((o) => o.p.distanceTo(t.p) < md)) continue;
    out.push(t);
    if (out.length >= count) break;
  }
  return out;
}

export function buildDecorations(tree) {
  const group = new THREE.Group();
  const pickables = [];

  // --- Hanging ornaments ---------------------------------------------------
  const spots = choose(tree.tips, 150, 0.56);
  const sets = { gloss: [], satin: [], swirl: [], finial: [], cane: [], flake: [] };
  const order = ['gloss', 'satin', 'gloss', 'cane', 'gloss', 'swirl', 'flake', 'gloss', 'finial', 'satin'];
  const caps = [], hooks = [];
  const glossCols = [0xc80f1c, 0xc80f1c, 0xe8a52c, 0x0a6b45, 0xb9d2e8].map(C);
  const satinCols = [0xe9c07a, 0x9c1020, 0xf2e8d8].map(C);
  spots.forEach((t, i) => {
    const kind = order[i % order.length];
    const r = lerp(0.205, 0.115, t.u) * range(0.85, 1.15);
    const tip = t.p.clone().addScaledVector(t.d, 0.07);
    const spin = Math.PI / 2 - t.a;           // face outwards
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spin);
    const drop = { gloss: r + 0.05, satin: r + 0.05, swirl: r + 0.05, finial: r * 1.4 + 0.05, cane: 0.02, flake: r * 1.35 }[kind];
    const pos = tip.clone().setY(tip.y - drop);
    const scale = { gloss: r, satin: r, swirl: r * 1.08, finial: r * 0.95, cane: r * 2.1, flake: r * 1.35 }[kind];
    if (kind === 'swirl') q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), range(-.25, .25)));
    sets[kind].push({
      matrix: new THREE.Matrix4().compose(pos, q, V(scale, scale, scale)), pos, u: t.u,
      color: kind === 'gloss' ? glossCols[Math.floor(rnd() * 5)] : kind === 'satin' ? satinCols[Math.floor(rnd() * 3)] : undefined,
    });
    if (kind !== 'cane' && kind !== 'flake') caps.push({ matrix: matrix(tip.clone().setY(tip.y - 0.045), null, r) });
    if (kind !== 'cane') hooks.push(tip.x, tip.y - 0.05, tip.z, tip.x, tip.y + 0.03, tip.z);
  });

  const ball = new THREE.SphereGeometry(1, 32, 24);
  const swirlTex = canvasTexture(256, 128, (g, w, h) => {
    g.fillStyle = '#f7ead6'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b30f1e';
    for (let i = 0; i < 8; i++) {
      g.beginPath();
      for (let y = 0; y <= h; y += 4) g.lineTo(i * 32 + Math.sin(y / h * Math.PI * 2) * 9, y);
      for (let y = h; y >= 0; y -= 4) g.lineTo(i * 32 + 15 + Math.sin(y / h * Math.PI * 2) * 9, y);
      g.fill();
    }
    g.fillStyle = '#d9982b'; g.fillRect(0, h / 2 - 5, w, 10);
  });
  const caneTex = canvasTexture(64, 64, (g) => {
    g.fillStyle = '#fff4ea'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#c30d1d'; g.lineWidth = 17;
    for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(-10, i * 64 - 10); g.lineTo(74, i * 64 + 74); g.stroke(); }
  }, [7, 1]);
  class Cane extends THREE.Curve {
    getPoint(t, o = V()) {
      const s = t * 2.0;
      if (s < 1.25) return o.set(0.22, -1.25 + s, 0);
      const a = (s - 1.25) / 0.75 * Math.PI;
      return o.set(0.22 * Math.cos(a), 0.24 * Math.sin(a), 0);
    }
  }
  const finial = new THREE.LatheGeometry([[0, -1.9], [.05, -1.6], [.13, -1.3], [.3, -1.05], [.72, -.5], [.8, -.1], [.55, .3], [.3, .5], [.36, .7], [.3, .95], [.13, 1.2], [0, 1.25]].map((p) => new THREE.Vector2(...p)), 28);
  const arm = new THREE.BoxGeometry(0.09, 1, 0.09).translate(0, 0.5, 0);
  const barb = (s, y, l) => new THREE.BoxGeometry(0.075, l, 0.075).translate(0, l / 2, 0).rotateZ(s * 0.95).translate(0, y, 0);
  const flakeGeo = mergeGeometries(Array.from({ length: 6 }, (_, i) =>
    mergeGeometries([arm.clone(), barb(1, .42, .36), barb(-1, .42, .36), barb(1, .68, .22), barb(-1, .68, .22)]).rotateZ(i * Math.PI / 3)));

  const glass = { metalness: 0.82, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 };
  const defs = {
    gloss: [ball, new THREE.MeshPhysicalMaterial(glass)],
    satin: [ball, new THREE.MeshPhysicalMaterial({ metalness: 0.65, roughness: 0.42, sheen: 0.4 })],
    swirl: [ball, new THREE.MeshPhysicalMaterial({ map: swirlTex, metalness: 0.1, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 })],
    finial: [finial, new THREE.MeshPhysicalMaterial({ ...glass, color: 0xd9921f })],
    cane: [new THREE.TubeGeometry(new Cane(), 40, 0.085, 8), new THREE.MeshPhysicalMaterial({ map: caneTex, roughness: 0.3, clearcoat: 1 })],
    flake: [flakeGeo, new THREE.MeshStandardMaterial({ color: 0xe6f1ff, metalness: 0.55, roughness: 0.22, emissive: 0x35557a, emissiveIntensity: 0.5 })],
  };
  for (const [k, [g, m]] of Object.entries(defs)) {
    const im = instanced(g, m, sets[k]);
    im.userData = { kind: 'ornament', items: sets[k] };
    pickables.push(im); group.add(im);
  }
  group.add(instanced(new THREE.CylinderGeometry(0.3, 0.34, 0.32, 12), gold, caps));
  group.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(hooks, 3)),
    new THREE.LineBasicMaterial({ color: 0x9a7430 })));

  // --- Draped gold bead garland, wound against the lights ------------------
  const beads = [];
  const TURNS = 6.5;
  for (let u = 0.02, a = 1; u < 0.96; ) {
    const y = lerp(BASE, TOP - 0.35, u), r0 = tree.surface(y);
    const n = Math.max(4, Math.round(r0 * 5));          // swags per turn
    const sag = Math.abs(Math.sin(a * n / 2));
    const yy = y - 0.17 * sag * clamp(r0);
    const r = tree.surface(yy) * 1.0 + 0.05;
    const big = beads.length % 6 === 0;
    beads.push({ matrix: matrix(V(Math.cos(a) * r, yy, Math.sin(a) * r), null, big ? 0.04 : 0.024) });
    const st = 0.058 / Math.max(r, 0.15);
    a -= st; u += st / (TURNS * Math.PI * 2);
  }
  group.add(instanced(new THREE.SphereGeometry(1, 10, 8), gold, beads));

  // --- Star ----------------------------------------------------------------
  const star = new THREE.Group();
  const pts = [], P = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.215 : 0.52;
    P.push(V(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  for (let i = 0; i < 10; i++) {
    const A = P[i], B = P[(i + 1) % 10];
    pts.push(...A.toArray(), ...B.toArray(), 0, 0, 0.17, ...B.toArray(), ...A.toArray(), 0, 0, -0.17);
  }
  const sg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  sg.computeVertexNormals();
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffc040, metalness: 0.9, roughness: 0.22, emissive: 0xff9a20, emissiveIntensity: 0 });
  const body = new THREE.Mesh(sg, starMat);
  body.userData.kind = 'star';
  star.add(body);
  const halo = glowSprite(0xffb648, 3.2, 0), coreGlow = glowSprite(0xffe2a0, 1.1, 0);
  const rays = new THREE.Sprite(new THREE.SpriteMaterial({
    map: canvasTexture(256, 256, (g) => {
      g.translate(128, 128);
      for (let i = 0; i < 8; i++) {
        const L = i % 2 ? 62 : 126, gr = g.createLinearGradient(0, 0, L, 0);
        gr.addColorStop(0, 'rgba(255,240,205,.9)'); gr.addColorStop(1, 'rgba(255,200,110,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, -2.6); g.lineTo(L, 0); g.lineTo(0, 2.6); g.fill(); g.rotate(Math.PI / 4);
      }
    }), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  star.add(halo, coreGlow, rays);
  star.position.y = TOP + 0.52;
  const light = new THREE.PointLight(0xffc36a, 0, 9, 1.6);
  light.position.y = TOP + 0.6;
  group.add(star, light);
  pickables.push(body);

  // Keep a tiny bounce when a hanging decoration is tapped.
  const swings = [];
  const m4 = new THREE.Matrix4();
  return {
    group, pickables, starPos: star.position,
    ring(im, id, t) { swings.push({ im, id, t0: t }); },
    update(t, power, calm) {
      body.rotation.y = t * 0.5 * calm;
      const pulse = power * (1 + 0.08 * Math.sin(t * 2.1 * calm));
      starMat.emissiveIntensity = 1.15 * pulse;
      halo.material.opacity = 0.5 * pulse;
      coreGlow.material.opacity = 0.4 * pulse;
      rays.material.opacity = 0.6 * pulse;
      rays.scale.setScalar(3.1 * (0.9 + 0.1 * Math.sin(t * 1.3 * calm)));
      light.intensity = 14 * pulse;
      for (let i = swings.length - 1; i >= 0; i--) {
        const s = swings[i], e = t - s.t0, base = s.im.userData.items[s.id].matrix;
        const done = e > 1.6, k = done ? 0 : Math.exp(-e * 2.6) * Math.sin(e * 13);
        m4.copy(base).multiply(new THREE.Matrix4().makeRotationZ(k * 0.5)).scale(V(1 + k * 0.12, 1 + k * 0.12, 1 + k * 0.12));
        s.im.setMatrixAt(s.id, done ? base : m4);
        s.im.instanceMatrix.needsUpdate = true;
        if (done) swings.splice(i, 1);
      }
    },
  };
}
