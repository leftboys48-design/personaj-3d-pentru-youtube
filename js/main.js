// Studioul: leagă cerul, lumea, personajul, vremea, efectele, sunetul, camera, promptul și înregistrarea.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { SkySystem } from './sky.js';
import { World, LOCATIONS, OBJECTS } from './world.js';
import { Character, EXPRESSIONS, POSES, STYLES } from './character.js';
import { VFX, VFX_TYPES } from './vfx.js';
import { Weather, WEATHER } from './weather.js';
import { AudioEngine, SFX, MUSIC } from './audio.js';
import { parseLocal, aiRequest, sanitize, CAMERAS } from './prompt.js';
import { Story } from './story.js';

const $ = id => document.getElementById(id);
const canvas = $('view'), stage = $('stage');

// ---------- motor ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xcfe6ff, 0.008);
const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 2000);
camera.position.set(0, 2.2, 8);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 1.2, 0); controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.495; controls.minDistance = 1; controls.maxDistance = 80;

const sky = new SkySystem(scene, renderer);
const fill = new THREE.PointLight(0xc8d8ff, 0, 30, 1); fill.position.set(0.5, 0.6, 0); camera.add(fill); scene.add(camera);
const world = new World(scene);
let char = new Character('ninja'); scene.add(char.root);
const vfx = new VFX(scene);
const weather = new Weather(scene);
const audio = new AudioEngine();

// ---------- stare (se poate salva) ----------
const S = {
  style: 'ninja', name: 'Ninja', wobble: 0.7, liveCam: true, loc: 'field', custom: null, time: 12, azimuth: 180, cycle: false, cycleSpeed: 1,
  weather: 'clear', wInt: 0.6, clouds: 0.3, wind: 0.2, fog: 0.1,
  expr: 'neutral', pose: 'idle', colors: { ...STYLES.ninja.colors }, hat: 'none', scale: 1,
  music: 'off', camera: 'medium', fov: 40, follow: true, orbit: false, aspect: '16:9', quality: '720', objects: [], charPos: [0, 0], charRot: 0,
};

let shake = 0, camTween = null, selected = null, selHelper = null, bubbleT = 0, seq = null, toastT = 0;
const caps = { sample: null, tts: null, downloads: null };

function toast(msg, sec = 2.5) { const t = $('toast'); t.textContent = msg; t.hidden = false; toastT = sec; }
function log(msg) { $('promptLog').textContent = msg; }

// ---------- dimensiune / format ----------
function resolution() {
  const h = +S.quality, [a, b] = S.aspect.split(':').map(Number);
  if (a >= b) return [Math.round(h * a / b / 2) * 2, h];
  return [h, Math.round(h * b / a / 2) * 2];
}
function resize() {
  const [w, h] = resolution();
  if (canvas.width !== w || canvas.height !== h) { renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); vfx.setScale(h); }
  const r = stage.getBoundingClientRect(), k = Math.min(r.width / w, r.height / h);
  canvas.style.width = Math.floor(w * k) + 'px'; canvas.style.height = Math.floor(h * k) + 'px';
}
new ResizeObserver(resize).observe(stage);

