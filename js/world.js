// Lumea: locații (sol, decor, apă, clădiri, fundal de studio) și obiecte 3D care se pot adăuga, muta, roti.
import * as THREE from 'three';
import { toon } from './character.js';

function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const C = c => new THREE.Color(c);

// ---------- obiecte ----------
export const OBJECTS = {
  tree: 'Copac', pine: 'Brad', palm: 'Palmier', bush: 'Tufiș', flower: 'Flori', rock: 'Stâncă', mushroom: 'Ciupercă',
  house: 'Casă', tent: 'Cort', car: 'Mașină', lamp: 'Felinar', bench: 'Bancă', table: 'Masă', crate: 'Ladă',
  chest: 'Cufăr cu comori', ball: 'Minge', balloon: 'Baloane', campfire: 'Foc de tabără', cactus: 'Cactus',
  snowman: 'Om de zăpadă', umbrella: 'Umbrelă de plajă', sign: 'Panou cu text', fence: 'Gard', rocket: 'Rachetă',
  building: 'Clădire', cone: 'Con rutier', duck: 'Rățușcă', mic: 'Microfon pe stativ',
};

export function makeObject(type, opt = {}) {
  const g = new THREE.Group(); g.userData = { type, color: opt.color || null, text: opt.text || '' };
  const col = (d) => C(opt.color || d);
  const r = rng(opt.seed ?? (Math.random() * 1e9));
  switch (type) {
    case 'tree': {
      const h = 1.6 + r() * 1.2; g.add(mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 8), toon(0x7a4b2a), 0, h / 2));
      const leaf = toon(col(['#3fa34d', '#56b547', '#2f8f46'][Math.floor(r() * 3)]));
      for (let i = 0; i < 4; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.9 + r() * 0.4, 1), leaf, (r() - 0.5) * 1.1, h + 0.3 + r() * 0.8, (r() - 0.5) * 1.1));
      break; }
    case 'pine': {
      g.add(mesh(new THREE.CylinderGeometry(0.14, 0.2, 1, 8), toon(0x6b3f22), 0, 0.5));
      const m = toon(col('#2e7d4f')), snow = opt.snowy ? toon(0xf4f8ff) : null;
      for (let i = 0; i < 3; i++) { g.add(mesh(new THREE.ConeGeometry(1.3 - i * 0.32, 1.5, 9), m, 0, 1.2 + i * 0.9)); if (snow) g.add(mesh(new THREE.ConeGeometry(0.75 - i * 0.2, 0.6, 9), snow, 0, 1.75 + i * 0.9)); }
      break; }
    case 'palm': {
      const trunk = toon(0x9b6b3d); let y = 0, x = 0;
      for (let i = 0; i < 7; i++) { const s = mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.6, 8), trunk, x, y + 0.3); s.rotation.z = -0.06 * i; g.add(s); y += 0.57; x += 0.05 * i; }
      const leaf = toon(col('#3c9d3a'));
      for (let i = 0; i < 7; i++) { const l = mesh(new THREE.SphereGeometry(1, 10, 6), leaf, x, y, 0); l.scale.set(1.5, 0.08, 0.35); l.rotation.y = i / 7 * Math.PI * 2; l.rotation.z = -0.35; l.geometry.translate(0.9, 0, 0); g.add(l); }
      g.add(mesh(new THREE.SphereGeometry(0.15, 8, 6), toon(0x5a3a1a), x + 0.15, y - 0.15, 0.1));
      break; }
    case 'bush': { const m = toon(col('#3e9a48')); for (let i = 0; i < 4; i++) g.add(mesh(new THREE.IcosahedronGeometry(0.45 + r() * 0.2, 1), m, (r() - 0.5) * 0.8, 0.35, (r() - 0.5) * 0.6)); break; }
    case 'flower': {
      const stem = toon(0x3d8b3d), cols = ['#ff5d8f', '#ffd23f', '#8f6bff', '#ff7a3d', '#ffffff'];
      for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.8, z = (r() - 0.5) * 0.8, h = 0.25 + r() * 0.2;
        g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, h, 4), stem, x, h / 2, z));
        g.add(mesh(new THREE.SphereGeometry(0.07, 8, 6), toon(opt.color || cols[Math.floor(r() * cols.length)]), x, h, z)); }
      break; }
    case 'rock': { const s = mesh(new THREE.DodecahedronGeometry(0.6 + r() * 0.5, 0), toon(col('#8a8f99')), 0, 0.3); s.scale.y = 0.6 + r() * 0.4; s.rotation.set(r(), r() * 6, r()); g.add(s); break; }
    case 'mushroom': {
      g.add(mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10), toon(0xfff1dc), 0, 0.25));
      const cap = mesh(new THREE.SphereGeometry(0.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), toon(col('#e63946')), 0, 0.45); g.add(cap);
      for (let i = 0; i < 6; i++) { const a = r() * 6.28, b = 0.3 + r() * 0.8; const d = mesh(new THREE.SphereGeometry(0.05, 8, 6), toon(0xffffff), Math.cos(a) * Math.sin(b) * 0.4, 0.45 + Math.cos(b) * 0.4, Math.sin(a) * Math.sin(b) * 0.4); g.add(d); }
      break; }
    case 'house': {
      const w = toon(col('#f2d0a4'));
      g.add(mesh(new THREE.BoxGeometry(3, 2.2, 2.6), w, 0, 1.1));
      const roof = mesh(new THREE.ConeGeometry(2.5, 1.4, 4), toon(0xc0392b), 0, 2.9); roof.rotation.y = Math.PI / 4; roof.scale.z = 0.95; g.add(roof);
      g.add(mesh(new THREE.BoxGeometry(0.7, 1.2, 0.1), toon(0x7a4b2a), 0, 0.6, 1.31));
      const win = new THREE.MeshStandardMaterial({ color: 0x9fd3ff, emissive: 0xffc36b, emissiveIntensity: 0 }); g.userData.windows = [win];
      for (const x of [-0.95, 0.95]) g.add(mesh(new THREE.BoxGeometry(0.6, 0.6, 0.1), win, x, 1.3, 1.31));
      g.add(mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), toon(0x8a5a44), 0.8, 3.2, -0.3));
      break; }
    case 'tent': { const t = mesh(new THREE.ConeGeometry(1.4, 1.8, 4), toon(col('#f4a261')), 0, 0.9); t.rotation.y = Math.PI / 4; g.add(t); g.add(mesh(new THREE.BoxGeometry(0.6, 0.9, 0.05), toon(0x3a2a1a), 0, 0.45, 0.97)); break; }
    case 'car': {
      const body = toon(col('#e63946'));
      g.add(mesh(new THREE.BoxGeometry(2.2, 0.6, 1.1), body, 0, 0.55));
      g.add(mesh(new THREE.BoxGeometry(1.2, 0.5, 1.0), body, -0.15, 1.05));
      g.add(mesh(new THREE.BoxGeometry(1.25, 0.38, 1.02), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.2 }), -0.15, 1.07));
      const wheel = toon(0x1d1d1d);
      for (const x of [-0.7, 0.7]) for (const z of [-0.55, 0.55]) { const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 16), wheel, x, 0.28, z); w.rotation.x = Math.PI / 2; g.add(w); }
      const lights = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffaa, emissiveIntensity: 0 }); g.userData.windows = [lights];
      for (const z of [-0.35, 0.35]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.15, 0.25), lights, 1.1, 0.62, z));
      break; }
    case 'lamp': {
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 8), toon(0x2b2d42), 0, 1.6));
      const bulb = new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xffd27a, emissiveIntensity: 0.2 });
      g.add(mesh(new THREE.SphereGeometry(0.22, 12, 10), bulb, 0, 3.3));
      g.add(mesh(new THREE.ConeGeometry(0.3, 0.25, 12), toon(0x2b2d42), 0, 3.5));
      const L = new THREE.PointLight(0xffc874, 0, 12, 1.6); L.position.y = 3.2; g.add(L); g.userData.light = L; g.userData.windows = [bulb];
      break; }
    case 'bench': {
      const w = toon(col('#a0673a')), iron = toon(0x2b2d42);
      for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(1.8, 0.07, 0.16), w, 0, 0.5, -0.2 + i * 0.18));
      for (let i = 0; i < 2; i++) { const b = mesh(new THREE.BoxGeometry(1.8, 0.07, 0.16), w, 0, 0.8 + i * 0.2, -0.32); g.add(b); }
      for (const x of [-0.8, 0.8]) g.add(mesh(new THREE.BoxGeometry(0.08, 0.5, 0.5), iron, x, 0.25, 0));
      break; }
    case 'table': { const w = toon(col('#c58b54')); g.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.08, 24), w, 0, 0.8)); g.add(mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.8, 10), w, 0, 0.4)); break; }
    case 'crate': { g.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), toon(col('#b07a45')), 0, 0.45)); g.add(mesh(new THREE.BoxGeometry(0.95, 0.12, 0.95), toon(0x7a4b2a), 0, 0.45)); break; }
    case 'chest': {
      g.add(mesh(new THREE.BoxGeometry(1.1, 0.6, 0.7), toon(col('#8b5a2b')), 0, 0.3));
      const lid = mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 14, 1, false, 0, Math.PI), toon(col('#8b5a2b')), 0, 0.6); lid.rotation.z = Math.PI / 2; g.add(lid);
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.25, 0.05), toon(0xffd23f), 0, 0.55, 0.36));
      g.add(mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb000, emissiveIntensity: 0.4, metalness: 0.6, roughness: 0.3 }), 0, 0.62, 0));
      break; }
    case 'ball': { const b = mesh(new THREE.SphereGeometry(0.35, 20, 14), toon(col('#ff4d6d')), 0, 0.35); g.add(b); g.add(mesh(new THREE.TorusGeometry(0.352, 0.04, 6, 24), toon(0xffffff), 0, 0.35)); break; }
    case 'balloon': {
      const cols = ['#ff4d6d', '#ffd23f', '#4dabf7', '#69db7c', '#b197fc'];
      for (let i = 0; i < 5; i++) { const x = (r() - 0.5) * 0.8, y = 2.4 + r() * 0.6, z = (r() - 0.5) * 0.5;
        const b = mesh(new THREE.SphereGeometry(0.32, 16, 12), new THREE.MeshStandardMaterial({ color: opt.color || cols[i], roughness: 0.25 }), x, y, z); b.scale.y = 1.2; g.add(b);
        const s = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, y - 0.38, z), new THREE.Vector3(0, 0.3, 0)]), new THREE.LineBasicMaterial({ color: 0xffffff })); g.add(s); }
      g.add(mesh(new THREE.BoxGeometry(0.2, 0.3, 0.2), toon(0x666666), 0, 0.15));
      g.userData.bob = true; break; }
    case 'campfire': {
      const wood = toon(0x6b3f22);
      for (let i = 0; i < 4; i++) { const l = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.9, 6), wood, 0, 0.12, 0); l.rotation.z = Math.PI / 2; l.rotation.y = i * Math.PI / 4; g.add(l); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(new THREE.DodecahedronGeometry(0.14, 0), toon(0x777777), Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55)); }
      const L = new THREE.PointLight(0xff8a3d, 3, 10, 1.5); L.position.y = 0.8; g.add(L); g.userData.fire = L; g.userData.fx = 'fire';
      break; }
    case 'cactus': {
      const m = toon(col('#4a9c5d'));
      g.add(mesh(new THREE.CapsuleGeometry(0.25, 1.6, 6, 10), m, 0, 1.05));
      const a1 = mesh(new THREE.CapsuleGeometry(0.15, 0.5, 6, 8), m, 0.4, 1.3); g.add(a1); { const j0 = mesh(new THREE.CapsuleGeometry(0.14, 0.25, 6, 8), m, 0.25, 1.05); j0.rotation.z = Math.PI / 2; g.add(j0); }
      const a2 = mesh(new THREE.CapsuleGeometry(0.15, 0.45, 6, 8), m, -0.4, 1.6); g.add(a2);
      const j1 = mesh(new THREE.CapsuleGeometry(0.14, 0.25, 6, 8), m, -0.25, 1.35); j1.rotation.z = Math.PI / 2; g.add(j1);
      break; }
    case 'snowman': {
      const s = toon(0xf7fbff);
      g.add(mesh(new THREE.SphereGeometry(0.55, 18, 14), s, 0, 0.5)); g.add(mesh(new THREE.SphereGeometry(0.4, 18, 14), s, 0, 1.2)); g.add(mesh(new THREE.SphereGeometry(0.28, 18, 14), s, 0, 1.75));
      const n = mesh(new THREE.ConeGeometry(0.06, 0.3, 8), toon(0xff7a1a), 0, 1.75, 0.36); n.rotation.x = Math.PI / 2; g.add(n);
      for (const x of [-0.1, 0.1]) g.add(mesh(new THREE.SphereGeometry(0.035, 6, 6), toon(0x111111), x, 1.83, 0.25));
      g.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.3, 14), toon(0x222222), 0, 2.1)); g.add(mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 14), toon(0x222222), 0, 1.96));
      { const sc = mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 20), toon(col('#d62839')), 0, 1.5); sc.rotation.x = Math.PI / 2; g.add(sc); }
      break; }
    case 'umbrella': {
      g.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), toon(0xffffff), 0, 1.2));
      const c = mesh(new THREE.ConeGeometry(1.4, 0.5, 12, 1, true), new THREE.MeshToonMaterial({ color: col('#ff5d5d'), side: THREE.DoubleSide }), 0, 2.4); g.add(c);
      g.add(mesh(new THREE.BoxGeometry(0.8, 0.05, 1.8), toon(0x4dabf7), 1.2, 0.03, 0.4));
      break; }
    case 'sign': {
      g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), toon(0x7a4b2a), 0, 0.9));
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
      x.fillStyle = opt.color || '#ffe8a3'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#2a1a0a'; x.font = 'bold 64px Rubik, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const words = (opt.text || 'Abonează-te!').slice(0, 40); x.fillText(words, 256, 128, 480);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      g.add(mesh(new THREE.BoxGeometry(1.8, 0.9, 0.08), [toon(0x7a4b2a), toon(0x7a4b2a), toon(0x7a4b2a), toon(0x7a4b2a), new THREE.MeshToonMaterial({ map: tex }), toon(0x7a4b2a)], 0, 1.8));
      break; }
    case 'fence': { const w = toon(col('#e9d8b5')); for (let i = 0; i < 5; i++) g.add(mesh(new THREE.BoxGeometry(0.12, 0.9, 0.06), w, -1 + i * 0.5, 0.45)); for (const y of [0.3, 0.65]) g.add(mesh(new THREE.BoxGeometry(2.3, 0.1, 0.05), w, 0, y, 0.05)); break; }
    case 'rocket': {
      const body = toon(0xf1f3f5), red = toon(col('#e63946'));
      g.add(mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.4, 20), body, 0, 1.6)); g.add(mesh(new THREE.ConeGeometry(0.45, 0.9, 20), red, 0, 3.25));
      { const wn = mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 16), new THREE.MeshStandardMaterial({ color: 0x4dabf7, metalness: 0.5 }), 0, 2.2, 0.44); wn.rotation.x = Math.PI / 2; g.add(wn); }
      for (let i = 0; i < 3; i++) { const f = mesh(new THREE.BoxGeometry(0.06, 0.8, 0.6), red, 0, 0.6, 0); f.rotation.y = i / 3 * Math.PI * 2; f.geometry.translate(0, 0, 0.5); g.add(f); }
      break; }
    case 'building': {
      const h = opt.h || 6 + r() * 14, w = opt.w || 4 + r() * 3, d = 4 + r() * 2;
      const cv = document.createElement('canvas'); cv.width = 64; cv.height = 128; const x = cv.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
      for (let yy = 4; yy < 128; yy += 12) for (let xx = 4; xx < 64; xx += 12) { x.fillStyle = r() < 0.55 ? '#ffd98a' : '#1a1a2a'; x.fillRect(xx, yy, 7, 8); }
      const em = new THREE.CanvasTexture(cv); em.wrapS = em.wrapT = THREE.RepeatWrapping; em.repeat.set(Math.round(w / 2.5), Math.round(h / 5)); em.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshStandardMaterial({ color: opt.color || ['#9aa5b1', '#c9b79c', '#7d8597', '#b5838d', '#6d6875'][Math.floor(r() * 5)], emissive: 0xffffff, emissiveMap: em, emissiveIntensity: 0, roughness: 0.9 });
      g.add(mesh(new THREE.BoxGeometry(w, h, d), m, 0, h / 2)); g.userData.windows = [m];
      break; }
    case 'cone': { g.add(mesh(new THREE.ConeGeometry(0.22, 0.6, 14), toon(0xff7a1a), 0, 0.3)); g.add(mesh(new THREE.BoxGeometry(0.5, 0.05, 0.5), toon(0xff7a1a), 0, 0.025)); g.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.1, 14), toon(0xffffff), 0, 0.35)); break; }
    case 'duck': {
      const y = toon(col('#ffd23f'));
      const b = mesh(new THREE.SphereGeometry(0.35, 16, 12), y, 0, 0.3); b.scale.set(1.2, 0.85, 1); g.add(b); g.add(mesh(new THREE.SphereGeometry(0.22, 16, 12), y, 0.28, 0.65));
      const k = mesh(new THREE.ConeGeometry(0.08, 0.2, 8), toon(0xff8a1a), 0.5, 0.62); k.rotation.z = -Math.PI / 2; g.add(k);
      for (const z of [-0.1, 0.1]) g.add(mesh(new THREE.SphereGeometry(0.03, 6, 6), toon(0x111111), 0.42, 0.72, z));
      g.userData.bob = true; break; }
    case 'mic': {
      const m = toon(0x222222); g.add(mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16), m, 0, 0.02)); g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 8), m, 0, 0.77));
      g.add(mesh(new THREE.SphereGeometry(0.08, 12, 10), new THREE.MeshStandardMaterial({ color: 0x999999, metalness: 0.8, roughness: 0.3 }), 0, 1.6)); break; }
    default: return null;
  }
  return g;
}

