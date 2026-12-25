import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import {
  CircleGeometry,
  CylinderGeometry,
  MeshStandardMaterial,
  RingGeometry,
  BoxGeometry,
  TorusGeometry,
  Vector3,
  type Group,
  type Mesh,
  type BufferGeometry,
  Quaternion,
  SphereGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { ParkZoneId } from '../parkZones'
import { useTopStore } from '../topStore'
import {
  BALLOON_COLORS,
  BRAND_LINEUP,
  DRINKS,
  drinkInk,
  getTodaysBalloonColors,
  getTreatSpots,
  type BalloonColorId,
  type DrinkId,
} from './treatConfig'
import { getLocale } from '../../i18n/locale'
import {
  getBalloonLogoTexture,
  getBrandBalloonTexture,
  getCanLabelTexture,
  getGlyphCanTexture,
  getGlyphSignTexture,
  getPunkCanTexture,
  getPunkSignTexture,
  getSnoutzCanTexture,
  getSnoutzMonogramCanTexture,
  getSnoutzSignTexture,
  getStylizedCanTexture,
  getStylizedSignTexture,
  getVendingFlavorTexture,
  getVendingSignTexture,
} from './treatTextures'

/** 缶の寸法（底が原点） */
export const CAN_RADIUS = 0.042
export const CAN_HEIGHT = 0.13
/**
 * 手に持つ缶の大きさ。ポップコーンカップ（直径 0.15〜0.2・高さ 0.2＋山盛り）とほぼ同じにして、
 * 手への置き方もカップと同じにする（直径約 0.16・高さ約 0.25）
 */
export const HAND_CAN_SCALE = 1.9

/** ドリンクの缶（ブランドごとのデザイン）。底が原点 */
/**
 * 缶の上（首のすぼまり・巻き締めの縁・へこんだ蓋・飲み口・プルタブ・リベット）と底。
 * 缶はたくさん並ぶので、形と材質はすべての缶で共有する（原点 = 缶の底、正面 = +Z）。
 */
const R = CAN_RADIUS
const H = CAN_HEIGHT
const CAN_PARTS = {
  neck: new CylinderGeometry(R * 0.84, R, H * 0.07, 20, 1, true),
  rim: new TorusGeometry(R * 0.82, R * 0.055, 6, 24),
  lid: new CircleGeometry(R * 0.8, 24),
  /** 飲み口（押し込む部分）のまわりの刻み線 */
  score: new RingGeometry(R * 0.21, R * 0.27, 20),
  opening: new CircleGeometry(R * 0.21, 20),
  rivet: new CylinderGeometry(R * 0.09, R * 0.1, R * 0.07, 12),
  /** プルタブ：指をかける輪と、リベットから飲み口へのびる鼻先 */
  tabRing: new TorusGeometry(R * 0.15, R * 0.05, 6, 18),
  tabNose: new BoxGeometry(R * 0.24, R * 0.04, R * 0.34),
  bottom: new CylinderGeometry(R, R * 0.8, H * 0.07, 20, 1, true),
  /** 底の内側のくぼみ（下から見えたとき用） */
  dome: new CircleGeometry(R * 0.8, 20),
}
CAN_PARTS.lid.rotateX(-Math.PI / 2)
CAN_PARTS.score.rotateX(-Math.PI / 2)
CAN_PARTS.opening.rotateX(-Math.PI / 2)
CAN_PARTS.tabRing.rotateX(Math.PI / 2)
CAN_PARTS.tabRing.scale(1, 1, 0.5)
CAN_PARTS.rim.rotateX(Math.PI / 2)
CAN_PARTS.dome.rotateX(Math.PI / 2)
const CAN_MATS = {
  aluminum: new MeshStandardMaterial({ color: '#cdd0d6', roughness: 0.26, metalness: 0.9 }),
  lid: new MeshStandardMaterial({ color: '#b9bdc4', roughness: 0.34, metalness: 0.85 }),
  score: new MeshStandardMaterial({ color: '#5d626b', roughness: 0.5, metalness: 0.6 }),
  opening: new MeshStandardMaterial({ color: '#8a8f98', roughness: 0.42, metalness: 0.75 }),
  tab: new MeshStandardMaterial({ color: '#eef0f3', roughness: 0.18, metalness: 0.75 }),
  bottom: new MeshStandardMaterial({ color: '#aeb2ba', roughness: 0.3, metalness: 0.85 }),
}

function CanTopAndBottom() {
  const lidY = H * 0.992
  return (
    <>
      {/* 首のすぼまりと、巻き締めの縁 */}
      <mesh geometry={CAN_PARTS.neck} material={CAN_MATS.aluminum} position={[0, H * 0.965, 0]} />
      <mesh geometry={CAN_PARTS.rim} material={CAN_MATS.aluminum} position={[0, H * 1.0, 0]} />
      {/* 縁より少しへこんだ蓋 */}
      <mesh geometry={CAN_PARTS.lid} material={CAN_MATS.lid} position={[0, lidY, 0]} />
      {/* 飲み口（正面寄り）と刻み線 */}
      <mesh geometry={CAN_PARTS.opening} material={CAN_MATS.opening} position={[0, lidY + 0.0004, R * 0.42]} scale={[1.15, 1, 0.85]} />
      <mesh geometry={CAN_PARTS.score} material={CAN_MATS.score} position={[0, lidY + 0.0006, R * 0.42]} scale={[1.15, 1, 0.85]} />
      {/* リベットとプルタブ（輪は奥、鼻先は飲み口の上） */}
      <mesh geometry={CAN_PARTS.rivet} material={CAN_MATS.tab} position={[0, lidY + R * 0.025, 0]} />
      <mesh geometry={CAN_PARTS.tabNose} material={CAN_MATS.tab} position={[0, lidY + R * 0.06, R * 0.12]} />
      <mesh geometry={CAN_PARTS.tabRing} material={CAN_MATS.tab} position={[0, lidY + R * 0.06, -R * 0.2]} scale={[1, 1, 1.3]} />
      {/* 底のすぼまりと、くぼみ */}
      <mesh geometry={CAN_PARTS.bottom} material={CAN_MATS.bottom} position={[0, H * 0.035, 0]} />
      <mesh geometry={CAN_PARTS.dome} material={CAN_MATS.score} position={[0, H * 0.004, 0]} />
    </>
  )
}

/** 缶に巻くラベル（ブランドごとのデザイン） */
export function getDrinkLabelTexture(drink: DrinkId) {
  const info = DRINKS[drink]
  return (
    info.brand === 'punk'
      ? getPunkCanTexture(info.can, info.accent)
      : info.brand === 'glyph'
      ? getGlyphCanTexture(info.can, info.accent)
      : info.pattern === 'monogram'
      ? getSnoutzMonogramCanTexture(info.can, info.accent)
      : info.brand === 'snoutz'
      ? getSnoutzCanTexture(info.can, info.accent)
      : info.brand === 'stylized'
        ? getStylizedCanTexture(info.can, info.accent)
        : getCanLabelTexture(info.can, info.accent)
  )
}

export function DrinkCan({
  drink,
  scale = 1,
  centered = false,
}: {
  drink: DrinkId
  scale?: number
  /** 原点を缶の真ん中にする（手に持つとき。傾けても手の中で回る） */
  centered?: boolean
}) {
  const label = getDrinkLabelTexture(drink)
  return (
    <group scale={scale} position={[0, centered ? (-CAN_HEIGHT * scale) / 2 : 0, 0]}>
      {/* ラベルのロゴ（テクスチャの 1/4 と 3/4）が正面（+Z）と背面に来るように回す */}
      <mesh position={[0, CAN_HEIGHT / 2, 0]} rotation={[0, -Math.PI / 2, 0]} castShadow>
        <cylinderGeometry args={[CAN_RADIUS, CAN_RADIUS, CAN_HEIGHT * 0.86, 18, 1, true]} />
        <meshStandardMaterial map={label} roughness={0.32} metalness={0.35} />
      </mesh>
      <CanTopAndBottom />
    </group>
  )
}

/** ブランドごとの自販機の見た目（筐体・台座の色） */
const MACHINE_LOOK = {
  meebits: { body: '#ecebe6', base: '#5b5f66' },
  snoutz: { body: '#f4f2ee', base: '#ee5a24' },
  stylized: { body: '#d9dcf6', base: '#3a2fb0' },
  punk: { body: '#c4dcbc', base: '#262833' },
  glyph: { body: '#f2f2f6', base: '#24263c' },
} as const

/**
 * Meebits ドリンク自販機（正面 = +Z）。白い筐体に、上の看板と見本の缶、取り出し口だけ。
 * 側面には飾りを付けない（パークの建物と同じ落ち着いた見た目）。
 */
export function VendingMachine({ zoneId }: { zoneId: ParkZoneId }) {
  const { vending, drink, menu } = getTreatSpots(zoneId)
  const timeOfDay = useTopStore((state) => state.timeOfDay)
  return (
    <group position={vending}>
      <VendingMachineModel drink={drink} menu={menu} night={timeOfDay === 'night' || timeOfDay === 'evening'} />
    </group>
  )
}

/** 自販機の本体（原点 = 床の中心）。施設の中の売店でも使う */
export function VendingMachineModel({
  drink,
  menu,
  night,
}: {
  drink: DrinkId
  /** 選べる味（先頭 = drink） */
  menu: readonly DrinkId[]
  /** 看板・見本を光らせる */
  night: boolean
}) {
  const info = DRINKS[drink]
  const look = info.pattern === 'monogram' ? { body: '#f4f3f8', base: info.accent } : MACHINE_LOOK[info.brand]
  const sign =
    info.brand === 'punk'
      ? getPunkSignTexture(info.accent, info.can)
      : info.brand === 'glyph'
      ? getGlyphSignTexture(info.accent, info.can)
      : info.brand === 'snoutz'
      ? getSnoutzSignTexture(info.accent, info.can)
      : info.brand === 'stylized'
        ? getStylizedSignTexture(info.accent, info.can)
        : getVendingSignTexture(info.can, info.accent)
  const ink = drinkInk(drink)
  const ja = getLocale() === 'ja'
  // 選べる自販機は「3 種類から選べる」、1 種類の自販機は味の名前
  const flavorLabel = getVendingFlavorTexture(
    menu.length > 1 ? (ja ? `${menu.length} 種類から選べる` : `Pick from ${menu.length}`) : info.label[ja ? 'ja' : 'en'],
    ink,
  )
  // 1 段目はそのエリアの味、2 段目は同じブランドのほかの味（1 種類だけのブランドは 2 段とも同じ）。
  // 選べる自販機は、選べる味を順に並べる
  const display = useMemo(() => {
    if (menu.length > 1) {
      const row = (offset: number) => [0, 1, 2, 3].map((i) => menu[(i + offset) % menu.length]!)
      return [row(0), row(1)] as DrinkId[][]
    }
    const lineup = BRAND_LINEUP[info.brand]
    const others = lineup.filter((id) => id !== drink)
    const second =
      others.length >= 4
        ? others.slice(0, 4)
        : others.length > 0
          ? [others[0]!, others[0]!, others[0]!, others[0]!]
          : [drink, drink, drink, drink]
    return [[drink, drink, drink, drink], second] as DrinkId[][]
  }, [drink, info.brand, menu])

  return (
    <group>
      {/* 筐体 */}
      <mesh position={[0, 0.94, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.0, 1.84, 0.74]} />
        <meshStandardMaterial color={look.body} roughness={0.55} metalness={0.15} />
      </mesh>
      {/* 台座 */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[1.04, 0.06, 0.78]} />
        <meshStandardMaterial color={look.base} roughness={0.8} />
      </mesh>
      {/* 看板 */}
      <mesh position={[0, 1.66, 0.371]}>
        <planeGeometry args={[0.9, 0.34]} />
        <meshStandardMaterial
          map={sign}
          emissiveMap={sign}
          emissive="#ffffff"
          emissiveIntensity={night ? 0.55 : 0.12}
          roughness={0.5}
        />
      </mesh>
      {/* 見本のショーケース */}
      <mesh position={[0, 1.13, 0.36]}>
        <boxGeometry args={[0.86, 0.6, 0.03]} />
        <meshStandardMaterial
          color="#1d2430"
          emissive="#cfe6ff"
          emissiveIntensity={night ? 0.32 : 0.06}
          roughness={0.2}
          metalness={0.1}
        />
      </mesh>
      {display.map((row, r) =>
        row.map((id, c) => (
          <group key={`${r}-${c}`} position={[-0.3 + c * 0.2, 1.22 - r * 0.27, 0.39]}>
            <DrinkCan drink={id} scale={1.1} />
          </group>
        )),
      )}
      {/* ボタン列（光る小さな四角） */}
      {[0, 1, 2, 3].map((c) => (
        <mesh key={c} position={[-0.3 + c * 0.2, 0.76, 0.374]}>
          <boxGeometry args={[0.1, 0.045, 0.02]} />
          <meshStandardMaterial
            color={c === 0 ? ink : '#d8dbe0'}
            emissive={c === 0 ? ink : '#9fb4c8'}
            emissiveIntensity={night ? 0.7 : 0.2}
          />
        </mesh>
      ))}
      {/* 硬貨口 */}
      <mesh position={[0.3, 0.6, 0.374]}>
        <boxGeometry args={[0.16, 0.16, 0.02]} />
        <meshStandardMaterial color="#c7cad0" metalness={0.6} roughness={0.35} />
      </mesh>
      {/* 味の名前（取り出し口の上） */}
      <mesh position={[0, 0.455, 0.372]}>
        <planeGeometry args={[0.76, 0.15]} />
        <meshStandardMaterial
          map={flavorLabel}
          emissiveMap={flavorLabel}
          emissive="#ffffff"
          emissiveIntensity={night ? 0.35 : 0.08}
          roughness={0.6}
        />
      </mesh>
      {/* 取り出し口 */}
      <mesh position={[0, 0.26, 0.36]}>
        <boxGeometry args={[0.7, 0.2, 0.04]} />
        <meshStandardMaterial color="#2a2e35" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.3, 0.385]}>
        <boxGeometry args={[0.66, 0.1, 0.012]} />
        <meshStandardMaterial color="#454b55" roughness={0.4} metalness={0.4} transparent opacity={0.85} />
      </mesh>
    </group>
  )
}

