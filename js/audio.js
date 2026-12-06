// Audio is synthesised with WebAudio, except the short licensed recordings in RECORDED (see README credits).
let ac = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
let muted = false;
try { muted = localStorage.getItem('nsn_muted') === '1'; } catch (e) { /* ignore */ }

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function f(name) {
  const m = name.match(/^([A-G])([#b]?)(\d)$/);
  const n = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * Math.pow(2, (12 * (parseInt(m[3], 10) + 1) + n - 69) / 12);
}

// a synthetic hall: stereo noise with an exponential tail, convolved with the music
function hallImpulse(seconds, decay) {
  const len = Math.floor(ac.sampleRate * seconds), buf = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function init() {
  if (ac) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ac.destination);
  musicBus = ac.createGain(); musicBus.gain.value = 0.22;
  // music goes through a gentle lowpass (no fizz) and a small hall reverb (no dry chip sound)
  const soften = ac.createBiquadFilter(); soften.type = 'lowpass'; soften.frequency.value = 6500; soften.Q.value = 0.5;
  const room = ac.createConvolver(); room.buffer = hallImpulse(2.4, 3.2);
  const wet = ac.createGain(); wet.gain.value = 0.32;
  musicBus.connect(soften); soften.connect(master); soften.connect(room); room.connect(wet); wet.connect(master);
  sfxBus = ac.createGain(); sfxBus.gain.value = 0.75; sfxBus.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function tone(freq, dur, o = {}) {
  if (!ac) return;
  const t0 = o.when != null ? o.when : ac.currentTime;
  const osc = ac.createOscillator(), g = ac.createGain();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t0 + dur);
  const v = o.vol != null ? o.vol : 0.3;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + (o.attack || 0.006));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let node = osc;
  if (o.lp) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = o.lp; osc.connect(fl); node = fl; }
  node.connect(g); g.connect(o.bus || sfxBus);
  osc.start(t0); osc.stop(t0 + dur + 0.03);
}

function noise(dur, o = {}) {
  if (!ac) return;
  const t0 = o.when != null ? o.when : ac.currentTime;
  const src = ac.createBufferSource(); src.buffer = noiseBuf;
  src.loop = true;
  const fl = ac.createBiquadFilter(); fl.type = o.filter || 'bandpass'; fl.frequency.value = o.freq || 1000; fl.Q.value = o.q || 0.8;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(o.vol != null ? o.vol : 0.2, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(fl); fl.connect(g); g.connect(o.bus || sfxBus);
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.03);
}

// ---------------------------------------------------------------- music
// Jingle Bells (public domain, 1857) as the chorus; menu is an original dombra-style gallop.
const JINGLE = [
  ['E4', 2], ['E4', 2], ['E4', 4],
  ['E4', 2], ['E4', 2], ['E4', 4],
  ['E4', 2], ['G4', 2], ['C4', 3], ['D4', 1],
  ['E4', 8],
  ['F4', 2], ['F4', 2], ['F4', 3], ['F4', 1],
  ['F4', 2], ['E4', 2], ['E4', 2], ['E4', 1], ['E4', 1],
  ['E4', 2], ['D4', 2], ['D4', 2], ['E4', 2],
  ['D4', 4], ['G4', 4],
];
const JINGLE_BASS = ['C2', 'C2', 'C2', 'C2', 'F2', 'C2', 'G2', 'G2'];
const jingleMel = [];
{ let s = 0; for (const [n, l] of JINGLE) { jingleMel[s] = [f(n), l]; s += l; } }
const MARCH = [
  ['C5', 2], ['E5', 2], ['G5', 2], ['E5', 2],
  ['C5', 2], ['E5', 2], ['G5', 4],
  ['F5', 2], ['A5', 2], ['C6', 2], ['A5', 2],
  ['F5', 2], ['A5', 2], ['G5', 4],
  ['E5', 2], ['G5', 2], ['C6', 2], ['G5', 2],
  ['D5', 2], ['G5', 2], ['B4', 2], ['D5', 2],
  ['C5', 8],
];
const MARCH_LEN = MARCH.reduce((total, [, len]) => total + len, 0);
const marchMel = [];
{ let s = 0; for (const [n, l] of MARCH) { marchMel[s] = [f(n), l]; s += l; } }
const BOSS_RIFF = ['A4', 'E5', 'G5', 'E5', 'D5', 'B4', 'G#4', 'B4'];
const KUY = [
  'D4 . D4 F4 . D4 F4 G4 A4 . A4 G4 . F4 D4 .',
  'D4 . D4 F4 . D4 F4 G4 A4 . C5 A4 . G4 F4 .',
  'G4 . G4 A4 . G4 A4 C5 D5 . C5 A4 . G4 F4 .',
  'F4 . G4 F4 . D4 F4 D4 C4 . D4 . . . . .',
].join(' ').split(' ');

// ---- soft instruments: layered, filtered voices with real envelopes and a room reverb instead of raw chip waves
// voice: oscillator layers [type, freq ratio, detune cents, level] -> lowpass (optionally swept) -> attack/decay/sustain/release
function voice(freq, dur, o = {}) {
  if (!ac) return;
  const t0 = o.when != null ? o.when : ac.currentTime;
  const a = o.attack != null ? o.attack : 0.02, rel = o.release != null ? o.release : 0.25;
  const vol = o.vol != null ? o.vol : 0.3, sus = o.sustain != null ? o.sustain : 0.6;
  const end = t0 + Math.max(dur, a + 0.02);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + a);
  g.gain.setTargetAtTime(Math.max(0.0001, vol * sus), t0 + a, o.decay != null ? o.decay : 0.15);
  g.gain.setTargetAtTime(0.0001, end, rel / 4);
  const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = o.q != null ? o.q : 0.7;
  const lp = o.lp || 4000;
  if (o.sweep) { // [from, peak, settle, time]: a filter "bloom" makes plucks and brass speak instead of buzz
    const [from, peak, settle, time] = o.sweep;
    fl.frequency.setValueAtTime(from, t0);
    fl.frequency.exponentialRampToValueAtTime(peak, t0 + Math.max(0.005, a));
    fl.frequency.exponentialRampToValueAtTime(settle, t0 + Math.max(0.01, a) + time);
  } else fl.frequency.setValueAtTime(lp, t0);
  fl.connect(g); g.connect(o.bus || musicBus);
  for (const [type, ratio, cents, level] of o.layers || [['sine', 1, 0, 1]]) {
    const osc = ac.createOscillator(), lg = ac.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq * ratio, t0); osc.detune.value = cents;
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide * ratio), t0 + dur);
    lg.gain.value = level; osc.connect(lg); lg.connect(fl);
    osc.start(t0); osc.stop(end + rel + 0.05);
  }
}
const inst = {
  // celesta / music box: sine partials, the upper ones fade first (the Nutcracker's own sound)
  bell(freq, when, vol = 0.3, len = 1.2) {
    tone(freq, len, { type: 'sine', vol, when, bus: musicBus, attack: 0.004 });
    tone(freq * 2, len * 0.45, { type: 'sine', vol: vol * 0.32, when, bus: musicBus, attack: 0.004 });
    tone(freq * 3, len * 0.22, { type: 'sine', vol: vol * 0.12, when, bus: musicBus, attack: 0.003 });
    tone(freq * 4.16, len * 0.12, { type: 'sine', vol: vol * 0.05, when, bus: musicBus, attack: 0.003 }); // a touch of glockenspiel
  },
  // string section: two detuned saws, darkened, soft bow attack
  strings(freq, dur, when, vol = 0.18, attack = 0.05) {
    voice(freq, dur, { when, vol, attack, sustain: 0.8, release: 0.35, lp: Math.min(3200, freq * 4),
      layers: [['sawtooth', 1, -7, 0.5], ['sawtooth', 1, 7, 0.5], ['sine', 1, 0, 0.6]] });
  },
  // dombra: a plucked string with a quick filter fall, not a beep
  dombra(freq, when, vol = 0.3) {
    voice(freq, 0.12, { when, vol, attack: 0.003, sustain: 0.25, decay: 0.07, release: 0.3, q: 1.2,
      sweep: [freq * 2, Math.min(5200, freq * 9), freq * 1.6, 0.22],
      layers: [['sawtooth', 1, 0, 0.6], ['triangle', 1, 4, 0.6], ['sine', 2, 0, 0.12]] });
  },
  // round bass: a sine for weight plus a soft second harmonic so phone speakers still hear the note
  bass(freq, dur, when, vol = 0.3) {
    voice(freq, dur, { when, vol, attack: 0.008, sustain: 0.45, decay: 0.12, release: 0.12, lp: 900,
      layers: [['sine', 1, 0, 1], ['triangle', 2, 0, 0.45]] });
  },
  // brass: detuned saws with a filter that opens on the attack
  brass(freq, dur, when, vol = 0.2) {
    voice(freq, dur, { when, vol, attack: 0.03, sustain: 0.7, decay: 0.12, release: 0.18, q: 0.9,
      sweep: [freq * 1.5, Math.min(4200, freq * 7), Math.min(2600, freq * 3.5), 0.18],
      layers: [['sawtooth', 1, -5, 0.5], ['sawtooth', 1, 5, 0.5]] });
  },
  timpani(freq, when, vol = 0.35) {
    tone(freq, 0.7, { type: 'sine', vol, when, bus: musicBus, slide: freq * 0.85, attack: 0.004 });
    tone(freq * 1.5, 0.25, { type: 'sine', vol: vol * 0.25, when, bus: musicBus, attack: 0.004 });
    noise(0.12, { filter: 'lowpass', freq: 500, vol: vol * 0.4, when, bus: musicBus });
  },
  sleigh(when, vol = 0.04) { noise(0.06, { filter: 'highpass', freq: 8000, vol, when, bus: musicBus }); },
};

