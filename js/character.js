// Personajul de desene animate: schelet din articulații, mimică, clipit, poziții animate, lip-sync.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const S = Math.sin;

let gradient;
function toonGradient() {
  if (gradient) return gradient;
  const d = new Uint8Array([120, 120, 120, 255, 195, 195, 195, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true;
  return gradient;
}
export function toon(color) { return new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() }); }

// contur negru „desen animat”: copie extinsă pe normală, desenată pe dos
const outlineMat = new THREE.ShaderMaterial({
  uniforms: { k: { value: 0.016 } },
  vertexShader: 'uniform float k; void main(){ vec3 p = position + normal * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }',
  fragmentShader: 'void main(){ gl_FragColor = vec4(0.07,0.05,0.08,1.0); }',
  side: THREE.BackSide,
});
function withOutline(mesh) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat); o.raycast = () => {}; mesh.add(o); return mesh;
}
function part(geo, mat, parent, x = 0, y = 0, z = 0, outline = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (outline) withOutline(m); parent.add(m); return m;
}
function joint(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }

// ---------- mimici ----------
// smile −1..1, open 0..1, round 0..1 (gura „o”), browAng: + îngrijorat / − furios, browY, eyeL/eyeR deschidere, pupil, blush, heart
const BASE = { smile: 0.2, open: 0, round: 0, browAng: 0, browY: 0, eyeL: 1, eyeR: 1, pupil: 1, blush: 0, heart: 0, teeth: 0 };
export const EXPRESSIONS = {
  neutral:   { label: 'Neutru' },
  happy:     { label: 'Fericit', smile: 0.9, open: 0.15, teeth: 1, browY: 0.2, blush: 0.4 },
  laugh:     { label: 'Râde', smile: 1, open: 0.7, teeth: 1, eyeL: 0.25, eyeR: 0.25, browY: 0.4, blush: 0.7 },
  sad:       { label: 'Trist', smile: -0.8, browAng: 1, browY: -0.1, eyeL: 0.75, eyeR: 0.75, pupil: 1.15 },
  cry:       { label: 'Plânge', smile: -1, open: 0.35, browAng: 1, eyeL: 0.4, eyeR: 0.4 },
  angry:     { label: 'Furios', smile: -0.6, open: 0.2, teeth: 1, browAng: -1, browY: -0.4, eyeL: 0.7, eyeR: 0.7, pupil: 0.8 },
  surprised: { label: 'Surprins', smile: 0, open: 0.8, round: 1, browY: 0.9, eyeL: 1.25, eyeR: 1.25, pupil: 0.75 },
  scared:    { label: 'Speriat', smile: -0.5, open: 0.5, teeth: 1, browAng: 1, browY: 0.7, eyeL: 1.3, eyeR: 1.3, pupil: 0.6 },
  thinking:  { label: 'Gânditor', smile: -0.1, round: 0.6, open: 0.08, browAng: 0.4, browY: 0.3, eyeL: 0.85, eyeR: 0.85 },
  wink:      { label: 'Face cu ochiul', smile: 0.85, open: 0.1, teeth: 1, eyeL: 1, eyeR: 0.05, browY: 0.2 },
  love:      { label: 'Îndrăgostit', smile: 0.8, open: 0.2, heart: 1, blush: 1, browY: 0.3 },
  sleepy:    { label: 'Somnoros', smile: 0, open: 0.1, round: 0.5, eyeL: 0.2, eyeR: 0.2, browY: -0.2 },
  smug:      { label: 'Șmecher', smile: 0.6, eyeL: 0.6, eyeR: 0.6, browAng: -0.3, browY: 0.1 },
  disgust:   { label: 'Dezgustat', smile: -0.7, open: 0.15, teeth: 1, browAng: -0.6, eyeL: 0.5, eyeR: 0.8 },
};

