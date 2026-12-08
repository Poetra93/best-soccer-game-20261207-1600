// Synthesized match audio: whistle, kicks, tackles, crowd and goal roar.
export function createMatchAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let muted = false;
  function ensureAudio() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ctx.destination);
    startCrowdBed();
    return true;
  }
  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * seconds)), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }
  function startCrowdBed() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(3);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = 620; filter.Q.value = 0.45;
    crowdGain = ctx.createGain(); crowdGain.gain.value = 0.018;
    source.connect(filter).connect(crowdGain).connect(master);
    source.start();
  }
  function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  function noiseBurst(dur, freq, gain, delay = 0, q = 0.8) {
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(dur + 0.05);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass"; filter.frequency.value = freq; filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    source.connect(filter).connect(g).connect(master);
    source.start(t); source.stop(t + dur + 0.05);
  }
  function setCrowdExcitement(level) {
    if (!ctx || !crowdGain) return;
    crowdGain.gain.setTargetAtTime(0.018 + Math.min(1, level) * 0.075, ctx.currentTime, 0.18);
  }
  return {
    unlock() { ensureAudio(); },
    toggleMute() {
      muted = !muted;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.55, ctx.currentTime, 0.03);
      return muted;
    },
    isMuted() { return muted; },
    setCrowdExcitement,
    whistle(long = false) {
      if (!ensureAudio()) return;
      const blasts = long ? [0, 0.22, 0.44] : [0];
      for (const d of blasts) { tone(2350, long ? 0.34 : 0.2, "square", 0.035, 2180, d); noiseBurst(0.18, 2600, 0.03, d, 4); }
    },
    kick(power = 0.5) { if (ctx) { tone(96, 0.13, "sine", 0.16 + power * 0.14, 48); noiseBurst(0.06, 900, 0.05); } },
    passTap() { if (ctx) { tone(140, 0.08, "sine", 0.09, 70); } },
    tackle() { if (ctx) { noiseBurst(0.16, 420, 0.12); tone(74, 0.16, "triangle", 0.1, 45); } },
    post() { if (ctx) { tone(1240, 0.5, "triangle", 0.11, 1180); tone(1860, 0.34, "sine", 0.05); } },
    save() { if (ctx) { noiseBurst(0.2, 700, 0.13); tone(180, 0.16, "sine", 0.09, 90); } },
    click() { if (ensureAudio()) tone(660, 0.07, "triangle", 0.07, 880); },
    goalCheer() {
      if (!ensureAudio()) return;
      setCrowdExcitement(1);
      noiseBurst(1.7, 900, 0.24, 0, 0.35);
      noiseBurst(1.2, 1400, 0.15, 0.12, 0.4);
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, "triangle", 0.09, null, i * 0.11));
    },
    groan() { if (ctx) { noiseBurst(0.8, 480, 0.1, 0, 0.4); tone(220, 0.5, "triangle", 0.05, 165); } },
  };
}
