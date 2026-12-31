/**
 * Look Locker — 紺の試着室ブティック（Culture 西）。
 * 正面左右のショーウィンドウに、ブランドのポスター（文字なし、地の色 1 色に大きなマーク 1 つ）
 * （Glyph・Zombie Punk・Snoutz・Stylized）。
 * 側面は試着室のカーテン窓。光はウィンドウの間接光だけ（点滅なし）。壁に絵柄は描かない。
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
  plinth: '#121c30',
  body: '#1a2a48',
  bodyLight: '#24365a',
  trim: '#0a1424',
  frame: '#c8d4e4',
  windowBack: '#e8ecf2',
  softLight: '#f4e8d0',
  curtain: '#6a2a3a',
  curtainFold: '#55202e',
} as const

/** 素材（書いていない色は塗り壁） */
const FINISHES = finishByColor(COLORS, {
  stone: ['plinth'],
  lacquer: ['body', 'bodyLight', 'trim'],
  metal: ['frame'],
  fabric: ['curtain', 'curtainFold'],
})

const BODY_TOP_Y = 4.3

type Paint = (x: number, y: number, w: number, h: number, color: string) => void

/** Snoutz の鼻のロゴ（横長の四角に縦長の鼻の穴 2 つ） */
function paintSnout(paint: Paint, cx: number, cy: number, h: number, ink: string, bg: string) {
  const w = h * 1.2
  paint(cx, cy, w, h, ink)
  for (const side of [-1, 1]) paint(cx + side * w * 0.25, cy, w * 0.18, h * 0.56, bg)
}

/**
 * ブランドのポスター（文字なし）。地の色 1 色に、大きなマークを 1 つだけ。
 * 座標はポスターの中心が原点（幅 0.6 × 高さ 0.7 m。縦長にしすぎない）。
 */
const POSTER_W = 0.6
const POSTER_H = 0.7
const BRAND_POSTERS: { bg: string; paint: (p: Paint) => void }[] = [
  // Glyph：紺に白いピクセルの紋様、下に細い白線
  {
    bg: '#24263c',
    paint: (p) => {
      const px = 0.026
      const cells: [number, number][] = [
        [0, 0], [1, 0], [0, 1], [13, 0], [14, 0], [14, 1],
        [0, 13], [0, 14], [1, 14], [14, 13], [13, 14], [14, 14],
        [7, 0], [7, 14], [0, 7], [14, 7], [5, 5], [9, 5], [5, 9], [9, 9],
      ]
      for (const [cx, cy] of [[7, 3], [3, 7], [11, 7], [7, 11]] as const) {
        cells.push([cx, cy], [cx - 1, cy - 1], [cx + 1, cy - 1], [cx - 1, cy + 1], [cx + 1, cy + 1])
      }
      for (const [x, y] of cells) p((x - 7) * px, 0.04 + (7 - y) * px, px, px, '#f3f3f7')
      p(0, -0.27, 0.2, 0.016, '#f3f3f7')
    },
  },
  // Zombie Punk：薄い緑にゾンビの顔
  {
    bg: '#b7d3ae',
    paint: (p) => {
      const u = 0.044
      const ox = -3.1 * u
      const oy = 6.1 * u - 0.01
      const rects: [string, number, number, number, number][] = [
        ['#7a9e5c', 0, 0, 2, 1.4],
        ['#e2453c', 0, 1.4, 1, 1.3],
        ['#22222e', 1, 1.4, 1, 1.3],
        ['#7a9e5c', 0, 2.7, 1, 1.7],
        ['#7a9e5c', 4.2, 0, 2, 1.4],
        ['#e2453c', 4.2, 1.4, 1, 1.3],
        ['#22222e', 5.2, 1.4, 1, 1.3],
        ['#7a9e5c', 4.2, 2.7, 1, 1.7],
        ['#22222e', 2.15, 5.6, 2, 1.3],
        ['#22222e', 1, 9.6, 3.2, 1.3],
        ['#7a9e5c', 1, 10.9, 1, 1.3],
      ]
      for (const [c, x, y, w, h] of rects) p(ox + (x + w / 2) * u, oy - (y + h / 2) * u, w * u, h * u, c)
    },
  },
  // Snoutz：オレンジに白い鼻、下に細い白線
  {
    bg: '#ee5a24',
    paint: (p) => {
      paintSnout(p, 0, 0.05, 0.2, '#f6f4ef', '#ee5a24')
      p(0, -0.27, 0.2, 0.016, '#f6f4ef')
    },
  },
  // Stylized：藍色に 4 色のストライプ、下に細いラベンダーの線
  {
    bg: '#3a2fb0',
    paint: (p) => {
      ;['#e8a25a', '#f0525a', '#f052e8', '#a334f0'].forEach((c, i) => p(-0.165 + i * 0.11, 0.05, 0.11, 0.09, c))
      p(0, -0.27, 0.2, 0.016, '#c9cdf4')
    },
  },
]

