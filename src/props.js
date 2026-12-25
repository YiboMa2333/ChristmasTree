import * as THREE from 'three';
import { mergeGeometries } from 'three';
import { rnd, range, mesh, matrix, instanced, canvasTexture, glowSprite } from './util.js';
import { gold } from './decorations.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const std = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });

function skirt() {
  const tex = canvasTexture(1024, 128, (g, w, h) => {
    g.fillStyle = '#8f0f1c'; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#e0aa4a';
    for (let i = 0; i < 24; i++) {
      const x = (i + .5) * w / 24;
      g.save(); g.translate(x, 52); g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 13); g.moveTo(-4, 11); g.lineTo(0, 7); g.lineTo(4, 11); g.stroke(); }
      g.restore();
    }
    g.fillRect(0, 22, w, 3);
  });
  const pts = [[2.62, 0.02], [2.6, 0.06], [2.3, 0.075], [1.6, 0.1], [0.9, 0.16], [0.35, 0.3], [0.2, 0.4]].map((p) => new THREE.Vector2(...p));
  const g = new THREE.LatheGeometry(pts, 96);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)), a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, p.getY(i) + 0.022 * Math.sin(a * 16) * Math.min(1, r / 2));
    uv.setY(i, (r - 0.2) / 2.42 * -1 + 1);
  }
  g.computeVertexNormals();
  const m = mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide }));
  const trim = mesh(new THREE.TorusGeometry(2.6, 0.085, 8, 120).rotateX(Math.PI / 2), std(0xf3efe6, 1), 0, 0.06, 0);
  const grp = new THREE.Group(); grp.add(m, trim);
  return grp;
}

const wraps = [
  ['#a8121f', '#f0d9b0', 'dots'], ['#0d4a37', '#e3b55a', 'stars'], ['#efe3cc', '#b3202a', 'stripes'],
  ['#17325c', '#dfe9f7', 'flakes'], ['#c98d2b', '#fff0cf', 'plaid'], ['#6d1430', '#e9a5a0', 'stripes'],
].map(([bg, fg, kind]) => canvasTexture(128, 128, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 128, 128); g.fillStyle = g.strokeStyle = fg;
  if (kind === 'dots') for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { g.beginPath(); g.arc(i * 16 + (j % 2) * 8 + 4, j * 16 + 8, 3, 0, 7); g.fill(); }
  if (kind === 'stripes') for (let i = 0; i < 8; i++) g.fillRect(i * 16, 0, 6, 128);
  if (kind === 'plaid') { g.globalAlpha = .45; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 11, 128); g.fillRect(0, i * 32, 128, 11); } }
  if (kind === 'stars' || kind === 'flakes') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.save(); g.translate(i * 32 + 8 + (j % 2) * 16, j * 32 + 16); g.lineWidth = 2;
    for (let k = 0; k < (kind === 'stars' ? 5 : 6); k++) {
      g.rotate(Math.PI * 2 / (kind === 'stars' ? 5 : 6)); g.beginPath();
      if (kind === 'stars') { g.moveTo(-3, 1); g.lineTo(0, -8); g.lineTo(3, 1); g.fill(); } else { g.moveTo(0, 0); g.lineTo(0, 8); g.stroke(); }
    }
    g.restore();
  }
}));

function bowGeometry() {
  const parts = [];
  const loop = new THREE.TorusGeometry(0.5, 0.2, 6, 18).scale(1, 0.62, 0.55);
  for (let i = 0; i < 6; i++) parts.push(loop.clone().translate(0.55, 0.12, 0).rotateZ(0.42).rotateY(i * Math.PI / 3));
  parts.push(loop.clone().scale(.8, .8, .8).rotateZ(1.2).translate(0, .45, 0), new THREE.SphereGeometry(0.24, 10, 8).translate(0, 0.3, 0));
  return mergeGeometries(parts);
}

