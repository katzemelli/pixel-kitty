// ---------- sound: all synthesised with WebAudio, so there's nothing to download ----------
const sound = {
  enabled: true, ac: null, master: null, white: null, brown: null, purrGain: null, rainGain: null,
  start() {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    this.ac = ac;
    this.master = ac.createGain();
    this.master.gain.value = this.enabled ? 0.8 : 0;
    this.master.connect(ac.destination);
    // two seconds of white noise, and a "brown" (deeper, rumblier) version of it
    const len = ac.sampleRate * 2;
    this.white = ac.createBuffer(1, len, ac.sampleRate);
    this.brown = ac.createBuffer(1, len, ac.sampleRate);
    const w = this.white.getChannelData(0), b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02;
      b[i] = last * 3.5;
    }
    // purr: low rumble pulsing 24 times a second
    const purrSrc = this.loop(this.brown);
    const purrLow = this.filter("lowpass", 180);
    const rumble = ac.createGain(); rumble.gain.value = 0.5;
    const lfo = ac.createOscillator(); lfo.frequency.value = 24;
    const lfoDepth = ac.createGain(); lfoDepth.gain.value = 0.5;
    lfo.connect(lfoDepth).connect(rumble.gain);
    lfo.start();
    this.purrGain = ac.createGain(); this.purrGain.gain.value = 0;
    purrSrc.connect(purrLow).connect(rumble).connect(this.purrGain).connect(this.master);
    // rain on the window: individual drops (see playRainDrops) over a very faint, distant wash
    this.rainGain = ac.createGain(); this.rainGain.gain.value = 0;
    this.rainGain.connect(this.master);
    const wash = ac.createGain(); wash.gain.value = 0.12;
    this.loop(this.brown).connect(this.filter("lowpass", 700)).connect(wash).connect(this.rainGain);
    this.rainGain.gain.setTargetAtTime(1, ac.currentTime, 1.5);
    // the fireplace: just its crackles, faintly, as if from the TV
    this.fireBus = ac.createGain();
    this.fireBus.gain.value = 0;
    this.fireBus.connect(this.filter("lowpass", 5000)).connect(this.master);
  },
  loop(buffer) {
    const src = this.ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = Math.random();  // so the loops don't line up with each other
    src.start(0, Math.random() * 2);
    return src;
  },
  filter(type, freq, q = 1) {
    const f = this.ac.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    return f;
  },
  unlock() {
    if (!this.enabled) return;
    if (!this.ac) this.start();
    if (this.ac.state === "suspended") this.ac.resume();
  },
  ok() {
    return this.enabled && this.ac && this.ac.state === "running";
  },
  setEnabled(on) {
    this.enabled = on;
    try { localStorage.setItem("pixelkitty.sound", on ? "on" : "off"); } catch {}
    this.unlock();
    if (this.ac) this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ac.currentTime, 0.1);
  },
  purr(level) {  // 0 = quiet, 1 = full purr
    if (this.ac) this.purrGain.gain.setTargetAtTime(this.enabled ? 1.1 * level : 0, this.ac.currentTime, 0.3);
  },
  // A short burst of filtered noise with a quick attack and decay.
  burst(t, dur, type, freq, gain, q = 1, buffer = this.white, dest = this.master) {
    const src = this.ac.createBufferSource();
    src.buffer = buffer;
    const env = this.ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + Math.min(0.01, dur / 4));
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(this.filter(type, freq, q)).connect(env).connect(dest);
    src.start(t, Math.random() * 1.5);
    src.stop(t + dur + 0.05);
  },
  tone(t, dur, type, f0, f1, gain, dest = this.master) {
    const osc = this.ac.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const env = this.ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  },
};
try { sound.enabled = localStorage.getItem("pixelkitty.sound") !== "off"; } catch {}

const soundButton = document.getElementById("sound");
soundButton.textContent = `sound: ${sound.enabled ? "on" : "off"}`;
soundButton.addEventListener("click", () => {
  sound.setEnabled(!sound.enabled);
  soundButton.textContent = `sound: ${sound.enabled ? "on" : "off"}`;
});
// Browsers only allow sound after the visitor has clicked or pressed something.
for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, () => sound.unlock());

