/**
 * パークの海と川。Shore Fishing の海（SeaSurface）と同じ波模様・光の網目・泡で描く。
 * 板だけで、光の計算はしない。岸からの距離だけが海と川で違う。
 */
import { Color, type DataTexture, ShaderMaterial, UniformsLib, UniformsUtils, Vector4 } from 'three'
import { getWaveTexture } from '../shoreFishing/world/SeaSurface'
import { mixHex, type ParkTimeOfDay } from './parkTimeOfDay'

/** 水の明るさ（1 = Shore Fishing の昼）。パークは昼でも少し暗い */
const FILL: Record<ParkTimeOfDay, number> = { morning: 0.5, noon: 0.72, evening: 0.26, night: 0.1 }

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vWater;
varying vec3 vEye;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWater = world.xz;
  vEye = cameraPosition - world.xyz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const COMMON = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uWaves;
uniform vec3 uShallow;
uniform vec3 uMiddle;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform vec3 uSky;
uniform float uTime;
varying vec2 vWater;
varying vec3 vEye;
float waves(vec2 at) { return texture2D(uWaves, at).r; }
/** 光の網目 */
float causticNet(vec2 p) {
  return 1.0 - smoothstep(0.0, 0.07, abs(waves(p * 0.3 + uTime * 0.012) - waves(p.yx * 0.27 - uTime * 0.01)));
}
/** 浅い角度ほど、空の色を映す */
vec3 reflectSky(vec3 color, float wave, float amount) {
  float grazing = pow(1.0 - clamp(normalize(vEye).y, 0.0, 1.0), 3.0);
  return mix(color, uSky, grazing * amount * (0.65 + wave * 0.7));
}
`

const OUTPUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`

const SEA_FRAGMENT = /* glsl */ `
${COMMON}
uniform sampler2D uCoast;
uniform vec4 uCoastArea;

void main() {
  // 岸からの距離（m）。陸側は負
  float coast = texture2D(uCoast, (vWater - uCoastArea.xy) / uCoastArea.zw + 0.5).r;
  float a = waves(vWater * vec2(0.045, 0.13) + vec2(uTime * 0.008, uTime * 0.012));
  float b = waves(vWater * vec2(0.075, 0.21) + vec2(-uTime * 0.01, uTime * 0.008) + 0.37);
  float wave = a * 0.6 + b * 0.4;
  float depth = coast + (wave - 0.5) * 1.2;

  vec3 color = mix(uShallow, uMiddle, smoothstep(0.2, 2.6, depth));
  color = mix(color, uDeep, smoothstep(2.2, 7.5, depth));
  color *= 0.9 + wave * 0.2;
  float far = 1.0 - smoothstep(26.0, 62.0, length(vWater));
  color = mix(color, uFoam, smoothstep(0.7, 0.86, wave) * 0.16 * far);
  color = mix(color, uFoam, causticNet(vWater) * 0.2 * (1.0 - smoothstep(0.5, 2.8, coast)));
  color = reflectSky(color, wave, 0.35);

  // 砂の上へ寄せては返す水と、その縁の泡
  float tide = -0.3 + 0.28 * sin(uTime * 0.7 + a * 4.0);
  float line = coast - tide + (b - 0.5) * 0.4;
  float foam = smoothstep(-0.02, 0.05, line) * (1.0 - smoothstep(0.1, 0.34, line));
  float trail = (1.0 - smoothstep(0.0, 0.07, abs(line - 0.85 - (a - 0.5) * 0.7))) * smoothstep(0.42, 0.6, b);
  float foamAmount = max(foam * 0.8, trail * 0.42);
  color = mix(color, uFoam, foamAmount);

  float alpha = smoothstep(-0.02, 0.05, line) * mix(0.3, 1.0, smoothstep(0.0, 2.3, line));
  alpha = max(alpha, foamAmount);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(color, alpha);
  ${OUTPUT}
}
`