function gifts() {
  const list = [], grp = new THREE.Group(), bow = bowGeometry();
  const ribbons = [gold, std(0xc51524, .35, .3), std(0xf5efe2, .4, .1), std(0x12704f, .35, .3)];
  const mats = wraps.map((map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }));
  // angle, radius, width, height, depth, wrap, ribbon
  const spec = [
    [1.15, 2.05, .95, .72, .8, 0, 0], [1.72, 2.15, .7, .95, .7, 1, 0], [.55, 2.1, .74, .6, .9, 3, 2], [2.35, 2.1, 1.0, .55, .75, 2, 1],
    [1.42, 2.95, .55, .42, .55, 4, 1], [.88, 2.95, .5, .5, .5, 2, 3], [2.02, 2.95, .62, .36, .45, 5, 0], [-.1, 2.1, .85, .8, .8, 1, 0],
    [3.05, 2.1, .75, .7, .75, 0, 2], [3.8, 2.05, .9, .6, .8, 4, 1], [4.5, 2.1, .8, .85, .8, 3, 0], [5.35, 2.1, .95, .62, .8, 5, 2], [4.95, 2.9, .5, .45, .5, 0, 0],
  ];
  for (const [a, r, w, h, d, m, rb] of spec) {
    const g = new THREE.Group(), lid = new THREE.Group();
    g.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
    g.rotation.y = -a + Math.PI / 2 + range(-.4, .4);
    const lh = Math.min(0.16, h * 0.28), rw = 0.11;
    mesh(new THREE.BoxGeometry(w, h - lh, d), mats[m], 0, (h - lh) / 2, 0, g);
    mesh(new THREE.BoxGeometry(rw, h - lh, d + .02), ribbons[rb], 0, (h - lh) / 2, 0, g);
    mesh(new THREE.BoxGeometry(w + .02, h - lh, rw), ribbons[rb], 0, (h - lh) / 2, 0, g);
    lid.position.y = h - lh;
    mesh(new THREE.BoxGeometry(w + .06, lh, d + .06), mats[m], 0, lh / 2, 0, lid);
    mesh(new THREE.BoxGeometry(rw, lh + .015, d + .08), ribbons[rb], 0, lh / 2, 0, lid);
    mesh(new THREE.BoxGeometry(w + .08, lh + .015, rw), ribbons[rb], 0, lh / 2, 0, lid);
    mesh(bow, ribbons[rb], 0, lh, 0, lid).scale.setScalar(Math.min(w, d) * 0.34);
    const glow = glowSprite(0xffc466, 1.7, 0); glow.position.y = h; g.add(glow);
    g.add(lid);
    const gift = { group: g, lid, glow, rest: h - lh, t0: -99, top: V(g.position.x, h, g.position.z) };
    g.traverse((o) => { if (o.isMesh) o.userData = { kind: 'gift', gift }; });
    list.push(gift); grp.add(g);
  }
  return { group: grp, list };
}