// Rain drops tapping softly on the window: tiny, slightly different ticks (no tones, so nothing sounds like a bird).
function playRainDrop() {
  if (!sound.ok()) return;
  const t = sound.ac.currentTime + Math.random() * 0.03;
  sound.burst(t, 0.006 + Math.random() * 0.012, "bandpass", 900 + Math.random() * 2400, 0.02 + Math.random() * 0.06,
    2 + Math.random() * 3, sound.white, sound.rainGain);
}

// Thunder, far away: no crack, just a soft, long, rolling rumble.
function playThunder() {
  if (!sound.ok()) return;
  const ac = sound.ac, t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = sound.brown;
  src.loop = true;
  const low = sound.filter("lowpass", 260);
  low.frequency.setValueAtTime(260, t);
  low.frequency.exponentialRampToValueAtTime(80, t + 5);
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(0.32, t + 0.6);
  let at = t + 0.6;
  for (let i = 0; i < 3; i++) {   // it rolls: swelling and fading a few times
    env.gain.linearRampToValueAtTime(0.18 * (1 - i / 4), at += 0.5 + Math.random() * 0.5);
    env.gain.linearRampToValueAtTime(0.3 * (1 - i / 4), at += 0.4 + Math.random() * 0.4);
  }
  env.gain.linearRampToValueAtTime(0, at + 2);
  src.connect(low).connect(env).connect(sound.master);
  src.start(t, Math.random() * 1.5);
  src.stop(at + 2.1);
}

// A tiny wet lick.
function playLick() {
  if (!sound.ok()) return;
  sound.burst(sound.ac.currentTime, 0.035, "bandpass", 1400 + Math.random() * 600, 0.03, 1.2);
}

// Claws in the fabric: a soft little scritch.
function playScratch() {
  if (!sound.ok()) return;
  const t = sound.ac.currentTime;
  sound.burst(t, 0.05, "bandpass", 3000 + Math.random() * 1500, 0.035, 1.5);
  sound.burst(t + 0.04, 0.04, "bandpass", 2500 + Math.random() * 1500, 0.02, 1.5);
}

// Soft little paw steps.
function playStep(running) {
  if (!sound.ok()) return;
  sound.burst(sound.ac.currentTime, 0.05, "lowpass", 500 + Math.random() * 300, running ? 0.09 : 0.06, 1, sound.brown);
}

// Landing from a jump.
function playThump() {
  if (!sound.ok()) return;
  sound.burst(sound.ac.currentTime, 0.12, "lowpass", 260, 0.3, 1, sound.brown);
}

