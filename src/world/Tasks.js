// 樓層任務＋追人的鬼
// 每層（2F～6F）有一件事要做，畫面上方顯示目前任務；做完後往上的鐵柵門自己打開，
// 同時白衣女人從背後出現、一路追過來（穿牆），要跑上樓梯才甩得掉。被抓到：近距離驚嚇 → 黑畫面 → 回到本層樓梯口。
import * as THREE from 'three';
import { FH } from './BuildKit.js';
import { UP_SIDE, sideX } from './TaskBuilder.js';
import { ReliefGhost } from '../horror/ReliefGhost.js';
import { hauntTex } from '../horror/HauntArt.js';

const smokeTex = () => hauntTex('smoke.png', () => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); });

const $ = (id) => document.getElementById(id);
const carry = (s, unit) => (s.carry ? `（手上 ${s.carry} ${unit}）` : '');
const TEXT = {
  2: (s) => `找回小雨的布偶，放回她的病床　${s.placed}/3${carry(s, '隻')}`,
  3: (s) => `找到保險絲，裝回走廊東邊的配電箱　${s.placed}/2${carry(s, '個')}`,
  4: (s) => (s.placed < 3 ? `關掉一直在響的監視器　${s.placed}/3` : '還有一台在響……'),
  5: (s) => `找到蠟燭，拿到休息室點起來　${s.placed}/3${carry(s, '根')}`,
  6: (s) => `找到小雨的 2 張畫和頂樓的鑰匙　${s.placed}/3`,
};
const OPPOSITE = { E: 'W', W: 'E' };
const STORY = {
  1: { title: '小雨的畫（一）　那天晚上', body: '畫的背面用鉛筆寫著：\n院長說，只要做完六樓的「特別治療」，\n白衣服的人就不會再來找我。\n他們把我綁在床上，然後關了燈。\n我一直喊，一直喊，\n可是那天晚上，再也沒有人開燈。' },
  2: { title: '小雨的畫（二）　我想回家', body: '畫的背面寫著：\n他們跟媽媽說我轉院了，\n把頂樓的門鎖起來，把我的名字擦掉。\n我一直坐在水塔下面等。\n如果有人拿著燈找到這裡，\n請帶我回家。' },
};

export class Tasks {
  constructor(game, T) {
    this.g = game; this.T = T; this.s = {}; this.chase = null; this.text = '';
    for (const f of Object.keys(T.floors)) this.s[f] = { carry: 0, placed: 0, done: false, caught: 0, escaped: false };
    for (const [f, spec] of Object.entries(T.floors)) {
      for (const it of spec.items) it.action = () => (spec.kind === 'switch' ? this.switchOff(+f, it) : this.pick(+f, it));
      if (spec.deposit) spec.deposit.action = () => this.deposit(+f);
    }
    for (const [f, gt] of Object.entries(T.gates)) gt.info.action = () => this.gateLocked(+f);
    this.beepT = 0;
  }

  busy() { return !!this.chase || !!this.scare; }

