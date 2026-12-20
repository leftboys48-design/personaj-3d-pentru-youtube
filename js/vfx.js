// Sistem de particule pentru efecte: foc, fum, explozie, scântei, magie, confetti, artificii, inimioare, praf.
import * as THREE from 'three';

const VERT = `
attribute float size; attribute float alpha; attribute float shape; attribute vec3 color;
varying float vA; varying vec3 vC; varying float vS;
uniform float scale;
void main(){ vA = alpha; vC = color; vS = shape;
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  gl_PointSize = size * scale / max(0.1, -mv.z);
  gl_Position = projectionMatrix * mv; }`;
const FRAG = `
varying float vA; varying vec3 vC; varying float vS;
void main(){ vec2 p = gl_PointCoord - 0.5; float a;
  if (vS < 0.5) a = smoothstep(0.5, 0.0, length(p));
  else if (vS < 1.5) a = step(abs(p.x), 0.32) * step(abs(p.y), 0.18);
  else { p.y = -p.y + 0.1; p *= 2.4; float q = p.x*p.x + pow(p.y - sqrt(abs(p.x))*0.8, 2.0); a = step(q, 0.45); }
  if (a * vA < 0.01) discard;
  gl_FragColor = vec4(vC, a * vA); }`;

class Pool {
  constructor(scene, n, additive) {
    this.n = n; this.next = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n); this.shape = new Float32Array(n);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1)); g.setAttribute('shape', new THREE.BufferAttribute(this.shape, 1));
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { scale: { value: 300 } }, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = additive ? 5 : 4; scene.add(this.points);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.a0 = new Float32Array(n); this.c0 = new Float32Array(n * 3); this.c1 = new Float32Array(n * 3);
    this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.spin = new Float32Array(n);
  }
  emit(p, v, o) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.pos.set([p.x, p.y, p.z], i * 3); this.vel.set([v.x, v.y, v.z], i * 3);
    this.life[i] = 0; this.max[i] = o.life; this.s0[i] = o.s0; this.s1[i] = o.s1 ?? o.s0; this.a0[i] = o.a ?? 1;
    const c0 = o.c0, c1 = o.c1 || o.c0; this.c0.set([c0.r, c0.g, c0.b], i * 3); this.c1.set([c1.r, c1.g, c1.b], i * 3);
    this.grav[i] = o.g || 0; this.drag[i] = o.drag || 0; this.shape[i] = o.shape || 0; this.spin[i] = o.wobble || 0;
  }
  update(dt, wind) {
    for (let i = 0; i < this.n; i++) {
      if (this.max[i] <= 0) continue;
      this.life[i] += dt; const k = this.life[i] / this.max[i];
      if (k >= 1) { this.max[i] = 0; this.alpha[i] = 0; this.size[i] = 0; continue; }
      const j = i * 3, d = Math.max(0, 1 - this.drag[i] * dt);
      this.vel[j] *= d; this.vel[j + 1] = this.vel[j + 1] * d - this.grav[i] * dt; this.vel[j + 2] *= d;
      this.vel[j] += wind * dt * 0.6;
      if (this.spin[i]) { this.vel[j] += Math.sin(this.life[i] * 7 + i) * this.spin[i] * dt; this.vel[j + 2] += Math.cos(this.life[i] * 6 + i) * this.spin[i] * dt; }
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      if (this.pos[j + 1] < 0.02 && this.grav[i] > 0) { this.pos[j + 1] = 0.02; this.vel[j + 1] *= -0.3; this.vel[j] *= 0.6; this.vel[j + 2] *= 0.6; }
      for (let c = 0; c < 3; c++) this.col[j + c] = this.c0[j + c] + (this.c1[j + c] - this.c0[j + c]) * k;
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * k;
      this.alpha[i] = this.a0[i] * (k < 0.1 ? k / 0.1 : 1 - (k - 0.1) / 0.9);
    }
    const a = this.points.geometry.attributes; a.position.needsUpdate = a.color.needsUpdate = a.size.needsUpdate = a.alpha.needsUpdate = a.shape.needsUpdate = true;
  }
  clear() { this.max.fill(0); this.alpha.fill(0); this.size.fill(0); }
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rnd = (a, b) => a + Math.random() * (b - a);
const sphere = (s) => new THREE.Vector3().randomDirection().multiplyScalar(s);
const col = c => new THREE.Color(c);
const RAINBOW = ['#ff4d6d', '#ffd23f', '#4dabf7', '#69db7c', '#b197fc', '#ff922b'].map(col);

