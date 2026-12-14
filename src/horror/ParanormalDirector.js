// 靈異導演：依樓層、停留時間、視線角度與冷卻時間，調度 7 大恐怖事件（低頻率、高質感）
import * as THREE from 'three';
import { GhostClothEntity } from './GhostClothEntity.js';
import { GlassSilhouette, PropDrop, PhoneEvent, CRTEvent, Knocker } from './ScriptedScares.js';
import { FH } from '../world/BuildKit.js';

export const EVENT_NAMES = ['白衣飄浮靈體', '毛玻璃白影', '開門瞬間消散', '身後物體墜落', '門後敲門聲', '斷線電話鈴響', 'CRT 電視自啟',
  // 隨機靈異（RandomHaunts）
  '窗內白衣人影', '漂浮後掉落的東西', '亮著燈的房間', '滾下樓梯的東西', '窗外白影閃過', '自己打開的門', '身後甩上的門', '自己在動的物品', '白布下的空床', '遠處跑過的白影', '無風飄動的簾子', '手電筒熄滅',
  '點燃的蠟燭', '燃著的香', '鼓起的棉被', '櫃子裡的東西', '自己打開的收音機', '鬼火', '具現化的鬼'];

export class ParanormalDirector {
  constructor(game, anchors) {
    this.g = game; this.a = anchors;
    const { scene, audio } = game;
    this.ghost = new GhostClothEntity(scene);
    this.silhouette = new GlassSilhouette(scene);
    this.eventLight = game.eventLight;
    // 每次遊玩隨機：只有部分地點會出事（最後的天台靈體一定保留）
    anchors.ghostSpots = anchors.ghostSpots.filter((s) => s.final || Math.random() < 0.65);
    this.drops = anchors.drops.filter(() => Math.random() < 0.75).map((d) => new PropDrop(d, audio));
    this.phones = anchors.phones.map((p) => new PhoneEvent(p, audio));
    this.phones.forEach((ph) => { ph.skip = Math.random() < 0.3; ph.wait = 10 + Math.random() * 35; });
    this.tvs = anchors.tvs.map((t) => new CRTEvent(t, audio, this.eventLight));
    // 電視：一半「走近才自己打開」，一半「遠遠就聽到在播，走近就關掉」
    this.tvs.forEach((tv) => { tv.mode = Math.random() < 0.5 ? 'near' : 'playing'; });
    this.knockers = anchors.knockDoors.map((d) => new Knocker(d, audio));
    this.cool = 12; this.witnessed = new Set(); this.floorTime = 0; this.lastFloor = 0;
    this.ghostSpotDone = new Set(); this.glassDone = new Set(); this.dissolveFloors = new Set(); this.phoneFloors = new Set();
    this.ghostCtx = null;
    this._v = new THREE.Vector3(); this._f = new THREE.Vector3();
    // 開門瞬間消散：掛在門的開啟上
    for (const d of anchors.dissolveDoors) d.onFirstOpen = () => this.onDoorOpen(d);
    // 電話互動
    this.phones.forEach((ph) => {
      game.interact.add({ type: 'phone', pos: ph.a.pos, floor: ph.a.floor, label: '接起話筒', icon: 'phone', size: 0.3, reach: 2.2, get enabled() { return ph.ringing; }, set enabled(v) {}, action: () => { ph.pickup(); game.hud.subtitle('（話筒裡只有沉重的呼吸聲與電流雜訊……）', 6); } });
    });
  }

  mark(i) { if (!this.witnessed.has(i)) { this.witnessed.add(i); } }
  ready() { return this.cool <= 0 && !this.busy(); }
  busy() { return this.ghostCtx || this.tvs.some((t) => t.state === 'on' && t.dur < 999); }
  spend(c = 22) { this.cool = c + Math.random() * 14; }

  onDoorOpen(door) {
    if (this.dissolveFloors.has(door.floor) || this.ghostCtx) return;
    this.dissolveFloors.add(door.floor);
    // 房間中央、背對門口
    const n = door.axis === 'x' ? new THREE.Vector3(0, 0, door.into) : new THREE.Vector3(door.into, 0, 0);
    const p = door.center.clone().addScaledVector(n, 2.6); p.y = door.floor * FH + 0.02;
    const yaw = Math.atan2(n.x, n.z);
    this.ghost.show(p, yaw, 0);
    setTimeout(() => {
      this.ghost.dissolve(0.6);
      this.g.audio.tinnitus(3.2); this.g.audio.whisperSwell(p.clone().setY(p.y + 1.4));
      this.g.flash.flicker(0.7); this.g.controller.impulse(0.5);
      this.mark(2); this.spend(18);
    }, 260);
  }

