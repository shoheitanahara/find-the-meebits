/**
 * OpenSea Market — 海辺の小さな美術館（Sea 中央）。
 * 淡い石の壁に紺の腰壁とコーニス、付け柱と縦長の窓。
 * 入口脇は、グレーの石彫りの Meebit が立つ展示ニッチ（像は AttractionBuilding が置く）。
 * 点滅・流れる電球は使わず、静かな間接光だけ。
 */
import { finishByColor } from '../voxel/buildingFinish'
import { VoxelBuilder, type VoxelModel } from '../voxel/voxelBuilder'
import {
  addEntrance,
  addPlinth,
  bodyBox,
  LANDMARK_LAYOUT,
  type LandmarkEntrance,
} from './landmarkParts'

const COLORS = {
  plinth: '#2a3442',
  step: '#8e96a2',
  stone: '#d4d8de',
  stoneShade: '#b8bec8',
  navy: '#1b3a5c',
  navyDark: '#10243c',
  roof: '#5a6878',
  roofDark: '#4a5868',
  clerestory: '#7f98b0',
  /** 静かな暖色の間接光（点滅なし） */
  softLight: '#e8c890',
  windowGlass: '#2a3a4c',
  niche: '#1e2a38',
  marbleShade: '#cfccc4',
} as const

/** 素材（書いていない色は塗り壁） */
const FINISHES = finishByColor(COLORS, {
  stone: ['plinth', 'step', 'stone', 'stoneShade', 'marbleShade'],
  lacquer: ['navy', 'navyDark'],
  metal: ['roof', 'roofDark'],
  glass: ['windowGlass', 'clerestory'],
})

const BODY_TOP_Y = 4.25
const SAWTOOTH = { teeth: 3, steps: 4, stepHeight: 0.2 } as const

/** 展示ニッチに立つ Meebit の彫刻。足元の高さと奥行き */
const STATUE_FLOOR_Y = 1.02
const STATUE_Z = LANDMARK_LAYOUT.bodyFrontZ + 0.36
const NICHE_TOP_Y = 3.2
/** 入口の枠と外壁の端のあいだの、ニッチの幅と中心 */
function nicheSpan(doorHalfWidth: number) {
  const left = doorHalfWidth + 0.37
  const right = LANDMARK_LAYOUT.bodyHalfWidth
  return { width: right - left, centerX: (left + right) / 2 }
}

export function getOpenSeaStatues(doorHalfWidth: number) {
  const { centerX } = nicheSpan(doorHalfWidth)
  return [
    { meebitId: 17600, position: [-centerX, STATUE_FLOOR_Y, STATUE_Z] as [number, number, number] },
    { meebitId: 8506, position: [centerX, STATUE_FLOOR_Y, STATUE_Z] as [number, number, number] },
  ]
}

function addMuseumBody(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ, baseY } = LANDMARK_LAYOUT
  const depth = bodyFrontZ - bodyBackZ
  const midZ = (bodyFrontZ + bodyBackZ) / 2

  // 石積みの壁（ばらつきは控えめに）
  b.shell({ ...bodyBox(BODY_TOP_Y), cell: 0.5, color: COLORS.stone, jitter: 0.035 })

  // 紺の腰壁と石の見切り
  b.box([0, baseY + 0.35, midZ], [bodyHalfWidth * 2 + 0.08, 0.7, depth + 0.08], COLORS.navy)
  b.box([0, baseY + 0.72, midZ], [bodyHalfWidth * 2 + 0.12, 0.06, depth + 0.12], COLORS.stoneShade)

  // コーニス（2段）
  b.box([0, BODY_TOP_Y - 0.12, midZ], [bodyHalfWidth * 2 + 0.2, 0.24, depth + 0.2], COLORS.navy)
  b.box([0, BODY_TOP_Y + 0.04, midZ], [bodyHalfWidth * 2 + 0.34, 0.1, depth + 0.34], COLORS.stoneShade)

  // 側面: 付け柱と縦長の窓（上部だけ静かな暖色）
  const bays = 4
  const bayDepth = depth / bays
  for (const side of [-1, 1] as const) {
    const wallX = side * bodyHalfWidth
    for (let i = 0; i <= bays; i += 1) {
      const z = bodyBackZ + bayDepth * i
      b.box(
        [wallX + side * 0.08, (baseY + 0.75 + BODY_TOP_Y - 0.24) / 2, z],
        [0.12, BODY_TOP_Y - 0.24 - baseY - 0.75, 0.3],
        COLORS.stoneShade,
      )
    }
    for (let i = 0; i < bays; i += 1) {
      const z = bodyBackZ + bayDepth * (i + 0.5)
      b.box([wallX + side * 0.03, 2.35, z], [0.06, 2.1, 0.62], COLORS.navyDark)
      b.box([wallX + side * 0.065, 2.25, z], [0.03, 1.7, 0.44], COLORS.windowGlass)
      b.box([wallX + side * 0.065, 3.2, z], [0.03, 0.2, 0.44], COLORS.softLight, { glow: true })
    }
  }
}

