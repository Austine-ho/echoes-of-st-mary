// Web Audio 3D 空間音效：全部程序合成（不需音檔）＋程序生成的走廊殘響
import * as THREE from 'three';

export class SpatialAudioEngine {
  constructor() { this.ctx = null; this.loops = new Set(); this._f = new THREE.Vector3(); }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const C = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = C.createGain(); this.master.gain.value = 0.9;
    const comp = C.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.master.connect(comp).connect(C.destination);
    this.reverb = C.createConvolver(); this.reverb.buffer = this.makeIR(2.6, 2.2);
    this.wet = C.createGain(); this.wet.gain.value = 0.55;
    this.reverb.connect(this.wet).connect(this.master);
    this.dry = C.createGain(); this.dry.connect(this.master);
    this.noiseBuf = this.makeNoise(2, 'white'); this.brownBuf = this.makeNoise(4, 'brown');
    this.startAmbience();
  }

  makeNoise(sec, type) {
    if (!this.ctx) return;
    const C = this.ctx, b = C.createBuffer(1, C.sampleRate * sec, C.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }
  makeIR(sec, decay) {
    if (!this.ctx) return;
    const C = this.ctx, len = C.sampleRate * sec, b = C.createBuffer(2, len, C.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // 早期反射（走廊牆面）＋指數衰減的擴散尾巴
        const early = i < C.sampleRate * 0.08 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 0.8 : 0;
        d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.45 + early) * (i < 200 ? i / 200 : 1);
      }
    }
    return b;
  }

  /** 建立一個位於 pos 的 3D 聲源，回傳輸入節點 */
  spatial(pos, { ref = 1.5, rolloff = 1.1, wet = 1 } = {}) {
    if (!this.ctx) return;
    const C = this.ctx;
    const p = C.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 60;
    p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
    const g = C.createGain();
    g.connect(p); p.connect(this.dry);
    const s = C.createGain(); s.gain.value = 0.35 * wet; p.connect(s).connect(this.reverb);
    return g;
  }
  flat(vol = 1, wet = 0.3) {
    if (!this.ctx) return;
    const C = this.ctx, g = C.createGain(); g.gain.value = vol; g.connect(this.dry);
    const s = C.createGain(); s.gain.value = wet; g.connect(s).connect(this.reverb);
    return g;
  }
  noiseSrc(buf = this.noiseBuf, loop = false, rate = 1) {
    const s = this.ctx.createBufferSource(); s.buffer = buf; s.loop = loop; s.playbackRate.value = rate;
    s.loopStart = Math.random(); return s;
  }
  filt(type, f, q = 1) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  env(g, t, a, peak, d, end = 0.0001) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d);
  }
  tone(out, f, t, dur, vol, type = 'sine', fEnd) {
    if (!this.ctx) return;
    const C = this.ctx, o = C.createOscillator(), g = C.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (fEnd) o.frequency.exponentialRampToValueAtTime(fEnd, t + dur);
    this.env(g, t, 0.004, vol, dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  burst(out, t, dur, vol, type, f, q = 1, rate = 1) {
    const s = this.noiseSrc(this.noiseBuf, false, rate), fl = this.filt(type, f, q), g = this.ctx.createGain();
    this.env(g, t, 0.003, vol, dur); s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }

  updateListener(cam) {
    if (!this.ctx) return;
    const L = this.ctx.listener, p = cam.position, f = cam.getWorldDirection(this._f);
    if (L.positionX) {
      const t = this.ctx.currentTime;
      L.positionX.setTargetAtTime(p.x, t, 0.02); L.positionY.setTargetAtTime(p.y, t, 0.02); L.positionZ.setTargetAtTime(p.z, t, 0.02);
      L.forwardX.setTargetAtTime(f.x, t, 0.02); L.forwardY.setTargetAtTime(f.y, t, 0.02); L.forwardZ.setTargetAtTime(f.z, t, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(p.x, p.y, p.z); L.setOrientation(f.x, f.y, f.z, 0, 1, 0); }
  }

  // ---------- 環境底噪 ----------
  startAmbience() {
    if (!this.ctx) return;
    const C = this.ctx;
    // 建築低頻嗡鳴
    this.drone = C.createGain(); this.drone.gain.value = 0.0; this.drone.connect(this.dry);
    for (const f of [41, 55.3, 82.7]) {
      const o = C.createOscillator(); o.frequency.value = f; o.type = 'sine';
      const g = C.createGain(); g.gain.value = 0.05; o.connect(g).connect(this.drone); o.start();
    }
    const room = this.noiseSrc(this.brownBuf, true); const lp = this.filt('lowpass', 220, 0.5);
    const rg = C.createGain(); rg.gain.value = 0.25; room.connect(lp).connect(rg).connect(this.drone); room.start();
    this.drone.gain.setTargetAtTime(0.5, C.currentTime, 3);
    // 頂樓風聲
    this.wind = C.createGain(); this.wind.gain.value = 0; this.wind.connect(this.dry);
    const wn = this.noiseSrc(this.brownBuf, true), bp = this.filt('bandpass', 400, 0.6);
    const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 260; lfo.connect(lg).connect(bp.frequency); lfo.start();
    wn.connect(bp).connect(this.wind); wn.start();
    this.nextDrip = 0; this.dripRate = 1;
  }
  setZone(floor, onRoof) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.wind.gain.setTargetAtTime(onRoof ? 1.4 : floor >= 5 ? 0.05 : 0.0, t, 1.5);
    this.drone.gain.setTargetAtTime(onRoof ? 0.15 : 0.35 + floor * 0.06, t, 2);
    this.wet.gain.setTargetAtTime(onRoof ? 0.12 : 0.55, t, 1);
    this.dripRate = floor <= 1 ? 2.2 : onRoof ? 0 : 0.8;
  }
  tick(t, camPos) {
    if (!this.ctx || this.dripRate === 0) return;
    if (t > this.nextDrip) {
      this.nextDrip = t + (1.5 + Math.random() * 5) / this.dripRate;
      const p = camPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 16, 1.5, (Math.random() - 0.5) * 16));
      this.drip(p);
    }
  }

  // ---------- 音效 ----------
  drip(pos) {
    if (!this.ctx) return;
    const C = this.ctx, out = this.spatial(pos, { ref: 1, rolloff: 1.4 }), t = C.currentTime;
    const f = 1400 + Math.random() * 1600;
    this.tone(out, f, t, 0.09, 0.12, 'sine', f * 0.45);
    this.burst(out, t, 0.02, 0.05, 'highpass', 3000);
  }
  footstep(pos, surface = 'concrete', run = false) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 2, wet: 1.3 }), v = run ? 0.5 : 0.32;
    if (surface === 'water') {
      this.burst(out, t, 0.22, v * 0.9, 'bandpass', 1800 + Math.random() * 900, 0.7);
      this.burst(out, t + 0.05, 0.3, v * 0.5, 'bandpass', 3800, 1.2);
      this.tone(out, 600 + Math.random() * 300, t + 0.02, 0.08, v * 0.15, 'sine', 300);
    } else if (surface === 'metal') {
      this.burst(out, t, 0.06, v, 'bandpass', 2400, 2);
      [523, 1310, 2290].forEach((f) => this.tone(out, f * (0.9 + Math.random() * 0.2), t, 0.35, v * 0.06, 'sine'));
    } else {
      this.burst(out, t, 0.07, v, 'bandpass', 900 + Math.random() * 600, 0.9);
      this.tone(out, 95 + Math.random() * 25, t, 0.08, v * 0.5, 'sine', 50);
      if (Math.random() < 0.5) this.burst(out, t + 0.04, 0.05, v * 0.35, 'highpass', 4000); // 碎屑
    }
  }
  cloth() {
    const t = this.ctx.currentTime, out = this.flat(0.5, 0.1);
    for (let i = 0; i < 4; i++) this.burst(out, t + i * 0.28 + Math.random() * 0.1, 0.25, 0.18, 'bandpass', 2500 + Math.random() * 1500, 0.5);
  }
  ladderStep() {
    const t = this.ctx.currentTime, out = this.flat(0.6, 0.6);
    [440, 1160, 1950, 3100].forEach((f) => this.tone(out, f * (0.95 + Math.random() * 0.1), t, 0.5, 0.05));
    this.burst(out, t, 0.04, 0.3, 'bandpass', 2000, 3);
  }
  doorCreak(pos, dur = 1.6, fast = false) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 1.8, wet: 1.4 });
    const o = C.createOscillator(); o.type = 'sawtooth';
    const d = fast ? dur * 0.45 : dur;
    o.frequency.setValueAtTime(55, t);
    for (let i = 1; i <= 8; i++) o.frequency.linearRampToValueAtTime(45 + Math.random() * 110, t + (d * i) / 8);
    const b1 = this.filt('bandpass', 950, 9), b2 = this.filt('bandpass', 1900, 7), g = C.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 0.08); g.gain.setValueAtTime(0.45, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(b1).connect(g); o.connect(b2).connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.1);
    this.burst(out, t, 0.05, 0.25, 'lowpass', 500); // 門鎖彈開
  }
  doorClose(pos) {
    const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 2, wet: 1.6 });
    this.burst(out, t, 0.12, 0.7, 'lowpass', 300); this.tone(out, 70, t, 0.2, 0.5, 'sine', 40);
  }
  doorRattle(pos) {
    const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 1.5 });
    for (let i = 0; i < 5; i++) { this.burst(out, t + i * 0.09, 0.05, 0.35, 'bandpass', 1300 + Math.random() * 500, 3); this.tone(out, 180, t + i * 0.09, 0.05, 0.2, 'square', 120); }
  }
  knock(pos, n = 3, hard = false) {
    const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 2.5, wet: 1.5 });
    for (let i = 0; i < n; i++) {
      const tt = t + (hard ? i * 0.17 + Math.random() * 0.05 : i * 0.42);
      const v = hard ? 1.0 : 0.65;
      this.burst(out, tt, hard ? 0.14 : 0.06, v, 'lowpass', hard ? 260 : 650, 1);
      this.tone(out, hard ? 72 : 105, tt, hard ? 0.25 : 0.12, v * 0.8, 'sine', hard ? 45 : 70);
      if (hard) this.burst(out, tt + 0.01, 0.2, 0.15, 'bandpass', 1600, 4); // 門框震動
    }
  }
  crash(pos, kind = 'metal') {
    const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 3, wet: 1.8 });
    this.burst(out, t, 0.35, 1.0, 'lowpass', 2500); this.tone(out, 80, t, 0.3, 0.8, 'sine', 40);
    const parts = kind === 'glass' ? [2300, 3150, 4400, 5900] : [310, 787, 1322, 2105, 2960];
    parts.forEach((f, i) => this.tone(out, f * (0.97 + Math.random() * 0.06), t + Math.random() * 0.02, kind === 'glass' ? 0.6 : 1.6 - i * 0.2, 0.13, 'sine'));
    // 彈跳
    [0.32, 0.55, 0.71].forEach((d, i) => { this.burst(out, t + d, 0.08, 0.4 / (i + 1), 'lowpass', 1800); parts.slice(0, 3).forEach((f) => this.tone(out, f, t + d, 0.4, 0.04 / (i + 1))); });
    if (kind === 'glass') for (let i = 0; i < 10; i++) this.burst(out, t + 0.05 + Math.random() * 0.5, 0.05, 0.2, 'highpass', 5000);
  }
  rollLoop(pos, dur) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 2 });
    const s = this.noiseSrc(this.noiseBuf, true), f = this.filt('bandpass', 700, 3), g = C.createGain();
    g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
  }
  /** 老式機械電話鈴，回傳 stop() */
  phoneRing(pos) {
    if (!this.ctx) return;
    const C = this.ctx, out = this.spatial(pos, { ref: 3, rolloff: 0.8, wet: 1.6 });
    const bell = C.createGain(); bell.gain.value = 0; bell.connect(out);
    const am = C.createGain(); am.gain.value = 0; am.connect(bell);
    const oscs = [1180, 2640, 3970, 5210].map((f, i) => { const o = C.createOscillator(); o.frequency.value = f; const g = C.createGain(); g.gain.value = [0.5, 0.25, 0.15, 0.08][i]; o.connect(g).connect(am); o.start(); return o; });
    const lfo = C.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 21; const lg = C.createGain(); lg.gain.value = 0.5; lfo.connect(lg).connect(am.gain); am.gain.value = 0.5; lfo.start();
    let alive = true;
    const pattern = () => {
      if (!alive) return;
      const t = C.currentTime;
      bell.gain.setValueAtTime(0, t); bell.gain.linearRampToValueAtTime(0.55, t + 0.02); bell.gain.setValueAtTime(0.55, t + 1.1); bell.gain.linearRampToValueAtTime(0, t + 1.18);
      this._ringT = setTimeout(pattern, 3000);
    };
    pattern();
    return { stop: () => { alive = false; clearTimeout(this._ringT); const t = C.currentTime; bell.gain.cancelScheduledValues(t); bell.gain.setTargetAtTime(0, t, 0.02); setTimeout(() => { oscs.forEach((o) => o.stop()); lfo.stop(); }, 300); } };
  }
  handsetBreath() {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.flat(0.9, 0.05);
    const tel = this.filt('bandpass', 1400, 0.9); tel.connect(out);
    const hum = C.createOscillator(); hum.frequency.value = 50; hum.type = 'sawtooth'; const hg = C.createGain(); hg.gain.value = 0.015; hum.connect(hg).connect(tel); hum.start(t); hum.stop(t + 7);
    const st = this.noiseSrc(this.noiseBuf, true), sg = C.createGain(); sg.gain.value = 0.05; st.connect(sg).connect(tel); st.start(t); st.stop(t + 7);
    for (let i = 0; i < 3; i++) {
      const tt = t + 0.6 + i * 2.1, s = this.noiseSrc(this.brownBuf), f = this.filt('bandpass', 600, 0.8), g = C.createGain();
      g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.9, tt + 0.9); g.gain.linearRampToValueAtTime(0.2, tt + 1.1); g.gain.linearRampToValueAtTime(0.7, tt + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, tt + 2.0);
      s.connect(f).connect(g).connect(tel); s.start(tt); s.stop(tt + 2.1);
    }
    for (let i = 0; i < 12; i++) this.burst(tel, t + Math.random() * 6.5, 0.01, 0.3, 'highpass', 2000);
    this.tone(out, 480, t + 6.6, 0.25, 0.2, 'square'); // 掛斷
  }
  /** 電視雪花雜訊，回傳 stop() */
  tvStatic(pos) {
    if (!this.ctx) return;
    const C = this.ctx, out = this.spatial(pos, { ref: 2 }), t = C.currentTime;
    this.burst(out, t, 0.05, 1.2, 'lowpass', 1200); // 通電的「啪」
    const s = this.noiseSrc(this.noiseBuf, true), hp = this.filt('highpass', 900, 0.5), g = C.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.45, t + 0.05);
    const whine = C.createOscillator(); whine.frequency.value = 15734; const wg = C.createGain(); wg.gain.value = 0.02;
    s.connect(hp).connect(g).connect(out); whine.connect(wg).connect(out); s.start(t); whine.start(t);
    return { stop: () => { const tt = C.currentTime; g.gain.setTargetAtTime(0.0001, tt, 0.02); wg.gain.setTargetAtTime(0, tt, 0.02); this.burst(out, tt, 0.25, 0.6, 'highpass', 3000); setTimeout(() => { s.stop(); whine.stop(); }, 400); } };
  }
  spark(pos) {
    const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 2 });
    for (let i = 0; i < 8; i++) this.burst(out, t + Math.random() * 0.4, 0.02, 0.5, 'highpass', 3500);
  }
  buzz(pos, dur = 0.3) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 1.5, rolloff: 1.5 }), o = C.createOscillator(), g = C.createGain();
    o.type = 'sawtooth'; o.frequency.value = 120; g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(this.filt('bandpass', 2400, 2)).connect(g).connect(out); o.start(t); o.stop(t + dur);
  }
  tinnitus(dur = 3) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.flat(1, 0), o = C.createOscillator(), g = C.createGain();
    o.frequency.value = 7200; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur);
    // 同時壓低環境音（耳鳴遮蔽）
    this.dry.gain.setValueAtTime(0.25, t); this.dry.gain.linearRampToValueAtTime(1, t + dur);
  }
  sting(intensity = 1) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.flat(0.9 * intensity, 1.2);
    this.tone(out, 62, t, 3.0, 0.7, 'sine', 31);
    const s = this.noiseSrc(this.brownBuf), f = this.filt('lowpass', 180), g = C.createGain();
    this.env(g, t, 0.3, 0.9, 2.8); s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 3.2);
    // 不協和高音弦
    [1244, 1318].forEach((fr) => { const o = C.createOscillator(), gg = C.createGain(); o.frequency.value = fr; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.03, t + 1.2); gg.gain.exponentialRampToValueAtTime(0.0001, t + 3.5); o.connect(gg).connect(out); o.start(t); o.stop(t + 3.6); });
  }
  whisperSwell(pos) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 2, wet: 2 });
    const s = this.noiseSrc(this.noiseBuf), f = this.filt('bandpass', 900, 6), g = C.createGain();
    f.frequency.setValueAtTime(700, t); f.frequency.linearRampToValueAtTime(1500, t + 0.8); f.frequency.linearRampToValueAtTime(600, t + 1.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + 2.3);
  }
  click() { if (!this.ctx) return; const t = this.ctx.currentTime, out = this.flat(0.5, 0); this.burst(out, t, 0.02, 0.6, 'bandpass', 2500, 2); this.tone(out, 1900, t, 0.02, 0.1, 'square'); }
  paper() { const t = this.ctx.currentTime, out = this.flat(0.6, 0.1); for (let i = 0; i < 5; i++) this.burst(out, t + i * 0.05, 0.06, 0.25, 'highpass', 2500 + Math.random() * 2500); }
  /** 監視器警報嗶聲 */
  beep(pos) { if (!this.ctx) return; const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 1.2, rolloff: 1.2, wet: 0.6 }); this.tone(out, 1046, t, 0.13, 0.22, 'square'); this.tone(out, 1046, t + 0.18, 0.13, 0.22, 'square'); }
  /** 長音（心跳停止的平線） */
  flatline(pos, dur = 2.5) { if (!this.ctx) return; const t = this.ctx.currentTime, out = this.spatial(pos, { ref: 1.2, rolloff: 1.1, wet: 0.7 }); this.tone(out, 1046, t, dur, 0.16, 'square'); }
  /** 女孩在遠處哼歌（很慢、走音的搖籃曲） */
  hum(pos) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = this.spatial(pos, { ref: 2, rolloff: 0.9, wet: 1.8 });
    const notes = [392, 330, 392, 440, 392, 330, 294, 330, 262];
    notes.forEach((f, i) => {
      const o = C.createOscillator(), g = C.createGain(), v = C.createOscillator(), vg = C.createGain();
      o.type = 'triangle'; o.frequency.value = f * (0.99 + Math.random() * 0.015); v.frequency.value = 5.2; vg.gain.value = f * 0.012;
      v.connect(vg).connect(o.frequency);
      const s = t + i * 0.62, d = i === notes.length - 1 ? 1.6 : 0.58;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.09, s + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, s + d);
      const lp = this.filt('lowpass', 1400, 0.5);
      o.connect(lp).connect(g).connect(out); o.start(s); v.start(s); o.stop(s + d + 0.05); v.stop(s + d + 0.05);
    });
  }
  /** 劃火柴 */
  match() { if (!this.ctx) return; const t = this.ctx.currentTime, out = this.flat(0.6, 0.2); this.burst(out, t, 0.12, 0.5, 'highpass', 3200); this.burst(out, t + 0.08, 0.5, 0.2, 'bandpass', 600, 0.7); }
  /** 吹熄 */
  blowOut() { if (!this.ctx) return; const t = this.ctx.currentTime, out = this.flat(0.5, 0.6); this.burst(out, t, 0.45, 0.35, 'bandpass', 420, 0.8); }
  /** 尖叫：pos 為空時貼臉（驚嚇） */
  scream(pos, vol = 1) {
    if (!this.ctx) return;
    const C = this.ctx, t = C.currentTime, out = pos ? this.spatial(pos, { ref: 3, rolloff: 0.8, wet: 1.5 }) : this.flat(vol, 0.5);
    for (const [f0, f1, det] of [[540, 1350, 0], [560, 1420, 7], [1080, 2600, -5]]) {
      const o = C.createOscillator(), g = C.createGain(), fl = this.filt('bandpass', 1600, 1.2);
      o.type = 'sawtooth'; o.detune.value = det * 10; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.25); o.frequency.exponentialRampToValueAtTime(f0 * 1.4, t + 1.3);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(fl).connect(g).connect(out); o.start(t); o.stop(t + 1.5);
    }
    this.burst(out, t, 1.1, 0.5 * vol, 'bandpass', 2200, 0.8);
  }
  heartbeat(n = 6) { const t = this.ctx.currentTime, out = this.flat(0.9, 0); for (let i = 0; i < n; i++) { this.tone(out, 52, t + i * 0.75, 0.12, 0.6, 'sine', 38); this.tone(out, 48, t + i * 0.75 + 0.22, 0.12, 0.45, 'sine', 35); } }
}
