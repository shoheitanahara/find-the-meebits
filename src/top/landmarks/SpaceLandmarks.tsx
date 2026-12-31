/**
 * Astro 地区の宇宙の建物。中の会場と同じ船体・計器の色で作る。
 * - Starlight Rush: 発着ベイ。屋根のレールに、中で乗るのと同じ船が載る
 * - Trait Hunt: 白い船体の宇宙ステーション。中の部屋の色は、棟の細い帯だけに使う
 */
import type { ReactNode } from 'react'
import { StarlightShip } from '../../starlightRush/world/StarlightShip'
import type { Attraction } from '../topConfig'
import { type BuildingFinish, getFinishMaterial } from '../voxel/buildingFinish'
import { LANDMARK_LAYOUT } from './landmarkParts'

type Vec3 = [number, number, number]
type Footprint = Attraction['footprint']

const HULL = '#c6d0d7'
const PANEL = '#8d9ba7'
const DARK = '#27313b'
const DEEP = '#161d28'
const STEEL = '#9fabb5'
const CYAN = '#5ce0ff'
const CABIN = '#bfe6ff'
const ALONG_Z: Vec3 = [Math.PI / 2, 0, 0]

function Block({ at, size, color, finish = 'lacquer', tilt }: { at: Vec3; size: Vec3; color: string; finish?: BuildingFinish; tilt?: Vec3 }) {
  return (
    <mesh position={at} rotation={tilt} material={getFinishMaterial({ finish, color, box: size })} castShadow receiveShadow>
      <boxGeometry args={size} />
    </mesh>
  )
}

/** 円筒・円錐台。lie = true で前後方向に寝かせる */
function Drum({
  at,
  top,
  bottom = top,
  height,
  color,
  finish = 'lacquer',
  lie = false,
}: {
  at: Vec3
  top: number
  bottom?: number
  height: number
  color: string
  finish?: BuildingFinish
  lie?: boolean
}) {
  return (
    <mesh position={at} rotation={lie ? ALONG_Z : undefined} material={getFinishMaterial({ finish, color })} castShadow receiveShadow>
      <cylinderGeometry args={[top, bottom, height, 40]} />
    </mesh>
  )
}

/** 静かに光る線・窓 */
function Glow({ at, color, intensity = 0.6, tilt, children }: { at: Vec3; color: string; intensity?: number; tilt?: Vec3; children: ReactNode }) {
  return (
    <mesh position={at} rotation={tilt}>
      {children}
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={intensity} roughness={0.5} />
    </mesh>
  )
}

/** 入口の枠と、タイトル看板の裏板 */
function SpaceEntrance({ footprint, frame, back, fromZ }: { footprint: Footprint; frame: string; back: string; fromZ: number }) {
  const { doorHalfWidth, halfDepth } = footprint
  const { doorHeight, bannerY, bannerHeight } = LANDMARK_LAYOUT
  const frontZ = halfDepth - 0.07
  const depth = frontZ - fromZ
  const z = fromZ + depth / 2
  const lintelTop = doorHeight + 0.2
  const marqueeTop = bannerY + bannerHeight / 2 + 0.03
  const marqueeDepth = halfDepth + 0.15 - fromZ
  return (
    <group>
      {[-1, 1].map((side) => (
        <Block key={side} at={[side * (doorHalfWidth + 0.19), lintelTop / 2, z]} size={[0.38, lintelTop, depth]} color={frame} />
      ))}
      <Block
        at={[0, (lintelTop + marqueeTop) / 2, fromZ + marqueeDepth / 2]}
        size={[6, marqueeTop - lintelTop, marqueeDepth]}
        color={back}
        finish="metal"
      />
      {/* 扉板の裏をふさぐ */}
      <Block at={[0, lintelTop / 2, z - 0.05]} size={[doorHalfWidth * 2, lintelTop, depth - 0.1]} color={DEEP} />
    </group>
  )
}

const BAY = { radius: 2.85, centerY: 1.2, backZ: -3.2, frontZ: 2.6 } as const
const BAY_TOP = BAY.centerY + BAY.radius
const RAIL = { halfGauge: 0.42, backZ: -3.0, frontZ: 2.9, backY: BAY_TOP + 0.16, frontY: BAY_TOP + 0.95 } as const

