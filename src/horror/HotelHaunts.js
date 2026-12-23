// 金悅大飯店專屬的靈異事件（醫院沒有）。都不擋路、不出字，由 RandomHaunts 抽籤觸發：
//   26 床上的新娘：客房床上躺著穿紅色禮服的新娘；手電筒照久了她會轉頭睜眼，再看一眼就不見了
//   27 上吊的新娘：房間中央懸著一個紅衣人影、紅綢從天花板垂下，慢慢轉向你，靠近或照久了燈一閃就消失
//   28 鏡中的新娘：在梳妝鏡前站久了，鏡子裡浮出她的臉；轉身時她就站在你背後，一眨眼又沒了
//   29 浴缸裡的頭髮：聽到房裡放水的聲音，浴缸裝滿黑水、漂著長髮；轉頭再看已經乾了
//   30 焦黑的手印：關著的房門裡面有人在拍門，每拍一下門上就多一片焦黑手印（會一直留著）
//   31 燒焦的住客：走廊遠處站著一個全身焦黑、冒著煙的住客，照到就化成灰
//   32 飄過的紅蓋頭：一條破掉的紅蓋頭從前方飄過，穿進牆裡
//   33 紅繡鞋：身後地上出現一雙紅繡鞋，每次回頭都更靠近一點
//   34 婚宴的聲音：二樓金鳳廳外聽到喧鬧、碰杯和鞭炮聲，一走進去就安靜了
//   35 電梯：電梯廳裡「叮」一聲，卡住的電梯門自己震了一下
import * as THREE from 'three';
import { hauntTex } from './HauntArt.js';
import { ReliefGhost, DESPILL } from './ReliefGhost.js';
import { FH, CEIL } from '../world/BuildKit.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const chance = (p) => Math.random() < p;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const blank = () => { const c = document.createElement('canvas'); c.width = c.height = 4; return new THREE.CanvasTexture(c); }; // 圖還沒載入前什麼都不畫

export const HOTEL_EVENT_NAMES = ['床上的新娘', '上吊的新娘', '鏡中的新娘', '浴缸裡的頭髮', '焦黑的手印', '燒焦的住客', '飄過的紅蓋頭', '紅繡鞋', '婚宴的聲音', '電梯自己停下'];

/** 浴缸形狀（超橢圓）的水面 */
function tubWater(L, W) {
  const g = new THREE.CircleGeometry(1, 48), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 1; i < p.count; i++) { const c = p.getX(i), s = p.getY(i), x = Math.sign(c) * Math.abs(c) ** 0.62, y = Math.sign(s) * Math.abs(s) ** 0.62; p.setXY(i, x * L / 2, y * W / 2); uv.setXY(i, x / 2 + 0.5, y / 2 + 0.5); }
  g.computeBoundingSphere(); return g;
}

export class HotelHaunts {
  constructor(H, game, anchors) {
    this.H = H; this.g = game; const A = anchors.hotel;
    this.tex = {};
    for (const n of ['bride_bed_a', 'bride_bed_b', 'bride_hanging', 'bride_mirror', 'bride_a', 'bride_b', 'burnt_guest', 'handprints', 'red_shoes', 'red_veil']) this.tex[n] = hauntTex(n + '.png', blank);
    this.tex.tub = hauntTex('tub_hair.jpg', blank);
    const rooms = Object.entries(A.rooms).flatMap(([f, list]) => list.map((r) => ({ ...r, f: +f }))).filter((r) => r.f >= 3 && r.f <= 6);
    const pool = shuffle([...rooms]), take = (n, pred = () => true) => { const out = []; for (let i = 0; i < pool.length && out.length < n; i++) if (pred(pool[i])) out.push(...pool.splice(i--, 1)); return out; };
    // ---- 抽籤：這一輪哪些房間會出事 ----
    this.beds = take(Math.round(rnd(2, 4))).map((r) => this.makeBedBride(r));
    this.hangs = take(Math.round(rnd(2, 3))).map((r) => ({ r, f: r.f, p: this.roomPoint(r, 2.6, 3.4), state: 'wait' }));
    this.mirrors = take(Math.round(rnd(3, 5)), (r) => !r.noMirror).map((r) => ({ r, f: r.f, state: 'wait', look: 0 }));
    this.tubs = take(Math.round(rnd(2, 4)), (r) => r.tub).map((r) => ({ r, f: r.f, state: 'wait' }));
    // 客房門：門的兩側都在室內（不是中庭、外牆或逃生門）
    const inside = (d, s) => { const n = d.axis === 'x' ? [0, s] : [s, 0]; return anchors.inside(d.center.x + n[0], d.center.z + n[1], d.floor); };
    const doors = shuffle(Object.values(game.doors).filter((d) => d.floor >= 3 && d.floor <= 6 && !d.locked && !d.open && d.w <= 1.0 && inside(d, 1) && inside(d, -1)));
    this.prints = doors.slice(0, Math.round(rnd(3, 5))).map((d) => this.makePrints(d));
    this.ballroom = A.ballroom; this.elevator = A.elevator;
    this.guestLeft = Math.round(rnd(1, 3)); this.veilLeft = Math.round(rnd(2, 4)); this.shoesLeft = chance(0.75) ? 1 : 0;
    this.banquetLeft = 2; this.liftLeft = 3; this.liftFloors = new Set();
    this.live = []; // 進行中的事件
    this.cool = rnd(15, 30); this._v = new THREE.Vector3();
  }