// ---------- poziții ----------
// fiecare întoarce rotațiile țintă [x,y,z] pentru articulații + ridicare (lift) a corpului
const P = (o) => o;
export const POSES = {
  idle: { label: 'Stă', f: t => P({ torso: [S(t * 2) * 0.03, 0, 0], head: [S(t * 1.3) * 0.04, S(t * 0.7) * 0.12, 0], shL: [0, 0, 0.15 + S(t * 2) * 0.03], shR: [0, 0, -0.15 - S(t * 2) * 0.03], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0] }) },
  wave: { label: 'Face cu mâna', f: t => P({ torso: [0, 0, 0.06], head: [0, -0.1, 0.12], shL: [0, 0, 0.15], shR: [0, 0, -2.5], elR: [0, 0, S(t * 9) * 0.55 - 0.2], elL: [-0.2, 0, 0] }) },
  walk: { label: 'Merge', f: t => { const w = t * 6; return P({ lift: Math.abs(S(w)) * 0.05, torso: [0.06, S(w) * 0.12, 0], head: [-0.04, -S(w) * 0.1, 0], hipL: [S(w) * 0.6, 0, 0], hipR: [-S(w) * 0.6, 0, 0], knL: [Math.max(0, -S(w + 0.8)) * 0.9, 0, 0], knR: [Math.max(0, S(w + 0.8)) * 0.9, 0, 0], shL: [-S(w) * 0.6, 0, 0.12], shR: [S(w) * 0.6, 0, -0.12], elL: [-0.4, 0, 0], elR: [-0.4, 0, 0] }); } },
  run: { label: 'Aleargă', f: t => { const w = t * 11; return P({ lift: Math.abs(S(w)) * 0.12, torso: [0.25, S(w) * 0.15, 0], head: [-0.2, 0, 0], hipL: [S(w) * 1.0, 0, 0], hipR: [-S(w) * 1.0, 0, 0], knL: [Math.max(0, -S(w + 0.8)) * 1.6 + 0.2, 0, 0], knR: [Math.max(0, S(w + 0.8)) * 1.6 + 0.2, 0, 0], shL: [-S(w) * 1.1, 0, 0.15], shR: [S(w) * 1.1, 0, -0.15], elL: [-1.4, 0, 0], elR: [-1.4, 0, 0] }); } },
  dance: { label: 'Dansează', f: t => { const b = t * 7; return P({ lift: Math.abs(S(b)) * 0.1, hips: [0, S(b * 0.5) * 0.4, S(b) * 0.1], torso: [0, 0, -S(b) * 0.15], head: [0, S(b * 0.5) * 0.3, S(b) * 0.15], shL: [0, 0, 2.2 + S(b) * 0.5], shR: [0, 0, -2.2 + S(b) * 0.5], elL: [0, 0, S(b) * 0.6], elR: [0, 0, S(b) * 0.6], hipL: [-Math.max(0, S(b)) * 0.5, 0, 0], knL: [Math.max(0, S(b)) * 0.9, 0, 0], hipR: [-Math.max(0, -S(b)) * 0.5, 0, 0], knR: [Math.max(0, -S(b)) * 0.9, 0, 0] }); } },
  jump: { label: 'Sare', f: t => { const c = (t * 1.4) % 1, up = c > 0.3 ? Math.sin((c - 0.3) / 0.7 * Math.PI) : 0, crouch = c < 0.3 ? Math.sin(c / 0.3 * Math.PI) : 0; return P({ lift: up * 0.9 - crouch * 0.15, torso: [crouch * 0.4, 0, 0], hipL: [-crouch * 0.8 - up * 0.3, 0, 0], hipR: [-crouch * 0.8 - up * 0.3, 0, 0], knL: [crouch * 1.4 + up * 0.6, 0, 0], knR: [crouch * 1.4 + up * 0.6, 0, 0], shL: [0, 0, 0.3 + up * 2.3], shR: [0, 0, -0.3 - up * 2.3] }); } },
  sit: { label: 'Stă jos', f: t => P({ lift: -0.52, torso: [-0.1 + S(t * 2) * 0.02, 0, 0], hipL: [-1.45, 0, 0.12], hipR: [-1.45, 0, -0.12], knL: [0.3, 0, 0], knR: [0.3, 0, 0], shL: [-0.3, 0, 0.35], shR: [-0.3, 0, -0.35], elL: [-0.4, 0, 0], elR: [-0.4, 0, 0] }) },
  point: { label: 'Arată', f: t => P({ torso: [0, -0.2, 0], head: [0, -0.3, 0], shR: [-1.5, -0.2, -0.15], elR: [-0.05, 0, 0], shL: [0, 0, 0.2], elL: [-0.3, 0, 0] }) },
  think: { label: 'Se gândește', f: t => P({ torso: [0.05, 0, 0], head: [-0.15, 0.2, 0.22 + S(t) * 0.04], shR: [-0.7, 0, 0.35], elR: [-2.3, 0, 0], shL: [-0.45, 0, -0.35], elL: [-1.5, 0, 0] }) },
  clap: { label: 'Aplaudă', f: t => { const c = Math.abs(S(t * 9)); return P({ head: [0, 0, S(t * 2) * 0.05], shL: [-1.15, 0, -0.15 + c * 0.45], shR: [-1.15, 0, 0.15 - c * 0.45], elL: [-0.6, 0, 0], elR: [-0.6, 0, 0] }); } },
  celebrate: { label: 'Sărbătorește', f: t => { const b = Math.abs(S(t * 6)); return P({ lift: b * 0.3, torso: [-0.1, 0, 0], head: [-0.25, 0, 0], shL: [0, 0, 2.6 + S(t * 12) * 0.15], shR: [0, 0, -2.6 - S(t * 12) * 0.15], hipL: [-b * 0.3, 0, 0.1], hipR: [-b * 0.3, 0, -0.1], knL: [b * 0.5, 0, 0], knR: [b * 0.5, 0, 0] }); } },
  shrug: { label: 'Ridică din umeri', f: t => P({ head: [0, 0, 0.2], torso: [0, 0, 0], shL: [0, 0, 0.55], shR: [0, 0, -0.55], elL: [-1.4, 0.8, 0], elR: [-1.4, -0.8, 0], up: 0.08 }) },
  bow: { label: 'Se înclină', f: t => P({ hips: [0.7, 0, 0], head: [0.3, 0, 0], shL: [0.3, 0, 0.1], shR: [0.3, 0, -0.1], hipL: [-0.5, 0, 0], hipR: [-0.5, 0, 0] }) },
  scared: { label: 'Se ferește', f: t => P({ lift: -0.12, torso: [0.25, 0, S(t * 40) * 0.02], head: [0.2, 0, S(t * 37) * 0.03], shL: [-1.6, 0, -0.5], shR: [-1.6, 0, 0.5], elL: [-1.9, 0, 0], elR: [-1.9, 0, 0], hipL: [-0.4, 0, 0.1], hipR: [-0.4, 0, -0.1], knL: [0.8, 0, 0], knR: [0.8, 0, 0] }) },
  hips: { label: 'Mâinile în șold', f: t => P({ torso: [S(t * 2) * 0.02, 0, 0], head: [0, 0, 0.08], shL: [0.15, 0, 0.75], shR: [0.15, 0, -0.75], elL: [-0.2, 0, -1.7], elR: [-0.2, 0, 1.7], hipL: [0, 0, 0.12], hipR: [0, 0, -0.12] }) },
  katana: { label: 'Scoate sabia', f: t => P({ lift: -0.08, torso: [0.05, -0.25, 0], head: [0, 0.2, 0], shR: [-2.7 + S(t * 2) * 0.05, 0, -0.25], elR: [-0.25, 0, 0], shL: [-0.9, 0, -0.25], elL: [-1.4, 0, 0], hipL: [-0.35, 0, 0.3], knL: [0.45, 0, 0], hipR: [0.25, 0, -0.3], knR: [0.2, 0, 0] }) },
  ninja: { label: 'În gardă', f: t => P({ lift: -0.16 + S(t * 3) * 0.015, torso: [0.18, 0.35, 0], head: [-0.1, -0.35, 0], shL: [-1.2, 0, 0.15], elL: [-1.4, 0, 0], shR: [-0.6, 0, -0.35], elR: [-1.2, 0, 0], hipL: [-0.55, 0, 0.35], knL: [0.85, 0, 0], hipR: [-0.15, 0, -0.4], knR: [0.55, 0, 0] }) },
  meditate: { label: 'Meditează', f: t => P({ lift: -0.56, torso: [-0.05 + S(t * 1.2) * 0.02, 0, 0], head: [0.05, 0, 0], hipL: [-1.35, 0, 0.75], knL: [2.1, 0, 0], hipR: [-1.35, 0, -0.75], knR: [2.1, 0, 0], shL: [-0.45, 0, 0.45], elL: [-0.7, 0, 0], shR: [-0.45, 0, -0.45], elR: [-0.7, 0, 0] }) },
  talk: { label: 'Vorbește (gesturi)', f: t => P({ torso: [S(t * 1.7) * 0.04, S(t * 0.9) * 0.08, 0], head: [S(t * 2.3) * 0.05, S(t * 1.1) * 0.1, S(t * 0.8) * 0.05], shL: [-0.45 + S(t * 2.1) * 0.25, 0, 0.3], elL: [-1.1 + S(t * 3.1) * 0.3, 0, 0], shR: [-0.35 + S(t * 1.6 + 1) * 0.3, 0, -0.3], elR: [-1.0 + S(t * 2.7 + 2) * 0.35, 0, 0] }) },
  nod: { label: 'Aprobă din cap', f: t => P({ head: [0.12 + S(t * 6) * 0.14, 0, 0], shL: [0, 0, 0.15], shR: [0, 0, -0.15], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0] }) },
  headshake: { label: 'Neagă din cap', f: t => P({ head: [0.05, S(t * 7) * 0.35, 0], shL: [0, 0, 0.15], shR: [0, 0, -0.15], elL: [-0.2, 0, 0], elR: [-0.2, 0, 0] }) },
  armscross: { label: 'Brațe încrucișate', f: t => P({ torso: [-0.04 + S(t * 2) * 0.02, 0, 0], head: [-0.05, 0, 0.06], shL: [-1.0, 0, -0.35], elL: [-1.75, 0.5, 0], shR: [-1.05, 0, 0.35], elR: [-1.75, -0.5, 0] }) },
  punch: { label: 'Lovește cu pumnul', f: t => { const c = (t * 2.5) % 1, e = c < 0.25 ? c / 0.25 : 1 - (c - 0.25) / 0.75; return P({ lift: -0.08, torso: [0.1, -0.3 * e, 0], shR: [-0.6 - e * 1.0, 0, -0.1], elR: [-1.6 + e * 1.5, 0, 0], shL: [-0.9, 0, 0.2], elL: [-1.6, 0, 0], hipL: [-0.3, 0, 0.2], knL: [0.35, 0, 0], hipR: [0.15, 0, -0.2] }); } },
  kick: { label: 'Dă cu piciorul', f: t => { const k = Math.sin(((t * 1.6) % 1) * Math.PI); return P({ torso: [-0.2 * k, 0, 0], hipR: [-1.5 * k, 0, 0], knR: [0.9 * (1 - k) + 0.1, 0, 0], shL: [0, 0, 0.6], shR: [0, 0, -0.6], elL: [-0.4, 0, 0], elR: [-0.4, 0, 0] }); } },
  hug: { label: 'Îmbrățișează', f: t => P({ torso: [0.08, 0, 0], head: [0, 0, 0.15 + S(t * 2) * 0.03], shL: [-1.35, 0, -0.3], shR: [-1.35, 0, 0.3], elL: [-0.9, 0.6, 0], elR: [-0.9, -0.6, 0] }) },
  coverface: { label: 'Își acoperă fața', f: t => P({ torso: [0.12 + S(t * 8) * 0.02, 0, 0], head: [0.3, 0, S(t * 6) * 0.05], shL: [-1.3, 0, -0.25], elL: [-2.0, 0, 0], shR: [-1.3, 0, 0.25], elR: [-2.0, 0, 0] }) },
  fall: { label: 'Cade (ragdoll)', f: t => P({}) },
  facepalm: { label: 'Palma pe față', f: t => P({ torso: [0.1, 0, 0], head: [0.35, 0, S(t * 1.5) * 0.1], shR: [-1.3, 0, 0.25], elR: [-2.0, 0, 0], shL: [0, 0, 0.15] }) },
};

