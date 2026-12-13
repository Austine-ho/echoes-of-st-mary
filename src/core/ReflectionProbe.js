// 盒狀投影反射探針（Box-Projected Cube Map）：在走廊中央拍一張立方體環境貼圖，
// 依走廊的長方體邊界修正反射方向，讓濕地板上的燈光、牆面倒影落在正確位置（手機也很便宜，只拍一次）
import * as THREE from 'three';

const PARS = /* glsl */`
varying vec3 vProbeWPos;
uniform vec3 uBoxMin; uniform vec3 uBoxMax; uniform vec3 uProbePos; uniform float uSpecBoost;
vec3 boxProject( vec3 dir ) {
  vec3 d = normalize( dir );
  vec3 tMax = ( uBoxMax - vProbeWPos ) / d;
  vec3 tMin = ( uBoxMin - vProbeWPos ) / d;
  vec3 t = max( tMax, tMin );
  float dist = min( min( t.x, t.y ), t.z );
  return vProbeWPos + d * dist - uProbePos;
}
`;

export class ReflectionProbe {
  constructor(renderer, scene, { pos, min, max, size = 256 }) {
    this.renderer = renderer; this.scene = scene;
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.cam = new THREE.CubeCamera(0.05, 80, this.rt); this.cam.position.copy(pos);
    this.uniforms = { uBoxMin: { value: min.clone() }, uBoxMax: { value: max.clone() }, uProbePos: { value: pos.clone() }, uSpecBoost: { value: 1 } };
    this.mats = [];
  }

  /** 讓材質使用此探針做盒狀投影反射 */
  apply(material, intensity = 1, specBoost = 1) {
    material.envMap = this.rt.texture; material.envMapIntensity = intensity; this.uniforms.uSpecBoost.value = specBoost;
    const u = this.uniforms;
    material.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vProbeWPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvProbeWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
      let chunk = THREE.ShaderChunk.envmap_physical_pars_fragment.replace(
        'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );',
        'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\treflectVec = boxProject( reflectVec );');
      // 濕地板：只放大鏡面反射（getIBLRadiance），不影響漫射環境光
      const i = chunk.indexOf('getIBLRadiance');
      chunk = chunk.slice(0, i) + chunk.slice(i).replace('envMapColor.rgb * envMapIntensity;', 'envMapColor.rgb * envMapIntensity * uSpecBoost;');
      if (!chunk.includes('uSpecBoost') || !chunk.includes('boxProject')) console.warn('ReflectionProbe: shader patch failed');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\n' + PARS)
        .replace('#include <envmap_physical_pars_fragment>', chunk);
    };
    material.customProgramCacheKey = () => 'boxprobe';
    material.needsUpdate = true;
    this.mats.push(material);
  }

  /** 拍攝（hide：拍攝時暫時隱藏的物件，例如手電筒光錐、灰塵） */
  capture(hide = []) {
    const vis = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false));
    const tm = this.renderer.toneMapping; this.renderer.toneMapping = THREE.NoToneMapping;
    this.cam.update(this.renderer, this.scene);
    this.renderer.toneMapping = tm;
    hide.forEach((o, i) => (o.visible = vis[i]));
    this.rt.texture.needsPMREMUpdate = true;
  }
}