// ---------- locații ----------
// o locație e o „rețetă”: culoare sol, tip, ceață, extra-uri (ocean, drum, dealuri…) și obiecte împrăștiate
export const LOCATIONS = {
  field:   { label: 'Câmpie', ground: '#6dbb4f', type: 'grass', fog: '#cfe6ff', extras: ['hills'], props: [['tree', 22, 10, 70], ['flower', 30, 3, 25], ['bush', 14, 6, 40], ['rock', 6, 8, 40], ['fence', 4, 7, 14]], amb: ['birds', 'wind'] },
  forest:  { label: 'Pădure', ground: '#3f7d3a', type: 'grass', fog: '#a9c9a4', fogDensity: 0.03, props: [['tree', 50, 6, 70], ['pine', 50, 6, 70], ['mushroom', 14, 3, 18], ['bush', 25, 4, 40], ['rock', 8, 5, 40]], amb: ['birds', 'leaves'] },
  beach:   { label: 'Plajă', ground: '#f1d9a5', type: 'sand', fog: '#d6ecff', extras: ['ocean'], props: [['palm', 12, 6, 40], ['umbrella', 3, 5, 12], ['rock', 5, 7, 30], ['ball', 1, 3, 6]], amb: ['waves', 'gulls', 'wind'] },
  city:    { label: 'Oraș', ground: '#7a7f87', type: 'asphalt', fog: '#c8ccd4', extras: ['road', 'buildings'], props: [['lamp', 6, 5, 18], ['car', 4, 6, 20], ['cone', 4, 4, 9], ['bench', 2, 5, 10]], amb: ['city'] },
  desert:  { label: 'Deșert', ground: '#e3b26b', type: 'sand', fog: '#f5dcb0', extras: ['dunes', 'mesas'], props: [['cactus', 18, 6, 60], ['rock', 12, 6, 50]], amb: ['wind'] },
  winter:  { label: 'Iarnă', ground: '#eef4fb', type: 'snow', fog: '#e4edf7', fogDensity: 0.02, snowy: true, props: [['pine', 45, 7, 70], ['snowman', 2, 5, 12], ['rock', 6, 8, 30]], amb: ['wind'], weather: 'snow' },
  space:   { label: 'Pe Lună', ground: '#9a9a9f', type: 'moon', sky: false, background: '#02030a', extras: ['craters', 'earth'], props: [['rock', 20, 5, 60], ['rocket', 1, 8, 10]], amb: ['space'], noWeather: true },
  campfire:{ label: 'Tabără', ground: '#55803f', type: 'grass', fog: '#9fb5a0', fogDensity: 0.02, props: [['campfire', 1, 2.5, 2.6], ['tent', 2, 6, 9], ['pine', 40, 9, 70], ['tree', 15, 10, 60], ['rock', 8, 4, 20]], amb: ['crickets', 'fire'] },
  studio:  { label: 'Studio', type: 'studio', sky: false, background: '#7a7f8f', extras: ['cyc'], props: [], amb: [], noWeather: true, studio: true },
  greenscreen: { label: 'Green screen', type: 'studio', sky: false, background: '#00b140', extras: ['cyc-green'], props: [], amb: [], noWeather: true, studio: true },
};

