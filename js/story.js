// Istorioare pentru Shorts: încarci un clip real (video sau audio), sunetul se împarte pe replici,
// fiecare vorbitor primește un personaj, gura se mișcă după sunet, camera taie singură la cine vorbește.
import * as THREE from 'three';
import { Character, EXPRESSIONS, POSES, STYLES } from './character.js';
import { VFX_TYPES } from './vfx.js';
import { SFX } from './audio.js';
import { planLocal, aiPlanRequest, sanitizePlan, describePlan } from './plan.js';

const SPK_COLORS = ['#ff8a3d', '#5ad1c4', '#ff6b9a', '#ffd23f'];
const PRESETS = [
  null, // personajul 1 = cel din tab-ul „Personaj”
  { style: 'ninja', name: 'Roșu', colors: { body: '#3b3b44', belly: '#2e2e35', pants: '#34343b', shoes: '#222228', mask: '#d63a3a', mask2: '#ffffff', eyes: '#1a1a1a' } },
  { style: 'bear', name: 'Pipo', colors: { ...STYLES.bear.colors } },
  { style: 'ninja', name: 'Verde', colors: { body: '#e9e6dc', belly: '#cfcac0', pants: '#d8d4c8', shoes: '#8a8478', mask: '#2fa84f', mask2: '#1b1b1b', eyes: '#1a1a1a' } },
];
export const SHOTS = { auto: 'Automat', wide: 'Larg (toți)', medium: 'Mediu', close: 'Prim-plan', ots: 'Peste umăr', low: 'De jos' };
const SPEAK_POSES = ['talk', 'idle', 'wave', 'point', 'shrug', 'hips', 'armscross', 'think', 'facepalm', 'clap', 'celebrate', 'dance', 'jump', 'scared', 'bow', 'nod', 'headshake', 'katana', 'ninja', 'sit'];
const REACT_POSES = ['idle', 'nod', 'headshake', 'armscross', 'hips', 'think', 'shrug', 'facepalm', 'clap', 'scared', 'celebrate', 'sit'];
const HOP = 0.01; // 10 ms pe cadru de analiză
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60); return m + ':' + (s % 60).toFixed(1).padStart(4, '0'); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- IndexedDB: clipul și proiectul rămân după reîncărcare ----------
function idb(mode, fn) {
  return new Promise((res, rej) => {
    let r; try { r = indexedDB.open('studio-istorioara', 1); } catch (e) { return rej(e); }
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); tx.oncomplete = () => res(q?.result); tx.onerror = () => rej(tx.error); };
  });
}
const dbPut = (k, v) => idb('readwrite', s => s.put(v, k)).catch(() => null);
const dbGet = k => idb('readonly', s => s.get(k)).catch(() => null);

export class Story {
  // ctx: { scene, camera, controls, audio, vfx, getChar, getName, toast, startRec, stopRec, isRec, setAspect, getAspect }
  constructor(ctx) {
    this.c = ctx; this.active = false; this.buf = null; this.segs = []; this.sel = -1; this.t = 0; this.playing = false;
    this.count = 2; this.cast = PRESETS.map(p => p && { style: p.style, name: p.name, colors: { ...p.colors } });
    this.actors = []; this.base = []; this.cur = -2; this.shot = null; this.freeCam = false; this.lastSpk = 0;
    this.pps = 60; this.lip = []; this.muteStudio = true; this.autoCam = true; this.clipName = '';
    this.autoGest = true; this.pace = 1; this.hits = []; this.gT = 0; this.rT = 0; this.gapT = 0;
    this.el = id => document.getElementById(id);
    this.buildUI();
    ctx.controls.addEventListener('start', () => { if (this.active && !this.playing) this.freeCam = true; });
    this.checkSaved();
  }

