/**
 * 施設の中の売店（バーカウンター・自販機・ポップコーンワゴン）の配置。
 * Hip Hop Club・Jazz Bar と、スクリーン客席の 3 施設（Cinema / Learn Art / Podcast）は部屋の寸法が同じ。
 * 座標は「売り口 = ローカル +Z」。左の壁ぎわは rotationY = +90°、右の壁ぎわは -90°。
 */
import type { DrinkId } from '../top/treats/treatConfig'
import type { PopcornFlavorId } from '../world/popcorn/popcornFlavors'

export type ConcessionVenue = 'hiphop' | 'jazzBar' | 'cinema' | 'learnArt' | 'podcast'

/** 当たり判定の箱（ローカル。中心と半分の大きさ） */
type LocalBox = { x: number; z: number; halfX: number; halfZ: number }

type StandBase = {
  id: string
  x: number
  z: number
  rotationY: number
  boxes: readonly LocalBox[]
  /** 箱の表面からこの距離まで近づくと使える（プレイヤーの半径 0.42 を含む。客席の「座る」とは重ならない範囲） */
  reach: number
}

export type VendingStand = StandBase & { kind: 'vending'; menu: readonly DrinkId[] }
/** neon = クラブの光るカウンター、calm = 光を抑えた木のカウンター */
export type BarStyle = 'neon' | 'calm'
export type BarStand = StandBase & { kind: 'bar'; menu: readonly DrinkId[]; halfX: number; style: BarStyle }
export type PopcornCounter = StandBase & { kind: 'popcorn'; flavor: PopcornFlavorId }
export type ConcessionStand = BarStand | VendingStand | PopcornCounter

/** 壁の内側の面（部屋の半幅 11.5 − 壁の厚みの半分 0.2） */
const WALL_X = 11.3
const FACE_RIGHT = Math.PI / 2
const FACE_LEFT = -Math.PI / 2

/** バーカウンターの大きさ（奥 = 棚、手前 = カウンター、あいだに店員） */
export const BAR = { halfZ: 0.925, bartenderZ: -0.12 } as const
/** ワゴンの横（部屋の入口側 = 近づくプレイヤーから見える側）に立つ店員 */
export const POPCORN_ATTENDANT = { x: 1.35, z: 0.05 } as const

/** クラブのバーは Meebits のドリンクだけ（ブランドものは Jazz Bar に置く） */
const BAR_MENU: readonly DrinkId[] = [
  'cola',
  'ramune',
  'peach',
  'mango',
  'grape',
  'matcha',
  'cocoa',
]

/** Jazz Bar はブランドのドリンクだけ。Glyph が棚の真ん中に来る並び */
const JAZZ_BAR_MENU: readonly DrinkId[] = [
  'snoutzOrange',
  'snoutzMonogram',
  'glyphBlue',
  'stylizedSunset',
  'punkLime',
]

function vending(menu: readonly DrinkId[]): VendingStand {
  return {
    id: 'vending',
    kind: 'vending',
    menu,
    x: -(WALL_X - 0.42),
    z: 6,
    rotationY: FACE_RIGHT,
    boxes: [{ x: 0, z: 0, halfX: 0.55, halfZ: 0.42 }],
    // 通路の真ん中（x = ±9.2）からも使えるように
    reach: 1.6,
  }
}

function bar(style: BarStyle, menu: readonly DrinkId[], halfX: number, z: number, reach: number): BarStand {
  return {
    id: 'bar',
    kind: 'bar',
    style,
    menu,
    halfX,
    x: -(WALL_X - BAR.halfZ - 0.01),
    z,
    rotationY: FACE_RIGHT,
    boxes: [{ x: 0, z: 0, halfX, halfZ: BAR.halfZ }],
    reach,
  }
}

function popcorn(flavor: PopcornFlavorId, z: number): PopcornCounter {
  return {
    id: 'popcorn',
    kind: 'popcorn',
    flavor,
    x: WALL_X - 0.62,
    z,
    rotationY: FACE_LEFT,
    boxes: [
      { x: 0, z: 0, halfX: 0.98, halfZ: 0.6 },
      { ...POPCORN_ATTENDANT, halfX: 0.3, halfZ: 0.3 },
    ],
    reach: 1.3,
  }
}

export const CONCESSIONS: Record<ConcessionVenue, readonly ConcessionStand[]> = {
  hiphop: [
    bar('neon', BAR_MENU, 3.2, 3.6, 1.3),
    popcorn('strawberry', 3.6),
  ],
  // 丸椅子の「座る」（椅子から 0.85）と重ならないよう、届く距離は短め
  jazzBar: [bar('calm', JAZZ_BAR_MENU, 1.9, 2.4, 1)],
  cinema: [vending(['cola', 'ramune', 'peach', 'mango']), popcorn('salt', 6)],
  learnArt: [vending(['grape', 'peach', 'ramune', 'matcha']), popcorn('cottonCandy', 6)],
  podcast: [vending(['cocoa', 'cola', 'matcha', 'grape']), popcorn('caramel', 6)],
}

export type WorldBox = { minX: number; maxX: number; minZ: number; maxZ: number }

function toWorldBox(stand: ConcessionStand, box: LocalBox): WorldBox {
  const cos = Math.round(Math.cos(stand.rotationY))
  const sin = Math.round(Math.sin(stand.rotationY))
  const x = stand.x + box.x * cos + box.z * sin
  const z = stand.z - box.x * sin + box.z * cos
  const halfX = Math.abs(box.halfX * cos) + Math.abs(box.halfZ * sin)
  const halfZ = Math.abs(box.halfX * sin) + Math.abs(box.halfZ * cos)
  return { minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ }
}

/** 各施設の当たり判定に足す箱 */
export function getConcessionObstacles(venue: ConcessionVenue): WorldBox[] {
  return CONCESSIONS[venue].flatMap((stand) => stand.boxes.map((box) => toWorldBox(stand, box)))
}

export function findConcession(venue: ConcessionVenue, x: number, z: number): ConcessionStand | null {
  for (const stand of CONCESSIONS[venue]) {
    for (const local of stand.boxes) {
      const box = toWorldBox(stand, local)
      const dx = Math.max(box.minX - x, 0, x - box.maxX)
      const dz = Math.max(box.minZ - z, 0, z - box.maxZ)
      if (Math.hypot(dx, dz) < stand.reach) return stand
    }
  }
  return null
}
