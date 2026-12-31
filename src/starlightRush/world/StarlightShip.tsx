import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  AdditiveBlending,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PointLight,
  Shape,
  Vector2,
} from 'three'
import { STARLIGHT_RUSH } from '../config'
import { starlightRideRuntime } from '../ridePath'

type StarlightShipProps = {
  /** 省略時はプレイヤー船の shipLocal */
  position?: readonly [number, number, number]
  /** 僚機など少し小さく */
  scale?: number
  /** プレイヤー船: 発着の噴射・逆噴射を runtime から反映 */
  dynamic?: boolean
  /** 噴射の照り返し。停めて飾るときは切る */
  engineLight?: boolean
}

/** 噴射口（x, y, 半径）。中央の主機 + 左右のナセル */
const NOZZLES = [
  { x: -0.46, y: 0.06, r: 0.1 },
  { x: 0, y: 0.1, r: 0.13 },
  { x: 0.46, y: 0.06, r: 0.1 },
] as const
const NOZZLE_Z = 1.02

/**
 * 一人乗りのスピーダー。ノーズは -Z。
 * 平たい流線形の胴体（回転体を横に潰したもの）に、後退翼・双垂直尾翼・3 基の噴射口。
 * コックピットは開放型で、着席した Meebit が胴体から上半身を出す。
 */