/** ポスター 1 枚（細い黒の縁＋地＋マーク）。中心を (x, y, z) に置く */
function addPoster(b: VoxelBuilder, x: number, y: number, z: number, poster: (typeof BRAND_POSTERS)[number]) {
  b.box([x, y, z - 0.012], [POSTER_W + 0.03, POSTER_H + 0.03, 0.012], COLORS.trim)
  b.box([x, y, z], [POSTER_W, POSTER_H, 0.012], poster.bg)
  poster.paint((px, py, w, h, color) => {
    b.box([x + px, y + py, z + 0.009], [w, h, 0.006], color)
  })
}

/** 正面のショーウィンドウ（明るい背景に、ブランドのポスターを等間隔に） */
function addShopWindows(b: VoxelBuilder, doorHalfWidth: number) {
  const { bodyHalfWidth, bodyFrontZ } = LANDMARK_LAYOUT
  const inner = doorHalfWidth + 0.4
  const outer = bodyHalfWidth - 0.18
  const cx = (inner + outer) / 2
  const width = outer - inner
  // 左の窓に Glyph・Zombie Punk、右の窓に Snoutz・Stylized
  const groups = [BRAND_POSTERS.slice(0, 2), BRAND_POSTERS.slice(2, 4)]
  for (const side of [-1, 1] as const) {
    const x = side * cx
    b.box([x, 2.0, bodyFrontZ + 0.04], [width + 0.12, 2.7, 0.08], COLORS.frame)
    b.box([x, 2.0, bodyFrontZ + 0.07], [width - 0.08, 2.5, 0.03], COLORS.windowBack)
    b.box([x, 3.15, bodyFrontZ + 0.1], [width - 0.2, 0.04, 0.04], COLORS.softLight, { glow: true })
    const posters = groups[side < 0 ? 0 : 1]!
    const spacing = width / posters.length
    posters.forEach((poster, i) => {
      addPoster(b, x - width / 2 + spacing * (i + 0.5), 2.0, bodyFrontZ + 0.1, poster)
    })
    // 窓台
    b.box([x, 0.62, bodyFrontZ + 0.12], [width + 0.2, 0.08, 0.24], COLORS.frame)
  }
}

/** 側面: 試着室のカーテン窓と付け柱 */
function addSides(b: VoxelBuilder) {
  const { bodyHalfWidth, bodyFrontZ, bodyBackZ, baseY } = LANDMARK_LAYOUT
  for (const side of [-1, 1] as const) {
    const x = side * bodyHalfWidth
    for (const z of [1.0, -1.4]) {
      b.box([x + side * 0.03, 2.3, z], [0.06, 1.9, 1.3], COLORS.frame)
      // カーテン（布＋立体のひだ）
      b.box([x + side * 0.05, 2.25, z], [0.04, 1.7, 1.12], COLORS.curtain)
      for (let i = 0; i < 4; i += 1) {
        b.box([x + side * 0.08, 2.25, z - 0.42 + i * 0.28], [0.04, 1.7, 0.1], COLORS.curtainFold)
      }
      b.box([x + side * 0.1, 3.3, z], [0.06, 0.05, 1.2], COLORS.softLight, { glow: true })
    }
    for (const z of [bodyFrontZ - 0.1, -0.2, bodyBackZ + 0.1]) {
      b.box(
        [x + side * 0.06, (baseY + BODY_TOP_Y) / 2, z],
        [0.12, BODY_TOP_Y - baseY, 0.26],
        COLORS.bodyLight,
      )
    }
  }
  // コーニス
  const midZ = (bodyFrontZ + bodyBackZ) / 2
  b.box([0, BODY_TOP_Y + 0.05, midZ], [bodyHalfWidth * 2 + 0.2, 0.12, bodyFrontZ - bodyBackZ + 0.2], COLORS.frame)
}

export function buildLookLockerModel(entrance: LandmarkEntrance): VoxelModel {
  const b = new VoxelBuilder(FINISHES)

  addPlinth(b, entrance.frontZ, COLORS.plinth)
  b.shell({ ...bodyBox(BODY_TOP_Y), cell: 0.5, color: COLORS.body, jitter: 0.06 })
  addEntrance(
    b,
    entrance,
    { wall: COLORS.body, trim: COLORS.trim, bulb: COLORS.softLight },
    { chaseBulbs: false },
  )
  addShopWindows(b, entrance.doorHalfWidth)
  addSides(b)

  return b.build()
}
