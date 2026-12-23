// 隨機靈異事件：每次遊玩都重新抽籤決定「哪些門、窗、簾子、物品、屍體、樓梯」會出事，
// 觸發時機依玩家的位置與視線決定，所以每一輪遇到的事件、地點、順序都不一樣。
//   7  窗內白衣人影：走廊上透過門的毛玻璃，或從建築外面看到樓上窗內站著白衣人
//   8  漂浮的東西：房內病人服／椅子／病歷夾浮在半空，一開門就掉到地上
//   9  亮著燈的房間：走廊上看到門縫與門窗透出燈光、外面看到某扇窗亮著；一靠近就熄滅
//   10 東西從樓梯滾下來
//   11 窗外白影閃過（任何樓層都可能，包括高樓）
//   12 門自己慢慢打開　13 身後的門自己甩上
//   14 物品自己在動：輪椅自己滾、椅子自己搖、圓凳自己轉、推車自己推出來
//   15 蓋白布的屍體：可以掀開，底下什麼都沒有；有時轉頭再看，白布又鼓起來了
//   16 遠處白影跑過走廊
//   17 沒有風的簾子／屏風自己飄動，一靠近就停
//   18 手電筒突然熄滅，耳邊有呼吸聲
// （電話響、電視自己播放、敲門聲由 ParanormalDirector 負責，也改成隨機抽選）
import * as THREE from 'three';
import { hauntTex } from './HauntArt.js';
import { FH } from '../world/BuildKit.js';
import { HauntProps } from './HauntProps.js';
import { Apparitions } from './Apparitions.js';
import { GhostClothEntity } from './GhostClothEntity.js';
import { Knocker } from './ScriptedScares.js';
import { HotelHaunts } from './HotelHaunts.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// 白色人影（柔邊、半透明），給窗外閃過與遠處跑過用
function figureTex() {
  return canvasTex(128, 256, (g, w, h) => {
    const blob = (x, y, rx, ry, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry)); gr.addColorStop(0, `rgba(240,244,246,${a})`); gr.addColorStop(1, 'rgba(240,244,246,0)'); g.save(); g.translate(x, y); g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry)); g.translate(-x, -y); g.fillStyle = gr; g.beginPath(); g.arc(x, y, Math.max(rx, ry), 0, 7); g.fill(); g.restore(); };
    blob(64, 40, 20, 24, 0.95); // 頭
    blob(64, 70, 18, 30, 0.8); // 頸肩
    blob(64, 140, 36, 80, 0.85); // 身體（長袍）
    blob(64, 215, 30, 45, 0.55); // 下襬
    for (let i = 0; i < 6; i++) blob(40 + i * 10, 40 + Math.random() * 30, 6, 40, 0.35); // 長髮
  });
}

// 病人服（沒有人穿卻撐著人形），淡藍綠色印花＋污漬
function makeGown() {
  const tex = hauntTex('fabric_gown.jpg', () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9fb6b2'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(60,90,96,0.35)';
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) { g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); }
    for (let i = 0; i < 7; i++) { const gr = g.createRadialGradient(Math.random() * w, Math.random() * h, 0, 0, 0, 0); g.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 20},30,${0.12 + Math.random() * 0.2})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 6 + Math.random() * 20, Math.random() * 3, 0, 7); g.fill(); void gr; }
  }), { repeat: true });
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide });
  mat.userData.noWear = true;
  const g = new THREE.Group();
  // 身體：上窄下寬、略有皺摺的筒
  const prof = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(0.15 + 0.07 * Math.sin(t * Math.PI * 0.5) + (t > 0.85 ? (t - 0.85) * 0.25 : 0), -t * 1.05)); }
  const body = new THREE.LatheGeometry(prof, 22);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x); const k = 1 + 0.06 * Math.sin(a * 7 + y * 4) * Math.min(1, -y); p.setXYZ(i, x * k, y, z * k * 0.72); }
  body.computeVertexNormals();
  g.add(new THREE.Mesh(body, mat));
  // 肩與袖子（往下垂）
  for (const s of [-1, 1]) {
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.34, 12, 1, true), mat);
    sl.position.set(s * 0.21, -0.17, 0); sl.rotation.z = s * 0.35; g.add(sl);
  }
  const yoke = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), mat);
  yoke.scale.set(1.25, 0.5, 0.8); yoke.position.y = 0.0; g.add(yoke);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.isGown = true;
  return g;
}

