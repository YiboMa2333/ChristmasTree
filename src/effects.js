import * as THREE from 'three';
import { rnd, range, lerp } from './util.js';
import { lightUniforms } from './lights.js';
import { TOP } from './tree.js';

// Ribbon of gold dust that climbs the tree in two strands.
export function stardust(tree, n) {
  const a = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([rnd(), i % 2, rnd(), rnd()], i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
  // Fit of the measured silhouette, sampled into a small uniform table.
  const table = Array.from({ length: 16 }, (_, i) => tree.surface(lerp(0.9, TOP, i / 15)) + 0.4);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...lightUniforms, uPx: { value: 1 }, uR: { value: table }, uPower: { value: 0 } },
    vertexShader: `attribute vec4 aR; uniform float uTime, uPx, uCalm, uPower, uR[16]; varying float vA;
      void main(){ float t = uTime * uCalm;
        float u = fract(aR.x + t * .045);
        float f = u * 14.99; int i = int(f); float r = mix(uR[i], uR[i+1], fract(f));
        vec3 j = (vec3(aR.z, aR.w, fract(aR.z * 17.3)) - .5) * (.1 + .35 * aR.w * aR.w);
        float a = u * 15. + aR.y * 3.14159 - t * .35;
        vec3 p = vec3(cos(a) * r, mix(.7, ${TOP.toFixed(2)}, u), sin(a) * r) + j;
        float wave = pow(.5 + .5 * sin(u * 12.566 - t * 1.4 + aR.y * 3.), 2.);
        vA = uPower * (.12 + .88 * wave) * (.4 + .6 * sin(t * (3. + 5. * aR.z) + aR.w * 60.)) * smoothstep(0., .06, u) * smoothstep(1., .93, u);
        vA = max(vA, 0.);
        vec4 mv = viewMatrix * vec4(p, 1.);
        gl_PointSize = max(uPx * (.014 + .03 * aR.w * aR.w) / -mv.z, 1.2); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(2.4,1.45,.55) * vA * smoothstep(.5, .0, d), 1.); }',
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false;
  return m;
}

// Pool of GPU particle bursts, shared by fireworks and small sparkles.
export function bursts(scene, count = 14, n = 260) {
  const dir = new Float32Array(n * 3), r = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996;
    dir.set([Math.cos(a) * q, y, Math.sin(a) * q], i * 3); r.set([rnd(), rnd()], i * 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aR', new THREE.BufferAttribute(r, 2));
  const uPx = { value: 1 };
  const pool = Array.from({ length: count }, () => {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uPx, uAge: { value: 9 }, uLife: { value: 1 }, uO: { value: new THREE.Vector3() }, uC: { value: new THREE.Color() }, uD: { value: new THREE.Color() }, uS: { value: 1 }, uSize: { value: 1 } },
      vertexShader: `attribute vec2 aR; uniform float uPx, uAge, uLife, uS, uSize; uniform vec3 uO, uC, uD; varying vec3 vC;
        void main(){ float k = clamp(uAge / uLife, 0., 1.);
          vec3 p = uO + position * uS * (.75 + .35 * aR.x) * (1. - exp(-uAge * 2.6));
          p.y -= uS * .12 * uAge * uAge;
          vC = mix(uC, uD, step(.6, aR.y)) * pow(1. - k, 1.6) * 3.2 * (k > .4 ? .55 + .45 * sin(uAge * 38. + aR.x * 60.) : 1.);
          vec4 mv = viewMatrix * vec4(p, 1.);
          gl_PointSize = max(uPx * .055 * uSize * (1.2 - k * .7) / -mv.z, 1.); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC * smoothstep(.5, .0, d), 1.); }',
    });
    const m = new THREE.Points(g, mat); m.frustumCulled = false; m.visible = false; scene.add(m);
    return m;
  });
  let next = 0;
  const queue = [];
  const fire = (o) => {
    const m = pool[next++ % count], u = m.material.uniforms;
    u.uO.value.copy(o.at); u.uC.value.set(o.color); u.uD.value.set(o.color2 ?? 0xfff0c8);
    u.uS.value = o.size ?? 1; u.uSize.value = o.dot ?? 1; u.uLife.value = o.life ?? 1.4; u.uAge.value = 0; m.visible = true;
    o.onFire?.();
  };
  const cols = [[0xff3a30, 0xffd080], [0x35e08a, 0xe8ffd8], [0xffb030, 0xfff0c0], [0x4a90ff, 0xe0f0ff], [0xff4fa0, 0xffe0b0]];
  return {
    uPx, fire,
    show(onFire) {
      for (let i = 0; i < 8; i++) {
        const [color, color2] = cols[i % 5];
        queue.push({ wait: .15 + i * .38 + range(0, .15), at: new THREE.Vector3((i % 2 ? 1 : -1) * range(3, 7.5), range(8, 11.5), range(-9, -1)), color, color2, size: range(2.4, 3.8), dot: 2.1, life: 2.4, onFire });
      }
    },
    update(dt) {
      for (let i = queue.length - 1; i >= 0; i--) if ((queue[i].wait -= dt) <= 0) fire(queue.splice(i, 1)[0]);
      for (const m of pool) if (m.visible && (m.material.uniforms.uAge.value += dt) > m.material.uniforms.uLife.value) m.visible = false;
    },
  };
}