  // ---------- 任務 ----------
  pick(f, it) {
    const s = this.s[f], spec = this.T.floors[f];
    if (it.story) return this.readStory(f, it);
    it.enabled = false; it.mesh.visible = false; s.carry++;
    spec.deposit.enabled = true; s.firstPick ||= performance.now();
    this.g.audio.cloth(); this.g.controller.impulse(0.05);
    this.refresh(true);
  }
  deposit(f) {
    const s = this.s[f], spec = this.T.floors[f], g = this.g;
    if (s.carry <= 0) return;
    s.carry--;
    const obj = spec.placed[s.placed]; obj.visible = true;
    if (this.sty(f) === 'candle') { obj.userData.flame.visible = true; g.audio.match?.(); }
    else if (this.sty(f) === 'fuse') { g.audio.click(); g.audio.buzz(spec.boxPos, 0.4); }
    else g.audio.cloth();
    s.placed++;
    if (!s.carry) spec.deposit.enabled = false;
    this.refresh(true);
    if (s.placed >= spec.n) this.complete(f);
  }
  switchOff(f, it) {
    const s = this.s[f], g = this.g, items = this.T.floors[f].items;
    it.enabled = false; it.off = true; it.screen.emissiveIntensity = 0; it.screen.emissive.setHex(0x000000);
    it.ring?.stop(); it.ring = null;
    g.audio.click();
    if (it.hers) { if (this.T.floors[f].sound === 'phone') g.audio.handsetBreath?.(); else g.audio.flatline(it.pos, 0.01); this.complete(f); return; }
    s.placed++;
    this.refresh(true);
    if (s.placed >= this.T.floors[f].n) { // 三台都關了……遠處又有一台響起來
      const h = items.find((x) => x.hers);
      if (!h) return this.complete(f);
      setTimeout(() => { h.dormant = false; h.enabled = true; h.screen.emissiveIntensity = 1.3; if (this.T.floors[f].sound !== 'phone') g.audio.flatline(h.pos, 3.2); g.flash.flicker(0.5); this.refresh(true); }, 2200);
    }
  }
  /** 6F：檢視小雨的畫（撿起來帶走） */
  readStory(f, it) {
    const g = this.g, s = this.s[f];
    it.enabled = false; it.mesh.visible = false; s.placed++;
    g.audio.paper();
    const sn = { ...(g.site?.storyPages || STORY)[it.story], img: it.img }; g.hud.showNote(sn);
    (this.seenStory ||= []).push(sn);
    if (document.pointerLockElement) document.exitPointerLock();
    g.controller.enabled = false;
    this.refresh(true);
    if (s.placed >= 3) this.afterNote = () => this.complete(f);
  }
  /** 6F 拿到鑰匙時由 main 呼叫 */
  /** 每層任務的種類（醫院依樓層固定；其他景點在任務設定裡寫 style） */
  sty(f) { return this.T.floors[f]?.style || { 2: 'bed', 3: 'fuse', 4: 'monitor', 5: 'candle', 6: 'collect' }[f]; }
  keyTaken() { const s = this.s[6]; s.placed++; this.refresh(true); if (s.placed >= 3) this.complete(6); }
  /** 關掉畫的檢視畫面後才開始（不要在看畫時被追） */
  noteClosed() { const fn = this.afterNote; this.afterNote = null; fn?.(); }

  complete(f) {
    const s = this.s[f], g = this.g, spec = this.T.floors[f];
    if (s.done) return;
    s.done = true; this.refresh(true);
    let delay = 1.6;
    const R = this.T.reveal?.[f];
    const ST = this.sty(f);
    if (ST === 'bed') { // 哼歌，床頭被刮掉的名字一筆一筆浮出來
      g.audio.hum(spec.deposit.pos); delay = 4.5;
      if (R) setTimeout(() => { R.plateA.visible = false; R.plateB.visible = true; g.audio.whisperSwell(spec.deposit.pos); }, 3000);
    }
    if (ST === 'fuse') { // 恢復供電：第一手術室的無影燈亮起
      g.flash.flicker(1.8); g.audio.spark?.(spec.boxPos); delay = 3.0;
      if (R) { this.orLamp = { t: 0, R }; setTimeout(() => g.audio.buzz?.(R.light.position, 0.8), 600); }
    }
    if (ST === 'monitor') { delay = 3.0; }
    if (ST === 'candle' && R) setTimeout(() => { this.frameUp = { t: 0, R }; g.audio.doorCreak?.(spec.tablePos, 0.6); }, 2600);
    if (ST === 'candle') { // 蠟燭一根一根被吹熄
      spec.placed.forEach((c, i) => setTimeout(() => { c.userData.flame.visible = false; g.audio.blowOut?.(); }, 1400 + i * 350));
      setTimeout(() => g.audio.whisperSwell(spec.tablePos), 1200);
      delay = 2.8;
    }
    if (f === 6 && g.doors.roofDoor) g.doors.roofDoor.locked = false;
    const rw = this.T.reward?.[f];
    setTimeout(() => {
      if (f !== 6) this.unlock(f);
      // 線索出現（有微光）；讀完、或 15 秒後，她才追過來
      if (rw && g.floor === f) { rw.enabled = true; rw.mesh.visible = true; this.pending = { f, id: rw.id, t: 0 }; g.audio.paper?.(); }
      else this.startChase(f);
    }, delay * 1000 + (ST === 'candle' ? 1800 : 0));
  }