export function StarlightBayLandmark({ footprint }: { footprint: Footprint }) {
  const midZ = (BAY.backZ + BAY.frontZ) / 2
  const length = BAY.frontZ - BAY.backZ
  const railRun = RAIL.frontZ - RAIL.backZ
  const railRise = RAIL.frontY - RAIL.backY
  const railPitch = Math.atan2(railRise, railRun)
  const railLength = Math.hypot(railRun, railRise)
  const railY = (z: number) => RAIL.backY + ((z - RAIL.backZ) / railRun) * railRise
  return (
    <group>
      <Block at={[0, 0.14, 0]} size={[7, 0.28, 6.6]} color={DEEP} finish="stone" />

      {/* かまぼこ形の発着ベイ */}
      <Drum at={[0, BAY.centerY, midZ]} top={BAY.radius} height={length} color="#b9c4d0" lie />
      {[-2.7, -1.4, -0.1, 1.2].map((z) => (
        <Drum key={z} at={[0, BAY.centerY, z]} top={BAY.radius + 0.07} height={0.2} color="#3a4660" finish="metal" lie />
      ))}
      {/* 開口: 紺の面に、中のガイドリングと同じシアンの輪 */}
      <Drum at={[0, BAY.centerY, BAY.frontZ + 0.06]} top={BAY.radius + 0.12} height={0.2} color="#d3dbe3" lie />
      <Drum at={[0, BAY.centerY, BAY.frontZ + 0.12]} top={BAY.radius - 0.22} height={0.2} color="#1c2436" lie />
      <Glow at={[0, BAY.centerY, BAY.frontZ + 0.22]} color={CYAN} intensity={0.7}>
        <torusGeometry args={[BAY.radius - 0.42, 0.045, 8, 64]} />
      </Glow>
      <Glow at={[0, BAY.centerY, BAY.frontZ + 0.22]} color="#3d8fae" intensity={0.25}>
        <torusGeometry args={[BAY.radius - 0.78, 0.03, 8, 64]} />
      </Glow>

      {/* 左右の推進器 */}
      {[-1, 1].map((side) => (
        <group key={side}>
          <Drum at={[side * 2.95, 0.95, -1.1]} top={0.55} height={2.2} color="#56637a" finish="metal" lie />
          <Drum at={[side * 2.95, 0.95, 0.1]} top={0.42} bottom={0.55} height={0.3} color="#d3dbe3" lie />
          <Drum at={[side * 2.95, 0.95, -2.3]} top={0.55} bottom={0.42} height={0.3} color="#1f2838" finish="metal" lie />
        </group>
      ))}

      {/* 屋根の発射レールと船 */}
      {[-1, 1].map((side) => (
        <Block
          key={side}
          at={[side * RAIL.halfGauge, (RAIL.backY + RAIL.frontY) / 2, (RAIL.backZ + RAIL.frontZ) / 2]}
          size={[0.09, 0.12, railLength]}
          color="#9aa8bc"
          finish="metal"
          tilt={[-railPitch, 0, 0]}
        />
      ))}
      {[-2.5, -1.5, -0.5, 0.5, 1.5, 2.5].map((z) => {
        const y = railY(z)
        const postHeight = y - BAY_TOP + 0.3
        return (
          <group key={z}>
            <Block at={[0, y - 0.09, z]} size={[1.1, 0.07, 0.12]} color="#3a4660" finish="metal" />
            <Block at={[0, y - 0.1 - postHeight / 2, z]} size={[0.16, postHeight, 0.16]} color="#3a4660" finish="metal" />
          </group>
        )
      })}
      <group position={[0, railY(0.9) + 0.24, 0.9]} rotation={[railPitch, Math.PI, 0, 'YXZ']}>
        <StarlightShip position={[0, 0, 0]} scale={0.95} engineLight={false} />
      </group>

      <SpaceEntrance footprint={footprint} frame="#d3dbe3" back="#1c2436" fromZ={BAY.frontZ} />
    </group>
  )
}

const CORE = { radius: 2.55, topY: 4.15 } as const
const WINDOW = { y: 2.15, height: 0.62, count: 18 } as const
/** 中の部屋（黄・緑・青・赤）と同じ色を、落ち着かせて使う */
const MODULES = [
  { side: -1, bands: ['#a88a3e', '#4d7f62'] },
  { side: 1, bands: ['#44709f', '#9c4f43'] },
] as const

