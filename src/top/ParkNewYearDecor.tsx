import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BoxGeometry, Color, MathUtils, Matrix4, MeshBasicMaterial, Object3D, PerspectiveCamera, type BufferGeometry, type InstancedMesh } from 'three'
import { isMobilePerfMode } from '../game/perfConfig'
import { loadCaptionFont } from '../gifGenerator/caption/dotText'
import { createVoxelText } from '../gifGenerator/caption/voxelText'
import {
  FIREWORK_SITES,
  isParkNewYearSeason,
  NEW_YEAR_SIGN_HALF_X,
  NEW_YEAR_SIGN_HALF_Z,
  NEW_YEAR_SIGN_POSITION,
  type FireworkSite,
} from './parkNewYear'
import { parkPlayerWorld } from './parkPlayerWorld'
import type { ParkTimeOfDay } from './parkTimeOfDay'
import type { ParkZoneId } from './parkZones'

/** お正月の飾り（Plaza だけ）。期間の外では何も作らない */
export function ParkNewYearDecor({ zoneId, timeOfDay }: { zoneId: ParkZoneId; timeOfDay: ParkTimeOfDay }) {
  if (zoneId !== 'plaza' || !isParkNewYearSeason()) return null
  const dark = timeOfDay === 'evening' || timeOfDay === 'night'
  return (
    <>
      <NewYearSign dark={dark} />
      {dark ? <Fireworks /> : null}
    </>
  )
}

/** 積雪の上面（約 0.165m）に「HAPPY NEW YEAR」が埋もれない高さ */
const PLINTH_HEIGHT = 0.56
const GREETING_Y = 0.365
const DIGIT_SIZE = 1.02
const GOLD = '#e3b04a'
const GREETING = 'HAPPY NEW YEAR'