const MARCH_BASS = ['C3', 'C3', 'F2', 'C3', 'C3', 'G2', 'C3']; // one root per 8-step bar of MARCH

const TRACKS = {
  menu: {
    stepDur: 0.115,
    play(step, when) {
      const n = KUY[step % KUY.length];
      if (n !== '.') inst.dombra(f(n), when);
      if (step % 16 === 0) inst.strings(f('D3'), 16 * 0.115, when, 0.07, 0.4); // a soft drone under the gallop
      if (step % 4 === 0) inst.bass(f('D2'), 0.25, when, 0.26);
    },
  },
  jingle: {
    stepDur: 0.2,
    play(step, when, dur) {
      const s = step % 64;
      const m = jingleMel[s];
      if (m) {
        inst.bell(m[0] * 2, when, 0.2, m[1] * dur * 2);
        inst.strings(m[0], m[1] * dur * 0.95, when, 0.12, 0.03);
      }
      if (s % 4 === 0) inst.bass(f(JINGLE_BASS[Math.floor(s / 8)]), 0.4, when, 0.3);
      if (s % 2 === 0) inst.sleigh(when);
    },
  },
  jingle2: { // same tune, faster, with a drone for a gritty "coal district" feel
    stepDur: 0.165,
    play(step, when, dur) {
      TRACKS.jingle.play(step, when, dur);
      if (step % 8 === 0) inst.strings(f('A2'), 8 * dur, when, 0.06, 0.3);
    },
  },
  march: {
    stepDur: 0.18,
    play(step, when, dur) {
      const s = step % MARCH_LEN;
      const m = marchMel[s];
      if (m) {
        inst.strings(m[0], m[1] * dur * 0.85, when, 0.15, 0.025);
        inst.bell(m[0], when, 0.16, m[1] * dur * 2.2);
      }
      const root = f(MARCH_BASS[Math.floor(s / 8) % MARCH_BASS.length]);
      if (s % 4 === 0) inst.bass(root, 0.32, when, 0.3);
      if (s % 8 === 0) inst.timpani(root / 2, when, 0.22);
      if (s % 4 === 2) inst.sleigh(when, 0.03);
    },
  },
  boss: {
    stepDur: 0.15,
    play(step, when, dur) {
      const roots = ['A2', 'C3', 'G2', 'E2'];
      const s = step % 32;
      const root = f(roots[Math.floor(s / 8)]);
      // driving eighths: a low pulse and the same note an octave up so small speakers carry it
      inst.bass(root, 0.14, when, 0.16);
      inst.strings(root * 2, 0.11, when, 0.11, 0.01);
      if (s % 8 === 0) {
        inst.brass(root * 4, 0.5, when, 0.12);
        inst.brass(root * 6, 0.5, when, 0.08);
        inst.timpani(root, when, 0.3);
      }
      if (s % 8 === 4) inst.timpani(root, when, 0.18);
      // the Mouse King's riff, one note per beat over Am / C / G / E
      if (s % 4 === 0) inst.brass(f(BOSS_RIFF[s / 4]), 3.2 * dur, when, 0.2);
      if (s % 4 === 2) inst.sleigh(when, 0.05);
    },
  },
};

