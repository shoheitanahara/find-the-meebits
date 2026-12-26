/** Shared prop positions for rendering, collision, and hint landmarks. */

import { isMatchHallVenue, type VenueId } from '../game/venueConfig'
import { buildStationHintLandmarks } from './stationLandmarks'
import { getGalleryAt, type GalleryId } from './museumGalleries'
import type { SculptureShape } from './sculptures/sculptureShapes'
import { getClubVrmSculptureMeebitIds, buildClubHintLandmarks } from './clubLandmarks'

/** 大きな彫刻の正面に 1 台ずつ */
export const BENCH_POSITIONS = [
  [-38, 0.5, -3],
  [38, 0.5, -3],
  [-38, 0.5, 19],
  [38, 0.5, 19],
  [-19.5, 0.5, -32.5],
  [19.5, 0.5, -32.5],
] as const satisfies ReadonlyArray<[number, number, number]>

/** 入口の左右の看板。中央 4m は通路 */
export const RULE_BOARD = { z: 52, panelWidth: 2.2, gap: 4, offsetX: 3.1 } as const
/** 中央のタイトル壁（通路をはさんで左右 2 台） */
export const STAGE = { z: -22, totalWidth: 14, depth: 5, gap: 5 } as const
/** 床の枠線（±17）に足がかからない位置 */
export const SIGNBOARD_POSITION = [-13, 0, -14] as const

export type SculpturePlacement = {
  shape: SculptureShape
  tone: 'black' | 'white'
  scale: number
  position: readonly [number, number, number]
  /** 会話のヒントでの呼び名。会場に 1 つしかない言い方にする（訳は landmarkPhrasesJa） */
  hint: string
}

/**
 * 大きな彫刻。形はすべて違い、色つきの展示室に黒と白が 1 体ずつ。
 * 棚の小品（SHELF_SHAPES）には、ここと同じ形を使わない（ヒントが 1 か所に決まらなくなる）。
 */
export const SCULPTURE_PLACEMENTS: readonly SculpturePlacement[] = [
  { shape: 'ring', tone: 'black', scale: 1.25, position: [-38, 0, -8], hint: 'near the big black ring sculpture' },
  { shape: 'reclining', tone: 'white', scale: 1.05, position: [-38, 0, 14], hint: 'near the white sculpture of someone lying down' },
  { shape: 'bird', tone: 'black', scale: 1.25, position: [38, 0, -8], hint: 'near the tall black feather-like sculpture' },
  { shape: 'column', tone: 'white', scale: 1.25, position: [38, 0, 14], hint: 'near the broken white column' },
  { shape: 'pierced', tone: 'black', scale: 1.15, position: [-19.5, 0, -37.5], hint: 'near the black sculpture with a hole in it' },
  { shape: 'endless', tone: 'white', scale: 1.35, position: [19.5, 0, -37.5], hint: 'near the zigzag white tower' },
  { shape: 'amphora', tone: 'black', scale: 1.25, position: [-20, 0, 14], hint: 'near the big black vase' },
  { shape: 'torso', tone: 'white', scale: 1.25, position: [20, 0, 14], hint: 'near the white statue with no arms' },
]

export type VrmSculpturePedestal = 'light' | 'dark'

export type VrmSculpturePlacement = {
  meebitId: number
  position: readonly [number, number, number]
  pedestal: VrmSculpturePedestal
}

/** Gray VRM statues on pedestals — face entrance from each position. */
export const VRM_SCULPTURE_PLACEMENTS = [
  { meebitId: 17600, position: [-7, 0, 50], pedestal: 'light' },
  { meebitId: 11143, position: [7, 0, 50], pedestal: 'dark' },
  { meebitId: 8506, position: [-8.5, 0, 17], pedestal: 'light' },
  { meebitId: 605, position: [8.5, 0, 17], pedestal: 'dark' },
  { meebitId: 10326, position: [-20.5, 0, -8], pedestal: 'light' },
  { meebitId: 11796, position: [20.5, 0, -8], pedestal: 'dark' },
  { meebitId: 7347, position: [0, 0, -36], pedestal: 'light' },
  { meebitId: 3458, position: [-45, 0, 3], pedestal: 'dark' },
  { meebitId: 8369, position: [45, 0, 3], pedestal: 'light' },
] as const satisfies ReadonlyArray<VrmSculpturePlacement>

export function getVrmSculptureMeebitIds() {
  return VRM_SCULPTURE_PLACEMENTS.map((placement) => placement.meebitId)
}

export type HintLandmark = {
  x: number
  z: number
  phrases: string[]
}

/** グレーの Meebit 像は複数あるので、展示室の名前と組にして案内する */
const STATUE_HINTS: Record<GalleryId, string> = {
  entrance: 'near a gray Meebit statue at the entrance',
  yellow: 'near a gray Meebit statue in the Yellow Gallery',
  center: 'near a gray Meebit statue in the Central Hall',
  green: 'near the gray Meebit statue in the Green Gallery',
  blue: 'near the gray Meebit statue in the Blue Gallery',
  red: 'near the gray Meebit statue in the Red Gallery',
}

export function buildMuseumHintLandmarks(): HintLandmark[] {
  return [
    ...SCULPTURE_PLACEMENTS.map(({ position: [x, , z], hint }) => ({ x, z, phrases: [hint] })),
    ...VRM_SCULPTURE_PLACEMENTS.map(({ position: [x, , z] }) => ({
      x,
      z,
      phrases: [STATUE_HINTS[getGalleryAt(x, z)]],
    })),
  ]
}

export function buildHintLandmarksForVenue(venueId: VenueId): HintLandmark[] {
  if (venueId === 'club') return buildClubHintLandmarks()
  return isMatchHallVenue(venueId) ? buildStationHintLandmarks() : buildMuseumHintLandmarks()
}

export function getDecorMeebitIdsForVenue(venueId: VenueId) {
  return venueId === 'club' ? getClubVrmSculptureMeebitIds() : getVrmSculptureMeebitIds()
}