/** 自販機の右のリサイクルボックス（缶用・丸い投入口） */
export function RecycleBin({ zoneId }: { zoneId: ParkZoneId }) {
  const { recycle } = getTreatSpots(zoneId)
  return (
    <group position={recycle}>
      <mesh position={[0, 0.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.8, 0.42]} />
        <meshStandardMaterial color="#3f7f8c" roughness={0.6} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0.81, 0]}>
        <boxGeometry args={[0.5, 0.04, 0.46]} />
        <meshStandardMaterial color="#2f6470" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.834, 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.085, 20]} />
        <meshStandardMaterial color="#0d1418" roughness={0.9} />
      </mesh>
      {/* 正面の白い缶マーク */}
      <mesh position={[0, 0.5, 0.212]}>
        <planeGeometry args={[0.1, 0.17]} />
        <meshStandardMaterial color="#eef4f2" roughness={0.6} />
      </mesh>
    </group>
  )
}

const UP = new Vector3(0, 1, 0)
const stringDir = new Vector3()
const standSpin = new Quaternion()

let balloonGeometry: BufferGeometry | null = null

/**
 * 風船の形（全色で共用）: 上は丸く、下は結び目へすぼまるしずく型。結び目と口も同じ形に含める。
 * ロゴの貼り方は球のまま（結び目は絵の無地の所を使う）。
 */
