/**
 * Sea エリア床 — 砂浜と海。
 * 波打ち際の線から「岸までの距離」のテクスチャを 1 枚作り、砂の濡れ方と水の深さの両方に使う。
 * 東の桟橋付近だけ波打ちを直線にして橋とつなぐ。
 */
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat, Vector4 } from 'three'
import { PalmTree } from '../world/PalmTree'
import { buildShoreRingRect, type RingPoint } from '../world/wavyShoreGeometry'
import type { ParkLook } from './parkLook'
import { createSandMaterial } from './parkSand'
import type { ParkTimeOfDay } from './parkTimeOfDay'
import { createParkSeaMaterial } from './parkWater'
import type { ParkZoneLayout } from './parkZones'
import { SEA_PALM_PLACEMENTS } from './seaPalms'

/** 桟橋デッキ半幅に合わせた取り付き帯（Z） */
const BRIDGE_LANDING_HALF_Z = 2.75

function beachExtents(layout: ParkZoneLayout) {
  const halfX = Math.min(layout.boundsX - 5.0, 21.4)
  const halfZN = Math.min(layout.maxZ - 2.4, 11.9)
  const halfZS = Math.min(Math.abs(layout.minZ) - 0.6, 15.6)
  const halfZ = (halfZN + halfZS) * 0.5
  const centerZ = layout.groundZ + (halfZN - halfZS) * 0.5
  return { halfX, halfZ, halfZN, halfZS, centerZ }
}

/** 桟橋の中心の Z */
const BRIDGE_Z = 1
/** 桟橋の西端の下まで、砂を岬のように伸ばす長さ */
const BRIDGE_LANDING_LENGTH = 4.1
/** 岸までの距離を持つ範囲の余白（m）と、テクスチャの細かさ */
const COAST_MARGIN = 10
const COAST_TEXELS = 192

const SAND_Y = 0
/** 水は砂のすぐ上。寄せた波が砂をうっすら覆う */
const WATER_Y = 0.02
const SEA_SIZE = 520

/** 波打ち際の線（ワールドの x, z） */
function buildCoastline(layout: ParkZoneLayout): RingPoint[] {
  const beach = beachExtents(layout)
  const ring = buildShoreRingRect({
    halfX: beach.halfX + 1.15,
    halfZ: beach.halfZ + 1.05,
    cornerRadius: 6.4,
    waveAmp: 1.45,
    wavesAround: 5,
    samples: 144,
    phase: 0.55,
  })
  const landX = beach.halfX + BRIDGE_LANDING_LENGTH
  const flare = BRIDGE_LANDING_HALF_Z + 2.4
  return ring.map((point) => {
    const z = beach.centerZ - point.y
    const away = Math.abs(z - BRIDGE_Z)
    if (point.x < beach.halfX - 5 || away > flare) return { x: point.x, y: z }
    const pull = Math.min(1, (flare - away) / 1.6)
    return { x: point.x + (Math.max(point.x, landX) - point.x) * pull, y: z }
  })
}

/** 波打ち際からの距離（m、陸側は負）をテクスチャにする */
function buildCoastTexture(ring: RingPoint[]) {
  const xs = ring.map((p) => p.x)
  const zs = ring.map((p) => p.y)
  const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]
  const width = maxX - minX + COAST_MARGIN * 2
  const depth = maxZ - minZ + COAST_MARGIN * 2
  const area = new Vector4((minX + maxX) / 2, (minZ + maxZ) / 2, width, depth)
  const data = new Uint16Array(COAST_TEXELS * COAST_TEXELS)
  for (let j = 0; j < COAST_TEXELS; j += 1) {
    const z = area.y + ((j + 0.5) / COAST_TEXELS - 0.5) * depth
    for (let i = 0; i < COAST_TEXELS; i += 1) {
      const x = area.x + ((i + 0.5) / COAST_TEXELS - 0.5) * width
      let nearest = Infinity
      let inside = false
      for (let k = 0, prev = ring.length - 1; k < ring.length; prev = k, k += 1) {
        const a = ring[prev]
        const b = ring[k]
        const dx = b.x - a.x
        const dz = b.y - a.y
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz || 1)))
        nearest = Math.min(nearest, (x - a.x - dx * t) ** 2 + (z - a.y - dz * t) ** 2)
        if (a.y > z !== b.y > z && x < a.x + ((z - a.y) / dz) * dx) inside = !inside
      }
      data[j * COAST_TEXELS + i] = DataUtils.toHalfFloat(Math.sqrt(nearest) * (inside ? -1 : 1))
    }
  }
  const texture = new DataTexture(data, COAST_TEXELS, COAST_TEXELS, RedFormat, HalfFloatType)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return { texture, area }
}

export function SeaDistrictGround({
  layout,
  look,
  timeOfDay,
}: {
  layout: ParkZoneLayout
  look: ParkLook
  timeOfDay: ParkTimeOfDay
}) {
  const coast = useMemo(() => buildCoastTexture(buildCoastline(layout)), [layout])
  const sand = useMemo(() => createSandMaterial(coast.texture, coast.area), [coast])
  const sea = useMemo(
    () => createParkSeaMaterial(timeOfDay, look.fogColor, coast.texture, coast.area),
    [coast, look.fogColor, timeOfDay],
  )
  useEffect(() => () => coast.texture.dispose(), [coast])
  useEffect(() => () => sand.dispose(), [sand])
  useEffect(() => () => sea.dispose(), [sea])

  useFrame((_, delta) => {
    sea.uniforms.uTime.value += Math.min(delta, 0.05)
  })

  const { x: centerX, y: centerZ, z: width, w: depth } = coast.area
  // 砂は、水が不透明になる沖まで敷いておく
  const sandInset = (COAST_MARGIN - 4.5) * 2

  return (
    <group>
      <mesh position={[centerX, SAND_Y, centerZ]} rotation={[-Math.PI / 2, 0, 0]} material={sand} receiveShadow>
        <planeGeometry args={[width - sandInset, depth - sandInset]} />
      </mesh>
      <mesh position={[0, WATER_Y, layout.groundZ]} rotation={[-Math.PI / 2, 0, 0]} material={sea}>
        <planeGeometry args={[SEA_SIZE, SEA_SIZE]} />
      </mesh>

      {SEA_PALM_PLACEMENTS.map((palm, index) => (
        <PalmTree
          key={`sea-palm-${index}`}
          position={palm.position}
          scale={palm.scale}
          rotationY={palm.rotationY}
          lean={palm.lean}
        />
      ))}
    </group>
  )
}
