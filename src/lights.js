import * as THREE from 'three';

// Every string-light bulb, and every needle it lights up, evaluates the same
// GLSL function, so the glow on the branches always matches the bulb.
export const MODES = ['Candlelight', 'Carnival', 'Candy cane', 'Aurora'];

export const lightUniforms = {
  uTime: { value: 0 },
  uMode: { value: 0 },
  uPrev: { value: 0 },
  uMix: { value: 1 },
  uReveal: { value: 0 },   // 0..1 up the tree
  uCalm: { value: 1 },     // twinkle speed, lowered for reduced motion
};

export const LIGHT_GLSL = /* glsl */`
uniform float uTime, uMode, uPrev, uMix, uReveal, uCalm;
vec3 bulbPalette(float id, float h, float m){
  float t = uTime * uCalm;
  if (m < .5) return vec3(1., .56, .19);
  if (m < 1.5) {
    float k = mod(id, 5.);
    if (k < .5) return vec3(1., .07, .05);
    if (k < 1.5) return vec3(1., .5, .06);
    if (k < 2.5) return vec3(.06, .85, .22);
    if (k < 3.5) return vec3(.1, .32, 1.);
    return vec3(1., .1, .5);
  }
  if (m < 2.5) return mix(vec3(1., .04, .05), vec3(1., .86, .72), step(4., mod(id - floor(t * 5.), 8.)));
  float a = .5 + .5 * sin(h * 7. - t * 1.1 + id * .05);
  float b = .5 + .5 * sin(h * 4. + t * .7);
  return mix(mix(vec3(.05, .95, .55), vec3(.1, .45, 1.), a), vec3(.75, .15, 1.), b * .65);
}
vec3 bulbLight(float id, float h){
  float r = fract(sin(id * 12.9898) * 43758.5453);
  float tw = .66 + .34 * sin(uTime * uCalm * (1. + 2.4 * r) + r * 40.);
  float on = smoothstep(0., .03, uReveal - h);
  float flare = 1. + 2.5 * on * (1. - smoothstep(.03, .16, uReveal - h));
  return mix(bulbPalette(id, h, uPrev), bulbPalette(id, h, uMode), uMix) * tw * on * flare;
}`;

export const AMBIENT = [0xffa04a, 0xff8a5a, 0xff6a5c, 0x4fd0c0].map((c) => new THREE.Color(c));