function getBalloonGeometry() {
  if (balloonGeometry) return balloonGeometry
  const r = 0.21
  const skin = new SphereGeometry(r, 24, 18)
  const pos = skin.getAttribute('position')
  for (let i = 0; i < pos.count; i += 1) {
    const h = pos.getY(i) / r
    // 赤道より下だけ、下へ行くほど細く・長く
    const low = Math.max(0, -h)
    const slim = 1 - 0.2 * low * low
    pos.setXYZ(i, pos.getX(i) * slim, pos.getY(i) * (1.12 + 0.14 * low * low), pos.getZ(i) * slim)
  }
  skin.translate(0, r * 1.3, 0)
  skin.computeVertexNormals()
  // 絵の継ぎ目（同じ位置に 2 点ある列）で陰影が割れないよう、法線をそろえる
  const normal = skin.getAttribute('normal')
  for (let row = 0; row <= 18; row += 1) {
    const a = row * 25
    const b = a + 24
    const n = new Vector3(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
  }
  const knot = new CylinderGeometry(r * 0.05, r * 0.1, r * 0.14, 8).translate(0, r * 0.02, 0)
  const lip = new CylinderGeometry(r * 0.13, r * 0.15, r * 0.05, 10).translate(0, -r * 0.06, 0)
  for (const part of [knot, lip]) {
    const uv = part.getAttribute('uv')
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, 0.5, 0.02)
  }
  const merged = mergeGeometries([skin, knot, lip])
  balloonGeometry = merged
  return merged
}

