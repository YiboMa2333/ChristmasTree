import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { rnd, range, lerp, clamp, matrix, instanced, mesh } from './util.js';
import { lightUniforms, LIGHT_GLSL } from './lights.js';

export const BASE = 1.35, TOP = 8.1;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const radiusAt = (u) => 2.95 * Math.pow(1 - u, 0.86) + 0.07;

// One sprig: a short stem carrying a spray of thin needles.
function sprigGeometry(needles) {
  const pos = [], nor = [], tip = [], idx = [];
  const L = 0.34;
  for (let i = 0; i < needles; i++) {
    const f = i / needles, a = i * 2.39996;
    const y = f * L * 0.95;
    const out = V(Math.cos(a), 0, Math.sin(a));
    const side = V(-out.z, 0, out.x);
    const len = lerp(0.14, 0.085, f) * range(0.85, 1.15);
    const w = needles > 30 ? 0.0075 : 0.011;
    const lean = lerp(0.75, 1.5, f);
    const end = out.clone().multiplyScalar(len).add(V(0, y + len * lean, 0));
    const b = V(0, y, 0).addScaledVector(out, 0.006);
    const n0 = pos.length / 3;
    for (const p of [b.clone().addScaledVector(side, w), b.clone().addScaledVector(side, -w), end]) pos.push(p.x, p.y, p.z);
    for (let k = 0; k < 3; k++) nor.push(out.x, 0.25, out.z);
    tip.push(0, 0, 1);
    idx.push(n0, n0 + 1, n0 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  g.setIndex(idx);
  return g;
}

export function buildTree(low) {
  const group = new THREE.Group();
  const sprigs = [];   // {p, dir, depth, scale, snow}
  const tips = [];     // branch ends, where ornaments hang
  const twigs = [];
  const TIERS = 31;

  for (let i = 0; i < TIERS; i++) {
    const u = Math.pow(i / (TIERS - 1), 0.94) * 0.985;
    const R = radiusAt(u);
    const n = Math.round(lerp(17, 5, u));
    const slope = lerp(-0.2, 0.95, u * u);
    for (let j = 0; j < n; j++) {
      const a = (j + (i % 2) * 0.5 + range(-0.22, 0.22)) / n * Math.PI * 2 + i * 0.37;
      const len = R * range(0.84, 1.08);
      const y0 = lerp(BASE, TOP - 0.25, u) + range(-0.07, 0.07);
      const d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x);
      const at = (t) => d.clone().multiplyScalar(len * t).setY(y0 + len * (slope * t + 0.13 * t * t));
      const snow = Math.pow(rnd(), 0.8);
      const add = (p, dir, t, sc) => sprigs.push({ p, dir: dir.normalize(), depth: t, scale: sc, snow });
      twigs.push([at(0), at(0.97), len]);

      const steps = Math.max(2, Math.ceil(len / 0.2));
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        if (t < 0.26 && len > 0.6) continue;
        const p = at(t * 0.95), fwd = at(Math.min(1, t + 0.05)).sub(at(t - 0.05)).normalize();
        add(p, fwd.clone().add(V(range(-.1, .1), range(-.05, .12), range(-.1, .1))), t, range(0.9, 1.15));
        const tw = (1 - t) * len * 0.36 + 0.16 * Math.min(1, len);
        for (const sgn of [-1, 1]) {
          const td = fwd.clone().addScaledVector(side, sgn * range(0.75, 1.1)).add(V(0, range(-.12, .1), 0)).normalize();
          const m = Math.max(1, Math.ceil(tw / 0.26));
          for (let q = 0; q < m; q++) {
            const tp = p.clone().addScaledVector(td, (q / m) * tw);
            tp.y -= 0.05 * q * q * 0.3;
            add(tp, td.clone().add(V(range(-.12, .12), range(-.1, .1), range(-.12, .12))), clamp(t + (q + 1) / m * 0.14), range(0.8, 1.1));
          }
        }
      }
      tips.push({ p: at(0.98), u, a, d });
    }
  }
  // Leader shoot that carries the star.
  for (let k = 0; k < 9; k++) sprigs.push({ p: V(0, TOP - 0.55 + k * 0.07, 0), dir: V(range(-.35, .35), 1, range(-.35, .35)).normalize(), depth: 0.95, scale: 0.75, snow: 0.7 });

  // Measured silhouette, used to lay garlands and lights on the real surface.
  const BINS = 48, hist = Array.from({ length: BINS }, () => []);
  for (const { p, dir } of sprigs) {
    const e = p.clone().addScaledVector(dir, 0.2);
    hist[clamp(Math.floor((e.y - 0.8) / (TOP - 0.8) * BINS), 0, BINS - 1)].push(Math.hypot(e.x, e.z));
  }
  const prof = hist.map((h) => h.sort((x, y) => x - y)[Math.floor(h.length * 0.93)] ?? 0.1);
  const surface = (y) => {
    const f = clamp((y - 0.8) / (TOP - 0.8) * BINS - 0.5, 0, BINS - 1.001), i = Math.floor(f);
    return lerp(prof[i], prof[i + 1], f - i);
  };

  // --- String lights -------------------------------------------------------
  const outer = sprigs.filter((q) => q.depth > 0.72);
  const bulbs = [];
  const TURNS = 11;
  for (let u = 0, a = 0; u < 1; ) {
    const y = lerp(1.15, TOP - 0.4, u), r = surface(y) * 0.97;
    const target = V(Math.cos(a) * r, y, Math.sin(a) * r);
    let best = null, bd = 0.13;
    for (const q of outer) { const dd = q.p.distanceToSquared(target); if (dd < bd) { bd = dd; best = q; } }
    if (best) target.lerp(best.p.clone().addScaledVector(best.dir, 0.2), 0.6);
    target.addScaledVector(V(Math.cos(a), 0.3, Math.sin(a)), 0.045);
    bulbs.push({ p: target, h: clamp((y - 1.1) / (TOP - 1.1)) });
    const step = (low ? 0.27 : 0.225) / Math.max(r, 0.2);
    a += step; u += step / (TURNS * Math.PI * 2);
  }
  const bulbGeo = new THREE.SphereGeometry(0.031, 8, 8); bulbGeo.scale(1, 1.55, 1);
  const bulbMat = new THREE.ShaderMaterial({
    uniforms: lightUniforms,
    vertexShader: `attribute vec2 aBulb; varying vec3 vC; varying float vF;${LIGHT_GLSL}
      void main(){ vC = bulbLight(aBulb.x, aBulb.y);
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.);
        vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        vF = max(dot(n, normalize(-mv.xyz)), 0.);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC; varying float vF;
      // MSAA can extrapolate varyings past the triangle edge, so clamp first.
      void main(){ float f = clamp(vF, 0., 1.); vec3 k = clamp(vC, 0., 4.);
        vec3 c = k * mix(1.6, 3.9, f*f) + vec3(.9,.8,.7) * dot(k, vec3(.33)) * pow(f, 8.) * .7; gl_FragColor = vec4(c + vec3(.02), 1.); }`,
  });
  const bulbMesh = instanced(bulbGeo, bulbMat, bulbs.map((b) => ({ matrix: matrix(b.p, V(range(-.4, .4), 1, range(-.4, .4)).normalize()) })));
  bulbGeo.setAttribute('aBulb', new THREE.InstancedBufferAttribute(new Float32Array(bulbs.flatMap((b, i) => [i, b.h])), 2));
  bulbMesh.castShadow = false;
  group.add(bulbMesh);
  const wire = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(new THREE.CatmullRomCurve3(bulbs.map((b) => b.p.clone().multiply(V(.985, 1, .985)).setY(b.p.y - 0.04))).getPoints(bulbs.length * 3)),
    new THREE.LineBasicMaterial({ color: 0x0b1f14 }));
  group.add(wire);

  // --- Needles -------------------------------------------------------------
  const N = sprigs.length;
  const aLight = new Float32Array(N * 4), aInfo = new Float32Array(N * 4);
  sprigs.forEach((q, i) => {
    const c = q.p.clone().addScaledVector(q.dir, 0.15);
    let bi = 0, bd = 1e9;
    for (let k = 0; k < bulbs.length; k++) { const dd = bulbs[k].p.distanceToSquared(c); if (dd < bd) { bd = dd; bi = k; } }
    const b = bulbs[bi];
    aLight.set([b.p.x, b.p.y, b.p.z, bi], i * 4);
    aInfo.set([b.h, q.depth, q.snow, rnd()], i * 4);
  });
  const geo = sprigGeometry(low ? 26 : 42);
  geo.setAttribute('aLight', new THREE.InstancedBufferAttribute(aLight, 4));
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(aInfo, 4));
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lightUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aLight, aInfo; attribute float aTip;
        varying vec3 vGlow, vNeedle; ${LIGHT_GLSL}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        vec3 wp0 = (instanceMatrix * vec4(position, 1.)).xyz;
        vec3 localN = normalize(mat3(instanceMatrix) * objectNormal);
        vec3 outN = normalize(vec3(wp0.x, .55 * length(wp0.xz) + .1, wp0.z));
        transformedNormal = normalize(mix(normalize(transformedNormal), normalize(normalMatrix * outN), .55));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float depth = aInfo.y, rn = aInfo.w;
        vec3 green = mix(vec3(.01,.055,.032), vec3(.03,.16,.07), aTip * .7 + rn * .3);
        green = mix(green, vec3(.07,.15,.05), rn * rn * .4);
        float sn = smoothstep(.3, .95, localN.y + (aInfo.z - .6) * .8) * smoothstep(.45, 1., depth) * (.15 + .85 * aInfo.z);
        vNeedle = mix(green, vec3(.5,.62,.8), sn * .7) * mix(.16, 1., smoothstep(.15, .95, depth));
        vec3 toL = aLight.xyz - wp0;
        float fall = 1. / (1. + dot(toL, toL) * 55.);
        vGlow = bulbLight(aLight.w, aInfo.x) * fall * (vNeedle * 5.5 + vec3(.012));
        transformed.xz += aTip * .006 * sin(uTime * uCalm * 1.6 + wp0.yx * 3. + rn * 6.);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlow, vNeedle;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vNeedle; totalEmissiveRadiance += vGlow;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const needles = instanced(geo, mat, sprigs.map((q) => ({ matrix: matrix(q.p, q.dir, q.scale, rnd() * 6.28) })));
  group.add(needles);

  // --- Wood ----------------------------------------------------------------
  const bark = new THREE.MeshStandardMaterial({ color: 0x3a261a, roughness: 1 });
  mesh(new THREE.CylinderGeometry(0.03, 0.23, TOP - 0.2, 10), bark, 0, (TOP - 0.2) / 2, 0, group);
  const twigGeos = twigs.map(([a, b, len]) => {
    const g = new THREE.CylinderGeometry(0.006, 0.014 + len * 0.012, a.distanceTo(b), 4, 1, true);
    g.applyMatrix4(matrix(a.clone().add(b).multiplyScalar(0.5), b.clone().sub(a).normalize()));
    return g;
  });
  mesh(mergeGeometries(twigGeos), bark, 0, 0, 0, group).castShadow = false;
  // Dark core so you never see straight through the tree.
  const core = new THREE.Mesh(
    new THREE.LatheGeometry([V(0, 1.5, 0), ...Array.from({ length: 12 }, (_, i) => { const u = i / 11; return V(radiusAt(u) * 0.42 * (1 - u * .4), lerp(1.45, TOP - .8, u), 0); }), V(0, TOP - .7, 0)].map((v) => new THREE.Vector2(v.x, v.y)), 20),
    new THREE.MeshBasicMaterial({ color: 0x030b08, side: THREE.DoubleSide }));
  group.add(core);

  return { group, tips, surface, needles };
}
