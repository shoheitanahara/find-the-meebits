/**
 * 島のまわりの海。岸からの距離で浅瀬→沖の色を変え、波打ちぎわの泡と、ゆるい波模様を描く。
 * 板 1 枚・テクスチャ 2 枚だけで、光の計算はしない。
 */
import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  Color,
  DataTexture,
  LinearFilter,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  UnsignedByteType,
} from 'three'
import { mixHex } from '../../top/parkTimeOfDay'
import { getIslandTiles } from '../islandTiles'

/** 水面の高さ。島の床（0.16）より低く、魚影（0.055）より下 */
export const SEA_LEVEL = 0.02

const COAST_RANGE = 16
const COAST_SIZE = 128
/** テクスチャに入れる岸からの距離の上限（m） */
const COAST_MAX = 5
const NOISE_SIZE = 64

let coastTexture: DataTexture | null = null
let waveTexture: DataTexture | null = null

/** 島タイルの縁からの距離（0〜COAST_MAX） */
function getCoastTexture() {
  if (coastTexture) return coastTexture
  const tiles = getIslandTiles()
  const data = new Uint8Array(COAST_SIZE * COAST_SIZE)
  for (let j = 0; j < COAST_SIZE; j += 1) {
    for (let i = 0; i < COAST_SIZE; i += 1) {
      const x = ((i + 0.5) / COAST_SIZE) * COAST_RANGE * 2 - COAST_RANGE
      const z = ((j + 0.5) / COAST_SIZE) * COAST_RANGE * 2 - COAST_RANGE
      let nearest = COAST_MAX * COAST_MAX
      for (const { tx, tz } of tiles) {
        const dx = Math.max(tx - x, 0, x - tx - 1)
        const dz = Math.max(tz - z, 0, z - tz - 1)
        nearest = Math.min(nearest, dx * dx + dz * dz)
      }
      data[j * COAST_SIZE + i] = (Math.sqrt(nearest) / COAST_MAX) * 255
    }
  }
  coastTexture = new DataTexture(data, COAST_SIZE, COAST_SIZE, RedFormat, UnsignedByteType)
  coastTexture.magFilter = LinearFilter
  coastTexture.minFilter = LinearFilter
  coastTexture.needsUpdate = true
  return coastTexture
}

/** 端がつながる波のムラ（パークの海・川でも使う） */
export function getWaveTexture() {
  if (waveTexture) return waveTexture
  const data = new Uint8Array(NOISE_SIZE * NOISE_SIZE)
  const tau = Math.PI * 2
  for (let j = 0; j < NOISE_SIZE; j += 1) {
    for (let i = 0; i < NOISE_SIZE; i += 1) {
      const u = (i / NOISE_SIZE) * tau
      const v = (j / NOISE_SIZE) * tau
      const a = Math.sin(u * 2 + Math.sin(v * 3) * 1.1)
      const b = Math.sin(v * 3 + Math.sin(u * 2 + 1.3) * 1.4)
      const c = Math.sin(u * 5 - v * 4 + Math.sin(u + v) * 1.2)
      data[j * NOISE_SIZE + i] = (0.5 + (a + b + c * 0.6) / 5.2) * 255
    }
  }
  waveTexture = new DataTexture(data, NOISE_SIZE, NOISE_SIZE, RedFormat, UnsignedByteType)
  waveTexture.wrapS = RepeatWrapping
  waveTexture.wrapT = RepeatWrapping
  waveTexture.magFilter = LinearFilter
  waveTexture.minFilter = LinearFilter
  waveTexture.needsUpdate = true
  return waveTexture
}

const VERTEX = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vSea;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vSea = world.xz;
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const FRAGMENT = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
uniform sampler2D uCoast;
uniform sampler2D uWaves;
uniform vec3 uShallow;
uniform vec3 uMiddle;
uniform vec3 uDeep;
uniform vec3 uFoam;
uniform float uTime;
varying vec2 vSea;

void main() {
  float coast = texture2D(uCoast, vSea / ${(COAST_RANGE * 2).toFixed(1)} + 0.5).r * ${COAST_MAX.toFixed(1)};
  // 向きの違う 2 つの波を重ねる
  float a = texture2D(uWaves, vSea * vec2(0.045, 0.13) + vec2(uTime * 0.008, uTime * 0.012)).r;
  float b = texture2D(uWaves, vSea * vec2(0.075, 0.21) + vec2(-uTime * 0.01, uTime * 0.008) + 0.37).r;
  float wave = a * 0.6 + b * 0.4;
  float depth = coast + (wave - 0.5) * 0.9;

  vec3 color = mix(uShallow, uMiddle, smoothstep(0.1, 1.7, depth));
  color = mix(color, uDeep, smoothstep(1.4, ${COAST_MAX.toFixed(1)}, depth));
  // うねりの明暗と、細い波がしら
  color *= 0.9 + wave * 0.2;
  float far = 1.0 - smoothstep(14.0, 34.0, length(vSea));
  color = mix(color, uFoam, smoothstep(0.7, 0.86, wave) * 0.16 * far);

  // 浅瀬の底に落ちる光の網目
  float net = 1.0 - smoothstep(0.0, 0.07, abs(texture2D(uWaves, vSea * 0.3 + uTime * 0.012).r - texture2D(uWaves, vSea.yx * 0.27 - uTime * 0.01).r));
  color = mix(color, uFoam, net * 0.2 * (1.0 - smoothstep(0.3, 1.8, coast)));

  // 寄せては返す泡
  float tide = 0.16 + 0.1 * sin(uTime * 0.9 + a * 5.0);
  float foam = 1.0 - smoothstep(tide, tide + 0.07, coast + (b - 0.5) * 0.22);
  float trail = (1.0 - smoothstep(0.0, 0.045, abs(coast - tide - 0.24 - (a - 0.5) * 0.3))) * smoothstep(0.42, 0.6, b);
  color = mix(color, uFoam, max(foam * 0.85, trail * 0.45));

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

/** fill = 時間帯の明るさ（1 = 昼） */
export function SeaSurface({ fill }: { fill: number }) {
  const material = useMemo(() => {
    const at = (day: string, night: string) => new Color(mixHex(night, day, fill))
    return new ShaderMaterial({
      uniforms: UniformsUtils.merge([UniformsLib.fog, {
        uShallow: { value: at('#79d9d2', '#1c5c74') },
        uMiddle: { value: at('#2f9fc2', '#123f5e') },
        uDeep: { value: at('#1b6f9f', '#0a2742') },
        uFoam: { value: at('#f2fbfb', '#8fb4c6') },
        uTime: { value: 0 },
        uCoast: { value: null },
        uWaves: { value: null },
      }]),
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      fog: true,
    })
  }, [fill])
  useEffect(() => () => material.dispose(), [material])

  // 共有テクスチャは複製されないよう、作ったあとで渡す
  material.uniforms.uCoast.value = getCoastTexture()
  material.uniforms.uWaves.value = getWaveTexture()

  useFrame((_, delta) => {
    material.uniforms.uTime.value += Math.min(delta, 0.05)
  })

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, SEA_LEVEL, 0]} material={material}>
      <planeGeometry args={[260, 260]} />
    </mesh>
  )
}
