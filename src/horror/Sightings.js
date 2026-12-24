// 遠處一閃的鬼影（所有站著的鬼都走這裡，規則只有一套）：
//   只在離玩家很遠、看得到又站得住的地方出現；腳踩在地上、不飄不滑；
//   被看到約一秒就不見，玩家往前靠近（小於 near）馬上消失。找不到夠遠的位置就不出現。
import * as THREE from 'three';
import { hauntTex, HAUNT_STYLE } from './HauntArt.js';
import { ReliefGhost } from './ReliefGhost.js';
import { FH } from '../world/BuildKit.js';

export const FAR = 11, NEAR = 9; // 最近出現距離／靠近到這裡就消失（公尺）
const GLOW = 0x5c5654; // 手電筒照不到那麼遠：讓人影自己透出一點微光，看得出是誰、又不會像貼紙
const rnd = (a, b) => a + Math.random() * (b - a);
const blank = () => { const c = document.createElement('canvas'); c.width = c.height = 4; return new THREE.CanvasTexture(c); };
const UP = new THREE.Vector3(0, 1, 0), SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => new THREE.Vector3(x, 0, z));

export class Sightings {
  constructor(game) {
    this.g = game; this.pool = new Map(); this.cur = null; this.log = [];
    this._a = new THREE.Vector3(); this._b = new THREE.Vector3(); this._f = new THREE.Vector3();
  }
  get active() { return !!this.cur; }
  dist(p) { const c = this.g.camera.position; return Math.hypot(p.x - c.x, p.z - c.z); }

  /** 看得到嗎：在視線角度內、中間沒有牆 */
  sees(p, ang = 0.6) {
    const cam = this.g.camera, d = this._a.copy(p).sub(cam.position), len = d.length(); d.normalize();
    cam.getWorldDirection(this._f);
    return d.dot(this._f) > Math.cos(ang) && this.g.world.raycast(cam.position, d, len) > len - 0.3;
  }
  /** 這個位置站得住：腳下是地板，膝蓋與胸口高度四周都沒有卡到東西 */
  stands(x, y, z) {
    const W = this.g.world;
    if (Math.abs(W.groundAt(x, z, y, 0.4) - y) > 0.12) return false;
    for (const h of [0.45, 1.25]) { this._b.set(x, y + h, z); for (const s of SIDES) if (W.raycast(this._b, s, 0.42) < 0.4) return false; }
    return true;
  }
  /** 前方視線內很遠的一個落腳點（y＝地板），沒有就回傳 null。每 0.2 秒最多找一次，不拖慢走路 */
  far(min = FAR, max = 18) {
    const now = performance.now();
    if (now - (this.farT ?? -1e9) > 200) { this.farT = now; this.farP = this.scan(); }
    const p = this.farP; if (!p) return null;
    const d = this.dist(p); return d >= min && d <= max ? p.clone() : null;
  }
  scan() {
    const g = this.g, cam = g.camera, f = cam.getWorldDirection(new THREE.Vector3()).setY(0).normalize();
    const y = g.outdoor || g.floor >= 7 ? g.controller.pos.y : g.floor * FH;
    if (Math.abs(g.controller.pos.y - y) > 0.3) return null; // 在樓梯上
    for (let k = 0; k < 8; k++) {
      const u = rnd(-1, 1), d = f.clone().applyAxisAngle(UP, 0.32 * u * Math.abs(u)); // 走廊很窄：多半往正前方找
      const free = g.world.raycast(cam.position, d, 19);
      if (free < FAR + 0.6) continue;
      const p = cam.position.clone().addScaledVector(d, rnd(FAR + 0.2, Math.min(18, free - 0.6))); p.y = y;
      if (this.stands(p.x, y, p.z)) return p;
    }
    return null;
  }
  mesh(name, tex, h, color) {
    let m = this.pool.get(name + h);
    if (!m) { m = new ReliefGhost(tex || hauntTex(name, blank), h, { color, mistTex: hauntTex('smoke.png', blank) }); m.visible = false; m.material.emissive.set(GLOW); this.g.scene.add(m); this.pool.set(name + h, m); }
    return m;
  }
  /**
   * p：腳下的位置。o.name 圖檔、o.h 身高、o.cy 中心離地高度（預設身高的一半＝站在地上）、
   * o.hold 看到後停留秒數、o.near 靠近到幾公尺就消失、o.onSeen／o.onGone
   */
  show(p, o) {
    if (this.cur || this.dist(p) < (o.near ?? NEAR)) return false;
    const h = o.h ?? 1.68, m = this.mesh(o.name, o.tex, h, o.color);
    if (!m.tex.userData.real) return false; // 圖還在下載：這次不出現
    m.position.set(p.x, p.y + (o.cy ?? h / 2), p.z); m.yaw = null; m.material.opacity = 0; m.visible = true;
    this.cur = { m, o, t: 0, seen: 0, out: 0, f: this.g.floor, head: m.position.clone().setY(p.y + 1.45) };
    this.log.push([o.name, +this.dist(p).toFixed(1)]);
    return true;
  }
  /** 開場後先把會用到的人影做好（一次一個、閒置時），第一次出現才不會卡一下 */
  prepare(list) { this.todo = list; }
  idle() {
    const T = this.todo; if (!T?.length || this.cur) return;
    const [name, h, color] = T[0], m = this.mesh(name, null, h, color);
    if (!m.tex.userData.real) { T.push(T.shift()); return; } // 圖還沒下載好，先換下一個
    if (m.tex.image !== m._img) { m.rebuild(); return; }
    const R = this.g.R.renderer; R.initTexture(m.tex); R.compileAsync(m, this.g.camera, this.g.scene).catch(() => {}); T.shift();
  }
  clear() { if (!this.cur) return; this.cur.m.visible = false; this.cur = null; }
  update(dt, t) {
    const S = this.cur; if (!S) return this.idle();
    const { m, o } = S; S.t += dt;
    m.tick(dt, t, this.g.camera.position, 0);
    m.material.emissiveIntensity = (HAUNT_STYLE.farGlow ?? 3) * Math.max(1, this.dist(m.position) / 11) ** 2; // 越遠霧越重，補回來才看得清楚
    if (this.g.floor !== S.f) return this.clear();
    if (!S.out) {
      if (this.sees(S.head)) { if (!S.seen) o.onSeen?.(m.position); S.seen += dt; }
      if (this.dist(m.position) < (o.near ?? NEAR) || S.seen > (o.hold ?? 1.1) || S.t > 5) { S.out = S.t; if (S.seen) o.onGone?.(m.position); }
    }
    m.material.opacity = S.out ? 0.96 * Math.max(0, 1 - (S.t - S.out) / 0.12) : 0.96 * Math.min(1, S.t / 0.18);
    if (S.out && S.t - S.out > 0.12) this.clear();
  }
}