  // ================= interfață =================
  buildUI() {
    const $ = this.el;
    const opt = (dict, keys, extra = '') => extra + (keys || Object.keys(dict)).map(k => `<option value="${k}">${esc(dict[k].label || dict[k])}</option>`).join('');
    $('segExpr').innerHTML = opt(EXPRESSIONS, null, '<option value="">(nu schimba)</option>');
    $('segReact').innerHTML = opt(EXPRESSIONS, null, '<option value="">(nu schimba)</option>');
    $('segPose').innerHTML = opt(POSES, SPEAK_POSES);
    $('segReactPose').innerHTML = opt(POSES, REACT_POSES);
    $('segShot').innerHTML = opt(SHOTS);
    $('segFx').innerHTML = '<option value="">Fără</option>' + Object.entries(VFX_TYPES).filter(([k]) => k !== 'vanish').map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');
    $('segSfx').innerHTML = '<option value="">Fără</option>' + Object.entries(SFX).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('');

    $('clipFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) this.loadFile(f); };
    $('castCount').onchange = e => this.setCount(+e.target.value);
    $('redetect').onclick = () => { if (!this.buf) return; this.autoSegment(); this.detectSpeakers(); this.afterEdit(); this.c.toast(this.segs.length + ' replici găsite'); };
    $('minGap').oninput = e => $('minGapOut').textContent = (+e.target.value).toFixed(2) + ' s';
    $('muteStudio').onchange = e => this.muteStudio = e.target.checked;
    $('autoCamCk').onchange = e => { this.autoCam = e.target.checked; this.cur = -2; };
    $('autoGestCk').onchange = e => this.autoGest = e.target.checked;
    $('cutPace').onchange = e => this.pace = +e.target.value;
    $('storyClose').onclick = () => this.deactivate();
    $('resumeBtn').onclick = () => this.resume();

    // editor replică
    const bind = (id, key, num) => $(id).onchange = e => { const s = this.segs[this.sel]; if (!s) return; s[key] = num ? +e.target.value : e.target.value; this.cur = -2; this.afterEdit(); this.preview(); };
    bind('segWho', 'who', true); bind('segExpr', 'expr'); bind('segPose', 'pose'); bind('segReact', 'react'); bind('segReactPose', 'reactPose'); bind('segShot', 'shot'); bind('segFx', 'fx'); bind('segSfx', 'sfx');
    $('segSplit').onclick = () => this.split();
    $('segDescGo').onclick = () => this.compileSel();
    $('segDesc').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.compileSel(); } });
    $('allFill').onclick = () => this.fillAll();
    $('allGo').onclick = () => this.compileAll();
    $('segDel').onclick = () => this.delSeg();

    // linia de timp
    $('tlPlay').onclick = () => this.playing ? this.pause() : this.play();
    $('tlStart').onclick = () => { this.seek(0); };
    $('tlRec').onclick = () => this.record();
    $('tlSplit').onclick = () => this.split();
    $('tlAdd').onclick = () => this.addSeg(this.t);
    $('tlZoom').oninput = e => { this.pps = +e.target.value; this.drawWave(); };
    const cv = $('tlCanvas');
    cv.addEventListener('pointerdown', e => this.tlDown(e));
    cv.addEventListener('pointermove', e => this.tlMove(e));
    cv.addEventListener('pointerup', () => { if (this.drag?.edge) this.afterEdit(); this.drag = null; });
    cv.addEventListener('dblclick', e => { const t = this.xToT(e); if (this.segAt(t) < 0) this.addSeg(t); });
    new ResizeObserver(() => this.active && this.drawWave()).observe($('tlScroll'));

    addEventListener('keydown', e => {
      if (!this.active || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      if (e.code === 'Space') { e.preventDefault(); this.playing ? this.pause() : this.play(); }
      else if (/^[1-4]$/.test(e.key) && this.segs[this.sel] && +e.key <= this.count) { this.segs[this.sel].who = +e.key - 1; this.cur = -2; this.afterEdit(); this.preview(); }
      else if (e.key === 's' || e.key === 'S') this.split();
      else if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel >= 0) { e.stopImmediatePropagation(); this.delSeg(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const n = clamp(this.sel + (e.key === 'ArrowRight' ? 1 : -1), 0, this.segs.length - 1); this.select(n, true); }
    }, true);
  }

  renderCast() {
    const $ = this.el;
    $('castCount').value = this.count;
    $('castList').innerHTML = this.cast.slice(0, this.count).map((c, i) => {
      const dot = `<i class="dot" style="background:${SPK_COLORS[i]}"></i>`;
      if (i === 0) return `<div class="castRow">${dot}<b>${i + 1}. ${esc(this.c.getName())}</b><span class="hint">(se schimbă în tab-ul Personaj)</span></div>`;
      const ninja = c.style === 'ninja';
      return `<div class="castRow" data-i="${i}">${dot}<b>${i + 1}.</b>
        <input data-k="name" value="${esc(c.name)}" aria-label="Nume personaj ${i + 1}">
        <select data-k="style" aria-label="Model">${Object.entries(STYLES).map(([k, v]) => `<option value="${k}"${k === c.style ? ' selected' : ''}>${v.label}</option>`).join('')}</select>
        <input type="color" data-k="body" value="${c.colors.body}" title="${ninja ? 'Costum' : 'Corp'}" aria-label="Culoare corp">
        <input type="color" data-k="${ninja ? 'mask' : 'belly'}" value="${ninja ? c.colors.mask : c.colors.belly}" title="${ninja ? 'Mască' : 'Burtă'}" aria-label="Culoare 2">
      </div>`;
    }).join('');
    $('castList').querySelectorAll('[data-i]').forEach(row => row.querySelectorAll('[data-k]').forEach(inp => {
      inp.oninput = inp.onchange = () => {
        const i = +row.dataset.i, c = this.cast[i], k = inp.dataset.k;
        if (k === 'name') c.name = inp.value || ('Personaj ' + (i + 1));
        else if (k === 'style') { c.style = inp.value; c.colors = { ...(inp.value === PRESETS[i].style ? PRESETS[i].colors : STYLES[inp.value].colors) }; this.rebuildActor(i); this.renderCast(); }
        else { c.colors[k] = inp.value; if (k === 'body' && c.style === 'ninja') { c.colors.pants = inp.value; } this.actors[i]?.setColors(c.colors); }
        this.renderSegOpts(); this.drawWave(); this.save();
      };
    }));
    this.renderSegOpts();
  }
  names() { return this.cast.slice(0, this.count).map((c, i) => i === 0 ? this.c.getName() : c.name); }
  renderSegOpts() { this.el('segWho').innerHTML = this.names().map((n, i) => `<option value="${i}">${i + 1}. ${esc(n)}</option>`).join(''); this.renderSel(); }
  renderSel() {
    const $ = this.el, s = this.segs[this.sel];
    $('segBox').hidden = !s; $('segNone').hidden = !!s;
    $('segCount').textContent = this.segs.length ? this.segs.length + ' replici' : '';
    if (!s) return;
    $('segTitle').textContent = `#${this.sel + 1} · ${fmt(s.a)} – ${fmt(s.b)}`;
    $('segWho').value = s.who; $('segExpr').value = s.expr || ''; $('segPose').value = s.pose || 'talk'; $('segReact').value = s.react || '';
    $('segReactPose').value = s.reactPose || 'idle'; $('segShot').value = s.shot || 'auto'; $('segFx').value = s.fx || ''; $('segSfx').value = s.sfx || '';
    $('segDesc').value = s.desc || ''; $('segPlanInfo').textContent = describePlan(s.plan, this.names()) || (s.desc ? 'Nu am înțeles nimic din descriere încă. Apasă „Aplică descrierea”.' : '');
  }

  // ================= încărcare și analiză =================
  async loadFile(file, project) {
    const $ = this.el, a = this.c.audio;
    if (!a.ensure()) return this.c.toast('Browserul nu are Web Audio.');
    this.c.toast('Citesc sunetul din „' + file.name + '”…', 10);
    let buf;
    try { buf = await a.ctx.decodeAudioData(await file.arrayBuffer()); }
    catch { return this.c.toast('Nu pot citi sunetul din acest fișier. Încearcă mp4, webm, mp3, wav sau m4a.', 6); }
    this.pause(); this.buf = buf; this.clipName = file.name; this.t = 0;
    const v = $('tlVideo'); if (v.src) URL.revokeObjectURL(v.src);
    if (file.type.startsWith('video')) { v.src = URL.createObjectURL(file); v.hidden = false; } else { v.removeAttribute('src'); v.hidden = true; }
    $('clipInfo').textContent = `${file.name} · ${fmt(buf.duration)}`;
    this.analyze();
    if (project) { this.segs = project.segs || []; this.count = clamp(project.count || 2, 1, 4); (project.cast || []).forEach((c, i) => { if (i && c && this.cast[i]) this.cast[i] = c; }); }
    else { this.autoSegment(); this.detectSpeakers(); }
    if (!project || !project.noBlob) dbPut('clip', file);
    if (this.c.getAspect() !== '9:16' && !project) { this.c.setAspect('9:16'); }
    this.activate();
    this.c.toast(project ? 'Proiect reluat.' : `${this.segs.length} replici găsite. Verifică cine vorbește: selectează o replică și apasă 1–${this.count}.`, 6);
    this.save();
  }

  analyze() {
    const b = this.buf, sr = b.sampleRate, n = b.length, ch = b.numberOfChannels;
    const mono = new Float32Array(n);
    for (let c = 0; c < ch; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) mono[i] += d[i] / ch; }
    const hop = Math.round(sr * HOP), F = Math.ceil(n / hop), rms = new Float32Array(F), zcr = new Float32Array(F);
    for (let f = 0; f < F; f++) {
      let s = 0, z = 0; const a = f * hop, e = Math.min(n, a + hop * 2);
      for (let i = a; i < e; i++) { s += mono[i] * mono[i]; if (i > a && (mono[i] >= 0) !== (mono[i - 1] >= 0)) z++; }
      rms[f] = Math.sqrt(s / Math.max(1, e - a)); zcr[f] = z / Math.max(1, e - a);
    }
    const sorted = Float32Array.from(rms).sort();
    const floor = sorted[Math.floor(F * 0.15)] || 0, peak = sorted[Math.floor(F * 0.97)] || 0.1;
    // 8 kHz pentru estimarea înălțimii vocii
    const k = Math.max(1, Math.round(sr / 8000)), ds = new Float32Array(Math.floor(n / k));
    for (let i = 0; i < ds.length; i++) { let s = 0; for (let j = 0; j < k; j++) s += mono[i * k + j]; ds[i] = s / k; }
    this.env = { rms, zcr, floor, peak, thr: floor + (peak - floor) * 0.16, ds, dsr: sr / k };
  }

  autoSegment() {
    const { rms, thr } = this.env, F = rms.length, gap = +this.el('minGap').value, minLen = 0.2;
    const raw = []; let start = -1;
    for (let f = 0; f <= F; f++) {
      const on = f < F && rms[f] > thr;
      if (on && start < 0) start = f;
      if (!on && start >= 0) { raw.push([start * HOP, f * HOP]); start = -1; }
    }
    const merged = [];
    for (const r of raw) { const last = merged.at(-1); if (last && r[0] - last[1] < gap) last[1] = r[1]; else merged.push([...r]); }
    const dur = this.buf.duration;
    this.segs = merged.filter(r => r[1] - r[0] >= minLen).map(r => this.newSeg(Math.max(0, r[0] - 0.04), Math.min(dur, r[1] + 0.06), 0));
    for (let i = 1; i < this.segs.length; i++) if (this.segs[i].a < this.segs[i - 1].b) this.segs[i].a = this.segs[i - 1].b;
    this.sel = this.segs.length ? 0 : -1; this.cur = -2;
  }
  newSeg(a, b, who) { return { a: +a.toFixed(3), b: +b.toFixed(3), who, expr: '', pose: 'talk', react: '', reactPose: 'idle', shot: 'auto', fx: '', sfx: '' }; }

  // înălțimea medie a vocii într-o replică (autocorelație pe 8 kHz)
  pitch(a, b) {
    const { ds, dsr, rms, thr } = this.env, W = 256, lo = Math.floor(dsr / 400), hi = Math.floor(dsr / 70), out = [];
    for (let t = a; t < b - 0.04; t += 0.03) {
      if (rms[Math.floor(t / HOP)] < thr * 1.3) continue;
      const s = Math.floor(t * dsr); if (s + W + hi >= ds.length) break;
      let e0 = 0; for (let i = 0; i < W; i++) e0 += ds[s + i] * ds[s + i];
      let best = 0, lag = 0;
      for (let L = lo; L <= hi; L++) { let c = 0, e1 = 0; for (let i = 0; i < W; i++) { c += ds[s + i] * ds[s + i + L]; e1 += ds[s + i + L] * ds[s + i + L]; } const r = c / Math.sqrt(e0 * e1 + 1e-9); if (r > best) { best = r; lag = L; } }
      if (best > 0.55 && lag) out.push(dsr / lag);
    }
    if (out.length < 2) return null;
    out.sort((x, y) => x - y); return out[Math.floor(out.length / 2)];
  }

  detectSpeakers() {
    const n = this.count, mode = this.el('spkMode').value;
    if (n === 1) { this.segs.forEach(s => s.who = 0); return; }
    if (mode === 'alt') { this.segs.forEach((s, i) => s.who = i % n); return; }
    // după voce: grupăm replicile după înălțimea vocii (k-means pe log2)
    const feats = this.segs.map(s => { const p = this.pitch(s.a, s.b); return p ? Math.log2(p) : null; });
    const vals = feats.filter(v => v != null).sort((a, b) => a - b);
    if (vals.length < n) { this.segs.forEach((s, i) => s.who = i % n); return; }
    let cen = Array.from({ length: n }, (_, k) => vals[Math.floor((k + 0.5) / n * vals.length)]);
    let lab = [];
    for (let it = 0; it < 30; it++) {
      lab = feats.map(v => v == null ? -1 : cen.reduce((bi, c, k) => Math.abs(v - c) < Math.abs(v - cen[bi]) ? k : bi, 0));
      cen = cen.map((c, k) => { const m = feats.filter((v, i) => lab[i] === k); return m.length ? m.reduce((x, y) => x + y) / m.length : c; });
    }
    // vocile prea apropiate (sub ~2 semitonuri) nu se pot despărți sigur: alternăm
    const spread = Math.max(...cen) - Math.min(...cen);
    if (spread < 0.16) { this.segs.forEach((s, i) => s.who = i % n); this.c.toast('Vocile seamănă: am pus replicile pe rând. Corectează cu tastele 1–' + n + '.', 6); return; }
    const order = []; lab.forEach(l => { if (l >= 0 && !order.includes(l)) order.push(l); });
    let prev = 0;
    this.segs.forEach((s, i) => { const l = lab[i]; s.who = l < 0 ? (prev + 1) % n : order.indexOf(l); if (s.who < 0) s.who = 0; prev = s.who; });
  }

  // ================= personaje în scenă =================
  setCount(n) {
    this.count = clamp(n, 1, 4);
    this.segs.forEach(s => { if (s.who >= this.count) s.who = s.who % this.count; });
    if (this.active) this.placeActors();
    this.renderCast(); this.afterEdit();
  }
  rebuildActor(i) {
    const old = this.actors[i]; if (!old || i === 0) return;
    const a = new Character(this.cast[i].style); a.setColors(this.cast[i].colors);
    a.root.position.copy(old.root.position); a.root.rotation.copy(old.root.rotation);
    this.c.scene.remove(old.root); this.c.scene.add(a.root); this.actors[i] = a; this.cur = -2;
  }
  placeActors() {
    const main = this.c.getChar();
    if (!this.center) this.center = main.root.position.clone();
    for (let i = 1; i < 4; i++) {
      const want = i < this.count;
      if (want && !this.actors[i]) { const a = new Character(this.cast[i].style); a.setColors(this.cast[i].colors); this.c.scene.add(a.root); this.actors[i] = a; }
      if (!want && this.actors[i]) { this.c.scene.remove(this.actors[i].root); this.actors[i] = null; }
    }
    this.actors[0] = main;
    const n = this.count, gapX = n === 2 ? 1.25 : 1.15, s = main.root.scale.x;
    this.base = [];
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * gapX * 2 * s, z = Math.abs(x) * 0.35;
      const p = this.center.clone().add(new THREE.Vector3(x, 0, z));
      const look = this.center.clone().add(new THREE.Vector3(0, 0, n === 2 ? 2.4 * s : 3.0 * s));
      const yaw = n === 1 ? 0 : Math.atan2(look.x - p.x, look.z - p.z);
      const a = this.actors[i]; a.walkTarget = null; a.root.position.copy(p); a.root.rotation.y = yaw; if (i) a.root.scale.setScalar(s);
      this.base.push({ p, yaw });
    }
    this.home = this.base.map(b => ({ p: b.p.clone(), yaw: b.yaw }));
    this.cur = -2;
  }
  activate() {
    this.active = true; this.center = null; this.placeActors();
    this.el('storyTl').hidden = false; this.el('storyOn').hidden = false; this.el('storyOff').hidden = true;
    this.renderCast(); this.drawWave(); this.select(this.sel >= 0 ? this.sel : -1, true);
    this.c.onLayout?.();
  }
  deactivate() {
    this.pause(); this.active = false;
    for (let i = 1; i < 4; i++) if (this.actors[i]) { this.c.scene.remove(this.actors[i].root); this.actors[i] = null; }
    const m = this.c.getChar(); m.setPose('idle'); m.lip = 0;
    if (this.center) m.root.position.copy(this.center);
    this.el('storyTl').hidden = true; this.el('storyOn').hidden = true; this.el('storyOff').hidden = false;
    this.c.onLayout?.(); this.c.onExit?.();
  }

  // ================= replici =================
  segAt(t) { return this.segs.findIndex(s => t >= s.a && t < s.b); }
  select(i, seek) {
    this.sel = i; this.renderSel(); this.drawWave();
    if (i >= 0 && seek) { this.seek(this.segs[i].a + 0.001); this.scrollTo(this.segs[i].a); }
  }
  split() {
    const i = this.segAt(this.t); if (i < 0) return this.c.toast('Pune capul de redare în interiorul unei replici.');
    const s = this.segs[i]; if (this.t - s.a < 0.1 || s.b - this.t < 0.1) return;
    const b = { ...s, a: +this.t.toFixed(3), who: (s.who + 1) % Math.max(1, this.count), pose: 'talk', expr: '', fx: '', sfx: '' }; s.b = b.a;
    this.segs.splice(i + 1, 0, b); this.select(i + 1); this.cur = -2; this.afterEdit();
  }
  delSeg() { if (this.sel < 0) return; this.segs.splice(this.sel, 1); this.select(Math.min(this.sel, this.segs.length - 1)); this.cur = -2; this.afterEdit(); }
  addSeg(t) {
    if (!this.buf) return;
    let a = t, b = Math.min(this.buf.duration, t + 1);
    const next = this.segs.find(s => s.a > t), prev = [...this.segs].reverse().find(s => s.b <= t);
    if (this.segAt(t) >= 0) return this.c.toast('Aici e deja o replică.');
    if (next) b = Math.min(b, next.a); if (b - a < 0.1) return;
    const who = prev ? (prev.who + 1) % this.count : 0, seg = this.newSeg(a, b, who);
    this.segs.push(seg); this.segs.sort((x, y) => x.a - y.a); this.select(this.segs.indexOf(seg)); this.cur = -2; this.afterEdit();
  }
  afterEdit() { this.renderSel(); this.drawWave(); this.save(); }

  // ================= redare =================
  play() {
    if (!this.buf) return; const a = this.c.audio; a.ensure();
    if (this.t >= this.buf.duration - 0.05) { this.t = 0; this.resetTo(0); }
    this.stopSrc();
    const src = a.ctx.createBufferSource(); src.buffer = this.buf; src.connect(a.voice);
    src.start(0, this.t); this.src = src; this.t0 = a.ctx.currentTime - this.t; this.playing = true; this.freeCam = false; this.cur = -2;
    const v = this.el('tlVideo'); if (v.src) { v.currentTime = this.t; v.play().catch(() => {}); }
    if (this.muteStudio) { this.prevAmb = a.ambOn; a.ambOn = false; this.prevMusic = a.music.gain.value; a.music.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05); }
    this.el('tlPlay').textContent = '⏸';
  }
  stopSrc() { if (this.src) { try { this.src.stop(); } catch {} this.src.disconnect(); this.src = null; } }
  pause() {
    if (!this.playing) return; const a = this.c.audio;
    this.stopSrc(); this.playing = false; this.el('tlPlay').textContent = '▶';
    this.el('tlVideo').pause();
    if (this.prevAmb != null) { a.ambOn = this.prevAmb; a.music.gain.setTargetAtTime(this.prevMusic, a.ctx.currentTime, 0.1); this.prevAmb = null; }
    this.actors.forEach(x => x && (x.lip = 0));
  }
  seek(t) {
    if (!this.buf) return; const was = this.playing; if (was) this.pause();
    this.t = clamp(t, 0, this.buf.duration); this.cur = -2; this.freeCam = false;
    const v = this.el('tlVideo'); if (v.src) v.currentTime = this.t;
    if (was) { this.resetTo(this.t); this.play(); } else this.preview();
    this.drawWave();
  }
  preview() { this.resetTo(this.t); this.cur = -2; this.applyAt(this.t, false); this.runDue(this.t, false); }
  // pune fiecare personaj exact unde ar fi la momentul t (după toate descrierile de dinainte)
  resetTo(t) {
    if (!this.home) return;
    this.base = this.home.map(h => ({ p: h.p.clone(), yaw: h.yaw }));
    this.actors.slice(0, this.count).forEach((a, k) => { if (!a) return; a.walkTarget = null; a.root.position.copy(this.base[k].p); a.root.rotation.y = this.base[k].yaw; a.root.visible = true; a.setPose('idle'); a.setExpression(k === 0 ? 'neutral' : (STYLES[this.cast[k]?.style]?.expr || 'neutral')); });
    for (const s of this.segs) {
      if (s.a > t) break;
      this.actors.slice(0, this.count).forEach((a, k) => { if (!a) return; if (k === s.who) { if (s.expr) a.setExpression(s.expr); } else if (s.react) a.setExpression(s.react); });
      for (const act of s.plan?.acts || []) if (s.a + act.at * (s.b - s.a) <= t && (t >= s.b || this.segAt(t) !== this.segs.indexOf(s))) this.runAct(act, false, true);
    }
    this.actors.forEach(a => { if (a && (a.pose === 'talk')) a.setPose('idle'); });
  }
  record() {
    if (!this.buf) return;
    if (this.c.isRec()) { this.c.stopRec(); this.pause(); this.recording = false; return; }
    this.seek(0); this.recording = true; this.c.startRec(); this.el('tlRec').textContent = '■ Oprește';
    setTimeout(() => this.play(), 350);
  }

  // ================= cadre de cameră =================
  listenerOf(i) {
    const n = this.count; if (n < 2) return -1;
    for (let k = i - 1; k >= 0; k--) if (this.segs[k].who !== this.segs[i].who) return this.segs[k].who;
    for (let k = i + 1; k < this.segs.length; k++) if (this.segs[k].who !== this.segs[i].who) return this.segs[k].who;
    return (this.segs[i].who + 1) % n;
  }
  autoShot(i) {
    const s = this.segs[i], d = s.b - s.a;
    if (!this.autoCam) return 'medium';
    if (i === 0 || this.count === 1 && d > 4) return this.count > 1 ? 'wide' : 'medium';
    if (d > 6) return 'medium';
    const prev = this.segs[i - 1], cycle = ['close', 'ots', 'close', 'medium', 'ots', 'wide'];
    let k = cycle[i % cycle.length];
    if (this.count === 1 && k === 'ots') k = 'close';
    if (prev && prev.who === s.who && k === 'close') k = 'medium';
    return k;
  }
  // un cadru nou: fel, pe cine, cine ascultă, plus o mișcare lentă de cameră care nu se oprește
  newShot(kind, who, L, extra = {}) {
    const M = { close: ['in', 'arcL', 'arcR', 'in'], medium: ['in', 'arcL', 'arcR', 'truck'], ots: ['in', 'truck', 'arcL', 'arcR'], low: ['arcL', 'arcR', 'crane'], wide: ['arcL', 'arcR', 'truck', 'crane', 'out'] }[kind] || ['in'];
    return { kind, who, L, t: 0, snap: true, move: M[Math.floor(Math.random() * M.length)], dir: Math.random() < 0.5 ? -1 : 1, dur: (2.2 + Math.random() * 1.6) / this.pace, ...extra };
  }
  // tăietură în mijlocul replicii lungi: altă încadrare sau reacția celui care ascultă
  recut(i) {
    const s = this.segs[i], sh = this.shot, L = this.listenerOf(i);
    if (sh && !sh.react && this.count > 1 && L >= 0 && this.actors[L] && Math.random() < 0.4) { this.shot = this.newShot('close', L, s.who, { react: true, dur: (1.2 + Math.random() * 0.7) / this.pace }); return; }
    const pool = ['close', 'medium', 'ots', 'wide', 'low', 'close'].filter(k => k !== sh?.kind && (this.count > 1 || k !== 'ots'));
    this.shot = this.newShot(pool[Math.floor(Math.random() * pool.length)], s.who, L);
  }
  victimOf(k, target) {
    const a = this.actors[k]; if (!a) return -1; const s = a.root.scale.x;
    let best = -1, bd = 2.7 * s;
    for (let i = 0; i < this.count; i++) { if (i === k || !this.actors[i]) continue; if (target != null && i !== target) continue; const d = this.actors[i].root.position.distanceTo(a.root.position); if (d < bd) { bd = d; best = i; } }
    return best;
  }
  shotFor(kind, who, listener) {
    const act = this.actors[who], b = this.base[who], s = act.root.scale.x;
    const p = act.root.position, up = new THREE.Vector3(0, 1, 0);
    const yaw = b.yaw * 0.55; // mai mult spre public decât spre partener
    const off = (x, y, z) => new THREE.Vector3(x, y, z).multiplyScalar(s).applyAxisAngle(up, yaw).add(p);
    const head = p.clone().add(new THREE.Vector3(0, 1.55 * s, 0));
    // distanța la care încape o zonă lată w și înaltă h (ține cont de formatul vertical)
    const cam = this.c.camera, vf = THREE.MathUtils.degToRad(cam.fov) / 2, hf = Math.atan(Math.tan(vf) * cam.aspect);
    const fit = (w, h) => Math.max((h / 2) / Math.tan(vf), (w / 2) / Math.tan(hf));
    if (kind === 'close') return { pos: off(0, 2.0, fit(1.9, 1.9)), tgt: p.clone().add(new THREE.Vector3(0, 1.85 * s, 0)) };
    if (kind === 'medium') return { pos: off(0, 1.7, fit(2.6, 3.0)), tgt: p.clone().add(new THREE.Vector3(0, 1.35 * s, 0)) };
    if (kind === 'low') return { pos: off(0.3, 0.4, fit(2.2, 2.4)), tgt: p.clone().add(new THREE.Vector3(0, 1.75 * s, 0)) };
    if (kind === 'ots' && listener >= 0 && this.actors[listener]) {
      const L = this.actors[listener].root.position, dir = p.clone().sub(L).setY(0).normalize();
      const side = new THREE.Vector3(dir.z, 0, -dir.x); if (side.z < 0) side.negate();
      return { pos: L.clone().addScaledVector(dir, -2.6 * s).addScaledVector(side, 1.7 * s).add(new THREE.Vector3(0, 2.05 * s, 0)), tgt: head };
    }
    // larg: toți în cadru (ține cont de formatul vertical)
    const box = new THREE.Box3(), mid = this.center || p; this.actors.slice(0, this.count).forEach(a => { if (a.root.position.distanceTo(mid) < 7 * s) box.expandByPoint(a.root.position); }); if (box.isEmpty()) box.expandByPoint(p);
    const c = box.getCenter(new THREE.Vector3()), w = (box.max.x - box.min.x) + 1.7 * s;
    const D = Math.max((w / 2) / Math.tan(hf), (1.4 * s) / Math.tan(vf)) + 0.3;
    return { pos: c.clone().add(new THREE.Vector3(0, 1.9 * s, D + (box.max.z - c.z))), tgt: c.clone().add(new THREE.Vector3(0, 1.0 * s, 0)) };
  }

  // aplică starea replicii de la momentul t (live = la redare: efecte și sunete)
  applyAt(t, live) {
    const i = this.segAt(t);
    if (i === this.cur) return;
    const prevI = this.cur; this.cur = i; this.gT = 0.5; this.rT = 1.2;
    if (i < 0) { // pauză între replici: cine a vorbit revine la stat
      this.actors.forEach(a => { if (a && a.pose === 'talk') a.setPose('idle'); });
      this.spk = -1; return;
    }
    const s = this.segs[i], L = this.listenerOf(i);
    this.spk = s.who; this.lst = L;
    this.doneActs = new Set();
    const calm = a => !a.walkTarget && (a.pose === 'idle' || a.pose === 'talk');
    this.actors.slice(0, this.count).forEach((a, k) => {
      if (!a) return;
      if (k === s.who) { if (calm(a) || (s.pose && s.pose !== 'talk')) !a.walkTarget && a.setPose(s.pose || 'talk'); if (s.expr) a.setExpression(s.expr); }
      else { if (!a.walkTarget && (calm(a) || s.reactPose !== 'idle')) a.setPose(s.reactPose || 'idle'); if (s.react) a.setExpression(s.react); }
    });
    if (live) {
      const pos = this.actors[s.who].root.position.clone();
      if (s.fx) this.c.vfx.play(s.fx, s.fx === 'explosion' ? pos.clone().add(new THREE.Vector3(2, 0, -1.5)) : pos);
      if (s.sfx) this.c.audio.play(s.sfx);
    }
    if (!this.freeCam) {
      const pc = s.plan?.camera, kind = s.shot && s.shot !== 'auto' ? s.shot : pc ? pc.kind : this.autoShot(i);
      this.shot = this.newShot(kind, pc && (!s.shot || s.shot === 'auto') ? pc.on : s.who, L, { fixed: !!(s.shot && s.shot !== 'auto') || !!pc || !this.autoCam });
    }
    if (prevI !== i && this.sel !== i && this.playing) { this.sel = i; this.renderSel(); this.drawWave(); }
  }

  // acțiunile din descriere care au venit la rând în replica curentă
  runDue(t, live) {
    const i = this.cur; if (i < 0 || i == null) return; const s = this.segs[i]; if (!s?.plan) return;
    this.doneActs ||= new Set();
    const f = (t - s.a) / Math.max(0.01, s.b - s.a);
    s.plan.acts.forEach((a, k) => { if (!this.doneActs.has(k) && a.at <= f + 1e-6) { this.doneActs.add(k); this.runAct(a, live, !live); } });
  }
  runAct(act, live, instant) {
    const whos = act.who === 'all' ? [...Array(this.count).keys()] : [act.who];
    for (const k of whos) {
      const a = this.actors[k]; if (!a) continue;
      if (act.expression) a.setExpression(act.expression);
      if (act.pose && !a.walkTarget) a.setPose(act.pose);
      if (live && (act.pose === 'punch' || act.pose === 'kick')) { const v = this.victimOf(k, act.target); if (act.move || v >= 0) this.hits.push({ t: act.pose === 'kick' ? 0.32 : 0.12, by: k, tg: act.target ?? (v >= 0 ? v : null), pose: act.pose, wait: !!act.move, str: act.pose === 'kick' ? 1.15 : 0.9, sfx: !act.sfx }); }
      if (act.move) this.move(k, act.move, instant);
      if (live && act.vfx) { const pos = a.root.position.clone(); this.c.vfx.play(act.vfx, act.vfx === 'explosion' ? pos.add(new THREE.Vector3(2, 0, -1.5)) : pos); }
      if (live && act.sfx) this.c.audio.play(act.sfx);
    }
  }
  move(k, mv, instant) {
    const a = this.actors[k], s = a.root.scale.x, p = a.root.position.clone(), c = this.center || p;
    let dest = null, yaw = this.base[k].yaw;
    if (mv.type === 'to') {
      const T = this.actors[mv.target]; if (!T) return;
      const tp = (mv.target < this.base.length ? this.base[mv.target].p : T.root.position).clone();
      let d = p.clone().sub(tp).setY(0); if (d.lengthSq() < 1e-4) d.set(1, 0, 0); d.normalize();
      dest = tp.clone().addScaledVector(d, 1.45 * s); yaw = Math.atan2(tp.x - dest.x, tp.z - dest.z);
    } else if (mv.type === 'away') { const side = Math.sign(p.x - c.x) || 1; dest = p.clone().add(new THREE.Vector3(side * 11 * s, 0, -2 * s)); yaw = Math.atan2(side, -0.2); }
    else if (mv.type === 'camera') { dest = p.clone().add(new THREE.Vector3((c.x - p.x) * 0.5, 0, 2.2 * s)); yaw = 0; }
    else if (mv.type === 'center') { dest = c.clone().add(new THREE.Vector3(0, 0, 0.6 * s)); yaw = 0; }
    else if (mv.type === 'home') { dest = this.home[k].p.clone(); yaw = this.home[k].yaw; }
    else if (mv.type === 'turn') { this.base[k].yaw = yaw + Math.PI; if (instant) a.root.rotation.y = this.base[k].yaw; return; }
    if (!dest) return;
    this.base[k] = { p: dest.clone(), yaw };
    if (instant) { a.walkTarget = null; a.root.position.copy(dest); a.root.rotation.y = yaw; }
    else a.walkTo(dest, !!mv.run);
  }

  // ================= descrieri =================
  speakerInfo(i) { return { speaker: this.segs[i].who, listener: this.listenerOf(i) }; }
  async compile(indices) {
    const names = this.names(), sample = this.c.getSample?.();
    const items = indices.filter(i => this.segs[i]?.desc?.trim()).map(i => ({ i, n: i + 1, text: this.segs[i].desc.trim(), ...this.speakerInfo(i) }));
    indices.forEach(i => { if (this.segs[i] && !this.segs[i].desc?.trim()) this.segs[i].plan = null; });
    if (!items.length) { this.afterEdit(); return; }
    let viaAI = false;
    if (sample) {
      this.el('segPlanInfo').textContent = 'Claude citește descrierea…';
      try {
        const raw = await sample.json(aiPlanRequest(items, names), { modelTier: 'default' });
        const plans = Array.isArray(raw?.plans) ? raw.plans : [];
        for (const it of items) { const p = plans.find(x => x && x.n === it.n); if (p) { this.segs[it.i].plan = sanitizePlan(p, this.count); viaAI = true; } }
      } catch (e) { if (e?.code === 'not_granted') this.c.noSample?.(); }
    }
    for (const it of items) if (!viaAI || !this.segs[it.i].plan) this.segs[it.i].plan = planLocal(it.text, names, it.speaker, it.listener);
    this.cur = -2; this.afterEdit(); this.preview();
    return viaAI;
  }
  async compileSel() {
    const s = this.segs[this.sel]; if (!s) return;
    s.desc = this.el('segDesc').value; const ai = await this.compile([this.sel]);
    if (s.desc.trim() && !s.plan?.acts.length && !s.plan?.camera) this.c.toast('Nu am recunoscut acțiuni. Încearcă: „Roșu se sperie și fuge”, „Ninja merge la Roșu și îl lovește”.', 6);
    else if (s.desc.trim()) this.c.toast(ai ? 'Descriere aplicată (Claude).' : 'Descriere aplicată.');
  }
  fillAll() {
    const names = this.names();
    this.el('allDesc').value = this.segs.map((s, i) => `#${i + 1} ${names[s.who]}: ${s.desc || ''}`).join('\n');
  }
  async compileAll() {
    const lines = this.el('allDesc').value.split('\n'); let n = 0;
    for (const l of lines) { const m = l.match(/^\s*#?(\d+)\s*(?:[^:]*)?:\s*(.*)$/); if (!m) continue; const s = this.segs[+m[1] - 1]; if (!s) continue; s.desc = m[2].trim(); n++; }
    if (!n) return this.c.toast('Scrie rânduri ca „#3 Ninja: se enervează și pleacă”. Apasă întâi „Completează lista”.', 6);
    const ai = await this.compile(this.segs.map((_, i) => i));
    this.c.toast(`${n} descrieri aplicate` + (ai ? ' (Claude).' : '.'));
  }

  lookFor(actor) {
    if (!this.active || this.spk == null || this.spk < 0) return null;
    const k = this.actors.indexOf(actor); if (k < 0 || k >= this.count) return null;
    const tgtI = k === this.spk ? this.lst : this.spk;
    const a = this.actors[tgtI]; if (!a || tgtI === k) return null;
    return { position: a.root.position.clone().add(new THREE.Vector3(0, 1.5 * a.root.scale.x, 0)) };
  }

  // ================= bucla =================
  // întoarce true când istorioara conduce camera
  update(dt, time) {
    if (!this.active) return false;
    const a = this.c.audio; this.actors[0] = this.c.getChar();
    if (this.playing) {
      this.t = a.ctx.currentTime - this.t0;
      if (this.t >= this.buf.duration) {
        this.t = this.buf.duration; this.pause();
        if (this.recording) { this.recording = false; setTimeout(() => this.c.stopRec(), 600); this.el('tlRec').textContent = '● Înregistrează istorioara'; }
      }
      this.applyAt(this.t, true); this.runDue(this.t, true);
      this.followPlayhead();
    }
    const wob = this.c.getWobble?.() ?? 0;
    this.actors.slice(0, this.count).forEach(x => { if (x) x.wobble = wob; });
    this.hits = this.hits.filter(h => {
      const A = this.actors[h.by]; if (!A) return false;
      if (h.wait) { if (A.walkTarget) return true; h.wait = false; A.setPose(h.pose); A.poseT = 0; } // întâi ajunge, apoi lovește
      h.t -= dt; if (h.t > 0) return true;
      const v = h.tg != null && this.actors[h.tg] && this.actors[h.tg].root.position.distanceTo(A.root.position) < 2.7 * A.root.scale.x ? h.tg : this.victimOf(h.by);
      const V = this.actors[v]; if (V) { V.hit(A.root.position, h.str); V.setExpression(Math.random() < 0.5 ? 'surprised' : 'scared'); if (h.sfx) this.c.audio.play(Math.random() < 0.5 ? 'boing' : 'pop'); this.c.vfx.onEvent?.('shake', 0.25); } return false; });
    if (this.playing && this.autoGest && this.cur >= 0) this.autoGestures(dt);
    if (this.recording && !this.c.isRec()) { this.recording = false; this.pause(); this.el('tlRec').textContent = '● Înregistrează istorioara'; }
    // lip-sync din anvelopa sunetului
    const { rms, zcr, thr, peak } = this.env, f = Math.min(rms.length - 1, Math.floor(this.t / HOP));
    const lvl = this.playing && this.spk >= 0 ? clamp((rms[f] - thr) / Math.max(1e-4, peak - thr) * 1.3, 0, 1) : 0;
    const bright = clamp(zcr[f] * 12, 0, 1);
    this.actors.slice(0, this.count).forEach((act, k) => {
      if (!act) return;
      const target = k === this.spk ? lvl : 0;
      this.lip[k] = (this.lip[k] || 0) + (target - (this.lip[k] || 0)) * (target > (this.lip[k] || 0) ? 0.7 : 0.35);
      act.lip = this.lip[k]; act.lipBright += (bright - act.lipBright) * 0.3; act.talking = false;
      // corpul se întoarce puțin spre partener
      const b = this.base[k]; if (!b) return;
      if (act.walkTarget) { if (k > 0) act.update(dt, time, this.c.camera); return; }
      let want = b.yaw;
      const lk = this.lookFor(act);
      if (lk) { const y = Math.atan2(lk.position.x - act.root.position.x, lk.position.z - act.root.position.z); let d = y - b.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); want = b.yaw + d * 0.35; }
      let dy = want - act.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); act.root.rotation.y += dy * Math.min(1, dt * 3);
      if (k > 0) act.update(dt, time, lk || this.c.camera);
    });
    // camera: tăietură instant + apropiere lentă
    if (this.shot && !this.freeCam && this.actors[this.shot.who]) {
      // cadrul se recalculează mereu, ca să urmărească personajul care merge
      const sh = this.shot, want = this.shotFor(sh.kind, sh.who, sh.L); sh.t += dt;
      if (sh.snap || !sh.pos) { sh.pos = want.pos.clone(); sh.tgt = want.tgt.clone(); sh.snap = false; }
      else { const f = Math.min(1, dt * 2.5); sh.pos.lerp(want.pos, f); sh.tgt.lerp(want.tgt, f); }
      const pos = sh.pos.clone(), tgt = sh.tgt.clone(), live = this.c.getLiveCam?.() ?? true;
      if (live) {
        const T = sh.t, up = new THREE.Vector3(0, 1, 0), rel = pos.clone().sub(tgt), dist = rel.length(), sc = this.actors[sh.who].root.scale.x;
        if (sh.move === 'in') pos.lerp(tgt, Math.min(0.3, T * 0.045));
        else if (sh.move === 'out') pos.addScaledVector(rel, Math.min(0.35, T * 0.04));
        else if (sh.move === 'arcL' || sh.move === 'arcR') { rel.applyAxisAngle(up, (sh.move === 'arcL' ? 1 : -1) * Math.min(0.6, T * 0.07)); pos.copy(tgt).add(rel); }
        else if (sh.move === 'crane') { pos.y += Math.min(0.9, T * 0.12) * sc; }
        else if (sh.move === 'truck') { const side = new THREE.Vector3(rel.z, 0, -rel.x).normalize(), d = Math.min(1, T * 0.12) * sc * sh.dir; pos.addScaledVector(side, d); tgt.addScaledVector(side, d * 0.6); }
        // cameră ținută în mână: tremur lent, mic
        const w = time, a = 0.012 * dist;
        pos.x += (Math.sin(w * 1.3) * 0.6 + Math.sin(w * 2.9 + 1) * 0.4) * a; pos.y += (Math.sin(w * 1.7 + 2) * 0.6 + Math.sin(w * 3.3) * 0.4) * a * 0.7; pos.z += Math.sin(w * 1.1 + 4) * a * 0.6;
        tgt.x += Math.sin(w * 0.9 + 3) * a * 0.4; tgt.y += Math.sin(w * 1.4 + 5) * a * 0.3;
        // tăieturi dinamice în timpul dialogului
        if (this.playing && this.autoCam) {
          if (this.cur >= 0) { this.gapT = 0; const s = this.segs[this.cur]; if (!sh.fixed && sh.t > sh.dur && s.b - this.t > 1.3) this.recut(this.cur); else if (sh.react && sh.t > sh.dur) this.shot = this.newShot(Math.random() < 0.5 ? 'close' : 'ots', s.who, this.listenerOf(this.cur)); }
          else if ((this.gapT += dt) > 1.6 && sh.kind !== 'wide') this.shot = this.newShot('wide', sh.who, sh.L);
        }
      } else { const k = Math.min(0.12, sh.t * (sh.kind === 'wide' ? 0.015 : 0.03)); pos.lerp(tgt, k); }
      this.c.camera.position.copy(pos);
      this.c.controls.target.copy(tgt);
    }
    this.drawHead();
    return !this.freeCam;
  }

  // vorbitorul schimbă gesturile pe accentele din voce, ascultătorul dă din cap / se gândește
  autoGestures(dt) {
    const s = this.segs[this.cur], spk = this.actors[s.who];
    const fixed = (s.pose && s.pose !== 'talk') || s.plan?.acts.some(a => a.pose && (a.who === s.who || a.who === 'all'));
    this.gT -= dt;
    if (spk && !fixed && !spk.walkTarget && !spk.fall && this.gT <= 0 && ((this.lip[s.who] || 0) > 0.55 || this.gT < -0.8)) {
      const opts = ['talk', 'point', 'shrug', 'talk', 'hips', 'armscross', 'talk', 'nod', 'think'];
      const g = opts[Math.floor(Math.random() * opts.length)]; spk.setPose(g === spk.pose ? 'talk' : g); this.gT = 1.5 + Math.random() * 1.8;
    }
    const L = this.lst, la = L >= 0 && this.actors[L];
    const rfixed = (s.reactPose && s.reactPose !== 'idle') || s.plan?.acts.some(a => a.pose && a.who === L);
    if (la && !rfixed && !la.walkTarget && !la.fall && (this.rT -= dt) <= 0) {
      const r = ['nod', 'idle', 'idle', 'think', 'armscross', 'nod', 'hips']; la.setPose(r[Math.floor(Math.random() * r.length)]); this.rT = 2 + Math.random() * 2.5;
    }
  }

  // ================= linia de timp (desen) =================
  xToT(e) { const r = this.el('tlCanvas').getBoundingClientRect(); return clamp((e.clientX - r.left) / this.pps, 0, this.buf?.duration || 0); }
  tlDown(e) {
    if (!this.buf) return; const t = this.xToT(e), tol = 7 / this.pps;
    for (let i = 0; i < this.segs.length; i++) {
      const s = this.segs[i];
      if (Math.abs(t - s.a) < tol) { this.drag = { edge: 'a', i }; this.select(i); return; }
      if (Math.abs(t - s.b) < tol) { this.drag = { edge: 'b', i }; this.select(i); return; }
    }
    const i = this.segAt(t);
    if (i >= 0) { this.select(i); this.seek(t); }
    else { this.sel = -1; this.renderSel(); this.seek(t); }
    this.drag = { seek: true }; this.el('tlCanvas').setPointerCapture(e.pointerId);
  }
  tlMove(e) {
    const cv = this.el('tlCanvas'); if (!this.buf) return;
    const t = this.xToT(e);
    if (!this.drag) { const tol = 7 / this.pps; cv.style.cursor = this.segs.some(s => Math.abs(t - s.a) < tol || Math.abs(t - s.b) < tol) ? 'ew-resize' : 'pointer'; return; }
    if (this.drag.seek) { this.seek(t); return; }
    const { i, edge } = this.drag, s = this.segs[i], prev = this.segs[i - 1], next = this.segs[i + 1];
    if (edge === 'a') s.a = +clamp(t, prev ? prev.b : 0, s.b - 0.1).toFixed(3);
    else s.b = +clamp(t, s.a + 0.1, next ? next.a : this.buf.duration).toFixed(3);
    this.cur = -2; this.renderSel(); this.drawWave();
  }
  scrollTo(t) { const sc = this.el('tlScroll'), x = t * this.pps; if (x < sc.scrollLeft + 30 || x > sc.scrollLeft + sc.clientWidth - 60) sc.scrollLeft = x - sc.clientWidth * 0.3; }
  followPlayhead() { const sc = this.el('tlScroll'), x = this.t * this.pps; if (x > sc.scrollLeft + sc.clientWidth - 40 || x < sc.scrollLeft) sc.scrollLeft = x - 40; }

  drawWave() {
    if (!this.buf) return;
    const sc = this.el('tlScroll'), cv = this.el('tlCanvas'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = Math.max(sc.clientWidth, Math.ceil(this.buf.duration * this.pps) + 20), H = 96;
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    if (cv.width !== W * dpr || cv.height !== H * dpr) { cv.width = W * dpr; cv.height = H * dpr; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const pps = this.pps, { rms, peak } = this.env, names = this.names();
    // secunde
    g.fillStyle = '#6f6990'; g.font = '11px Rubik, sans-serif';
    const step = pps < 25 ? 5 : pps < 50 ? 2 : 1;
    for (let s = 0; s <= this.buf.duration; s += step) { const x = s * pps; g.fillRect(x, 0, 1, 6); g.fillText(s + 's', x + 3, 10); }
    // replici
    this.segs.forEach((s, i) => {
      const x = s.a * pps, w = Math.max(2, (s.b - s.a) * pps), col = SPK_COLORS[s.who] || '#888';
      g.fillStyle = col + (i === this.sel ? 'ff' : 'b0'); g.fillRect(x, 14, w, 22);
      g.fillStyle = col + '26'; g.fillRect(x, 36, w, H - 36);
      if (i === this.sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x + 1, 15, w - 2, H - 16); }
      if (w > 18) { g.fillStyle = '#16121f'; g.font = '600 12px Rubik, sans-serif'; g.save(); g.beginPath(); g.rect(x, 14, w - 3, 22); g.clip(); g.fillText((s.who + 1) + ' ' + (names[s.who] || ''), x + 5, 29); g.restore(); }
    });
    // undă
    g.fillStyle = '#c9c3e6'; const mid = 36 + (H - 36) / 2, amp = (H - 40) / 2;
    for (let x = 0; x < this.buf.duration * pps; x++) {
      const f0 = Math.floor(x / pps / HOP), f1 = Math.max(f0 + 1, Math.floor((x + 1) / pps / HOP)); let m = 0;
      for (let f = f0; f < f1 && f < rms.length; f++) m = Math.max(m, rms[f]);
      const h = Math.min(1, m / (peak * 1.2)) * amp; g.fillRect(x, mid - h, 1, h * 2 || 1);
    }
    this.waveImg = g.getImageData(0, 0, cv.width, cv.height);
    this.drawHead(true);
  }
  drawHead(fresh) {
    const cv = this.el('tlCanvas'); if (!this.waveImg || !this.buf) return;
    const g = cv.getContext('2d'), dpr = cv.width / parseFloat(cv.style.width);
    if (!fresh) g.putImageData(this.waveImg, 0, 0);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const x = this.t * this.pps; g.fillStyle = '#ff4d5e'; g.fillRect(x - 1, 0, 2, cv.height / dpr);
    g.beginPath(); g.moveTo(x - 6, 0); g.lineTo(x + 6, 0); g.lineTo(x, 8); g.fill();
    this.el('tlTime').textContent = fmt(this.t) + ' / ' + fmt(this.buf.duration);
  }

  // ================= salvare =================
  save() {
    clearTimeout(this.saveT);
    this.saveT = setTimeout(() => dbPut('project', { segs: this.segs, count: this.count, cast: this.cast, clipName: this.clipName, savedAt: Date.now() }), 600);
  }
  async checkSaved() {
    const p = await dbGet('project'); if (!p?.segs?.length) return;
    const b = this.el('resumeBtn'); b.hidden = false; b.textContent = 'Reia ultimul proiect: ' + (p.clipName || 'clip') + ' (' + p.segs.length + ' replici)';
  }
  async resume() {
    const [p, f] = await Promise.all([dbGet('project'), dbGet('clip')]);
    if (!p || !f) return this.c.toast('Nu găsesc clipul salvat. Încarcă-l din nou.');
    const file = f instanceof File ? f : new File([f], p.clipName || 'clip', { type: f.type });
    this.loadFile(file, { ...p, noBlob: true });
  }
}
