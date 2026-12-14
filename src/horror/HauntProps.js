// 隨機靈異（物件類）與家具互動，由 RandomHaunts 建立與更新：
//   19 點燃的蠟燭：房內地上或桌上一圈蠟燭（有人剛點的）；走近可能一口氣全滅，吹熄後轉頭又自己亮起來
//   20 燃著的香：小香爐插著三炷香，香頭紅光、細煙往上飄
//   21 鼓起的棉被：病床上的棉被鼓成人形、慢慢起伏；手電筒照久了或靠近就塌下去，掀開是空的
//   22 櫃子裡的東西：置物櫃／冰箱可以打開，偶爾裡面有聲音、有東西掉出來
//   23 自己打開的收音機：收音機可以開關，關掉離開後會自己又開起來
// 互動（E 鍵）：開關櫃門、開關收音機、拉開簾子、推輪椅、吹熄蠟燭、掀開棉被
import * as THREE from 'three';
import { hauntTex } from './HauntArt.js';
import { FH } from '../world/BuildKit.js';
import { coveredBody } from '../world/ProcProps2.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const radial = (stops) => canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h); });

export class HauntProps {
  constructor(H, game, anchors, doors) {
    this.H = H; this.g = game; this.t = 0;
    this.flameTex = hauntTex('candle_flame.png', () => radial([[0, 'rgba(255,250,220,1)'], [0.25, 'rgba(255,200,90,0.95)'], [0.6, 'rgba(255,120,30,0.35)'], [1, 'rgba(255,80,0,0)']]));
    this.haloTex = radial([[0, 'rgba(255,190,110,0.55)'], [0.4, 'rgba(255,150,60,0.18)'], [1, 'rgba(255,120,40,0)']]);
    this.smokeTex = hauntTex('smoke.png', () => radial([[0, 'rgba(200,200,195,0.55)'], [0.5, 'rgba(180,180,175,0.2)'], [1, 'rgba(170,170,165,0)']]));
    this.wax = new THREE.MeshStandardMaterial({ color: 0xe9e1cc, roughness: 0.6, emissive: 0x2a1a08 });
    this.waxRed = new THREE.MeshStandardMaterial({ color: 0x8a1e16, roughness: 0.55, emissive: 0x1a0603 });
    this.brass = new THREE.MeshStandardMaterial({ color: 0x6b5332, roughness: 0.45, metalness: 0.8 });
    this.stick = new THREE.MeshStandardMaterial({ color: 0x5a2418, roughness: 0.8 });

    // ---- 蠟燭與香：放在隨機房間裡（地上或桌上） ----
    this.altars = [];
    const rooms = doors.filter((d) => !d.locked && d.floor <= 6).sort(() => Math.random() - 0.5);
    let nC = Math.round(rnd(4, 6)), nI = Math.round(rnd(2, 4)), turn = 0;
    for (const d of rooms) {
      if (nC <= 0 && nI <= 0) break;
      const n = d.axis === 'x' ? new THREE.Vector3(0, 0, d.into) : new THREE.Vector3(d.into, 0, 0);
      const side = new THREE.Vector3(n.z, 0, n.x).multiplyScalar(rnd(-0.8, 0.8));
      const p = d.center.clone().addScaledVector(n, rnd(1.8, 2.8)).add(side);
      const fy = d.floor * FH, gy = game.world.groundAt(p.x, p.z, fy + 1.0, 1.2);
      if (!Number.isFinite(gy) || Math.abs(gy - fy) > 0.05) continue;
      // 門口到放置點之間、以及四周 0.5 m 內不能有東西
      const W = game.world, o = d.center.clone().addScaledVector(n, 0.6); o.y = gy + 0.25; // 從門內側開始（避開門板本身）
      const to = p.clone().setY(o.y).sub(o), dist = to.length(); to.normalize();
      if (W.raycast(o, to, dist + 0.5) < dist + 0.45) continue;
      const at = p.clone().setY(o.y); let ok = true;
      for (let i = 0; i < 8 && ok; i++) { const a = i / 8 * Math.PI * 2; if (W.raycast(at, new THREE.Vector3(Math.sin(a), 0, Math.cos(a)), 0.6) < 0.5) ok = false; }
      if (!ok) continue;
      const kind = nC > 0 && (nI <= 0 || turn++ % 2 === 0) ? 'candles' : 'incense'; // 交錯分配，香不會都擠在高樓層
      if (kind === 'candles') nC--; else nI--;
      const a = kind === 'candles' ? this.makeCandles(chance(0.35)) : this.makeIncense();
      a.grp.position.set(p.x, gy, p.z); game.groups[d.floor].add(a.grp);
      a.floor = d.floor; a.kind = kind; a.pos = a.grp.position.clone(); a.lit = true; a.out = 0;
      a.item = game.interact.add({ type: 'candle', pos: a.pos.clone().setY(gy + 0.2), floor: d.floor, label: kind === 'candles' ? '吹熄蠟燭' : '熄掉香', icon: 'hand', size: 0.5, reach: 2.0, action: () => this.snuff(a, true) });
      this.altars.push(a);
    }

    // ---- 鼓起的棉被 ----
    const quilt = new THREE.MeshStandardMaterial({ map: hauntTex('fabric_quilt.jpg', () => canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#b9ab92'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(120,60,50,0.35)'; g.fillRect(0, y, w, 6); g.fillStyle = 'rgba(70,90,110,0.25)'; g.fillRect(0, y + 14, w, 3); }
      for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(90,70,40,${0.1 + Math.random() * 0.2})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 30, 8 + Math.random() * 20, Math.random() * 3, 0, 7); g.fill(); }
    }), { repeat: true }), roughness: 0.95, side: THREE.DoubleSide });
    this.quilts = (anchors.beds || []).filter(() => chance(0.3)).slice(0, 7).map((b, i) => {
      const m = coveredBody({ sheet: null }, quilt, Math.random(), 0);
      m.scale.set(1.15, 2.1, 0.95);
      const grp = new THREE.Group(); grp.add(m); grp.position.set(b.x, b.y + 0.13, b.z); grp.rotation.y = b.ry + (chance(0.5) ? Math.PI : 0);
      game.groups[b.floor].add(grp);
      b.obj?.traverse((o) => { if (o.userData.body === 'flat') o.visible = false; }); // 原本床上的薄床單藏起來
      const base = Float32Array.from(m.geometry.attributes.position.array);
      const q = { floor: b.floor, grp, m, base, state: 'full', lit: 0, phase: rnd(0, 6), wp: grp.position.clone().setY(grp.position.y + 0.15) };
      q.item = game.interact.add({ type: 'quilt', pos: q.wp.clone(), floor: b.floor, label: '掀開棉被', icon: 'hand', size: 0.6, reach: 2.3, action: () => this.flattenQuilt(q, true) });
      return q;
    });

    // ---- 置物櫃／冰箱門 ----
    this.swings = (anchors.swings || []).map((s) => {
      const piv = s.obj, u = piv.userData.swing;
      const sw = { floor: s.floor, piv, u, closed: 0, target: piv.rotation.y, opened: false };
      sw.item = game.interact.add({ type: 'swing', pos: piv.localToWorld(new THREE.Vector3(...u.c)), floor: s.floor, label: Math.abs(piv.rotation.y) > 0.3 ? u.label.replace('打開', '關上') : u.label, icon: 'hand', size: 0.4, reach: 2.0, action: () => this.toggleSwing(sw) });
      sw.surprise = chance(0.35) ? (chance(0.5) ? 'drop' : 'sound') : null;
      return sw;
    });

    // ---- 收音機 ----
    this.radios = (anchors.radios || []).map((r) => {
      const wp = r.obj.getWorldPosition(new THREE.Vector3()); wp.y += 0.15;
      const R = { floor: r.floor, wp, on: false, h: null, selfOn: chance(0.65), offAt: -1, auto: chance(0.35) };
      R.item = game.interact.add({ type: 'radio', pos: wp.clone(), floor: r.floor, label: '打開收音機', icon: 'hand', size: 0.4, reach: 2.0, action: () => this.setRadio(R, !R.on) });
      return R;
    });

    // ---- 拉開簾子、推輪椅 ----
    for (const c of H.curtains) {
      if (c.kind !== 'curtain') continue;
      const geo = c.mesh.geometry; geo.computeBoundingBox();
      c.pull = { w: geo.boundingBox.max.x - geo.boundingBox.min.x, cx: (geo.boundingBox.max.x + geo.boundingBox.min.x) / 2, done: false, k: 0 };
      c.item = game.interact.add({ type: 'curtain', pos: c.wp.clone(), floor: c.floor, label: '拉開簾子', icon: 'hand', size: 1.0, reach: 2.2, action: () => this.pullCurtain(c) });
    }
    for (const u of H.usable) {
      if (!/wheelchair/.test(u.name)) continue;
      game.interact.add({ type: 'push', get pos() { return u.obj.getWorldPosition(new THREE.Vector3()).setY(u.obj.position.y + 0.6); }, floor: u.floor, label: '推輪椅', icon: 'hand', size: 0.5, reach: 2.0, action: () => this.push(u) });
    }
    this.smoke = [];
  }

  // ---------- 模型 ----------
  makeCandles(red) {
    const grp = new THREE.Group(), flames = [], n = Math.round(rnd(5, 9)), ring = chance(0.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.2, 0.2), r = ring ? 0.4 + rnd(-0.05, 0.05) : rnd(0.05, 0.3);
      const h = rnd(0.08, 0.3), rad = rnd(0.026, 0.042);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad * 1.08, h, 10), red && i % 2 ? this.waxRed : this.wax);
      c.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); grp.add(c);
      // 蠟淚
      const drip = new THREE.Mesh(new THREE.CylinderGeometry(rad * 1.6, rad * 2.2, 0.01, 10), this.wax); drip.position.set(c.position.x, 0.005, c.position.z); grp.add(drip);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.12), new THREE.MeshBasicMaterial({ map: this.flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      f.position.set(c.position.x, h + 0.055, c.position.z); f.userData.ph = rnd(0, 9); grp.add(f); flames.push(f);
    }
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), new THREE.MeshBasicMaterial({ map: this.haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.006; grp.add(halo);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: this.haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.8 }));
    glow.position.y = 0.25; grp.add(glow);
    grp.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.castShadow = true; o.receiveShadow = true; } });
    return { grp, flames, halo, glow, tips: [] };
  }
  makeIncense() {
    const grp = new THREE.Group(), tips = [];
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.07, 18), this.brass); bowl.position.y = 0.035; grp.add(bowl);
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.005, 18), new THREE.MeshStandardMaterial({ color: 0x8c877d, roughness: 1 })); ash.position.y = 0.068; grp.add(ash);
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.26, 5), this.stick);
      const x = (i - 1) * 0.022, tilt = (i - 1) * 0.12; s.position.set(x, 0.07 + 0.13, 0); s.rotation.z = -tilt; grp.add(s);
      const tip = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.018), new THREE.MeshBasicMaterial({ color: 0xff4a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      tip.position.set(x + Math.sin(tilt) * 0.13, 0.07 + 0.26 * Math.cos(tilt), 0); grp.add(tip); tips.push(tip);
    }
    // 旁邊一張褪色的照片（遺照）
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.17), new THREE.MeshStandardMaterial({ map: hauntTex('memorial_photo.jpg', () => canvasTex(64, 84, (g, w, h) => { g.fillStyle = '#2a2622'; g.fillRect(0, 0, w, h); g.fillStyle = '#8f877a'; g.fillRect(5, 5, w - 10, h - 10); const gr = g.createRadialGradient(32, 34, 2, 32, 40, 30); gr.addColorStop(0, '#3b342c'); gr.addColorStop(1, '#8f877a'); g.fillStyle = gr; g.beginPath(); g.ellipse(32, 36, 13, 17, 0, 0, 7); g.fill(); g.fillRect(14, 54, 36, 30); })), roughness: 0.6 }));
photo.position.set(0, 0.085, -0.12); photo.rotation.x = -0.25; grp.add(photo);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: this.haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.35 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 0.006; grp.add(halo);
    const smoke = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.52).translate(0, 0.26, 0), new THREE.MeshBasicMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, opacity: 0.6, fog: true }));
    smoke.position.y = 0.32; grp.add(smoke);
    return { grp, flames: [], tips, halo, glow: null, smoke };
  }

  // ---------- 互動 ----------
  snuff(a, byPlayer) {
    if (!a.lit) return;
    a.lit = false; a.out = 0; a.item.enabled = false;
    for (const f of a.flames) f.visible = false; for (const t of a.tips) t.visible = false; if (a.smoke) a.smoke.visible = false;
    a.halo.visible = false; if (a.glow) a.glow.visible = false;
    for (let i = 0; i < 6; i++) this.puff(a.pos.clone().add(new THREE.Vector3(rnd(-0.25, 0.25), 0.2, rnd(-0.25, 0.25))));
    if (!byPlayer) { this.g.audio.whisperSwell(a.pos.clone().setY(a.pos.y + 1.2)); this.g.controller.impulse(0.3); this.H.fired(a.kind === 'candles' ? 19 : 20, [15, 25]); }
    a.relight = chance(0.5); a.away = 0;
  }
  relight(a) {
    a.lit = true; a.item.enabled = true;
    for (const f of a.flames) f.visible = true; for (const t of a.tips) t.visible = true;
    a.halo.visible = true; if (a.glow) a.glow.visible = true;
    a.relit = true;
  }
  flattenQuilt(q, byPlayer) {
    if (q.state !== 'full') return;
    q.state = 'flat'; q.t = 0; q.item.enabled = false;
    this.g.audio.cloth?.();
    if (!byPlayer) { this.H.hiss(q.wp); this.g.controller.impulse(0.25); }
    else this.g.hud.subtitle('棉被底下是空的……床單還是溫的。', 3.2);
    this.H.fired(21, [14, 24]);
  }
  toggleSwing(sw) {
    const open = Math.abs(sw.target) < 0.3;
    sw.target = open ? sw.u.open : 0;
    sw.item.label = open ? sw.u.label.replace('打開', '關上') : sw.u.label;
    this.g.audio.doorCreak(sw.item.pos, open ? 0.9 : 0.5, true);
    if (open && !sw.opened) {
      sw.opened = true;
      if (sw.surprise === 'sound') setTimeout(() => { this.g.audio.whisperSwell(sw.item.pos); this.H.scuttle?.(sw.item.pos); this.H.fired(22, [12, 20]); }, 450);
      if (sw.surprise === 'drop') {
        const names = ['clipboard', 'medical_box', 'binder_notebook', 'bleach_bottle'].filter((n) => this.g.assets.models[n]);
        if (names.length) {
          const o = this.g.assets.clone(names[Math.floor(Math.random() * names.length)]);
          const p = sw.item.pos.clone(), n = new THREE.Vector3(0, 0, 1).applyQuaternion(sw.piv.getWorldQuaternion(new THREE.Quaternion()));
          p.addScaledVector(n, 0.15); o.position.copy(p); o.rotation.set(rnd(-1, 1), rnd(0, 6), rnd(-1, 1)); this.g.groups[sw.floor].add(o);
          const gy = this.g.world.groundAt(p.x + n.x * 0.4, p.z + n.z * 0.4, sw.floor * FH + 0.5, 0.8) ?? sw.floor * FH;
          this.H.anims.push({ kind: 'fall', o, vy: 1.2, v: n.clone().multiplyScalar(1.1), gy });
          this.g.controller.impulse(0.4); this.H.fired(22, [12, 20]);
        }
      }
    }
  }
  setRadio(R, on, self = false) {
    if (R.on === on) return;
    R.on = on; R.item.label = on ? '關掉收音機' : '打開收音機';
    if (on) {
      R.h = this.g.audio.tvStatic(R.wp);
      R.voice = setInterval(() => { if (this.g.floor === R.floor) this.g.audio.whisperSwell(R.wp); }, 3800);
      if (self) { this.H.fired(23, [15, 25]); }
    } else { R.h?.stop(); clearInterval(R.voice); R.offAt = this.t; this.g.audio.click?.(); }
  }
  pullCurtain(c) {
    if (c.pull.done) return;
    c.pull.done = true; c.state = 'stopped'; c.item.enabled = false; this.H.applyCurtain(c, 0, 0);
    this.g.audio.cloth?.();
    if (chance(0.3)) {
      // 簾子後面閃過一個白影
      const back = c.wp.clone(); const d = back.clone().sub(this.g.camera.position).setY(0).normalize(); back.addScaledVector(d, 0.8); back.y = c.floor * FH + 0.9;
      const side = new THREE.Vector3(-d.z, 0, d.x);
      setTimeout(() => { this.H.spawnFigure(back.clone().addScaledVector(side, -0.4), back.clone().addScaledVector(side, 0.9), 0.35, 1.7, 0.75); this.g.audio.sting(0.6); }, 450);
      this.H.fired(17, [14, 24]);
    }
  }
  push(u) {
    if (this.H.anims.some((a) => a.o === u.obj)) return;
    const f = new THREE.Vector3(); this.g.camera.getWorldDirection(f); f.y = 0; f.normalize();
    const W = this.g.world, wp = u.obj.getWorldPosition(new THREE.Vector3()); wp.y += 0.4;
    // 輪椅自己的碰撞盒：測距時先關掉，推完跟著移動
    const own = W.boxes.find((b) => b.enabled && wp.x > b.minX && wp.x < b.maxX && wp.z > b.minZ && wp.z < b.maxZ && wp.y > b.minY - 0.3 && b.maxY - b.minY < 1.6 && b.maxX - b.minX < 1.4 && b.maxZ - b.minZ < 1.4);
    if (own) own.enabled = false;
    const go = Math.min(1.0, W.raycast(wp, f, 1.9) - 0.6);
    if (own) own.enabled = true;
    if (go < 0.15) { this.g.audio.doorRattle?.(wp); return; } // 推不動（前面有牆）
    const dir = f.multiplyScalar(go / 1.1);
    if (own) { const dx = dir.x * 1.1, dz = dir.z * 1.1; own.minX += dx; own.maxX += dx; own.minZ += dz; own.maxZ += dz; W.rehash(own); }
    this.H.anims.push({ kind: 'use', how: 'roll', o: u.obj, t: 0, dur: 1.6, p0: u.obj.position.clone(), r0: u.obj.rotation.clone(), dir });
    this.g.audio.rollLoop(u.obj.getWorldPosition(new THREE.Vector3()), 1.6);
  }

  // ---------- 煙 ----------
  puff(p, slow = false) {
    let s = this.smoke.find((x) => !x.m.visible);
    if (!s) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ map: this.smokeTex, transparent: true, depthWrite: false, fog: true })); this.g.scene.add(m); s = { m }; this.smoke.push(s); }
    s.m.visible = true; s.m.position.copy(p); s.t = 0; s.life = slow ? rnd(2.5, 3.5) : rnd(1, 1.6); s.vy = slow ? 0.12 : 0.35; s.sz = slow ? 0.12 : 0.25; s.dx = rnd(-0.05, 0.05); s.o = slow ? 0.35 : 0.5;
  }

  update(dt, t) {
    this.t += dt;
    const g = this.g, floor = g.floor, cam = g.camera, p = g.controller.pos;
    // 蠟燭與香
    for (const a of this.altars) {
      if (a.floor !== floor) continue;
      const dist = a.pos.distanceTo(p.clone().setY(a.pos.y));
      if (a.lit) {
        for (const f of a.flames) { const k = 0.85 + 0.2 * Math.sin(t * 13 + f.userData.ph) * Math.sin(t * 7.3 + f.userData.ph * 2); f.scale.set(1, k, 1); f.lookAt(cam.position.x, f.getWorldPosition(this.H._w).y, cam.position.z); }
        for (const tp of a.tips) { tp.lookAt(cam.position); tp.material.opacity = 0.7 + 0.3 * Math.sin(t * 2 + tp.position.x * 50); }
        if (a.glow) a.glow.lookAt(cam.position);
        a.halo.material.opacity = (a.kind === 'candles' ? 1 : 0.35) * (0.9 + 0.1 * Math.sin(t * 9));
        if (a.smoke) { // 香頭上方一縷持續的煙（寫實貼圖），慢慢左右擺動
          a.smoke.visible = true; a.smoke.lookAt(cam.position.x, a.smoke.getWorldPosition(this.H._w).y, cam.position.z);
          a.smoke.rotateZ(Math.sin(t * 0.7) * 0.08); a.smoke.material.opacity = 0.55 + 0.15 * Math.sin(t * 1.3);
        }
        if (!a.seenMark && dist < 9 && this.H.inView(a.pos.clone().setY(a.pos.y + 0.15), 0.6, 10)) { a.seenMark = true; this.H.dir.mark(a.kind === 'candles' ? 19 : 20); }
        // 走近時一口氣全滅（不一定）
        if (dist < 1.9 && !a.tested) { a.tested = true; if (chance(a.relit ? 0.8 : 0.45)) this.snuff(a, false); }
      } else if (a.relight) {
        const vis = this.H.inView(a.pos.clone().setY(a.pos.y + 0.15), 0.85, 14);
        a.away = vis ? 0 : a.away + dt;
        if (a.away > 6 && dist > 3) { this.relight(a); a.relight = false; a.tested = false; }
      }
    }
    for (const s of this.smoke) {
      if (!s.m.visible) continue;
      s.t += dt; const k = s.t / s.life;
      s.m.position.y += s.vy * dt; s.m.position.x += s.dx * dt + Math.sin(t * 2 + s.life * 10) * 0.02 * dt;
      s.m.scale.setScalar(s.sz * (1 + k * 3)); s.m.lookAt(cam.position); s.m.material.opacity = s.o * Math.sin(Math.min(1, k) * Math.PI);
      if (k >= 1) s.m.visible = false;
    }
    // 棉被：像有人躺著呼吸；手電筒照著一陣子或走太近就塌下去
    for (const q of this.quilts) {
      if (q.floor !== floor) continue;
      if (q.state === 'full') {
        q.m.scale.y = 2.1 * (1 + 0.05 * Math.sin(t * 1.4 + q.phase));
        const d = q.wp.distanceTo(cam.position);
        if (d < 5 && g.flash.illuminates(q.wp, 6)) q.lit += dt;
        if (!q.seen && d < 8 && this.H.inView(q.wp, 0.6, 9)) { q.seen = true; this.H.dir.mark(21); }
        if (q.lit > 1.4 || d < 1.3) this.flattenQuilt(q, false);
      } else if (q.state === 'flat' && q.t < 1) {
        q.t += dt * 3.5; const k = Math.min(1, q.t);
        q.m.scale.y = 2.1 + (0.25 - 2.1) * k; q.m.position.y = -0.02 * k;
      }
    }
    // 櫃門
    for (const sw of this.swings) {
      const d = sw.target - sw.piv.rotation.y;
      if (Math.abs(d) > 0.002) sw.piv.rotation.y += Math.sign(d) * Math.min(Math.abs(d), dt * 3.2);
    }
    // 收音機：自己打開
    for (const R of this.radios) {
      if (R.floor !== floor || R.on) continue;
      const d = R.wp.distanceTo(cam.position);
      if (R.auto && d > 5 && d < 14 && this.H.canFire()) { R.auto = false; this.setRadio(R, true, true); }
      else if (R.selfOn && R.offAt >= 0 && this.t - R.offAt > 6 && d > 7 && this.H.canFire()) { R.selfOn = false; this.setRadio(R, true, true); }
    }
    // 拉簾子動畫
    for (const c of this.H.curtains) {
      if (!c.pull || !c.pull.done || c.pull.k >= 1) continue;
      c.pull.k = Math.min(1, c.pull.k + dt * 2.5); const k = c.pull.k * c.pull.k * (3 - 2 * c.pull.k);
      c.mesh.scale.x = 1 - 0.65 * k; c.mesh.position.x = (c.pull.cx + c.pull.w * 0.5) * 0.65 * k;
    }
  }
  /** 離開樓層時收音機不要一直響 */
  stopAll() { for (const R of this.radios) if (R.on) this.setRadio(R, false); }
}