export const STYLES = {
  ninja: { label: 'Ninja', colors: { body: '#6c6c74', belly: '#5a5a61', pants: '#64646b', shoes: '#46464c', mask: '#2f7fd6', mask2: '#f2d43a', eyes: '#1a1a1a' }, expr: 'neutral' },
  bear: { label: 'Ursuleț', colors: { body: '#ff8a3d', belly: '#ffe0b8', pants: '#3b5bdb', shoes: '#222831', eyes: '#3a2a1a' }, expr: 'happy' },
};

const JOINTS = ['hips', 'torso', 'neck', 'head', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'knL', 'knR'];

export class Character {
  constructor(style = 'ninja') {
    this.style = STYLES[style] ? style : 'ninja';
    this.root = new THREE.Group(); this.root.name = 'character';
    this.body = new THREE.Group(); this.root.add(this.body);
    this.mats = {
      body: toon(0xff8a3d), belly: toon(0xffe0b8), pants: toon(0x3b5bdb), shoes: toon(0x222831),
      white: new THREE.MeshBasicMaterial({ color: 0xffffff }), pupil: new THREE.MeshBasicMaterial({ color: 0x3a2a1a }),
      dark: new THREE.MeshBasicMaterial({ color: 0x140d10 }), nose: toon(0xe0643a), hat: toon(0xd7263d), hat2: toon(0xffd23f),
      mask: toon(0x2f7fd6), mask2: toon(0xf2d43a), strap: toon(0x232327), metal: toon(0xd5dae2),
      hilt: toon(0x4a2f1c), sheath: toon(0x1d1a18),
    };
    if (this.style === 'ninja') this.buildNinja(); else this.build();
    this.setColors(STYLES[this.style].colors);
    this.root.traverse(o => { o.userData.owner = 'character'; });
    this.expr = { ...BASE }; this.exprTarget = { ...BASE }; this.exprName = 'neutral';
    this.pose = 'idle'; this.poseT = 0; this.cur = {}; JOINTS.forEach(j => this.cur[j] = [0, 0, 0]); this.lift = 0;
    this.blinkT = 2; this.blink = 0; this.lip = 0; this.lipBright = 0.5; this.talking = false; this.talkPhase = 0;
    this.walkTarget = null; this.poseBeforeWalk = 'idle'; this.lookAt = new THREE.Vector3(0, 1.4, 10);
    this.speed = 1.6;
    // ragdoll / „Gang Beasts”: 0 = rigid, 1 = foarte moale
    this.wobble = 0; this.vel = {}; JOINTS.forEach(j => this.vel[j] = [0, 0, 0]);
    this.lean = { x: 0, z: 0, vx: 0, vz: 0 }; this.prevPos = null; this.prevVel = new THREE.Vector3(); this.prevYaw = 0;
    this.fall = null; this.seed = Math.random() * 100;
  }

