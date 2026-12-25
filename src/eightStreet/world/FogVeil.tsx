/**
 * 通りの切り替わりを隠す霧。
 * 奥行き方向に薄く切った面ごとに「次の面・壁・地面までに通る霧の量」を計算して重ねる。
 * 壁との境目は計算で合わせるので、板を重ねたような段差が出ない。
 */
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Float32BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Mesh,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  UnsignedByteType,
} from 'three'
import { EIGHT_STREET, NIGHT_MOOD } from '../config'

const TOP = 11
const NOISE_SIZE = 64

let noiseTexture: DataTexture | null = null

/** 端がつながる、ゆるいムラ */
function getNoiseTexture() {
  if (noiseTexture) return noiseTexture
  const values = new Float32Array(NOISE_SIZE * NOISE_SIZE)
  let state = 19
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const [cells, weight] of [[4, 0.55], [8, 0.3], [16, 0.15]]) {
    const grid = Array.from({ length: cells * cells }, random)
    const smooth = (t: number) => t * t * (3 - 2 * t)
    for (let y = 0; y < NOISE_SIZE; y += 1) {
      for (let x = 0; x < NOISE_SIZE; x += 1) {
        const gx = (x / NOISE_SIZE) * cells
        const gy = (y / NOISE_SIZE) * cells
        const [x0, y0] = [Math.floor(gx), Math.floor(gy)]
        const [tx, ty] = [smooth(gx - x0), smooth(gy - y0)]
        const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)]
        const upper = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx
        const lower = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx
        values[y * NOISE_SIZE + x] += (upper * (1 - ty) + lower * ty) * weight
      }
    }
  }
  noiseTexture = new DataTexture(Uint8Array.from(values, (v) => v * 255), NOISE_SIZE, NOISE_SIZE, RedFormat, UnsignedByteType)
  noiseTexture.wrapS = RepeatWrapping
  noiseTexture.wrapT = RepeatWrapping
  noiseTexture.magFilter = LinearFilter
  noiseTexture.minFilter = LinearMipmapLinearFilter
  noiseTexture.generateMipmaps = true
  noiseTexture.needsUpdate = true
  return noiseTexture
}

const VERTEX = /* glsl */ `
varying vec3 vPoint;
varying vec3 vRay;
void main() {
  #ifdef FROM_CAMERA
    // 画面全体を覆う面。カメラが霧の中にいるとき、最初の面までを埋める
    vec4 view = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
    vRay = transpose(mat3(viewMatrix)) * (view.xyz / view.w);
    vPoint = cameraPosition;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  #else
    vPoint = position;
    vRay = position - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  #endif
}
`

const FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uColor;
uniform vec2 uWalls;
uniform float uStart;
uniform float uDirection;
uniform float uLength;
uniform float uStep;
uniform float uRamp;
uniform float uDensity;
uniform vec3 uShade;
uniform float uTime;
varying vec3 vPoint;
varying vec3 vRay;

float density(vec3 p) {
  float drift = texture2D(uNoise, vec2(p.x * 0.07 + p.z * 0.09 + uTime * 0.012, p.y * 0.1 - uTime * 0.007)).r;
  float wisp = texture2D(uNoise, vec2(p.z * 0.17 - uTime * 0.02, p.x * 0.15 + p.y * 0.13)).r;
  float cloud = drift * 0.65 + wisp * 0.35;
  // 足元の霧ほど手前まで這い出す
  float depth = uDirection * (p.z - uStart);
  float reach = depth + (cloud - 0.5) * 3.4 - min(p.y, 5.0) * 0.32;
  float body = smoothstep(0.0, uRamp, reach);
  float edge = smoothstep(0.0, 1.6, depth);
  return body * body * edge * (0.45 + cloud * 1.1) * (1.0 - smoothstep(5.5, ${TOP.toFixed(1)}, p.y)) * uDensity;
}