  unlock(f) {
    const gt = this.T.gates[f]; if (!gt || gt.target) return;
    gt.target = 1; gt.info.enabled = false; gt.dropT = 0;
    const b = gt.box; b.minY = b.maxY = -1000; this.g.world.rehash?.(b);
    const p = gt.center ? new THREE.Vector3(gt.center[0], f * FH + 1, gt.center[1]) : new THREE.Vector3(sideX(gt.side, 44.5), f * FH + 1, 14.35);
    gt.onUnlock?.();
    this.g.audio.crash(p, 'metal'); setTimeout(() => this.g.audio.doorCreak(p, 2.2), 500);
  }
  gateLocked(f) {
    const gt = this.T.gates[f];
    this.g.audio.doorRattle(gt.info.pos); this.g.controller.impulse(0.12);
    this.refresh(true);
  }

  /** 畫面上方的任務文字 */
  refresh(pulse) {
    const g = this.g, f = g.floor, s = this.s[f];
    let t = '';
    if (this.chase && !this.scare) t = '快逃！跑上樓梯';
    else if (s && !s.done) t = (g.site?.taskText || TEXT)[f](s);
    else if (s && s.done && f < 6 && !this.chase) t = '上樓';
    else if (s && s.done && f === 6) t = '上頂樓';
    if (g.outdoor || g.state !== 'playing') t = '';
    if (t !== this.text || pulse) {
      const el = $('task'); this.text = t;
      $('task-text').textContent = t; el.classList.toggle('on', !!t);
      if (pulse && t) { el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse'); }
    }
  }

  // ---------- 追人的鬼 ----------
  startChase(f) {
    const g = this.g;
    if (g.floor !== f || this.chase || g.state === 'ending') { this.s[f].escaped = true; this.refresh(); return; }
    const map = g.haunts?.app?.ghostMaps?.[1] || g.haunts?.app?.ghostMaps?.[0];
    const m = new ReliefGhost(map, 1.72, { mistTex: smokeTex() }); // 伸手的那張：立體浮雕
    const p = this.spawnPos(f); m.position.set(p.x, f * FH + 0.98, p.z); g.scene.add(m);
    this.chase = { f, m, t: 0, beat: 0, wh: 1.5 };
    g.audio.sting(1); g.audio.scream?.(m.position, 0.6); g.flash.flicker(1.2); g.controller.impulse(0.5);
    this.refresh(true);
  }
  spawnPos(f) {
    const gs = this.T.gates[f] || this.T.ghost?.[f];
    if (gs?.spawns) {
      const cp = this.g.controller.pos, d = (c) => Math.hypot(c[0] - cp.x, c[1] - cp.z);
      const ok = gs.spawns.filter((c) => d(c) >= 7.5).sort((a, b) => d(a) - d(b))[0] || [...gs.spawns].sort((a, b) => d(b) - d(a))[0];
      return { x: ok[0], z: ok[1] };
    }
    const cp = this.g.controller.pos, gx = sideX(UP_SIDE[f], 43.5), dir = Math.sign(cp.x - gx) || -1, arr = OPPOSITE[UP_SIDE[f]];
    const cands = [
      new THREE.Vector2(THREE.MathUtils.clamp(cp.x + dir * 9.5, 1, 47), 10),
      new THREE.Vector2(sideX(arr, 46.5), 18.6), new THREE.Vector2(sideX(arr, 43.5), 18.6), new THREE.Vector2(sideX(arr, 45), 10),
    ];
    const d = (c) => Math.hypot(c.x - cp.x, c.y - cp.z);
    const ok = cands.find((c) => d(c) >= 7.5) || cands.sort((a, b) => d(b) - d(a))[0];
    return { x: ok.x, z: ok.y };
  }
  endChase(how) {
    const C = this.chase; if (!C) return;
    const g = this.g;
    if (how === 'escaped') { this.s[C.f].escaped = true; g.audio.tinnitus(1.6); g.flash.flicker(0.6); }
    C.m.dispose();
    this.chase = null; this.refresh(true);
  }
  checkpoint(f) {
    const cpt = (this.T.gates[f] || this.T.ghost?.[f])?.checkpoint;
    if (cpt) return { x: cpt[0], y: f * FH, z: cpt[1], yaw: cpt[2] ?? 0 };
    const arr = OPPOSITE[UP_SIDE[f]];
    return { x: sideX(arr, 46.5), y: f * FH, z: 13.0, yaw: 0 };
  }
  jumpscare() {
    const C = this.chase, g = this.g, f = C.f;
    this.endChase('caught'); this.scare = true;
    const s = this.s[f]; s.caught++;
    g.controller.enabled = false; g.controller.impulse(1.2);
    g.audio.scream?.(null, 1.2); g.audio.sting(1.2);
    $('jump').classList.add('on');
    setTimeout(() => { g.hud.fade(true); }, 900);
    setTimeout(() => {
      $('jump').classList.remove('on');
      const c = this.checkpoint(f); g.controller.teleport(c.x, c.y, c.z, c.yaw); g.flash.on = true; g.hud.battery(true);
    }, 1700);
    setTimeout(() => {
      g.hud.fade(false); this.scare = false;
      if (g.state === 'playing') g.controller.enabled = !g.hud.noteOpen;
      this.refresh(true);
      s.escaped = true; // 被抓到一次就放過你（回到樓梯口重新走過去）
    }, 2600);
  }

  update(dt, t) {
    const g = this.g;
    // 鐵柵門
    for (const gt of Object.values(this.T.gates)) {
      if (!gt.target || gt.open >= 0.999) continue;
      gt.open = Math.min(1, gt.open + dt * 0.55);
      if (gt.anim) { gt.anim(gt.open, dt); continue; }
      gt.pivot.rotation.y = gt.s * (1 - Math.pow(1 - gt.open, 2)) * 1.7;
      gt.dropT += dt; gt.chain.position.y = Math.max(0.05, 1.05 - gt.dropT * gt.dropT * 4.9); gt.chain.rotation.z = Math.min(1.2, gt.dropT * 3);
    }
    // 4F 監視器警報聲（玩家在 4F 才響）
    if (g.floor === 4 && !this.s[4].done) {
      this.beepT -= dt;
      if (this.T.floors[4].sound === 'phone') { this.beepT = 99; this.T.floors[4].items.forEach((it, i) => { if (!it.off && !it.dormant && !it.ring && !it.ringWait) { it.ringWait = setTimeout(() => { it.ringWait = 0; if (!it.off && g.floor === 4) it.ring = g.audio.phoneRing(it.pos); }, i * 900); } }); }
      if (this.beepT <= 0) { this.beepT = 0.9; this.T.floors[4].items.forEach((it, i) => { if (it.off || it.dormant) return; if (it.hers) { if ((this.flT = (this.flT || 0) + 1) % 4 === 0) g.audio.flatline(it.pos, 3.4); } else setTimeout(() => g.audio.beep?.(it.pos), i * 230); }); }
      const on = (t * 1.1) % 1 < 0.5;
      for (const it of this.T.floors[4].items) if (!it.off && !it.dormant) it.screen.emissiveIntensity = it.hers ? 1.3 : on ? 1.6 : 0.5;
    }
    // 任務物品與放置點的微光（只在本層、任務未完成時）
    const sp = this.T.floors[g.floor], st = this.s[g.floor];
    const k = 0.18 + 0.16 * Math.sin(t * 2.6);
    if (sp && !st.done) {
      for (const it of sp.items) if (it.glint && it.enabled) it.glint.material.opacity = k;
      // 2F 要自己認出她的床（床頭貼著星星）；讀過日記、或拿著布偶找了 75 秒，床才會發光
      if (this.sty(g.floor) === 'bed' && !st.hint && (g.found?.has('n3') || (st.firstPick && performance.now() - st.firstPick > 75000))) st.hint = true;
      const showDep = sp.deposit?.enabled && (this.sty(g.floor) !== 'bed' || st.hint);
      if (sp.deposit) { sp.deposit.glintObj ||= (() => { const o = this.T.glint(new THREE.Group(), 0, 0.8); o.parent.position.copy(sp.deposit.pos); g.scene.add(o.parent); return o; })(); sp.deposit.glintObj.visible = !!showDep; sp.deposit.glintObj.material.opacity = k * 1.3; }
    } else if (sp?.deposit?.glintObj) sp.deposit.glintObj.visible = false;
    const rw = this.T.reward?.[g.floor];
    if (rw?.glint) rw.glint.material.opacity = rw.mesh.visible && !g.found?.has(rw.id) ? k * 1.4 : 0;
    // 3F 無影燈慢慢亮起（先閃幾下）
    if (this.orLamp) { const L = this.orLamp, R = L.R; L.t += dt; const on = L.t < 1.2 ? (Math.random() < 0.5 ? 1 : 0) : Math.min(1, (L.t - 1.2) * 1.5); R.light.intensity = 9 * on; R.disc.material.color.setScalar(on * 1.6); if (L.t > 3) this.orLamp = null; }
    // 5F 倒扣的相框自己立起來
    if (this.frameUp) { const F = this.frameUp, P = F.R.pivot; F.t += dt; const u = Math.min(1, F.t / 1.4), e = u < 1 ? 1 - Math.pow(1 - u, 3) : 1; P.rotation.x = Math.PI / 2 + (-0.18 - Math.PI / 2) * e; P.position.y = 0.021 * (1 - e); if (u >= 1) this.frameUp = null; }
    // 線索出現後：讀完（關掉病歷）或 15 秒，她才追過來
    if (this.pending && !g.hud.noteOpen) { const P = this.pending; P.t += dt; if (g.found?.has(P.id) || P.t > 15 || g.floor !== P.f) { this.pending = null; this.startChase(P.f); } }
    if (g.floor !== 4 && this.T.floors[4]?.sound === 'phone') for (const it of this.T.floors[4].items) if (it.ring) { it.ring.stop(); it.ring = null; }
    // 換樓層時更新任務文字
    if (this.lastFloor !== g.floor || this.lastOut !== g.outdoor) { this.lastFloor = g.floor; this.lastOut = g.outdoor; this.refresh(true); }
    // 追逐
    const C = this.chase;
    if (!C) return;
    if (g.hud.noteOpen) return; // 看病歷時暫停
    C.t += dt;
    const m = C.m, cam = g.camera.position, cp = g.controller.pos;
    const to = new THREE.Vector2(cp.x - m.position.x, cp.z - m.position.z), d = to.length();
    m.tick(dt, t, cam, d < 7 ? 1 : 0.45);
    m.material.opacity = Math.min(0.97, C.t / 0.8) * (Math.random() < 0.04 ? 0.35 : 1);
    m.position.y = C.f * FH + 0.98 + Math.sin(C.t * 2.2) * 0.04;
    if (C.t > 1.1) {
      const sp = Math.min(2.6, 1.3 + (C.t - 1.1) * 0.55) + (d > 12 ? 0.6 : 0);
      to.normalize(); m.position.x += to.x * sp * dt; m.position.z += to.y * sp * dt;
    }
    C.beat -= dt; if (C.beat <= 0) { g.audio.heartbeat(1); C.beat = d < 5 ? 0.5 : 0.75; }
    C.wh -= dt; if (C.wh <= 0) { g.audio.whisperSwell(m.position); C.wh = 2 + Math.random() * 1.5; }
    if (d < 6 && Math.random() < dt * 2) g.flash.flicker(0.2);
    // 跑上樓梯（或離開這層）就甩掉；太久也放過
    const up = cp.y > C.f * FH + 0.9 || cp.y < C.f * FH - 0.6 || g.floor !== C.f;
    if (up || C.t > 45 || g.state === 'ending') { this.endChase('escaped'); return; }
    if (d < 0.75) this.jumpscare();
  }
}
