/**
 * Shooting Gallery — 山のロッジの射的バー（Mountain 東）。
 * 中の部屋（丸太の梁・石の腰壁・赤い腰板にクリームの縁・瓶と缶の棚）をそのまま外に出す。
 * 光は棚の上の照明と、軒の電球だけ（点滅なし）。妻の丸い的は ShootingGalleryTarget が描く。
 */
import { finishByColor } from '../voxel/buildingFinish'
import { VoxelBuilder, type VoxelModel } from '../voxel/voxelBuilder'
import { addEntrance, bodyBox, LANDMARK_LAYOUT, type LandmarkEntrance } from './landmarkParts'

const COLORS = {
  deck: '#4a3322',
  deckDark: '#3c291b',
  wall: '#5a3d28',
  timber: '#765033',
  timberDark: '#33241a',
  shingle: '#46352b',
  shingleDark: '#3a2b23',
  stone: '#76716a',
  stoneDark: '#615d57',
  cream: '#e2d6bc',
  creamShade: '#cdbf9e',
  red: '#a83c35',
  niche: '#2a1d14',
  shelfLight: '#ffcf8e',
  bulb: '#ffd9a0',
  brass: '#c49a52',
  bottleGreen: '#3f6a4c',
  bottleAmber: '#8a5526',
  bottleBlue: '#34506e',
  label: '#e8dcc0',
  canRed: '#b4473e',
  canWhite: '#ddd8cc',
  canOrange: '#cf7238',
  canBlue: '#3f6f9a',
} as const

const FINISHES = finishByColor(COLORS, {
  wood: ['deck', 'deckDark', 'wall', 'timber', 'timberDark', 'shingle', 'shingleDark', 'niche'],
  stone: ['stone', 'stoneDark'],
  lacquer: ['cream', 'creamShade', 'red', 'canRed', 'canWhite', 'canOrange', 'canBlue'],
  metal: ['brass'],
  glass: ['bottleGreen', 'bottleAmber', 'bottleBlue'],
})

const BODY_TOP_Y = 3.9
const ROOF = { steps: 8, stepHeight: 0.21, stepInset: 0.42, overhang: 0.42 } as const
const ROOF_PEAK_Y = BODY_TOP_Y + ROOF.steps * ROOF.stepHeight
/** 石の腰壁の上端 */
const STONE_TOP_Y = 1.05

/** 屋根の妻に掛ける、丸い木の的 */
export const SHOOTING_TARGET = {
  y: ROOF_PEAK_Y - 0.48,
  z: LANDMARK_LAYOUT.bodyFrontZ + ROOF.overhang + 0.1,
  radius: 0.4,
} as const

function addDeck(b: VoxelBuilder, frontZ: number) {
  const { baseY } = LANDMARK_LAYOUT
  const depth = frontZ * 2 - 0.2
  const count = Math.round(depth / 0.45)
  for (let i = 0; i < count; i += 1) {
    const z = -depth / 2 + (depth / count) * (i + 0.5)
    b.box([0, baseY / 2, z], [7.0, baseY, depth / count - 0.04], i % 2 === 0 ? COLORS.deck : COLORS.deckDark)
  }
}

/** 板壁・石の腰壁・丸太の柱 */
function addBody(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ, baseY } = LANDMARK_LAYOUT
  const midZ = (bodyFrontZ + bodyBackZ) / 2
  b.shell({ ...bodyBox(BODY_TOP_Y), cell: 0.5, color: COLORS.wall, jitter: 0.06 })
  b.shell({
    center: [0, (baseY + STONE_TOP_Y) / 2, midZ],
    size: [bodyHalfWidth * 2 + 0.16, STONE_TOP_Y - baseY, bodyFrontZ - bodyBackZ + 0.16],
    cell: 0.4,
    color: COLORS.stone,
    jitter: 0.16,
  })
  const height = BODY_TOP_Y - baseY
  for (const x of [-bodyHalfWidth, bodyHalfWidth]) {
    for (const z of [bodyFrontZ, midZ, bodyBackZ]) {
      b.box([x, baseY + height / 2, z], [0.34, height, 0.34], COLORS.timber)
    }
    // 軒桁
    b.box([x, BODY_TOP_Y - 0.14, midZ], [0.4, 0.26, bodyFrontZ - bodyBackZ + 0.7], COLORS.timberDark)
  }
}

/** 板葺きの切妻屋根（棟は前後方向）と、正面の木組み */
function addRoof(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ } = LANDMARK_LAYOUT
  const zFront = bodyFrontZ + ROOF.overhang
  const zBack = bodyBackZ - ROOF.overhang
  const midZ = (zFront + zBack) / 2
  const length = zFront - zBack
  for (let i = 0; i < ROOF.steps; i += 1) {
    const half = bodyHalfWidth + ROOF.overhang - i * ROOF.stepInset
    const y = BODY_TOP_Y + ROOF.stepHeight * (i + 0.5)
    b.box([0, y, midZ], [half * 2, ROOF.stepHeight, length], i % 2 ? COLORS.shingleDark : COLORS.shingle)
    // 破風: 段に沿ってクリームの縁
    for (const side of [-1, 1]) {
      b.box(
        [side * (half - ROOF.stepInset / 2 + 0.04), y, zFront + 0.03],
        [ROOF.stepInset + 0.02, ROOF.stepHeight * 0.96, 0.1],
        COLORS.creamShade,
      )
    }
  }
  b.box([0, ROOF_PEAK_Y + 0.05, midZ], [0.4, 0.14, length + 0.16], COLORS.timberDark)
}