void main() {
  vec3 ray = normalize(vRay);
  float depth = uDirection * (vPoint.z - uStart);
  float along = uDirection * ray.z;
  float cell = depth / uStep;
  #ifdef FROM_CAMERA
    float next = along > 0.0 ? ceil(cell) : floor(cell);
  #else
    float next = floor(cell + 0.5) + (along > 0.0 ? 1.0 : -1.0);
  #endif
  next = clamp(next * uStep, 0.0, uLength);
  float travel = abs(along) > 0.0005 ? max((next - depth) / along, 0.0) : 40.0;
  if (abs(ray.x) > 0.0005) travel = min(travel, max(((ray.x > 0.0 ? uWalls.y : uWalls.x) - vPoint.x) / ray.x, 0.0));
  if (abs(ray.y) > 0.0005) travel = min(travel, max(((ray.y > 0.0 ? ${TOP.toFixed(1)} : 0.0) - vPoint.y) / ray.y, 0.0));

  float amount = (density(vPoint + ray * travel * 0.25) + density(vPoint + ray * travel * 0.75)) * 0.5 * travel;
  float alpha = 1.0 - exp(-amount);
  // 暗い所の階調の縞を散らす
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  // 高い所と薄い所は夜の青みを残し、奥の足元ほど明るく
  vec3 middle = vPoint + ray * travel * 0.5;
  float light = smoothstep(0.0, uRamp * 1.1, uDirection * (middle.z - uStart)) * (1.0 - smoothstep(1.5, 9.5, middle.y) * 0.75);
  float mottled = texture2D(uNoise, vec2(middle.x * 0.09 + uTime * 0.01, middle.y * 0.11 - uTime * 0.008)).r;
  vec3 tint = mix(uShade, uColor, clamp(light * (0.7 + mottled * 0.6), 0.0, 1.0));
  gl_FragColor = vec4(tint, clamp(alpha + dither / 200.0, 0.0, 1.0));
  #include <colorspace_fragment>
}
`

type FogVeilProps = {
  /** 通りの中心 x */
  x: number
  /** 霧が始まる z と、濃くなっていく向き */
  startZ: number
  direction: 1 | -1
  length: number
  /** 完全に濃くなるまでの距離 */
  ramp: number
  /** 濃さ（1m あたり） */
  density: number
  slices: number
}

export function FogVeil({ x, startZ, direction, length, ramp, density, slices }: FogVeilProps) {
  const cameraFogRef = useRef<Mesh>(null)
  const { halfWidth } = EIGHT_STREET

  const { slicesGeometry, screenGeometry, slicesMaterial, screenMaterial, uniforms } = useMemo(() => {
    const step = length / slices
    const positions: number[] = []
    const indices: number[] = []
    // 通りから見て奥の面から描く
    for (let i = slices - 1; i >= 0; i -= 1) {
      const z = startZ + direction * i * step
      const first = positions.length / 3
      positions.push(x - halfWidth, 0, z, x + halfWidth, 0, z, x + halfWidth, TOP, z, x - halfWidth, TOP, z)
      indices.push(first, first + 1, first + 2, first, first + 2, first + 3)
    }
    const slicesGeometry = new BufferGeometry()
    slicesGeometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    slicesGeometry.setIndex(indices)
    const screenGeometry = new BufferGeometry()
    screenGeometry.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))

    const uniforms = {
      uNoise: { value: getNoiseTexture() },
      uColor: { value: new Color(NIGHT_MOOD.veilColor) },
      uWalls: { value: [x - halfWidth, x + halfWidth] },
      uStart: { value: startZ },
      uDirection: { value: direction },
      uLength: { value: length },
      uStep: { value: step },
      uRamp: { value: ramp },
      uDensity: { value: density },
      uShade: { value: new Color(NIGHT_MOOD.veilShade) },
      uTime: { value: 0 },
    }
    const base = {
      uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, toneMapped: false, side: DoubleSide,
    }
    return {
      slicesGeometry,
      screenGeometry,
      uniforms,
      slicesMaterial: new ShaderMaterial(base),
      screenMaterial: new ShaderMaterial({ ...base, depthTest: false, defines: { FROM_CAMERA: '' } }),
    }
  }, [x, startZ, direction, length, ramp, density, slices, halfWidth])

  useEffect(() => () => {
    slicesGeometry.dispose()
    screenGeometry.dispose()
    slicesMaterial.dispose()
    screenMaterial.dispose()
  }, [slicesGeometry, screenGeometry, slicesMaterial, screenMaterial])

  useFrame(({ camera }, delta) => {
    uniforms.uTime.value += Math.min(delta, 0.05)
    const depth = direction * (camera.position.z - startZ)
    if (cameraFogRef.current) {
      cameraFogRef.current.visible = depth > 0 && depth < length && Math.abs(camera.position.x - x) < halfWidth
    }
  })

  return (
    <group>
      <pointLight
        position={[x, 2.6, startZ + direction * 6]}
        intensity={NIGHT_MOOD.veilLightIntensity}
        distance={NIGHT_MOOD.veilLightDistance}
        decay={2}
        color={NIGHT_MOOD.veilColor}
      />
      <mesh geometry={slicesGeometry} material={slicesMaterial} renderOrder={20} />
      <mesh ref={cameraFogRef} geometry={screenGeometry} material={screenMaterial} renderOrder={21} frustumCulled={false} visible={false} />
    </group>
  )
}
