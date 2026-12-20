// Vreme: senin, înnorat, ploaie, ninsoare, furtună (fulgere + tunete), ceață. Particulele urmează camera.
import * as THREE from 'three';

export const WEATHER = { clear: 'Senin', cloudy: 'Înnorat', rain: 'Ploaie', snow: 'Ninsoare', storm: 'Furtună', fog: 'Ceață' };

function flake() {
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
}

export class Weather {
  constructor(scene) {
    this.type = 'clear'; this.intensity = 0.6; this.wind = 0.2; this.fogExtra = 0; this.nextStrike = 3; this.onStrike = null;
    this.box = new THREE.Vector3(50, 28, 50);
    const R = 7000; this.rainN = R;
    const rp = new Float32Array(R * 6); this.rainSpeed = new Float32Array(R);
    for (let i = 0; i < R; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 28, z = (Math.random() - 0.5) * 50; rp.set([x, y, z, x, y - 0.5, z], i * 6); this.rainSpeed[i] = 18 + Math.random() * 8; }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaec8e8, transparent: true, opacity: 0.55, depthWrite: false }));
    this.rain.frustumCulled = false; this.rain.visible = false; scene.add(this.rain);

    const N = 6000; this.snowN = N; const sp = new Float32Array(N * 3); this.snowPhase = new Float32Array(N);
    for (let i = 0; i < N; i++) { sp.set([(Math.random() - 0.5) * 50, Math.random() * 28, (Math.random() - 0.5) * 50], i * 3); this.snowPhase[i] = Math.random() * 6.28; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ size: 0.16, map: flake(), transparent: true, depthWrite: false, color: 0xffffff }));
    this.snow.frustumCulled = false; this.snow.visible = false; scene.add(this.snow);
    this.center = new THREE.Vector3();
  }

  set(type, intensity) { if (WEATHER[type]) this.type = type; if (intensity != null) this.intensity = intensity; }

  // întoarce cât de „acoperit” e cerul și câtă ceață adaugă vremea
  get overcast() { const i = this.intensity; return { clear: 0, cloudy: 0.55 * (0.5 + i * 0.5), rain: 0.6 + i * 0.3, snow: 0.45 + i * 0.3, storm: 0.85 + i * 0.15, fog: 0.4 }[this.type]; }
  get fogAdd() { const i = this.intensity; return { clear: 0, cloudy: 0.003, rain: 0.008 * i, snow: 0.012 * i, storm: 0.012 * i, fog: 0.02 + 0.06 * i }[this.type]; }

  update(dt, camPos, enabled = true) {
    const raining = enabled && (this.type === 'rain' || this.type === 'storm'), snowing = enabled && this.type === 'snow';
    this.rain.visible = raining; this.snow.visible = snowing;
    this.center.lerp(camPos, 1); const cx = this.center.x, cz = this.center.z, hx = this.box.x / 2, hz = this.box.z / 2;
    const wind = this.wind * 8 + (this.type === 'storm' ? 6 : 0);
    if (raining) {
      const n = Math.floor(this.rainN * Math.min(1, this.intensity * (this.type === 'storm' ? 1.3 : 1)));
      this.rain.geometry.setDrawRange(0, n * 2);
      const p = this.rain.geometry.attributes.position.array, slant = wind * 0.03;
      for (let i = 0; i < n; i++) {
        const j = i * 6; let x = p[j], y = p[j + 1], z = p[j + 2];
        y -= this.rainSpeed[i] * dt; x += wind * dt;
        if (y < 0) { y = 22 + Math.random() * 6; x = cx + (Math.random() - 0.5) * 2 * hx; z = cz + (Math.random() - 0.5) * 2 * hz; }
        if (x - cx > hx) x -= 2 * hx; if (x - cx < -hx) x += 2 * hx; if (z - cz > hz) z -= 2 * hz; if (z - cz < -hz) z += 2 * hz;
        p[j] = x; p[j + 1] = y; p[j + 2] = z; p[j + 3] = x - slant * 2; p[j + 4] = y - 0.55; p[j + 5] = z;
      }
      this.rain.geometry.attributes.position.needsUpdate = true;
    }
    if (snowing) {
      const n = Math.floor(this.snowN * Math.min(1, this.intensity)); this.snow.geometry.setDrawRange(0, n);
      const p = this.snow.geometry.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const j = i * 3; this.snowPhase[i] += dt;
        p[j] += (Math.sin(this.snowPhase[i] * 1.3) * 0.6 + wind * 0.4) * dt; p[j + 1] -= (1.2 + (i % 7) * 0.12) * dt; p[j + 2] += Math.cos(this.snowPhase[i]) * 0.5 * dt;
        if (p[j + 1] < 0) { p[j + 1] = 26; p[j] = cx + (Math.random() - 0.5) * 2 * hx; p[j + 2] = cz + (Math.random() - 0.5) * 2 * hz; }
        if (p[j] - cx > hx) p[j] -= 2 * hx; if (p[j] - cx < -hx) p[j] += 2 * hx; if (p[j + 2] - cz > hz) p[j + 2] -= 2 * hz; if (p[j + 2] - cz < -hz) p[j + 2] += 2 * hz;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    if (enabled && this.type === 'storm') {
      this.nextStrike -= dt;
      if (this.nextStrike < 0) { this.nextStrike = 2.5 + Math.random() * 6 * (1.2 - this.intensity); this.onStrike?.(); }
    }
  }
}