export function StarlightShip({ position, scale = 1, dynamic = false, engineLight = true }: StarlightShipProps = {}) {
  const { shipLocal, seatLocal } = STARLIGHT_RUSH
  const plumeRefs = useRef<Array<Group | null>>([])
  const retroRef = useRef<Group>(null)
  const engineLightRef = useRef<PointLight>(null)

  const materials = useMemo(() => {
    const pearl = new MeshStandardMaterial({ color: '#eef3fa', metalness: 0.35, roughness: 0.28 })
    const graphite = new MeshStandardMaterial({ color: '#1f2838', metalness: 0.55, roughness: 0.35 })
    // 翼は宇宙の暗さに沈まないよう、胴体の腹より明るいガンメタル
    const wing = new MeshStandardMaterial({ color: '#56637a', metalness: 0.45, roughness: 0.32 })
    const steel = new MeshStandardMaterial({ color: '#9aa8bc', metalness: 0.7, roughness: 0.3 })
    const cyan = new MeshStandardMaterial({
      color: '#5ce0ff',
      emissive: '#5ce0ff',
      emissiveIntensity: 1.1,
      toneMapped: false,
    })
    const pink = new MeshStandardMaterial({
      color: '#ff6ad5',
      emissive: '#ff6ad5',
      emissiveIntensity: 1.1,
      toneMapped: false,
    })
    const nozzleGlow = new MeshStandardMaterial({
      color: '#ffcf8a',
      emissive: '#ff7a2a',
      emissiveIntensity: 1.8,
      toneMapped: false,
    })
    const glass = new MeshStandardMaterial({
      color: '#a8e6ff',
      emissive: '#3aa8d8',
      emissiveIntensity: 0.25,
      metalness: 0.1,
      roughness: 0.05,
      transparent: true,
      opacity: 0.42,
      side: DoubleSide,
      depthWrite: false,
    })
    const cushion = new MeshStandardMaterial({ color: '#2b3448', metalness: 0.15, roughness: 0.6 })
    const plume = new MeshBasicMaterial({
      color: '#ffb070',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
    const plumeCore = new MeshBasicMaterial({
      color: '#fff1d6',
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
    const retro = new MeshBasicMaterial({
      color: '#9fe8ff',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    })
    return { pearl, graphite, wing, steel, cyan, pink, nozzleGlow, glass, cushion, plume, plumeCore, retro }
  }, [])

  const geometries = useMemo(() => {
    // 胴体: 回転体（軸 = +Y が機首）。あとで寝かせて横に潰す
    const hullProfile = [
      [0, -1.02],
      [0.2, -1.02],
      [0.3, -0.9],
      [0.35, -0.5],
      [0.36, 0.1],
      [0.33, 0.55],
      [0.25, 0.95],
      [0.14, 1.3],
      [0.05, 1.5],
      [0, 1.56],
    ].map(([r, y]) => new Vector2(r, y))
    const hull = new LatheGeometry(hullProfile, 28)

    // 後退翼（右翼。左は鏡像）。x = 外側、y = 後方（+Z）
    const wingShape = new Shape()
    wingShape.moveTo(0.28, -0.35)
    wingShape.lineTo(1.0, 0.25)
    wingShape.lineTo(1.5, 0.58)
    wingShape.lineTo(1.52, 0.86)
    wingShape.lineTo(1.1, 0.8)
    wingShape.lineTo(0.28, 0.92)
    wingShape.closePath()
    const wing = new ExtrudeGeometry(wingShape, {
      depth: 0.035,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    })

    // 垂直尾翼（x = 後方、y = 上）
    const finShape = new Shape()
    finShape.moveTo(0, 0)
    finShape.lineTo(0.5, 0)
    finShape.lineTo(0.62, 0.42)
    finShape.lineTo(0.42, 0.44)
    finShape.closePath()
    const fin = new ExtrudeGeometry(finShape, { depth: 0.025, bevelEnabled: false })

    // 翼の前縁ライン（付け根 → 翼端）
    const leading = { from: [0.3, -0.33], to: [1.48, 0.56] }
    const dx = leading.to[0] - leading.from[0]
    const dz = leading.to[1] - leading.from[1]
    return {
      hull,
      wing,
      fin,
      leadingLength: Math.hypot(dx, dz),
      leadingAngle: Math.atan2(dz, dx),
      leadingMid: [(leading.from[0] + leading.to[0]) / 2, (leading.from[1] + leading.to[1]) / 2] as const,
    }
  }, [])

  useFrame((state) => {
    if (!dynamic) return
    const { thrust, retro } = starlightRideRuntime
    const flicker = 1 + Math.sin(state.clock.elapsedTime * 38) * 0.06
    const width = MathUtils.lerp(0.75, 1.2, Math.min(1, thrust))
    for (const plume of plumeRefs.current) {
      plume?.scale.set(width, width, (0.3 + thrust * 1.05) * flicker)
    }
    materials.plume.opacity = MathUtils.clamp(0.12 + thrust * 0.28, 0, 0.55)
    materials.plumeCore.opacity = MathUtils.clamp(0.2 + thrust * 0.35, 0, 0.75)
    materials.nozzleGlow.emissiveIntensity = 1.2 + thrust * 1.2
    if (retroRef.current) {
      retroRef.current.visible = retro > 0.02
      retroRef.current.scale.set(1, 1, (0.3 + retro * 1.1) * flicker)
    }
    materials.retro.opacity = retro * 0.75
    if (engineLightRef.current) engineLightRef.current.intensity = 4 + thrust * 7
  })

  const px = position?.[0] ?? shipLocal.x
  const py = position?.[1] ?? shipLocal.y
  const pz = position?.[2] ?? shipLocal.z
  const m = materials
  const g = geometries
  const hullY = 0.08

  return (
    <group position={[px, py, pz]} scale={scale}>
      {/* ── 胴体（平たい流線形） ── */}
      <group position={[0, hullY, 0]} scale={[1.2, 0.5, 1]}>
        <mesh geometry={g.hull} material={m.pearl} rotation={[-Math.PI / 2, 0, 0]} castShadow />
      </group>
      {/* 腹側のダークパネル（下半分を少し大きく重ねてツートンに） */}
      <group position={[0, hullY - 0.03, 0.02]} scale={[1.24, 0.42, 0.98]}>
        <mesh geometry={g.hull} material={m.graphite} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
      {/* 背のアクセントライン（機首 → コックピット前） */}
      {([-1, 1] as const).map((side) => (
        <mesh
          key={`stripe-${side}`}
          position={[side * 0.16, hullY + 0.165, -0.72]}
          rotation={[0.06, side * 0.1, 0]}
          material={side > 0 ? m.pink : m.cyan}
        >
          <boxGeometry args={[0.025, 0.012, 0.78]} />
        </mesh>
      ))}

      {/* ── キャノピー（前面だけの風防） ── */}
      <mesh
        position={[0, hullY + 0.2, -0.12]}
        rotation={[-0.35, 0, 0]}
        scale={[0.62, 0.5, 0.9]}
        material={m.glass}
      >
        <sphereGeometry args={[0.5, 24, 12, Math.PI * 1.15, Math.PI * 0.7, 0, Math.PI * 0.42]} />
      </mesh>
      {/* 風防の枠 */}
      <mesh position={[0, hullY + 0.18, 0.08]} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 0.55]} material={m.steel}>
        <torusGeometry args={[0.27, 0.018, 6, 24, Math.PI]} />
      </mesh>

      {/* ── 一人掛けシート（胴体に埋め込み） ── */}
      <group position={[seatLocal.x, seatLocal.y, seatLocal.z]}>
        <mesh position={[0, 0.14, -0.02]} material={m.cushion} castShadow>
          <boxGeometry args={[0.44, 0.08, 0.42]} />
        </mesh>
        <mesh position={[0, 0.42, 0.2]} rotation={[-0.14, 0, 0]} material={m.cushion} castShadow>
          <boxGeometry args={[0.42, 0.5, 0.07]} />
        </mesh>
        <mesh position={[0, 0.72, 0.17]} rotation={[-0.1, 0, 0]} material={m.graphite}>
          <boxGeometry args={[0.32, 0.13, 0.08]} />
        </mesh>
        {/* 背もたれ縁のライト */}
        <mesh position={[0, 0.42, 0.24]} rotation={[-0.14, 0, 0]} material={m.cyan}>
          <boxGeometry args={[0.025, 0.42, 0.01]} />
        </mesh>
        {/* シート後ろのヘッドフェアリング（胴体へ流れる） */}
        <mesh position={[0, 0.3, 0.42]} rotation={[0.5, 0, 0]} scale={[0.75, 0.55, 1.4]} material={m.pearl} castShadow>
          <sphereGeometry args={[0.24, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>

      {/* ── 後退翼 ── */}
      {([-1, 1] as const).map((side) => (
        <group key={`wing-${side}`} position={[0, hullY - 0.01, 0]} scale={[side, 1, 1]} rotation={[0, 0, side * -0.06]}>
          <mesh geometry={g.wing} material={m.wing} rotation={[Math.PI / 2, 0, 0]} castShadow />
          {/* 前縁の発光ライン */}
          <mesh
            position={[g.leadingMid[0], 0.01, g.leadingMid[1]]}
            rotation={[0, -g.leadingAngle, 0]}
            material={side > 0 ? m.pink : m.cyan}
          >
            <boxGeometry args={[g.leadingLength, 0.02, 0.03]} />
          </mesh>
          {/* 翼端灯 */}
          <mesh position={[1.52, 0.0, 0.72]} material={side > 0 ? m.pink : m.cyan}>
            <sphereGeometry args={[0.045, 10, 10]} />
          </mesh>
        </group>
      ))}

      {/* ── 双垂直尾翼（外側へ少し開く） ── */}
      {([-1, 1] as const).map((side) => (
        <group key={`fin-${side}`} position={[side * 0.3, hullY + 0.08, 0.44]} rotation={[0, 0, side * -0.28]}>
          <group rotation={[0, -Math.PI / 2, 0]}>
            <mesh geometry={g.fin} material={m.pearl} castShadow />
            <mesh position={[0.52, 0.43, 0.012]} material={side > 0 ? m.pink : m.cyan}>
              <boxGeometry args={[0.2, 0.02, 0.035]} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ── エンジン（中央の主機 + 左右のナセル） ── */}
      {NOZZLES.map((nozzle, i) => (
        <group key={`engine-${i}`} position={[nozzle.x, hullY + nozzle.y - 0.06, 0]}>
          {nozzle.x !== 0 ? (
            <mesh position={[0, 0, 0.62]} rotation={[Math.PI / 2, 0, 0]} material={m.steel} castShadow>
              <cylinderGeometry args={[nozzle.r * 1.05, nozzle.r * 1.25, 0.7, 14]} />
            </mesh>
          ) : null}
          {/* 噴射口のリング */}
          <mesh position={[0, 0, NOZZLE_Z - 0.04]} material={m.graphite}>
            <torusGeometry args={[nozzle.r, nozzle.r * 0.28, 8, 18]} />
          </mesh>
          <mesh position={[0, 0, NOZZLE_Z - 0.06]} material={m.nozzleGlow}>
            <circleGeometry args={[nozzle.r * 0.95, 18]} />
          </mesh>
        </group>
      ))}

      {/* 噴射プルーム（+Z 後方へ伸びる） */}
      {NOZZLES.map((nozzle, i) => (
        <group
          key={`plume-${i}`}
          ref={(el) => {
            plumeRefs.current[i] = el
          }}
          position={[nozzle.x, hullY + nozzle.y - 0.06, NOZZLE_Z]}
          scale={[1, 1, dynamic ? 0.6 : 0.9]}
        >
          <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={m.plume}>
            <coneGeometry args={[nozzle.r * 0.85, 0.6, 12, 1, true]} />
          </mesh>
          <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]} material={m.plumeCore}>
            <coneGeometry args={[nozzle.r * 0.45, 0.32, 10, 1, true]} />
          </mesh>
        </group>
      ))}

      {dynamic ? (
        // 逆噴射（機首脇から前方 -Z へ）
        <group ref={retroRef} position={[0, hullY, -0.9]} visible={false}>
          {([-1, 1] as const).map((side) => (
            <mesh
              key={`retro-${side}`}
              position={[side * 0.36, 0, -0.18]}
              rotation={[-Math.PI / 2, 0, 0]}
              material={m.retro}
            >
              <coneGeometry args={[0.06, 0.36, 8, 1, true]} />
            </mesh>
          ))}
        </group>
      ) : null}

      {/* 腹下のホバーライト */}
      <mesh position={[0, hullY - 0.17, -0.1]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 2.6, 1]} material={m.cyan}>
        <circleGeometry args={[0.09, 16]} />
      </mesh>
      {engineLight ? (
        <pointLight ref={engineLightRef} position={[0, 0.14, 1.25]} intensity={8} distance={6.5} color="#ff8a40" />
      ) : null}
    </group>
  )
}
