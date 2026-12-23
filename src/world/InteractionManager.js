// 射線／視線檢測 + 萬用 E 鍵：開關門（可慢推）、蹲下鑽過、攀爬、檢視線索、接電話…
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FH } from './BuildKit.js';

export class Door {
  /**
   * axis: 'x' 牆沿 X（門在 z=at）；'z' 牆沿 Z（門在 x=at）
   * a: 門中心沿牆的位置；into: 打開時門扇轉向的世界側（+1 / -1）
   */
  constructor(ctx, { floor, axis, at, a, w = 1.0, h = 2.1, into = 1, locked = false, glass = true, mat, name, metal = false }) {
    Object.assign(this, { ctx, floor, axis, at, a, w, h, into, locked, name, metal });
    this.angle = 0; this.target = 0; this.open = false; this.speed = 1.6; this.opened = false;
    const g = (this.pivot = new THREE.Group());
    const y0 = floor * FH;
    if (axis === 'x') { g.position.set(a - w / 2, y0, at); }
    else { g.position.set(at, y0, a - w / 2); g.rotation.y = -Math.PI / 2; }
    this.leaf = new THREE.Group(); g.add(this.leaf);
    const M = ctx.M, B = ctx.B, m = mat || (metal ? M.rustyPaint : M.door);
    const lw = w - 0.04, t = 0.045;
    const add = (geo, mm, x, y, z) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; this.leaf.add(o); return o; };
    const bx = (sx, sy, x, y) => add(new THREE.BoxGeometry(sx, sy, t), m, x, y, 0);
    const paneled = !glass && !metal && !mat && ctx.doorModel;
    if (paneled) { // 飯店：實木線板門（模型含黃銅門把、鉸鍊、門眼）
      const d = ctx.doorModel(); d.scale.set(lw, h / 2.1, 1); d.position.x = 0.02; this.leaf.add(d);
    } else if (glass && !metal) {
      const wy0 = 1.25, wy1 = 1.85, wx0 = 0.25, wx1 = lw - 0.25;
      bx(lw, wy0, lw / 2 + 0.02, wy0 / 2);
      bx(lw, h - wy1, lw / 2 + 0.02, (wy1 + h) / 2);
      bx(wx0, wy1 - wy0, wx0 / 2 + 0.02, (wy0 + wy1) / 2);
      bx(lw - wx1, wy1 - wy0, (wx1 + lw) / 2 + 0.02, (wy0 + wy1) / 2);
      const gl = add(new THREE.PlaneGeometry(wx1 - wx0, wy1 - wy0), ctx.frosted, (wx0 + wx1) / 2 + 0.02, (wy0 + wy1) / 2, 0);
      gl.castShadow = false;
      this.glassCenterLocal = new THREE.Vector3((wx0 + wx1) / 2 + 0.02, (wy0 + wy1) / 2, 0);
    } else {
      bx(lw, h, lw / 2 + 0.02, h / 2);
      if (metal) for (const yy of [0.4, 1.05, 1.7]) add(new THREE.BoxGeometry(lw - 0.1, 0.05, t + 0.02), M.rusty, lw / 2 + 0.02, yy, 0);
    }
    // 門把
    const hz = t / 2 + 0.03;
    if (!paneled) for (const s of [1, -1]) {
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12).rotateX(Math.PI / 2), B.chrome, lw - 0.08, 1.02, s * (t / 2 + 0.01));
      add(new RoundedBoxGeometry(0.13, 0.022, 0.022, 2, 0.008), B.chrome, lw - 0.13, 1.02, s * hz);
    }
    ctx.groups[floor].add(g);
    // 碰撞
    this.box = ctx.world.addBox(0, 0, 0, 0, 0, 0, 'door');
    this.updateBox(false);
    this.center = new THREE.Vector3(axis === 'x' ? a : at, y0 + 1.1, axis === 'x' ? at : a);
  }
  updateBox(isOpen) {
    const y0 = this.floor * FH, b = this.box, t = 0.08;
    b.minY = y0; b.maxY = y0 + this.h;
    if (!isOpen) {
      if (this.axis === 'x') Object.assign(b, { minX: this.a - this.w / 2, maxX: this.a + this.w / 2, minZ: this.at - t, maxZ: this.at + t });
      else Object.assign(b, { minX: this.at - t, maxX: this.at + t, minZ: this.a - this.w / 2, maxZ: this.a + this.w / 2 });
    } else {
      const h0 = this.a - this.w / 2, L = this.w * 0.95;
      if (this.axis === 'x') { const z0 = this.at, z1 = this.at + this.into * L; Object.assign(b, { minX: h0 - t, maxX: h0 + t, minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1) }); }
      else { const x0 = this.at, x1 = this.at + this.into * L; Object.assign(b, { minZ: h0 - t, maxZ: h0 + t, minX: Math.min(x0, x1), maxX: Math.max(x0, x1) }); }
    }
    // 重新放進空間雜湊
    this.ctx.world.rehash?.(b);
  }
  toggle(fast) {
    if (this.locked) return false;
    this.open = !this.open;
    const full = Math.PI * 0.5;
    const sign = this.axis === 'x' ? -this.into : this.into;
    this.target = this.open ? sign * full : 0;
    this.speed = fast ? 3.2 : 1.3;
    if (this.open) { this.updateBox(true); if (!this.opened) { this.opened = true; this.onFirstOpen?.(); } }
    return true;
  }
  update(dt) {
    const d = this.target - this.angle;
    if (Math.abs(d) > 0.001) {
      this.angle += Math.sign(d) * Math.min(Math.abs(d), dt * this.speed * (0.35 + Math.abs(d)));
      this.leaf.rotation.y = this.angle;
      if (!this.open && Math.abs(this.angle) < 0.02) this.updateBox(false);
    }
  }
  /** 門扇毛玻璃後方（房間內）的世界座標 */
  glassWorld(out = new THREE.Vector3()) { return this.leaf.localToWorld(out.copy(this.glassCenterLocal || new THREE.Vector3(0.5, 1.5, 0))); }
}