let trackName = null, track = null, timer = null, nextTime = 0, stepN = 0;
function schedule() {
  if (!ac || !track) return;
  while (nextTime < ac.currentTime + 0.4) {
    track.play(stepN, nextTime, track.stepDur);
    stepN++; nextTime += track.stepDur;
  }
}
// Recorded tracks: short CC BY / Pixabay-licensed files in assets/music (credited in README). They stream through an <audio> element
// into the master bus, so mute applies; if the file cannot load, the synth fallback plays instead.
const RECORDED = {
  story: { src: new URL('../assets/music/jingle-bells-kevin-macleod.mp3', import.meta.url).href, vol: 0.35, fallback: 'jingle' },
  ice: { src: new URL('../assets/music/fairy-dance-abramovichalex.mp3', import.meta.url).href, vol: 0.15, fallback: 'march' },
  victory: { src: new URL('../assets/music/festive-splendor-lilliben.mp3', import.meta.url).href, vol: 0.17, fallback: 'menu', then: 'menu' },
};
let recEl = null, recGain = null, recStop = 0;
function playRecorded(name) {
  const r = RECORDED[name];
  try {
    if (!recEl) {
      recEl = new Audio(); recEl.preload = 'auto';
      recGain = ac.createGain(); ac.createMediaElementSource(recEl).connect(recGain); recGain.connect(master);
    }
    clearTimeout(recStop);
    recEl.onerror = () => { if (trackName === name) startSynth(r.fallback); };
    recEl.onended = () => { if (trackName === name && r.then) playMusic(r.then); }; // a one-shot clip hands over when done
    if (recEl.src !== r.src) recEl.src = r.src;
    recEl.currentTime = 0;
    recGain.gain.cancelScheduledValues(ac.currentTime); recGain.gain.setValueAtTime(r.vol, ac.currentTime);
    const p = recEl.play();
    if (p && p.catch) p.catch(() => { if (trackName === name) startSynth(r.fallback); });
  } catch (e) { startSynth(r.fallback); }
}
function stopRecorded() {
  if (!recEl || recEl.paused) return;
  recGain.gain.setTargetAtTime(0.0001, ac.currentTime, 0.12); // a quick fade, not a cut
  clearTimeout(recStop);
  recStop = setTimeout(() => recEl.pause(), 600);
}
function startSynth(name) {
  if (timer) clearInterval(timer);
  track = TRACKS[name]; stepN = 0; nextTime = ac.currentTime + 0.12;
  timer = setInterval(schedule, 80);
}
function playMusic(name) {
  if (!ac || trackName === name) return;
  stopMusic();
  trackName = name;
  if (RECORDED[name]) playRecorded(name); else startSynth(name);
}
function stopMusic() { if (timer) clearInterval(timer); timer = null; track = null; trackName = null; stopRecorded(); }

