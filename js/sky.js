// Cer, soare, lună, stele, nori și lumini. Ora 0–24 controlează elevația soarelui.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function softTexture(size = 128, inner = 'rgba(255,255,255,1)') {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function cloudTexture() {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const x = s * (0.25 + Math.random() * 0.5), y = s * (0.4 + Math.random() * 0.25), r = s * (0.12 + Math.random() * 0.16);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class SkySystem {
  constructor(scene, renderer) {
    this.scene = scene; this.renderer = renderer;
    this.time = 12; this.azimuth = 180; this.autoCycle = false; this.cycleSpeed = 1;
    this.overcast = 0; this.cloudCover = 0.3; this.wind = 0.2; this.flash = 0;
    this.visible = true; this.tint = null;

    this.sky = new Sky(); this.sky.scale.setScalar(900); scene.add(this.sky);
    const u = this.sky.material.uniforms;
    u.turbidity.value = 6; u.rayleigh.value = 1.6; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;

    this.sunDir = new THREE.Vector3();
    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -25; sc.right = 25; sc.top = 25; sc.bottom = -25; sc.near = 1; sc.far = 150;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03;
    scene.add(this.sun, this.sun.target);

    this.hemi = new THREE.HemisphereLight(0xbfd9ff, 0x5a4a32, 1.0); scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.15); scene.add(this.ambient);
    this.flashLight = new THREE.DirectionalLight(0xdfe8ff, 0); this.flashLight.position.set(-20, 50, 10); scene.add(this.flashLight);

    // stele
    const n = 2500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3().randomDirection(); v.y = Math.abs(v.y) * 0.95 + 0.05; v.normalize().multiplyScalar(700);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
    scene.add(this.stars);

    // lună
    this.moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(128, 'rgba(250,248,235,1)'), color: 0xfffbe8, transparent: true, depthWrite: false, fog: false }));
    this.moon.scale.setScalar(60); scene.add(this.moon);
    this.moonLight = new THREE.DirectionalLight(0x9fb4ff, 0); scene.add(this.moonLight);

    // nori
    this.cloudTex = cloudTexture();
    this.clouds = new THREE.Group(); scene.add(this.clouds);
    for (let i = 0; i < 40; i++) {
      const m = new THREE.SpriteMaterial({ map: this.cloudTex, transparent: true, depthWrite: false, opacity: 0, fog: false });
      const s = new THREE.Sprite(m);
      const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 260;
      s.position.set(Math.cos(a) * r, 45 + Math.random() * 50, Math.sin(a) * r);
      const k = 50 + Math.random() * 70; s.scale.set(k, k * 0.5, 1);
      s.userData.rank = Math.random();
      this.clouds.add(s);
    }
  }

  get sunElevation() { return Math.sin(((this.time - 6) / 12) * Math.PI) * 68; } // grade
  get daylight() { return smooth(-6, 10, this.sunElevation); } // 0 noapte … 1 zi

  setVisible(v) { this.visible = v; this.sky.visible = v; this.clouds.visible = v; }

  update(dt, focus) {
    if (this.autoCycle) this.time = (this.time + dt * this.cycleSpeed * 0.25) % 24;
    const elev = this.sunElevation, day = this.daylight, oc = this.overcast;
    const phi = THREE.MathUtils.degToRad(90 - elev), theta = THREE.MathUtils.degToRad(this.azimuth);
    this.sunDir.setFromSphericalCoords(1, phi, theta);
    const u = this.sky.material.uniforms;
    u.sunPosition.value.copy(this.sunDir);
    u.turbidity.value = 4 + oc * 14; u.rayleigh.value = 1.2 + (1 - day) * 1.5 + oc * 1.5;

    // soarele urmează personajul ca umbrele să rămână clare
    const f = focus || new THREE.Vector3();
    this.sun.target.position.copy(f);
    this.sun.position.copy(f).addScaledVector(this.sunDir, 60);
    const low = smooth(0, 25, elev); // apus portocaliu
    this.sun.color.setRGB(1, 0.62 + 0.38 * low, 0.38 + 0.6 * low);
    this.sun.intensity = 3.2 * smooth(-2, 6, elev) * (1 - oc * 0.85);
    this.sun.castShadow = this.sun.intensity > 0.05;

    const moonDir = this.sunDir.clone().negate(); moonDir.y = Math.max(0.25, moonDir.y);
    moonDir.normalize();
    this.moon.position.copy(moonDir).multiplyScalar(600);
    this.moon.material.opacity = (1 - day) * (1 - oc * 0.9);
    this.moonLight.position.copy(f).addScaledVector(moonDir, 60); this.moonLight.target = this.sun.target;
    this.moonLight.intensity = 1.3 * (1 - day) * (1 - oc * 0.5);

    this.hemi.intensity = 0.7 + 0.6 * day;
    this.hemi.color.setHSL(0.6, 0.55 - oc * 0.4, 0.5 + 0.3 * day);
    this.hemi.groundColor.setHSL(0.1, 0.3, 0.12 + 0.2 * day);
    this.ambient.intensity = 0.25 + 0.1 * day + oc * 0.3 * day;
    this.stars.material.opacity = (1 - smooth(-8, 3, elev)) * (1 - oc);
    this.stars.rotation.y += dt * 0.004;

    // fulger
    this.flash = Math.max(0, this.flash - dt * 3.5);
    this.flashLight.intensity = this.flash * 8;

    // nori
    const cover = clamp(this.cloudCover + oc * 0.7, 0, 1);
    const shade = (0.25 + 0.75 * day) * (1 - oc * 0.6);
    this.clouds.children.forEach(s => {
      const target = s.userData.rank < cover ? (0.55 + 0.4 * cover) : 0;
      s.material.opacity += (target - s.material.opacity) * Math.min(1, dt * 1.5);
      s.material.color.setRGB(shade + this.flash * 0.6, shade + this.flash * 0.6, shade * 1.04 + this.flash * 0.6);
      if (this.tint) s.material.color.lerp(this.tint, 0.25);
      s.position.x += dt * (1 + this.wind * 12);
      if (s.position.x > 320) s.position.x = -320;
    });

    // expunere: noaptea e mai întunecată dar lizibilă
    this.renderer.toneMappingExposure = (0.38 + 0.32 * day) * (1 - oc * 0.25) + this.flash * 0.6;
    return { day, elev, oc };
  }

  strike() { this.flash = 1; }
}