  // ---------- 小工具 ----------
  roomPoint(r, l, d) { const [x, z] = r.F.L(r.lo + l, d); return new THREE.Vector3(x, r.f * FH, z); }
  get cam() { return this.g.camera; }
  near(p, d) { return Math.hypot(p.x - this.g.controller.pos.x, p.z - this.g.controller.pos.z) < d; }
  dist(p) { return Math.hypot(p.x - this.g.controller.pos.x, p.z - this.g.controller.pos.z); }
  lit(p, r = 10) { return this.g.flash.illuminates(p, r); }
  plane(tex, w, h, opts = {}) {
    const mat = opts.basic
      ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: opts.opacity ?? 1, fog: true, side: THREE.DoubleSide })
      : new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.9, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true, polygonOffset: !!opts.decal, polygonOffsetFactor: opts.decal ? -2 : 0 });
    mat.userData.noWear = true;
    if (!opts.basic) mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n' + DESPILL); }; // 頭紗的綠幕殘色
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.renderOrder = 3;
    return m;
  }
  kill(m) { if (!m) return; m.removeFromParent(); if (m.dispose) m.dispose(); else { m.geometry?.dispose(); m.material?.dispose(); } }
  relief(name, h, color = 0x8e8582) { return new ReliefGhost(this.tex[name], h, { color, mistTex: hauntTex('smoke.png', blank) }); }

  // ---------- 聲音 ----------
  creak(pos) { // 繩子／吊扇被重量拉扯的吱嘎聲
    const a = this.g.audio; if (!a.ctx) return; const t = a.ctx.currentTime, out = a.spatial(pos, { ref: 2, wet: 1.2 });
    for (let i = 0; i < 3; i++) a.burst(out, t + i * 0.09, 0.12, 0.22, 'bandpass', 380 + Math.random() * 160, 9, 0.5);
    a.tone(out, 140, t, 0.4, 0.06, 'sawtooth', 120);
  }
  water(pos, dur) { // 水龍頭放水，dur 秒
    const a = this.g.audio; if (!a.ctx) return null; const C = a.ctx, t = C.currentTime, out = a.spatial(pos, { ref: 1.6, wet: 1.4 });
    const s = a.noiseSrc(a.noiseBuf, true), f = a.filt('bandpass', 1500, 0.7), g = C.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.6); g.gain.setValueAtTime(0.45, t + dur - 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur + 0.1);
    return { stop: () => { try { const n = C.currentTime; g.gain.cancelScheduledValues(n); g.gain.setValueAtTime(g.gain.value, n); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.25); s.stop(n + 0.3); } catch { /* 已停止 */ } } };
  }
  gurgle(pos) { const a = this.g.audio; if (!a.ctx) return; const t = a.ctx.currentTime, out = a.spatial(pos, { ref: 1.6 }); for (let i = 0; i < 7; i++) a.tone(out, 180 + Math.random() * 220, t + i * 0.13 + Math.random() * 0.05, 0.09, 0.18, 'sine', 90); }
  banquet(pos, dur = 9) { // 遠處的喧嘩、碰杯、鞭炮，帶一點錄音帶的走音
    const a = this.g.audio; if (!a.ctx) return null; const C = a.ctx, t = C.currentTime, out = a.spatial(pos, { ref: 4, rolloff: 0.8, wet: 2 });
    const bus = C.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(1, t + 1.5); bus.connect(out);
    const s = a.noiseSrc(a.brownBuf, true, 1.4), f = a.filt('bandpass', 520, 1.4), g = C.createGain(), lfo = C.createOscillator(), lg = C.createGain();
    g.gain.value = 0.35; lfo.frequency.value = 2.7; lg.gain.value = 0.18; lfo.connect(lg).connect(g.gain); s.connect(f).connect(g).connect(bus); s.start(t); lfo.start(t); s.stop(t + dur); lfo.stop(t + dur);
    for (let i = 0; i < 14; i++) { const tt = t + 0.5 + Math.random() * (dur - 1); a.tone(bus, 2400 + Math.random() * 1600, tt, 0.25, 0.05, 'sine'); a.tone(bus, 3700 + Math.random() * 900, tt + 0.01, 0.18, 0.03, 'sine'); }
    for (let k = 0; k < 2; k++) { const t0 = t + 2 + k * 3.5 + Math.random(); for (let i = 0; i < 18; i++) a.burst(bus, t0 + i * (0.05 + Math.random() * 0.08), 0.05, 0.5, 'highpass', 700, 0.7); }
    return { stop: () => { try { const n = C.currentTime; bus.gain.cancelScheduledValues(n); bus.gain.setValueAtTime(bus.gain.value, n); bus.gain.exponentialRampToValueAtTime(0.0001, n + 0.08); } catch { /* */ } } };
  }
  ding(pos) {
    const a = this.g.audio; if (!a.ctx) return; const t = a.ctx.currentTime, out = a.spatial(pos, { ref: 3, wet: 1.6 });
    a.tone(out, 1318, t, 1.4, 0.16, 'sine'); a.tone(out, 1046, t + 0.35, 1.8, 0.14, 'sine');
    a.burst(out, t + 1.0, 1.4, 0.4, 'lowpass', 160, 1); // 門想打開又卡住
    a.burst(out, t + 1.3, 0.3, 0.35, 'bandpass', 900, 3);
  }

  // ---------- 26 床上的新娘 ----------
  makeBedBride(r) {
    // 床頭朝 -fwd（床面朝 fwd）：圖的左邊（頭）對著床頭
    const b = r.bed, fwd = new THREE.Vector3(Math.sin(b.rot), 0, Math.cos(b.rot));
    const m = this.plane(this.tex.bride_bed_a, 1.72, 0.86);
    m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, b.rot - Math.PI / 2, 0);
    m.position.set(b.x + fwd.x * 0.12, r.f * FH + 0.79, b.z + fwd.z * 0.12);
    this.g.groups[r.f].add(m);
    return { r, f: r.f, m, head: m.position.clone().addScaledVector(fwd, -0.65).setY(r.f * FH + 0.85), state: 'lying', litT: 0, away: 0 };
  }
  updateBeds(dt, floor) {
    for (const B of this.beds) {
      if (B.f !== floor || B.state === 'gone') continue;
      const d = this.dist(B.m.position);
      if (B.state === 'lying') {
        if (d < 3.6 && this.lit(B.head, 6)) B.litT += dt;
        if (B.litT > 0.9 && this.H.canFire()) {
          B.state = 'awake'; B.t = 0; B.m.material.map = this.tex.bride_bed_b; B.m.material.needsUpdate = true;
          this.g.audio.sting(0.9); this.g.audio.whisperSwell(B.head); this.g.flash.flicker(0.5); this.g.controller.impulse(0.4);
          this.H.fired(26, [25, 40]);
        }
      } else if (B.state === 'awake') {
        B.t += dt;
        const seen = this.H.inViewNoRay(B.head, 0.55);
        B.away = seen ? 0 : B.away + dt;
        if (d < 1.0 || B.away > 0.4 || B.t > 12) { B.state = 'gone'; B.m.visible = false; if (B.away <= 0.4) this.g.flash.flicker(0.6); }
      }
    }
  }

  // ---------- 27 上吊的新娘 ----------
  tryHang(p, floor) {
    for (const h of this.hangs) {
      if (h.f !== floor || h.state !== 'wait') continue;
      const d = this.dist(h.p); if (d < 3.5 || d > 9) continue;
      const top = h.p.clone(); top.y += 1.6;
      if (this.H.inViewNoRay(top, 0.9)) continue; // 不在你眼前出現：轉頭再看，她已經在那裡了
      this.spawnHang(h); this.H.fired(27, [30, 45]); return true;
    }
    return false;
  }
  spawnHang(h) {
    h.state = 'hang'; h.t = 0; h.lit = 0; h.creak = 0;
    const m = this.relief('bride_hanging', 2.55, 0x8a807d); m.position.set(h.p.x, h.f * FH + CEIL - 1.3, h.p.z); m.material.opacity = 0.95;
    this.g.scene.add(m); h.m = m;
  }
  inRoom(r) { const p = this.g.controller.pos; return p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1; }
  updateHangs(dt, t) {
    for (const h of this.hangs) {
      if (h.state !== 'hang' && h.state !== 'out') continue;
      h.t += dt; const m = h.m;
      m.tick(dt, t, this.cam.position, h.state === 'out' ? 1 : 0.05);
      m.position.x = h.p.x + Math.sin(h.t * 0.9) * 0.05; m.position.z = h.p.z + Math.cos(h.t * 0.7) * 0.04;
      if (h.state === 'hang') {
        h.creak -= dt; if (h.creak <= 0) { this.creak(m.position); h.creak = rnd(2.2, 3.6); }
        const top = m.position.clone(); if (this.lit(top, 12)) h.lit += dt;
        if (this.dist(h.p) < 2.0 || h.lit > 1.6 || h.t > 40 || this.g.floor !== h.f) {
          h.state = 'out'; h.t0 = h.t; if (this.g.floor === h.f) { this.g.flash.flicker(1.2); this.g.audio.sting(0.7); this.g.controller.impulse(0.4); }
        }
      } else {
        const k = (h.t - h.t0) / 0.4; m.material.opacity = Math.max(0, 0.95 * (1 - k)) * (Math.random() < 0.5 ? 1 : 0.2);
        if (k >= 1) { this.kill(m); h.m = null; h.state = 'done'; }
      }
    }
  }

  // ---------- 28 鏡中的新娘 ----------
  updateMirrors(dt, floor) {
    for (const M of this.mirrors) {
      if (M.f !== floor || M.state === 'done') continue;
      const mi = M.r.mirror, pos = new THREE.Vector3(mi.x, M.f * FH + 1.98, mi.z), n = new THREE.Vector3(Math.sin(mi.rot), 0, Math.cos(mi.rot));
      if (M.state === 'wait') {
        if (this.dist(pos) < 2.6 && this.H.inViewNoRay(pos, 0.3) && this.H.canFire()) M.look += dt; else M.look = Math.max(0, M.look - dt);
        if (M.look > 1.3) {
          // 半身像下緣貼齊鏡框內緣（離地 1.37 m），才像站在你身後被照進來，而不是浮在鏡子中間
          const m = this.plane(this.tex.bride_mirror, 0.64, 0.64, { opacity: 0, depthWrite: false });
          m.position.copy(pos).addScaledVector(n, 0.035); m.position.y = M.f * FH + 1.37 + 0.32; m.material.color.set(0xa89f9b); m.rotation.y = mi.rot; this.g.scene.add(m);
          M.m = m; M.state = 'fade'; M.t = 0; this.g.audio.whisperSwell(pos); this.H.fired(28, [25, 40]);
        }
      } else if (M.state === 'fade') {
        M.t += dt; M.m.material.opacity = Math.min(0.9, M.t / 1.6) * (0.85 + 0.15 * Math.sin(M.t * 30));
        if (M.t > 2.4 || this.dist(pos) > 3.5) {
          // 她在你背後
          this.kill(M.m); M.m = null; M.state = 'behind'; M.t = 0;
          const back = new THREE.Vector3(); this.cam.getWorldDirection(back); back.y = 0; back.normalize().negate();
          const at = this.g.controller.pos.clone().addScaledVector(back, 1.7);
          if (this.g.world.raycast(this.cam.position, back, 2.0) > 1.9) {
            const b = this.relief('bride_a', 1.66); b.position.set(at.x, M.f * FH + 0.83 + 0.05, at.z); b.material.opacity = 0.95; this.g.scene.add(b); M.b = b;
            this.g.audio.heartbeat(3);
          } else M.state = 'done';
        }
      } else if (M.state === 'behind') {
        M.t += dt; const b = M.b; b.tick(dt, performance.now() / 1000, this.cam.position, M.seen ? 1 : 0.3);
        // 轉身看到她：讓你看清楚一瞬間（0.45 秒），燈一閃她就不見了
        if (!M.seen && this.H.inViewNoRay(b.position.clone().setY(b.position.y + 0.5), 0.6)) { M.seen = M.t; this.g.audio.sting(1.0); this.g.audio.scream?.(b.position, 0.35); this.g.controller.impulse(0.7); }
        if (M.seen && M.t - M.seen > 0.45) this.g.flash.flicker(0.9);
        if ((M.seen && M.t - M.seen > 0.6) || M.t > 4) { this.kill(b); M.b = null; M.state = 'done'; }
      }
    }
  }

  // ---------- 29 浴缸裡的頭髮 ----------
  updateTubs(dt, floor) {
    for (const T of this.tubs) {
      if (T.f !== floor || T.state === 'done') continue;
      const tb = T.r.tub, pos = new THREE.Vector3(tb.x, T.f * FH + 0.47, tb.z);
      if (T.state === 'wait') {
        const d = this.dist(pos);
        if (d > 3.5 && d < 9 && this.H.canFire()) {
          const m = this.plane(this.tex.tub, 1.55, 0.56); m.geometry.dispose(); m.geometry = tubWater(1.56, 0.6); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, tb.rot, 0); m.position.copy(pos);
          this.g.groups[T.f].add(m); T.m = m; T.snd = this.water(pos, 60); T.state = 'run'; T.look = 0; T.away = 0;
          this.H.fired(29, [20, 32]);
        }
      } else if (T.state === 'run') {
        const seen = this.dist(pos) < 3 && this.H.inViewNoRay(pos, 0.5);
        if (seen) { T.look += dt; if (T.snd) { T.snd.stop(); T.snd = null; } }
        if (T.look > 0.8 && !seen) T.away += dt;
        if (T.away > 0.6 || this.g.floor !== T.f) { this.kill(T.m); T.m = null; T.snd?.stop(); if (this.g.floor === T.f) this.gurgle(pos); T.state = 'done'; }
      }
    }
  }

  // ---------- 30 焦黑的手印（在門扇走廊那一面，開門時跟著門動） ----------
  makePrints(d) {
    const lw = d.w - 0.04, s = d.axis === 'x' ? -d.into : d.into; // 走廊那一面在門扇本地 z 的哪一邊
    const m = this.plane(this.tex.handprints, 0.78, 0.78, { opacity: 0, decal: true, depthWrite: false });
    m.position.set(lw / 2 + 0.02, 1.05, s * 0.03); if (s < 0) m.rotation.y = Math.PI;
    d.leaf.add(m);
    return { d, f: d.floor, m, state: 'wait', hits: 0 };
  }
  tryPrints(p, floor) {
    for (const P of this.prints) {
      if (P.f !== floor || P.state !== 'wait' || P.d.open) continue;
      const c = P.d.center, dd = this.dist(c); if (dd < 1.3 || dd > 7) continue;
      if (!this.H.inViewNoRay(c, 0.5)) continue;
      // 中間隔著牆就不觸發（門板本身會擋射線，所以只要求射線能到門前）
      const eye = this.cam.position, to = c.clone().setY(eye.y).sub(eye), len = to.length(); if (this.g.world.raycast(eye, to.normalize(), len) < len - 0.5) continue;
      // 站在走廊那一側才看得到
      const side = P.d.axis === 'x' ? Math.sign(p.z - P.d.at) : Math.sign(p.x - P.d.at); if (side === P.d.into) continue;
      P.state = 'bang'; P.t = 0; P.next = 0.2; this.H.fired(30, [24, 36]); return true;
    }
    return false;
  }
  updatePrints(dt) {
    for (const P of this.prints) {
      if (P.state !== 'bang') continue;
      P.t += dt;
      if (P.t >= P.next && P.hits < 5) {
        P.hits++; P.next = P.t + rnd(0.45, 0.8);
        this.g.audio.knock(P.d.center, 1, true); P.m.material.opacity = Math.min(0.95, P.hits * 0.2);
        if (this.g.floor === P.f && this.dist(P.d.center) < 6) { this.g.controller.impulse(0.15); if (P.hits === 5) this.g.flash.flicker(0.4); }
      }
      if (P.hits >= 5 && P.t > P.next) P.state = 'done';
    }
  }

  // ---------- 31 燒焦的住客 ----------
  tryGuest(p, floor) {
    if (this.guestLeft <= 0 || floor < 3 || floor > 6 || this.g.outdoor || this.live.some((e) => e.kind === 'guest')) return false;
    const s = this.H.app.spotAhead(7, 15); if (!s) return false;
    const side = new THREE.Vector3(-s.d.z, 0, s.d.x);
    if (this.g.world.raycast(s.p, side, 0.6) < 0.4 || this.g.world.raycast(s.p, side.clone().negate(), 0.6) < 0.4) return false;
    this.guestLeft--;
    const m = this.relief('burnt_guest', 1.74, 0x9a948e); m.position.set(s.p.x, floor * FH + 0.87 + 0.02, s.p.z); m.material.opacity = 0; this.g.scene.add(m);
    this.live.push({ kind: 'guest', m, t: 0, lit: 0, f: floor });
    this.H.hiss(s.p); this.H.fired(31, [26, 40]); return true;
  }
  // ---------- 32 紅蓋頭 ----------
  tryVeil(p, floor) {
    if (this.veilLeft <= 0 || this.g.outdoor || floor < 1) return false;
    const s = this.H.app.spotAhead(4, 9); if (!s) return false;
    this.veilLeft--;
    const side = new THREE.Vector3(-s.d.z, 0, s.d.x).multiplyScalar(chance(0.5) ? 1 : -1);
    const m = this.plane(this.tex.red_veil, 0.95, 0.95, { basic: true, opacity: 0 }); this.g.scene.add(m);
    const from = s.p.clone().addScaledVector(side, -1.6); from.y = floor * FH + rnd(1.5, 2.1);
    this.live.push({ kind: 'veil', m, t: 0, from, vel: side.multiplyScalar(rnd(0.55, 0.8)), life: rnd(5, 6.5), ph: rnd(0, 6) });
    this.g.audio.whisperSwell(s.p); this.H.fired(32, [18, 30]); return true;
  }
  // ---------- 33 紅繡鞋 ----------
  tryShoes(p, floor) {
    if (this.shoesLeft <= 0 || this.g.outdoor || floor < 2) return false;
    const back = new THREE.Vector3(); this.cam.getWorldDirection(back); back.y = 0; back.normalize().negate();
    const free = this.g.world.raycast(this.cam.position, back, 7); if (free < 4.5) return false;
    this.shoesLeft--;
    const at = p.clone().addScaledVector(back, rnd(3.8, Math.min(6, free - 0.5)));
    const m = this.plane(this.tex.red_shoes, 0.42, 0.28); m.position.set(at.x, floor * FH + 0.14, at.z); this.g.scene.add(m);
    this.live.push({ kind: 'shoes', m, f: floor, seen: false, moves: 0, t: 0 });
    this.H.fired(33, [20, 30]); return true;
  }
  updateLive(dt, t) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const e = this.live[i]; e.t += dt; let done = false;
      if (e.kind === 'guest') {
        const m = e.m; m.tick(dt, t, this.cam.position, e.out ? 1 : 0.1);
        if (!e.out) {
          m.material.opacity = Math.min(0.95, e.t / 1.2);
          if (this.lit(m.position, 16)) e.lit += dt;
          if (e.lit > 1.1 || this.dist(m.position) < 3.5 || e.t > 18 || this.g.floor !== e.f) { e.out = e.t; this.H.hiss(m.position); this.g.flash.flicker(0.3); }
        } else {
          const k = (e.t - e.out) / 1.1; m.material.opacity = Math.max(0, 0.95 * (1 - k)); m.position.y -= dt * 0.25; m.scale.y = Math.max(0.2, 1 - k * 0.5);
          if (k >= 1) done = true;
        }
      } else if (e.kind === 'veil') {
        const k = e.t / e.life; e.m.position.copy(e.from).addScaledVector(e.vel, e.t); e.m.position.y += Math.sin(e.t * 1.6 + e.ph) * 0.18;
        e.m.lookAt(this.cam.position); e.m.rotateZ(Math.sin(e.t * 0.8 + e.ph) * 0.5);
        e.m.material.opacity = 0.8 * Math.min(1, e.t / 0.9) * Math.max(0, Math.min(1, (e.life - e.t) / 0.9));
        if (k >= 1) done = true;
      } else if (e.kind === 'shoes') {
        const m = e.m; m.rotation.set(0, Math.atan2(this.cam.position.x - m.position.x, this.cam.position.z - m.position.z), 0);
        const vis = this.H.inViewNoRay(m.position, 0.7);
        if (vis) e.seen = true;
        else if (e.seen) { // 看過一眼、轉開了：往你靠近一步
          e.seen = false; e.moves++;
          const to = this.g.controller.pos.clone().sub(m.position).setY(0); const d = to.length();
          if (e.moves > 3 || d < 1.8 || this.g.floor !== e.f) done = true;
          else { to.normalize(); m.position.addScaledVector(to, Math.min(1.3, d - 1.2)); this.g.audio.footstep?.(m.position, 'wood'); }
        }
        if (e.t > 90 || this.g.floor !== e.f) done = true;
      }
      if (done) { this.kill(e.m); this.live.splice(i, 1); }
    }
  }

  // ---------- 34 婚宴的聲音／35 電梯 ----------
  tryBanquet(p, floor) {
    if (!this.ballroom || floor !== 2 || this.banquetLeft <= 0 || this.banq) return false;
    const c = new THREE.Vector3(this.ballroom[0], 2 * FH + 1.5, this.ballroom[1]), d = this.dist(c);
    if (d < 7 || d > 16) return false;
    this.banquetLeft--; this.banq = { c, snd: this.banquet(c, 10), t: 0 };
    this.H.fired(34, [20, 30]); return true;
  }
  updateBanquet(dt) {
    const B = this.banq; if (!B) return; B.t += dt;
    if (this.dist(B.c) < 6.5 || this.g.floor !== 2) { B.snd?.stop(); this.banq = null; return; } // 一進門就安靜
    if (B.t > 10) this.banq = null;
  }
  tryLift(p, floor) {
    const E = this.elevator; if (!E || this.liftLeft <= 0 || this.liftFloors.has(floor) || floor < 1 || floor > 6) return false;
    const c = new THREE.Vector3(E[0], floor * FH + 1.4, E[1]); if (this.dist(c) > 6) return false;
    this.liftLeft--; this.liftFloors.add(floor); this.ding(c); this.g.controller.impulse(0.2);
    this.H.fired(35, [15, 25]); return true;
  }

  // ---------- RandomHaunts 每幀呼叫 ----------
  update(dt, t) {
    const floor = this.g.floor;
    this.updateBeds(dt, floor); this.updateHangs(dt, t); this.updateMirrors(dt, floor); this.updateTubs(dt, floor);
    this.updatePrints(dt); this.updateLive(dt, t); this.updateBanquet(dt);
  }
  /** 給 RandomHaunts 的隨機輪盤 */
  tries(p, floor) {
    if (this.g.outdoor) return [];
    return [() => this.tryHang(p, floor), () => this.tryPrints(p, floor), () => this.tryGuest(p, floor), () => this.tryVeil(p, floor), () => this.tryShoes(p, floor), () => this.tryBanquet(p, floor), () => this.tryLift(p, floor)];
  }
}