// ---------------------------------------------------------------- sfx
const last = {};
const gate = (name, ms) => { const n = performance.now(); if (last[name] && n - last[name] < ms) return false; last[name] = n; return true; };

const sfx = {
  click() { tone(620, 0.06, { type: 'square', vol: 0.12 }); },
  rollStart() { noise(0.1, { freq: 500, vol: 0.2 }); },
  rollStep(m) { noise(0.08, { freq: 500 + m * 160, vol: 0.22 }); tone(180 + m * 40, 0.06, { type: 'sine', vol: 0.08 }); },
  place() { tone(150, 0.2, { slide: 55, vol: 0.55 }); noise(0.14, { filter: 'lowpass', freq: 500, vol: 0.3 }); },
  trap() { noise(0.2, { freq: 900, vol: 0.25 }); tone(300, 0.15, { slide: 120, vol: 0.2 }); },
  repack() { noise(0.1, { freq: 800, vol: 0.2 }); tone(300, 0.12, { slide: 480, vol: 0.2 }); },
  throw() { if (!gate('throw', 60)) return; noise(0.05, { filter: 'highpass', freq: 3500, vol: 0.1 }); tone(520, 0.06, { slide: 300, vol: 0.06 }); },
  hit() { if (!gate('hit', 40)) return; noise(0.05, { freq: 1300, vol: 0.16 }); },
  kill() {
    if (!gate('kill', 50)) return;
    const t0 = ac ? ac.currentTime : 0;
    tone(900, 0.08, { slide: 1500, vol: 0.14, when: t0 });
    tone(1500, 0.1, { slide: 700, vol: 0.14, when: t0 + 0.07 });
  },
  slip() { if (!gate('slip', 120)) return; tone(1800, 0.25, { slide: 350, vol: 0.14 }); },
  leak() { tone(240, 0.45, { slide: 100, type: 'sawtooth', vol: 0.25, lp: 900 }); },
  melt() { if (!gate('melt', 200)) return; noise(0.3, { filter: 'highpass', freq: 3200, vol: 0.14 }); },
  crack() { noise(0.16, { filter: 'lowpass', freq: 3000, vol: 0.6 }); tone(130, 0.35, { slide: 45, type: 'square', vol: 0.35 }); },
  wave() { tone(220, 0.35, { type: 'sawtooth', vol: 0.16, lp: 1200 }); tone(330, 0.35, { type: 'sawtooth', vol: 0.12, lp: 1200 }); },
  boss() { tone(110, 0.9, { type: 'sawtooth', vol: 0.3, lp: 600, slide: 80 }); noise(0.6, { filter: 'lowpass', freq: 400, vol: 0.4 }); },
  win() { // "jingle bells, jingle bells, jingle all the way" + a C-major chord; starts after the midnight bell's first strike
    if (!ac) return; const t0 = ac.currentTime + 0.9, b = 0.14;
    const mel = [['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['E5', 1], ['E5', 2], ['E5', 1], ['G5', 1], ['C5', 1.5], ['D5', 0.5], ['E5', 3]];
    let t = t0;
    for (const [n, l] of mel) { tone(f(n), l * b * 1.6, { type: 'triangle', vol: 0.32, when: t }); tone(f(n) * 2, l * b, { vol: 0.08, when: t }); t += l * b; }
    for (const n of ['C4', 'E4', 'G4', 'C5']) tone(f(n), 1.4, { type: 'triangle', vol: 0.16, when: t, attack: 0.02 });
    for (let i = 0; i < 6; i++) tone(f('C7') * (1 + i * 0.12), 0.25, { vol: 0.04, when: t + i * 0.06 }); // sleigh-bell sparkle
    noise(0.8, { filter: 'highpass', freq: 7000, vol: 0.08, when: t });
  },
  lose() { // sad trombone: wah, wah, wah, waaah
    if (!ac) return; const t0 = ac.currentTime;
    [['G3', 0], ['F#3', 0.42], ['F3', 0.84]].forEach(([n, d]) => tone(f(n), 0.38, { type: 'sawtooth', vol: 0.22, lp: 800, when: t0 + d, attack: 0.04 }));
    for (let i = 0; i < 6; i++) tone(f('E3') * (i % 2 ? 0.985 : 1), 0.22, { type: 'sawtooth', vol: 0.2, lp: 700, when: t0 + 1.26 + i * 0.18, attack: 0.03 }); // wobble
  },
  firework() { // rocket whistle
    if (!ac || !gate('firework', 120)) return; const t0 = ac.currentTime;
    tone(500 + Math.random() * 200, 0.5, { slide: 1500 + Math.random() * 400, vol: 0.05, when: t0 });
    noise(0.45, { filter: 'highpass', freq: 5000, vol: 0.04, when: t0 });
  },
  burst() { // pop + crackle
    if (!ac || !gate('burst', 90)) return; const t0 = ac.currentTime;
    noise(0.35, { filter: 'lowpass', freq: 700, vol: 0.5, when: t0 }); tone(90, 0.3, { slide: 45, vol: 0.3, when: t0 });
    for (let i = 0; i < 7; i++) noise(0.03, { filter: 'highpass', freq: 4000 + Math.random() * 3000, vol: 0.12, when: t0 + 0.18 + i * 0.07 + Math.random() * 0.05 });
  },
  crash() { // glass ornaments shattering
    if (!ac) return; const t0 = ac.currentTime;
    noise(0.5, { filter: 'highpass', freq: 2500, vol: 0.45, when: t0 });
    noise(0.25, { filter: 'lowpass', freq: 400, vol: 0.4, when: t0 });
    for (let i = 0; i < 8; i++) tone(2200 + Math.random() * 2500, 0.18, { vol: 0.06, when: t0 + 0.05 + i * 0.06 + Math.random() * 0.04 });
  },
  miceLaugh() { // a chorus of squeaky "hee-hee-hee"
    if (!ac) return; const t0 = ac.currentTime;
    for (let v = 0; v < 3; v++) for (let i = 0; i < 5; i++) {
      const base = 1100 + v * 260 + Math.random() * 80, at = t0 + v * 0.09 + i * 0.13;
      tone(base, 0.08, { slide: base * 1.35, type: 'triangle', vol: 0.07, when: at });
    }
  },
  newMouse() { // a squeaky "who's that?": two quick squeaks and a pluck
    if (!ac) return; const t0 = ac.currentTime;
    tone(1300, 0.09, { slide: 1900, vol: 0.12, when: t0 }); tone(1500, 0.1, { slide: 2200, vol: 0.12, when: t0 + 0.12 });
    tone(f('A4'), 0.3, { type: 'triangle', vol: 0.25, when: t0 + 0.26 }); tone(f('E5'), 0.35, { type: 'triangle', vol: 0.2, when: t0 + 0.38 });
  },
  build() { // the build phase starts: three hammer knocks and a rising "your move"
    if (!ac) return; const t0 = ac.currentTime;
    for (let i = 0; i < 3; i++) { noise(0.07, { filter: 'lowpass', freq: 900, vol: 0.45, when: t0 + i * 0.16 }); tone(210, 0.08, { slide: 140, vol: 0.25, when: t0 + i * 0.16 }); }
    tone(f('C5'), 0.18, { type: 'triangle', vol: 0.22, when: t0 + 0.55 }); tone(f('G5'), 0.3, { type: 'triangle', vol: 0.22, when: t0 + 0.7 });
  },
  fight() { // build over, the night goes on: a short horn call + snare
    if (!ac) return; const t0 = ac.currentTime;
    [['G3', 0, 0.12], ['G3', 0.14, 0.12], ['C4', 0.28, 0.45]].forEach(([n, d, l]) => { tone(f(n), l, { type: 'sawtooth', vol: 0.2, lp: 1600, when: t0 + d }); tone(f(n) * 1.5, l, { type: 'sawtooth', vol: 0.08, lp: 1600, when: t0 + d }); });
    noise(0.15, { filter: 'highpass', freq: 2500, vol: 0.2, when: t0 + 0.28 });
  },
  event(type) { // each night event has its own sting
    if (!ac) return; const t0 = ac.currentTime;
    if (type === 'snow') { // soft celesta sparkle
      ['E6', 'C6', 'G5', 'C6', 'E6', 'G6'].forEach((n, i) => tone(f(n), 0.5, { vol: 0.12, when: t0 + i * 0.09 }));
      noise(1.2, { filter: 'highpass', freq: 8000, vol: 0.05, when: t0 });
    } else if (type === 'ice') { // glass cracks, then a cold ring
      for (let i = 0; i < 3; i++) noise(0.06, { filter: 'highpass', freq: 3500, vol: 0.35, when: t0 + i * 0.11 });
      tone(2600, 0.5, { slide: 1700, type: 'square', vol: 0.04, when: t0 + 0.05 });
      tone(f('B6'), 1.0, { vol: 0.1, when: t0 + 0.35 }); tone(f('F#6'), 1.0, { vol: 0.08, when: t0 + 0.42 });
    } else if (type === 'dark') { // the moon goes out: a falling low drone and a gust of wind
      tone(f('A2'), 1.8, { type: 'sawtooth', vol: 0.22, lp: 500, slide: f('A1'), when: t0, attack: 0.15 });
      tone(f('D#3'), 1.6, { type: 'sawtooth', vol: 0.1, lp: 500, slide: f('D#2'), when: t0 + 0.1, attack: 0.15 }); // tritone = unease
      noise(1.8, { freq: 420, q: 0.6, vol: 0.18, when: t0 + 0.1 });
    } else if (type === 'coal') { // the mine: a deep rumble and two pickaxe clinks
      noise(1.4, { filter: 'lowpass', freq: 160, vol: 0.55, when: t0 });
      tone(70, 0.9, { slide: 45, vol: 0.35, when: t0 });
      tone(1650, 0.12, { type: 'square', vol: 0.07, lp: 4000, when: t0 + 0.35 }); tone(1500, 0.12, { type: 'square', vol: 0.07, lp: 4000, when: t0 + 0.7 });
    }
  },
  deny() { tone(160, 0.12, { type: 'square', vol: 0.12 }); },
  rumble(size) { if (!gate('rumble', 90)) return; noise(0.16, { filter: 'lowpass', freq: 160 + size * 140, vol: 0.06 + 0.12 * Math.min(1, size) }); },
  thud(size) { tone(120 - size * 30, 0.22, { slide: 40, vol: 0.25 + 0.2 * Math.min(1, size) }); noise(0.12, { filter: 'lowpass', freq: 700, vol: 0.25 }); },
  shatter() { noise(0.18, { filter: 'highpass', freq: 1800, vol: 0.3 }); tone(700, 0.1, { slide: 250, type: 'square', vol: 0.08 }); },
  strike() {
    if (!ac) return; const t0 = ac.currentTime;
    ['G4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => tone(f(n), 0.35, { type: 'square', vol: 0.12, lp: 3000, when: t0 + i * 0.07 }));
    noise(0.5, { filter: 'highpass', freq: 6000, vol: 0.12, when: t0 });
  },
  chime() { // one soft strike: a new hour of the night
    if (!ac) return; const t0 = ac.currentTime;
    tone(f('G4'), 1.2, { vol: 0.16, when: t0 }); tone(f('G4') * 2.76, 0.7, { vol: 0.05, when: t0 });
  },
  bell() {
    if (!ac) return; const t0 = ac.currentTime;
    for (let i = 0; i < 3; i++) { tone(f('C5'), 1.6, { vol: 0.25, when: t0 + i * 0.6 }); tone(f('C5') * 2.76, 1.0, { vol: 0.08, when: t0 + i * 0.6 }); }
  },
};

export const audio = {
  init,
  resume() { init(); if (ac && ac.state === 'suspended') ac.resume(); },
  isMuted: () => muted,
  setMuted(m) {
    muted = m;
    try { localStorage.setItem('nsn_muted', m ? '1' : '0'); } catch (e) { /* ignore */ }
    if (master) master.gain.value = m ? 0 : 0.9;
  },
  playMusic, stopMusic, sfx,
  get music() { return trackName; }, // the track playing now, or null
  get ready() { return !!ac; },
};
