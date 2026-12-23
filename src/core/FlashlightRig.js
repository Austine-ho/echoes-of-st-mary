// 隨身手電筒：延遲跟隨的 SpotLight + IES 光斑 Cookie + GLSL 體積光錐 + 光束中的漂浮塵埃
import * as THREE from 'three';

function makeCookie() {
  // 模擬真實 LED 手電筒的 IES 光斑：中心熱點、反光杯同心環、外圈色散、玻璃上的灰塵
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const img = g.createImageData(S, S);
  const rnd = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (x - S / 2) / (S / 2), dy = (y - S / 2) / (S / 2);
    const r = Math.hypot(dx, dy);
    // 真實手電筒：中央有柔和的亮芯、主光束往外漸暗、外圍一圈淡淡的溢光；
    // 不做反光杯環紋、外環、色散與鏡片污漬（那些會形成一圈圈的假光斑）
    let v = 0.42 * Math.exp(-r * r * 7);                  // 柔和亮芯
    v += 0.5 * Math.pow(Math.max(0, 1 - r * r), 1.3);    // 主光束
    v *= THREE.MathUtils.smoothstep(1.0, 0.45, r);
    v += 0.09 * THREE.MathUtils.smoothstep(1.0, 0.6, r); // 外圍溢光
    v *= 0.96 + 0.04 * rnd(x, y);
    const fringe = 0;
    const i = (y * S + x) * 4;
    img.data[i] = Math.min(255, (v + fringe * 0.6) * 255);
    img.data[i + 1] = Math.min(255, (v + fringe * 0.2) * 250);
    img.data[i + 2] = Math.min(255, (v + fringe) * 235);
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // 鏡片上的污漬
  g.globalCompositeOperation = 'multiply';
  for (let k = 0; k < 0; k++) { // 鏡片污漬會投出暗斑，已停用
    const x = S * (0.25 + Math.random() * 0.5), y = S * (0.25 + Math.random() * 0.5), rr = 4 + Math.random() * 16;
    const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(150,150,150,1)'); gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const coneVS = /* glsl */`
varying vec3 vN; varying vec3 vView; varying float vLen; varying vec3 vLocal;
void main(){
  vLocal = position;
  vLen = clamp(-position.y / 1.0 + 0.5, 0.0, 1.0);
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vN = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const coneFS = /* glsl */`
uniform float uTime; uniform float uIntensity; uniform vec3 uColor; uniform float uMode;
varying vec3 vN; varying vec3 vView; varying float vLen; varying vec3 vLocal;
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
  float dv = abs(dot(normalize(vN), normalize(vView)));
  float fres = mix(pow(dv, 1.6), 0.25 + 0.75 * (1.0 - dv), uMode);   // 0：邊緣柔化光錐；1：沿光束看時仍可見的體積光柱
  float along = 1.0 - vLen;                                              // 0=燈頭 1=遠端
  float fade = pow(1.0 - along, 2.2) * smoothstep(0.0, 0.06, along);
  float n = noise(vLocal * 2.2 + vec3(0.0, uTime * 0.35, uTime * 0.12)) * 0.6
          + noise(vLocal * 5.0 - vec3(uTime * 0.2)) * 0.4;
  float a = fres * fade * (0.55 + 0.6 * n) * uIntensity;
  gl_FragColor = vec4(uColor * a, a);
}`;

const dustVS = /* glsl */`
uniform vec3 uLightPos; uniform vec3 uLightDir; uniform float uCos; uniform float uOn; uniform float uTime;
attribute float aSeed; varying float vB;
void main(){
  vec3 p = position;
  p += vec3(sin(uTime*0.3+aSeed*40.0), sin(uTime*0.21+aSeed*17.0)*0.6, cos(uTime*0.27+aSeed*23.0)) * 0.08;
  vec4 wp = modelMatrix * vec4(p,1.0);
  vec3 d = wp.xyz - uLightPos; float dist = length(d);
  float c = dot(d/dist, uLightDir);
  float inCone = smoothstep(uCos, uCos + 0.04, c);
  vB = inCone * uOn * (1.0 / (1.0 + dist*dist*0.08)) * (0.4 + 0.6 * fract(aSeed*91.7));
  vec4 mv = viewMatrix * wp;
  gl_PointSize = min(7.0, (2.0 + 3.0*fract(aSeed*13.1)) * (5.0 / -mv.z));
  vB *= smoothstep(0.5, 1.2, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const dustFS = /* glsl */`
varying float vB;
void main(){ vec2 q = gl_PointCoord - 0.5; float r = length(q); if(r>0.5) discard;
  float a = smoothstep(0.5, 0.0, r) * vB; gl_FragColor = vec4(vec3(1.0,0.96,0.88)*a, a); }`;

export class FlashlightRig {
  constructor(scene, camera, quality) {
    this.scene = scene; this.camera = camera; this.quality = quality;
    this.on = true; this.focus = 0; this.flickerT = 0; this.dead = 0;
    this.baseIntensity = 330; this.baseAngle = 0.78;
    this.holder = new THREE.Object3D(); // 手持位置，延遲跟隨鏡頭
    this.handOffset = [0.18, -0.2, -0.15];
    scene.add(this.holder);
    const spot = (this.spot = new THREE.SpotLight(0xffe6c4, this.baseIntensity, 34, this.baseAngle, 0.9, 2));
    spot.castShadow = quality.shadows;
    spot.shadow.mapSize.set(quality.shadowSize, quality.shadowSize);
    spot.shadow.camera.near = 0.15; spot.shadow.camera.far = 18;
    spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02;
    spot.shadow.radius = 3;
    spot.map = makeCookie();
    spot.position.set(0, 0, 0);
    this.holder.add(spot);
    spot.target.position.set(0, 0, -1);
    this.holder.add(spot.target);
    // 手電筒周圍的微弱反彈光（光打到牆面反彈回來讓近處不至於死黑）
    this.bounce = new THREE.PointLight(0xffe2c4, 0.0, 9, 1.6);
    scene.add(this.bounce);

    // 體積光錐
    const len = 6.5, rad = Math.tan(this.baseAngle) * len;
    const cg = new THREE.CylinderGeometry(0.035, rad, len, 48, 24, true);
    cg.translate(0, -len / 2, 0); cg.rotateX(Math.PI / 2); // 燈頭在原點，往 -Z 展開
    this.coneMat = new THREE.ShaderMaterial({
      vertexShader: coneVS.replace('vLen = clamp(-position.y / 1.0 + 0.5, 0.0, 1.0);', `vLen = clamp(1.0 + position.z / ${len.toFixed(2)}, 0.0, 1.0);`),
      fragmentShader: coneFS,
      uniforms: { uTime: { value: 0 }, uIntensity: { value: 0.11 }, uColor: { value: new THREE.Color(1, 0.95, 0.86) }, uMode: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    this.cone = new THREE.Mesh(cg, this.coneMat);
    this.cone.frustumCulled = false; this.cone.renderOrder = 10;
    this.holder.add(this.cone);
    // 光束核心：從鏡片射出、約 2 公尺內明顯可見的亮光柱（參考影片）
    const blen = 3.0, bg = new THREE.CylinderGeometry(0.018, 0.2, blen, 32, 16, true);
    bg.translate(0, -blen / 2, 0); bg.rotateX(Math.PI / 2);
    this.beamMat = this.coneMat.clone();
    this.beamMat.vertexShader = coneVS.replace('vLen = clamp(-position.y / 1.0 + 0.5, 0.0, 1.0);', `vLen = clamp(1.0 + position.z / ${blen.toFixed(2)}, 0.0, 1.0);`);
    this.beamMat.uniforms = { uTime: { value: 0 }, uIntensity: { value: 0.5 }, uColor: { value: new THREE.Color(1, 0.96, 0.9) }, uMode: { value: 1 } };
    this.beam = new THREE.Mesh(bg, this.beamMat);
    this.beam.frustumCulled = false; this.beam.renderOrder = 11; this.beam.position.z = -0.01;
    this.holder.add(this.beam);
    // 鏡頭光暈
    const gc = document.createElement('canvas'); gc.width = gc.height = 64;
    const gg = gc.getContext('2d'), gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,240,1)'); gr.addColorStop(0.25, 'rgba(255,240,215,0.5)'); gr.addColorStop(1, 'rgba(255,230,200,0)');
    gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
    this.glowMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false });
    this.glow = new THREE.Sprite(this.glowMat); this.glow.scale.setScalar(0.035); this.glow.position.z = -0.012; this.glow.renderOrder = 12;
    this.holder.add(this.glow);

    // 灰塵粒子
    const N = quality.dust, P = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { P[i * 3] = (Math.random() - 0.5) * 10; P[i * 3 + 1] = (Math.random() - 0.5) * 4; P[i * 3 + 2] = (Math.random() - 0.5) * 10; seed[i] = Math.random(); }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(P, 3));
    dg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.dustMat = new THREE.ShaderMaterial({
      vertexShader: dustVS, fragmentShader: dustFS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uLightPos: { value: new THREE.Vector3() }, uLightDir: { value: new THREE.Vector3() }, uCos: { value: Math.cos(this.baseAngle) }, uOn: { value: 1 }, uTime: { value: 0 } },
    });
    this.dust = new THREE.Points(dg, this.dustMat);
    this.dust.frustumCulled = false;
    scene.add(this.dust);
    this.dustCell = new THREE.Vector3();

    this._q = new THREE.Quaternion(); this._v = new THREE.Vector3(); this._dir = new THREE.Vector3();
    this.raycaster = new THREE.Raycaster();
    this.lagQ = new THREE.Quaternion();
  }

  toggle() { this.on = !this.on; return this.on; }
  flicker(sec = 1.2) { this.flickerT = Math.max(this.flickerT, sec); }
  kill(sec = 2) { this.dead = Math.max(this.dead, sec); }

  /** 第一人稱手持手電筒模型（鏡片中心＝持握點原點） */
  attachHand(model) {
    this.hand = model;
    model.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
      if (o.material.name === 'torch_lens') { this.lensMat = o.material; }
    });
    model.position.set(0, 0, 0.004); model.rotation.set(-0.2, 0.14, -0.15);
    this.holder.add(model);
    this.handOffset = [0.15, -0.165, -0.36];
    // 手電筒本體的漏光，讓手套與袖子在黑暗中仍可辨識
    this.handFill = new THREE.PointLight(0xffeedd, 0, 0.9, 2);
    this.handFill.position.set(-0.05, 0.12, 0.12); this.holder.add(this.handFill);
  }

  update(dt, t, bob, world) {
    const cam = this.camera;
    // 手持位置：鏡頭右下方，旋轉延遲（慣性）
    const offset = this._v.set(...this.handOffset).applyQuaternion(cam.quaternion);
    this.holder.position.copy(cam.position).add(offset);
    const aim = this._aim || (this._aim = new THREE.Vector3());
    aim.set(0, 0, -7).applyQuaternion(cam.quaternion).add(cam.position);
    const am = this._am || (this._am = new THREE.Matrix4());
    am.lookAt(this.holder.position, aim, this._up || (this._up = new THREE.Vector3(0, 1, 0)).set(0, 1, 0).applyQuaternion(cam.quaternion));
    this._q.setFromRotationMatrix(am);
    this.lagQ.slerp(this._q, 1 - Math.exp(-dt * 11));
    this.holder.quaternion.copy(this.lagQ);
    // 手部微晃
    this.holder.rotateX(Math.sin(t * 1.7) * 0.006 + bob.y * 0.6);
    this.holder.rotateY(Math.sin(t * 1.3) * 0.008 + bob.x * 0.5);

    // 聚焦：光圈變窄、變亮
    const ang = this.baseAngle * (1 - 0.3 * this.focus);
    this.spot.angle = ang;
    let I = this.baseIntensity * (1 + 0.8 * this.focus);
    // 閃爍
    if (this.flickerT > 0) {
      this.flickerT -= dt;
      const f = Math.random();
      I *= f < 0.35 ? 0.03 : f < 0.5 ? 0.4 : 1;
    }
    // 相機自動曝光：照近的東西會縮光圈，不會整片爆白；照遠處維持原本亮度
    const wantExp = THREE.MathUtils.clamp(Math.pow((this.meterDist ?? 6) / 3.4, 1.15), 0.3, 1);
    this.exp = (this.exp ?? 1) + (wantExp - (this.exp ?? 1)) * Math.min(1, dt * 5);
    if (this.dead > 0) { this.dead -= dt; I = 0; }
    if (!this.on) I = 0;
    this.spot.intensity = I * this.exp;
    const k = I / this.baseIntensity;
    if (this.handFill) { this.handFill.intensity = 0.003 + 0.022 * k; this.lensMat.emissiveIntensity = 4 * k; }
    this.coneMat.uniforms.uIntensity.value = 0.13 * k;
    this.coneMat.uniforms.uTime.value = t;
    this.beamMat.uniforms.uIntensity.value = (this.quality.post ? 0.5 : 0.62) * k;
    this.beamMat.uniforms.uTime.value = t;
    this.beam.visible = false; // 不畫可見光束（看起來假），只留照在物體上的光斑
    this.glowMat.opacity = 0;
    this.cone.scale.set(1 - 0.35 * this.focus, 1 - 0.35 * this.focus, 1);
    this.cone.visible = false;

    // 反彈光：依光束擊中距離調整
    this._dir.set(0, 0, -1).applyQuaternion(this.holder.quaternion);
    let hitDist = 10;
    if (world) {
      // 測光：中央＋光圈四角輪流量（每格一條射線），取平均；中間擋一張椅背不會讓整間房變暗
      const M = (this.meter ??= { d: [6, 6, 6, 6, 6], i: 0, v: new THREE.Vector3() }), i = (M.i = (M.i + 1) % 5);
      if (i) M.v.set(i & 1 ? 0.24 : -0.24, i > 2 ? 0.16 : -0.16, -1).normalize().applyQuaternion(this.holder.quaternion); else M.v.copy(this._dir);
      const floor = M.v.y < -0.01 ? 1.5 / -M.v.y : 12; // 地板不在碰撞盒裡，用視線高度估
      M.d[i] = Math.min(world.raycast(this.holder.position, M.v, 12), floor);
      this.meterDist = (M.d[0] + M.d[1] + M.d[2] + M.d[3] + M.d[4]) / 5;
      hitDist = M.d[0];
      this.bounceD = (this.bounceD ?? 1.5) + (Math.min(2.6, Math.max(0.2, hitDist * 0.5)) - (this.bounceD ?? 1.5)) * Math.min(1, dt * 8);
      this.bounce.position.copy(this.holder.position).addScaledVector(this._dir, this.bounceD);
    }
    this.bounce.intensity = k * 2.6 * THREE.MathUtils.clamp(3.0 / (hitDist + 0.5), 0.35, 1.3);
    // 光錐長度依擊中距離縮短，避免穿牆
    this.cone.scale.z = THREE.MathUtils.clamp(hitDist / 6.5, 0.1, 1);

    // 灰塵跟著玩家（網格對齊避免整體移動感）
    this.dust.position.set(Math.round(cam.position.x / 2) * 2, Math.round(cam.position.y / 2) * 2, Math.round(cam.position.z / 2) * 2);
    this.dustMat.uniforms.uLightPos.value.copy(this.holder.position);
    this.dustMat.uniforms.uLightDir.value.copy(this._dir);
    this.dustMat.uniforms.uCos.value = Math.cos(ang);
    this.dustMat.uniforms.uOn.value = k;
    this.dustMat.uniforms.uTime.value = t;
  }

  /** 手電筒是否照到某點（給靈異導演用） */
  illuminates(p, maxDist = 18) {
    if (this.spot.intensity < 1) return false;
    const d = this._v.copy(p).sub(this.holder.position);
    const dist = d.length();
    if (dist > maxDist) return false;
    return d.normalize().dot(this._dir) > Math.cos(this.spot.angle * 0.9);
  }
}