export class World {
  constructor(scene) {
    this.scene = scene; this.loc = null; this.locId = 'field';
    this.scenery = new THREE.Group(); scene.add(this.scenery);
    this.objects = new THREE.Group(); scene.add(this.objects);
    this.water = null; this.lights = []; this.windowMats = []; this.studioLights = null;
  }

  makeGround(spec) {
    const size = 400, seg = 160, geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, colors = new Float32Array(pos.count * 3), base = C(spec.ground || '#6dbb4f'), c = new THREE.Color();
    const r = rng(7), bumps = spec.type === 'sand' ? 0.6 : spec.type === 'snow' ? 0.4 : spec.type === 'moon' ? 0.5 : spec.type === 'asphalt' ? 0 : 0.25;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), d = Math.hypot(x, z), far = THREE.MathUtils.smoothstep(d, 14, 40);
      let h = (Math.sin(x * 0.11) * Math.cos(z * 0.09) + Math.sin(x * 0.033 + z * 0.05) * 1.6) * bumps * far;
      if (spec.extras?.includes('dunes')) h += Math.max(0, Math.sin(x * 0.06 + Math.cos(z * 0.04) * 2)) * 3 * far;
      pos.setY(i, h);
      const n = (r() - 0.5) * (spec.type === 'asphalt' ? 0.05 : 0.12);
      c.copy(base).offsetHSL(0, 0, n + h * 0.015); colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3)); geo.computeVertexNormals();
    const g = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true }));
    g.receiveShadow = true; g.name = 'ground'; g.userData.ground = true; return g;
  }

  scatter(group, type, count, rMin, rMax, r, spec) {
    for (let i = 0; i < count; i++) {
      let x, z, tries = 0;
      do { const a = r() * Math.PI * 2, d = rMin + Math.sqrt(r()) * (rMax - rMin); x = Math.cos(a) * d; z = Math.sin(a) * d; tries++; }
      while (tries < 20 && (z > -2 && Math.abs(x) < z * 1.1 + 4 && z < 30)); // ține liber câmpul camerei
      const o = makeObject(type, { seed: Math.floor(r() * 1e9), snowy: spec.snowy });
      if (!o) continue;
      o.position.set(x, 0, z); o.rotation.y = r() * Math.PI * 2; const s = 0.8 + r() * 0.5; o.scale.setScalar(s);
      group.add(o);
    }
  }

  setLocation(spec) {
    if (typeof spec === 'string') { this.locId = spec; spec = LOCATIONS[spec]; } else this.locId = 'custom';
    this.loc = spec;
    this.scenery.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.scenery.clear(); this.water = null; this.lights = []; this.windowMats = [];
    if (this.studioLights) { this.scene.remove(this.studioLights); this.studioLights = null; }
    const r = rng(spec.seed || 42), sc = this.scenery, ex = spec.extras || [];

    if (spec.studio) {
      const green = ex.includes('cyc-green');
      const mat = green ? new THREE.MeshBasicMaterial({ color: 0x00b140 }) : new THREE.MeshToonMaterial({ color: spec.background || '#7a7f8f' });
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat); floor.rotation.x = -Math.PI / 2; floor.position.z = -5; floor.receiveShadow = !green; floor.userData.ground = true; sc.add(floor);
      const curve = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 60, 32, 1, true, Math.PI, Math.PI / 2), mat); curve.rotation.z = Math.PI / 2; curve.position.set(0, 8, -17); curve.material.side = THREE.DoubleSide; sc.add(curve);
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat); wall.position.set(0, 28, -25); sc.add(wall);
      floor.position.z = 3; floor.scale.y = 1;
      this.studioLights = new THREE.Group();
      const key = new THREE.SpotLight(0xfff1e0, 22, 30, 0.5, 0.6, 1.5); key.position.set(4, 6, 6); key.castShadow = !green; key.shadow.mapSize.set(1024, 1024);
      const fill = new THREE.PointLight(0xcfe0ff, 3, 20, 1.5); fill.position.set(-5, 3, 4);
      const rim = new THREE.SpotLight(0xffffff, 14, 20, 0.6, 0.5, 1.5); rim.position.set(0, 5, -5);
      this.studioLights.add(key, key.target, fill, rim, rim.target); this.scene.add(this.studioLights);
    } else {
      sc.add(this.makeGround(spec));
    }

    if (ex.includes('hills')) for (let i = 0; i < 9; i++) { const a = -Math.PI * 0.15 - r() * Math.PI * 0.7, d = 120 + r() * 60; const h = mesh(new THREE.SphereGeometry(30 + r() * 25, 24, 12), toon(C(spec.ground).offsetHSL(0, 0, -0.05 - r() * 0.05)), Math.cos(a) * d, -12, Math.sin(a) * d); h.scale.y = 0.45; sc.add(h); }
    if (ex.includes('mesas')) for (let i = 0; i < 6; i++) { const a = -Math.PI * 0.1 - r() * Math.PI * 0.8, d = 110 + r() * 60; const h = mesh(new THREE.CylinderGeometry(14 + r() * 10, 20 + r() * 10, 18 + r() * 14, 7), toon(0xc8743f), Math.cos(a) * d, 6, Math.sin(a) * d); sc.add(h); }
    if (ex.includes('ocean')) {
      const geo = new THREE.PlaneGeometry(400, 200, 80, 40); geo.rotateX(-Math.PI / 2);
      const w = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: 0x1d9bd1, shininess: 90, transparent: true, opacity: 0.88, specular: 0x99ddff }));
      w.position.set(0, 0.05, -110); w.receiveShadow = true; sc.add(w); this.water = w; w.userData.base = geo.attributes.position.array.slice();
      // sol mai jos spre apă
    }
    if (ex.includes('road')) {
      const road = mesh(new THREE.PlaneGeometry(400, 8), toon(0x3c3f46), 0, 0.02, -6); road.rotation.x = -Math.PI / 2; sc.add(road);
      for (let x = -200; x < 200; x += 4) { const l = mesh(new THREE.PlaneGeometry(2, 0.2), new THREE.MeshBasicMaterial({ color: 0xffffff }), x, 0.03, -6); l.rotation.x = -Math.PI / 2; sc.add(l); }
      const walk = mesh(new THREE.BoxGeometry(400, 0.15, 3), toon(0xb8bcc4), 0, 0.075, -11.5); sc.add(walk);
    }
    if (ex.includes('buildings')) for (let i = 0; i < 26; i++) {
      const row = i % 2, x = -70 + (i >> 1) * 11 + r() * 3, z = row ? -20 - r() * 4 : -38 - r() * 8;
      const b = makeObject('building', { seed: Math.floor(r() * 1e9), h: row ? 6 + r() * 10 : 14 + r() * 22 }); b.position.set(x, 0, z); sc.add(b);
      for (let k = -30; k <= 30; k += 60) { const s = makeObject('building', { seed: Math.floor(r() * 1e9) }); s.position.set(k + (r() - 0.5) * 6, 0, 2 + i * 3 - 30); s.rotation.y = Math.PI / 2; if (i < 10) sc.add(s); }
    }
    if (ex.includes('craters')) for (let i = 0; i < 25; i++) { const a = r() * 6.28, d = 8 + r() * 80; const c = mesh(new THREE.TorusGeometry(2 + r() * 4, 0.5, 6, 20), toon(0x8a8a90), Math.cos(a) * d, 0, Math.sin(a) * d); c.rotation.x = Math.PI / 2; c.scale.z = 0.4; sc.add(c); }
    if (ex.includes('earth')) { const e = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.MeshToonMaterial({ color: 0x3b82f6, emissive: 0x112244 })); e.position.set(-120, 150, -400); sc.add(e); const l = new THREE.Mesh(new THREE.SphereGeometry(40.5, 32, 20), new THREE.MeshToonMaterial({ color: 0x4caf50, transparent: true, opacity: 0.6 })); l.scale.set(1, 0.6, 1); l.rotation.z = 0.5; e.add(l); }

    for (const [type, n, a, b] of spec.props || []) this.scatter(sc, type, Math.min(n, 150), a, b, r, spec);
    sc.traverse(o => { if (o.userData?.windows) this.windowMats.push(...o.userData.windows); if (o.userData?.light) this.lights.push(o.userData.light); });
    return spec;
  }

  addObject(type, pos, opt = {}) {
    const o = makeObject(type, opt); if (!o) return null;
    o.position.copy(pos); o.position.y = 0; if (opt.rot != null) o.rotation.y = opt.rot; if (opt.scale) o.scale.setScalar(opt.scale);
    o.userData.user = true; o.traverse(c => c.userData.ownerObj = o);
    this.objects.add(o); return o;
  }
  removeObject(o) { this.objects.remove(o); o.traverse(c => c.geometry?.dispose()); }
  clearObjects() { [...this.objects.children].forEach(o => this.removeObject(o)); }
  recolor(o, color) {
    const fresh = makeObject(o.userData.type, { color, text: o.userData.text, seed: 3 }); if (!fresh) return o;
    fresh.position.copy(o.position); fresh.rotation.copy(o.rotation); fresh.scale.copy(o.scale); fresh.userData.user = true; fresh.userData.color = color;
    fresh.traverse(c => c.userData.ownerObj = fresh); this.objects.add(fresh); this.removeObject(o); return fresh;
  }

  serialize() { return this.objects.children.map(o => ({ type: o.userData.type, x: +o.position.x.toFixed(2), z: +o.position.z.toFixed(2), rot: +o.rotation.y.toFixed(2), scale: +o.scale.x.toFixed(2), color: o.userData.color, text: o.userData.text })); }

  update(dt, t, env) {
    const night = 1 - env.day;
    this.windowMats.forEach(m => m.emissiveIntensity = night * (m.emissiveMap ? 1.2 : 2));
    this.lights.forEach(l => l.intensity = night * 6);
    this.objects.children.forEach(o => {
      o.userData.windows?.forEach(m => m.emissiveIntensity = night * (m.emissiveMap ? 1.2 : 2));
      if (o.userData.light) o.userData.light.intensity = night * 6;
      if (o.userData.fire) o.userData.fire.intensity = 2.5 + Math.sin(t * 13) * 0.6 + Math.sin(t * 29) * 0.4;
      if (o.userData.bob) o.children.forEach((c, i) => { if (c.isMesh && c.position.y > 2) c.position.y += Math.sin(t * 2 + i) * 0.002; });
    });
    this.scenery.children.forEach(o => { if (o.userData.fire) o.userData.fire.intensity = 2.5 + Math.sin(t * 13) * 0.6; });
    if (this.water) {
      const p = this.water.geometry.attributes.position, b = this.water.userData.base, k = 0.25 + env.wind * 0.6;
      for (let i = 0; i < p.count; i++) { const x = b[i * 3], z = b[i * 3 + 2]; p.array[i * 3 + 1] = Math.sin(x * 0.15 + t * 1.3) * 0.25 * k + Math.sin(z * 0.2 + t * 1.7) * 0.3 * k; }
      p.needsUpdate = true; this.water.geometry.computeVertexNormals();
    }
  }
}