// ---------- aplicare stare ----------
function locSpec() { return S.custom || LOCATIONS[S.loc]; }
function setLocation(id, custom) {
  S.loc = custom ? 'custom' : id; S.custom = custom || null;
  world.clearObjects(); select(null);
  const spec = world.setLocation(custom || id);
  sky.setVisible(spec.sky !== false);
  scene.background = spec.sky === false ? new THREE.Color(spec.background || '#000') : null;
  if (spec.weather) setWeather(spec.weather);
  world.scenery.traverse(o => { if (o.userData?.fx) vfx.start(o.userData.fx, fxFollow(o), Infinity, 'obj' + o.uuid); });
  document.querySelectorAll('#locCards button').forEach(b => b.classList.toggle('on', b.dataset.k === S.loc));
  sky.stars.visible = true;
}
function fxFollow(o) { const off = o.userData.fx === 'fire' ? 0.1 : 0; return () => { if (!o.parent) return null; const p = o.getWorldPosition(new THREE.Vector3()); p.y += off; return p; }; }
function setWeather(w, i) { S.weather = w; if (i != null) S.wInt = i; weather.set(w, S.wInt); $('wInt').value = S.wInt; mark('weatherChips', w); }
function setExpr(e) { if (char.setExpression(e)) { S.expr = e; mark('exprChips', e); } }
function setWobble(v) { S.wobble = v; for (const id of ['wobble', 'stWobble']) { const e = $(id); if (e) e.value = v; } }
function setLiveCam(v) { S.liveCam = v; for (const id of ['liveCam', 'stLiveCam']) { const e = $(id); if (e) e.checked = v; } }
function setPose(p) {
  if (!POSES[p]) return;
  if (p === 'walk' || p === 'run') {
    const a = Math.random() * Math.PI * 2, d = 2 + Math.random() * 3, base = char.root.position;
    char.walkTo(new THREE.Vector3(base.x + Math.cos(a) * d, 0, base.z + Math.sin(a) * d), p === 'run');
  } else char.setPose(p);
  if (p === 'fall') return;
  S.pose = p; mark('poseChips', p);
}
const COLOR_INPUTS = [['body', 'cBody'], ['belly', 'cBelly'], ['pants', 'cPants'], ['shoes', 'cShoes'], ['eyes', 'cEyes'], ['mask', 'cMask'], ['mask2', 'cMask2']];
const COLOR_LABELS = { ninja: { body: 'Costum și glugă', belly: 'Mâini și fașă' }, bear: { body: 'Corp', belly: 'Burtă și mâini' } };
function applyColors() {
  char.setColors(S.colors);
  for (const [k, id] of COLOR_INPUTS) if (S.colors[k]) $(id).value = S.colors[k];
  document.querySelectorAll('.ninjaOnly').forEach(e => e.hidden = S.style !== 'ninja');
  document.querySelectorAll('.bearOnly').forEach(e => e.hidden = S.style === 'ninja');
  for (const [k, txt] of Object.entries(COLOR_LABELS[S.style] || {})) { const l = $('lbl_' + k); if (l) l.textContent = txt; }
}
// schimbă modelul personajului păstrând locul, mimica și poziția
function setStyle(style, keepColors) {
  if (!STYLES[style]) return;
  const old = char, next = new Character(style);
  next.root.position.copy(old.root.position); next.root.rotation.copy(old.root.rotation); next.root.scale.copy(old.root.scale);
  scene.remove(old.root); scene.add(next.root); char = next;
  if (S.style !== style && !keepColors) S.colors = { ...STYLES[style].colors };
  S.style = style; $('styleSel').value = style;
  applyColors(); char.setHat(S.hat); char.setExpression(S.expr); char.setPose(S.pose === 'walk' || S.pose === 'run' || S.pose === 'fall' ? 'idle' : S.pose); setWobble(S.wobble ?? 0.7); setLiveCam(S.liveCam ?? true);
}
function setName(n) { S.name = n.trim() || 'Pipo'; $('charName').textContent = S.name; $('nameIn').value = S.name; }
function setScale(s) { S.scale = s; char.root.scale.setScalar(s); $('charScale').value = s; }

function addObj(type, opt = {}) {
  const count = opt.count || 1, made = [];
  for (let i = 0; i < count; i++) {
    let p;
    if (opt.pos) p = opt.pos.clone();
    else {
      const f = char.root.position, a = (Math.random() - 0.5) * Math.PI * 1.4 + Math.PI + char.root.rotation.y, d = (count > 1 ? 3 + Math.random() * 6 : 2.6) * S.scale;
      p = new THREE.Vector3(f.x + Math.sin(a) * d, 0, f.z + Math.cos(a) * d);
      if (count === 1) p = freeSpot(type);
    }
    const o = world.addObject(type, p, { color: opt.color, text: opt.text, rot: opt.rot ?? (count > 1 ? Math.random() * 6.28 : -0.4), scale: opt.scale });
    if (!o) continue;
    if (o.userData.fx) vfx.start(o.userData.fx, fxFollow(o), Infinity, 'obj' + o.uuid);
    made.push(o);
  }
  if (made.length === 1 && !opt.silent) select(made[0]);
  return made;
}

const BIG = { house: 3.2, building: 4, car: 2, tent: 1.8, tree: 1.6, pine: 1.4, palm: 1.4, umbrella: 1.4, rocket: 1.2 };
function freeSpot(type) {
  const f = char.root.position, yaw = char.root.rotation.y, need = (BIG[type] || 0.9) * S.scale;
  for (let ring = 0; ring < 4; ring++) for (const a of [2.2, -2.2, 1.75, -1.75, 2.7, -2.7, Math.PI]) {
    const d = 1.6 + need + ring * 2;
    const p = new THREE.Vector3(f.x + Math.sin(yaw + a) * d, 0, f.z + Math.cos(yaw + a) * d);
    if (p.distanceTo(camera.position) < 4 + need) continue;
    if (world.objects.children.every(o => o.position.distanceTo(p) > need + (BIG[o.userData.type] || 0.9) * o.scale.x)) return p;
  }
  return new THREE.Vector3(f.x + 3, 0, f.z - 3);
}
function vanish(teleport) {
  const r = char.root; vfx.play('dust', r.position.clone()); puff(r.position); audio.play('whoosh');
  r.visible = false;
  vfx.later(1.1, () => {
    if (teleport) { const a = Math.random() * Math.PI * 2, d = 2.5 * S.scale; const to = r.position.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d - 1)); if (to.distanceTo(camera.position) > 3) r.position.copy(to); }
    r.visible = true; puff(r.position); audio.play('pop');
  });
}
function puff(p) { for (let i = 0; i < 70; i++) vfx.norm.emit(p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 1.6, (Math.random() - 0.5) * 0.8)), new THREE.Vector3().randomDirection().multiplyScalar(1.5 + Math.random()), { life: 1 + Math.random() * 0.8, s0: 2.5, s1: 6, c0: new THREE.Color('#9a9aa2'), c1: new THREE.Color('#d8d8dc'), a: 0.85, drag: 2.5 }); }
function playVfx(type, where) {
  const at = where || $$('input[name=fxAt]:checked')?.value || 'char';
  let p;
  if (at === 'sel' && selected) p = selected.position.clone();
  else if (at === 'rand') { const a = Math.random() * Math.PI * 2, d = 3 + Math.random() * 6; p = char.root.position.clone().add(new THREE.Vector3(Math.cos(a) * d, 0, Math.sin(a) * d - 2)); }
  else p = char.root.position.clone();
  if (['sparkles', 'magic', 'hearts', 'bubbles', 'fire', 'smoke'].includes(type) && at === 'char') { const ref = char.root; vfx.play(type, p); const e = vfx.emitters.at(-1); if (e) e.at = () => ref.position; }
  else if (type === 'explosion' && at === 'char') { p.add(new THREE.Vector3(2.5 * S.scale, 0, -1.5)); vfx.play(type, p); }
  else vfx.play(type, p);
  if (type === 'vanish') return vanish(at === 'char');
  if (type === 'magic') audio.play('magic'); if (type === 'sparkles') audio.play('ding');
}
const $$ = s => document.querySelector(s);