// 小皮球（褪色紅）或鐵罐
function makeRoller(kind) {
  if (kind === 'can') {
    const m = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.45, metalness: 0.7 }); m.userData.noWear = true;
    const o = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.12, 16), m); o.rotation.z = Math.PI / 2;
    const g = new THREE.Group(); g.add(o); g.userData.r = 0.04; return g;
  }
  const tex = canvasTex(128, 64, (g, w, h) => { g.fillStyle = '#b8372b'; g.fillRect(0, 0, w, h); g.fillStyle = '#c9b48a'; g.fillRect(0, h * 0.45, w, h * 0.1); for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(40,30,20,${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } });
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }); m.userData.noWear = true;
  const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), m)); g.userData.r = 0.11;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class RandomHaunts {
  constructor(game, anchors) {
    this.g = game; this.a = anchors;
    game.scene.updateMatrixWorld(true);
    this.cool = rnd(25, 40); this.t = 0;
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3(); this._w = new THREE.Vector3();
    this.ghost = new GhostClothEntity(game.scene); this.ghostCtx = null;
    this.figMat = new THREE.MeshBasicMaterial({ map: hauntTex('figure_stand.png', figureTex), transparent: true, depthWrite: false, opacity: 0.8, fog: true });
    this.walkMat = new THREE.MeshBasicMaterial({ map: hauntTex('figure_walk.png', figureTex), transparent: true, depthWrite: false, opacity: 0.8, fog: true });
    this.sprites = []; this.anims = [];
    this.log = []; // 測試用：已觸發的事件

    const doors = Object.values(game.doors).filter((d) => !d.locked && d.floor <= 6);
    const fresh = shuffle(doors.filter((d) => !d.onFirstOpen));
    const take = (n, pred = () => true) => { const out = []; for (let i = 0; i < fresh.length && out.length < n; i++) if (pred(fresh[i])) out.push(...fresh.splice(i--, 1)); return out; };
    // ---- 抽籤：每一輪的事件配置 ----
    this.floaters = take(Math.round(rnd(4, 7))).map((d) => ({ d, state: 'wait', obj: null }));
    this.litRooms = take(Math.round(rnd(4, 7)), (d) => d.glassCenterLocal).map((d) => this.makeLitDoor(d));
    this.glassGhosts = take(Math.round(rnd(3, 5)), (d) => d.glassCenterLocal);
    this.autoOpen = take(Math.round(rnd(4, 7)));
    this.knockers = take(Math.round(rnd(2, 4))).map((d) => new Knocker(d, game.audio));
    this.slamFloors = new Set([0, 1, 2, 3, 4, 5, 6].filter(() => chance(0.55)));
    this.stairs = (anchors.stairs || []).filter(() => chance(0.45)).map((s) => ({ ...s, done: false }));
    const ext = (anchors.extOpen || []).filter((o) => !o.balcony && o.f >= 1 && o.f <= 6 && o.sill > 0.3);
    this.windows = ext.map((o) => this.windowInfo(o));
    const upper = shuffle(this.windows.filter((w) => w.f >= 2));
    this.extGhosts = upper.splice(0, Math.round(rnd(3, 5)));
    this.litWindows = upper.splice(0, Math.round(rnd(5, 9))).map((w) => this.makeLitWindow(w));
    this.passFloors = new Set([1, 2, 3, 4, 5, 6].filter(() => chance(0.6)));
    this.runFloors = new Set([0, 1, 2, 3, 4, 5, 6].filter(() => chance(0.55)));
    this.killFloors = new Set([0, 1, 2, 3, 4, 5, 6].filter(() => chance(0.35)));
    this.usable = (anchors.usable || []).map((u) => ({ ...u, done: false }));
    this.curtains = (anchors.curtains || []).map((c) => this.prepCurtain(c));
    this.bodies = (anchors.bodies || []).map((b) => this.prepBody(b));
    this.runT = 0; this.passT = 0; this.floorDone = new Map();
    this.props = new HauntProps(this, game, anchors, doors);
    this.app = new Apparitions(this, game);
    this.hotel = anchors.hotel ? new HotelHaunts(this, game, anchors) : null;
  }

  // ---------- 小工具 ----------
  get dir() { return this.g.director; }
  inView(p, maxAng = 0.6, maxDist = 30) {
    const cam = this.g.camera; this._v.copy(p).sub(cam.position); const dist = this._v.length();
    if (dist > maxDist) return false; this._v.normalize();
    cam.getWorldDirection(this._w);
    if (this._v.dot(this._w) < Math.cos(maxAng)) return false;
    return this.g.world.raycast(cam.position, this._v, dist) > dist - 0.35;
  }
  canFire() { const d = this.dir; return this.cool <= 0 && !this.g.tasks?.busy() && !this.ghostCtx && !this.app?.ghost && !d.busy() && d.cool < 14; }
  fired(i, cool = [22, 40]) { this.cool = rnd(cool[0], cool[1]); this.dir.cool = Math.max(this.dir.cool, 9); this.dir.mark(i); this.log.push(i); }
  roomDir(d) { return d.axis === 'x' ? new THREE.Vector3(0, 0, d.into) : new THREE.Vector3(d.into, 0, 0); }
  once(key) { if (this.floorDone.has(key)) return false; this.floorDone.set(key, 1); return true; }
  thud(pos, big) {
    const a = this.g.audio; if (!a.ctx) return;
    const out = a.spatial(pos, { ref: 2.5, wet: 1.6 }), t = a.ctx.currentTime;
    a.burst(out, t, big ? 0.2 : 0.07, big ? 0.85 : 0.45, 'lowpass', big ? 1100 : 2400);
    a.tone(out, big ? 75 : 150, t, 0.16, big ? 0.55 : 0.22, 'sine', 45);
  }
  hiss(pos) { const a = this.g.audio; if (!a.ctx) return; const out = a.spatial(pos, { ref: 2, wet: 1.2 }), t = a.ctx.currentTime; a.burst(out, t, 0.6, 0.25, 'bandpass', 2400, 0.8); }

  // ---------- 亮著燈的房間（門窗透光＋門縫地上的光） ----------
  makeLitDoor(d) {
    const n = this.roomDir(d), gw = d.glassWorld(new THREE.Vector3()).addScaledVector(n, 0.05);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), new THREE.MeshBasicMaterial({ color: 0xfff0cf, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
    glow.position.copy(gw); glow.lookAt(gw.clone().sub(n));
    const spillTex = canvasTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,236,200,0.7)'); gr.addColorStop(1, 'rgba(255,236,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(d.w * 0.95, 0.9), new THREE.MeshBasicMaterial({ map: spillTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    spill.rotation.x = -Math.PI / 2;
    const c = d.center.clone(); c.y = d.floor * FH + 0.012; spill.position.copy(c).addScaledVector(n, -0.5);
    spill.rotation.z = d.axis === 'x' ? (n.z > 0 ? Math.PI : 0) : (n.x > 0 ? -Math.PI / 2 : Math.PI / 2); // 亮的一邊貼著門
    const grp = new THREE.Group(); grp.add(glow, spill); this.g.groups[d.floor].add(grp);
    return { d, grp, glow, spill, on: true, fade: 1 };
  }
  // ---------- 外牆窗戶 ----------
  windowInfo(o) {
    const W = 48, D = 20, y = o.f * FH + o.sill + o.h / 2;
    if (o.n) { const c = o.axis === 'x' ? new THREE.Vector3(o.a, y, o.at) : new THREE.Vector3(o.at, y, o.a), out = new THREE.Vector3(o.n[0], 0, o.n[1]); return { ...o, c, out, inside: c.clone().addScaledVector(out, -0.45) }; }
    const map = { S: [o.a, -0.15, 0, -1], N: [o.a, D + 0.15, 0, 1], W: [-0.15, o.a, -1, 0], E: [W + 0.15, o.a, 1, 0] }[o.face];
    const c = new THREE.Vector3(map[0], y, map[1]), out = new THREE.Vector3(map[2], 0, map[3]);
    return { ...o, c, out, inside: c.clone().addScaledVector(out, -0.45) };
  }
  makeLitWindow(w) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w * 0.92, w.h * 0.9), new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? 0xe4ecff : 0xffe6bd, transparent: true, opacity: 0.55, depthWrite: false, fog: true }));
    m.position.copy(w.c).addScaledVector(w.out, 0.025); // 外牆窗玻璃（不透光的深色玻璃）的外側
    m.lookAt(m.position.clone().add(w.out));
    m.visible = false; this.g.outside.add(m);
    return { w, m, on: true, seenT: 0, fade: 1, flick: rnd(0, 10) };
  }
  // ---------- 簾子／屏風 ----------
  prepCurtain(c) {
    const mesh = c.kind === 'curtain' ? c.obj.children[0] : null;
    const base = mesh ? Float32Array.from(mesh.geometry.attributes.position.array) : null;
    const rots = c.kind === 'screen' ? c.obj.children.map((p) => p.rotation.y) : null;
    return { ...c, mesh, base, rots, amp: 0, state: 'idle', seen: 0, wp: c.obj.getWorldPosition(new THREE.Vector3()).setY(c.floor * FH + 1.2) };
  }
  // ---------- 蓋白布的屍體（可掀開） ----------
  prepBody(b) {
    const geo = b.obj.geometry, base = Float32Array.from(geo.attributes.position.array);
    const wp = b.obj.getWorldPosition(new THREE.Vector3());
    const body = { ...b, base, wp, state: 'covered', t: 0, revive: chance(0.4), away: 0 };
    body.item = { type: 'body', pos: wp.clone().setY(wp.y + 0.15), floor: b.floor, label: '掀開白布', icon: 'hand', size: 0.55, reach: 2.3, action: () => this.flipBody(body) };
    this.g.interact.add(body.item);
    return body;
  }
  flipBody(b) {
    if (b.state !== 'covered') return;
    b.state = 'flipping'; b.t = 0; b.item.enabled = false;
    this.g.audio.cloth?.();
  }
  setBodyShape(b, k) { // k：0＝原本的人形，1＝攤平（底下沒東西）
    const p = b.obj.geometry.attributes.position, a = p.array;
    for (let i = 0; i < p.count; i++) {
      const y0 = b.base[i * 3 + 1], x = b.base[i * 3], z = b.base[i * 3 + 2];
      const flat = Math.max(-0.02, Math.min(0.03, y0 * 0.08)) + Math.sin(x * 21 + z * 7) * 0.008;
      a[i * 3 + 1] = y0 + (flat - y0) * k;
      a[i * 3] = x + k * 0.18 * (1 + z * 0.1); // 布往旁邊滑開一些
    }
    p.needsUpdate = true; b.obj.geometry.computeVertexNormals();
  }

  // ---------- 白影精靈（billboard） ----------
  spawnFigure(from, to, dur, h = 1.75, opacity = 0.8) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(h * 0.5, h), this.walkMat.clone()); m.material.opacity = opacity;
    m.position.copy(from); this.g.scene.add(m);
    this.sprites.push({ m, from: from.clone(), to: to.clone(), t: 0, dur, mv: to.clone().sub(from) });
  }

  update(dt, t) {
    const g = this.g; this.t += dt; this.cool -= dt;
    const cam = g.camera, p = g.controller.pos, floor = g.floor;
    cam.getWorldDirection(this._f); this._f.y = 0; this._f.normalize();
    this.ghost.update(dt, t);
    this.updateSprites(dt, cam);
    this.updateAnims(dt, t);
    this.updateLit(dt, t, p, floor);
    this.updateCurtains(dt, t, floor);
    this.updateBodies(dt, floor);
    this.updateFloaters(dt, t, floor);
    if (this.ghostCtx) this.updateGhost(dt);
    this.props.update(dt, t);
    this.app.update(dt, t);
    this.hotel?.update(dt, t);
    if (floor !== this.lastFloor) { if (this.lastFloor !== undefined) this.props.stopAll(); this.lastFloor = floor; }
    for (const k of this.knockers) {
      if (k.door.floor !== floor) continue;
      const r = k.update(dt, p, () => this.canFire());
      if (r === 'knock') this.fired(4, [18, 30]);
      if (r === 'bang') { g.controller.impulse(0.6); g.flash.flicker(0.5); }
    }
    if (!this.canFire()) return;
    // 依隨機順序檢查各事件條件，成立就觸發一件
    const tries = shuffle([() => this.tryGlassGhost(p, floor), () => this.tryExtGhost(p), () => this.tryStairs(p, floor), () => this.tryWindowPass(p, floor, dt), () => this.tryAutoOpen(p, floor),
      () => this.trySlam(p, floor), () => this.tryUsable(p, floor), () => this.tryRunner(p, floor, dt), () => this.tryKill(p, floor), ...this.app.tries(), ...(this.hotel ? this.hotel.tries(p, floor) : [])]);
    for (const f of tries) if (f()) break;
  }

  // ---- 7a：毛玻璃門後站著白衣人 ----
  tryGlassGhost(p, floor) {
    if (g_out(this.g)) return false;
    for (const d of this.glassGhosts) {
      if (d.floor !== floor || d.open || d.ghostDone) continue;
      const dist = d.center.distanceTo(p.clone().setY(d.center.y));
      if (dist < 3.2 || dist > 9) continue;
      if (!this.inView(d.glassWorld(this._w.clone()), 0.5, 10)) continue;
      d.ghostDone = true;
      const n = this.roomDir(d), pos = d.center.clone().addScaledVector(n, 0.55); pos.y = d.floor * FH + 0.02;
      this.ghost.show(pos, Math.atan2(-n.x, -n.z), 0.22);
      this.ghostCtx = { kind: 'glass', d, t: 0, lit: 0 };
      this.fired(7); return true;
    }
    return false;
  }
  // ---- 7b：從外面看到樓上窗內站著白衣人 ----
  tryExtGhost(p) {
    if (!g_out(this.g)) return false;
    for (const w of this.extGhosts) {
      if (w.done) continue;
      const hd = Math.hypot(w.c.x - p.x, w.c.z - p.z);
      if (hd < 10 || hd > 38) continue;
      const to = this._v.copy(w.c).sub(this.g.camera.position).normalize();
      if (to.dot(w.out) > -0.35) continue; // 要從窗戶正面看
      this.g.camera.getWorldDirection(this._w); if (to.dot(this._w) < Math.cos(0.4)) continue;
      w.done = true;
      // 站在窗後的白色人影（外牆窗後有暗面遮住室內，人影貼在暗面前面）
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.75), this.figMat.clone());
      m.position.copy(w.c).addScaledVector(w.out, 0.02); m.position.y = w.f * FH + 0.95; m.lookAt(m.position.clone().add(w.out));
      m.material.opacity = 0; this.g.scene.add(m);
      this.ghostCtx = { kind: 'ext', w, m, t: 0, lit: 0, out: 0 };
      this.fired(7); return true;
    }
    return false;
  }
  updateGhost(dt) {
    const c = this.ghostCtx, g = this.g; c.t += dt;
    if (c.kind === 'ext') {
      const hd = Math.hypot(c.w.c.x - g.camera.position.x, c.w.c.z - g.camera.position.z);
      if (g.flash.illuminates(c.m.position, 40)) c.lit += dt;
      if (!c.out && (hd < 9 || c.lit > 0.5 || c.t > 6 || !g.outdoor)) c.out = c.t;
      const a = c.out ? Math.max(0, 1 - (c.t - c.out) / 0.7) : Math.min(1, c.t / 0.8);
      c.m.material.opacity = 0.7 * a * (0.85 + 0.15 * Math.sin(c.t * 9));
      if (c.out && a <= 0) { c.m.removeFromParent(); c.m.geometry.dispose(); c.m.material.dispose(); this.ghostCtx = null; }
      return;
    }
    const center = this.ghost.position.clone(); center.y += 1.0;
    const dist = center.distanceTo(g.camera.position);
    if (g.flash.illuminates(center, 24)) c.lit += dt;
    if (this.ghost.state === 'idle') {
      const gone = c.kind === 'glass' ? (dist < 2.4 || c.d.open || c.lit > 0.9 || c.t > 8) : (dist < 9 || c.lit > 0.6 || c.t > 6 || !g.outdoor);
      if (gone) { this.ghost.dissolve(c.kind === 'glass' ? 0.9 : 1.4); if (dist < 12) { g.audio.whisperSwell(center); g.flash.flicker(0.4); } }
    }
    if (this.ghost.state === 'hidden') this.ghostCtx = null;
  }

  // ---- 8：漂浮的病人服／物品，一開門就掉下來 ----
  updateFloaters(dt, t, floor) {
    for (const f of this.floaters) {
      if (f.state === 'wait') {
        if (f.d.floor !== floor || f.d.opened) continue;
        // 玩家來到這層才生成（物件用已下載的模型）
        const opts = ['gown', 'gown', 'SchoolChair_01', 'metal_stool_01', 'clipboard', 'medical_box', 'wheelchair_01', 'Television_01'].filter((n) => n === 'gown' || this.g.assets.models[n]);
        const kind = opts[Math.floor(Math.random() * opts.length)];
        const obj = kind === 'gown' ? makeGown() : this.g.assets.clone(kind);
        const n = this.roomDir(f.d), pos = f.d.center.clone().addScaledVector(n, rnd(1.6, 2.2));
        const gy = this.g.world.groundAt(pos.x, pos.z, f.d.floor * FH + 0.5, 0.8) ?? f.d.floor * FH;
        f.gy = gy; f.kind = kind; f.obj = obj; f.base = kind === 'gown' ? gy + 1.55 : gy + 1.0; f.spin = rnd(-0.4, 0.4);
        obj.position.set(pos.x, f.base, pos.z); obj.rotation.y = rnd(0, 6.28);
        if (kind !== 'gown') obj.rotation.z = rnd(-0.3, 0.3);
        this.g.groups[f.d.floor].add(obj); f.state = 'float';
      } else if (f.state === 'float') {
        f.obj.position.y = f.base + Math.sin(t * 1.1 + f.spin * 9) * 0.05;
        f.obj.rotation.y += dt * f.spin;
        if (f.d.opened) { f.state = 'fall'; f.vy = 0; this.fired(8, [12, 20]); }
      } else if (f.state === 'fall') {
        f.vy -= 9.8 * dt; f.obj.position.y += f.vy * dt;
        const floorY = f.kind === 'gown' ? f.gy + 0.05 : f.gy;
        if (f.kind === 'gown') { f.obj.rotation.x = Math.min(Math.PI / 2 - 0.1, f.obj.rotation.x + dt * 2.2); }
        if (f.obj.position.y <= floorY) {
          f.obj.position.y = floorY; f.state = 'down';
          if (f.kind === 'gown') { f.obj.rotation.x = Math.PI / 2 - 0.08; f.obj.scale.set(1, 1, 0.35); this.g.audio.cloth?.(); this.hiss(f.obj.position); }
          else { f.obj.rotation.z = rnd(-0.5, 0.5) + (Math.random() < 0.5 ? 1.45 : 0); f.obj.position.y = floorY + 0.05; this.g.audio.crash(f.obj.position, 'metal'); }
          this.g.controller.impulse(0.35);
        }
      }
    }
  }

  // ---- 9：亮著燈的房間（走廊）與外面看到亮著的窗 ----
  updateLit(dt, t, p, floor) {
    for (const L of this.litRooms) {
      if (!L.on) continue;
      if (L.d.floor === floor && (L.d.open || L.d.center.distanceTo(p.clone().setY(L.d.center.y)) < 2.6)) {
        L.on = false; this.g.audio.buzz?.(L.d.center, 0.25); if (L.fade > 0.5) this.dir.mark(9);
      }
    }
    for (const L of this.litRooms) {
      if (!L.on && L.fade > 0) { L.fade = Math.max(0, L.fade - dt * 4); }
      const k = L.on ? 0.86 + 0.14 * Math.sin(t * 37 + L.d.a) * (Math.random() < 0.02 ? 1 : 0.2) : L.fade * (Math.random() < 0.5 ? 1 : 0.2);
      L.glow.material.opacity = 0.9 * k; L.spill.material.opacity = k;
      L.grp.visible = L.on || L.fade > 0;
    }
    const out = g_out(this.g);
    for (const L of this.litWindows) {
      const w = L.w;
      if (L.on && out) {
        const hd = Math.hypot(w.c.x - p.x, w.c.z - p.z);
        if (this.inViewNoRay(w.c, 0.35)) L.seenT += dt;
        if (hd < 9 || L.seenT > L.flick * 0.3 + 3) { L.on = false; this.dir.mark(9); }
      }
      if (!L.on) L.fade = Math.max(0, L.fade - dt * 3);
      L.m.visible = out && (L.on || L.fade > 0);
      L.m.material.opacity = 0.55 * (L.on ? 0.85 + 0.15 * Math.sin(t * 50 + L.flick) * (Math.sin(t * 0.7 + L.flick) > 0.95 ? 1 : 0.1) : L.fade * (Math.random() < 0.5 ? 1 : 0));
    }
  }
  inViewNoRay(pt, ang) { const cam = this.g.camera; this._v.copy(pt).sub(cam.position).normalize(); cam.getWorldDirection(this._w); return this._v.dot(this._w) > Math.cos(ang); }

  // ---- 10：東西從樓梯滾下來 ----
  tryStairs(p, floor) {
    for (const s of this.stairs) {
      if (s.done || s.floor !== floor) continue;
      if (Math.abs(p.x - s.bottom.x) > 2.4 || p.z > 14.4 || p.z < 10.0 || this._f.z < 0.55) continue;
      if (!this.inView(s.top.clone().setY(s.top.y + 0.3), 0.7, 12)) continue;
      s.done = true;
      const r = makeRoller(Math.random() < 0.7 ? 'ball' : 'can');
      const x = s.bottom.x + rnd(-0.5, 0.5);
      r.position.set(x, s.top.y + r.userData.r, s.top.z); this.g.scene.add(r);
      this.anims.push({ kind: 'roll', o: r, s, x, z: s.top.z, v: 1.6, step: -1, rest: 0 });
      this.fired(10); return true;
    }
    return false;
  }

  // ---- 11：窗外白影閃過 ----
  tryWindowPass(p, floor, dt) {
    this.passT -= dt; if (this.passT > 0 || g_out(this.g) || !this.passFloors.has(floor)) return false;
    this.passT = 0.4;
    for (const w of this.windows) {
      if (w.f !== floor) continue;
      const d = Math.hypot(w.c.x - p.x, w.c.z - p.z); if (d < 1.8 || d > 7) continue;
      if (!this.inView(w.inside, 0.35, 8)) continue;
      this.passFloors.delete(floor);
      const tan = new THREE.Vector3(-w.out.z, 0, w.out.x), c = w.c.clone().addScaledVector(w.out, 1.3); c.y = w.f * FH + w.sill + 0.55;
      const s = Math.random() < 0.5 ? 1 : -1;
      this.spawnFigure(c.clone().addScaledVector(tan, -2.6 * s), c.clone().addScaledVector(tan, 2.6 * s), rnd(0.35, 0.5), 1.8, 0.85);
      this.g.audio.whisperSwell(c); this.g.controller.impulse(0.3);
      this.fired(11); return true;
    }
    return false;
  }

  // ---- 12：門自己慢慢打開 ----
  tryAutoOpen(p, floor) {
    for (const d of this.autoOpen) {
      if (d.floor !== floor || d.open || d.autoDone) continue;
      const dist = d.center.distanceTo(p.clone().setY(d.center.y)); if (dist < 3.5 || dist > 10) continue;
      if (!this.inView(d.center, 0.55, 11)) continue;
      d.autoDone = true; d.toggle(false); d.speed = 0.45;
      this.g.audio.doorCreak(d.center, 3.4);
      this.fired(12); return true;
    }
    return false;
  }
  // ---- 13：身後的門自己甩上 ----
  trySlam(p, floor) {
    if (!this.slamFloors.has(floor)) return false;
    for (const d of Object.values(this.g.doors)) {
      if (d.floor !== floor || !d.open || d.locked || Math.abs(d.angle) < 1.2) continue;
      const to = this._v.copy(d.center).sub(p).setY(0), dist = to.length(); to.normalize();
      if (dist < 2.6 || dist > 8 || to.dot(this._f) > -0.25) continue;
      this.slamFloors.delete(floor);
      d.toggle(true); d.speed = 4.5;
      setTimeout(() => { this.g.audio.doorClose(d.center); this.g.audio.knock(d.center, 1, true); }, 380);
      this.g.controller.impulse(0.55); this.g.flash.flicker(0.4);
      this.fired(13); return true;
    }
    return false;
  }

  // ---- 14：物品自己在動 ----
  tryUsable(p, floor) {
    for (const u of this.usable) {
      if (u.done || u.floor !== floor || !u.obj.parent || !u.obj.children.length) continue; // 模型還在背景下載就先跳過
      const wp = u.obj.getWorldPosition(this._w.clone()); const dist = wp.distanceTo(p.clone().setY(wp.y));
      if (dist < 3.5 || dist > 12) continue;
      if (!this.inView(wp.clone().setY(wp.y + 0.6), 0.55, 13)) continue;
      u.done = true;
      const kind = /wheelchair|cart/.test(u.name) ? 'roll' : u.name === 'metal_stool_01' ? 'spin' : 'rock';
      const o = u.obj;
      this.anims.push({ kind: 'use', how: kind, o, t: 0, dur: kind === 'roll' ? 2.4 : kind === 'spin' ? 3.2 : 3.6, p0: o.position.clone(), r0: o.rotation.clone(), dir: new THREE.Vector3(Math.sin(o.rotation.y), 0, Math.cos(o.rotation.y)).multiplyScalar(Math.random() < 0.5 ? 1 : -1) });
      if (kind === 'roll') this.g.audio.rollLoop(wp, 2.6); else this.g.audio.doorCreak(wp, kind === 'spin' ? 2.4 : 1.4);
      this.fired(14); return true;
    }
    return false;
  }

  // ---- 16：遠處白影跑過走廊 ----
  tryRunner(p, floor, dt) {
    this.runT -= dt; if (this.runT > 0 || g_out(this.g) || !this.runFloors.has(floor)) return false;
    this.runT = 0.5;
    const cam = this.g.camera, W = this.g.world, d = rnd(11, 19);
    if (W.raycast(cam.position, this._f, d + 1) < d + 0.5) return false; // 前方要夠空
    const c = cam.position.clone().addScaledVector(this._f, d); c.y = floor * FH;
    const side = new THREE.Vector3(-this._f.z, 0, this._f.x), up = c.clone(); up.y += 1.1;
    const l = W.raycast(up, side, 2.2), r = W.raycast(up, side.clone().negate(), 2.2);
    if (l < 1.0 || r < 1.0) return false; // 走廊寬度夠白影橫越
    this.runFloors.delete(floor);
    c.y += 0.9;
    const a0 = c.clone().addScaledVector(side, Math.min(l - 0.25, 2)), a1 = c.clone().addScaledVector(side, -Math.min(r - 0.25, 2));
    if (Math.random() < 0.5) this.spawnFigure(a0, a1, rnd(0.4, 0.55), 1.7, 0.7); else this.spawnFigure(a1, a0, rnd(0.4, 0.55), 1.7, 0.7);
    for (let i = 0; i < 4; i++) setTimeout(() => this.g.audio.footstep(c, 'concrete', true), i * 140);
    this.fired(16); return true;
  }

  // ---- 18：手電筒熄滅，耳邊呼吸 ----
  tryKill(p, floor) {
    if (!this.killFloors.has(floor) || g_out(this.g) || this.dir.floorTime < 20 || !this.g.flash.on) return false;
    this.killFloors.delete(floor);
    const g = this.g; g.flash.flicker(0.5);
    setTimeout(() => { g.flash.kill(2.8); const b = p.clone().addScaledVector(this._f, -0.8); b.y += 1.5; g.audio.whisperSwell(b); g.audio.heartbeat?.(5); }, 500);
    this.fired(18, [25, 40]); return true;
  }

  // ---- 15：掀開白布 ----
  updateBodies(dt, floor) {
    for (const b of this.bodies) {
      if (b.state === 'flipping') {
        b.t += dt; const k = Math.min(1, b.t / 0.8); this.setBodyShape(b, k * k * (3 - 2 * k));
        if (k >= 1) { b.state = 'empty'; b.away = 0; this.g.hud.subtitle('白布底下……什麼都沒有。', 3.2); this.g.audio.tinnitus(1.8); this.fired(15, [14, 24]); }
      } else if (b.state === 'empty' && b.revive && b.floor === floor) {
        // 轉頭不看一陣子，白布又鼓起來了
        const vis = this.inView(b.wp, 0.85, 14), dist = b.wp.distanceTo(this.g.camera.position);
        if (!vis && dist > 2.5) b.away += dt; else b.away = 0;
        if (b.away > 5) { this.setBodyShape(b, 0); b.state = 'revived'; b.seen = false; }
      } else if (b.state === 'revived' && !b.seen && b.floor === floor && this.inView(b.wp, 0.6, 10)) {
        b.seen = true; this.g.audio.sting(0.7); this.g.controller.impulse(0.3); b.item.enabled = true; b.state = 'covered'; b.revive = false;
      }
    }
  }

  // ---- 17：簾子／屏風無風飄動，靠近就停 ----
  updateCurtains(dt, t, floor) {
    for (const c of this.curtains) {
      if (c.floor !== floor || c.state === 'stopped') continue;
      const dist = c.wp.distanceTo(this.g.camera.position);
      if (c.state === 'idle' && dist > 3.5 && dist < 13 && this.cool < 18 && this.inView(c.wp, 0.6, 14)) { c.state = 'sway'; }
      if (c.state === 'sway') {
        if (this.inView(c.wp, 0.75, 15)) c.seen += dt;
        if (dist < 3.0) { c.state = 'stopped'; this.applyCurtain(c, t, 0); if (c.seen > 1) { this.dir.mark(17); this.g.audio.whisperSwell(c.wp); } continue; }
        c.amp = Math.min(1, c.amp + dt * 0.6);
        this.applyCurtain(c, t, c.amp);
      }
    }
  }
  applyCurtain(c, t, amp) {
    if (c.kind === 'screen') { c.obj.children.forEach((pnl, i) => { pnl.rotation.y = c.rots[i] + amp * 0.12 * Math.sin(t * 1.6 + i * 1.3); }); return; }
    const pos = c.mesh.geometry.attributes.position, a = pos.array, h = c.mesh.userData.h || 2.2;
    for (let i = 0; i < pos.count; i++) {
      const x = c.base[i * 3], y = c.base[i * 3 + 1], w = Math.max(0, (h / 2 - y) / h);
      a[i * 3 + 2] = c.base[i * 3 + 2] + amp * w * w * (0.22 * Math.sin(t * 1.9 + x * 2.2) + 0.08 * Math.sin(t * 3.1 + x * 5 + y * 2));
    }
    pos.needsUpdate = true;
  }

  // ---------- 動畫 ----------
  updateSprites(dt, cam) {
    for (let i = this.sprites.length - 1; i >= 0; i--) {
      const s = this.sprites[i]; s.t += dt; const k = Math.min(1, s.t / s.dur);
      s.m.position.lerpVectors(s.from, s.to, k);
      s.m.lookAt(cam.position.x, s.m.position.y, cam.position.z);
      // 側面走路的圖是面向右邊；在畫面上往左移動時左右翻轉
      if (s.mv) { this._v.set(1, 0, 0).applyQuaternion(cam.quaternion); s.m.scale.x = s.mv.dot(this._v) < 0 ? -1 : 1; }
      s.m.material.opacity = (s.m.material.userData.o0 ??= s.m.material.opacity) * Math.min(1, Math.sin(k * Math.PI) * 2.2);
      if (k >= 1) { s.m.removeFromParent(); s.m.geometry.dispose(); s.m.material.dispose(); this.sprites.splice(i, 1); }
    }
  }
  updateAnims(dt) {
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i];
      if (a.kind === 'roll') {
        const r = a.o.userData.r, s = a.s, y0 = s.bottom.y;
        a.z -= a.v * dt; a.o.rotation.x -= (a.v * dt) / r;
        let y;
        if (a.z > 18) y = s.top.y; // 平台
        else if (a.z > 14.5) {
          const u = (a.z - 14.5) / 3.5, step = Math.floor(u * 12);
          if (step !== a.step) { a.step = step; this.thud(a.o.position, false); a.v = Math.min(3.2, a.v + 0.12); }
          const fr = u * 12 - step; y = y0 + (step + 1) * (FH / 2 / 12) + Math.sin(fr * Math.PI) * 0.05;
        } else { y = y0; a.v = Math.max(0, a.v - dt * 0.9); if (a.v === 0) a.rest += dt; }
        a.o.position.set(a.x, y + r, a.z);
        if (a.rest > 25) { a.o.removeFromParent(); this.anims.splice(i, 1); }
      } else if (a.kind === 'fall') {
        a.vy -= 9.8 * dt; a.o.position.addScaledVector(a.v, dt); a.o.position.y += a.vy * dt; a.o.rotation.x += dt * 4; a.o.rotation.z += dt * 2.5;
        a.v.multiplyScalar(Math.max(0, 1 - dt * 1.5));
        if (a.o.position.y <= a.gy + 0.03) { a.o.position.y = a.gy + 0.03; a.o.rotation.x = Math.round(a.o.rotation.x / Math.PI) * Math.PI; a.o.rotation.z = 0; this.thud(a.o.position, false); this.anims.splice(i, 1); }
      } else if (a.kind === 'use') {
        a.t += dt; const k = Math.min(1, a.t / a.dur), e = Math.sin(k * Math.PI);
        if (a.how === 'roll') { a.o.position.copy(a.p0).addScaledVector(a.dir, 1.1 * (k * k * (3 - 2 * k))); }
        else if (a.how === 'spin') { a.o.rotation.y = a.r0.y + (1 - (1 - k) * (1 - k)) * Math.PI * 4; }
        else { a.o.rotation.x = a.r0.x + Math.sin(a.t * 5.5) * 0.16 * e; }
        if (k >= 1) { if (a.how === 'rock') a.o.rotation.x = a.r0.x; this.anims.splice(i, 1); }
      }
    }
  }
}

function g_out(g) { return !!g.outdoor || g.floor >= 7; }