/** 風船 1 個（底の結び目が原点、上へふくらむ） */
export function BalloonMesh({ colorId, size = 1 }: { colorId: BalloonColorId; size?: number }) {
  const color = BALLOON_COLORS[colorId].color
  // どの色にもロゴ。明るい色（黄・白）は黒いロゴ、ほかは白いロゴ
  const light = colorId === 'yellow' || colorId === 'white'
  const map =
    colorId === 'snoutz' ||
    colorId === 'snoutzMonogram' ||
    colorId === 'stylized' ||
    colorId === 'punk' ||
    colorId === 'glyph'
      ? getBrandBalloonTexture(colorId, color)
      : getBalloonLogoTexture(color, light ? '#26282d' : '#fbf8f2')
  return (
    <mesh geometry={getBalloonGeometry()} scale={size} castShadow>
      <meshStandardMaterial
        map={map}
        roughness={0.3}
        metalness={0}
        emissive={color}
        emissiveIntensity={0.07}
      />
    </mesh>
  )
}

/** 風船スタンド: 重しの台に今日の 4 色が結んであり、ゆらゆら揺れる */
export function BalloonStand({ zoneId }: { zoneId: ParkZoneId }) {
  const { balloon } = getTreatSpots(zoneId)
  const colors = useMemo(() => getTodaysBalloonColors(zoneId), [zoneId])
  const groupRefs = useRef<(Group | null)[]>([])
  const stringRefs = useRef<(Mesh | null)[]>([])
  const tops = useMemo(
    () =>
      colors.map((_, i) => {
        const a = (i / colors.length) * Math.PI * 2 + 0.4
        return { x: Math.cos(a) * 0.36, z: Math.sin(a) * 0.3, y: 2.35 + (i % 2) * 0.32 }
      }),
    [colors],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    tops.forEach((top, i) => {
      const g = groupRefs.current[i]
      const s = stringRefs.current[i]
      if (!g || !s) return
      const sx = top.x + Math.sin(t * 0.8 + i * 1.7) * 0.06
      const sz = top.z + Math.cos(t * 0.65 + i * 2.3) * 0.05
      const sy = top.y + Math.sin(t * 1.1 + i) * 0.03
      g.position.set(sx, sy, sz)
      // 台の結び目（高さ 1.0）から風船まで
      const dx = sx
      const dy = sy - 1.0
      const dz = sz
      const len = Math.hypot(dx, dy, dz)
      s.position.set(dx / 2, 1.0 + dy / 2, dz / 2)
      s.scale.set(1, len, 1)
      s.quaternion.setFromUnitVectors(UP, stringDir.set(dx, dy, dz).normalize())
      // 風船はひもの向きに傾き、ねじれてゆっくり行き来する
      g.quaternion.copy(s.quaternion).multiply(standSpin.setFromAxisAngle(UP, i * 1.6 + Math.sin(t * 0.35 + i * 2) * 0.7))
    })
  })

  return (
    <group position={balloon}>
      {/* 重しの台＋ポール */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.3, 0.36, 0.24, 16]} />
        <meshStandardMaterial color="#7a5a3e" roughness={0.8} />
      </mesh>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.04, 0.82, 8]} />
        <meshStandardMaterial color="#e9e3d6" roughness={0.6} />
      </mesh>
      <mesh position={[0, 1.02, 0]}>
        <sphereGeometry args={[0.06, 10, 8]} />
        <meshStandardMaterial color="#e9e3d6" roughness={0.6} />
      </mesh>
      {colors.map((colorId, i) => (
        <group key={colorId}>
          <mesh ref={(el) => void (stringRefs.current[i] = el)}>
            <cylinderGeometry args={[0.004, 0.004, 1, 4]} />
            <meshStandardMaterial color="#f4f1ea" roughness={0.9} />
          </mesh>
          <group ref={(el) => void (groupRefs.current[i] = el)}>
            <BalloonMesh colorId={colorId} size={1.15} />
          </group>
        </group>
      ))}
    </group>
  )
}