export const VFX_TYPES = {
  fire: 'Foc', smoke: 'Fum', explosion: 'Explozie', sparkles: 'Sclipici', magic: 'Magie', confetti: 'Confetti',
  fireworks: 'Artificii', hearts: 'Inimioare', dust: 'Praf', bubbles: 'Baloane de săpun', lightning: 'Fulger', vanish: 'Bombă de fum (dispare)',
};

export class VFX {
  constructor(scene) {
    this.scene = scene;
    this.add = new Pool(scene, 9000, true);
    this.norm = new Pool(scene, 6000, false);
    this.emitters = []; this.timers = []; this.lights = []; this.wind = 0; this.onEvent = null;
  }
  setScale(h) { this.add.mat.uniforms.scale.value = this.norm.mat.uniforms.scale.value = h * 0.45; }

  // emițător continuu (foc, fum…) – `at` poate fi Vector3 sau funcție care întoarce poziția
  start(type, at, duration = Infinity, id) {
    const e = { type, at, t: 0, duration, acc: 0, id }; this.emitters.push(e); return e;
  }
  stop(id) { this.emitters = this.emitters.filter(e => e.id !== id); }
  clear() { this.emitters = this.emitters.filter(e => e.id && String(e.id).startsWith('obj')); this.timers = []; this.add.clear(); this.norm.clear(); }

  later(sec, fn) { this.timers.push({ t: sec, fn }); }

  flashLight(p, color, power, dur) {
    const L = new THREE.PointLight(color, power, 25, 1.5); L.position.copy(p); this.scene.add(L);
    this.lights.push({ L, t: 0, dur, power });
  }

  // origine întâi, apoi explozia (ordinea contează)
  play(type, origin) {
    const p = origin.clone();
    switch (type) {
      case 'explosion': {
        const c = p.clone(); c.y += 0.6;
        for (let i = 0; i < 260; i++) this.add.emit(c, sphere(rnd(2, 11)), { life: rnd(0.4, 1.1), s0: rnd(1.5, 3), s1: 0.5, c0: col('#fff3b0'), c1: col('#ff3d00'), drag: 3, g: -1 });
        for (let i = 0; i < 90; i++) this.norm.emit(c.clone().add(sphere(0.6)), sphere(rnd(1, 4)).add(V(0, 2, 0)), { life: rnd(1.5, 3), s0: 2, s1: 6, c0: col('#3a3a3a'), c1: col('#888888'), a: 0.75, drag: 1.8, g: -0.6 });
        for (let i = 0; i < 70; i++) this.add.emit(c, sphere(rnd(6, 14)).add(V(0, 4, 0)), { life: rnd(0.8, 1.6), s0: 0.35, s1: 0.1, c0: col('#ffd166'), c1: col('#ff6b00'), g: 12, drag: 0.5 });
        this.flashLight(c, 0xffaa55, 60, 0.6); this.onEvent?.('shake', 0.6); this.onEvent?.('sfx', 'explosion'); break;
      }
      case 'confetti':
        for (let i = 0; i < 260; i++) { const c = RAINBOW[i % RAINBOW.length]; this.norm.emit(p.clone().add(V(0, 1.2, 0)), V(rnd(-4, 4), rnd(6, 12), rnd(-4, 4)), { life: rnd(2.5, 4.5), s0: 0.45, c0: c, shape: 1, g: 6, drag: 2.2, wobble: 3 }); }
        this.onEvent?.('sfx', 'pop'); break;
      case 'fireworks':
        for (let k = 0; k < 6; k++) this.later(k * 0.55, () => {
          const at = p.clone().add(V(rnd(-8, 8), rnd(10, 17), rnd(-12, -4))), c = RAINBOW[Math.floor(Math.random() * RAINBOW.length)];
          for (let i = 0; i < 160; i++) this.add.emit(at, sphere(rnd(5, 7)), { life: rnd(1.2, 2.0), s0: 1.2, s1: 0.2, c0: col('#ffffff'), c1: c, g: 3, drag: 1.2 });
          this.flashLight(at, c, 40, 0.5); this.onEvent?.('sfx', 'firework');
        }); break;
      case 'dust':
        for (let i = 0; i < 70; i++) { const a = Math.random() * 6.28; this.norm.emit(p.clone().add(V(Math.cos(a) * 0.3, 0.1, Math.sin(a) * 0.3)), V(Math.cos(a) * rnd(1, 3), rnd(0.3, 1.2), Math.sin(a) * rnd(1, 3)), { life: rnd(0.8, 1.6), s0: 1, s1: 3, c0: col('#c9a57a'), a: 0.6, drag: 2 }); }
        this.onEvent?.('sfx', 'whoosh'); break;
      case 'lightning': this.onEvent?.('lightning'); break;
      default: this.start(type, p, type === 'fire' || type === 'smoke' ? 8 : 3.5);
    }
  }

