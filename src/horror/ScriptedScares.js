// 門窗白影閃現、物體墜落、斷線電話、CRT 電視自動開啟、門後敲門
import * as THREE from 'three';
import { hauntTex } from './HauntArt.js';
import { FH } from '../world/BuildKit.js';

function silhouetteTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.filter = 'blur(9px)'; g.fillStyle = 'rgba(235,238,240,0.95)';
  g.beginPath(); g.ellipse(64, 46, 20, 25, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(30, 80); g.quadraticCurveTo(64, 62, 98, 80); g.lineTo(112, 250); g.lineTo(16, 250); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** 事件 2：毛玻璃後的白影閃過 */
export class GlassSilhouette {
  constructor(scene) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.75), new THREE.MeshBasicMaterial({ map: hauntTex('figure_blur.png', silhouetteTexture), transparent: true, depthWrite: false, opacity: 0.9, toneMapped: false }));
    this.mesh.visible = false; scene.add(this.mesh); this.t = -1;
  }
  play(door, playerPos) {
    const gw = door.glassWorld(new THREE.Vector3());
    const n = door.axis === 'x' ? new THREE.Vector3(0, 0, door.into) : new THREE.Vector3(door.into, 0, 0);
    const along = door.axis === 'x' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1);
    this.start = gw.clone().addScaledVector(n, 0.7).addScaledVector(along, -1.1); this.start.y = door.floor * FH + 0.95;
    this.end = this.start.clone().addScaledVector(along, 2.2);
    this.mesh.lookAt(playerPos.x, this.start.y, playerPos.z);
    this.mesh.position.copy(this.start); this.mesh.visible = true; this.t = 0;
  }
  update(dt) {
    if (this.t < 0) return;
    this.t += dt; const u = this.t / 0.45;
    this.mesh.position.lerpVectors(this.start, this.end, u);
    this.mesh.material.opacity = 0.9 * Math.sin(Math.min(1, u) * Math.PI);
    if (u >= 1) { this.mesh.visible = false; this.t = -1; }
  }
}

/** 事件 4：身後物體翻倒（簡易剛體：繞底部樞軸傾倒 → 撞地彈跳 → 滾動）*/
export class PropDrop {
  constructor(anchor, audio) {
    this.a = anchor; this.audio = audio; this.state = 'idle'; this.th = 0; this.w = 0;
    this.obj = anchor.obj;
  }
  fire(fromPos) {
    if (this.state !== 'idle' || !this.obj) return;
    this.state = 'fall';
    const d = new THREE.Vector3().subVectors(fromPos, this.obj.position).setY(0).normalize();
    this.dir = d.lengthSq() ? d : new THREE.Vector3(1, 0, 0);
    this.axis = new THREE.Vector3(this.dir.z, 0, -this.dir.x);
    this.q0 = this.obj.quaternion.clone(); this.p0 = this.obj.position.clone();
    this.th = 0.05; this.w = 0.4; this.vy = 0; this.roll = 0; this.hit = false;
  }
  update(dt) {
    if (this.state === 'idle' || this.state === 'done') return;
    const o = this.obj;
    if (this.a.kind === 'iv') {
      if (this.state === 'fall') {
        this.w += (9.8 / 1.0) * Math.sin(this.th) * dt; this.th += this.w * dt;
        if (this.th >= Math.PI / 2 - 0.04) {
          this.th = Math.PI / 2 - 0.04; this.w *= -0.28;
          if (!this.hit) { this.hit = true; this.audio.crash(o.position.clone().addScaledVector(this.dir, 0.9).setY(o.position.y + 0.2), 'metal'); this.audio.rollLoop(o.position, 3.5); }
          if (Math.abs(this.w) < 0.25) { this.state = 'roll'; this.rv = 0.5; }
        }
      } else if (this.state === 'roll') {
        this.rv *= Math.exp(-dt * 0.9); this.roll += this.rv * dt;
        o.position.addScaledVector(this.axis, this.rv * dt * 0.3);
        if (this.rv < 0.02) this.state = 'done';
      }
      o.quaternion.copy(this.q0).premultiply(new THREE.Quaternion().setFromAxisAngle(this.axis, -this.th));
      o.rotateY(this.roll * 3);
    } else {
      // 托盤從桌面滑落
      if (this.state === 'fall') {
        this.vy -= 9.8 * dt;
        o.position.y += this.vy * dt; o.position.addScaledVector(this.dir, -dt * 0.9);
        o.rotateX(dt * 4); o.rotateZ(dt * 2);
        const floorY = Math.floor(this.p0.y / FH + 0.01) * FH + 0.02;
        if (o.position.y <= floorY) {
          o.position.y = floorY;
          if (!this.hit) { this.hit = true; this.audio.crash(o.position.clone(), 'metal'); this.audio.crash(o.position.clone(), 'glass'); }
          this.vy = -this.vy * 0.25; if (Math.abs(this.vy) < 0.5) { this.state = 'done'; o.rotation.x = 0; o.rotation.z = 0.2; }
        }
      }
    }
  }
}

