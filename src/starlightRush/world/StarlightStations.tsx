import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BackSide, Group, Light, MathUtils, MeshStandardMaterial, Vector3 } from 'three'
import {
  getArrivalBayProgress,
  getDepartBayProgress,
  getRidePoint,
  getRideTangent,
  ensureStarlightTrack,
  starlightRideRuntime,
} from '../ridePath'
import { useStarlightRushStore } from '../store'
import { STARLIGHT_RUSH } from '../config'
import { StarlightTrafficShip, type TrafficShipLook } from './StarlightTrafficShip'

const TMP = new Vector3()
const TMP_TAN = new Vector3()
const LOOK = new Vector3()

type Variant = 'departure' | 'arrival'

/**
 * 駅は航路の延長上に置いたハンガー型。
 * ローカル原点 = 係留クレードル（船の停止位置）、+Z = ベイの開口（宇宙側）。
 * 出発: 船はベイから +Z へ飛び出す。到着: 船は +Z 側から入ってきて原点で止まる。
 */
const TUNNEL = {
  radius: 5.2,
  centerY: 1,
  backZ: -8.5,
  mouthZ: 5.5,
  hullRadius: 7.6,
}
const RING = { radius: 11, z: -1.5 }
const FLOOR_TOP_Y = -0.55
const RIB_COUNT = 7

/** 駅外周のドッキングポート（帰還船・出港船が出入りする）。角度は +X から反時計回り */
const PORT_ANGLES = {
  lowRight: -0.62,
  lowLeft: Math.PI + 0.62,
  top: Math.PI / 2,
} as const

export function StarlightStations() {
  const sessionKey = useStarlightRushStore((state) => state.sessionKey)
  // 日替わりで通過リング位置が変わる（セッション開始時に航路を更新）
  const route = useMemo(() => ensureStarlightTrack().route, [sessionKey])
  const rings = route.ringProgress

  return (
    <group>
      <Spaceport variant="departure" />
      <Spaceport variant="arrival" />
      {rings.map((progress, i) => (
        <WaypointRing key={`${route.dateKey}-${i}`} progress={progress} accent={i % 2 === 0 ? '#5ce0ff' : '#ff6ad5'} />
      ))}
    </group>
  )
}

function Spaceport({ variant }: { variant: Variant }) {
  const ref = useRef<Group>(null)
  const departure = variant === 'departure'
  const accent = departure ? '#5ce0ff' : '#ff6ad5'
  const hull = departure ? '#4a5870' : '#5a4a6e'
  const hullDark = '#1c2436'

  useFrame(() => {
    const group = ref.current
    if (!group) return
    const progress = departure ? getDepartBayProgress() : getArrivalBayProgress()
    getRidePoint(progress, TMP)
    getRideTangent(progress, TMP_TAN)
    group.position.copy(TMP)
    // 開口（+Z）を宇宙側へ: 出発は進行方向、到着は来る方向
    LOOK.copy(TMP).addScaledVector(TMP_TAN, departure ? 1 : -1)
    group.lookAt(LOOK)
  })

  return (
    <group ref={ref}>
      <HangarShell hull={hull} hullDark={hullDark} accent={accent} />
      <GuideRibs variant={variant} accent={accent} />
      <Cradle variant={variant} accent={accent} hull={hull} />
      <ApproachBeacons variant={variant} accent={accent} />
      <OuterRing hull={hull} accent={accent} />
      <StationTraffic variant={variant} />
      {/* ベイ内照明（係留中の Meebit を照らす） */}
      <pointLight position={[0, 3.1, 1.6]} intensity={16} distance={14} color="#e6f4ff" />
    </group>
  )
}