// A meow: a buzzy voice shaped by two moving "mouth" filters — mee-ow.
// kind: "meow" (hello), "ask" (rises at the end, a question), "trill" (happy mrrp), "grumpy" (low and long)
function playMeow(kind = "meow") {
  if (!sound.ok()) return;
  const ac = sound.ac, t = ac.currentTime + 0.02;
  const shape = {
    meow: { f: 560, len: 0.5, up: 1.45, end: 0.75, vol: 0.34 },
    ask: { f: 600, len: 0.65, up: 1.3, end: 1.35, vol: 0.3 },
    trill: { f: 680, len: 0.22, up: 1.2, end: 1.1, vol: 0.26 },
    grumpy: { f: 380, len: 0.8, up: 1.2, end: 0.65, vol: 0.3 },
    yawn: { f: 420, len: 0.75, up: 1.15, end: 0.55, vol: 0.18 },
  }[kind];
  const p = 0.92 + Math.random() * 0.16;  // every meow a little different
  const f0 = shape.f * p, len = shape.len;
  const osc = ac.createOscillator();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(f0, t);
  osc.frequency.linearRampToValueAtTime(f0 * shape.up, t + len * 0.35);
  osc.frequency.linearRampToValueAtTime(f0 * shape.end, t + len);
  const vib = ac.createOscillator(); vib.frequency.value = kind === "trill" ? 28 : 6;
  const vibDepth = ac.createGain(); vibDepth.gain.value = kind === "trill" ? 40 : 10;
  vib.connect(vibDepth).connect(osc.frequency);
  const f1 = sound.filter("bandpass", 700, 5), f2 = sound.filter("bandpass", 1800, 7);
  f1.frequency.setValueAtTime(600, t);
  f1.frequency.linearRampToValueAtTime(1300, t + len * 0.4);
  f1.frequency.linearRampToValueAtTime(800, t + len);
  f2.frequency.setValueAtTime(1700, t);
  f2.frequency.linearRampToValueAtTime(2500, t + len * 0.4);
  f2.frequency.linearRampToValueAtTime(1500, t + len);
  const mouth = sound.filter("lowpass", 500);  // starts closed ("m") and opens
  mouth.frequency.setValueAtTime(500, t);
  mouth.frequency.linearRampToValueAtTime(4000, t + 0.09);
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(shape.vol, t + 0.05);
  env.gain.setValueAtTime(shape.vol, t + len * 0.7);
  env.gain.linearRampToValueAtTime(0, t + len);
  osc.connect(mouth);
  mouth.connect(f1).connect(env);
  mouth.connect(f2).connect(env);
  env.connect(sound.master);
  osc.start(t); vib.start(t);
  osc.stop(t + len + 0.05); vib.stop(t + len + 0.05);
}

// A little "ek" as she chatters at a bird: a quick chirpy blip with a soft click.
function playChatter() {
  if (!sound.ok()) return;
  const t = sound.ac.currentTime, f = 1000 + Math.random() * 300;
  sound.tone(t, 0.06, "triangle", f, f * 0.7, 0.08);
  sound.burst(t, 0.015, "bandpass", 2500, 0.04, 2);
}

// A bird on the TV: a few quick tweets.
function playBirdSong() {
  if (!sound.ok()) return;
  const n = 2 + Math.floor(Math.random() * 3), base = 2600 + Math.random() * 1400;
  let t = sound.ac.currentTime;
  for (let i = 0; i < n; i++) {
    const f = base * (0.9 + Math.random() * 0.25);
    sound.tone(t, 0.07, "sine", f, f * 1.5, 0.04);
    sound.tone(t + 0.06, 0.05, "sine", f * 1.4, f * 0.9, 0.028);
    t += 0.1 + Math.random() * 0.06;
  }
}

// Fireplace crackles: little clusters of sharp pops, and now and then a bigger snap of the wood.
function playCrackle() {
  if (!sound.ok()) return;
  let t = sound.ac.currentTime;
  const pops = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < pops; i++) {
    sound.burst(t, 0.003 + Math.random() * 0.006, "bandpass", 2000 + Math.random() * 4000, 0.015 + Math.random() * 0.035,
      2 + Math.random() * 4, sound.white, sound.fireBus);
    t += 0.02 + Math.random() * 0.08;
  }
  if (Math.random() < 0.04) {  // a little snap of the wood
    sound.burst(t, 0.02, "bandpass", 1200 + Math.random() * 600, 0.06, 3, sound.white, sound.fireBus);
  }
}

function playStatic() {    // changing the channel
  if (!sound.ok()) return;
  sound.burst(sound.ac.currentTime, 0.28, "bandpass", 3000, 0.08, 0.6);
}

function playClick() {     // the lamp switch
  if (!sound.ok()) return;
  const t = sound.ac.currentTime;
  sound.burst(t, 0.012, "highpass", 2500, 0.15);
  sound.burst(t + 0.05, 0.01, "highpass", 3500, 0.08);
}

