// Sunet generat în browser (Web Audio): ambianță care urmează locul/vremea/ora, efecte, muzică, voce pentru lip-sync.
// Totul trece printr-un „master” care merge și în difuzoare, și în înregistrarea video.

const NOTE = n => 440 * Math.pow(2, (n - 69) / 12);

export const SFX = {
  explosion: 'Explozie', thunder: 'Tunet', whoosh: 'Whoosh', pop: 'Pop', boing: 'Boing', magic: 'Magie', firework: 'Artificiu',
  coin: 'Monedă', applause: 'Aplauze', drumroll: 'Tobe', ding: 'Ding', fail: 'Trombon trist', step: 'Pași', laugh: 'Râs',
};
export const MUSIC = { off: 'Fără', happy: 'Veselă', chill: 'Relaxată', epic: 'Epică', spooky: 'Misterioasă', adventure: 'Aventură' };

export class AudioEngine {
  constructor() { this.ctx = null; this.mood = 'off'; this.ambOn = true; this.voiceLvl = 0; this.voiceBright = 0.5; this.musicStep = 0; this.nextNoteT = 0; this.ev = {}; }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = 0.8;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
    this.master.connect(comp); comp.connect(c.destination);
    this.recDest = c.createMediaStreamDestination(); comp.connect(this.recDest);
    this.amb = this.bus(0.6); this.sfx = this.bus(0.9); this.music = this.bus(0.45); this.voice = this.bus(1);
    this.white = this.noiseBuf(false); this.brown = this.noiseBuf(true);
    this.layers = {};
    this.makeLayers();
    return true;
  }
  bus(v) { const g = this.ctx.createGain(); g.gain.value = v; g.connect(this.master); return g; }
  noiseBuf(brown) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 3, c.sampleRate), d = b.getChannelData(0); let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  noise(brown, dest, when = this.ctx.currentTime, dur) {
    const s = this.ctx.createBufferSource(); s.buffer = brown ? this.brown : this.white; s.loop = true; s.connect(dest);
    s.start(when, Math.random() * 2); if (dur) s.stop(when + dur); return s;
  }
  filter(type, f, q = 1) { const x = this.ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
  gain(v = 0) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  lfo(freq, depth, target) { const o = this.ctx.createOscillator(), g = this.gain(depth); o.frequency.value = freq; o.connect(g); g.connect(target); o.start(); return o; }

  makeLayers() {
    const L = (name, build) => { const out = this.gain(0); out.connect(this.amb); build(out); this.layers[name] = out; };
    L('wind', out => { const f = this.filter('bandpass', 500, 0.8); this.noise(true, f); f.connect(out); this.lfo(0.13, 300, f.frequency); });
    L('rain', out => { const hp = this.filter('highpass', 1200), lp = this.filter('lowpass', 9000); this.noise(false, hp); hp.connect(lp); lp.connect(out); });
    L('waves', out => { const lp = this.filter('lowpass', 700), g = this.gain(0.6); this.noise(true, lp); lp.connect(g); g.connect(out); this.lfo(0.11, 0.5, g.gain); this.lfo(0.11, 400, lp.frequency); });
    L('city', out => { const lp = this.filter('lowpass', 260); this.noise(true, lp); lp.connect(out); });
    L('fire', out => { const lp = this.filter('lowpass', 400), g = this.gain(0.6); this.noise(true, lp); lp.connect(g); g.connect(out); });
    L('leaves', out => { const bp = this.filter('bandpass', 3500, 0.6), g = this.gain(0.3); this.noise(false, bp); bp.connect(g); g.connect(out); this.lfo(0.3, 0.25, g.gain); });
    L('space', out => { [55, 82.4, 110.3].forEach(f => { const o = this.ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = this.gain(0.12); o.connect(g); g.connect(out); o.start(); }); });
    ['birds', 'gulls', 'crickets', 'horns', 'crackle'].forEach(n => { const g = this.gain(0); g.connect(this.amb); this.layers[n] = g; });
  }

  // env: { amb:[...], weather, wInt, day, wind, studio }
  tick(dt, env) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, want = {};
    const has = k => env.amb.includes(k);
    if (this.ambOn && !env.studio) {
      want.wind = 0.08 + env.wind * 0.5 + (env.weather === 'storm' ? 0.4 : 0) + (has('wind') ? 0.12 : 0);
      if (has('space')) want.wind = 0;
      if (env.weather === 'rain' || env.weather === 'storm') want.rain = 0.25 + env.wInt * 0.5;
      if (has('waves')) want.waves = 0.6;
      if (has('city')) { want.city = 0.5; want.horns = 1; }
      if (has('fire')) { want.fire = 0.5; want.crackle = 1; }
      if (has('leaves')) want.leaves = 0.4;
      if (has('space')) want.space = 0.5;
      const clearish = env.weather === 'clear' || env.weather === 'cloudy';
      if ((has('birds') || has('leaves')) && env.day > 0.5 && clearish) want.birds = 1;
      if (has('gulls') && env.day > 0.4 && clearish) want.gulls = 1;
      if (env.day < 0.35 && clearish && !has('city') && !has('space')) want.crickets = 1;
    }
    for (const [k, g] of Object.entries(this.layers)) g.gain.setTargetAtTime(want[k] || 0, t, 0.6);
    // evenimente rare: păsări, pescăruși, greieri, claxoane, trosnete
    const due = (k, min, max) => { if (!want[k]) return false; this.ev[k] = (this.ev[k] ?? 0) - dt; if (this.ev[k] > 0) return false; this.ev[k] = min + Math.random() * (max - min); return true; };
    if (due('birds', 0.6, 3)) this.chirp(this.layers.birds);
    if (due('gulls', 3, 8)) this.gull(this.layers.gulls);
    if (due('crickets', 0.4, 1.2)) this.cricket(this.layers.crickets);
    if (due('horns', 4, 12)) this.tone(this.layers.horns, 'sawtooth', 330 + Math.random() * 120, t, 0.35, 0.06, 1200);
    if (due('crackle', 0.05, 0.3)) this.click(this.layers.crackle, 0.15 + Math.random() * 0.3);
    this.musicTick();
  }

  tone(dest, type, f, when, dur, vol, lp, f2) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, when);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, when + dur);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    let node = o; if (lp) { const f_ = this.filter('lowpass', lp); o.connect(f_); node = f_; }
    node.connect(g); g.connect(dest); o.start(when); o.stop(when + dur + 0.05); return o;
  }
  burst(dest, when, dur, vol, type = 'lowpass', f = 1000, f2, brown) {
    const flt = this.filter(type, f), g = this.gain(0); this.noise(brown, flt, when, dur + 0.1); flt.connect(g); g.connect(dest);
    if (f2) flt.frequency.exponentialRampToValueAtTime(f2, when + dur);
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  }
  click(dest, vol) { this.burst(dest, this.ctx.currentTime, 0.04, vol, 'highpass', 2000); }
  chirp(dest) { const t = this.ctx.currentTime, f = 2200 + Math.random() * 1800; for (let i = 0, n = 1 + Math.floor(Math.random() * 4); i < n; i++) this.tone(dest, 'sine', f, t + i * 0.12, 0.09, 0.05, 0, f * (1.3 + Math.random() * 0.4)); }
  gull(dest) { const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) this.tone(dest, 'sawtooth', 1300, t + i * 0.25, 0.22, 0.02, 2200, 700); }
  cricket(dest) { const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) this.tone(dest, 'square', 4400, t + i * 0.05, 0.03, 0.012, 6000); }

  play(name) {
    if (!this.ensure()) return; const t = this.ctx.currentTime, d = this.sfx;
    switch (name) {
      case 'explosion': this.burst(d, t, 1.8, 1.0, 'lowpass', 3000, 80, true); this.burst(d, t, 0.6, 0.6, 'lowpass', 6000, 300); this.tone(d, 'sine', 90, t, 0.8, 0.9, 0, 30); break;
      case 'thunder': { const s = t + 0.2 + Math.random() * 0.6; this.burst(d, s, 0.3, 0.6, 'lowpass', 3000, 500); this.burst(d, s + 0.1, 3.2, 0.9, 'lowpass', 900, 60, true); for (let i = 0; i < 6; i++) this.burst(d, s + Math.random() * 1.5, 0.4, 0.3, 'lowpass', 600, 100, true); break; }
      case 'whoosh': this.burst(d, t, 0.5, 0.5, 'bandpass', 400, 3000); break;
      case 'pop': this.tone(d, 'sine', 900, t, 0.12, 0.5, 0, 200); break;
      case 'boing': { const o = this.tone(d, 'sine', 180, t, 0.7, 0.4, 0, 500); const l = this.ctx.createOscillator(), g = this.gain(40); l.frequency.value = 18; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + 0.8); break; }
      case 'magic': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.tone(d, 'triangle', NOTE(76 + n), t + i * 0.06, 0.6, 0.12)); break;
      case 'firework': this.tone(d, 'sine', 600, t, 0.5, 0.05, 0, 2400); this.burst(d, t + 0.5, 0.7, 0.6, 'lowpass', 4000, 400); break;
      case 'coin': this.tone(d, 'square', NOTE(83), t, 0.08, 0.12, 4000); this.tone(d, 'square', NOTE(88), t + 0.08, 0.35, 0.12, 4000); break;
      case 'applause': for (let i = 0; i < 160; i++) this.burst(d, t + Math.random() * 2.2, 0.03, 0.12 + Math.random() * 0.15, 'bandpass', 1500 + Math.random() * 2000); break;
      case 'drumroll': { for (let i = 0, x = 0; i < 40; i++, x += 0.07 - i * 0.001) this.burst(d, t + x, 0.08, 0.25 + i * 0.01, 'highpass', 1200); this.burst(d, t + 2.1, 1.2, 0.6, 'highpass', 3000); this.tone(d, 'sine', 120, t + 2.1, 0.4, 0.8, 0, 50); break; }
      case 'ding': this.tone(d, 'sine', NOTE(93), t, 1.4, 0.3); this.tone(d, 'sine', NOTE(105), t, 0.8, 0.08); break;
      case 'fail': [67, 66, 65, 64].forEach((n, i) => this.tone(d, 'sawtooth', NOTE(n - 12), t + i * 0.45, i === 3 ? 1.2 : 0.42, 0.15, 1200)); break;
      case 'step': for (let i = 0; i < 4; i++) this.burst(d, t + i * 0.35, 0.08, 0.35, 'lowpass', 500, 0, true); break;
      case 'laugh': for (let i = 0; i < 6; i++) this.tone(d, 'triangle', 320 - i * 12, t + i * 0.16, 0.12, 0.2, 1800, 260 - i * 10); break;
    }
  }

  // ---------- muzică procedurală ----------
  setMusic(mood) {
    if (!this.ensure()) return; this.mood = mood; this.musicStep = 0; this.nextNoteT = this.ctx.currentTime + 0.1;
    if (mood !== 'off' && this.fileMusic) { this.fileMusic.pause(); }
  }
  musicTick() {
    const m = this.mood; if (m === 'off' || !this.ctx) return;
    const cfg = {
      happy: { bpm: 118, root: 60, prog: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], scale: [0, 2, 4, 7, 9], lead: 'square', pad: 'triangle', drums: true },
      chill: { bpm: 78, root: 57, prog: [[0, 3, 7, 10], [5, 8, 12, 15], [3, 7, 10, 14], [8, 12, 15, 19]], scale: [0, 3, 5, 7, 10], lead: 'sine', pad: 'triangle', drums: true, soft: true },
      epic: { bpm: 92, root: 50, prog: [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]], scale: [0, 2, 3, 5, 7, 8, 10], lead: 'sawtooth', pad: 'sawtooth', drums: true, big: true },
      spooky: { bpm: 64, root: 52, prog: [[0, 3, 6], [1, 4, 7], [0, 3, 6], [-1, 3, 6]], scale: [0, 1, 3, 6, 7], lead: 'sine', pad: 'sine', vib: true },
      adventure: { bpm: 128, root: 55, prog: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]], scale: [0, 2, 4, 5, 7, 9, 11], lead: 'square', pad: 'sawtooth', drums: true },
    }[m];
    const c = this.ctx, step = 60 / cfg.bpm / 2, d = this.music;
    while (this.nextNoteT < c.currentTime + 0.25) {
      const t = this.nextNoteT, s = this.musicStep, bar = Math.floor(s / 8) % cfg.prog.length, chord = cfg.prog[bar], beat = s % 8;
      if (beat === 0) chord.forEach(n => this.tone(d, cfg.pad, NOTE(cfg.root + n), t, step * 8, cfg.big ? 0.05 : 0.04, cfg.big ? 1400 : 2000));
      if (beat % 2 === 0) this.tone(d, cfg.big ? 'sawtooth' : 'triangle', NOTE(cfg.root - 12 + chord[0] + (beat === 4 ? 7 : 0)), t, step * 1.8, cfg.soft ? 0.1 : 0.14, 600);
      if (Math.random() < (cfg.soft ? 0.35 : 0.55)) {
        const n = cfg.scale[Math.floor(Math.random() * cfg.scale.length)] + 12 + (Math.random() < 0.3 ? 12 : 0);
        const o = this.tone(d, cfg.lead, NOTE(cfg.root + n), t, step * (Math.random() < 0.3 ? 2 : 1), cfg.lead === 'sine' ? 0.08 : 0.035, 3000);
        if (cfg.vib) { const l = c.createOscillator(), g = this.gain(6); l.frequency.value = 5; l.connect(g); g.connect(o.frequency); l.start(t); l.stop(t + step * 2); }
      }
      if (cfg.drums) {
        if (beat % 4 === 0) this.tone(d, 'sine', 140, t, 0.25, cfg.soft ? 0.35 : 0.6, 0, 45);
        if (beat % 4 === 2) this.burst(d, t, 0.15, cfg.soft ? 0.08 : 0.18, 'highpass', 1500);
        this.burst(d, t, 0.04, cfg.soft ? 0.03 : 0.06, 'highpass', 7000);
      }
      this.nextNoteT += step; this.musicStep++;
    }
  }
  playMusicFile(file) {
    if (!this.ensure()) return; this.mood = 'off';
    if (!this.fileMusic) { this.fileMusic = new Audio(); this.fileMusic.loop = true; this.ctx.createMediaElementSource(this.fileMusic).connect(this.music); }
    this.fileMusic.src = URL.createObjectURL(file); this.fileMusic.play().catch(() => {});
  }
  stopMusicFile() { this.fileMusic?.pause(); }

  // ---------- voce / lip-sync ----------
  analyserFor(node) {
    const a = this.ctx.createAnalyser(); a.fftSize = 1024; a.smoothingTimeConstant = 0.5; node.connect(a);
    this.vAnalyser = a; this.vTime = new Uint8Array(a.fftSize); this.vFreq = new Uint8Array(a.frequencyBinCount); return a;
  }
  playVoiceFile(file) {
    if (!this.ensure()) return null;
    if (!this.voiceEl) { this.voiceEl = new Audio(); this.voiceSrc = this.ctx.createMediaElementSource(this.voiceEl); this.voiceSrc.connect(this.voice); }
    this.stopMic(); this.analyserFor(this.voiceSrc);
    this.voiceEl.src = URL.createObjectURL(file); this.voiceEl.currentTime = 0; this.voiceEl.play().catch(() => {});
    return this.voiceEl;
  }
  async startMic() {
    if (!this.ensure()) throw new Error('fără audio');
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    this.micStream = stream; this.micSrc = this.ctx.createMediaStreamSource(stream);
    this.analyserFor(this.micSrc); this.micSrc.connect(this.recDest); // în înregistrare, nu în difuzoare (fără ecou)
  }
  stopMic() { if (this.micStream) { this.micStream.getTracks().forEach(t => t.stop()); this.micSrc.disconnect(); this.micStream = null; } }
  stopVoice() { this.voiceEl?.pause(); this.stopMic(); this.vAnalyser = null; }

  level() {
    const a = this.vAnalyser; if (!a) { this.voiceLvl *= 0.8; return this.voiceLvl; }
    a.getByteTimeDomainData(this.vTime); let s = 0; for (const v of this.vTime) { const x = (v - 128) / 128; s += x * x; }
    const rms = Math.sqrt(s / this.vTime.length), lvl = Math.min(1, Math.max(0, (rms - 0.015) * 7));
    a.getByteFrequencyData(this.vFreq); let num = 0, den = 0; for (let i = 2; i < 200; i++) { num += i * this.vFreq[i]; den += this.vFreq[i]; }
    const cen = den ? num / den : 40; this.voiceBright += (Math.min(1, Math.max(0, (cen - 20) / 60)) - this.voiceBright) * 0.3;
    this.voiceLvl += (lvl - this.voiceLvl) * (lvl > this.voiceLvl ? 0.6 : 0.25);
    return this.voiceLvl;
  }

  setVolumes({ master, amb, music }) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    if (master != null) this.master.gain.setTargetAtTime(master, t, 0.05);
    if (amb != null) this.amb.gain.setTargetAtTime(amb, t, 0.05);
    if (music != null) this.music.gain.setTargetAtTime(music, t, 0.05);
  }
}
