import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CylinderGeometry, type InstancedMesh, Matrix4 } from 'three'
import { CAN_HEIGHT, CAN_RADIUS, getDrinkLabelTexture } from '../top/treats/TreatProps'
import type { DrinkId } from '../top/treats/treatConfig'
import { Text } from '../world/WorldText'
import { mergeStatic, staticBox } from '../world/staticGeometry'
import type { BarStyle } from './concessionConfig'

const COLORS: Record<BarStyle, { body: string; panel: string; dark: string; wood: string }> = {
  neon: { body: '#2c1a38', panel: '#3b2549', dark: '#1a0f22', wood: '#7a5138' },
  calm: { body: '#33241c', panel: '#402d22', dark: '#17120f', wood: '#6b4630' },
}

const SHELF_Z = -0.73
const COUNTER_TOP_Y = 1.07
/** 缶を並べる 2 段の高さ（台の上・棚板の上） */
const ROW_YS = [1.01, 1.395] as const
const CAN_SCALE = 1.7
/** 缶どうしの間隔の下限。棚の長さと味の数から、同じ缶を何本ずつ並べるかを決める */
const MIN_CAN_PITCH = 0.25

function buildBarGeometry(halfX: number, style: BarStyle) {
  const { body: BODY, panel: PANEL, dark: DARK, wood: WOOD } = COLORS[style]
  const LENGTH = halfX * 2
  const panelCount = Math.floor((LENGTH - 0.2) / 1.03)
  const panels = Array.from({ length: panelCount }, (_, i) =>
    staticBox([0.92, 0.62, 0.03], [(i - (panelCount - 1) / 2) * 1.03, 0.52, 0.89], PANEL),
  )
  return mergeStatic([
    // 奥の棚: 下の戸棚・天板・背板・棚板・両端の柱
    staticBox([LENGTH, 0.96, 0.36], [0, 0.48, SHELF_Z], BODY),
    staticBox([LENGTH, 0.05, 0.39], [0, 0.985, -0.725], WOOD),
    staticBox([LENGTH - 0.02, 0.76, 0.04], [0, 1.39, -0.895], DARK),
    staticBox([LENGTH - 0.18, 0.035, 0.26], [0, 1.3775, -0.745], WOOD),
    staticBox([0.09, 0.78, 0.3], [-(halfX - 0.045), 1.4, -0.765], BODY),
    staticBox([0.09, 0.78, 0.3], [halfX - 0.045, 1.4, -0.765], BODY),
    // 手前のカウンター: 胴・足元・正面の羽目板・木の天板
    staticBox([LENGTH - 0.1, 0.92, 0.48], [0, 0.54, 0.64], BODY),
    staticBox([LENGTH - 0.2, 0.08, 0.4], [0, 0.04, 0.62], DARK),
    ...panels,
    staticBox([LENGTH, 0.07, 0.64], [0, COUNTER_TOP_Y - 0.035, 0.605], WOOD),
  ])
}

/** 棚の缶。味ごとに 1 回、缶の上下の金属はまとめて 1 回で描く */
function ShelfCans({ menu, length }: { menu: readonly DrinkId[]; length: number }) {
  const matrices = useMemo(() => {
    const cansPerDrink = Math.max(1, Math.floor((length - 0.36) / (MIN_CAN_PITCH * menu.length)))
    const perRow = menu.length * cansPerDrink
    const pitch = (length - 0.36) / perRow
    return menu.map((_, d) =>
      ROW_YS.flatMap((y, row) =>
        Array.from({ length: cansPerDrink }, (_, k) => {
          // 2 段目は並びをずらす（5 種のときはずれず、真ん中の味が上下とも中央に来る）
          const slot = ((d + row * 5) % menu.length) * cansPerDrink + k
          return new Matrix4().makeTranslation((slot + 0.5 - perRow / 2) * pitch, y, SHELF_Z)
        }),
      ),
    )
  }, [menu, length])
  const all = useMemo(() => matrices.flat(), [matrices])
  const geometries = useMemo(() => {
    const radius = CAN_RADIUS * CAN_SCALE
    const height = CAN_HEIGHT * CAN_SCALE
    // ラベルのロゴが正面（+Z）に来る向き（DrinkCan と同じ）
    const label = new CylinderGeometry(radius, radius, height * 0.86, 14, 1, true)
    label.rotateY(-Math.PI / 2)
    label.translate(0, height / 2, 0)
    const metal = new CylinderGeometry(radius * 0.86, radius * 0.86, height, 14)
    metal.translate(0, height / 2, 0)
    return { label, metal }
  }, [])
  useEffect(
    () => () => {
      geometries.label.dispose()
      geometries.metal.dispose()
    },
    [geometries],
  )

  return (
    <>
      {menu.map((id, i) => (
        <Instances key={id} matrices={matrices[i]!} geometry={geometries.label}>
          <meshStandardMaterial
            map={getDrinkLabelTexture(id)}
            emissiveMap={getDrinkLabelTexture(id)}
            emissive="#ffffff"
            emissiveIntensity={0.22}
            roughness={0.4}
          />
        </Instances>
      ))}
      <Instances matrices={all} geometry={geometries.metal}>
        <meshStandardMaterial color="#c4c8cf" roughness={0.35} metalness={0.5} />
      </Instances>
    </>
  )
}

function Instances({
  matrices,
  geometry,
  children,
}: {
  matrices: Matrix4[]
  geometry: CylinderGeometry
  children: React.ReactNode
}) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [matrices])
  return (
    <instancedMesh ref={ref} args={[geometry, undefined, matrices.length]}>
      {children}
    </instancedMesh>
  )
}

type BarCounterProps = { menu: readonly DrinkId[]; halfX: number; style: BarStyle; accent?: string }

/** バーカウンター（正面 = +Z）。奥の棚に選べるドリンクが並ぶ */
export function BarCounter({ menu, halfX, style, accent = '#e85cff' }: BarCounterProps) {
  const geometry = useMemo(() => buildBarGeometry(halfX, style), [halfX, style])
  useEffect(() => () => geometry.dispose(), [geometry])
  const length = halfX * 2
  const neon = style === 'neon'

  return (
    <group>
      <mesh geometry={geometry} receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.55} metalness={0.1} />
      </mesh>
      {/* 棚の上の細い明かり */}
      <mesh position={[0, 1.755, -0.85]}>
        <boxGeometry args={[length - 0.24, 0.025, 0.05]} />
        <meshStandardMaterial color="#ffc46a" emissive="#ffc46a" emissiveIntensity={neon ? 0.9 : 0.4} />
      </mesh>
      <ShelfCans menu={menu} length={length} />
      {/* 天板の下の光る線と看板は、クラブだけ */}
      {neon ? (
        <>
          <mesh position={[0, 0.965, 0.9]}>
            <boxGeometry args={[length - 0.2, 0.025, 0.03]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.9} />
          </mesh>
          <Text
            position={[0, 0.52, 0.915]}
            fontSize={0.34}
            color="#ffc46a"
            anchorX="center"
            anchorY="middle"
            letterSpacing={0.22}
          >
            BAR
          </Text>
        </>
      ) : null}
    </group>
  )
}