function HangarShell({ hull, hullDark, accent }: { hull: string; hullDark: string; accent: string }) {
  const length = TUNNEL.mouthZ - TUNNEL.backZ
  const midZ = (TUNNEL.mouthZ + TUNNEL.backZ) / 2

  return (
    <group>
      {/* 外殻 */}
      <mesh position={[0, TUNNEL.centerY, midZ]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[TUNNEL.hullRadius, TUNNEL.hullRadius, length, 40, 1, true]} />
        <meshStandardMaterial color={hull} metalness={0.25} roughness={0.55} />
      </mesh>
      {/* 後部キャップ（外側） */}
      <mesh position={[0, TUNNEL.centerY, TUNNEL.backZ - 0.01]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[TUNNEL.hullRadius, 40]} />
        <meshStandardMaterial color={hullDark} metalness={0.55} roughness={0.42} />
      </mesh>
      {/* 後部の機関ブロック */}
      <mesh position={[0, TUNNEL.centerY, TUNNEL.backZ - 2.2]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[4.2, 6.2, 4.4, 32]} />
        <meshStandardMaterial color={hullDark} metalness={0.3} roughness={0.5} />
      </mesh>
      {/* トンネル内壁 */}
      <mesh position={[0, TUNNEL.centerY, midZ]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[TUNNEL.radius, TUNNEL.radius, length, 40, 1, true]} />
        <meshStandardMaterial color="#2a3448" metalness={0.2} roughness={0.7} side={BackSide} />
      </mesh>
      {/* 奥の壁 */}
      <mesh position={[0, TUNNEL.centerY, TUNNEL.backZ + 0.01]}>
        <circleGeometry args={[TUNNEL.radius, 40]} />
        <meshStandardMaterial color="#141b2a" metalness={0.4} roughness={0.6} />
      </mesh>
      <mesh position={[0, TUNNEL.centerY, TUNNEL.backZ + 0.03]}>
        <ringGeometry args={[1.6, 1.8, 40]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.6} />
      </mesh>
      {/* 前面（開口まわりの環） */}
      <mesh position={[0, TUNNEL.centerY, TUNNEL.mouthZ]}>
        <ringGeometry args={[TUNNEL.radius, TUNNEL.hullRadius, 48]} />
        <meshStandardMaterial color={hull} metalness={0.25} roughness={0.5} />
      </mesh>
      <mesh position={[0, TUNNEL.centerY, TUNNEL.mouthZ + 0.05]}>
        <torusGeometry args={[TUNNEL.radius + 0.05, 0.2, 12, 48]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, TUNNEL.centerY, TUNNEL.mouthZ + 0.02]}>
        <torusGeometry args={[TUNNEL.hullRadius, 0.22, 10, 48]} />
        <meshStandardMaterial color={hullDark} metalness={0.3} roughness={0.5} />
      </mesh>
      {/* 床デッキ */}
      <mesh position={[0, FLOOR_TOP_Y - 0.1, midZ]}>
        <boxGeometry args={[9.8, 0.2, length - 0.1]} />
        <meshStandardMaterial color="#232c3e" metalness={0.5} roughness={0.5} />
      </mesh>
      <mesh position={[0, FLOOR_TOP_Y + 0.005, midZ]}>
        <boxGeometry args={[0.12, 0.02, length - 0.4]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.5} />
      </mesh>
      {/* 上部アンテナ */}
      <mesh position={[0, TUNNEL.centerY + TUNNEL.hullRadius + 1.6, -3]}>
        <cylinderGeometry args={[0.12, 0.2, 3.2, 8]} />
        <meshStandardMaterial color={hull} metalness={0.3} roughness={0.5} />
      </mesh>
      <BlinkLight
        position={[0, TUNNEL.centerY + TUNNEL.hullRadius + 3.3, -3]}
        color="#ff5a5a"
        size={0.24}
        rate={1.1}
      />
      {/* 前面の航法灯 */}
      {[0.25, 0.75, 1.25, 1.75].map((turn, i) => (
        <BlinkLight
          key={turn}
          position={[
            Math.cos(turn * Math.PI) * (TUNNEL.hullRadius - 0.6),
            TUNNEL.centerY + Math.sin(turn * Math.PI) * (TUNNEL.hullRadius - 0.6),
            TUNNEL.mouthZ + 0.12,
          ]}
          color={accent}
          size={0.18}
          rate={0.8}
          phase={i * 0.25}
        />
      ))}
    </group>
  )
}

function BlinkLight({
  position,
  color,
  size,
  rate,
  phase = 0,
}: {
  position: [number, number, number]
  color: string
  size: number
  rate: number
  phase?: number
}) {
  const material = useMemo(
    () => new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, toneMapped: false }),
    [color],
  )
  useFrame((state) => {
    const t = (state.clock.elapsedTime * rate + phase) % 1
    material.emissiveIntensity = t < 0.14 ? 3 : 0.25
  })
  return (
    <mesh position={position} material={material}>
      <sphereGeometry args={[size, 10, 10]} />
    </mesh>
  )
}

/**
 * トンネル内の誘導リブ。光の波が出発時は開口へ、到着時は奥へ流れる。
 */