const TRACK = 4.15;
function train(low) {
  const grp = new THREE.Group();
  const steel = std(0x9aa4b4, .3, .9), black = std(0x15181d, .35, .5), red = std(0xb01420, .35, .1), green = std(0x0e5a40, .4, .1), wood = std(0x4d3322, 1), cream = std(0xf0e4cc, .6);
  for (const r of [TRACK - .19, TRACK + .19]) grp.add(mesh(new THREE.TorusGeometry(r, .022, 5, 160).rotateX(Math.PI / 2), steel, 0, .09, 0));
  const sl = [];
  for (let i = 0; i < 76; i++) { const a = i / 76 * Math.PI * 2; sl.push({ matrix: new THREE.Matrix4().makeRotationY(-a).setPosition(Math.cos(a) * TRACK, .045, Math.sin(a) * TRACK) }); }
  grp.add(instanced(new THREE.BoxGeometry(.62, .05, .12), wood, sl));

  const wheels = [], cars = [];
  const wheelG = mergeGeometries([new THREE.CylinderGeometry(1, 1, .3, 16).toNonIndexed(), new THREE.BoxGeometry(1.5, .36, .24).toNonIndexed(), new THREE.BoxGeometry(.24, .36, 1.5).toNonIndexed()]).rotateX(Math.PI / 2);
  // Cars point along +x; z is sideways.
  const car = (gap) => { const g = new THREE.Group(); g.userData.gap = gap; cars.push(g); grp.add(g); return g; };
  const wheel = (g, x, r) => { for (const z of [-.2, .2]) { const m = mesh(wheelG, gold, x, .11 + r, z, g); m.scale.set(r, r, .15); wheels.push([m, r]); } };

  const e = car(0);
  mesh(new THREE.BoxGeometry(1.0, .08, .34), black, 0, .26, 0, e);
  mesh(new THREE.CylinderGeometry(.17, .17, .62, 20).rotateZ(Math.PI / 2), green, .16, .47, 0, e);
  mesh(new THREE.CylinderGeometry(.18, .18, .05, 20).rotateZ(Math.PI / 2), gold, .47, .47, 0, e);
  for (const x of [-.02, .22]) mesh(new THREE.TorusGeometry(.173, .014, 6, 24).rotateY(Math.PI / 2), gold, x, .47, 0, e);
  mesh(new THREE.CylinderGeometry(.085, .05, .24, 14), black, .34, .72, 0, e);
  mesh(new THREE.TorusGeometry(.085, .016, 6, 18).rotateX(Math.PI / 2), gold, .34, .84, 0, e);
  mesh(new THREE.SphereGeometry(.075, 14, 10), gold, .08, .65, 0, e);
  mesh(new THREE.BoxGeometry(.34, .42, .36), red, -.31, .5, 0, e);
  mesh(new THREE.BoxGeometry(.46, .05, .46), black, -.31, .74, 0, e);
  mesh(new THREE.BoxGeometry(.18, .16, .37), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, .4) }), -.31, .58, 0, e);
  mesh(new THREE.ConeGeometry(.2, .24, 4).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2), red, .56, .22, 0, e);
  mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 1.6) }), .5, .56, 0, e);
  const lamp = glowSprite(0xffd890, .9, .75); lamp.position.set(.55, .56, 0); e.add(lamp);
  wheel(e, .3, .09); wheel(e, .06, .12); wheel(e, -.3, .12);

  const wagon = (gap, mat) => { const g = car(gap); mesh(new THREE.BoxGeometry(.66, .22, .38), mat, 0, .37, 0, g); mesh(new THREE.BoxGeometry(.7, .035, .42), gold, 0, .48, 0, g); mesh(new THREE.BoxGeometry(.95, .04, .06), black, 0, .24, 0, g); wheel(g, .2, .08); wheel(g, -.2, .08); return g; };
  const w1 = wagon(.98, black);
  for (let i = 0; i < 16; i++) mesh(new THREE.DodecahedronGeometry(range(.05, .08)), std(0x0c0c0f, .5), range(-.27, .27), .5 + range(0, .04), range(-.13, .13), w1);
  const w2 = wagon(1.85, red);
  mesh(new THREE.BoxGeometry(.26, .24, .26), new THREE.MeshStandardMaterial({ map: wraps[1], roughness: .5 }), -.15, .6, 0, w2);
  mesh(new THREE.BoxGeometry(.2, .3, .2), new THREE.MeshStandardMaterial({ map: wraps[2], roughness: .5 }), .15, .63, .02, w2);
  const w3 = wagon(2.72, green);
  for (let i = 0; i < 9; i++) mesh(new THREE.SphereGeometry(.085, 14, 10), [gold, red, steel][i % 3], -.22 + (i % 5) * .11, .53 + (i > 4 ? .1 : 0), i % 2 ? .07 : -.07, w3);
  const w4 = wagon(3.6, cream);
  mesh(new THREE.BoxGeometry(.56, .34, .34), red, 0, .64, 0, w4);
  mesh(new THREE.BoxGeometry(.72, .05, .46), black, 0, .83, 0, w4);
  for (const x of [-.16, .16]) mesh(new THREE.BoxGeometry(.15, .15, .36), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.2, .4) }), x, .66, 0, w4);

  // Shadow map is baked once, so moving pieces use a soft blob instead.
  const blobTex = canvasTexture(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(4,10,22,.62)'); r.addColorStop(1, 'rgba(4,10,22,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const blobM = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false });
  cars.forEach((c) => {
    c.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .85).rotateX(-Math.PI / 2), blobM); b.position.y = .075; c.add(b);
    c.traverse((o) => { if (o.isMesh) o.userData.kind = 'train'; });
  });

  const puffs = Array.from({ length: low ? 9 : 16 }, (_, i) => {
    const s = glowSprite(0xaebcd4, .3, 0); s.material.blending = THREE.NormalBlending; s.userData.o = i; grp.add(s); return s;
  });
  let dist = 1.2, speed = .62, boost = 0;
  const stack = V();
  return {
    group: grp, toot() { boost = 1; }, get pos() { return cars[0].position; },
    update(dt, t, calm) {
      boost = Math.max(0, boost - dt * .3);
      const step = dt * speed * (1 + boost * 2.2) * (calm < 1 ? .35 : 1);
      dist += step;
      for (const c of cars) {
        const a = -(dist - c.userData.gap) / TRACK;
        c.position.set(Math.cos(a) * TRACK, 0, Math.sin(a) * TRACK);
        c.rotation.y = -a + Math.PI / 2;
      }
      for (const [w, r] of wheels) w.rotation.z -= step / r;
      stack.set(.34, .9, 0).applyEuler(cars[0].rotation).add(cars[0].position);
      for (const s of puffs) {
        const life = (t * .38 + s.userData.o / puffs.length) % 1;
        if (life < (s.userData.l ?? 1)) s.position.copy(stack);
        s.userData.l = life;
        s.position.y += dt * (.55 - life * .2); s.position.x += dt * .1;
        s.scale.setScalar(.2 + life * 1.0);
        s.material.opacity = .5 * (1 - life) * Math.min(1, life * 12);
      }
    },
  };
}