  update(dt, t) {
    const g = this.g, p = g.controller.pos, cam = g.camera, floor = g.floor;
    if (floor !== this.lastFloor) { this.lastFloor = floor; this.floorTime = 0; }
    this.floorTime += dt; this.cool -= dt;
    cam.getWorldDirection(this._f); this._f.y = 0; this._f.normalize();

    this.ghost.update(dt, t); this.silhouette.update(dt);
    this.drops.forEach((d) => d.update(dt)); this.phones.forEach((ph) => ph.update(dt)); this.tvs.forEach((tv) => tv.update(dt, t));

    // ---- 事件 1：白衣飄浮靈體 ----
    if (this.ghostCtx) this.updateGhost(dt);
    else if (this.ready()) for (const s of this.a.ghostSpots) {
      if (s.floor !== floor || this.ghostSpotDone.has(s) || !s.trigger(p)) continue;
      this.ghostSpotDone.add(s);
      this.ghost.show(s.pos, s.yaw, s.final ? 0.25 : 0.3);
      this.ghostCtx = { spot: s, t: 0, lit: false, litT: 0, unlitT: 0, seen: false };
      break;
    }

    // ---- 事件 2：毛玻璃白影（只在視野邊緣）----
    if (this.ready()) for (const d of this.a.glassDoors) {
      if (d.floor !== floor || d.open || this.glassDone.has(d)) continue;
      const gw = d.glassWorld(this._v); const to = gw.clone().sub(cam.position); const dist = to.length(); to.y = 0; to.normalize();
      const ang = Math.acos(THREE.MathUtils.clamp(to.dot(this._f), -1, 1));
      if (dist < 4.5 && ang > 0.6 && ang < 1.25) {
        this.glassDone.add(d); this.silhouette.play(d, cam.position);
        g.audio.whisperSwell(gw); this.mark(1); this.spend(16);
        break;
      }
    }

    // ---- 事件 4：身後物體墜落 ----
    for (const d of this.drops) {
      if (d.a.floor !== floor || d.state !== 'idle') continue;
      if (!d.armed && p.distanceTo(d.a.trigger) < 1.6) d.armed = true;
      if (d.armed && this.cool < 6) {
        const to = this._v.copy(d.obj.position).sub(p).setY(0);
        const dist = to.length(); to.normalize();
        if (dist > 3 && dist < 9 && to.dot(this._f) < -0.3) { d.fire(p); this.mark(3); this.spend(20); g.controller.impulse(0.35); }
      }
    }

    // ---- 事件 5：門後敲門 ----
    for (const k of this.knockers) {
      if (k.door.floor !== floor) continue;
      const r = k.update(dt, p, () => this.cool < 8 && !this.busy());
      if (r === 'knock') { this.mark(4); this.spend(14); }
      if (r === 'bang') { g.controller.impulse(0.6); g.flash.flicker(0.5); }
    }

    // ---- 事件 6：斷線電話 ----
    if (this.ready() && !this.phoneFloors.has(floor)) {
      const ph = this.phones.find((x) => x.a.floor === floor && !x.done && !x.skip && this.floorTime > x.wait);
      if (ph && ph.a.pos.distanceTo(cam.position) > 7) { this.phoneFloors.add(floor); ph.ring(); this.mark(5); this.spend(30); g.hud.subtitle('……遠處傳來電話鈴聲', 3); }
    }

    // ---- 事件 7：CRT 電視 ----
    for (const tv of this.tvs) {
      if (tv.a.floor !== floor) continue;
      const d = tv.a.pos.distanceTo(cam.position);
      if (tv.mode === 'playing') {
        // 遠遠就聽到電視在播雜訊，一走近（或照到）就啪一聲關掉
        if (tv.state === 'off' && d > 6 && d < 18 && this.floorTime > 2 && !this.ghostCtx) { tv.turnOn(9999); this.mark(6); }
        else if (tv.state === 'on' && tv.dur > 999 && (d < 2.8 || (d < 9 && g.flash.illuminates(tv.a.pos, 10)))) { tv.dur = tv.t + 0.2; g.controller.impulse(0.3); this.spend(16); }
        continue;
      }
      if (tv.state !== 'off') continue;
      if (d < 4.2 && this.cool < 10 && !this.ghostCtx) { tv.turnOn(3.2); this.mark(6); this.spend(20); g.controller.impulse(0.3); }
    }
  }

  updateGhost(dt) {
    const g = this.g, c = this.ghostCtx, gp = this.ghost.position, cam = g.camera;
    c.t += dt;
    const center = gp.clone(); center.y += 1.0;
    const dist = center.distanceTo(cam.position);
    const lit = g.flash.illuminates(center, 22) && g.world.raycast(cam.position, center.clone().sub(cam.position).normalize(), dist) > dist - 0.5;
    if (lit) { c.litT += dt; if (!c.seen && c.litT > 0.15) { c.seen = true; g.audio.sting(c.spot.final ? 0.6 : 1); this.mark(0); g.controller.impulse(0.25); } }
    if (c.seen && !lit) c.unlitT += dt;
    const close = dist < 5;
    const relit = c.seen && c.unlitT > 0.4 && lit;
    if (this.ghost.state === 'idle' && (close || relit || (c.seen && c.t > 14))) {
      if (c.spot.final) { this.ghost.dissolve(2.4); g.audio.whisperSwell(center); }
      else if (Math.random() < 0.6 || close) { this.ghost.dissolve(1.1); g.audio.tinnitus(2.2); g.flash.flicker(0.5); }
      else { const away = gp.clone().sub(cam.position); this.ghost.retreat(away); }
    }
    if (!c.seen && c.t > 45) this.ghost.hide();
    if (this.ghost.state === 'hidden') { this.ghostCtx = null; this.spend(24); }
  }

  /** 在玩家剛到達新樓層時讓燈光閃爍一下，增加不安 */
  pulse() { this.g.flash.flicker(0.4); }
}
