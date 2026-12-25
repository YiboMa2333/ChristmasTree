import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { rnd, range, lerp, smooth, matrix, instanced, mesh, glowSprite } from './util.js';
import { lightUniforms } from './lights.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const MOON_DIR = V(-0.62, 0.5, -0.72).normalize();
const FOG = new THREE.Color(0x0a1c33);

export function groundHeight(x, z) {
  const r = Math.hypot(x, z), k = smooth(7, 34, r);
  return k * (1.1 * Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11) + 0.6 * Math.sin(x * 0.29 - z * 0.21) + 1.9 * smooth(16, 60, r))
    + 0.035 * Math.sin(x * 1.3) * Math.sin(z * 1.1 + 1) * smooth(4.6, 6.5, r);
}

function sky(low) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...lightUniforms, uMoon: { value: MOON_DIR } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      varying vec3 vD; uniform vec3 uMoon; uniform float uTime, uCalm;
      float h2(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 d = normalize(vD); float t = uTime * uCalm;
        float up = max(d.y, 0.);
        vec3 c = mix(vec3(.016,.044,.085), vec3(.0025,.006,.02), smoothstep(0., .65, up));
        c += vec3(.03,.05,.06) * exp(-up * 9.);
        vec3 g = d * 95., id = floor(g), f = fract(g) - .5;
        float r = h3(id);
        float st = step(.982, r) * smoothstep(.34, .0, length(f)) * (.55 + .45 * sin(t * (1. + 3. * fract(r * 77.)) + r * 900.));
        c += st * mix(vec3(.6,.75,1.), vec3(1.,.85,.65), fract(r * 311.)) * 1.3 * smoothstep(.02, .25, up);
        // aurora: layered curtains
        vec3 au = vec3(0.);
        float jit = h2(gl_FragCoord.xy * .137);
        const int N = ${low ? 9 : 16};
        for (int i = 0; i < N; i++) {
          float s = (float(i) + jit * .6) / float(N);
          vec2 p = d.xz / (up + .22) * (1. + s * .55) * 1.25;
          p += .55 * vec2(ns(p * .9 + t * .04), ns(p * .9 + 7. - t * .03));
          float w = 1. - abs(ns(p * 1.15 + vec2(t * .035, 0.)) * 2. - 1.);
          w = pow(w, 9.) * (.45 + .55 * ns(p * 6. + t * .12));
          au += w * mix(vec3(.05,.95,.45), vec3(.6,.12,.8), s) * exp(-s * 1.8);
        }
        c += au / float(N) * 1.7 * smoothstep(.03, .3, up) * smoothstep(1., .5, up);
        float m = dot(d, uMoon);
        float disc = smoothstep(.99915, .9993, m);
        vec3 q = (d - uMoon) * 60.;
        c = mix(c, vec3(1.5,1.42,1.22) * (.75 + .3 * ns(q.xy * 2.2 + 5.)), disc);
        c += vec3(.32,.38,.46) * (pow(max(m, 0.), 900.) * .8 + pow(max(m, 0.), 60.) * .13);
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  m.frustumCulled = false; m.renderOrder = -1;
  return m;
}