export class InteractionManager {
  constructor(camera, world, hud) {
    this.camera = camera; this.world = world; this.hud = hud;
    this.items = []; this.doors = []; this.current = null;
    this._d = new THREE.Vector3(); this._f = new THREE.Vector3();
  }
  add(item) { item.enabled = item.enabled ?? true; item.reach = item.reach ?? 2.1; this.items.push(item); return item; }
  addDoor(door, extra = {}) {
    this.doors.push(door);
    return this.add({
      type: 'door', door, pos: door.center, reach: 2.4, floor: door.floor, action: (it, fast) => this.onDoor?.(door, fast),
      get label() { return door.locked ? '門把' : door.open ? '關門' : '推開門'; },
      icon: 'door', ...extra,
    });
  }
  update(dt, playerFloor, busy) {
    for (const d of this.doors) d.update(dt);
    if (busy) { this.setCurrent(null); return; }
    const cam = this.camera;
    cam.getWorldDirection(this._f);
    let best = null, bestScore = Infinity;
    for (const it of this.items) {
      if (!it.enabled || (it.floor !== undefined && it.floor !== playerFloor)) continue;
      this._d.copy(it.pos).sub(cam.position);
      const dist = this._d.length();
      if (dist > it.reach) continue;
      const ang = Math.acos(THREE.MathUtils.clamp(this._d.dot(this._f) / dist, -1, 1));
      const tol = Math.atan2(it.size ?? 0.45, dist) + 0.12;
      if (ang > tol) continue;
      // 遮擋
      if (it.type !== 'door') {
        // 放在家具上的小物件（病歷、紙條）允許較大的遮擋容差，避免被家具碰撞盒擋住
        const hit = this.world.raycast(cam.position, this._d.clone().normalize(), dist);
        if (hit < dist - (it.noOcclude ? 1.0 : 0.35)) continue;
      }
      const score = ang * 2 + dist * 0.2;
      if (score < bestScore) { bestScore = score; best = it; }
    }
    this.setCurrent(best);
  }
  setCurrent(it) {
    if (it === this.current && it?.type !== 'door') return;
    this.current = it;
    this.hud.setPrompt(it ? it.label : null, it?.icon);
  }
  trigger(fast) {
    const it = this.current;
    if (!it) return false;
    it.action?.(it, fast);
    this.hud.setPrompt(it.enabled ? it.label : null, it.icon);
    return true;
  }
}