/** 噴水の手前に置く、金色の立体ドット数字 */
function NewYearSign({ dark }: { dark: boolean }) {
  const [text, setText] = useState<{ year: BufferGeometry; greeting: BufferGeometry } | null>(null)

  useEffect(() => {
    let active = true
    const made: BufferGeometry[] = []
    const year = String(new Date().getFullYear())
    void loadCaptionFont(year + GREETING).then(() => {
      if (!active) return
      const digits = createVoxelText(year)
      const greeting = createVoxelText(GREETING, false)
      if (!digits || !greeting) return
      made.push(digits.geometry, greeting.geometry)
      setText({ year: digits.geometry, greeting: greeting.geometry })
    })
    return () => {
      active = false
      for (const geometry of made) geometry.dispose()
    }
  }, [])

  return (
    <group position={NEW_YEAR_SIGN_POSITION}>
      <mesh position={[0, PLINTH_HEIGHT / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[NEW_YEAR_SIGN_HALF_X * 2, PLINTH_HEIGHT, NEW_YEAR_SIGN_HALF_Z * 2]} />
        <meshStandardMaterial color="#17161b" roughness={0.6} />
      </mesh>
      {text ? (
        <>
          {/* 台に少し沈めて、面どうしが重ならないようにする */}
          <mesh
            geometry={text.year}
            position={[0, PLINTH_HEIGHT + DIGIT_SIZE * 0.4375 - 0.01, 0]}
            scale={[DIGIT_SIZE, DIGIT_SIZE, DIGIT_SIZE * 2]}
            castShadow
          >
            <meshStandardMaterial
              color={GOLD}
              emissive={GOLD}
              emissiveIntensity={dark ? 0.5 : 0.12}
              roughness={0.42}
              metalness={0.25}
            />
          </mesh>
          <mesh geometry={text.greeting} position={[0, GREETING_Y, NEW_YEAR_SIGN_HALF_Z]} scale={[0.25, 0.25, 0.2]}>
            <meshStandardMaterial color="#f4efe2" emissive="#f4efe2" emissiveIntensity={dark ? 0.55 : 0.15} roughness={0.7} />
          </mesh>
        </>
      ) : null}
      {/* 灯りの数が変わると全部の素材が作り直しになるので、昼も置いたまま消しておく */}
      <pointLight position={[0, 1.5, 1.5]} intensity={dark ? 5 : 0} distance={6} color="#ffc873" />
    </group>
  )
}

/** 打ち上げ → 開く → 小さくなって消える（秒） */
const RISE_SECONDS = 0.7
const BLOOM_SECONDS = 1.9
const GAP_SECONDS = { min: 1.2, max: 2.6 }
const TAIL = 3
const COLORS = ['#ffcf6e', '#ffcf6e', '#fff1d6', '#f59a92', '#a9c4ff']
const dummy = new Object3D()
const tint = new Color()
const HIDDEN = new Matrix4().makeScale(0, 0, 0)

type Shell = { site: FireworkSite | null; age: number; wait: number; last: FireworkSite | null }

/** プレイヤーが数字より奥にいるときは、カメラの手前になるので上げない */
const FARTHEST_PLAYER_Z = 7.5

/** 今の画面の横幅に収まる場所から選ぶ（縦長のスマホでは、真ん中寄りだけになる） */
function pickSite(last: FireworkSite | null, camera: PerspectiveCamera) {
  if (parkPlayerWorld.z < FARTHEST_PLAYER_Z) return null
  const slope = Math.tan(MathUtils.degToRad(camera.fov / 2)) * camera.aspect
  const visible = FIREWORK_SITES.filter(
    (site) =>
      site !== last &&
      Math.abs(site.x - camera.position.x) + site.radius * 0.5 < (camera.position.z - site.z) * slope,
  )
  return visible.length > 0 ? visible[Math.floor(Math.random() * visible.length)] : null
}

/** 四角い粒の小さな花火。一度に 1 発ずつ。1 描画で済ませる */
function Fireworks() {
  const meshRef = useRef<InstancedMesh>(null)
  const shell = useRef<Shell>({ site: null, age: 0, wait: 0.8, last: null })
  const rays = useMemo(() => {
    const count = isMobilePerfMode() ? 26 : 44
    // 球面に均等にばらまいた向き
    return Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count
      const r = Math.sqrt(1 - y * y)
      const angle = i * 2.3999632
      return { x: Math.cos(angle) * r, y, z: Math.sin(angle) * r }
    })
  }, [])
  const geometry = useMemo(() => new BoxGeometry(), [])
  const material = useMemo(() => new MeshBasicMaterial({ toneMapped: false, fog: false }), [])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  const total = rays.length * TAIL

  useFrame(({ camera }, rawDelta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const state = shell.current
    const delta = Math.min(rawDelta, 0.1)
    if (!state.site) {
      mesh.visible = false
      state.wait -= delta
      if (state.wait > 0) return
      state.site = camera instanceof PerspectiveCamera ? pickSite(state.last, camera) : null
      state.age = 0
      if (!state.site) {
        state.wait = 0.5
        return
      }
      state.last = state.site
      tint.set(COLORS[Math.floor(Math.random() * COLORS.length)])
      for (let i = 0; i < total; i += 1) mesh.setColorAt(i, tint)
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }

    const { site } = state
    state.age += delta
    mesh.visible = true
    const life = (state.age - RISE_SECONDS) / BLOOM_SECONDS
    if (life >= 1) {
      state.site = null
      state.wait = GAP_SECONDS.min + Math.random() * (GAP_SECONDS.max - GAP_SECONDS.min)
      mesh.visible = false
      return
    }

    const grain = site.radius * 0.062
    for (let i = 0; i < total; i += 1) mesh.setMatrixAt(i, HIDDEN)
    if (life < 0) {
      const rise = 1 + life * (BLOOM_SECONDS / RISE_SECONDS)
      dummy.position.set(site.x, site.y - 1.5 * (1 - rise) ** 2, site.z)
      dummy.scale.set(grain * 0.7, grain * 2.4, grain * 0.7)
      dummy.updateMatrix()
      mesh.setMatrixAt(0, dummy.matrix)
    } else {
      rays.forEach((ray, index) => {
        for (let k = 0; k < TAIL; k += 1) {
          const v = life - k * 0.045
          if (v <= 0) continue
          const reach = site.radius * (1 - (1 - v) ** 3)
          const y = ray.y * reach - site.radius * 0.35 * v * v
          const size = grain * (1 - k * 0.24) * Math.min(1, (1 - life) * 1.8, 0.3 + v * 6)
          dummy.position.set(site.x + ray.x * reach, site.y + y, site.z + ray.z * reach)
          dummy.scale.setScalar(size)
          dummy.updateMatrix()
          mesh.setMatrixAt(index * TAIL + k, dummy.matrix)
        }
      })
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={meshRef} args={[geometry, material, total]} frustumCulled={false} visible={false} />
}