/** のこぎり屋根（美術館のトップライト）。ガラスは発光させず落ち着いた色に */
function addSkylightRoof(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ } = LANDMARK_LAYOUT
  const roofBase = BODY_TOP_Y + 0.09
  const toothDepth = (bodyFrontZ - bodyBackZ) / SAWTOOTH.teeth
  const width = bodyHalfWidth * 2 - 0.2
  const stepDepth = toothDepth / SAWTOOTH.steps
  const glassHeight = SAWTOOTH.steps * SAWTOOTH.stepHeight

  for (let t = 0; t < SAWTOOTH.teeth; t += 1) {
    const z0 = bodyBackZ + 0.1 + toothDepth * t
    const z1 = z0 + toothDepth - 0.1
    for (let s = 0; s < SAWTOOTH.steps; s += 1) {
      const from = z0 + stepDepth * s
      b.box(
        [0, roofBase + SAWTOOTH.stepHeight * (s + 0.5), (from + z1 - 0.1) / 2],
        [width, SAWTOOTH.stepHeight, z1 - 0.1 - from],
        s % 2 === 0 ? COLORS.roof : COLORS.roofDark,
      )
    }
    b.box(
      [0, roofBase + glassHeight / 2, z1 - 0.05],
      [width - 0.2, glassHeight - 0.06, 0.08],
      COLORS.clerestory,
    )
    for (let x = -bodyHalfWidth + 0.5; x <= bodyHalfWidth - 0.4; x += 0.9) {
      b.box([x, roofBase + glassHeight / 2, z1 + 0.005], [0.06, glassHeight, 0.05], COLORS.stoneShade)
    }
  }
}

/** 入口脇の展示ニッチ（奥まった暗い壁・低い台座・上からの間接光） */
function addDisplayNiches(b: VoxelBuilder, doorHalfWidth: number) {
  const { bodyFrontZ: z, baseY } = LANDMARK_LAYOUT
  const { width, centerX } = nicheSpan(doorHalfWidth)
  const sillY = STATUE_FLOOR_Y - 0.14
  const height = NICHE_TOP_Y - sillY
  const midY = sillY + height / 2
  for (const side of [-1, 1] as const) {
    const x = side * centerX
    b.box([x, midY, z + 0.03], [width - 0.1, height, 0.06], COLORS.niche)
    // 石の袖壁と上枠で、像を囲む
    for (const edge of [-1, 1]) {
      b.box([x + edge * (width / 2 - 0.06), midY, z + 0.3], [0.12, height, 0.6], COLORS.stoneShade)
    }
    b.box([x, NICHE_TOP_Y - 0.05, z + 0.29], [width - 0.24, 0.12, 0.56], COLORS.stoneShade)
    b.box([x, NICHE_TOP_Y - 0.13, z + 0.14], [width - 0.34, 0.04, 0.08], COLORS.softLight, { glow: true })
    // 紺の腰壁と石の天板、その上の低い台座
    b.box([x, (baseY + sillY - 0.08) / 2, z + 0.3], [width - 0.02, sillY - 0.08 - baseY, 0.6], COLORS.navy)
    b.box([x, sillY - 0.05, z + 0.32], [width + 0.04, 0.1, 0.7], COLORS.stone)
    b.box([x, sillY + 0.06, STATUE_Z], [0.74, 0.14, 0.44], COLORS.marbleShade)
  }
}

export function buildOpenSeaMarketModel(entrance: LandmarkEntrance): VoxelModel {
  const b = new VoxelBuilder(FINISHES)

  addPlinth(b, entrance.frontZ, COLORS.plinth)
  // 正面の石段の見切り
  b.box([0, LANDMARK_LAYOUT.baseY - 0.02, entrance.frontZ - 0.12], [7.02, 0.06, 0.1], COLORS.step)
  addMuseumBody(b)
  addSkylightRoof(b)
  addEntrance(
    b,
    entrance,
    { wall: COLORS.stone, trim: COLORS.navyDark, bulb: COLORS.softLight },
    { chaseBulbs: false },
  )
  addDisplayNiches(b, entrance.doorHalfWidth)

  return b.build()
}
