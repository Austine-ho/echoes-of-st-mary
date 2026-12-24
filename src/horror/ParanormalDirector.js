// 靈異導演：依樓層、停留時間、視線角度與冷卻時間，調度 7 大恐怖事件（低頻率、高質感）
import * as THREE from 'three';
import { FAR } from './Sightings.js';
import { GlassSilhouette, PropDrop, PhoneEvent, CRTEvent, Knocker } from './ScriptedScares.js';
import { FH } from '../world/BuildKit.js';

export const EVENT_NAMES = ['遠處的白衣人影', '毛玻璃白影', '開門瞬間的耳語', '身後物體墜落', '門後敲門聲', '斷線電話鈴響', 'CRT 電視自啟',
  // 隨機靈異（RandomHaunts）
  '窗內白衣人影', '漂浮後掉落的東西', '亮著燈的房間', '滾下樓梯的東西', '窗外白影閃過', '自己打開的門', '身後甩上的門', '自己在動的物品', '白布下的空床', '遠處跑過的白影', '無風飄動的簾子', '手電筒熄滅',
  '點燃的蠟燭', '燃著的香', '鼓起的棉被', '櫃子裡的東西', '自己打開的收音機', '遠處的鬼火', '具現化的鬼'];

export class ParanormalDirector {
  constructor(game, anchors) {
    this.g = game; this.a = anchors;
    const { scene, audio } = game;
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
  busy() { return this.g.sight.active || this.tvs.some((t) => t.state === 'on' && t.dur < 999); }
  spend(c = 22) { this.cool = c + Math.random() * 14; }

  onDoorOpen(door) {
    if (this.dissolveFloors.has(door.floor) || this.busy()) return;
    this.dissolveFloors.add(door.floor);
    // 房裡沒有人：只有一聲從耳邊過去的低語，燈閃一下（近距離不再出現人影）
    const n = door.axis === 'x' ? new THREE.Vector3(0, 0, door.into) : new THREE.Vector3(door.into, 0, 0);
    const p = door.center.clone().addScaledVector(n, 2.6); p.y = door.floor * FH + 1.4;
    setTimeout(() => {
      this.g.audio.tinnitus(3.2); this.g.audio.whisperSwell(p);
      this.g.flash.flicker(0.7); this.g.controller.impulse(0.4);
      this.mark(2); this.spend(18);
    }, 260);
  }

  update(dt, t) {
    const g = this.g, p = g.controller.pos, cam = g.camera, floor = g.floor;
    if (floor !== this.lastFloor) { this.lastFloor = floor; this.floorTime = 0; }
    this.floorTime += dt; this.cool -= dt;
    cam.getWorldDirection(this._f); this._f.y = 0; this._f.normalize();

    this.silhouette.update(dt);
    this.drops.forEach((d) => d.update(dt)); this.phones.forEach((ph) => ph.update(dt)); this.tvs.forEach((tv) => tv.update(dt, t));

    // ---- 事件 1：遠處的白衣人影：站在走廊另一頭，看到一眼就不見了 ----
    if (this.ready()) for (const s of this.a.ghostSpots) {
      if (s.floor !== floor || this.ghostSpotDone.has(s) || !s.trigger(p)) continue;
      this.spotT = (this.spotT ?? 0) - dt; if (this.spotT > 0) break; this.spotT = 0.25;
      // 原本的位置夠遠、站得住、看得到就用它，不然在視線遠處另找；都沒有就等下一次
      const at = s.pos.clone().setY(floor >= 7 ? p.y : floor * FH), S = g.sight;
      const ok = !s.onTable && S.dist(at) >= FAR && S.stands(at.x, at.y, at.z) && S.sees(at.clone().setY(at.y + 1.45), 0.55);
      const pos = ok ? at : S.far(); if (!pos) break;
      if (S.show(pos, { name: 'apparition_a.png', hold: s.final ? 1.5 : 1.0,
        onSeen: (q) => { g.audio.sting(s.final ? 0.6 : 0.9); g.controller.impulse(0.25); this.mark(0); },
        onGone: (q) => { g.flash.flicker(0.5); if (s.final) g.audio.whisperSwell(q); else g.audio.tinnitus(2.0); } })) { this.ghostSpotDone.add(s); this.spend(24); }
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
        if (tv.state === 'off' && d > 6 && d < 18 && this.floorTime > 2 && !g.sight.active) { tv.turnOn(9999); this.mark(6); }
        else if (tv.state === 'on' && tv.dur > 999 && (d < 2.8 || (d < 9 && g.flash.illuminates(tv.a.pos, 10)))) { tv.dur = tv.t + 0.2; g.controller.impulse(0.3); this.spend(16); }
        continue;
      }
      if (tv.state !== 'off') continue;
      if (d < 4.2 && this.cool < 10 && !g.sight.active) { tv.turnOn(3.2); this.mark(6); this.spend(20); g.controller.impulse(0.3); }
    }
  }

  /** 在玩家剛到達新樓層時讓燈光閃爍一下，增加不安 */
  pulse() { this.g.flash.flicker(0.4); }
}
