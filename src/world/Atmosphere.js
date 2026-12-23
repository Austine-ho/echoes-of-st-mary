// 氛圍：窗縫月光體積光束＋地面光斑、積水地面、閃爍日光燈光源池（固定 3 盞避免 shader 重編）
import * as THREE from 'three';
import { FH } from './BuildKit.js';

const beamVS = `varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vW=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }`;
const beamFS = `uniform float uTime; uniform vec3 uColor; uniform float uStr; varying vec2 vUv; varying vec3 vW;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  float edge = smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x);
  float along = smoothstep(0.0,0.08,vUv.y)*pow(1.0-vUv.y,1.4);
  float slats = 0.55 + 0.45*smoothstep(0.35,0.6, sin(vUv.x*31.0 + 1.7));
  float dust = 0.7 + 0.3*n(vec2(vW.x*3.0+uTime*0.15, vW.y*3.0 - uTime*0.1));
  float a = edge*along*slats*dust*uStr;
  gl_FragColor = vec4(uColor*a, a);
}`;

function patchTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.55)';
  for (let i = 0; i < 5; i++) g.fillRect(0, 14 + i * 24, 128, 7);
  const t = new THREE.CanvasTexture(c); return t;
}

function rippleNormal() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const img = g.createImageData(S, S); const hgt = new Float32Array(S * S);
  for (let k = 0; k < 40; k++) {
    const cx = Math.random() * S, cy = Math.random() * S, f = 0.15 + Math.random() * 0.3, amp = 0.3 + Math.random();
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let dx = Math.abs(x - cx), dy = Math.abs(y - cy); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy);
      const r = Math.hypot(dx, dy); hgt[y * S + x] += Math.sin(r * f) * amp * Math.exp(-r * 0.02);
    }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const hx = hgt[y * S + ((x + 1) % S)] - hgt[y * S + ((x - 1 + S) % S)], hy = hgt[((y + 1) % S) * S + x] - hgt[((y - 1 + S) % S) * S + x];
    const n = new THREE.Vector3(-hx, -hy, 4).normalize(), i = (y * S + x) * 4;
    img.data[i] = (n.x * 0.5 + 0.5) * 255; img.data[i + 1] = (n.y * 0.5 + 0.5) * 255; img.data[i + 2] = (n.z * 0.5 + 0.5) * 255; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export class Atmosphere {
  constructor(game, anchors) {
    this.g = game; this.anchors = anchors;
    const groups = game.groups;
    // 月光
    this.beamMat = new THREE.ShaderMaterial({ vertexShader: beamVS, fragmentShader: beamFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0.55, 0.68, 0.95) }, uStr: { value: 0.16 } } });
    const patchMat = new THREE.MeshBasicMaterial({ map: patchTexture(), color: new THREE.Color(0.16, 0.22, 0.34), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3 });
    for (const m of anchors.moon) {
      const y0 = m.floor * FH, len = 3.4, drop = 1.7;
      // 斜向光束：從窗戶 (y≈1.9) 向室內與地面
      const geo = new THREE.PlaneGeometry(m.w, len, 1, 1);
      const beam = new THREE.Mesh(geo, this.beamMat);
      beam.position.set(m.x, y0 + 1.9 - drop / 2, m.z + m.dirZ * len * 0.45);
      beam.rotation.x = m.dirZ > 0 ? -Math.PI / 2 + Math.atan2(drop, len) : Math.PI / 2 - Math.atan2(drop, len);
      if (m.dirZ < 0) beam.rotation.y = Math.PI;
      // uv.y 0 位於窗邊
      const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, m.dirZ > 0 ? 1 - uv.getY(i) : 1 - uv.getY(i));
      beam.renderOrder = 8; beam.frustumCulled = true;
      groups[m.floor].add(beam);
      const v = beam.clone(); v.rotation.z = Math.PI / 2; v.scale.set(0.5 / m.w * 1.2, 1, 1); // 交叉片提高立體感
      groups[m.floor].add(v);
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(m.w * 1.3, 2.2), patchMat);
      patch.rotation.x = -Math.PI / 2; patch.position.set(m.x, y0 + 0.012, m.z + m.dirZ * 2.6);
      groups[m.floor].add(patch);
    }
    // 積水
    const nrm = rippleNormal();
    this.waterMat = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0c, roughness: 0.09, metalness: 0.0, transparent: true, opacity: 0.8, normalMap: nrm, normalScale: new THREE.Vector2(0.03, 0.03), envMapIntensity: 1.6, specularIntensity: 1, ior: 1.33, clearcoat: 0 });
    this.water2 = this.waterMat.clone(); this.water2.normalMap = nrm.clone(); this.water2.normalMap.wrapS = this.water2.normalMap.wrapT = THREE.RepeatWrapping;
    this.waters = [];
    for (const w of anchors.waters) {
      // 不規則水窪邊緣：以多塊矩形 + 圓角近似
      const shape = new THREE.Shape(); const W = w.x1 - w.x0, Dd = w.z1 - w.z0;
      const pts = []; const N = 48;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const k = 0.92 + 0.08 * Math.sin(a * 7 + w.x0) + 0.05 * Math.sin(a * 13);
        const sx = Math.sign(c) * Math.pow(Math.abs(c), 0.25), sz = Math.sign(s) * Math.pow(Math.abs(s), 0.25);
        pts.push(new THREE.Vector2((sx * W / 2) * k, (sz * Dd / 2) * k));
      }
      shape.setFromPoints(pts);
      const geo = new THREE.ShapeGeometry(shape, 1);
      const uv = geo.attributes.uv, pos = geo.attributes.position;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 2.2, pos.getY(i) / 2.2);
      const mesh = new THREE.Mesh(geo, w.roof ? this.water2 : this.waterMat);
      mesh.rotation.x = -Math.PI / 2; mesh.position.set((w.x0 + w.x1) / 2, w.floor * FH + 0.02, (w.z0 + w.z1) / 2);
      mesh.receiveShadow = true; mesh.renderOrder = 1;
      groups[w.floor].add(mesh);
      this.waters.push({ ...w, mesh });
    }
    // 光源池
    this.pool = [0, 1, 2].map(() => { const l = new THREE.PointLight(0xffffff, 0, 8, 2); game.scene.add(l); l.userData.spot = null; return l; });
    this.lampMats = new Map();
    this.assignT = 0;
  }

  inWater(p, floor) { return this.waters.some((w) => w.floor === floor && p.x > w.x0 && p.x < w.x1 && p.z > w.z0 && p.z < w.z1); }

  update(dt, t, floor, camPos) {
    this.beamMat.uniforms.uTime.value = t;
    this.waterMat.normalMap.offset.set(t * 0.012, t * 0.007);
    this.water2.normalMap.offset.set(-t * 0.03, t * 0.02);
    // 每 0.5 秒把 3 盞光源分配給最近的光點
    this.assignT -= dt;
    if (this.assignT <= 0) {
      this.assignT = 0.5;
      const spots = this.anchors.lights.filter((s) => s.floor === floor && (s.mode !== 'reveal' || s.intensity > 0)).sort((a, b) => a.pos.distanceToSquared(camPos) - b.pos.distanceToSquared(camPos)).slice(0, 3);
      this.pool.forEach((l, i) => { const s = spots[i] || null; if (s !== l.userData.spot) l.intensity = 0; l.userData.spot = s; if (s) { l.position.copy(s.pos); l.color.copy(s.color); l.distance = s.dist; } else l.intensity = 0; });
    }
    for (const l of this.pool) {
      const s = l.userData.spot; if (!s) continue;
      let k = 0;
      if (s.mode === 'flicker') {
        // 老舊日光燈：大部分時間熄滅，偶爾啟動器嘗試點亮
        s.cycle = (s.cycle ?? Math.random() * 10) + dt;
        const c = s.cycle % 9;
        if (c < 1.4) { k = Math.random() < 0.45 ? 1 : 0.05; if (k > 0.5 && Math.random() < 0.08) this.g.audio.ctx && this.g.audio.buzz(s.pos, 0.15); }
        else if (c < 3.2) k = 0.85 + Math.random() * 0.15;
        else k = 0;
      } else if (s.mode === 'sodium') {
        // 老舊鈉燈：大多亮著，偶爾閃兩下
        s.cycle = (s.cycle ?? 0) + dt;
        const c = s.cycle % 6.5;
        k = c < 0.6 ? (Math.random() < 0.5 ? 1 : 0.08) : 0.88 + Math.random() * 0.06;
      } else if (s.mode === 'monitor') k = 0.6 + 0.4 * Math.sin(t * 3.1) * Math.sin(t * 0.7) + (Math.random() < 0.03 ? -0.6 : 0);
      else if (s.mode === 'on') k = 1;
      else k = s.level ?? 0;
      // 常亮的燈：換分配時淡入，不會因為光源池重新分配而一跳一跳
      if (s.mode === 'on') l.intensity += (s.intensity - l.intensity) * Math.min(1, dt * 3);
      else l.intensity = s.intensity * Math.max(0, k);
      s.current = k;
    }
  }
}
