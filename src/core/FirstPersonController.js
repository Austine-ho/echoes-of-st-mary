// Body-Cam 第一人稱控制：鍵鼠 + 手機虛擬搖桿／滑動視角、慣性、呼吸晃動、蹲下與攀爬軌道
import * as THREE from 'three';

const STAND = 1.55, RADIUS = 0.28;

export class FirstPersonController {
  constructor(camera, world, dom) {
    this.camera = camera; this.world = world; this.dom = dom;
    this.pos = new THREE.Vector3();   // 腳底
    this.vel = new THREE.Vector3();
    this.yaw = 0; this.pitch = 0;
    this.height = STAND; this.targetHeight = STAND;
    this.keys = {}; this.move = new THREE.Vector2(); this.run = false;
    this.enabled = false; this.script = null;
    this.bobPhase = 0; this.bob = new THREE.Vector2(); this.shake = 0;
    this.onStep = null; this.lookSens = 0.0022; this.touchSens = 0.0048;
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; this.look = { id: null, x: 0, y: 0 };
    this.vy = 0; this.grounded = true; this.distance = 0;
    this.bindKeys(); this.bindMouse(); this.bindTouch();
  }

  teleport(x, y, z, yaw = 0) { this.pos.set(x, y, z); this.yaw = yaw; this.pitch = 0; this.vel.set(0, 0, 0); }

