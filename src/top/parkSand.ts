/**
 * 砂浜の素材。乾いた砂の粒と風紋、波打ち際へ向かって濡れて暗く締まる砂を、岸からの距離で描き分ける。
 */
import { type DataTexture, MeshStandardMaterial, type Vector4 } from 'three'

const COMMON = /* glsl */ `#include <common>
varying vec2 vSand;
uniform sampler2D uCoast;
uniform vec4 uCoastArea;
float sandHash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float sandNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(sandHash(i), sandHash(i + vec2(1, 0)), f.x), mix(sandHash(i + vec2(0, 1)), sandHash(i + vec2(1, 1)), f.x), f.y);
}
/** 風紋の高さ。まっすぐにならないよう、うねらせて途切れさせる */
float sandRipple(vec2 p) {
  float bend = sandNoise(p * 0.32) * 5.0 + sandNoise(p * 1.1) * 1.1;
  float ridge = sin(p.y * 7.5 + p.x * 1.6 + bend * 2.2);
  return (ridge * 0.5 + 0.5) * smoothstep(0.38, 0.7, sandNoise(p * 0.21 + 9.0));
}`

const SURFACE = /* glsl */ `#include <color_fragment>
vec2 sandTilt = vec2(0.0);
float sandWet = 0.0;
{
  vec2 p = vSand;
  float pixel = max(length(fwidth(p)) * 0.7, 1e-4);
  float coast = texture2D(uCoast, (p - uCoastArea.xy) / uCoastArea.zw + 0.5).r;
  float edge = coast + (sandNoise(p * 0.9) - 0.5) * 0.9;
  sandWet = smoothstep(-2.1, -0.7, edge);
  float dry = 1.0 - sandWet;

  // 粒: ブロックの粒度に合わせた四角い色むらと、もっと細かい粒
  float cell = sandHash(floor(p * 14.0));
  float grain = sandHash(floor(p * 42.0));
  float shade = 1.0 + (sandNoise(p * 0.35) - 0.5) * 0.16 + (sandNoise(p * 1.6) - 0.5) * 0.1;
  shade += (cell - 0.5) * 0.13 * (1.0 - smoothstep(0.03, 0.09, pixel)) * (0.35 + dry * 0.65);
  shade += (grain - 0.5) * 0.1 * (1.0 - smoothstep(0.01, 0.035, pixel));
  // 小石と貝のかけらを、まばらに
  float speck = step(0.9975, sandHash(floor(p * 24.0) + 71.0)) * (1.0 - smoothstep(0.015, 0.045, pixel));

  float near = (1.0 - smoothstep(0.08, 0.3, pixel)) * dry;
  float h = sandRipple(p);
  sandTilt = vec2(sandRipple(p + vec2(0.06, 0.0)) - h, sandRipple(p + vec2(0.0, 0.06)) - h) * 0.85 * near;
  shade += (h - 0.35) * 0.09 * near;

  vec3 sand = diffuseColor.rgb * shade;
  sand = mix(sand, vec3(0.86, 0.82, 0.74), speck * 0.4);
  // 濡れた砂は暗く、少し冷たい色。潮の引いた跡を細く残す
  sand *= mix(vec3(1.0), vec3(0.5, 0.47, 0.46), sandWet);
  float mark = 1.0 - smoothstep(0.0, 0.32, abs(edge + 2.25 + (sandNoise(p * 2.4) - 0.5) * 0.3));
  sand *= 1.0 - mark * 0.07 * smoothstep(0.3, 0.6, sandNoise(p * 0.7 + 4.0));
  diffuseColor.rgb = sand;
}`

export function createSandMaterial(coast: DataTexture, area: Vector4) {
  const material = new MeshStandardMaterial({ color: '#dcc49c', roughness: 0.96, metalness: 0 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uCoast = { value: coast }
    shader.uniforms.uCoastArea = { value: area }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSand = (modelMatrix * vec4(transformed, 1.0)).xz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', COMMON)
      .replace('#include <color_fragment>', SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.42, sandWet);')
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(sandTilt.x, 0.0, sandTilt.y, 0.0)).xyz);',
      )
  }
  material.customProgramCacheKey = () => 'park-sand'
  return material
}
