/**
 * Meebits Podcast — 小さな上映室（Plaza 西）。
 * 中は暗い部屋に琥珀色の足元灯。外も窓のない焦げ茶の箱にして、
 * 音響壁のような縦のルーバーのすき間から、灯りだけがにじむ（点滅なし）。
 */
import { finishByColor } from '../voxel/buildingFinish'
import { VoxelBuilder, type VoxelModel } from '../voxel/voxelBuilder'
import { addEntrance, addPlinth, bodyBox, LANDMARK_LAYOUT, type LandmarkEntrance } from './landmarkParts'

const COLORS = {
  plinth: '#1a1512',
  wall: '#2e2520',
  hall: '#261e19',
  roof: '#1c1613',
  slat: '#5e4333',
  slatDark: '#3f2e24',
  bronze: '#8a6a45',
  trim: '#1a120c',
  /** ルーバーの奥の、沈んだ琥珀色 */
  ember: '#8a4a1c',
  footLight: '#ffb060',
  lampBody: '#15110e',
} as const

const FINISHES = finishByColor(COLORS, {
  stone: ['plinth'],
  wood: ['slat', 'slatDark'],
  lacquer: ['trim'],
  metal: ['bronze', 'lampBody', 'roof'],
})

const BODY_TOP_Y = 4.4
/** 上映室のぶん、奥だけ高い */
const HALL = { topY: 5.3, backZ: -3.1, frontZ: 0.9, halfWidth: 2.7 } as const
const SLAT = { width: 0.085, pitch: 0.19, depth: 0.16 } as const

function addVolumes(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ } = LANDMARK_LAYOUT
  const midZ = (bodyFrontZ + bodyBackZ) / 2
  const depth = bodyFrontZ - bodyBackZ
  b.shell({ ...bodyBox(BODY_TOP_Y), cell: 0.6, color: COLORS.wall, jitter: 0.03 })
  b.box([0, BODY_TOP_Y + 0.05, midZ], [bodyHalfWidth * 2 + 0.16, 0.14, depth + 0.16], COLORS.roof)
  b.box([0, BODY_TOP_Y - 0.06, midZ], [bodyHalfWidth * 2 + 0.08, 0.05, depth + 0.08], COLORS.bronze)

  const hallDepth = HALL.frontZ - HALL.backZ
  const hallZ = (HALL.frontZ + HALL.backZ) / 2
  const hallH = HALL.topY - BODY_TOP_Y - 0.1
  b.box([0, BODY_TOP_Y + 0.1 + hallH / 2, hallZ], [HALL.halfWidth * 2, hallH, hallDepth], COLORS.hall)
  b.box([0, HALL.topY + 0.04, hallZ], [HALL.halfWidth * 2 + 0.12, 0.1, hallDepth + 0.12], COLORS.roof)
  for (let x = -HALL.halfWidth + 0.15; x <= HALL.halfWidth - 0.1; x += 0.3) {
    b.box([x, BODY_TOP_Y + 0.1 + hallH / 2, HALL.frontZ + 0.04], [0.08, hallH - 0.04, 0.1], COLORS.slatDark)
  }
}

/** 正面: 扉の左右いっぱいの縦ルーバー。奥が下からほのかに明るい */
function addLouvers(b: VoxelBuilder, doorHalfWidth: number) {
  const { bodyHalfWidth, bodyFrontZ: z, baseY } = LANDMARK_LAYOUT
  const inner = doorHalfWidth + 0.4
  const outer = bodyHalfWidth - 0.02
  const width = outer - inner
  const bottom = baseY + 0.12
  const top = 3.24
  const midY = (bottom + top) / 2
  const count = Math.floor(width / SLAT.pitch)
  for (const side of [-1, 1] as const) {
    const cx = side * (inner + width / 2)
    b.box([cx, midY, z + 0.03], [width - 0.04, top - bottom, 0.05], COLORS.ember, { glow: true })
    b.box([cx, bottom + 0.02, z + 0.09], [width - 0.06, 0.05, 0.05], COLORS.footLight, { glow: true })
    for (let i = 0; i < count; i += 1) {
      const x = cx + (i - (count - 1) / 2) * (width / count)
      b.box([x, midY, z + 0.2], [SLAT.width, top - bottom, SLAT.depth], i % 3 === 1 ? COLORS.slatDark : COLORS.slat)
    }
    b.box([cx, baseY + 0.06, z + 0.18], [width, 0.12, 0.3], COLORS.trim)
  }
}

/** 側面: 間隔をあけた縦の見切りと、足元の細い灯り */
function addSides(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ, baseY } = LANDMARK_LAYOUT
  const midZ = (bodyFrontZ + bodyBackZ) / 2
  const height = BODY_TOP_Y - 0.12 - baseY
  for (const side of [-1, 1] as const) {
    for (let z = bodyBackZ + 0.2; z <= bodyFrontZ - 0.1; z += 0.4) {
      b.box([side * (bodyHalfWidth + 0.05), baseY + height / 2, z], [0.12, height, 0.1], COLORS.slatDark)
    }
    b.box([side * (bodyHalfWidth + 0.02), baseY + 0.1, midZ], [0.08, 0.05, bodyFrontZ - bodyBackZ - 0.5], COLORS.footLight, { glow: true })
  }
}

/** 入口の両脇に、客席の通路と同じ足元灯 */
function addFootLights(b: VoxelBuilder, { doorHalfWidth, frontZ }: LandmarkEntrance) {
  for (const side of [-1, 1] as const) {
    for (const x of [doorHalfWidth + 0.65, doorHalfWidth + 1.4]) {
      b.box([side * x, 0.3, frontZ - 0.2], [0.42, 0.1, 0.14], COLORS.lampBody)
      b.box([side * x, 0.345, frontZ - 0.2], [0.34, 0.03, 0.07], COLORS.footLight, { glow: true })
    }
  }
}

export function buildPodcastStudioModel(entrance: LandmarkEntrance): VoxelModel {
  const b = new VoxelBuilder(FINISHES)
  addPlinth(b, entrance.frontZ, COLORS.plinth)
  addVolumes(b)
  addEntrance(b, entrance, { wall: COLORS.wall, trim: COLORS.trim, bulb: COLORS.footLight }, { chaseBulbs: false })
  addLouvers(b, entrance.doorHalfWidth)
  addSides(b)
  addFootLights(b, entrance)
  return b.build()
}