// ---------- camere ----------
function camPreset(name, instant) {
  S.camera = name; mark('camChips', name);
  const c = char.root, s = S.scale, yaw = c.rotation.y;
  const P = { wide: [0, 2.6, 10, 1.1], medium: [0, 1.7, 5, 1.25], close: [0, 1.85, 2.4, 1.7], low: [0.4, 0.35, 3.6, 1.6], top: [0, 11, 4, 0.6], side: [5, 1.6, 0, 1.2], back: [0, 2.1, -5, 1.4], ots: [-0.9, 2.1, -2.2, 1.5] }[name];
  if (!P) return;
  const off = new THREE.Vector3(P[0], P[1], P[2]).multiplyScalar(s).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const pos = c.position.clone().add(off);
  let tgt = c.position.clone().add(new THREE.Vector3(0, P[3] * s, 0));
  if (name === 'back' || name === 'ots') tgt = c.position.clone().add(new THREE.Vector3(0, 1.3 * s, 6 * s).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
  if (instant) { camera.position.copy(pos); controls.target.copy(tgt); return; }
  camTween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt };
}

// ---------- vorbire ----------
async function speak(text, withVoice) {
  if (!text) return;
  showBubble(text, Math.max(2.2, text.length * 0.075));
  char.talking = true;
  if (!withVoice) { setTimeout(() => char.talking = false, Math.max(1200, text.length * 65)); return; }
  if (caps.tts) {
    try { const v = $('voiceSel').value; await caps.tts.speak(text, v ? { voice: v } : {}); } catch (e) { if (e?.code !== 'viewer_stopped') toast('Vocea nu a pornit: ' + (e?.code || 'eroare')); }
    char.talking = false;
  } else if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance(text); u.lang = /[ăâîșțşţ]|\b(si|sa|este|salut)\b/i.test(text) ? 'ro-RO' : 'en-US'; u.pitch = 1.4; u.rate = 1.05;
    u.onend = u.onerror = () => char.talking = false; speechSynthesis.cancel(); speechSynthesis.speak(u);
    setTimeout(() => char.talking = false, text.length * 120 + 2000);
  } else setTimeout(() => char.talking = false, text.length * 65);
}
function showBubble(text, sec) { const b = $('bubble'); b.textContent = text; b.hidden = false; bubbleT = sec; }