function playCrash(kind) { // something hits the floor
  if (!sound.ok()) return;
  const t = sound.ac.currentTime;
  sound.burst(t, 0.15, "lowpass", 400, 0.35, 1, sound.brown);
  if (kind === "water") {
    for (let i = 0; i < 3; i++) sound.tone(t + i * 0.04, 0.25, "sine", 2400 + i * 700, 2200 + i * 650, 0.04);  // glass clink
    sound.burst(t + 0.03, 0.35, "bandpass", 1200, 0.12, 0.8);  // splash
  } else {
    for (let i = 0; i < 4; i++) sound.burst(t + i * 0.035, 0.06, "bandpass", 1800 + Math.random() * 1500, 0.12, 3);  // pot shards
  }
}

// ---------- lofi on the city channel: a slow, dusty loop, played live ----------
const LOFI_BPM = 72;
const LOFI_CHORDS = [   // [bass note, chord] as MIDI note numbers: Dm9, G13, Cmaj9, Am7
  [38, [53, 57, 60, 64]],
  [43, [53, 59, 64]],
  [36, [52, 55, 59, 62]],
  [45, [55, 60, 64]],
];
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const lofi = { bus: null, wow: null, nextTime: 0, step: 0, playing: false };

function lofiSetup() {
  const ac = sound.ac;
  lofi.bus = ac.createGain();
  lofi.bus.gain.value = 0;
  lofi.bus.connect(sound.filter("lowpass", 2600)).connect(sound.master);  // warm, like it's coming from the old TV
  const wow = ac.createOscillator();                                       // a slow tape wobble on the keys
  wow.frequency.value = 0.35;
  lofi.wow = ac.createGain();
  lofi.wow.gain.value = 8;  // cents
  wow.connect(lofi.wow);
  wow.start();
}

// A soft electric piano note.
function lofiKey(t, note, dur, vel) {
  const ac = sound.ac;
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(vel, t + 0.015);
  env.gain.exponentialRampToValueAtTime(vel * 0.35, t + 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  env.connect(lofi.bus);
  for (const [type, mult, level] of [["sine", 1, 1], ["triangle", 2, 0.12]]) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = midi(note) * mult;
    lofi.wow.connect(o.detune);
    const g = ac.createGain();
    g.gain.value = level;
    o.connect(g).connect(env);
    o.start(t);
    o.stop(t + dur + 0.05);
  }
}

