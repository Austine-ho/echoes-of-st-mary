// 白衣飄浮靈體：Verlet 布料模擬（長袍＋袖子＋兜帽）包覆「不存在的人形」碰撞體，
// 半透明＋冷白邊緣光，消散時以噪聲溶解並噴出黑霧粒子
import * as THREE from 'three';
import { hauntTex, HAUNT_STYLE } from './HauntArt.js';

class TubeCloth {
  constructor(rings, rows, ringFn, pinTop, opts = {}) {
    this.R = rings; this.H = rows; this.n = rings * rows;
    this.p = new Float32Array(this.n * 3); this.o = new Float32Array(this.n * 3); this.pin = new Uint8Array(this.n);
    this.rest = new Float32Array(this.n * 3);
    for (let j = 0; j < rows; j++) for (let i = 0; i < rings; i++) {
      const k = j * rings + i, [x, y, z] = ringFn(i / rings, j / (rows - 1));
      this.rest.set([x, y, z], k * 3);
      if (j === 0 && pinTop) this.pin[k] = 1;
      if (opts.pinBottom && j === rows - 1) this.pin[k] = 1;
    }
    this.p.set(this.rest); this.o.set(this.rest);
    const c = []; const add = (a, b) => { const dx = this.rest[a * 3] - this.rest[b * 3], dy = this.rest[a * 3 + 1] - this.rest[b * 3 + 1], dz = this.rest[a * 3 + 2] - this.rest[b * 3 + 2]; c.push(a, b, Math.hypot(dx, dy, dz)); };
    for (let j = 0; j < rows; j++) for (let i = 0; i < rings; i++) {
      const k = j * rings + i, r = j * rings + ((i + 1) % rings);
      add(k, r);
      if (j < rows - 1) { add(k, k + rings); add(k, r + rings); }
      if (j < rows - 2) add(k, k + rings * 2); // 抗彎
    }
    this.c = new Float32Array(c);
    // 幾何
    const geo = (this.geo = new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    const uv = new Float32Array(this.n * 2), idx = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < rings; i++) { uv[(j * rings + i) * 2] = i / rings; uv[(j * rings + i) * 2 + 1] = 1 - j / (rows - 1); }
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < rings; i++) {
      const a = j * rings + i, b = j * rings + ((i + 1) % rings), c2 = a + rings, d = b + rings;
      idx.push(a, c2, b, b, c2, d);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
  }
  reset() { this.p.set(this.rest); this.o.set(this.rest); }
  step(dt, t, wind, collide) {
    const p = this.p, o = this.o, g = -2.2 * dt * dt;
    for (let k = 0; k < this.n; k++) {
      if (this.pin[k]) continue;
      const i3 = k * 3, x = p[i3], y = p[i3 + 1], z = p[i3 + 2];
      // 無風室內的極緩慢飄動：低頻噪聲
      const w = wind * dt * dt;
      const fx = Math.sin(t * 0.7 + y * 3.1 + z * 2) * 0.9 + Math.sin(t * 1.9 + y * 7) * 0.35;
      const fz = Math.cos(t * 0.55 + y * 2.7 + x * 2) * 0.9 + Math.sin(t * 1.3 + x * 5) * 0.3;
      const fy = Math.sin(t * 0.9 + x * 4 + z * 4) * 0.4;
      p[i3] = x + (x - o[i3]) * 0.985 + fx * w;
      p[i3 + 1] = y + (y - o[i3 + 1]) * 0.985 + g + fy * w;
      p[i3 + 2] = z + (z - o[i3 + 2]) * 0.985 + fz * w;
      o[i3] = x; o[i3 + 1] = y; o[i3 + 2] = z;
    }
    const c = this.c;
    for (let it = 0; it < 4; it++) {
      for (let q = 0; q < c.length; q += 3) {
        const a = c[q] * 3, b = c[q + 1] * 3, L = c[q + 2];
        const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = (d - L) / d;
        const pa = this.pin[c[q]], pb = this.pin[c[q + 1]];
        const wa = pa ? 0 : pb ? 1 : 0.5, wb = pb ? 0 : pa ? 1 : 0.5;
        p[a] += dx * diff * wa; p[a + 1] += dy * diff * wa; p[a + 2] += dz * diff * wa;
        p[b] -= dx * diff * wb; p[b + 1] -= dy * diff * wb; p[b + 2] -= dz * diff * wb;
      }
      if (collide) for (let k = 0; k < this.n; k++) if (!this.pin[k]) collide(p, k * 3);
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

function clothTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#ecebe4'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * S, y = Math.random() * S, r = 4 + Math.random() * 28;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${120 + Math.random() * 40},${110 + Math.random() * 30},${80},${0.15 + Math.random() * 0.2})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  // 下襬髒污
  const lg = g.createLinearGradient(0, S, 0, S * 0.6); lg.addColorStop(0, 'rgba(70,60,45,0.45)'); lg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lg; g.fillRect(0, 0, S, S);
  // 布紋
  g.globalAlpha = 0.06; g.fillStyle = '#000'; for (let y = 0; y < S; y += 2) g.fillRect(0, y, S, 1);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export class GhostClothEntity {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.uniforms = { uDissolve: { value: 0 }, uTime: { value: 0 }, uRim: { value: 1 } };
    const mat = (this.mat = new THREE.MeshStandardMaterial({ map: hauntTex(HAUNT_STYLE.cloth, clothTexture, { repeat: true }), color: HAUNT_STYLE.clothColor, roughness: 0.6, metalness: 0, transparent: true, opacity: 0.74, side: THREE.DoubleSide, depthWrite: false, emissive: 0x1b2430, emissiveIntensity: 0.6 }));
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed,1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float uDissolve; uniform float uTime; uniform float uRim; varying vec3 vWPos;
float h3(vec3 p){p=fract(p*0.3183+.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
float dn = n3(vWPos*7.0 + vec3(0.0, uTime*0.6, 0.0))*0.65 + n3(vWPos*19.0)*0.35;
float dthr = uDissolve*1.15 - 0.05 + (vWPos.y - 0.0)*0.0;
if (dn < dthr) discard;
float burn = 1.0 - smoothstep(0.0, 0.08, dn - dthr);
#ifdef USE_MAP
if (vMapUv.y < 0.03 + 0.09 * n3(vWPos*vec3(9.0,2.0,9.0))) discard; // 破碎下襬
#endif`)
        .replace('#include <opaque_fragment>', `vec3 Vd = normalize(cameraPosition - vWPos);
float fres = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.5);
outgoingLight += vec3(${HAUNT_STYLE.rim.join(',')}) * fres * 1.4 * uRim;
outgoingLight = mix(outgoingLight, vec3(0.02,0.02,0.03), burn * step(0.001, uDissolve));
diffuseColor.a *= (0.45 + 0.55 * fres) * (1.0 - burn*0.3);
#include <opaque_fragment>`);
    };
    // 人形碰撞：脖子、胸、腰、腿（衣服裡「沒有人」，但保持人形輪廓）
    const body = [[1.44, 0.17], [1.25, 0.17], [1.05, 0.14], [0.85, 0.16], [0.6, 0.15], [0.3, 0.12]];
    const radAt = (y) => { if (y > 1.42) return 0.06; for (let i = 0; i < body.length - 1; i++) if (y <= body[i][0] && y >= body[i + 1][0]) { const t = (y - body[i + 1][0]) / (body[i][0] - body[i + 1][0]); return body[i + 1][1] + (body[i][1] - body[i + 1][1]) * t; } return 0.13; };
    this.collide = (p, i) => {
      const y = p[i + 1], r = radAt(y) * 1.05, x = p[i], z = p[i + 2] * 1.4, d = Math.hypot(x, z);
      if (d < r && d > 1e-5) { p[i] = (x / d) * r; p[i + 2] = ((z / d) * r) / 1.4; }
    };
    // 長袍：頂部固定在肩線橢圓
    // 空蕩的長袍：頂部固定在一圈「看不見的肩膀與領口」上，沒有頭
    this.robe = new TubeCloth(26, 30, (u, v) => {
      const a = u * Math.PI * 2, y = 1.48 - v * 1.42;
      const sh = Math.pow(Math.abs(Math.cos(a)), 0.6); // 肩寬
      const rx = (0.08 + 0.15 * sh) * (1 - v) + (0.3 + 0.04 * Math.sin(a * 5)) * v + (v < 0.12 ? 0.05 * sh * (v / 0.12) : 0.05 * sh);
      const rz = 0.09 * (1 - v) + 0.24 * v;
      return [Math.cos(a) * rx, y - (v === 0 ? Math.abs(Math.cos(a)) * 0.06 : 0), Math.sin(a) * rz];
    }, true);
    this.sleeves = [-1, 1].map((s) => new TubeCloth(10, 16, (u, v) => {
      const a = u * Math.PI * 2, r = 0.065 + v * 0.06;
      return [s * (0.25 + v * 0.07) + Math.cos(a) * r * 0.7, 1.42 - v * 0.78, Math.sin(a) * r];
    }, true));
    this.cloths = [this.robe, ...this.sleeves];
    for (const c of this.cloths) { const m = new THREE.Mesh(c.geo, mat); m.frustumCulled = false; m.renderOrder = 5; this.group.add(m); }
    // 黑霧粒子
    const N = 420;
    this.mist = { N, pos: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N) };
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(this.mist.pos, 3)); mg.setAttribute('life', new THREE.BufferAttribute(this.mist.life, 1));
    this.mistMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: `attribute float life; varying float vL; void main(){ vL=life; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=(18.0+40.0*(1.0-life))*(1.0/-mv.z); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vL; void main(){ vec2 q=gl_PointCoord-0.5; float r=length(q); if(r>0.5||vL<=0.0) discard; float a=smoothstep(0.5,0.0,r)*vL*0.55; gl_FragColor=vec4(vec3(0.015,0.015,0.02),a); }`,
    });
    this.mistPts = new THREE.Points(mg, this.mistMat); this.mistPts.frustumCulled = false; this.mistPts.visible = false;
    scene.add(this.mistPts);
    this.state = 'hidden'; this.t = 0; this.wind = 1.0;
  }

  get position() { return this.group.position; }

  show(pos, yaw = 0, hover = 0.3) {
    this.group.position.copy(pos); this.baseY = pos.y; this.hover = hover;
    this.group.rotation.y = yaw; this.group.visible = true;
    this.uniforms.uDissolve.value = 0; this.state = 'idle'; this.t = 0;
    this.cloths.forEach((c) => c.reset());
    // 預跑讓布料自然垂下
    for (let i = 0; i < 60; i++) this.cloths.forEach((c) => c.step(1 / 60, i / 60, this.wind, this.collide));
  }
  hide() { this.group.visible = false; this.state = 'hidden'; }

  /** 化作黑霧消散 */
  dissolve(dur = 1.0) {
    if (this.state === 'dissolving' || this.state === 'hidden') return;
    this.state = 'dissolving'; this.dt = 0; this.ddur = dur;
    const m = this.mist, wp = new THREE.Vector3();
    this.group.updateMatrixWorld();
    for (let i = 0; i < m.N; i++) {
      const c = this.cloths[i % this.cloths.length], k = Math.floor(Math.random() * c.n) * 3;
      wp.set(c.p[k], c.p[k + 1], c.p[k + 2]).applyMatrix4(this.group.matrixWorld);
      m.pos.set([wp.x, wp.y, wp.z], i * 3);
      const dir = wp.clone().sub(this.group.position); dir.y = 0; dir.normalize();
      m.vel.set([dir.x * (0.6 + Math.random() * 1.6) + (Math.random() - 0.5), 0.2 + Math.random() * 0.9, dir.z * (0.6 + Math.random() * 1.6) + (Math.random() - 0.5)], i * 3);
      m.life[i] = 0.6 + Math.random() * 0.4;
    }
    this.mistPts.visible = true;
  }
  /** 緩慢退入陰影 */
  retreat(dir) { if (this.state !== 'idle') return; this.state = 'retreat'; this.rdir = dir.clone().setY(0).normalize(); this.dt = 0; }

  update(dt, t) {
    // 黑霧
    if (this.mistPts.visible) {
      const m = this.mist; let alive = 0;
      for (let i = 0; i < m.N; i++) {
        if (m.life[i] <= 0) continue; alive++;
        m.life[i] -= dt * 0.55;
        m.vel[i * 3] *= 0.97; m.vel[i * 3 + 2] *= 0.97; m.vel[i * 3 + 1] += dt * 0.15;
        m.pos[i * 3] += m.vel[i * 3] * dt; m.pos[i * 3 + 1] += m.vel[i * 3 + 1] * dt; m.pos[i * 3 + 2] += m.vel[i * 3 + 2] * dt;
      }
      this.mistPts.geometry.attributes.position.needsUpdate = true; this.mistPts.geometry.attributes.life.needsUpdate = true;
      if (!alive) this.mistPts.visible = false;
    }
    if (this.state === 'hidden') return;
    this.t += dt; this.uniforms.uTime.value = t;
    const sdt = Math.min(dt, 1 / 30);
    this.cloths.forEach((c) => c.step(sdt, t, this.wind, this.collide));
    this.group.position.y = this.baseY + Math.sin(t * 0.8) * 0.03;
    if (this.state === 'dissolving') {
      this.dt += dt; const u = Math.min(1, this.dt / this.ddur);
      this.uniforms.uDissolve.value = u;
      if (u >= 1) this.hide();
    } else if (this.state === 'retreat') {
      this.dt += dt;
      this.group.position.addScaledVector(this.rdir, dt * 0.5);
      this.mat.opacity = Math.max(0, 0.86 - this.dt * 0.35);
      if (this.dt > 2.6) { this.mat.opacity = 0.86; this.hide(); }
    }
  }
}