// ---------- comenzi (din prompt, AI, secvență) ----------
function applyCmd(c) {
  const done = [];
  if (c.customLocation) { setLocation(null, c.customLocation); done.push('loc: ' + c.customLocation.label); if (c.customLocation.amb) S.customAmb = c.customLocation.amb; }
  else if (c.location) { setLocation(c.location); done.push(LOCATIONS[c.location].label); }
  if (c.time != null) { S.time = sky.time = c.time; done.push('ora ' + fmtTime(c.time)); }
  if (c.cycle != null) { S.cycle = sky.autoCycle = c.cycle; $('autoCycle').checked = c.cycle; }
  if (c.azimuth != null) { S.azimuth = sky.azimuth = c.azimuth; }
  if (c.weather) { setWeather(c.weather, c.intensity); done.push(WEATHER[c.weather]); if (c.weather === 'clear' && c.clouds == null) setClouds(0.15); if (c.weather === 'cloudy') setClouds(0.8); }
  else if (c.intensity != null) setWeather(S.weather, c.intensity);
  if (c.clouds != null) setClouds(c.clouds);
  if (c.wind != null) { S.wind = c.wind; $('wind').value = c.wind; }
  if (c.fog != null) { S.fog = c.fog; $('fog').value = c.fog; }
  if (c.style && c.style !== S.style) { setStyle(c.style); done.push('model ' + STYLES[c.style].label); }
  if (c.colors) { Object.assign(S.colors, c.colors); applyColors(); done.push('culori noi'); }
  if (c.hat) { S.hat = c.hat; char.setHat(c.hat); $('hatSel').value = c.hat; }
  if (c.scale) setScale(c.scale);
  if (c.expression) { setExpr(c.expression); done.push(EXPRESSIONS[c.expression].label); }
  if (c.come) { const to = camera.position.clone().lerp(char.root.position, 0.55); char.walkTo(to); }
  if (c.pose) { setPose(c.pose); done.push(POSES[c.pose].label); }
  if (c.clearObjects) { world.clearObjects(); select(null); }
  (c.add || []).forEach(a => { addObj(a.type, { count: a.count, color: a.color, text: a.text, silent: true }); done.push('+' + (a.count > 1 ? a.count + ' ' : '') + OBJECTS[a.type]); });
  if (c.clearVfx) vfx.clear();
  (c.vfx || []).forEach(v => { playVfx(v, 'char'); done.push(VFX_TYPES[v]); });
  (c.sfx || []).forEach(s => { if (!(s === 'explosion' && c.vfx?.includes('explosion'))) audio.play(s); done.push('♪ ' + SFX[s]); });
  if (c.music) { setMusic(c.music); done.push('muzică ' + MUSIC[c.music].toLowerCase()); }
  if (c.wobble != null) { setWobble(c.wobble); done.push(c.wobble ? 'mișcare moale (ragdoll)' : 'mișcare rigidă'); }
  if (c.orbit != null) { S.orbit = c.orbit; $('camOrbit').checked = c.orbit; }
  if (c.camera) { camPreset(c.camera); done.push('cameră ' + CAMERAS[c.camera].toLowerCase()); }
  if (c.say) { speak(c.say, !!(caps.tts || 'speechSynthesis' in window)); done.push('„' + c.say + '”'); }
  syncSkyUI();
  return done;
}

async function runPrompt(text) {
  text = text.trim(); if (!text) return;
  audio.ensure();
  const local = parseLocal(text, S.name);
  if ($('aiMode').checked && caps.sample) {
    log('Claude compune scena…');
    try {
      const raw = await caps.sample.json(aiRequest(text, brief()), { modelTier: 'default' });
      const c = sanitize(raw || {});
      const done = applyCmd(c);
      log((c.note ? c.note + ' · ' : '') + (done.join(' · ') || 'nimic de schimbat'));
    } catch (e) {
      if (e?.code === 'not_granted') { $('aiWrap').hidden = true; $('aiMode').checked = false; }
      log('AI indisponibil (' + (e?.code || 'eroare') + '), am folosit parserul local.');
      const done = applyCmd(local.cmd); if (done.length) log('Local: ' + done.join(' · '));
    }
    return;
  }
  const done = applyCmd(local.cmd);
  log(done.length ? done.join(' · ') : 'Nu am recunoscut nimic. Încearcă cuvinte ca „noapte”, „plajă”, „ploaie”, „fericit”, „dansează”, „explozie”' + (caps.sample ? ' sau bifează AI.' : '.'));
}
function brief() { return { name: S.name, location: S.loc === 'custom' ? S.custom?.label : S.loc, time: +S.time.toFixed(1), weather: S.weather, expression: S.expr, pose: S.pose, music: S.music, camera: S.camera }; }

// ---------- interfață ----------
function chips(id, dict, fn) {
  $(id).innerHTML = Object.entries(dict).map(([k, v]) => `<button type="button" data-k="${k}">${typeof v === 'string' ? v : v.label}</button>`).join('');
  $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (b) { audio.ensure(); fn(b.dataset.k); } });
}
function mark(id, k) { document.querySelectorAll('#' + id + ' button').forEach(b => b.classList.toggle('on', b.dataset.k === k)); }
function fmtTime(t) { const h = Math.floor(t) % 24, m = Math.floor((t % 1) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); }
function setClouds(v) { S.clouds = v; $('clouds').value = v; }
function setMusic(m) { S.music = m; audio.setMusic(m); mark('musicChips', m); }
function syncSkyUI() { $('time').value = S.time; $('timeOut').textContent = fmtTime(S.time); $('azimuth').value = S.azimuth; $('aziOut').textContent = Math.round(S.azimuth) + '°'; }

chips('exprChips', EXPRESSIONS, setExpr);
chips('poseChips', POSES, setPose);
chips('weatherChips', WEATHER, w => setWeather(w));
chips('vfxChips', VFX_TYPES, t => playVfx(t));
chips('objChips', OBJECTS, t => addObj(t, t === 'sign' ? { text: prompt2('Abonează-te!') } : {}));
chips('sfxChips', SFX, s => audio.play(s));
chips('musicChips', MUSIC, setMusic);
chips('camChips', CAMERAS, c => camPreset(c));
function prompt2(d) { const t = $('sayText').value.trim(); return t || d; }
$('locCards').innerHTML = Object.entries(LOCATIONS).map(([k, v]) => `<button type="button" data-k="${k}"><i style="background:${v.ground || v.background}"></i>${v.label}</button>`).join('');
$('locCards').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { audio.ensure(); setLocation(b.dataset.k); } });

document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => {
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.dataset.pane === b.dataset.tab));
}));

