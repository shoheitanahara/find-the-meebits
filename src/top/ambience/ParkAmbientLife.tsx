import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Object3D,
  PlaneGeometry,
  type InstancedMesh,
  type Points,
} from 'three'
import { isMobilePerfMode } from '../../game/perfConfig'
import { isParkChristmasActive } from '../parkChristmas'
import { parkPlayerWorld } from '../parkPlayerWorld'
import type { ParkTimeOfDay } from '../parkTimeOfDay'
import type { ParkZoneId } from '../parkZones'
import { useTopStore } from '../topStore'

/**
 * パークの小さな生きもの・季節の舞うもの。すべて InstancedMesh / Points で 1 描画ずつ。
 * - 昼: ちょうちょ（地面の近く）・鳥の群れ（上空をゆっくり旋回）
 * - 夕方〜夜: ほたる（Jungle・Mountain・Plaza）
 * - 季節: 冬は雪、春は花びら、秋は落ち葉（プレイヤーのまわりだけ降らせて、外へ出たら反対側から）
 */
export function ParkAmbientLife() {
  const zoneId = useTopStore((state) => state.activeZoneId)
  const timeOfDay = useTopStore((state) => state.timeOfDay)
  const lite = isMobilePerfMode()
  const day = timeOfDay === 'morning' || timeOfDay === 'noon'
  const season = getSeason(zoneId)
  const scale = lite ? 0.5 : 1

  const butterflyZones: ParkZoneId[] = ['plaza', 'culture', 'jungle', 'musicArt', 'mountain']
  const fireflyZones: ParkZoneId[] = ['jungle', 'mountain', 'plaza', 'culture']

  return (
    <group>
      {day && butterflyZones.includes(zoneId) && season !== 'winter' ? (
        <Butterflies count={Math.round((zoneId === 'jungle' ? 14 : 9) * scale)} />
      ) : null}
      {day && zoneId !== 'astro' ? <BirdFlock count={zoneId === 'sea' ? 6 : 8} sea={zoneId === 'sea'} /> : null}
      {!day && fireflyZones.includes(zoneId) && season !== 'winter' ? (
        <Fireflies count={Math.round(36 * scale)} time={timeOfDay} />
      ) : null}
      {season === 'winter' ? <Snow count={Math.round(520 * scale)} /> : null}
      {season === 'spring' || season === 'autumn' ? (
        <FallingLeaves count={Math.round(70 * scale)} kind={season} />
      ) : null}
    </group>
  )
}

type Season = 'winter' | 'spring' | 'summer' | 'autumn'

function getSeason(zoneId: ParkZoneId, now = new Date()): Season {
  const month = now.getMonth() + 1
  // 冬（雪）はクリスマスの雪化粧と合わせる。Sea は南国なので雪なし
  if (isParkChristmasActive(zoneId, now) || month <= 2) return zoneId === 'sea' ? 'summer' : 'winter'
  if (month <= 4) return 'spring'
  if (month >= 9) return zoneId === 'sea' ? 'summer' : 'autumn'
  return 'summer'
}

const dummy = new Object3D()

/** 羽 1 枚（付け根が原点、+X へ広がる） */
function useWingGeometry(w: number, h: number) {
  return useMemo(() => {
    const g = new PlaneGeometry(w, h)
    g.translate(w / 2, 0, 0)
    g.rotateX(-Math.PI / 2)
    return g
  }, [w, h])
}

const BUTTERFLY_COLORS = ['#ffd166', '#f4f1ea', '#ff9fb2', '#8fd3ff', '#ffb36b']

