import * as THREE from 'three';

// Seeded random so the tree is identical on every visit.
let s = 20251224;
export const rnd = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const range = (a, b) => a + (b - a) * rnd();
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

export function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

let glowTex;
export function glowSprite(color, size, opacity = 1) {
  glowTex ??= canvasTexture(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,.42)');
    r.addColorStop(0.5, 'rgba(255,255,255,.09)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  sp.scale.setScalar(size);
  return sp;
}

export function mesh(geo, mat, x = 0, y = 0, z = 0, parent) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  parent?.add(m);
  return m;
}

// Build an InstancedMesh from [{matrix, color?}].
export function instanced(geo, mat, items) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    m.setMatrixAt(i, it.matrix);
    if (it.color) m.setColorAt(i, it.color);
  });
  m.castShadow = m.receiveShadow = true;
  m.computeBoundingSphere();
  return m;
}

const UP = new THREE.Vector3(0, 1, 0);
export function matrix(pos, dir, scale = 1, spin = 0) {
  const q = new THREE.Quaternion();
  if (dir) q.setFromUnitVectors(UP, dir);
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin));
  const sc = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  return new THREE.Matrix4().compose(pos, q, sc);
}
