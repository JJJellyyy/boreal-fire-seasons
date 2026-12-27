// ---------- Boreal Fire Seasons: sound effects ----------
// Every sound is synthesised with the Web Audio API (no audio files), so it stays tiny and licence-free.
// Browsers only allow audio after a click or key press, so the context starts on the first input.

const SFX = (() => {
  let ac = null, master = null, noiseBuf = null, enabled = true, volume = 0.6, lastCrackle = 0;
  let mBus = null, mOut = null, musicOn = true, musicVol = 0.35, mNext = 0, mStep = 0, mTimer = null, motif = null;
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createGain(); master.gain.value = volume; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // music bus: its own volume, a soft lowpass and a gentle echo, so the tune sits quietly behind the effects
    // the music has its own output level, separate from the effects, and sits well below them
    mOut = ac.createGain(); mOut.gain.value = musicOn ? musicVol * .35 : 0; mOut.connect(ac.destination);
    mBus = ac.createGain(); mBus.gain.value = 1;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    const dl = ac.createDelay(1); dl.delayTime.value = .42; const fb = ac.createGain(); fb.gain.value = .28; const wet = ac.createGain(); wet.gain.value = .3;
    mBus.connect(lp); lp.connect(mOut); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(mOut);
    mNext = ac.currentTime + .3; mTimer = setInterval(schedule, 120);
  }
  for (const ev of ['pointerdown', 'touchend', 'click']) addEventListener(ev, init, { capture: true });   // iPhones only allow sound from touchend or click
  addEventListener('keydown', init, { capture: true });

  // building blocks
  function env(g, t0, a, peak, dur, end = 0.0001) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(end, t0 + dur); }
  function noise(t0, dur, type, freq, q, peak, a = 0.005, freqEnd) {
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); if (q) f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ac.createGain(); env(g, t0, a, peak, dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t0, Math.random()); src.stop(t0 + dur + .05);
    return f;
  }
  function tone(t0, dur, type, freq, peak, freqEnd, a = 0.01) {
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ac.createGain(); env(g, t0, a, peak, dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .05);
    return o;
  }
  function crackle(t0, n, spread, peak) { for (let i = 0; i < n; i++) noise(t0 + Math.random() * spread, 0.012 + Math.random() * .02, 'highpass', 2500 + Math.random() * 2500, 0, peak * (.4 + Math.random() * .6), 0.001); }

  const SOUNDS = {
    // lightning: sharp crack, then a long rolling rumble
    thunder(t) { noise(t, .18, 'highpass', 1800, 0, .9, .002); noise(t + .05, 2.6, 'lowpass', 380, 0, .7, .08, 90); noise(t + .4, 1.8, 'lowpass', 160, 0, .5, .3); },
    bigthunder(t) { noise(t, .22, 'highpass', 1400, 0, 1, .002); noise(t + .05, 3.8, 'lowpass', 420, 0, .9, .06, 70); noise(t + .6, 3, 'lowpass', 140, 0, .7, .4); crackle(t, 10, .3, .25); },
    rumble(t) { noise(t, 1.4, 'lowpass', 220, 0, .35, .4, 120); },
    // a fire catching: a soft "whoomp" and some crackles
    ignite(t) { noise(t, .7, 'bandpass', 300, 1.2, .6, .05, 1400); crackle(t + .1, 12, .8, .2); },
    // arson: a match scrapes, flares, and the fire takes
    arson(t) { noise(t, .12, 'highpass', 3200, 0, .5, .003); noise(t + .1, .5, 'bandpass', 900, 2, .45, .01, 500); SOUNDS.ignite(t + .5); },
    campfire(t) { crackle(t, 14, 1.2, .22); noise(t, 1, 'lowpass', 500, 0, .12, .2); },
    crown(t) { noise(t, 1.8, 'lowpass', 300, 0, .8, .5, 1500); crackle(t + .2, 30, 1.6, .3); },
    zombie(t) { tone(t, 1.6, 'sawtooth', 70, .18, 45, .3); noise(t, 1.6, 'lowpass', 180, 0, .5, .4); crackle(t + .8, 16, .9, .25); },
    spot(t) { tone(t, .7, 'sine', 1700, .08, 700, .02); crackle(t + .6, 6, .3, .25); },
    alarm(t) { for (let i = 0; i < 4; i++) tone(t + i * .22, .2, 'triangle', i % 2 ? 660 : 880, .18); },
    horn(t) { const o = tone(t, 1.6, 'sawtooth', 98, .22, 92, .15); tone(t, 1.6, 'sawtooth', 147, .12, 139, .15); return o; },
    hurt(t) { tone(t, .3, 'sine', 120, .5, 40, .005); },
    plane(t) { const o = tone(t, 1.4, 'sawtooth', 70, .12, 95, .3); noise(t, 1.4, 'lowpass', 600, 0, .25, .4, 1200); SOUNDS.splash(t + .7); return o; },
    splash(t) { noise(t, .6, 'bandpass', 1800, .8, .45, .01, 600); noise(t, .25, 'highpass', 4000, 0, .2, .005); },
    dig(t) { for (let i = 0; i < 3; i++) noise(t + i * .14, .08, 'bandpass', 700, 1.5, .4, .003); },
    click(t) { tone(t, .06, 'sine', 740, .12, 990, .003); },
    babble(t) { const n = 4 + Math.floor(Math.random() * 4), b = 260 + Math.random() * 260; for (let i = 0; i < n; i++) tone(t + i * .07, .05, 'square', b * (0.8 + Math.random() * .6), .035, null, .004); },   // cartoon voice
    geese(t) { [0, .16, .42, .55, .85].forEach((d, i) => { tone(t + d, .11, 'sawtooth', i % 2 ? 420 : 350, .05, i % 2 ? 330 : 440, .02); }); },
    loon(t) { tone(t, .5, 'sine', 520, .1, 760, .08); tone(t + .55, .9, 'sine', 760, .1, 640, .1); },
    moose(t) { tone(t, .8, 'sawtooth', 110, .08, 80, .1); },
    tower(t) { for (let i = 0; i < 4; i++) noise(t + i * .12, .06, 'bandpass', 1100 - i * 120, 3, .35, .002); },
    // winter comes: a long gust of wind, then a few glassy notes
    freeze(t) { noise(t, 3.6, 'bandpass', 380, 3, .4, 1.4, 900); noise(t + 1, 3.2, 'bandpass', 700, 4, .22, 1.2, 320); [1568, 1319, 1976, 1175].forEach((f, i) => tone(t + 1.6 + i * .42, 1.3, 'sine', f, .045, null, .01)); },
    // thaw: meltwater dripping
    thaw(t) { for (let i = 0; i < 13; i++) { const f = 700 + Math.random() * 900; tone(t + .2 + i * .2 + Math.random() * .12, .1, 'sine', f, .1, f * 1.7, .004); } noise(t + .8, 2.4, 'bandpass', 1300, 1, .06, 1); },
    chime(t) { tone(t, .5, 'sine', 660, .15); tone(t + .12, .6, 'sine', 990, .12); }
  };
  // ---------- music: a calm, looping forest tune, written as notes and played on soft synth voices ----------
  // 76 bpm in C major pentatonic. Chords I - vi - IV - V, two bars each; a melody of 4 bars that repeats with small changes.
  const BEAT = 60 / 76, HZ = n => 440 * Math.pow(2, (n - 69) / 12);
  const CHORDS = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]];   // C, Am, F, G (MIDI)
  const PENTA = [48, 50, 52, 55, 57, 60, 62, 64];   // melody sits an octave below middle C
  function makeMotif() {   // 4 bars x 8 eighth notes; -1 = rest. Starts and ends on chord tones so it feels like a tune
    const m = []; let i = 2 + Math.floor(Math.random() * 3);
    for (let b = 0; b < 4; b++) for (let e = 0; e < 8; e++) {
      if (e % 2 && Math.random() < .55) { m.push(-1); continue; }
      if (Math.random() < .2 && e) { m.push(-1); continue; }
      i = Math.max(0, Math.min(PENTA.length - 1, i + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      m.push(PENTA[i]);
    }
    m[0] = 52; m[24] = 55; m[30] = -1; m[31] = -1; m[28] = 48;
    return m;
  }
  function voice(t, midi, dur, type, peak, a) {
    const o = ac.createOscillator(); o.type = type; o.frequency.value = HZ(midi);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(mBus); o.start(t); o.stop(t + dur + .05);
  }
  function pluck(t, midi, peak) { voice(t, midi, 1.1, 'triangle', peak, .008); voice(t, midi + 12, .5, 'sine', peak * .3, .005); }   // a soft kalimba-like note
  function bird(t) { const f0 = 2400 + Math.random() * 1400; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) { const o = ac.createOscillator(), g = ac.createGain(), s = t + i * .13; o.type = 'sine'; o.frequency.setValueAtTime(f0, s); o.frequency.exponentialRampToValueAtTime(f0 * 1.35, s + .07); g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(.025, s + .02); g.gain.exponentialRampToValueAtTime(0.0001, s + .1); o.connect(g); g.connect(mBus); o.start(s); o.stop(s + .12); } }
  function schedule() {
    if (!ac || ac.state !== 'running') return;
    if (!musicOn) { mNext = ac.currentTime + .2; return; }
    while (mNext < ac.currentTime + .5) {
      const t = mNext, eighth = mStep % 64, bar = Math.floor(eighth / 8), ch = CHORDS[Math.floor(bar / 2) % 4];
      if (!motif || mStep % 128 === 0) motif = makeMotif();
      if (eighth % 16 === 0) ch.forEach((n, i) => voice(t + i * .04, n, BEAT * 8.2, 'sine', .05, 1.4));   // slow pad, one chord every 2 bars
      if (eighth % 8 === 0) pluck(t, ch[0] - 12, .09);                                                         // low root at the start of each bar
      if (eighth % 8 === 4) pluck(t, ch[1] - 12, .05);
      let n = motif[eighth % 32];
      if (n > 0 && mStep % 64 >= 32 && eighth % 8 === 6 && Math.random() < .5) n = PENTA[Math.floor(Math.random() * PENTA.length)];   // second time round: a small variation
      if (n > 0) pluck(t + (Math.random() - .5) * .015, n, .07);
      if (Math.random() < .012) bird(t + Math.random() * BEAT);
      mNext += BEAT / 2; mStep++;
    }
  }
  function play(name) {
    if (!enabled || !ac || ac.state !== 'running') return;
    const f = SOUNDS[name]; if (!f) return;
    try { f(ac.currentTime + .01); } catch (e) { }
  }
  // quiet background crackle while fires burn; called every frame, rate-limited and scaled by how much is burning
  function ambient(fires, now) {
    if (!enabled || !ac || ac.state !== 'running' || !fires) return;
    if (now - lastCrackle < 260) return; lastCrackle = now;
    if (Math.random() < Math.min(.9, fires * .05)) crackle(ac.currentTime, 2 + Math.min(6, fires >> 2), .25, Math.min(.12, .03 + fires * .004));
  }
  return {
    play, ambient,
    get enabled() { return enabled; }, set enabled(v) { enabled = !!v; },
    get volume() { return volume; }, set volume(v) { volume = v; if (master) master.gain.value = v; },
    get music() { return musicOn; }, set music(v) { musicOn = !!v; if (mOut) mOut.gain.setTargetAtTime(musicOn ? musicVol * .35 : 0, ac.currentTime, .3); },
    get musicVolume() { return musicVol; }, set musicVolume(v) { musicVol = v; if (mOut) mOut.gain.setTargetAtTime(musicOn ? musicVol * .35 : 0, ac.currentTime, .1); }
  };
})();
window.SFX = SFX;   // a top-level const is not a property of window, and the game looks for window.SFX