function ground() {
  const geo = new THREE.CircleGeometry(90, 128, 0, Math.PI * 2);
  // Polar grid with rings packed towards the middle.
  const R = 90, A = 144, pos = [], idx = [];
  for (let i = 0; i <= R; i++) for (let j = 0; j < A; j++) {
    const r = 95 * Math.pow(i / R, 1.7), a = j / A * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r;
    pos.push(x, groundHeight(x, z), z);
    if (i < R) { const n = (j + 1) % A, p = i * A; idx.push(p + j, p + n, p + A + j, p + n, p + A + n, p + A + j); }
  }
  geo.dispose();
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x7f9fca, roughness: 0.95, envMapIntensity: 0.25 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW;
      float gh(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }`)
      .replace('#include <emissivemap_fragment>', `
        float dist = length(vViewPosition);
        vec2 cell = floor(vW.xz * 34.), fr = fract(vW.xz * 34.) - .5;
        float h = gh(cell);
        float tw = pow(.5 + .5 * sin(h * 400. + dot(cameraPosition, vec3(3.1, 2.3, 2.7)) * (1. + h)), 14.);
        totalEmissiveRadiance += vec3(.8,.9,1.) * step(.94, h) * tw * smoothstep(.35, .05, length(fr)) * smoothstep(26., 8., dist) * 1.3;`);
  };
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  return m;
}

function forest(low) {
  const layers = [];
  const paint = (g, fn) => {
    const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new THREE.Color();
    for (let i = 0; i < p.count; i++) { fn(col, p.getY(i), i); col.toArray(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return g;
  };
  const dark = new THREE.Color(0x0a3a30), snow = new THREE.Color(0xa9cbe8);
  for (let i = 0; i < 5; i++) {
    const r = lerp(1.15, 0.36, i / 4), h = 1.25, y = 0.95 + i * 0.68;
    const g = new THREE.ConeGeometry(r, h, 11, 3, true);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) if (p.getY(k) < -h * 0.4) p.setY(k, p.getY(k) + (k % 2 ? 0.13 : -0.05));
    g.computeVertexNormals();
    layers.push(paint(g, (c, yy, k) => c.copy(dark).lerp(snow, smooth(-0.45, 0.35, yy / h + ((k * 7) % 5) * 0.05) * 0.8)).translate(0, y, 0));
  }
  layers.push(paint(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 6, 1, true), (c) => c.set(0x1d1410)).translate(0, 0.2, 0));
  const geo = mergeGeometries(layers);
  const items = [], n = low ? 190 : 330;
  while (items.length < n) {
    const a = rnd() * Math.PI * 2, r = 15 + 38 * Math.pow(rnd(), 0.8);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x - CABIN.x, z - CABIN.z) < 5.2) continue;
    // leave a sight-line from the clearing to the cabin
    const ca = Math.atan2(CABIN.z, CABIN.x);
    if (r < Math.hypot(CABIN.x, CABIN.z) && Math.abs(Math.atan2(Math.sin(a - ca), Math.cos(a - ca))) < 0.16) continue;
    const s = range(0.9, 2.1);
    items.push({ matrix: new THREE.Matrix4().compose(V(x, groundHeight(x, z) - 0.1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(range(-.04, .04), rnd() * 6, range(-.04, .04))), V(s, s * range(0.9, 1.35), s)) });
  }
  const m = instanced(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), items);
  m.castShadow = false;
  return m;
}

const CABIN = V(8.6, 0, -21);
function cabin() {
  const g = new THREE.Group();
  g.position.copy(CABIN).setY(groundHeight(CABIN.x, CABIN.z) - 0.1);
  g.rotation.y = Math.atan2(-CABIN.x, -CABIN.z) + 0.35;
  const log = new THREE.MeshStandardMaterial({ color: 0x4a2c1a, roughness: 1 });
  const snow = new THREE.MeshStandardMaterial({ color: 0xc8d8ee, roughness: 1 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.25, 0.36) });
  for (let i = 0; i < 8; i++) {
    for (const z of [-1.6, 1.6]) mesh(new THREE.CylinderGeometry(0.17, 0.17, 4.6, 8).rotateZ(Math.PI / 2), log, 0, 0.17 + i * 0.3, z, g);
    for (const x of [-2.1, 2.1]) mesh(new THREE.CylinderGeometry(0.17, 0.17, 3.6, 8).rotateX(Math.PI / 2), log, x, 0.3 + i * 0.3, 0, g);
  }
  const gable = new THREE.Shape([[-1.75, 0], [1.75, 0], [0, 1.6]].map((p) => new THREE.Vector2(...p)));
  mesh(new THREE.ExtrudeGeometry(gable, { depth: 4.3, bevelEnabled: false }).rotateY(Math.PI / 2), log, -2.15, 2.4, 0, g);
  for (const s of [-1, 1]) {
    const r = mesh(new THREE.BoxGeometry(5.1, 0.28, 2.75), snow, 0, 3.22, s * 1.05, g);
    r.rotation.x = s * 0.74;
  }
  mesh(new THREE.BoxGeometry(0.6, 1.7, 0.6), new THREE.MeshStandardMaterial({ color: 0x5b4a44, roughness: 1 }), 1.2, 3.9, -0.6, g);
  mesh(new THREE.BoxGeometry(0.72, 0.16, 0.72), snow, 1.2, 4.8, -0.6, g);
  mesh(new THREE.BoxGeometry(0.85, 1.6, 0.1), new THREE.MeshStandardMaterial({ color: 0x7a1a1c, roughness: .8 }), 0, 0.85, 1.76, g);
  for (const x of [-1.25, 1.25]) {
    mesh(new THREE.BoxGeometry(0.85, 0.8, 0.06), glow, x, 1.35, 1.77, g);
    mesh(new THREE.BoxGeometry(0.06, 0.8, 0.1), log, x, 1.35, 1.79, g);
    mesh(new THREE.BoxGeometry(0.85, 0.06, 0.1), log, x, 1.35, 1.79, g);
    mesh(new THREE.BoxGeometry(1.0, 0.12, 0.25), snow, x, 0.9, 1.85, g);
  }
  const s = glowSprite(0xff9a3c, 7, 0.32); s.position.set(0, 1.4, 2.4); g.add(s);
  const chimney = V(1.2, 5, -0.6).applyEuler(g.rotation).add(g.position);
  return { group: g, chimney };
}

function snowfall(n) {
  const p = new Float32Array(n * 3), a = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { p.set([rnd(), rnd(), rnd()], i * 3); a.set([rnd(), rnd()], i * 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('aR', new THREE.BufferAttribute(a, 2));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...lightUniforms, uPx: { value: 1 } },
    vertexShader: `attribute vec2 aR; uniform float uTime, uPx, uCalm; varying float vA;
      void main(){ float t = uTime * uCalm; vec3 box = vec3(34., 16., 34.);
        vec3 p = position; p.y = fract(p.y - t * (.03 + .035 * aR.x));
        p = (p - vec3(.5, 0., .5)) * box;
        p.x += sin(t * (.4 + aR.y) + aR.x * 30.) * .45; p.z += cos(t * (.3 + aR.x) + aR.y * 30.) * .45;
        vec4 mv = viewMatrix * vec4(p, 1.);
        vA = smoothstep(1.5, 4., -mv.z) * smoothstep(0., .8, p.y) * smoothstep(16., 13., p.y) * (.25 + .45 * aR.y);
        gl_PointSize = min(uPx * (.035 + .055 * aR.x * aR.x) / -mv.z, 13.);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(.82,.9,1.), smoothstep(.5, .1, d) * vA); }',
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false;
  return m;
}