/** 事件 6：斷線電話鈴響 */
export class PhoneEvent {
  constructor(anchor, audio) { this.a = anchor; this.audio = audio; this.ringing = false; this.done = false; this.t = 0; }
  ring() { if (this.ringing || this.done) return; this.ringing = true; this.handle = this.audio.phoneRing(this.a.pos); this.t = 0; }
  stop() { if (!this.ringing) return; this.ringing = false; this.done = true; this.handle?.stop(); }
  pickup() {
    this.stop();
    const hs = this.a.obj.userData.handset;
    if (hs) { this.hs0 = hs.position.clone(); this.liftT = 0; }
    this.audio.handsetBreath();
    setTimeout(() => { this.liftT = -1; if (hs && this.hs0) hs.position.copy(this.hs0); }, 7000);
  }
  update(dt) {
    if (this.ringing) {
      this.t += dt;
      // 聽筒在座上震動
      const hs = this.a.obj.userData.handset; if (hs) hs.position.y = 0.135 + (Math.sin(this.t * 140) > 0 && (this.t % 3) < 1.15 ? 0.002 : 0);
      if (this.t > 30) this.stop();
    }
    if (this.liftT >= 0 && this.hs0) {
      this.liftT += dt; const hs = this.a.obj.userData.handset;
      hs.position.y = this.hs0.y + Math.min(1, this.liftT * 2) * 0.12;
    }
  }
}

/** 事件 7：CRT 電視自動開啟（雪花雜訊 shader + 人臉輪廓 + 照亮周圍地板） */
export class CRTEvent {
  constructor(anchor, audio, light) {
    this.a = anchor; this.audio = audio; this.light = light; this.state = 'off'; this.t = 0;
    const s = anchor.scale ?? 1;
    this.uni = { uTime: { value: 0 }, uOn: { value: 0 }, uFace: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, toneMapped: false,
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform float uTime; uniform float uOn; uniform float uFace; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
void main(){
  vec2 uv = vUv; vec2 c = uv - 0.5;
  float n = h(floor(uv*vec2(160.0,120.0)) + floor(uTime*30.0)*1.7);
  float scan = 0.82 + 0.18*sin(uv.y*420.0 + uTime*20.0);
  float roll = smoothstep(0.0,0.05, abs(fract(uv.y - uTime*0.35) - 0.5));
  // 若隱若現的人臉：橢圓頭部＋眼窩＋嘴
  vec2 f = (uv - vec2(0.5,0.52)) * vec2(1.0,0.85);
  float head = smoothstep(0.24,0.18, length(f));
  float eyes = smoothstep(0.045,0.02, length(f - vec2(-0.07,0.04))) + smoothstep(0.045,0.02, length(f - vec2(0.07,0.04)));
  float mouth = smoothstep(0.03,0.01, length((f - vec2(0.0,-0.09))*vec2(0.6,1.6)));
  float face = clamp(head*0.55 - eyes - mouth*0.8, -0.6, 1.0) * uFace;
  float v = mix(n, 0.5 + face, 0.45*uFace) * scan * (0.75+0.25*roll);
  float vig = smoothstep(0.75, 0.25, length(c*vec2(1.0,1.2)));
  gl_FragColor = vec4(vec3(v)*vig*uOn*1.6, 1.0);
}`,
    });
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38 * s, 0.29 * s), mat);
    const tv = anchor.obj;
    if (tv) {
      // Poly Haven Television_01 螢幕朝 +Z
      this.screen.position.set(0, 0.25 * s, 0.215 * s);
      tv.add(this.screen);
    }
    this.screen.visible = false;
  }
  turnOn(dur = 3.2) {
    if (this.state !== 'off') return;
    this.state = 'on'; this.t = 0; this.dur = dur; this.screen.visible = true;
    this.handle = this.audio.tvStatic(this.a.pos);
    this.light.position.copy(this.a.pos).add(new THREE.Vector3(Math.sin(this.a.yaw) * 0.6, 0.1, Math.cos(this.a.yaw) * 0.6));
    this.light.color.set(0xcfe0ff);
  }
  update(dt, t) {
    if (this.state !== 'on') return;
    this.t += dt; this.uni.uTime.value = t;
    const on = Math.min(1, this.t * 8);
    this.uni.uOn.value = on * (0.85 + Math.random() * 0.15);
    this.uni.uFace.value = this.t > 0.8 && this.t < this.dur - 0.4 ? Math.min(1, (this.t - 0.8) * 1.2) * (0.6 + 0.4 * Math.sin(t * 13)) : 0;
    this.light.intensity = 3.2 * this.uni.uOn.value;
    if (this.t > this.dur) {
      this.state = 'dead'; this.screen.visible = true; this.uni.uOn.value = 0; this.light.intensity = 0;
      this.handle?.stop(); this.audio.spark(this.a.pos);
    }
  }
}

/** 事件 5：反鎖門後的敲門 → 拍門 */
export class Knocker {
  constructor(door, audio) { this.door = door; this.audio = audio; this.state = 'idle'; this.t = 0; }
  update(dt, playerPos, allow) {
    const d = playerPos.distanceTo(this.door.center);
    if (this.state === 'idle' && d < 3.2 && allow()) { this.state = 'knocked'; this.t = 0; this.audio.knock(this.door.center, 3, false); return 'knock'; }
    if (this.state === 'knocked') {
      this.t += dt;
      if (d < 2.0 && this.t > 3) { this.state = 'bang'; this.t = 0; this.audio.knock(this.door.center, 7, true); return 'bang'; }
      if (d > 7) this.state = 'done';
    }
    if (this.state === 'bang') {
      this.t += dt;
      this.door.leaf.rotation.y = this.door.angle + (this.t < 1.6 ? (Math.random() - 0.5) * 0.03 : 0);
      if (this.t > 1.8) { this.state = 'done'; this.door.leaf.rotation.y = this.door.angle; }
    }
    return null;
  }
}
