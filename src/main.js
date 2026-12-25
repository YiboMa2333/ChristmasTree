import * as THREE from 'three';
import { OrbitControls, EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from 'three';
import { clamp, lerp, smooth } from './util.js';
import { lightUniforms as L, MODES, AMBIENT } from './lights.js';
import { buildTree } from './tree.js';
import { buildDecorations } from './decorations.js';
import { buildWorld, environment } from './world.js';
import { buildProps } from './props.js';
import { stardust, bursts } from './effects.js';
import { music } from './music.js';

const $ = (id) => document.getElementById(id);
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const low = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 620;

function start() {
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  let ratio = Math.min(devicePixelRatio, low ? 1.6 : 2);

  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(36, 1, 0.3, 160);

  const world = buildWorld(scene, low);
  const tree = buildTree(low);
  const deco = buildDecorations(tree);
  const props = buildProps(low);
  const dust = stardust(tree, low ? 1100 : 2400);
  const fx = bursts(scene);
  scene.add(tree.group, deco.group, props.group, dust);

  // Pools of coloured light the tree throws onto the snow and presents.
  const pools = [0.9, 3, 5.1].map((a) => {
    const p = new THREE.PointLight(0xffa04a, 0, 11, 1.7);
    p.position.set(Math.cos(a) * 3.75, 0.95, Math.sin(a) * 3.75);
    scene.add(p); return p;
  });

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minPolarAngle: 0.7, maxPolarAngle: 1.6, autoRotateSpeed: 0.45, rotateSpeed: 0.6 });
  controls.target.set(0, 3.95, 0);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.55, 0.95);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // Distance that frames the whole tree, whatever the window shape.
  let home = 15;
  function resize() {
    const w = innerWidth, h = innerHeight, old = home;
    camera.aspect = w / h;
    const t = Math.tan(camera.fov * Math.PI / 360);
    home = Math.max(5.85 / t, 4.0 / (t * camera.aspect));
    controls.minDistance = 5; controls.maxDistance = Math.max(24, home * 1.25);
    camera.updateProjectionMatrix();
    if (old !== home && camera.position.lengthSq()) camera.position.sub(controls.target).multiplyScalar(home / old).add(controls.target);
    renderer.setPixelRatio(ratio); renderer.setSize(w, h, false);
    composer.setPixelRatio(ratio); composer.setSize(w, h);
    const px = h * ratio / (2 * t);
    world.snow.material.uniforms.uPx.value = dust.material.uniforms.uPx.value = fx.uPx.value = px;
  }
  resize();
  addEventListener('resize', resize);
  const az = 0.28, el = 0.06;
  camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(home).add(controls.target);

  // --- Lighting ceremony -----------------------------------------------------
  let t = 0, ceremony = 0, starPower = 0, starLit = false;
  function relight() { ceremony = 0; starLit = false; }
  function finishCeremony(fireworks) {
    starLit = true;
    fx.fire({ at: deco.starPos, color: 0xffb040, color2: 0xfff2c8, size: 2.1, dot: 1.3, life: 1.8 });
    if (fireworks) fx.show(music.pop);
  }
  const setCalm = () => {
    const c = calmQuery.matches;
    L.uCalm.value = c ? 0.25 : 1; controls.autoRotate = !c;
    if (c && !starLit) { ceremony = 99; starLit = true; starPower = 1; }
  };
  setCalm(); calmQuery.addEventListener('change', setCalm);

  // --- Light colours ----------------------------------------------------------
  const poolColor = AMBIENT[0].clone();
  const swatches = [...document.querySelectorAll('[data-mode]')];
  swatches.forEach((b) => b.addEventListener('click', () => {
    const m = Number(b.dataset.mode);
    if (m === L.uMode.value) return;
    L.uPrev.value = L.uMode.value; L.uMode.value = m; L.uMix.value = 0;
    swatches.forEach((o) => o.setAttribute('aria-pressed', o === b));
    $('mode-name').textContent = MODES[m];
  }));
  $('music').addEventListener('click', (e) => {
    const on = music.toggle();
    e.currentTarget.setAttribute('aria-pressed', on);
  });
  $('fireworks').addEventListener('click', () => fx.show(music.pop));
  $('relight').addEventListener('click', relight);

  // --- Tapping things -----------------------------------------------------------
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  const targets = [...deco.pickables, ...props.pickables];
  const hitAt = (e) => {
    ptr.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    ray.setFromCamera(ptr, camera);
    // Sprites, blob shadows and rails are not targets.
    return ray.intersectObjects(targets, true).find((h) => h.object.userData.kind);
  };
  let down = null, busyUntil = 0;
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? [e.clientX, e.clientY] : null; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return;
    down = null;
    const h = hitAt(e);
    if (!h) return;
    $('hint').classList.add('gone');
    const d = h.object.userData;
    if (d.kind === 'ornament') {
      const it = d.items[h.instanceId];
      deco.ring(h.object, h.instanceId, t); music.chime(it.u);
      fx.fire({ at: it.pos, color: 0xffc050, color2: 0xffffff, size: 0.55, dot: 0.6, life: 1 });
    } else if (d.kind === 'gift') {
      if (t - d.gift.t0 < 4) return;
      d.gift.t0 = t; music.arpeggio();
      fx.fire({ at: d.gift.top, color: 0xff5a50, color2: 0xffd070, size: 1.3, dot: 0.9, life: 1.7 });
    } else if (d.kind === 'star') { music.arpeggio(); relight(); }
    else if (d.kind === 'train') { props.train.toot(); music.whistle(); }
    else if (d.kind === 'snowman') { props.snowman.t0 = t; music.chime(0.3); }
  });
  let lastMove = 0;
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.buttons || performance.now() - lastMove < 80) return;
    lastMove = performance.now();
    canvas.style.cursor = hitAt(e) ? 'pointer' : 'grab';
  });
  controls.addEventListener('start', () => { busyUntil = Infinity; });
  controls.addEventListener('end', () => { busyUntil = performance.now() + 5000; });

  // --- Loop -------------------------------------------------------------------
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let last = performance.now(), slow = 0, frames = 0;
  renderer.setAnimationLoop((now) => {
    const raw = (now - last) / 1000, dt = clamp(raw, 0, 0.1);
    last = now; t += dt;
    const calm = L.uCalm.value;

    ceremony += dt;
    L.uTime.value = t;
    L.uReveal.value = smooth(0.7, 5.2, ceremony) * 1.25;
    if (!starLit && ceremony > 4.6) finishCeremony(true);
    starPower += ((starLit ? 1 : 0) - starPower) * (1 - Math.exp(-dt * 5));
    dust.material.uniforms.uPower.value = starPower;
    L.uMix.value = Math.min(1, L.uMix.value + dt * 1.4);
    poolColor.lerp(AMBIENT[L.uMode.value], 1 - Math.exp(-dt * 3));
    pools.forEach((p, i) => { p.color.copy(poolColor); p.intensity = 8 * clamp(L.uReveal.value * 3) * (0.93 + 0.07 * Math.sin(t * 1.7 * calm + i * 2)); });

    deco.update(t, starPower, calm);
    props.update(dt, t, calm);
    fx.update(dt);
    controls.autoRotate = calm === 1 && now > busyUntil;
    controls.update(dt);
    composer.render(dt);

    // Trade resolution for smoothness on slower GPUs.
    if (frames++ > 40 && raw < 0.5) {
      slow = lerp(slow, raw, 0.04);
      if (slow > 0.03 && ratio > 0.8) { ratio = Math.max(0.8, ratio * 0.8); slow = 0; frames = 0; resize(); }
    }
    if (frames === 2) document.body.classList.add('ready');
  });
}

try { start(); } catch (err) {
  console.error(err);
  document.body.classList.add('ready', 'failed');
}