function GuideRibs({ variant, accent }: { variant: Variant; accent: string }) {
  const materials = useMemo(
    () =>
      Array.from(
        { length: RIB_COUNT },
        () =>
          new MeshStandardMaterial({
            color: accent,
            emissive: accent,
            emissiveIntensity: 0.3,
            metalness: 0.3,
            roughness: 0.4,
            toneMapped: false,
          }),
      ),
    [accent],
  )

  useFrame(() => {
    const r = starlightRideRuntime
    const guide = variant === 'departure' ? r.departGuide : r.arrivalGuide
    const active = variant === 'departure' ? r.departClamp < 1 || isLaunching() : isDockingWindow()
    for (let i = 0; i < RIB_COUNT; i += 1) {
      const s = i / (RIB_COUNT - 1)
      const d = Math.abs(((guide - s + 1.5) % 1) - 0.5)
      const wave = Math.max(0, 1 - d * 6)
      materials[i]!.emissiveIntensity = 0.22 + wave * (active ? 2.4 : 0.9)
    }
  })

  return (
    <group>
      {materials.map((material, i) => {
        const z = MathUtils.lerp(TUNNEL.backZ + 1.2, TUNNEL.mouthZ - 0.6, i / (RIB_COUNT - 1))
        return (
          <mesh key={i} position={[0, TUNNEL.centerY, z]} material={material}>
            <torusGeometry args={[TUNNEL.radius - 0.08, 0.07, 6, 40]} />
          </mesh>
        )
      })}
    </group>
  )
}

function isLaunching() {
  return useStarlightRushStore.getState().phase === 'countdown'
}

function isDockingWindow() {
  const phase = useStarlightRushStore.getState().phase
  return phase === 'docking' || phase === 'result'
}