function Butterflies({ count }: { count: number }) {
  const leftRef = useRef<InstancedMesh>(null)
  const rightRef = useRef<InstancedMesh>(null)
  const wing = useWingGeometry(0.09, 0.075)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        cx: (Math.random() * 2 - 1) * 14,
        cz: (Math.random() * 2 - 1) * 10 + 4,
        r: 1.2 + Math.random() * 2.2,
        speed: 0.25 + Math.random() * 0.3,
        phase: Math.random() * 10,
        flap: 13 + Math.random() * 5,
        color: BUTTERFLY_COLORS[i % BUTTERFLY_COLORS.length],
      })),
    [count],
  )

  useLayoutEffect(() => {
    seeds.forEach((s, i) => {
      for (const mesh of [leftRef.current, rightRef.current]) mesh?.setColorAt(i, colorOf(s.color))
    })
    for (const mesh of [leftRef.current, rightRef.current]) if (mesh?.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [seeds])

  useFrame(({ clock }) => {
    const left = leftRef.current
    const right = rightRef.current
    if (!left || !right) return
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      const a = t * s.speed + s.phase
      // ふらふらした 8 の字
      const x = s.cx + Math.sin(a) * s.r + Math.sin(a * 2.7) * 0.3
      const z = s.cz + Math.sin(a * 2) * s.r * 0.5 + Math.cos(a * 1.9) * 0.3
      const y = 0.7 + Math.sin(a * 3.1) * 0.35 + Math.sin(t * 6 + s.phase) * 0.04
      const heading = Math.atan2(Math.cos(a) * s.r, Math.cos(a * 2) * s.r)
      const flap = Math.sin(t * s.flap + s.phase) * 1.1
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, heading - Math.PI / 2, flap)
      dummy.updateMatrix()
      left.setMatrixAt(i, dummy.matrix)
      dummy.rotation.set(0, heading + Math.PI / 2, -flap)
      dummy.updateMatrix()
      right.setMatrixAt(i, dummy.matrix)
    })
    left.instanceMatrix.needsUpdate = true
    right.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      {[leftRef, rightRef].map((ref, k) => (
        <instancedMesh key={k} ref={ref} args={[wing, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial side={DoubleSide} roughness={0.7} />
        </instancedMesh>
      ))}
    </>
  )
}

function BirdFlock({ count, sea }: { count: number; sea: boolean }) {
  const leftRef = useRef<InstancedMesh>(null)
  const rightRef = useRef<InstancedMesh>(null)
  const wing = useWingGeometry(0.55, 0.22)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        // V 字の隊列（先頭からの後ろ・横のずれ）
        back: Math.ceil(i / 2) * 1.1,
        side: (i % 2 === 0 ? 1 : -1) * Math.ceil(i / 2) * 0.9,
        bob: Math.random() * 10,
      })),
    [count],
  )

  useFrame(({ clock }) => {
    const left = leftRef.current
    const right = rightRef.current
    if (!left || !right) return
    const t = clock.elapsedTime
    // 先頭はパークの上を大きく旋回（約 70 秒で一周）
    const a = t * 0.09
    const radius = 26
    const lx = Math.cos(a) * radius
    const lz = Math.sin(a) * radius * 0.6 - 6
    const heading = Math.atan2(-Math.sin(a) * radius, Math.cos(a) * radius * 0.6)
    const fx = Math.sin(heading)
    const fz = Math.cos(heading)
    seeds.forEach((s, i) => {
      const x = lx - fx * s.back + fz * s.side
      const z = lz - fz * s.back - fx * s.side
      const y = (sea ? 12 : 16) + Math.sin(t * 0.7 + s.bob) * 0.4
      // ときどき羽ばたき、あとは滑空
      const flapping = Math.sin(t * 0.5 + s.bob) > 0.2
      const flap = flapping ? Math.sin(t * 9 + s.bob) * 0.6 : 0.12
      dummy.position.set(x, y, z)
      dummy.rotation.set(0, heading - Math.PI / 2, flap)
      dummy.updateMatrix()
      left.setMatrixAt(i, dummy.matrix)
      dummy.rotation.set(0, heading + Math.PI / 2, -flap)
      dummy.updateMatrix()
      right.setMatrixAt(i, dummy.matrix)
    })
    left.instanceMatrix.needsUpdate = true
    right.instanceMatrix.needsUpdate = true
  })

  const color = sea ? '#f4f4f0' : '#3a3d45'
  return (
    <>
      {[leftRef, rightRef].map((ref, k) => (
        <instancedMesh key={k} ref={ref} args={[wing, undefined, count]} frustumCulled={false}>
          <meshStandardMaterial color={color} side={DoubleSide} roughness={0.9} />
        </instancedMesh>
      ))}
    </>
  )
}

function Fireflies({ count, time }: { count: number; time: ParkTimeOfDay }) {
  const ref = useRef<InstancedMesh>(null)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() * 2 - 1) * 16,
        z: (Math.random() * 2 - 1) * 11 + 3,
        y: 0.4 + Math.random() * 1.6,
        phase: Math.random() * 20,
        blink: 0.6 + Math.random() * 0.8,
      })),
    [count],
  )
  const strength = time === 'night' ? 1 : 0.5

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return
    const t = clock.elapsedTime
    seeds.forEach((s, i) => {
      const glow = Math.max(0, Math.sin(t * s.blink + s.phase)) ** 3 * strength
      dummy.position.set(
        s.x + Math.sin(t * 0.3 + s.phase) * 0.8,
        s.y + Math.sin(t * 0.5 + s.phase * 2) * 0.25,
        s.z + Math.cos(t * 0.25 + s.phase) * 0.8,
      )
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(0.25 + glow)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    dummy.scale.setScalar(1)
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[0.035, 6, 4]} />
      <meshBasicMaterial color="#e8ff8a" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </instancedMesh>
  )
}