$('time').oninput = e => { S.time = sky.time = +e.target.value; syncSkyUI(); };
$('azimuth').oninput = e => { S.azimuth = sky.azimuth = +e.target.value; syncSkyUI(); };
$('autoCycle').onchange = e => { S.cycle = sky.autoCycle = e.target.checked; };
$('cycleSpeed').oninput = e => { S.cycleSpeed = sky.cycleSpeed = +e.target.value; };
$('wInt').oninput = e => setWeather(S.weather, +e.target.value);
$('clouds').oninput = e => S.clouds = +e.target.value;
$('wind').oninput = e => S.wind = +e.target.value;
$('fog').oninput = e => S.fog = +e.target.value;
$('lightningBtn').onclick = () => strike();
$('shakeBtn').onclick = () => shake = 0.5;
$('flashBtn').onclick = () => sky.strike();
$('vfxClear').onclick = () => vfx.clear();
$('objClear').onclick = () => { world.clearObjects(); select(null); };
$('sayBtn').onclick = () => { audio.ensure(); speak($('sayText').value.trim(), true); };
$('bubbleBtn').onclick = () => speak($('sayText').value.trim(), false);
$('nameIn').oninput = e => setName(e.target.value);
$('hatSel').onchange = e => { S.hat = e.target.value; char.setHat(S.hat); };
$('charScale').oninput = e => setScale(+e.target.value);
for (const [k, id] of COLOR_INPUTS) $(id).oninput = e => { S.colors[k] = e.target.value; char.setColors(S.colors); };
$('styleSel').onchange = e => { setStyle(e.target.value); if (S.name === 'Pipo' || S.name === 'Ninja') setName(STYLES[S.style].label === 'Ninja' ? 'Ninja' : 'Pipo'); };
$('voiceFile').onchange = e => { const f = e.target.files[0]; if (!f) return; audio.playVoiceFile(f); toast('Voce încărcată: gura urmează sunetul'); e.target.value = ''; };
$('micBtn').onclick = async () => { try { await audio.startMic(); toast('Microfon pornit: vorbește!'); } catch { toast('Microfonul nu e permis aici. Deschide studioul local (vezi README) sau încarcă un fișier audio.', 5); } };
$('voiceStop').onclick = () => audio.stopVoice();
$('musicFile').onchange = e => { const f = e.target.files[0]; if (f) { audio.playMusicFile(f); mark('musicChips', ''); } e.target.value = ''; };
const vols = () => audio.setVolumes({ master: +$('vMaster').value, amb: +$('vAmb').value, music: +$('vMusic').value });
['vMaster', 'vAmb', 'vMusic'].forEach(id => $(id).oninput = vols);
$('ambOn').onchange = e => audio.ambOn = e.target.checked;
$('camOrbit').onchange = e => S.orbit = e.target.checked;
for (const id of ['wobble', 'stWobble']) $(id).oninput = e => setWobble(+e.target.value);
for (const id of ['liveCam', 'stLiveCam']) $(id).onchange = e => setLiveCam(e.target.checked);
$('camFollow').onchange = e => S.follow = e.target.checked;
$('fov').oninput = e => { S.fov = +e.target.value; camera.fov = S.fov; camera.updateProjectionMatrix(); };
$('aspect').onchange = e => { S.aspect = e.target.value; resize(); };
$('quality').onchange = e => { S.quality = e.target.value; resize(); };
$('promptBar').onsubmit = e => { e.preventDefault(); runPrompt($('prompt').value); };
$('cleanBtn').onclick = () => { document.body.classList.toggle('clean'); resize(); if (document.body.classList.contains('clean')) toast('Ecran curat. Apasă H ca să revii.'); };
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === 'h' || e.key === 'H') $('cleanBtn').click();
  if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { world.removeObject(selected); select(null); }
});

// obiect selectat
function select(o) {
  selected = o; if (selHelper) { scene.remove(selHelper); selHelper = null; }
  $('selBox').hidden = !o; if (!o) return;
  selHelper = new THREE.BoxHelper(o, 0x5ad1c4); scene.add(selHelper);
  $('selName').textContent = OBJECTS[o.userData.type] || o.userData.type;
  $('selRot').value = ((THREE.MathUtils.radToDeg(o.rotation.y) % 360) + 360) % 360; $('selScale').value = o.scale.x; $('selColor').value = o.userData.color || '#ffffff';
}
$('selRot').oninput = e => { if (selected) selected.rotation.y = THREE.MathUtils.degToRad(+e.target.value); };
$('selScale').oninput = e => { if (selected) selected.scale.setScalar(+e.target.value); };
$('selColor').onchange = e => { if (selected) select(world.recolor(selected, e.target.value)); };
$('selDel').onclick = () => { if (selected) { world.removeObject(selected); select(null); } };
$('selDup').onclick = () => { if (selected) { const o = selected; addObj(o.userData.type, { pos: o.position.clone().add(new THREE.Vector3(1.5, 0, 0)), color: o.userData.color, text: o.userData.text, rot: o.rotation.y, scale: o.scale.x }); } };