const RIVER_FRAGMENT = /* glsl */ `
${COMMON}
/** 岸の線。xy = 最小の x, z / zw = 最大の x, z */
uniform vec4 uInner;
uniform vec4 uOuter;

void main() {
  vec2 p = vWater;
  vec2 past = max(max(uInner.xy - p, p - uInner.zw), 0.0);
  float fromInner = length(past);
  vec2 toOuter = min(p - uOuter.xy, uOuter.zw - p);
  float fromOuter = min(toOuter.x, toOuter.y);
  float coast = min(fromInner, fromOuter);

  // 流れの向き: 左右の川は奥行き方向、手前と奥の川は横方向。角でなめらかにつなぐ
  float turn = smoothstep(-1.2, 1.2, past.x - past.y);
  vec2 alongX = p;
  vec2 alongZ = p.yx;
  float t = uTime;
  float a = mix(
    waves(alongX * vec2(0.05, 0.17) + vec2(t * 0.022, t * 0.004)),
    waves(alongZ * vec2(0.05, 0.17) + vec2(t * 0.022, t * 0.004)), turn);
  float b = mix(
    waves(alongX * vec2(0.09, 0.29) + vec2(t * 0.03, -t * 0.005) + 0.37),
    waves(alongZ * vec2(0.09, 0.29) + vec2(t * 0.03, -t * 0.005) + 0.37), turn);
  float wave = a * 0.6 + b * 0.4;
  float depth = coast + (wave - 0.5) * 0.7;

  vec3 color = mix(uShallow, uMiddle, smoothstep(0.0, 0.8, depth));
  color = mix(color, uDeep, smoothstep(0.6, 1.9, depth));
  color *= 0.88 + wave * 0.24;
  color = mix(color, uFoam, smoothstep(0.68, 0.84, wave) * 0.15);
  color = mix(color, uFoam, causticNet(p) * 0.13 * (1.0 - smoothstep(0.2, 1.3, coast)));
  color = reflectSky(color, wave, 0.3);

  // 岸に当たる細い泡（海ほど寄せない）
  float lap = 0.07 + 0.03 * sin(t * 0.8 + a * 6.0);
  float foam = 1.0 - smoothstep(lap, lap + 0.07, coast + (b - 0.5) * 0.16);
  color = mix(color, uFoam, foam * 0.5);
  // 壁の足元は暗い
  color *= mix(0.62, 1.0, smoothstep(0.0, 0.9, fromOuter));

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT}
}
`

type WaterColors = { shallow: string; middle: string; deep: string; foam: string }

function createWater(fragmentShader: string, colors: WaterColors, sky: string, transparent: boolean) {
  const material = new ShaderMaterial({
    uniforms: UniformsUtils.merge([
      UniformsLib.fog,
      {
        uShallow: { value: new Color(colors.shallow) },
        uMiddle: { value: new Color(colors.middle) },
        uDeep: { value: new Color(colors.deep) },
        uFoam: { value: new Color(colors.foam) },
        uSky: { value: new Color(sky) },
        uTime: { value: 0 },
        uWaves: { value: null },
        uCoast: { value: null },
        uCoastArea: { value: new Vector4() },
        uInner: { value: new Vector4() },
        uOuter: { value: new Vector4() },
      },
    ]),
    vertexShader: VERTEX,
    fragmentShader,
    fog: true,
    transparent,
    depthWrite: !transparent,
  })
  material.uniforms.uWaves.value = getWaveTexture()
  return material
}

/** 海。色は Shore Fishing と同じ */
export function createParkSeaMaterial(period: ParkTimeOfDay, sky: string, coast: DataTexture, area: Vector4) {
  const at = (day: string, night: string) => mixHex(night, day, FILL[period])
  const material = createWater(
    SEA_FRAGMENT,
    {
      shallow: at('#79d9d2', '#1c5c74'),
      middle: at('#2f9fc2', '#123f5e'),
      deep: at('#1b6f9f', '#0a2742'),
      foam: at('#f2fbfb', '#8fb4c6'),
    },
    sky,
    true,
  )
  material.uniforms.uCoast.value = coast
  material.uniforms.uCoastArea.value.copy(area)
  return material
}

/** 川。エリアの色（深いところ・中ほど・泡）を時間帯に合わせて使う */
export function createParkRiverMaterial(
  period: ParkTimeOfDay,
  sky: string,
  colors: { deep: string; middle: string; foam: string },
  inner: readonly [number, number, number, number],
  outer: readonly [number, number, number, number],
) {
  const dim = 0.42 + FILL[period] * 0.8
  const at = (hex: string) => `#${new Color(hex).multiplyScalar(Math.min(dim, 1)).getHexString()}`
  const material = createWater(
    RIVER_FRAGMENT,
    {
      shallow: at(mixHex(colors.middle, colors.foam, 0.42)),
      middle: at(colors.middle),
      deep: at(colors.deep),
      foam: at(colors.foam),
    },
    sky,
    false,
  )
  material.uniforms.uInner.value.set(...inner)
  material.uniforms.uOuter.value.set(...outer)
  return material
}
