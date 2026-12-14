// 全材質磨損疊加（著色器程序生成，不需額外貼圖）
//   0 建築面：牆面由上往下的流淚水痕、牆腳與天花板下緣積污、黴斑；地板污斑與積水；天花板水漬圈
//   1 金屬：鏽斑（含垂直鏽痕），鏽處變粗糙、失去金屬感
//   2 油漆／木：掉漆露底
//   3 道具：頂面積灰、靠地面處積污
// 法線用世界座標的螢幕導數求面法線，所以 InstancedMesh 與合併網格都適用。
import * as THREE from 'three';

const PARS = /* glsl */`
varying vec3 vWearPos;
uniform float uEnvSpec;
uniform vec4 uInK;
float wHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float wNoise( vec3 x ) {
  vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( wHash( i ), wHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 0 ) ), wHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( wHash( i + vec3( 0, 0, 1 ) ), wHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 1 ) ), wHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
float wFbm( vec3 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < WEAR_OCT; i ++ ) { s += a * wNoise( p ); p = p * 2.03 + vec3( 1.7, 9.2, 3.1 ); a *= 0.5; } return s; }
`;

const BODY = /* glsl */`
  // 建築內部（外牆內側以內、屋頂以下）：玩家在室外時，室內一律套室內的環境光，避免從外面看進去比走進去還亮
  vec4 wInK = ( vWearPos.x > -0.1 && vWearPos.x < 48.1 && vWearPos.z > -0.1 && vWearPos.z < 20.1 && vWearPos.y < 25.15 ) ? uInK : vec4( 1.0 );
  vec3 wN = normalize( cross( dFdx( vWearPos ), dFdy( vWearPos ) ) );
  float wH = mod( vWearPos.y + 0.001, 3.6 );
  float wWet = 0.0, wRust = 0.0;
#if WEAR_KIND == 0
  if ( abs( wN.y ) < 0.5 ) {
    float along = vWearPos.x * abs( wN.z ) + vWearPos.z * abs( wN.x );
    float col = wNoise( vec3( along * 5.0, 0.0, 3.3 ) );
    float len = 0.7 + 2.6 * wNoise( vec3( along * 2.3, 5.1, 0.0 ) );
    float st = smoothstep( 0.42, 0.72, wFbm( vec3( along * 14.0, wH * 0.5, 1.0 ) ) ) * smoothstep( 0.3, 0.75, col );
    st *= 1.0 - smoothstep( len * 0.45, len, 3.3 - wH );
    float base = smoothstep( 0.55, 0.0, wH ) * ( 0.55 + 0.45 * wFbm( vec3( along * 3.0, wH * 4.0, 0.0 ) ) );
    float top = smoothstep( 2.5, 3.3, wH );
    float mold = smoothstep( 0.56, 0.8, wFbm( vec3( along * 0.8, wH * 0.8, 7.0 ) ) );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.5, 0.42, 0.32 ), st * 0.8 );
    diffuseColor.rgb *= 1.0 - 0.5 * base - 0.3 * top;
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.55, 0.62, 0.5 ), mold * 0.6 );
    wWet = st * 0.45;
  } else if ( wN.y > 0.5 ) {
    float blot = smoothstep( 0.48, 0.78, wFbm( vec3( vWearPos.x * 0.9, 2.0, vWearPos.z * 0.9 ) ) );
    float pud = smoothstep( 0.6, 0.68, wFbm( vec3( vWearPos.x * 0.32, 4.0, vWearPos.z * 0.32 ) ) );
    diffuseColor.rgb *= ( 1.0 - 0.38 * blot ) * ( 1.0 - 0.2 * pud );
    wWet = pud * 0.7;
  } else {
    float r = wFbm( vec3( vWearPos.x * 0.6, 9.0, vWearPos.z * 0.6 ) );
    float ring = clamp( smoothstep( 0.54, 0.58, r ) - 0.55 * smoothstep( 0.58, 0.74, r ), 0.0, 1.0 );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.6, 0.47, 0.3 ), ring * 0.85 );
  }
#elif WEAR_KIND == 1
  wRust = smoothstep( 0.46, 0.7, wFbm( vWearPos * 5.0 ) );
  wRust = max( wRust, 0.8 * smoothstep( 0.55, 0.8, wFbm( vWearPos * vec3( 10.0, 1.2, 10.0 ) ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.29, 0.14, 0.06 ) * ( 0.55 + 0.9 * wNoise( vWearPos * 45.0 ) ), wRust * 0.85 );
#elif WEAR_KIND == 2
  float ch = smoothstep( 0.6, 0.64, wFbm( vWearPos * 6.0 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.42, 0.36, 0.28 ), ch );
  wWet -= ch * 0.2;
#endif
#if WEAR_KIND != 0
  float dust = smoothstep( 0.6, 0.95, wN.y ) * ( 0.5 + 0.5 * wFbm( vWearPos * 6.0 ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.4, 0.38, 0.35 ), dust * 0.6 );
  diffuseColor.rgb *= 1.0 - 0.35 * smoothstep( 0.35, 0.0, wH );
  wWet -= dust * 0.4;
#endif
`;

const done = new WeakSet();
/** 環境反射倍率（共用）：室內沒有天空可反射，壓低後積水不會反射出 HDRI 夜空的亮斑 */
export const WEAR_ENV = { value: 1 };
/** 建築內部的光照倍率（半球光、環境光照、環境反射、月光）：玩家在室內時全為 1；在室外時把室內壓回室內的亮度 */
export const WEAR_IN = { value: new THREE.Vector4(1, 1, 1, 1) };
const LIGHT_BEGIN = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n\t\tdirectLight.color *= wInK.w;')
  + '\n#if defined( RE_IndirectDiffuse )\n\tirradiance *= wInK.x;\n#endif\n';

/** 為材質加上磨損；kind 見檔頭，lq＝手機用較少雜訊層數 */
export function addWear(m, kind = 3, lq = false) {
  if (!m || done.has(m) || !m.isMeshStandardMaterial || m.transparent || m.userData.noWear) return;
  done.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.defines = Object.assign(sh.defines || {}, { WEAR_KIND: kind, WEAR_OCT: lq ? 3 : 4 });
    sh.uniforms.uEnvSpec = WEAR_ENV; sh.uniforms.uInK = WEAR_IN;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWearPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 wearP = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
  wearP = instanceMatrix * wearP;
  #endif
  vWearPos = ( modelMatrix * wearP ).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + PARS)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + BODY)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = clamp( roughnessFactor - wWet + wRust * 0.6, 0.04, 1.0 );')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor *= 1.0 - wRust * 0.85;')
      .replace('#include <lights_fragment_begin>', LIGHT_BEGIN)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n  iblIrradiance *= wInK.y;\n#endif\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n  radiance *= uEnvSpec * wInK.z;\n#endif');
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|wear' + kind + (lq ? 'l' : '');
  m.needsUpdate = true;
}

/** 走訪場景，依材質的 userData.wear（沒有就當道具）套用磨損 */
export function wearScene(root, lq, skip = []) {
  const skipSet = new Set();
  for (const s of skip) s?.traverse((o) => skipSet.add(o));
  root.traverse((o) => {
    if (!o.isMesh || skipSet.has(o)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) addWear(m, m?.userData?.wear ?? 3, lq);
  });
}