// ---------- mouse: trage personajul / obiectele, dublu-clic = mergi acolo ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
let drag = null;
function pick(e) {
  const r = canvas.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
}
function groundPoint() { const p = new THREE.Vector3(); return ray.ray.intersectPlane(groundPlane, p) ? p : null; }
canvas.addEventListener('pointerdown', e => {
  audio.ensure(); if (e.button !== 0) return; pick(e);
  const hit = ray.intersectObjects([char.root, world.objects], true).find(h => h.object.visible && h.object.type === 'Mesh');
  if (!hit) return;
  const owner = hit.object.userData.owner === 'character' ? char.root : hit.object.userData.ownerObj;
  if (!owner) return;
  if (owner !== char.root) select(owner);
  const gp = groundPoint(); if (!gp) return;
  drag = { o: owner, off: owner.position.clone().sub(gp) }; controls.enabled = false; canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return; pick(e); const gp = groundPoint(); if (!gp) return;
  const old = drag.o.position.clone(); drag.o.position.set(gp.x + drag.off.x, 0, gp.z + drag.off.z);
  if (drag.o === char.root) { char.walkTarget = null; if (S.follow) { const d = drag.o.position.clone().sub(old); camera.position.add(d); controls.target.add(d); } }
});
canvas.addEventListener('pointerup', () => { drag = null; controls.enabled = true; });
canvas.addEventListener('dblclick', e => { pick(e); const gp = groundPoint(); if (gp) { char.walkTo(gp, e.shiftKey); mark('poseChips', 'walk'); } });

// ---------- înregistrare video ----------
let rec = null, recChunks = [], recStart = 0;
function startRec() {
  if (rec) return;
  audio.ensure();
  const stream = canvas.captureStream(30);
  audio.recDest?.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const types = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  const mimeType = types.find(t => window.MediaRecorder?.isTypeSupported?.(t));
  if (!window.MediaRecorder) return toast('Browserul nu poate înregistra video.');
  rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: +S.quality >= 1080 ? 12e6 : 6e6 });
  recChunks = []; rec.ondataavailable = e => e.data.size && recChunks.push(e.data);
  rec.onstop = saveRec; rec.start(500); recStart = performance.now();
  $('recBtn').classList.add('live'); $('recBtn').textContent = '■ Oprește'; $('recInfo').hidden = false;
}
function stopRec() { if (rec && rec.state !== 'inactive') rec.stop(); }
async function saveRec() {
  const type = rec.mimeType || 'video/webm', ext = type.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(recChunks, { type }); rec = null;
  $('recBtn').classList.remove('live'); $('recBtn').textContent = '● Înregistrează'; $('recInfo').hidden = true;
  const filename = `${S.name.replace(/\W+/g, '_') || 'clip'}_${new Date().toLocaleString('sv').replace(/\D/g, '').slice(0, 12)}.${ext}`;
  if (caps.downloads) {
    try { await caps.downloads.save({ filename, data: blob }); toast('Video salvat: ' + filename, 4); return; }
    catch (e) { if (e?.code === 'declined') return toast('Salvare anulată.'); }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.append(a); a.click(); a.remove();
  toast('Video gata: ' + filename + ' (' + (blob.size / 1e6).toFixed(1) + ' MB)', 4);
}
$('recBtn').onclick = () => rec ? stopRec() : startRec();

// ---------- secvență (regie pe secunde) ----------
function parseSeq(txt) { return txt.split('\n').map(l => l.match(/^\s*(\d+(?:[.,]\d+)?)\s*(?:s|sec)?\s*[:\-–]\s*(.+)$/i)).filter(Boolean).map(m => ({ t: parseFloat(m[1].replace(',', '.')), p: m[2] })).sort((a, b) => a.t - b.t); }
function runSeq(record) {
  const items = parseSeq($('seqText').value); if (!items.length) return toast('Scrie rânduri de forma „3: prompt”.');
  audio.ensure(); seq = { t: 0, items, i: 0, end: items.at(-1).t + 4, record };
  if (record) startRec();
}
$('seqRun').onclick = () => runSeq(false);
$('seqRec').onclick = () => runSeq(true);
$('seqStop').onclick = () => { if (seq?.record) stopRec(); seq = null; };

// ---------- salvare scenă ----------
function snapshot() {
  return { ...S, time: +sky.time.toFixed(2), objects: world.serialize(), charPos: [+char.root.position.x.toFixed(2), +char.root.position.z.toFixed(2)], charRot: +char.root.rotation.y.toFixed(2) };
}
function restore(d) {
  if (!d || typeof d !== 'object') return;
  Object.assign(S, d, { colors: { ...S.colors, ...(d.colors || {}) } });
  setStyle(STYLES[S.style] ? S.style : 'ninja', true); setName(S.name); applyColors(); char.setHat(S.hat); $('hatSel').value = S.hat; setScale(S.scale);
  if (S.loc === 'custom' && S.custom) setLocation(null, S.custom); else setLocation(LOCATIONS[S.loc] ? S.loc : 'field');
  sky.time = S.time; sky.azimuth = S.azimuth; sky.autoCycle = S.cycle; $('autoCycle').checked = S.cycle;
  setWeather(S.weather, S.wInt); setClouds(S.clouds); $('wind').value = S.wind; $('fog').value = S.fog;
  setExpr(S.expr); char.root.position.set(S.charPos[0], 0, S.charPos[1]); char.root.rotation.y = S.charRot || 0; setPose(S.pose === 'walk' || S.pose === 'run' || S.pose === 'fall' ? 'idle' : S.pose); setWobble(S.wobble ?? 0.7); setLiveCam(S.liveCam ?? true);
  world.clearObjects(); (d.objects || []).forEach(o => addObj(o.type, { pos: new THREE.Vector3(o.x, 0, o.z), rot: o.rot, scale: o.scale, color: o.color, text: o.text, silent: true }));
  select(null); $('aspect').value = S.aspect; $('quality').value = S.quality; $('fov').value = S.fov; camera.fov = S.fov; camera.updateProjectionMatrix();
  $('camOrbit').checked = S.orbit; $('camFollow').checked = S.follow; mark('musicChips', S.music);
  syncSkyUI(); resize(); camPreset(S.camera || 'medium', true);
}
$('saveScene').onclick = () => { try { localStorage.setItem('studio.scene', JSON.stringify(snapshot())); toast('Scena e salvată în acest browser.'); } catch { toast('Nu pot salva în acest browser.'); } };
$('loadScene').onclick = () => { try { const d = JSON.parse(localStorage.getItem('studio.scene')); if (d) { restore(d); toast('Scena a fost încărcată.'); } else toast('Nicio scenă salvată.'); } catch { toast('Nu pot citi scena salvată.'); } };
$('copyScene').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(snapshot(), null, 1)); toast('JSON copiat.'); } catch { toast('Copierea nu e permisă aici.'); } };

