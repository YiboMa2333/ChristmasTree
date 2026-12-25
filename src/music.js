// A music box, synthesised on the fly. All three carols are public domain.
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (s) => N[s[0]] + (s.includes('#') ? 1 : 0) + 12 * (Number(s.at(-1)) + 1);
const parse = (s) => s.trim().split(/\s+/).map((x) => { const [n, b] = x.split(':'); return [midi(n), Number(b)]; });

const jb = 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5';
const sn = 'G5:1.5 A5:.5 G5:1 E5:3 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 B5:3 C6:2 C6:1 G5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 A5:2 A5:1 C6:1.5 B5:.5 A5:1 G5:1.5 A5:.5 G5:1 E5:3 D6:2 D6:1 F6:1.5 D6:.5 B5:1 C6:3 E6:3 C6:1 G5:1 E5:1 G5:1.5 F5:.5 D5:1 C5:6';
const dh = 'G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2';
const SONGS = [
  { bpm: 176, bar: 4, notes: parse(`${jb} E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 ${jb} G5:1 G5:1 F5:1 D5:1 C5:4`), chords: 'C C C C F C G G C C C C F C G C' },
  { bpm: 100, bar: 3, notes: parse(sn), chords: 'C C C C G G C C F F C C F F C C G G C C C G C C' },
  { bpm: 164, bar: 4, notes: parse(`${dh} ${dh} D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2`), chords: 'C C G C C C G C G C C G C C F C' },
];
const CHORD = { C: [48, 55, 60, 64], F: [53, 57, 60, 65], G: [43, 55, 59, 62] };

let ctx, out, song = 0, timer;
function init() {
  if (ctx) { ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  out = ctx.createGain(); out.gain.value = 0.5;
  const comp = ctx.createDynamicsCompressor();
  const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const rev = ctx.createConvolver(); rev.buffer = ir;
  const wet = ctx.createGain(); wet.gain.value = 0.35;
  out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(ctx.destination);
}
function bell(m, at, vol = 0.2, dest = out) {
  const f = 440 * 2 ** ((m - 69) / 12);
  for (const [k, g, d] of [[1, 1, 1.9], [2.0, .32, 1.1], [4.07, .16, .45], [6.8, .06, .2]]) {
    const o = ctx.createOscillator(), a = ctx.createGain();
    o.frequency.value = f * k;
    a.gain.setValueAtTime(0, at); a.gain.linearRampToValueAtTime(vol * g, at + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, at + d);
    o.connect(a).connect(dest); o.start(at); o.stop(at + d + 0.05);
  }
}

let songBus;
function playSong() {
  const s = SONGS[song++ % SONGS.length], beat = 60 / s.bpm;
  songBus = ctx.createGain(); songBus.connect(out);
  const start = ctx.currentTime + 0.15;
  let t = start;
  for (const [m, b] of s.notes) { bell(m, t, 0.2, songBus); t += b * beat; }
  s.chords.split(' ').forEach((c, i) => {
    const t0 = start + i * s.bar * beat, ch = CHORD[c];
    for (let k = 0; k < s.bar; k++) bell(ch[s.bar === 4 ? [0, 2, 1, 3][k] : [0, 2, 3][k]] + (k ? 12 : 0), t0 + k * beat, k ? 0.045 : 0.08, songBus);
  });
  timer = setTimeout(playSong, (t - ctx.currentTime + 1.2) * 1000);
}

let playing = false;
export const music = {
  toggle() {
    init();
    playing = !playing;
    if (playing) playSong();
    else { clearTimeout(timer); songBus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); const b = songBus; setTimeout(() => b.disconnect(), 600); }
    return playing;
  },
  chime(u) { init(); const sc = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96]; bell(sc[Math.round(u * 10)], ctx.currentTime, 0.3); },
  arpeggio() { init(); [72, 76, 79, 84, 88].forEach((m, i) => bell(m, ctx.currentTime + i * 0.075, 0.2)); },
  whistle() {
    init();
    for (const [t0, d] of [[0, .22], [.32, .6]]) for (const f of [622, 740, 932]) {
      const o = ctx.createOscillator(), a = ctx.createGain(), t = ctx.currentTime + t0;
      o.type = 'triangle'; o.frequency.setValueAtTime(f * .97, t); o.frequency.linearRampToValueAtTime(f, t + .08);
      a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(.055, t + .05); a.gain.setValueAtTime(.055, t + d); a.gain.linearRampToValueAtTime(0, t + d + .14);
      o.connect(a).connect(out); o.start(t); o.stop(t + d + .2);
    }
  },
  // Fireworks only crackle once the visitor has turned some sound on.
  pop() {
    if (!ctx || ctx.state !== 'running') return;
    const n = ctx.sampleRate * .5, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 5);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; f.type = 'lowpass'; f.frequency.value = 650; g.gain.value = .22; s.connect(f).connect(g).connect(out); s.start();
  },
};