function snowman() {
  const g = new THREE.Group(), snow = std(0xdde7f5, .95), coal = std(0x0d0d10, .5), red = std(0xb51522, .9), black = std(0x17181d, .7);
  mesh(new THREE.SphereGeometry(.62, 32, 24).scale(1, .88, 1), snow, 0, .48, 0, g);
  mesh(new THREE.SphereGeometry(.45, 32, 24).scale(1, .92, 1), snow, 0, 1.2, 0, g);
  const head = new THREE.Group(); head.position.y = 1.78; g.add(head);
  mesh(new THREE.SphereGeometry(.32, 32, 24), snow, 0, 0, 0, head);
  mesh(new THREE.ConeGeometry(.05, .36, 10).rotateX(Math.PI / 2), std(0xe8701a, .7), 0, .0, .44, head);
  for (const x of [-.11, .11]) mesh(new THREE.SphereGeometry(.037, 10, 8), coal, x, .09, .295, head);
  for (let i = -2; i <= 2; i++) mesh(new THREE.SphereGeometry(.022, 8, 6), coal, i * .062, -.12 + i * i * .014, .285, head);
  const hat = new THREE.Group(); hat.position.set(.02, .24, -.02); hat.rotation.z = -.13; head.add(hat);
  mesh(new THREE.CylinderGeometry(.38, .38, .035, 28), black, 0, 0, 0, hat);
  mesh(new THREE.CylinderGeometry(.25, .235, .38, 28), black, 0, .2, 0, hat);
  mesh(new THREE.CylinderGeometry(.243, .243, .075, 28), red, 0, .06, 0, hat);
  mesh(new THREE.TorusGeometry(.27, .085, 10, 28).rotateX(Math.PI / 2), red, 0, 1.53, 0, g);
  mesh(new THREE.BoxGeometry(.15, .5, .055), red, .16, 1.27, .42, g).rotation.set(-.16, .3, .1);
  for (const y of [1.36, 1.2, 1.04]) mesh(new THREE.SphereGeometry(.036, 10, 8), coal, 0, y, .44, g);
  const stick = std(0x3b2619, 1);
  for (const s of [-1, 1]) {
    const arm = mesh(new THREE.CylinderGeometry(.018, .028, .75, 6), stick, s * .68, 1.42, .05, g); arm.rotation.z = -s * 1.0;
    const f = mesh(new THREE.CylinderGeometry(.01, .015, .2, 5), stick, s * .93, 1.64, .05, g); f.rotation.z = -s * .2;
  }
  g.position.set(5.7, 0, -.9); g.rotation.y = .2; g.scale.setScalar(1.05);
  g.traverse((o) => { if (o.isMesh) o.userData.kind = 'snowman'; });
  return { group: g, head, hat, t0: -99 };
}

export function buildProps(low) {
  const group = new THREE.Group(), gf = gifts(), tr = train(low), sm = snowman();
  group.add(skirt(), gf.group, tr.group, sm.group);
  return {
    group, train: tr, snowman: sm, pickables: [gf.group, tr.group, sm.group],
    update(dt, t, calm) {
      tr.update(dt, t, calm);
      for (const g of gf.list) {
        const e = t - g.t0;
        if (e > 4) { g.lid.position.y = g.rest; g.lid.rotation.set(0, 0, 0); g.glow.material.opacity = 0; continue; }
        const up = Math.min(1, e * 4) * (1 - Math.max(0, (e - 2.4) / 1.2)) ** 2 * (e < 3.6 ? 1 : 0);
        g.lid.position.y = g.rest + up * (.6 + .06 * Math.sin(e * 5));
        g.lid.rotation.set(up * .22, up * e * .5, up * .16);
        g.glow.material.opacity = up * .9;
      }
      const e = t - sm.t0, k = e < 1.6 ? Math.sin(e / 1.6 * Math.PI) : 0;
      sm.hat.position.y = .24 + k * .3; sm.hat.rotation.z = -.13 - k * .5;
      sm.head.rotation.z = Math.sin(t * .8 * calm) * .04 + k * .12;
    },
  };
}