  spawn(e, p, dt) {
    const n = (rate) => { e.acc += rate * dt; const k = Math.floor(e.acc); e.acc -= k; return k; };
    switch (e.type) {
      case 'fire':
        for (let i = n(140); i--;) this.add.emit(p.clone().add(V(rnd(-0.3, 0.3), 0.1, rnd(-0.3, 0.3))), V(rnd(-0.3, 0.3), rnd(1.5, 3), rnd(-0.3, 0.3)), { life: rnd(0.5, 1.0), s0: rnd(2.2, 3.2), s1: 0.4, c0: col('#ffcf5a'), c1: col('#d62000'), drag: 1 });
        for (let i = n(10); i--;) this.norm.emit(p.clone().add(V(0, 1.2, 0)), V(rnd(-0.3, 0.3), rnd(1, 1.8), rnd(-0.3, 0.3)), { life: rnd(2, 3.5), s0: 1.5, s1: 5, c0: col('#333'), c1: col('#777'), a: 0.35 });
        if (Math.random() < dt * 6) this.add.emit(p.clone().add(V(0, 0.3, 0)), V(rnd(-1, 1), rnd(2, 5), rnd(-1, 1)), { life: 1.2, s0: 0.3, c0: col('#ffd166'), c1: col('#ff4000'), g: 1 });
        break;
      case 'smoke':
        for (let i = n(30); i--;) this.norm.emit(p.clone().add(V(rnd(-0.4, 0.4), 0.2, rnd(-0.4, 0.4))), V(rnd(-0.3, 0.3), rnd(0.8, 1.6), rnd(-0.3, 0.3)), { life: rnd(3, 5), s0: 2, s1: 7, c0: col('#5b5b63'), c1: col('#a5a5ad'), a: 0.5, drag: 0.3 });
        break;
      case 'sparkles':
        for (let i = n(60); i--;) this.add.emit(p.clone().add(V(rnd(-1.2, 1.2), rnd(0.2, 2.6), rnd(-1.2, 1.2))), V(0, rnd(0, 0.4), 0), { life: rnd(0.4, 1), s0: rnd(0.6, 1.3), s1: 0, c0: col(Math.random() < 0.5 ? '#fff6c2' : '#ffffff'), c1: col('#ffd23f') });
        break;
      case 'magic': {
        for (let i = n(120); i--;) { const a = e.t * 6 + Math.random() * 6.28, r = 0.9 + Math.random() * 0.3;
          this.add.emit(p.clone().add(V(Math.cos(a) * r, rnd(0, 0.3) + e.t * 0.6 % 2.5, Math.sin(a) * r)), V(-Math.sin(a) * 1.5, rnd(0.8, 2), Math.cos(a) * 1.5), { life: rnd(0.6, 1.2), s0: 1.1, s1: 0, c0: col(Math.random() < 0.5 ? '#b197fc' : '#5ad1c4'), c1: col('#ffffff') }); }
        break; }
      case 'hearts':
        for (let i = n(10); i--;) this.norm.emit(p.clone().add(V(rnd(-0.8, 0.8), rnd(1.2, 2.4), rnd(-0.3, 0.6))), V(rnd(-0.3, 0.3), rnd(0.6, 1.2), 0), { life: rnd(1.5, 2.5), s0: rnd(1.5, 2.4), s1: 2.6, c0: col('#ff4d6d'), c1: col('#ff8fab'), shape: 2, wobble: 1.5 });
        break;
      case 'bubbles':
        for (let i = n(14); i--;) this.add.emit(p.clone().add(V(rnd(-0.6, 0.6), rnd(1, 2), rnd(-0.6, 0.6))), V(rnd(-0.4, 0.4), rnd(0.4, 1), rnd(-0.4, 0.4)), { life: rnd(2, 4), s0: rnd(1, 2.2), c0: col('#a5e4ff'), c1: col('#ffd6f5'), a: 0.5, wobble: 1.2 });
        break;
    }
  }

  update(dt) {
    this.timers = this.timers.filter(t => { t.t -= dt; if (t.t <= 0) { t.fn(); return false; } return true; });
    const p = new THREE.Vector3();
    this.emitters = this.emitters.filter(e => {
      e.t += dt; if (e.t > e.duration) return false;
      if (typeof e.at === 'function') { const r = e.at(); if (!r) return false; p.copy(r); } else p.copy(e.at);
      this.spawn(e, p, dt); return true;
    });
    this.lights = this.lights.filter(l => { l.t += dt; l.L.intensity = l.power * Math.max(0, 1 - l.t / l.dur); if (l.t >= l.dur) { this.scene.remove(l.L); return false; } return true; });
    this.add.update(dt, this.wind); this.norm.update(dt, this.wind);
  }
}