/** 瓶 1 本（胴・肩・首・ラベル） */
function addBottle(b: VoxelBuilder, x: number, y: number, z: number, color: string) {
  b.box([x, y + 0.14, z], [0.15, 0.28, 0.15], color)
  b.box([x, y + 0.31, z], [0.1, 0.06, 0.1], color)
  b.box([x, y + 0.4, z], [0.055, 0.12, 0.055], color)
  b.box([x, y + 0.14, z + 0.012], [0.156, 0.12, 0.14], COLORS.label)
}

function addCan(b: VoxelBuilder, x: number, y: number, z: number, color: string) {
  b.box([x, y + 0.125, z], [0.17, 0.25, 0.17], color)
  b.box([x, y + 0.255, z], [0.15, 0.02, 0.15], COLORS.brass)
  b.box([x, y + 0.13, z + 0.012], [0.176, 0.1, 0.16], COLORS.label)
}

/** 入口の横。下は赤い腰板のカウンター、上は瓶か缶の棚 */
function addBar(b: VoxelBuilder, cx: number, width: number, goods: 'bottles' | 'cans') {
  const { bodyFrontZ: z, baseY } = LANDMARK_LAYOUT
  const counterY = 1.2
  const top = 3.0
  const height = top - counterY
  const midY = (counterY + top) / 2

  // 棚の枠と奥
  b.box([cx, midY, z + 0.06], [width - 0.1, height, 0.12], COLORS.niche)
  for (const side of [-1, 1]) {
    b.box([cx + side * (width / 2 - 0.05), midY, z + 0.2], [0.12, height + 0.02, 0.4], COLORS.cream)
  }
  b.box([cx, top + 0.05, z + 0.22], [width + 0.06, 0.12, 0.46], COLORS.cream)
  b.box([cx, top - 0.05, z + 0.24], [width - 0.3, 0.05, 0.1], COLORS.shelfLight, { glow: true })

  const palette =
    goods === 'bottles'
      ? [COLORS.bottleGreen, COLORS.bottleAmber, COLORS.bottleBlue]
      : [COLORS.canRed, COLORS.canWhite, COLORS.canOrange, COLORS.canBlue]
  const count = 5
  const spacing = (width - 0.36) / count
  const shelves = [counterY + 0.07, counterY + 0.86]
  b.box([cx, shelves[1] - 0.03, z + 0.2], [width - 0.2, 0.06, 0.32], COLORS.creamShade)
  shelves.forEach((y, row) => {
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * spacing
      // 段ごとに同じ種類をまとめて、静かに並べる
      const color = palette[(row + Math.floor(i / 2)) % palette.length]
      if (goods === 'bottles') addBottle(b, x, y, z + 0.24, color)
      else addCan(b, x, y, z + 0.24, color)
    }
  })

  // カウンター: 赤い腰板にクリームの縁
  const frontZ = z + 0.52
  const panelH = counterY - 0.1 - baseY
  const panelY = baseY + panelH / 2
  b.box([cx, counterY, z + 0.32], [width + 0.16, 0.12, 0.62], COLORS.cream)
  b.box([cx, panelY, z + 0.27], [width, panelH, 0.5], COLORS.red)
  const inset = { w: width - 0.36, h: panelH - 0.3 }
  for (const side of [-1, 1]) {
    b.box([cx + (side * inset.w) / 2, panelY, frontZ], [0.06, inset.h + 0.06, 0.05], COLORS.creamShade)
    b.box([cx, panelY + (side * inset.h) / 2, frontZ], [inset.w - 0.06, 0.06, 0.05], COLORS.creamShade)
  }
  b.box([cx, baseY + 0.07, z + 0.6], [width, 0.045, 0.045], COLORS.brass)
}

/** 側面: クリームの枠の小窓と、軒の電球 */
function addSides(b: VoxelBuilder) {
  const { bodyHalfWidth } = LANDMARK_LAYOUT
  for (const side of [-1, 1] as const) {
    const x = side * (bodyHalfWidth + 0.02)
    for (const z of [1.2, -1.8]) {
      b.box([x, 2.35, z], [0.1, 1.2, 1.2], COLORS.cream)
      b.box([x + side * 0.03, 2.35, z], [0.1, 0.98, 0.98], COLORS.shelfLight, { glow: true })
      b.box([x + side * 0.06, 2.35, z], [0.1, 1.0, 0.07], COLORS.cream)
      b.box([x + side * 0.055, 2.35, z], [0.1, 0.07, 1.0], COLORS.cream)
      for (const shutter of [-1, 1]) {
        b.box([x + side * 0.02, 2.35, z + shutter * 0.79], [0.12, 1.2, 0.36], COLORS.red)
      }
    }
    for (let z = -3.2; z <= 2.8; z += 0.75) {
      b.box([side * (bodyHalfWidth + 0.34), BODY_TOP_Y - 0.08, z], [0.09, 0.11, 0.09], COLORS.bulb, { glow: true })
    }
  }
}

export function buildShootingGalleryModel(entrance: LandmarkEntrance): VoxelModel {
  const b = new VoxelBuilder(FINISHES)
  const inner = entrance.doorHalfWidth + 0.42
  const outer = LANDMARK_LAYOUT.bodyHalfWidth - 0.2
  const cx = (inner + outer) / 2

  addDeck(b, entrance.frontZ)
  addBody(b)
  addRoof(b)
  addEntrance(b, entrance, { wall: COLORS.wall, trim: COLORS.timberDark, bulb: COLORS.bulb }, { chaseBulbs: false })
  addBar(b, -cx, outer - inner, 'bottles')
  addBar(b, cx, outer - inner, 'cans')
  addSides(b)
  return b.build()
}