export function SpaceStationLandmark({ footprint }: { footprint: Footprint }) {
  return (
    <group>
      <Block at={[0, 0.14, 0]} size={[7, 0.28, 6.6]} color={DARK} finish="stone" />

      {/* 主区画 */}
      <Drum at={[0, CORE.topY / 2, 0]} top={CORE.radius} height={CORE.topY} color={HULL} />
      <Drum at={[0, 0.5, 0]} top={CORE.radius + 0.08} bottom={CORE.radius + 0.16} height={0.5} color={DARK} finish="metal" />
      {[1.3, 3.0].map((y) => (
        <Drum key={y} at={[0, y, 0]} top={CORE.radius + 0.05} height={0.14} color={PANEL} finish="metal" />
      ))}
      {/* 一周する窓。奥の明かりは白に近い水色 */}
      <Drum at={[0, WINDOW.y, 0]} top={CORE.radius + 0.03} height={WINDOW.height + 0.16} color={DARK} />
      <Glow at={[0, WINDOW.y, 0]} color={CABIN} intensity={0.18}>
        <cylinderGeometry args={[CORE.radius + 0.05, CORE.radius + 0.05, WINDOW.height, 40, 1, true]} />
      </Glow>
      {Array.from({ length: WINDOW.count }, (_, i) => {
        const angle = ((i + 0.5) / WINDOW.count) * Math.PI * 2
        const r = CORE.radius + 0.05
        return (
          <Block
            key={i}
            at={[Math.sin(angle) * r, WINDOW.y, Math.cos(angle) * r]}
            size={[0.34, WINDOW.height + 0.16, 0.08]}
            color={DARK}
            tilt={[0, angle, 0]}
          />
        )
      })}

      {/* 左右の実験棟 */}
      {MODULES.map(({ side, bands }) => (
        <group key={side} position={[side * 2.75, 1.35, -1.15]}>
          <Drum at={[0, 0, 0]} top={0.92} height={2.2} color={HULL} lie />
          <Drum at={[0, 0, 1.22]} top={0.55} bottom={0.92} height={0.26} color={PANEL} lie />
          <Drum at={[0, 0, -1.22]} top={0.92} bottom={0.55} height={0.26} color={PANEL} lie />
          <Drum at={[0, 0, 1.37]} top={0.36} height={0.1} color={DARK} finish="metal" lie />
          <Drum at={[0, 0, 0]} top={0.95} height={0.1} color={STEEL} finish="metal" lie />
          {bands.map((color, i) => (
            <Drum key={color} at={[0, 0, i === 0 ? 0.62 : -0.62]} top={0.94} height={0.2} color={color} lie />
          ))}
          <Block at={[0, -0.95, 0]} size={[0.5, 0.5, 1.5]} color={DARK} finish="metal" />
        </group>
      ))}

      {/* 屋上: 観測窓と太陽電池板 */}
      <Drum at={[0, CORE.topY + 0.08, 0]} top={CORE.radius - 0.25} bottom={CORE.radius + 0.06} height={0.2} color={PANEL} finish="metal" />
      <Drum at={[0, CORE.topY + 0.3, 0]} top={1.15} height={0.3} color={HULL} />
      <mesh position={[0, CORE.topY + 0.44, 0]} material={getFinishMaterial({ finish: 'glass', color: '#24405c' })} castShadow>
        <sphereGeometry args={[1.02, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      {[0, Math.PI / 3, (Math.PI * 2) / 3].map((angle) => (
        <mesh key={angle} position={[0, CORE.topY + 0.44, 0]} rotation={[0, angle, 0]} material={getFinishMaterial({ finish: 'metal', color: STEEL })}>
          <torusGeometry args={[1.03, 0.035, 6, 32, Math.PI]} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 2.25, CORE.topY + 0.62, -0.1]} rotation={[0.28, 0, 0]}>
          <Block at={[0, 0, 0]} size={[1.8, 0.06, 2.5]} color={STEEL} finish="metal" />
          {[-1, 1].map((x) =>
            [-1, 0, 1].map((z) => (
              <Block key={`${x}${z}`} at={[x * 0.43, 0.035, z * 0.8]} size={[0.78, 0.05, 0.72]} color="#1c3354" />
            )),
          )}
          <Block at={[-side * 0.55, -0.35, 0]} size={[0.12, 0.7, 0.12]} color={PANEL} finish="metal" />
        </group>
      ))}

      <SpaceEntrance footprint={footprint} frame={HULL} back={DARK} fromZ={1.9} />
    </group>
  )
}