/** 係留クレードル + 左右クランプ。runtime の開度で開閉する。 */
function Cradle({ variant, accent, hull }: { variant: Variant; accent: string; hull: string }) {
  const leftRef = useRef<Group>(null)
  const rightRef = useRef<Group>(null)
  const padMaterial = useMemo(
    () => new MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.8, toneMapped: false }),
    [accent],
  )

  useFrame((state) => {
    const r = starlightRideRuntime
    const open = variant === 'departure' ? r.departClamp : r.arrivalClamp
    // 閉: 船体へ寄せる / 開: 外側へ倒す
    const angle = MathUtils.lerp(0.32, -0.95, open)
    if (leftRef.current) leftRef.current.rotation.z = -angle
    if (rightRef.current) rightRef.current.rotation.z = angle
    const pulse = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 3)
    padMaterial.emissiveIntensity = open < 0.5 ? 0.6 + pulse * 0.4 : 0.35 + pulse * 1.4
  })

  const padY = FLOOR_TOP_Y + 0.06
  return (
    <group>
      <mesh position={[0, padY, 0]}>
        <cylinderGeometry args={[1.25, 1.35, 0.12, 28]} />
        <meshStandardMaterial color={hull} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0, padY + 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]} material={padMaterial}>
        <ringGeometry args={[1.0, 1.12, 32]} />
      </mesh>
      {([
        [-1, leftRef],
        [1, rightRef],
      ] as const).map(([side, ref]) => (
        <group key={side} ref={ref} position={[side * 0.82, padY + 0.06, 0]}>
          <mesh position={[0, 0.21, 0]}>
            <boxGeometry args={[0.08, 0.42, 0.34]} />
            <meshStandardMaterial color="#b4c0d2" metalness={0.35} roughness={0.4} />
          </mesh>
          <mesh position={[-side * 0.05, 0.38, 0]}>
            <boxGeometry args={[0.04, 0.07, 0.3]} />
            <meshStandardMaterial color="#ffcf6a" emissive="#ffb040" emissiveIntensity={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 開口の外に並ぶ進入灯（順番に点滅） */
function ApproachBeacons({ variant, accent }: { variant: Variant; accent: string }) {
  const count = 5
  const materials = useMemo(
    () =>
      Array.from(
        { length: count },
        () => new MeshStandardMaterial({ color: accent, emissive: accent, emissiveIntensity: 0.4, toneMapped: false }),
      ),
    [accent],
  )

  useFrame((state) => {
    const t = state.clock.elapsedTime * 1.4
    for (let i = 0; i < count; i += 1) {
      // 出発は外へ、到着は内へ流れる
      const idx = variant === 'departure' ? i : count - 1 - i
      const phase = (t - idx / count + 10) % 1
      materials[i]!.emissiveIntensity = phase < 0.2 ? 3 : 0.35
    }
  })

  return (
    <group>
      {materials.map((material, i) =>
        ([-1, 1] as const).map((side) => (
          <group key={`${i}-${side}`} position={[side * 3.8, FLOOR_TOP_Y - 0.4, TUNNEL.mouthZ + 3 + i * 3.2]}>
            <mesh>
              <cylinderGeometry args={[0.1, 0.16, 0.14, 10]} />
              <meshStandardMaterial color="#3a4458" metalness={0.3} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.12, 0]} material={material}>
              <sphereGeometry args={[0.09, 8, 8]} />
            </mesh>
          </group>
        )),
      )}
    </group>
  )
}

function OuterRing({ hull, accent }: { hull: string; accent: string }) {
  return (
    <group position={[0, TUNNEL.centerY, RING.z]}>
      <mesh>
        <torusGeometry args={[RING.radius, 0.48, 12, 56]} />
        <meshStandardMaterial color={hull} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0, 0.42]}>
        <torusGeometry args={[RING.radius, 0.1, 8, 56]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.7} />
      </mesh>
      {/* スポーク */}
      {[Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].map((a) => {
        const mid = (TUNNEL.hullRadius + RING.radius) / 2
        return (
          <mesh key={a} position={[Math.cos(a) * mid, Math.sin(a) * mid, 0]} rotation={[0, 0, a]}>
            <boxGeometry args={[RING.radius - TUNNEL.hullRadius + 0.4, 0.5, 0.7]} />
            <meshStandardMaterial color={hull} metalness={0.3} roughness={0.5} />
          </mesh>
        )
      })}
      {/* ドッキングポート */}
      {Object.values(PORT_ANGLES).map((a) => (
        <group key={a} position={[Math.cos(a) * RING.radius, Math.sin(a) * RING.radius, 0]}>
          <mesh>
            <boxGeometry args={[1.9, 1.9, 2.2]} />
            <meshStandardMaterial color="#1c2433" metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 1.12]}>
            <torusGeometry args={[0.72, 0.08, 8, 24]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={1} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 1.11]}>
            <circleGeometry args={[0.7, 24]} />
            <meshBasicMaterial color="#05080f" />
          </mesh>
        </group>
      ))}
      {/* 太陽電池パネル（左右） */}
      {([-1, 1] as const).map((side) => (
        <group key={side} position={[side * (RING.radius + 0.4), 0, 0]}>
          <mesh position={[side * 1.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.14, 0.14, 3.2, 8]} />
            <meshStandardMaterial color={hull} metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[side * 6.2, 0, 0]}>
            <boxGeometry args={[6.4, 0.1, 3]} />
            <meshStandardMaterial color="#1a3050" metalness={0.4} roughness={0.35} />
          </mesh>
          <mesh position={[side * 6.2, 0.06, 0]}>
            <boxGeometry args={[6, 0.04, 2.6]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={0.22}
              metalness={0.3}
              roughness={0.4}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/* ───────────── 駅の交通（帰還船・出港船） ───────────── */

type TrafficLane = {
  id: string
  port: keyof typeof PORT_ANGLES
  /** inbound = 帰還船（ポートへ入る）、outbound = 出港船 */
  direction: 'inbound' | 'outbound'
  /** 'loop' = 常に周回、'docking' = プレイヤーの到着に合わせて並走 */
  timing: 'loop' | 'docking'
  period: number
  offset: number
  look: TrafficShipLook
}

const TRAFFIC_FAR_Z = 62

const LANES: Record<Variant, TrafficLane[]> = {
  departure: [
    {
      id: 'dep-in-a',
      port: 'lowRight',
      direction: 'inbound',
      timing: 'loop',
      period: 17,
      offset: 9,
      look: { body: '#d8e0ec', accent: '#ffb347' },
    },
    {
      id: 'dep-in-b',
      port: 'lowLeft',
      direction: 'inbound',
      timing: 'loop',
      period: 23,
      offset: 2,
      look: { body: '#c9d6e8', accent: '#7cffb2' },
    },
    {
      id: 'dep-out',
      port: 'top',
      direction: 'outbound',
      timing: 'loop',
      period: 19,
      offset: 13,
      look: { body: '#e8e2f4', accent: '#5ce0ff' },
    },
  ],
  arrival: [
    {
      id: 'arr-home',
      port: 'lowLeft',
      direction: 'inbound',
      timing: 'docking',
      period: 0,
      offset: 0,
      look: { body: '#f0e4ec', accent: '#ff6ad5' },
    },
    {
      id: 'arr-in',
      port: 'lowRight',
      direction: 'inbound',
      timing: 'loop',
      period: 21,
      offset: 5,
      look: { body: '#d8e0ec', accent: '#ffe66d' },
    },
    {
      id: 'arr-out',
      port: 'top',
      direction: 'outbound',
      timing: 'loop',
      period: 16,
      offset: 8,
      look: { body: '#d0dcec', accent: '#b388ff' },
    },
  ],
}

function StationTraffic({ variant }: { variant: Variant }) {
  return (
    <group>
      {LANES[variant].map((lane) => (
        <TrafficRunner key={lane.id} lane={lane} />
      ))}
    </group>
  )
}

/** 帰還船がプレイヤーと並走して入港する時間窓（ドック開始を 0 とした秒） */
const HOMECOMING_START = -8
const HOMECOMING_END = STARLIGHT_RUSH.dockingSec - 0.3

function TrafficRunner({ lane }: { lane: TrafficLane }) {
  const ref = useRef<Group>(null)
  const angle = PORT_ANGLES[lane.port]
  const portX = Math.cos(angle) * RING.radius
  const portY = TUNNEL.centerY + Math.sin(angle) * RING.radius
  // ポート手前で真っ直ぐ入るよう、遠方では少し外側のレーンから寄せる
  const farX = portX * 1.25
  const farY = portY + (lane.direction === 'outbound' ? 4 : -1.5)
  // ポート前面と、船が隠れる奥の位置
  const faceZ = RING.z + 1.1
  const portZ = RING.z - 0.6

  useFrame((state) => {
    const group = ref.current
    if (!group) return

    let s: number | null = null
    if (lane.timing === 'docking') {
      const tau = starlightRideRuntime.secondsFromDocking
      if (tau !== null && tau >= HOMECOMING_START && tau <= HOMECOMING_END) {
        s = (tau - HOMECOMING_START) / (HOMECOMING_END - HOMECOMING_START)
      }
    } else {
      const u = ((state.clock.elapsedTime + lane.offset) % lane.period) / lane.period
      // 周期の 78% を移動に使い、残りはポート内（非表示）
      if (u < 0.78) s = u / 0.78
    }

    if (s === null) {
      group.visible = false
      return
    }
    group.visible = true

    // 帰還: 減速しながら入港 / 出港: ポートから加速して離脱
    const travel = lane.direction === 'inbound' ? 1 - (1 - s) ** 3 : s * s
    const z =
      lane.direction === 'inbound'
        ? MathUtils.lerp(TRAFFIC_FAR_Z, portZ, travel)
        : MathUtils.lerp(portZ, TRAFFIC_FAR_Z, travel)
    // ポート付近 1/4 は直線、遠方ほど外側レーン
    const farWeight = MathUtils.smoothstep((z - portZ) / (TRAFFIC_FAR_Z - portZ), 0.25, 1)
    const x = MathUtils.lerp(portX, farX, farWeight)
    const y = MathUtils.lerp(portY, farY, farWeight) + Math.sin(state.clock.elapsedTime * 1.3 + lane.offset) * 0.08
    group.position.set(x, y, z)
    // ノーズ（-Z）を進行方向へ。出港は反転
    group.rotation.set(0, lane.direction === 'inbound' ? 0 : Math.PI, Math.sin(state.clock.elapsedTime * 0.9 + lane.offset) * 0.08)
    // ポートに入る直前・出た直後は小さく（ポート内へ吸い込まれる）
    const nearPort = MathUtils.smoothstep(z - faceZ, -0.4, 2.4)
    group.scale.setScalar(MathUtils.lerp(0.55, 1, nearPort))
  })

  return (
    <group ref={ref} visible={false}>
      <StarlightTrafficShip look={lane.look} />
    </group>
  )
}

function WaypointRing({ progress, accent = '#5ce0ff' }: { progress: number; accent?: string }) {
  const ref = useRef<Group>(null)
  const lightRef = useRef<Light>(null)
  const spinRef = useRef(0)

  useFrame((_, delta) => {
    const group = ref.current
    if (!group) return
    getRidePoint(progress, TMP)
    getRideTangent(progress, TMP_TAN)
    group.position.copy(TMP)
    group.position.y += 0.5
    group.lookAt(TMP.x + TMP_TAN.x, TMP.y + 0.5 + TMP_TAN.y, TMP.z + TMP_TAN.z)
    spinRef.current += delta * 0.35
    group.rotateZ(spinRef.current)

    const near = 1 - Math.min(1, Math.abs(starlightRideRuntime.progress - progress) * 10)
    if (lightRef.current) {
      lightRef.current.intensity = MathUtils.lerp(5, 16, near)
    }
  })

  return (
    <group ref={ref}>
      <mesh>
        <torusGeometry args={[5.2, 0.16, 10, 36]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.55}
          metalness={0.4}
          roughness={0.3}
        />
      </mesh>
      <mesh>
        <torusGeometry args={[4.2, 0.07, 8, 32]} />
        <meshStandardMaterial color="#dff8ff" emissive="#8fdfff" emissiveIntensity={0.35} />
      </mesh>
      <pointLight ref={lightRef} intensity={8} distance={16} color={accent} />
    </group>
  )
}