  // lovitură: from = poziția (lume) de unde vine, strength 0..1.5
  hit(from, strength = 1) {
    const d = this.root.position.clone().sub(from).setY(0); if (d.lengthSq() < 1e-6) d.set(0, 0, -1); d.normalize();
    const local = d.applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.root.rotation.y); // direcția căderii în cadrul personajului
    if (strength >= 0.85 || (this.wobble > 0.4 && strength > 0.55)) return this.knockdown(local.x, local.z, strength);
    const k = 3 + strength * 5;
    this.lean.vx += local.z * k; this.lean.vz -= local.x * k;
    this.vel.head[0] -= local.z * 6; this.vel.torso[0] -= local.z * 3;
    ['shL', 'shR'].forEach(j => { this.vel[j][0] += local.z * 8; this.vel[j][2] += (Math.random() - 0.5) * 10; });
  }
  // cade moale (ragdoll) în direcția (dx, dz) din cadrul lui, apoi se ridică
  knockdown(dx = 0, dz = -1, strength = 1) {
    if (this.fall) return;
    const L = Math.hypot(dx, dz) || 1;
    this.walkTarget = null; if (this.pose === 'walk' || this.pose === 'run') this.pose = 'idle';
    this.fall = { phase: 'fall', a: 0.12, v: 1.5 + strength * 2.5, dx: dx / L, dz: dz / L, t: 0, down: 1.4 + Math.random() * 1.2 };
    ['shL', 'shR', 'elL', 'elR', 'head', 'hipL', 'hipR'].forEach(j => { for (let i = 0; i < 3; i++) this.vel[j][i] += (Math.random() - 0.5) * 14; });
  }

  // fizică: arcuri pe articulații, inerție, clătinare, cădere
  physics(dt, tgt) {
    const w = this.wobble, falling = !!this.fall && this.fall.phase !== 'up';
    const loose = falling ? 1 : w;
    // accelerația corpului în cadrul personajului
    const pos = this.root.position, yaw = this.root.rotation.y;
    if (!this.prevPos) this.prevPos = pos.clone();
    const v = pos.clone().sub(this.prevPos).divideScalar(Math.max(dt, 1e-3)); this.prevPos.copy(pos);
    const acc = v.clone().sub(this.prevVel).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 40); this.prevVel.copy(v);
    const la = acc.applyAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
    let yr = yaw - this.prevYaw; yr = Math.atan2(Math.sin(yr), Math.cos(yr)) / Math.max(dt, 1e-3); this.prevYaw = yaw;
    if (w > 0) {
      const kick = w * dt;
      this.vel.head[0] -= la.z * 0.9 * kick; this.vel.torso[0] -= la.z * 0.45 * kick;
      for (const j of ['shL', 'shR']) { this.vel[j][0] += la.z * 1.6 * kick; this.vel[j][2] -= la.x * 1.4 * kick + yr * 1.2 * kick; }
      this.vel.head[2] -= la.x * 0.8 * kick;
    }
    // ținta fiecărei articulații: poza + „legănat” lent când e moale
    const t = this.poseT + this.seed, n = (f, ph) => Math.sin(t * f + ph) * 0.6 + Math.sin(t * f * 2.3 + ph * 1.7) * 0.4;
    const limp = falling ? { shL: [-0.3, 0, 1.3], shR: [-0.3, 0, -1.3], elL: [-0.5, 0, 0], elR: [-0.5, 0, 0], head: [0.2, 0, 0.3], hipL: [-0.3, 0, 0.2], hipR: [-0.2, 0, -0.2], knL: [0.4, 0, 0], knR: [0.2, 0, 0] } : null;
    const steps = 3, h = dt / steps;
    for (const j of JOINTS) {
      if (j === 'neck') continue;
      const a = this.cur[j], vv = this.vel[j], b = (limp ? limp[j] : tgt[j]) || [0, 0, 0];
      const arm = j[0] === 's' || j[0] === 'e', leg = j[0] === 'h' && j !== 'head' || j[0] === 'k';
      const sw = loose * (arm ? 0.16 : j === 'head' ? 0.1 : leg ? 0.03 : 0.05);
      const bb = [b[0] + n(0.9, j.length) * sw, b[1] + n(0.7, j.length * 2) * sw * 0.5, b[2] + n(1.1, j.length * 3) * sw];
      // rigid ≈ arc tare și amortizat; moale ≈ arc slab, care oscilează
      let K = 170 - 140 * loose, D = 26 - 21 * loose;
      if (leg) { K *= falling ? 0.6 : 1.8; D *= 1.3; } if (arm) { K *= 0.7; }
      if (falling && this.fall.phase === 'down') { K *= 0.5; }
      for (let s = 0; s < steps; s++) for (let i = 0; i < 3; i++) { vv[i] += ((bb[i] - a[i]) * K - vv[i] * D) * h; a[i] += vv[i] * h; }
      this.j[j].rotation.set(a[0], a[1], a[2]);
    }
    // clătinarea întregului corp (pivot la tălpi)
    const L = this.lean;
    let tx = 0, tz = 0;
    if (w > 0) {
      tx = (n(0.5, 1) * 0.035 - la.z * 0.012) * w; tz = (n(0.43, 4) * 0.045 + la.x * 0.012) * w;
      if (this.pose === 'walk' || this.pose === 'run') { const f = this.pose === 'run' ? 11 : 6; tz += Math.sin(this.poseT * f) * 0.11 * w; tx += 0.05 * w; }
    }
    const LK = 34 - 12 * w, LD = 7 - 3.5 * w;
    for (let s = 0; s < steps; s++) { L.vx += ((tx - L.x) * LK - L.vx * LD) * h; L.vz += ((tz - L.z) * LK - L.vz * LD) * h; L.x += L.vx * h; L.z += L.vz * h; }
    L.x = clamp(L.x, -0.5, 0.5); L.z = clamp(L.z, -0.5, 0.5);
    // cădere: pendul inversat care se oprește la sol, stă jos, apoi se ridică
    let fa = 0, fx = 0, fz = 0;
    const F = this.fall;
    if (F) {
      F.t += dt; const top = Math.PI / 2 - 0.06;
      if (F.phase === 'fall') {
        F.v += 9.5 * Math.sin(F.a) * dt; F.a += F.v * dt;
        if (F.a >= top) { F.a = top; F.v = -F.v * 0.28; if (Math.abs(F.v) < 0.6) { F.phase = 'down'; F.t = 0; } }
      } else if (F.phase === 'down') {
        F.a = top; if (F.t > F.down) { F.phase = 'up'; F.t = 0; F.a0 = F.a; }
      } else {
        const u = Math.min(1, F.t / 0.9), e = u * u * (3 - 2 * u); F.a = F.a0 * (1 - e);
        if (u >= 1) { this.fall = null; L.vx -= F.dz * 2.5; L.vz += F.dx * 2.5; }
      }
      if (this.fall) { fa = F.a; fx = F.dz; fz = -F.dx; }
    }
    this.body.rotation.set(L.x + fa * fx, 0, L.z + fa * fz);
    this.body.position.y = Math.sin(fa) * 0.42;
  }


  build() {
    const m = this.mats, R = this.body;
    this.j = {};
    const hips = this.j.hips = joint(R, 0, 0.78, 0);
    part(new THREE.SphereGeometry(1, 32, 20), m.pants, hips, 0, 0.02, 0).scale.set(0.42, 0.28, 0.36);
    const torso = this.j.torso = joint(hips, 0, 0, 0);
    part(new THREE.SphereGeometry(1, 32, 24), m.body, torso, 0, 0.36, 0).scale.set(0.44, 0.48, 0.38);
    part(new THREE.SphereGeometry(1, 24, 16), m.belly, torso, 0, 0.3, 0.12, false).scale.set(0.32, 0.36, 0.28);
    const neck = this.j.neck = joint(torso, 0, 0.74, 0);
    const head = this.j.head = joint(neck, 0, 0, 0);
    this.headMesh = part(new THREE.SphereGeometry(0.5, 40, 28), m.body, head, 0, 0.42, 0);
    this.face = joint(head, 0, 0.42, 0);
    // urechi rotunde
    for (const sx of [-1, 1]) {
      const e = part(new THREE.SphereGeometry(0.15, 20, 14), m.body, this.face, sx * 0.36, 0.33, -0.05); e.scale.z = 0.6;
      part(new THREE.SphereGeometry(0.09, 16, 10), m.belly, e, 0, 0, 0.07, false).scale.z = 0.5;
    }
    // bot (zona gurii) mai deschis
    part(new THREE.SphereGeometry(0.24, 24, 16), m.belly, this.face, 0, -0.15, 0.335, false).scale.set(1.2, 0.78, 0.7);
    part(new THREE.SphereGeometry(0.075, 16, 12), m.nose, this.face, 0, -0.04, 0.5).scale.set(1.2, 0.85, 0.9);
    this.buildFace({ eyeX: 0.17, eyeY: 0.1, eyeZ: 0.38, eyeR: 0.13, eyeShape: [1, 1, 0.55], browY: 0.29, browZ: 0.42, browW: 0.13 });
    // pălării
    this.hat = joint(this.face, 0, 0.38, 0); this.hatType = 'none';
    // brațe
    for (const [k, sx] of [['L', 1], ['R', -1]]) {
      const sh = this.j['sh' + k] = joint(torso, sx * 0.4, 0.6, 0);
      part(new THREE.CapsuleGeometry(0.085, 0.26, 6, 12), m.body, sh, 0, -0.2, 0);
      const el = this.j['el' + k] = joint(sh, 0, -0.4, 0);
      part(new THREE.CapsuleGeometry(0.08, 0.22, 6, 12), m.body, el, 0, -0.17, 0);
      const hand = part(new THREE.SphereGeometry(0.115, 18, 14), m.belly, el, 0, -0.37, 0); hand.scale.set(1, 1.05, 0.8);
      part(new THREE.SphereGeometry(0.05, 10, 8), m.belly, hand, sx * -0.1, 0.05, 0.02, false);
      const hip = this.j['hip' + k] = joint(hips, sx * 0.19, -0.04, 0);
      part(new THREE.CapsuleGeometry(0.11, 0.2, 6, 12), m.pants, hip, 0, -0.17, 0);
      const kn = this.j['kn' + k] = joint(hip, 0, -0.36, 0);
      part(new THREE.CapsuleGeometry(0.095, 0.18, 6, 12), m.body, kn, 0, -0.14, 0);
      const shoe = part(new THREE.SphereGeometry(0.13, 20, 14), m.shoes, kn, 0, -0.33, 0.06); shoe.scale.set(0.95, 0.6, 1.45);
    }
    // umbră de contact moale (ajută în studio / green screen)
  }

  // ---------- ninja chibi: glugă, mască albastră cu margini galbene, ochi albi fără pupile, katana pe spate ----------
  buildNinja() {
    const m = this.mats, R = this.body;
    this.j = {};
    const hips = this.j.hips = joint(R, 0, 0.78, 0);
    part(new THREE.SphereGeometry(1, 32, 20), m.pants, hips, 0, 0.02, 0).scale.set(0.41, 0.28, 0.35);
    const torso = this.j.torso = joint(hips, 0, 0, 0);
    part(new THREE.SphereGeometry(1, 32, 24), m.body, torso, 0, 0.36, 0).scale.set(0.42, 0.47, 0.36);
    // fâșii pe piept: X închis la culoare + guler în V, lipite de suprafața corpului
    const onChest = (x, y, lift = 0.016) => { const ex = x / 0.42, ey = (y - 0.36) / 0.47; return new THREE.Vector3(x, y, 0.36 * Math.sqrt(Math.max(0.02, 1 - ex * ex - ey * ey)) + lift); };
    const strap = (pts, mat, r) => { const c = new THREE.CatmullRomCurve3(pts); part(new THREE.TubeGeometry(c, 24, r, 6), mat, torso, 0, 0, 0, false); };
    for (const sx of [-1, 1]) {
      strap([...Array(9)].map((_, i) => { const t = i / 8; return onChest(sx * (-0.3 + t * 0.6), 0.66 - t * 0.5); }), m.strap, 0.028);
      strap([...Array(7)].map((_, i) => { const t = i / 6; return onChest(sx * (0.13 - t * 0.13), 0.7 - t * 0.38, 0.01); }), m.strap, 0.016);
    }
    const belt = part(new THREE.CylinderGeometry(1, 1, 0.12, 40, 1, true), m.strap, torso, 0, 0.07, 0); belt.scale.set(0.35, 1, 0.3); belt.material = m.strap;
    const neck = this.j.neck = joint(torso, 0, 0.72, 0);
    part(new THREE.TorusGeometry(0.17, 0.05, 10, 24), m.body, torso, 0, 0.72, 0).rotation.x = Math.PI / 2;
    const head = this.j.head = joint(neck, 0, 0, 0); head.scale.setScalar(1.12);
    this.headMesh = part(new THREE.SphereGeometry(0.5, 40, 28), m.body, head, 0, 0.42, 0);
    this.face = joint(head, 0, 0.42, 0);
    // mască: bandă care urmează forma capului + margini galbene
    const band = (r, a, b, mat) => part(new THREE.SphereGeometry(r, 48, 6, 0, Math.PI * 2, a, b - a), mat, this.face, 0, 0, 0, false);
    band(0.515, 1.09, 1.61, m.mask);
    band(0.522, 1.0, 1.1, m.mask2); band(0.522, 1.6, 1.7, m.mask2);
    for (const sx of [-1, 1]) { // capetele măștii la spate
      const tail = part(new THREE.BoxGeometry(0.09, 0.32, 0.03), m.mask, this.face, sx * 0.07, -0.02, -0.5); tail.rotation.set(-0.5, 0, sx * 0.35);
    }
    part(new THREE.SphereGeometry(0.05, 14, 10), m.body, this.face, 0, -0.06, 0.5).scale.set(1.1, 0.9, 0.7);
    this.buildFace({ eyeX: 0.15, eyeY: 0.09, eyeZ: 0.478, eyeR: 0.088, eyeShape: [1.45, 0.88, 0.4], eyeTurn: 0.3, browY: 0.2, browZ: 0.5, browW: 0.09, pupils: false });
    this.hat = joint(this.face, 0, 0.4, 0); this.hatType = 'none';
    // katana pe spate (mânerul peste umărul stâng)
    const back = this.backSword = joint(torso, 0.1, 0.45, -0.37); back.rotation.set(0.2, 0, -0.95);
    part(new THREE.CylinderGeometry(0.045, 0.04, 1.0, 12), m.sheath, back, 0, -0.33, 0);
    this.backHilt = joint(back, 0, 0, 0);
    part(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 20), m.metal, this.backHilt, 0, 0.18, 0, false);
    part(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 12), m.hilt, this.backHilt, 0, 0.39, 0);
    for (let i = 0; i < 6; i++) part(new THREE.TorusGeometry(0.041, 0.01, 6, 12), m.strap, this.backHilt, 0, 0.23 + i * 0.065, 0, false).rotation.x = Math.PI / 2;
    part(new THREE.CylinderGeometry(0.048, 0.044, 0.05, 12), m.metal, this.backHilt, 0, 0.6, 0, false);
    // brațe și picioare, cu fașă înfășurată
    for (const [k, sx] of [['L', 1], ['R', -1]]) {
      const sh = this.j['sh' + k] = joint(torso, sx * 0.39, 0.6, 0);
      part(new THREE.CapsuleGeometry(0.1, 0.22, 6, 12), m.body, sh, 0, -0.19, 0);
      const el = this.j['el' + k] = joint(sh, 0, -0.4, 0);
      part(new THREE.CapsuleGeometry(0.082, 0.2, 6, 12), m.belly, el, 0, -0.16, 0);
      for (const y of [-0.08, -0.17, -0.26]) part(new THREE.TorusGeometry(0.084, 0.011, 6, 16), m.strap, el, 0, y, 0, false).rotation.x = Math.PI / 2;
      const hand = part(new THREE.SphereGeometry(0.115, 18, 14), m.belly, el, 0, -0.37, 0); hand.scale.set(1, 1.05, 0.85);
      part(new THREE.SphereGeometry(0.05, 10, 8), m.belly, hand, sx * -0.1, 0.05, 0.02, false);
      if (k === 'R') { // sabia din mână, vizibilă doar în poziția „katana”
        const sw = this.handSword = joint(el, 0, -0.37, 0.02); sw.visible = false;
        part(new THREE.CylinderGeometry(0.036, 0.036, 0.3, 12), m.hilt, sw, 0, 0.02, 0);
        part(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 20), m.metal, sw, 0, -0.15, 0, false);
        const blade = part(new THREE.BoxGeometry(0.022, 0.9, 0.06), m.metal, sw, 0, -0.62, 0, false); blade.castShadow = true;
      }
      const hip = this.j['hip' + k] = joint(hips, sx * 0.19, -0.04, 0);
      part(new THREE.CapsuleGeometry(0.13, 0.18, 6, 12), m.pants, hip, 0, -0.16, 0);
      const kn = this.j['kn' + k] = joint(hip, 0, -0.36, 0);
      part(new THREE.CapsuleGeometry(0.092, 0.16, 6, 12), m.belly, kn, 0, -0.13, 0);
      for (const y of [-0.06, -0.14, -0.22]) part(new THREE.TorusGeometry(0.094, 0.011, 6, 16), m.strap, kn, 0, y, 0, false).rotation.x = Math.PI / 2;
      const shoe = part(new THREE.SphereGeometry(0.13, 20, 14), m.shoes, kn, 0, -0.33, 0.05); shoe.scale.set(0.95, 0.62, 1.4);
    }
  }

  // ochi, sprâncene, obraji, gură – comune tuturor modelelor
  buildFace(o) {
    const m = this.mats;
    this.eyes = []; this.pupils = []; this.brows = []; this.hearts = []; this.blushes = []; this.showPupils = o.pupils !== false;
    for (const sx of [-1, 1]) {
      const eg = joint(this.face, sx * o.eyeX, o.eyeY, o.eyeZ); eg.rotation.y = sx * (o.eyeTurn || 0);
      const white = part(new THREE.SphereGeometry(o.eyeR, 24, 16), m.white, eg, 0, 0, 0); white.scale.set(...o.eyeShape);
      const pp = joint(eg, 0, 0, o.eyeR * 0.45);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.07, 18, 12), m.pupil); pupil.scale.z = 0.4; pp.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), m.white); glint.position.set(0.025, 0.03, 0.03); pp.add(glint);
      const heart = this.makeHeart(); heart.position.z = 0.035; heart.visible = false; pp.add(heart);
      this.eyes.push(eg); this.pupils.push(pp); this.hearts.push(heart);
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, o.browW, 4, 8), m.dark); brow.rotation.z = Math.PI / 2;
      const bp = joint(this.face, sx * (o.eyeX + 0.005), o.browY, o.browZ); bp.rotation.y = sx * (o.eyeTurn || 0); bp.add(brow); bp.userData.side = sx; bp.userData.y0 = o.browY; this.brows.push(bp);
      const blush = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshBasicMaterial({ color: 0xff6b8a, transparent: true, opacity: 0, depthWrite: false }));
      blush.position.set(sx * 0.29, -0.1, 0.4); blush.rotation.y = sx * 0.65; blush.scale.y = 0.6; this.face.add(blush); this.blushes.push(blush);
    }
    this.mouthCanvas = document.createElement('canvas'); this.mouthCanvas.width = 256; this.mouthCanvas.height = 128;
    this.mouthTex = new THREE.CanvasTexture(this.mouthCanvas); this.mouthTex.colorSpace = THREE.SRGBColorSpace;
    const mg = new THREE.SphereGeometry(0.535, 24, 12, Math.PI / 2 - 0.5, 1.0, Math.PI / 2 + 0.12, 0.5);
    this.mouth = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ map: this.mouthTex, transparent: true, depthWrite: false }));
    this.mouth.renderOrder = 2; this.face.add(this.mouth); this.mouthKey = '';
  }

  makeHeart() {
    const s = new THREE.Shape(); s.moveTo(0, -0.05); s.bezierCurveTo(-0.08, 0.0, -0.06, 0.07, 0, 0.035); s.bezierCurveTo(0.06, 0.07, 0.08, 0.0, 0, -0.05);
    return new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ color: 0xff2d55, side: THREE.DoubleSide }));
  }

  setHat(type) {
    this.hatType = type; this.hat.clear(); const m = this.mats;
    if (type === 'cap') {
      part(new THREE.SphereGeometry(0.4, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), m.hat, this.hat, 0, -0.07, 0).scale.set(1.08, 0.75, 1.08);
      part(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), m.hat, this.hat, 0, -0.06, 0.2).scale.set(1.1, 1, 1.3);
    } else if (type === 'top') {
      part(new THREE.CylinderGeometry(0.45, 0.45, 0.03, 28), m.shoes, this.hat, 0, -0.02, 0);
      part(new THREE.CylinderGeometry(0.27, 0.29, 0.45, 28), m.shoes, this.hat, 0, 0.2, 0);
      part(new THREE.CylinderGeometry(0.295, 0.295, 0.08, 28), m.hat, this.hat, 0, 0.05, 0, false);
    } else if (type === 'crown') {
      const g = new THREE.CylinderGeometry(0.26, 0.24, 0.2, 10, 1, true);
      part(g, m.hat2, this.hat, 0, 0.04, 0);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; part(new THREE.ConeGeometry(0.06, 0.16, 8), m.hat2, this.hat, Math.cos(a) * 0.24, 0.2, Math.sin(a) * 0.24); }
    } else if (type === 'beanie') {
      part(new THREE.SphereGeometry(0.47, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), m.hat, this.hat, 0, -0.12, 0);
      part(new THREE.TorusGeometry(0.44, 0.06, 10, 28), m.hat2, this.hat, 0, -0.12, 0, false).rotation.x = Math.PI / 2;
      part(new THREE.SphereGeometry(0.1, 14, 10), m.hat2, this.hat, 0, 0.36, 0);
    } else if (type === 'wizard') {
      part(new THREE.CylinderGeometry(0.55, 0.55, 0.03, 28), m.pants, this.hat, 0, -0.03, 0);
      const c = part(new THREE.ConeGeometry(0.33, 0.85, 28), m.pants, this.hat, 0, 0.4, 0); c.rotation.z = 0.15;
    }
  }

  setColors(c) {
    const m = this.mats;
    if (c.body) { m.body.color.set(c.body); m.nose.color.set(c.body).multiplyScalar(0.82); }
    if (c.belly) m.belly.color.set(c.belly);
    if (c.pants) m.pants.color.set(c.pants);
    if (c.shoes) m.shoes.color.set(c.shoes);
    if (c.eyes) m.pupil.color.set(c.eyes);
    if (c.hat) m.hat.color.set(c.hat);
    if (c.mask) m.mask.color.set(c.mask);
    if (c.mask2) m.mask2.color.set(c.mask2);
    if (c.body && this.style === 'ninja') m.strap.color.set(c.body).multiplyScalar(0.55);
  }

  setExpression(name) { const e = EXPRESSIONS[name]; if (!e) return false; this.exprName = name; this.exprTarget = { ...BASE, ...e }; delete this.exprTarget.label; return true; }
  setPose(name) { if (name === 'fall') { this.knockdown((Math.random() - 0.5) * 0.6, -1, 1); return true; } if (!POSES[name]) return false; if (this.walkTarget && name !== 'walk' && name !== 'run') this.walkTarget = null; this.pose = name; return true; }
  walkTo(p, run = false) { if (!this.walkTarget) this.poseBeforeWalk = (this.pose === 'walk' || this.pose === 'run') ? 'idle' : this.pose; this.walkTarget = p.clone(); this.walkTarget.y = 0; this.pose = run ? 'run' : 'walk'; }

  drawMouth(e, open) {
    const key = [e.smile, open, e.round, e.teeth].map(v => v.toFixed(2)).join();
    if (key === this.mouthKey) return; this.mouthKey = key;
    const g = this.mouthCanvas.getContext('2d'), W = 256, H = 128, cx = W / 2, cy = 34;
    g.clearRect(0, 0, W, H);
    const w = 62 * (1 - e.round * 0.55) * (1 + Math.max(0, e.smile) * 0.15), sm = e.smile * 26;
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (open < 0.04) {
      g.strokeStyle = '#2a0f14'; g.lineWidth = 8;
      g.beginPath(); g.moveTo(cx - w, cy - sm * 0.4); g.quadraticCurveTo(cx, cy + sm * 1.2, cx + w, cy - sm * 0.4); g.stroke();
      return void (this.mouthTex.needsUpdate = true);
    }
    const h = 8 + open * 70, top = cy - sm * 0.4, path = new Path2D();
    if (e.round > 0.5) path.ellipse(cx, cy + h * 0.3, Math.max(14, w * 0.9), Math.max(8, h * 0.45), 0, 0, Math.PI * 2);
    else {
      path.moveTo(cx - w, top);
      path.quadraticCurveTo(cx, top + sm * 0.6 - e.round * h * 0.4, cx + w, top);
      path.quadraticCurveTo(cx, top + h * 1.5 + sm * 0.7, cx - w, top);
      path.closePath();
    }
    g.fillStyle = '#4a0f1c'; g.fill(path);
    g.save(); g.clip(path);
    g.fillStyle = '#ff7b93'; g.beginPath(); g.ellipse(cx, top + h * 1.0 + sm * 0.45, w * 0.6, h * 0.42, 0, 0, Math.PI * 2); g.fill();
    if (e.teeth > 0.5 && e.round <= 0.5) { g.fillStyle = '#fff'; g.fillRect(cx - w, top - 30, w * 2, 30 + Math.min(14, h * 0.25) + sm * 0.25); }
    g.restore();
    g.strokeStyle = '#2a0f14'; g.lineWidth = 6; g.stroke(path);
    this.mouthTex.needsUpdate = true;
  }

  // lip: 0..1 nivel voce din exterior (fișier/mic), bright: 0..1 timbru (deschis = „i”, închis = „u/o”)
  update(dt, t, camera) {
    this.poseT += dt;
    // deplasare spre o țintă
    if (this.walkTarget && !this.fall) {
      const d = this.walkTarget.clone().sub(this.root.position); d.y = 0; const dist = d.length();
      if (dist < 0.08) { this.walkTarget = null; this.pose = this.poseBeforeWalk; }
      else {
        const yaw = Math.atan2(d.x, d.z); let dy = yaw - this.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        this.root.rotation.y += dy * Math.min(1, dt * 8);
        const sp = (this.pose === 'run' ? 3.6 : this.speed) * this.root.scale.x;
        this.root.position.addScaledVector(d.normalize(), Math.min(dist, sp * dt));
      }
    }
    // poză
    const tgt = POSES[this.pose].f(this.poseT);
    const k = Math.min(1, dt * 9);
    if (this.wobble > 0 || this.fall || this.lean.x || this.lean.z) this.physics(dt, tgt);
    else for (const j of JOINTS) {
      const a = this.cur[j], b = tgt[j] || [0, 0, 0];
      for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * k;
      if (j === 'neck') continue;
      this.j[j].rotation.set(a[0], a[1], a[2]);
    }
    if (this.fall) { this.lift += (-0.05 - this.lift) * k; this.j.hips.position.y = 0.78 + this.lift; }
    if (this.handSword) { const drawn = this.pose === 'katana' || this.pose === 'ninja'; this.handSword.visible = drawn; this.backHilt.visible = !drawn; }
    this.lift += ((tgt.lift || 0) - this.lift) * k;
    this.j.hips.position.y = 0.78 + this.lift;
    const up = tgt.up || 0; this.j.shL.position.y = this.j.shR.position.y = 0.6 + up;

    // privirea: capul și ochii se uită spre cameră
    if (camera) {
      const local = this.j.neck.worldToLocal(camera.position.clone());
      const yaw = clamp(Math.atan2(local.x, local.z), -0.7, 0.7), pitch = clamp(-Math.atan2(local.y - 0.4, Math.hypot(local.x, local.z)), -0.4, 0.4);
      const n = this.j.neck.rotation; n.y += (yaw * 0.6 - n.y) * k; n.x += (pitch * 0.5 - n.x) * k;
      this.pupils.forEach(p => { p.position.x = clamp(yaw * 0.05, -0.04, 0.04); p.position.y = clamp(-pitch * 0.06, -0.03, 0.03); });
    }

    // mimică
    const e = this.expr, T = this.exprTarget, ke = Math.min(1, dt * 10);
    for (const key in BASE) e[key] += (T[key] - e[key]) * ke;
    // clipit
    this.blinkT -= dt;
    if (this.blinkT < 0) { this.blink = 1; this.blinkT = 2 + Math.random() * 3.5; }
    this.blink = Math.max(0, this.blink - dt * 7);
    const bl = this.blink > 0 ? Math.sin(this.blink * Math.PI) : 0;
    this.eyes.forEach((eg, i) => {
      const o = (i === 0 ? e.eyeR : e.eyeL) * (1 - bl);
      eg.scale.set(1 + Math.max(0, o - 1) * 0.3, Math.max(0.06, o), 1);
      this.pupils[i].scale.setScalar(e.pupil * (1 - e.heart * 0.4));
      this.pupils[i].children[0].visible = this.pupils[i].children[1].visible = this.showPupils && e.heart < 0.5; this.hearts[i].visible = e.heart >= 0.5;
      this.hearts[i].scale.setScalar(1.6 + Math.sin(t * 8) * 0.15);
    });
    this.brows.forEach(bp => {
      const sx = bp.userData.side; // −1 dreapta, +1 stânga (din perspectiva personajului)
      bp.position.y = bp.userData.y0 + e.browY * 0.05 + (1 - Math.min(e.eyeL, e.eyeR)) * -0.02;
      bp.rotation.z = -sx * e.browAng * 0.45;
    });
    this.blushes.forEach(b => b.material.opacity = e.blush * 0.75);

    // vorbire: nivel extern + „bla-bla” procedural pentru TTS/balon
    let talk = this.lip;
    if (this.talking) { this.talkPhase += dt * 14; talk = Math.max(talk, Math.max(0, Math.sin(this.talkPhase) * 0.5 + Math.sin(this.talkPhase * 2.3) * 0.3 + 0.2)); }
    const open = clamp(e.open + talk * 0.85, 0, 1);
    const shown = talk > 0.05 ? { ...e, round: clamp(e.round + (1 - this.lipBright) * talk * 0.8, 0, 1) } : e;
    this.drawMouth(shown, open);
    this.j.head.rotation.x += talk * 0.06 * Math.sin(t * 9);
  }

  headWorld() { return this.face.localToWorld(new THREE.Vector3(0.25, 0.55, 0)); }
}