/** 降らせる範囲（プレイヤー中心）。ここから出たら反対側へ回す */
const AREA_X = 16
const AREA_Z = 12
const AREA_TOP = 11

function wrap(value: number, center: number, half: number) {
  const span = half * 2
  return center - half + ((((value - (center - half)) % span) + span) % span)
}

function Snow({ count }: { count: number }) {
  const ref = useRef<Points>(null)
  const { geometry, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const seeds = Array.from({ length: count }, (_, i) => {
      positions[i * 3] = (Math.random() * 2 - 1) * AREA_X
      positions[i * 3 + 1] = Math.random() * AREA_TOP
      positions[i * 3 + 2] = (Math.random() * 2 - 1) * AREA_Z
      return { fall: 0.55 + Math.random() * 0.5, phase: Math.random() * 10 }
    })
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(positions, 3))
    return { geometry, seeds }
  }, [count])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const attr = geometry.getAttribute('position') as BufferAttribute
    const arr = attr.array as Float32Array
    const cx = parkPlayerWorld.x
    const cz = parkPlayerWorld.z - 3
    for (let i = 0; i < count; i += 1) {
      const s = seeds[i]
      let y = arr[i * 3 + 1] - s.fall * dt
      if (y < 0) y += AREA_TOP
      arr[i * 3] = wrap(arr[i * 3] + Math.sin(t * 0.7 + s.phase) * 0.25 * dt, cx, AREA_X)
      arr[i * 3 + 1] = y
      arr[i * 3 + 2] = wrap(arr[i * 3 + 2] + Math.cos(t * 0.5 + s.phase) * 0.15 * dt, cz, AREA_Z)
    }
    attr.needsUpdate = true
    if (ref.current) ref.current.frustumCulled = false
  })

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial color="#ffffff" size={0.07} sizeAttenuation transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}

const PETAL_COLORS = ['#f7c6d4', '#f3b3c6', '#fde3ea']
const LEAF_COLORS = ['#d9822b', '#c4522e', '#e0a93a', '#9c5a2c']

function FallingLeaves({ count, kind }: { count: number; kind: 'spring' | 'autumn' }) {
  const ref = useRef<InstancedMesh>(null)
  const seeds = useMemo(
    () =>
      Array.from({ length: count }, () => ({
        x: (Math.random() * 2 - 1) * AREA_X,
        y: Math.random() * AREA_TOP,
        z: (Math.random() * 2 - 1) * AREA_Z,
        fall: 0.35 + Math.random() * 0.35,
        spin: 1 + Math.random() * 2.5,
        phase: Math.random() * 10,
      })),
    [count],
  )
  const colors = kind === 'spring' ? PETAL_COLORS : LEAF_COLORS
  const size = kind === 'spring' ? 0.07 : 0.11

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    seeds.forEach((_, i) => mesh.setColorAt(i, colorOf(colors[i % colors.length])))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }, [seeds, colors])

  useFrame(({ clock }, delta) => {
    const mesh = ref.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const cx = parkPlayerWorld.x
    const cz = parkPlayerWorld.z - 3
    seeds.forEach((s, i) => {
      s.y -= s.fall * dt
      if (s.y < 0.02) s.y += AREA_TOP
      s.x = wrap(s.x + (Math.sin(t * 0.8 + s.phase) * 0.5 + 0.25) * dt, cx, AREA_X)
      s.z = wrap(s.z + Math.cos(t * 0.6 + s.phase) * 0.3 * dt, cz, AREA_Z)
      dummy.position.set(s.x, s.y, s.z)
      dummy.rotation.set(t * s.spin + s.phase, t * s.spin * 0.6, Math.sin(t * 2 + s.phase) * 0.8)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <planeGeometry args={[size, size * 0.7]} />
      <meshStandardMaterial side={DoubleSide} roughness={0.8} />
    </instancedMesh>
  )
}

const colorCache = new Map<string, Color>()
function colorOf(hex: string) {
  let c = colorCache.get(hex)
  if (!c) {
    c = new Color(hex)
    colorCache.set(hex, c)
  }
  return c
}
