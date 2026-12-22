// audio-engine.js — every sound is generated with WebAudio oscillators
// and filtered noise: engine hum, countdown beeps, item jingle, drift
// hiss, comet whoosh, spin-out whistle, finish fanfare and a tiny
// two-voice music loop. No audio files, nothing fetched.

export function createAudioEngine() {
  let ctx = null;
  let master = null;
  let engineOsc = null;
  let engineGain = null;
  let driftSource = null;
  let driftGain = null;
  let musicTimer = null;
  let musicStep = 0;
  let muted = false;

  function ensureContext() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    ctx = new AudioCtor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    engineOsc.connect(engineFilter).connect(engineGain).connect(master);
    engineOsc.start();
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    driftSource = ctx.createBufferSource();
    driftSource.buffer = noiseBuffer;
    driftSource.loop = true;
    const driftFilter = ctx.createBiquadFilter();
    driftFilter.type = 'bandpass';
    driftFilter.frequency.value = 1800;
    driftGain = ctx.createGain();
    driftGain.gain.value = 0;
    driftSource.connect(driftFilter).connect(driftGain).connect(master);
    driftSource.start();
    return true;
  }

  function tone(freq, duration, type, volume, slideTo, delay) {
    if (!ensureContext()) return;
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
    gain.gain.setValueAtTime(volume || 0.18, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  const bassLine = [110, 110, 131, 110, 98, 98, 147, 131];
  const leadLine = [440, 0, 523, 659, 0, 587, 523, 0, 440, 0, 523, 784, 659, 587, 523, 0];

  return {
    unlock() { ensureContext(); },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() { return muted; },
    updateEngine(speedFraction, drifting, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing ? 55 + speedFraction * 165 : 0;
      engineOsc.frequency.setTargetAtTime(Math.max(40, target), ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.055 : 0, ctx.currentTime, 0.1);
      driftGain.gain.setTargetAtTime(drifting ? 0.11 : 0, ctx.currentTime, 0.05);
    },
    countdownBeep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.22); },
    itemPickup() { tone(660, 0.09, 'square', 0.16); tone(990, 0.14, 'square', 0.16, null, 0.08); },
    boostWhoosh() { tone(220, 0.45, 'sawtooth', 0.14, 880); },
    cometLaunch() { tone(1200, 0.4, 'sine', 0.2, 300); },
    spinOut() { tone(900, 0.7, 'triangle', 0.22, 140); },
    shieldPop() { tone(520, 0.25, 'sine', 0.22, 1040); },
    bump() { tone(90, 0.12, 'square', 0.2, 55); },
    lapChime(finalLap) {
      tone(784, 0.14, 'square', 0.18);
      tone(finalLap ? 1175 : 988, 0.3, 'square', 0.18, null, 0.13);
    },
    finishFanfare() {
      [523, 659, 784, 1047, 784, 1047].forEach((freq, i) => tone(freq, 0.32, 'square', 0.2, null, i * 0.16));
    },
    startMusic() {
      if (!ensureContext() || musicTimer) return;
      musicTimer = setInterval(() => {
        if (muted) return;
        const bass = bassLine[musicStep % bassLine.length];
        const lead = leadLine[musicStep % leadLine.length];
        tone(bass, 0.22, 'triangle', 0.16);
        if (lead) tone(lead, 0.18, 'square', 0.055);
        musicStep++;
      }, 215);
    },
    stopMusic() {
      if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    },
  };
}
