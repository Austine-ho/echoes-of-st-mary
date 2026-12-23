// WebGLRenderer + ACESFilmic + HDRI 環境光 + N8AO + Bloom + 暗角 + 底片顆粒 + 色差
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, NoiseEffect,
  ToneMappingEffect, ToneMappingMode, ChromaticAberrationEffect, BlendFunction, SMAAEffect, Effect,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

// 調色（參考影片：陰影偏青綠、略降飽和、S 曲線對比；高光微暖）。桌機在後製、手機在 tone mapping 內做，結果一致
const GRADE = /* glsl */`
vec3 esmGrade( vec3 c ) {
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, 0.82 );
  // 暗部偏冷藍綠、亮部偏琥珀（手電筒照到的地方暖、其餘冷）
  c *= mix( vec3( 0.74, 0.93, 1.08 ), vec3( 1.10, 0.99, 0.84 ), smoothstep( 0.015, 0.42, l ) );
  vec3 s = clamp( c, 0.0, 1.0 );
  c = mix( c, s * s * ( 3.0 - 2.0 * s ), 0.42 );
  return c;
}`;

class GradeEffect extends Effect {
  constructor() {
    super('GradeEffect', GRADE + `
void mainImage( const in vec4 inputColor, const in vec2 uv, out vec4 outputColor ) { outputColor = vec4( esmGrade( inputColor.rgb ), inputColor.a ); }`);
  }
}

// 鏡面反光上限：光滑表面（鏡子、瓷磚）正對手電筒時亮度會衝到幾百，泛光後變成一整團白霧
THREE.ShaderChunk.opaque_fragment = 'outgoingLight = min( outgoingLight, vec3( 4.0 ) );\n' + THREE.ShaderChunk.opaque_fragment;

export class RealisticRenderer {
  constructor(canvas, quality) {
    this.quality = quality;
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: !quality.post, powerPreference: 'high-performance', stencil: false,
      depth: true,
    }));
    r.debug.checkShaderErrors = import.meta.env.DEV; // 正式版不逐一檢查 shader：檢查會強迫等顯示卡編譯完，走路時就頓一下
    r.setPixelRatio(quality.pixelRatio);
    r.setSize(innerWidth, innerHeight);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = quality.shadows;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    if (!quality.post) {
      THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
        'vec3 CustomToneMapping( vec3 color ) { return color; }',
        GRADE + '\nvec3 CustomToneMapping( vec3 color ) { return esmGrade( ACESFilmicToneMapping( color ) ); }');
    }
    r.toneMapping = quality.post ? THREE.NoToneMapping : THREE.CustomToneMapping;
    r.toneMappingExposure = 1.0;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x05070a, 0.055);
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 120);
    this.exposure = 1;
    if (quality.post) this.buildComposer();
    addEventListener('resize', () => this.resize());
  }

  buildComposer() {
    const { renderer, scene, camera, quality } = this;
    const c = (this.composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType }));
    c.addPass(new RenderPass(scene, camera));
    if (quality.ao) {
      // N8AO：家具腳、牆角、床底、桌巾皺褶的接觸陰影（比 SSAO 乾淨，沒有雜點）
      const ao = (this.ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight));
      Object.assign(ao.configuration, { aoRadius: 0.9, distanceFalloff: 0.7, intensity: 2.4, halfRes: true, depthAwareUpsampling: true, gammaCorrection: false, transparencyAware: false }); // transparencyAware 會把玻璃、灰塵多畫一遍
      ao.setQualityMode('Medium');
      c.addPass(ao);
    }
    this.bloom = new BloomEffect({ intensity: 0.9, luminanceThreshold: 0.85, luminanceSmoothing: 0.25, mipmapBlur: true, radius: 0.7 });
    this.chroma = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0009, 0.0006), radialModulation: true, modulationOffset: 0.35 });
    this.tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
    this.vignette = new VignetteEffect({ offset: 0.16, darkness: 0.92 });
    this.noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: false });
    this.noise.blendMode.opacity.value = 0.13;
    c.addPass(new EffectPass(camera, this.bloom, this.chroma));
    c.addPass(new EffectPass(camera, this.tone, new GradeEffect(), new SMAAEffect(), this.vignette, this.noise));
  }

  setEnvironment(hdrTex, intensity = 0.25) {
    if (!hdrTex) return;
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pm.fromEquirectangular(hdrTex).texture;
    this.scene.environment = this.envMap;
    this.scene.environmentIntensity = intensity;
    hdrTex.dispose(); pm.dispose();
  }

  setBackground(tex, intensity = 0.4) {
    this.scene.background = tex;
    this.scene.backgroundIntensity = intensity;
  }

  /** 遊戲內的瞬間曝光變化（例如電視爆亮）*/
  setExposure(v) {
    this.exposure = v;
    this.renderer.toneMappingExposure = v;
  }

  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.composer?.setSize(innerWidth, innerHeight);
  }

  render(dt) {
    if (this.composer) this.composer.render(dt);
    else this.renderer.render(this.scene, this.camera);
  }
}