  bindKeys() {
    addEventListener('keydown', (e) => { this.keys[e.code] = true; if (e.code === 'ShiftLeft') this.run = true; });
    addEventListener('keyup', (e) => { this.keys[e.code] = false; if (e.code === 'ShiftLeft') this.run = false; });
  }
  bindMouse() {
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled || document.pointerLockElement !== this.dom) return;
      this.rotate(e.movementX * this.lookSens, e.movementY * this.lookSens);
    });
  }
  rotate(dx, dy) {
    this.yaw -= dx; this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -1.35, 1.35);
  }
  bindTouch() {
    const el = this.dom;
    const knob = () => document.getElementById('joy-knob'), base = () => document.getElementById('joy-base');
    el.addEventListener('touchstart', (e) => {
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && this.joy.id === null) {
          Object.assign(this.joy, { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 });
          const b = base(); if (b) { b.style.left = t.clientX + 'px'; b.style.top = t.clientY + 'px'; b.classList.add('active'); }
        } else if (this.look.id === null) {
          Object.assign(this.look, { id: t.identifier, x: t.clientX, y: t.clientY });
        }
      }
      e.preventDefault();
    }, { passive: false });
    el.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          let dx = t.clientX - this.joy.ox, dy = t.clientY - this.joy.oy;
          const m = Math.hypot(dx, dy), R = 55;
          if (m > R) { dx *= R / m; dy *= R / m; }
          this.joy.x = dx / R; this.joy.y = dy / R;
          const k = knob(); if (k) k.style.transform = `translate(${dx}px,${dy}px)`;
        } else if (t.identifier === this.look.id) {
          if (this.enabled) this.rotate((t.clientX - this.look.x) * this.touchSens, (t.clientY - this.look.y) * this.touchSens);
          this.look.x = t.clientX; this.look.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joy.id) {
          this.joy.id = null; this.joy.x = this.joy.y = 0;
          const k = knob(); if (k) k.style.transform = '';
          const b = base(); if (b) b.classList.remove('active');
        }
        if (t.identifier === this.look.id) this.look.id = null;
      }
    };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }

  /** 以軌道腳本移動（蹲鑽、攀爬、自動演出）：points 為 [x,y(腳底),z]，heights 為攝影機高度 */
  playScript({ points, duration, heights, lookYaw, bobAmp = 0, onStep, onDone }) {
    this.script = { points: points.map((p) => new THREE.Vector3(...p)), duration, heights, t: 0, lookYaw, bobAmp, onStep, onDone, lastStep: 0 };
    this.vel.set(0, 0, 0);
  }

  impulse(v) { this.shake = Math.max(this.shake, v); }

  update(dt, t) {
    const cam = this.camera;
    if (this.script) {
      const s = this.script;
      s.t += dt;
      const u = Math.min(1, s.t / s.duration);
      const seg = u * (s.points.length - 1), i = Math.min(s.points.length - 2, Math.floor(seg)), f = seg - i;
      const e = f * f * (3 - 2 * f);
      this.pos.lerpVectors(s.points[i], s.points[i + 1], e);
      const hs = s.heights, hi = u * (hs.length - 1), h0 = Math.min(hs.length - 2, Math.floor(hi));
      this.height = THREE.MathUtils.lerp(hs[h0], hs[h0 + 1], hi - h0);
      if (s.lookYaw !== undefined) this.yaw += (s.lookYaw - this.yaw) * (1 - Math.exp(-dt * 3));
      this.bob.set(Math.sin(s.t * 6) * s.bobAmp * 0.5, Math.abs(Math.sin(s.t * 6)) * s.bobAmp);
      const stepIdx = Math.floor(s.t * 2.2);
      if (stepIdx !== s.lastStep) { s.lastStep = stepIdx; s.onStep?.(); }
      if (u >= 1) { this.script = null; this.vy = 0; s.onDone?.(); }
    } else if (this.enabled) {
      const k = this.keys;
      let fx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + this.joy.x;
      let fz = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0) + this.joy.y;
      const m = Math.hypot(fx, fz); if (m > 1) { fx /= m; fz /= m; }
      const joyRun = Math.hypot(this.joy.x, this.joy.y) > 0.95;
      const speed = (this.run || joyRun ? 3.3 : 1.85) * (this.height < 1.2 ? 0.5 : 1);
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const wx = (fx * cos + fz * sin) * speed, wz = (-fx * sin + fz * cos) * speed;
      const acc = 1 - Math.exp(-dt * 7);
      this.vel.x += (wx - this.vel.x) * acc; this.vel.z += (wz - this.vel.z) * acc;
      const np = this.pos.clone();
      np.x += this.vel.x * dt; np.z += this.vel.z * dt;
      this.world.resolve(np, RADIUS, this.pos.y, this.height + 0.15);
      // 地面
      const g = this.world.groundAt(np.x, np.z, this.pos.y);
      if (g === -Infinity) { np.x = this.pos.x; np.z = this.pos.z; } // 不允許走出地面
      else {
        if (g < this.pos.y - 0.02) { this.vy -= 9.8 * dt; np.y = Math.max(g, this.pos.y + this.vy * dt); if (np.y === g) this.vy = 0; }
        else { np.y = THREE.MathUtils.lerp(this.pos.y, g, 1 - Math.exp(-dt * 18)); this.vy = 0; }
      }
      const moved = Math.hypot(np.x - this.pos.x, np.z - this.pos.z);
      this.pos.copy(np);
      this.distance += moved;
      const hs = moved / Math.max(dt, 1e-4);
      // 步伐晃動
      const prev = this.bobPhase;
      this.bobPhase += moved * (this.run ? 2.4 : 2.9);
      if (Math.floor(prev / Math.PI) !== Math.floor(this.bobPhase / Math.PI) && hs > 0.3) this.onStep?.(hs > 2.5);
      const amp = Math.min(1, hs / 2) * (this.run ? 0.045 : 0.03);
      const bk = 1 - Math.exp(-dt * 21); // 依時間平滑：不管每秒 30 還是 60 格，晃動都一樣順
      this.bob.x += (Math.sin(this.bobPhase) * amp * 0.6 - this.bob.x) * bk;
      this.bob.y += (Math.abs(Math.cos(this.bobPhase)) * amp - this.bob.y) * bk;
      this.height += (this.targetHeight - this.height) * (1 - Math.exp(-dt * 6));
    }
    // 呼吸 + 手持晃動 + 驚嚇震動
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const br = Math.sin(t * 1.4) * 0.006, sx = Math.sin(t * 0.73) * 0.004 + Math.sin(t * 1.9) * 0.002;
    const sh = this.shake * this.shake;
    cam.position.set(this.pos.x, this.pos.y + this.height + this.bob.y - 0.03 + br, this.pos.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw + sx + this.bob.x * 0.4 + (Math.random() - 0.5) * sh * 0.05;
    cam.rotation.x = this.pitch + br * 0.6 + (Math.random() - 0.5) * sh * 0.05;
    cam.rotation.z = this.bob.x * 0.25 + Math.sin(t * 0.5) * 0.004;
    cam.position.x += Math.cos(this.yaw) * this.bob.x;
    cam.position.z -= Math.sin(this.yaw) * this.bob.x;
  }

  get forward() { return new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)); }
}