function strike() { sky.strike(); audio.play('thunder'); shake = Math.max(shake, 0.15); }
weather.onStrike = strike;
vfx.onEvent = (k, v) => { if (k === 'shake') shake = Math.max(shake, v); if (k === 'sfx') audio.play(v); if (k === 'lightning') strike(); };

// ---------- istorioare din clipuri reale ----------
const story = new Story({
  scene, camera, controls, audio, vfx, toast,
  getChar: () => char, getName: () => S.name, getWobble: () => S.wobble, getLiveCam: () => S.liveCam,
  getSample: () => caps.sample, noSample: () => { caps.sample = null; },
  startRec, stopRec, isRec: () => !!rec,
  getAspect: () => S.aspect, setAspect: a => { S.aspect = a; $('aspect').value = a; resize(); toast('Format 9:16 pentru Shorts (îl poți schimba sus).'); },
  onLayout: () => resize(),
  onExit: () => camPreset(S.camera || 'medium'),
});

// ---------- bucla de randare ----------
const clock = new THREE.Clock(); let t = 0;
const prevChar = new THREE.Vector3(), shakeOff = new THREE.Vector3(), fogNight = new THREE.Color('#0b1020'), fogStorm = new THREE.Color('#59606b'), tmp = new THREE.Color();
function frame() {
  const dt = Math.min(0.05, clock.getDelta()); t += dt;
  const spec = locSpec(), outdoor = !spec.studio && !spec.noWeather;

  sky.overcast = outdoor ? weather.overcast : 0; sky.cloudCover = S.clouds; sky.wind = S.wind;
  const env = sky.update(dt, char.root.position);
  if (spec.sky === false) { renderer.toneMappingExposure = spec.studio ? 0.7 : 0.75; sky.stars.material.opacity = spec.studio ? 0 : 1; }
  if (spec.studio) { sky.sun.intensity = 0; sky.sun.castShadow = false; sky.moonLight.intensity = 0; sky.hemi.intensity = 0.6; sky.ambient.intensity = 0.2; }
  else if (spec.sky === false) { sky.sun.intensity = Math.max(sky.sun.intensity, 2.2); sky.sun.castShadow = true; }
  S.time = sky.time;
  if (S.cycle && Math.random() < 0.1) syncSkyUI();
  weather.wind = S.wind; weather.update(dt, camera.position, outdoor);
  vfx.wind = S.wind * 3;

  // ceață
  if (spec.studio) scene.fog.density = 0;
  else {
    tmp.set(spec.fog || '#cfe6ff').lerp(fogNight, 1 - env.day).lerp(fogStorm, outdoor ? env.oc * 0.6 * env.day : 0);
    scene.fog.color.copy(tmp);
    scene.fog.density = ((spec.fogDensity || 0.008) * (0.4 + S.fog * 1.6) + (outdoor ? weather.fogAdd : 0) + S.fog * 0.02);
    if (spec.sky === false) scene.fog.density *= 0.3;
  }
  world.update(dt, t, { day: spec.studio ? 1 : env.day, wind: S.wind });

  const storyCam = story.update(dt, t);
  if (!story.active) { char.lip = audio.level(); char.lipBright = audio.voiceBright; }
  char.wobble = S.wobble;
  char.update(dt, t, story.lookFor(char) || camera);
  // când stă, se întoarce încet cu fața spre cameră
  if (!char.walkTarget && !drag && !story.active) {
    const d = camera.position.clone().sub(char.root.position), yaw = Math.atan2(d.x, d.z); let dy = yaw - char.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    char.root.rotation.y += dy * Math.min(1, dt * 1.5);
  }
  if (!char.walkTarget && (S.pose === 'walk' || S.pose === 'run')) { S.pose = char.pose; mark('poseChips', S.pose); }
  vfx.update(dt);
  audio.tick(dt, { amb: S.custom ? (S.custom.amb || []) : (spec.amb || []), weather: outdoor ? S.weather : 'clear', wInt: S.wInt, day: env.day, wind: S.wind, studio: !!spec.studio });

  // cameră
  if (!storyCam) camera.position.sub(shakeOff); shakeOff.set(0, 0, 0);
  if (storyCam) camTween = null;
  else if (S.follow && !drag && !story.active) { const d = char.root.position.clone().sub(prevChar); camera.position.add(d); controls.target.add(d); }
  prevChar.copy(char.root.position);
  if (camTween) {
    camTween.t = Math.min(1, camTween.t + dt / 0.9); const k = camTween.t * camTween.t * (3 - 2 * camTween.t);
    camera.position.lerpVectors(camTween.p0, camTween.p1, k); controls.target.lerpVectors(camTween.t0, camTween.t1, k);
    if (camTween.t >= 1) camTween = null;
  }
  if (S.orbit && !camTween && !storyCam) { const off = camera.position.clone().sub(controls.target); off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.12); camera.position.copy(controls.target).add(off); }
  controls.update();
  if (shake > 0) { shake = Math.max(0, shake - dt); const a = shake * 0.4; shakeOff.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a); }
  // camera nu stă niciodată pe loc: arc lent înainte-înapoi + tremur de cameră ținută în mână
  if (S.liveCam && !storyCam && !drag && !camTween) {
    const off = camera.position.clone().sub(controls.target), dist = off.length(), arc = off.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.sin(t * 0.11) * 0.14).multiplyScalar(1 - Math.sin(t * 0.07) * 0.06);
    shakeOff.add(arc.sub(off)); const a = 0.012 * dist;
    shakeOff.x += (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4) * a; shakeOff.y += (Math.sin(t * 1.7 + 2) * 0.6 + Math.sin(t * 3.3) * 0.4) * a * 0.7 + Math.sin(t * 0.09) * 0.05 * dist;
  }
  if (!storyCam) camera.position.add(shakeOff);
  fill.intensity = spec.studio ? 0 : (1 - env.day) * 5 + env.oc * 2;
  if (selHelper) { selHelper.update(); selHelper.visible = !rec && !document.body.classList.contains('clean'); }

  renderer.render(scene, camera);

  // balon de vorbire deasupra capului
  if (bubbleT > 0) {
    bubbleT -= dt; const b = $('bubble');
    if (bubbleT <= 0) b.hidden = true;
    else { const p = char.headWorld().project(camera), cr = canvas.getBoundingClientRect(), sr = stage.getBoundingClientRect();
      b.style.left = (cr.left - sr.left + (p.x * 0.5 + 0.5) * cr.width + 40) + 'px'; b.style.top = (cr.top - sr.top + (-p.y * 0.5 + 0.5) * cr.height - 10) + 'px'; }
  }
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').hidden = true;
  if (rec) { const s = Math.floor((performance.now() - recStart) / 1000); $('recTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  if (seq) {
    seq.t += dt;
    while (seq.i < seq.items.length && seq.items[seq.i].t <= seq.t) { const it = seq.items[seq.i++]; log(it.t + 's: ' + it.p); const r = parseLocal(it.p, S.name); applyCmd(r.cmd); }
    if (seq.t > seq.end) { if (seq.record) stopRec(); seq = null; toast('Secvența s-a terminat.'); }
  }
  requestAnimationFrame(frame);
}

// ---------- pornire ----------
function boot(data) {
  setLocation('field'); char.setHat('none'); applyColors(); setExpr(S.expr); setName(S.name); setPose('idle'); setWeather('clear');
  setMusic('off'); mark('musicChips', 'off'); syncSkyUI(); resize(); camPreset('medium', true);
  if (data?.scene) restore(data.scene);
  $('loading').remove();
  requestAnimationFrame(frame);
}
window.claude?.hot?.snapshot?.(() => ({ scene: snapshot() }));
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});

// capabilități din pagina găzduită (Claude): AI pentru prompt, voce, descărcare video
(async () => {
  const use = n => window.claude?.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null);
  $('aiWrap').hidden = true;
  const [sample, tts, downloads] = await Promise.all([use('sample'), use('tts'), use('downloads')]);
  caps.sample = sample; caps.tts = tts; caps.downloads = downloads;
  if (sample) { $('aiWrap').hidden = false; $('aiMode').checked = true; }
  if (tts) tts.onState?.(({ state }) => { char.talking = state === 'speaking'; });
  else $('voiceSel').hidden = true;
})();

// pentru depanare din consolă
window.studio = { story, S, sky, world, char, vfx, weather, audio, applyCmd, parseLocal, camPreset, runPrompt };