function lofiBass(t, note, dur) {
  const ac = sound.ac;
  const o = ac.createOscillator();
  o.frequency.value = midi(note);
  const env = ac.createGain();
  env.gain.setValueAtTime(0, t);
  env.gain.linearRampToValueAtTime(0.16, t + 0.03);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(env).connect(lofi.bus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// One eighth note of the loop: chords, bass, lazy drums, the odd music-box note and some vinyl crackle.
function lofiStep(t, step) {
  const eighth = 30 / LOFI_BPM;
  const e = step % 8;
  const [bass, chord] = LOFI_CHORDS[Math.floor(step / 8) % LOFI_CHORDS.length];
  if (e === 0) chord.forEach((n, i) => lofiKey(t + i * 0.025, n, eighth * 7, 0.045));   // strummed, not all at once
  if (e === 5) chord.forEach((n, i) => lofiKey(t + i * 0.02, n, eighth * 3, 0.022));
  if (e === 0) lofiBass(t, bass, eighth * 5);
  if (e === 6) lofiBass(t, bass + 7, eighth * 2);
  if (e === 0 || e === 5) sound.tone(t, 0.3, "sine", 110, 40, 0.35, lofi.bus);            // kick
  if (e === 2 || e === 6) {                                                                // snare
    sound.burst(t, 0.2, "bandpass", 1800, 0.07, 0.8, sound.white, lofi.bus);
    sound.tone(t, 0.1, "triangle", 200, 150, 0.03, lofi.bus);
  }
  if (Math.random() < 0.85) sound.burst(t, 0.04, "highpass", 7000, 0.012 + Math.random() * 0.012, 1, sound.white, lofi.bus);  // hats
  if (Math.random() < (e % 2 ? 0.1 : 0.22)) {
    lofiKey(t, chord[Math.floor(Math.random() * chord.length)] + 12, eighth * 2, 0.03);
  }
  for (let i = 0; i < 2; i++) {
    if (Math.random() < 0.4) sound.burst(t + Math.random() * eighth, 0.004, "highpass", 3000, 0.02, 1, sound.white, lofi.bus);
  }
}

function updateMusic() {
  if (!lofi.bus) lofiSetup();
  const ac = sound.ac;
  const on = channel() === "city";
  if (on !== lofi.playing) {
    lofi.playing = on;
    lofi.bus.gain.setTargetAtTime(on ? 0.55 : 0, ac.currentTime, on ? 0.6 : 0.12);
    if (on) { lofi.nextTime = ac.currentTime + 0.1; lofi.step = 0; }
  }
  if (!on) return;
  const eighth = 30 / LOFI_BPM;
  if (lofi.nextTime < ac.currentTime - 0.1) lofi.nextTime = ac.currentTime + 0.05;  // we were paused: skip ahead, don't cram
  while (lofi.nextTime < ac.currentTime + 0.25) {   // schedule a little ahead, so it never stutters
    lofiStep(lofi.nextTime + (lofi.step % 2 ? eighth * 0.16 : 0), lofi.step);   // swung offbeats
    lofi.nextTime += eighth;
    lofi.step++;
  }
}

// ---------- the storm: now and then lightning, and a soft roll of thunder after it ----------
const storm = { nextStrike: performance.now() + 25000 + Math.random() * 20000, flashAt: -Infinity };

function updateStorm(now) {
  if (now < storm.nextStrike) return;
  storm.nextStrike = now + 40000 + Math.random() * 50000;
  storm.flashAt = now;
  setTimeout(playThunder, 1200 + Math.random() * 2000);   // it's far away: the sound comes a little later
}

// How bright the lightning is right now: two quick flickers, then fading.
function lightning(now) {
  const t = now - storm.flashAt;
  if (t < 0 || t > 700) return 0;
  if (t < 70) return 0.9;
  if (t < 140) return 0.15;
  if (t < 220) return 0.7;
  return 0.7 * (1 - (t - 220) / 480);
}

// Little sounds that come from what's going on in the room.
const ambience = { lastWalkFrame: -1, lastMode: "", nextMeow: performance.now() + 15000, nextChirp: 0, nextCrackle: 0, fireOn: false };

function updateSounds(now) {
  if (!sound.ok()) return;
  updateMusic();
  // rain on the glass, always: about 18 drops a second, at random
  const dt = Math.min(0.1, (now - (ambience.lastTick || now)) / 1000);
  ambience.lastTick = now;
  for (let n = Math.random() < (dt * 18) % 1 ? Math.ceil(dt * 18) : Math.floor(dt * 18); n > 0; n--) playRainDrop();
  if (cat.mode === "walk") {
    const frame = Math.floor(now / (cat.running ? 90 : 160)) % 4;
    if (frame !== ambience.lastWalkFrame && frame % 2 === 0) playStep(cat.running);
    ambience.lastWalkFrame = frame;
  }
  if (ambience.lastMode === "jump" && cat.mode !== "jump") playThump();
  ambience.lastMode = cat.mode;
  if (cat.mode === "sit" && cat.place === "floor" && now > ambience.nextMeow) {
    ambience.nextMeow = now + 25000 + Math.random() * 35000;
    playMeow("meow");
  }
  if (channel() === "birds" && now > ambience.nextChirp) {
    ambience.nextChirp = now + 700 + Math.random() * 2500;
    playBirdSong();
  }
  const fireOn = channel() === "fire";
  if (fireOn !== ambience.fireOn) {   // fade the flames in and out with the channel
    ambience.fireOn = fireOn;
    sound.fireBus.gain.setTargetAtTime(fireOn ? 1 : 0, sound.ac.currentTime, fireOn ? 0.5 : 0.1);
  }
  if (fireOn && now > ambience.nextCrackle) {
    ambience.nextCrackle = now + 250 + Math.random() * 1400;   // ever so lightly
    playCrackle();
  }
}