// Small studio of glowing panels: this is what the baubles reflect.
export function environment(renderer) {
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float y = normalize(p).y; gl_FragColor = vec4(mix(vec3(.16,.2,.28), mix(vec3(.05,.1,.2), vec3(.012,.025,.06), smoothstep(0.,.8,y)), smoothstep(-.12,.02,y)), 1.); }' })));
  const panel = (c, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m);
  };
  panel(0xcfe2ff, 7, 5, 6, -9, 8, 7); panel(0xffb25e, 9, 3, 5, 10, 4, 6); panel(0xffa04a, 6, 6, 2.5, 0, -3, 12);
  panel(0xdbe8ff, 6, 4, 5, 8, 9, -8); panel(0xff9a4a, 6, 4, 3, -10, 1, -7);
  for (let i = 0; i < 40; i++) { const a = i * 2.4; panel(i % 3 ? 0xffb060 : 0xff5040, 22, .34, .34, Math.cos(a) * 11, range(-4, 8), Math.sin(a) * 11); }
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(sc, 0.015).texture;
  pm.dispose();
  return t;
}

export function buildWorld(scene, low) {
  scene.fog = new THREE.FogExp2(FOG, 0.021);
  const snow = snowfall(low ? 2200 : 5200);
  const cab = cabin();
  scene.add(sky(low), ground(), forest(low), cab.group, snow);
  scene.add(new THREE.HemisphereLight(0x6f9be0, 0x24406a, 0.6));
  const moon = new THREE.DirectionalLight(0x9fc0ff, 1.55);
  moon.position.copy(MOON_DIR).multiplyScalar(24);
  moon.castShadow = true;
  moon.shadow.mapSize.setScalar(low ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 11, bottom: -8, near: 4, far: 48 });
  moon.shadow.normalBias = 0.04; moon.shadow.radius = 4;
  scene.add(moon);
  // Soft front fill so faces turned away from the moon stay readable.
  const fill = new THREE.DirectionalLight(0xffc99a, 0.28);
  fill.position.set(8, 6, 14); scene.add(fill);
  return { snow, chimney: cab.chimney };
}
