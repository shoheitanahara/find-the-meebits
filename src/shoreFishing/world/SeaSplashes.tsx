import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  BoxGeometry,
  DynamicDrawUsage,
  type InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
} from 'three'
import { drainSeaFx } from './seaFx'
import { SEA_LEVEL } from './SeaSurface'

const DROPS = 72
const RINGS = 14
const GRAVITY = 9

type Drop = { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; life: number }
type Ring = { x: number; z: number; power: number; age: number; duration: number }

const scratch = new Object3D()

/** 水しぶき（四角いしずく）と波紋。それぞれ 1 回で描く */
export function SeaSplashes({ color }: { color: string }) {
  const dropsRef = useRef<InstancedMesh>(null)
  const ringsRef = useRef<InstancedMesh>(null)
  const state = useMemo(() => ({
    drops: Array.from({ length: DROPS }, (): Drop => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, life: 0 })),
    rings: Array.from({ length: RINGS }, (): Ring => ({ x: 0, z: 0, power: 0, age: 1, duration: 1 })),
    nextDrop: 0,
    nextRing: 0,
  }), [])
  const resources = useMemo(() => ({
    drop: new BoxGeometry(1, 1, 1),
    ring: new RingGeometry(0.9, 1, 28).rotateX(-Math.PI / 2),
    dropMaterial: new MeshBasicMaterial({ color }),
    ringMaterial: new MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }),
  }), [color])
  useEffect(() => () => Object.values(resources).forEach((r) => r.dispose()), [resources])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const addRing = (x: number, z: number, power: number, delay = 0) => {
      Object.assign(state.rings[state.nextRing], { x, z, power, age: -delay, duration: 0.9 + power * 0.35 })
      state.nextRing = (state.nextRing + 1) % RINGS
    }
    for (const { kind, x, z, power } of drainSeaFx()) {
      addRing(x, z, power)
      if (kind === 'ripple') continue
      addRing(x, z, power * 0.7, 0.16)
      const count = Math.min(26, Math.round(7 + power * 9))
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2
        const out = (0.35 + Math.random() * 0.9) * (0.6 + power * 0.5)
        Object.assign(state.drops[state.nextDrop], {
          x: x + Math.cos(angle) * 0.12 * power,
          y: SEA_LEVEL + 0.03,
          z: z + Math.sin(angle) * 0.12 * power,
          vx: Math.cos(angle) * out,
          vy: (1.5 + Math.random() * 1.9) * (0.65 + power * 0.42),
          vz: Math.sin(angle) * out,
          size: (0.028 + Math.random() * 0.04) * (0.8 + power * 0.35),
          life: 1,
        })
        state.nextDrop = (state.nextDrop + 1) % DROPS
      }
    }

    const drops = dropsRef.current
    if (drops) {
      let active = 0
      for (const d of state.drops) {
        if (d.life <= 0) continue
        d.vy -= GRAVITY * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
        d.z += d.vz * dt
        if (d.y < SEA_LEVEL) {
          d.life = 0
          continue
        }
        scratch.position.set(d.x, d.y, d.z)
        scratch.rotation.set(0, d.x * 5, 0)
        // 勢いのある向きに少し伸ばす
        scratch.scale.set(d.size, d.size * (1 + Math.min(1.2, Math.abs(d.vy) * 0.25)), d.size)
        scratch.updateMatrix()
        drops.setMatrixAt(active, scratch.matrix)
        active += 1
      }
      drops.count = active
      drops.visible = active > 0
      drops.instanceMatrix.needsUpdate = true
    }

    const rings = ringsRef.current
    if (rings) {
      let active = 0
      for (const r of state.rings) {
        r.age += dt
        const t = r.age / r.duration
        if (t <= 0 || t >= 1) continue
        // 広がるほど細く沈めて消す（1 メッシュで描くため、透明度の代わり）
        const radius = 0.1 + (1 - (1 - t) ** 2) * (0.35 + r.power * 0.6)
        scratch.position.set(r.x, SEA_LEVEL + 0.012 + (1 - t) * 0.012, r.z)
        scratch.rotation.set(0, 0, 0)
        scratch.scale.set(radius, 1, radius)
        scratch.updateMatrix()
        rings.setMatrixAt(active, scratch.matrix)
        active += 1
      }
      rings.count = active
      rings.visible = active > 0
      rings.instanceMatrix.needsUpdate = true
      const youngest = Math.min(...state.rings.map((r) => (r.age < r.duration ? Math.max(r.age, 0) / r.duration : 1)))
      resources.ringMaterial.opacity = 0.55 * (1 - youngest * 0.85)
    }
  })

  return (
    <>
      <instancedMesh
        ref={dropsRef}
        args={[resources.drop, resources.dropMaterial, DROPS]}
        frustumCulled={false}
        instanceMatrix-usage={DynamicDrawUsage}
      />
      <instancedMesh
        ref={ringsRef}
        args={[resources.ring, resources.ringMaterial, RINGS]}
        frustumCulled={false}
        renderOrder={5}
        instanceMatrix-usage={DynamicDrawUsage}
      />
    </>
  )
}
