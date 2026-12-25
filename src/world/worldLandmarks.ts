/** Shared prop positions for rendering, collision, and hint landmarks. */

import type { VenueId } from '../game/venueConfig'
import { getClubDecorMeebitIds, buildClubHintLandmarks } from './clubLandmarks'

export const BENCH_POSITIONS = [
  [-14, 0.5, 12],
  [14, 0.5, 12],
  [-28, 0.5, -22],
  [28, 0.5, 24],
  [-18, 0.5, -32],
  [18, 0.5, -32],
] as const satisfies ReadonlyArray<[number, number, number]>

/** 入口の左右の看板。中央 4m は通路 */
export const RULE_BOARD = { z: 52, panelWidth: 2.2, gap: 4, offsetX: 3.1 } as const
/** 中央のタイトル壁（通路をはさんで左右 2 台） */
export const STAGE = { z: -22, totalWidth: 14, depth: 5, gap: 5 } as const
/** 床の枠線（±17）に足がかからない位置 */
export const SIGNBOARD_POSITION = [-13, 0, -14] as const

/** Inset from the outer rim so sculptures read as gallery pieces, not perimeter clutter. */
export const SCULPTURE_POSITIONS = [
  [-36, 0, -38],
  [-20, 0, -40],
  [20, 0, -40],
  [36, 0, -38],
  [-40, 0, 18],
  [-22, 0, 32],
  [22, 0, 32],
  [40, 0, 18],
] as const satisfies ReadonlyArray<[number, number, number]>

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
  { meebitId: 8506, position: [12, 0, 8], pedestal: 'light' },
  { meebitId: 605, position: [-22, 0, -15], pedestal: 'dark' },
  { meebitId: 10326, position: [-16, 0, 22], pedestal: 'light' },
  { meebitId: 11796, position: [20, 0, -18], pedestal: 'dark' },
  { meebitId: 7347, position: [24, 0, 20], pedestal: 'light' },
  { meebitId: 3458, position: [-44, 0, 3], pedestal: 'dark' },
  { meebitId: 8369, position: [44, 0, -5], pedestal: 'light' },
] as const satisfies ReadonlyArray<VrmSculpturePlacement>

export function getVrmSculptureMeebitIds() {
  return VRM_SCULPTURE_PLACEMENTS.map((placement) => placement.meebitId)
}

export type HintLandmark = {
  x: number
  z: number
  phrases: string[]
}

/** index % 2 === 0 → black sculpture; odd → white sculpture */
const SCULPTURE_BLACK_HINT = ['near a black sculpture']
const SCULPTURE_WHITE_HINT = ['near a white sculpture']
const VRM_SCULPTURE_LIGHT_PEDESTAL_HINT = ['near a gray Meebit sculpture on a white pedestal']
const VRM_SCULPTURE_DARK_PEDESTAL_HINT = ['near a gray Meebit sculpture on a black pedestal']

export function buildHintLandmarks(): HintLandmark[] {
  return buildMuseumHintLandmarks()
}

export function buildMuseumHintLandmarks(): HintLandmark[] {
  return [
    ...SCULPTURE_POSITIONS.map(([x, , z], index) => ({
      x,
      z,
      phrases: index % 2 === 0 ? [...SCULPTURE_BLACK_HINT] : [...SCULPTURE_WHITE_HINT],
    })),
    ...VRM_SCULPTURE_PLACEMENTS.map(({ position: [x, , z], pedestal }) => ({
      x,
      z,
      phrases:
        pedestal === 'light'
          ? [...VRM_SCULPTURE_LIGHT_PEDESTAL_HINT]
          : [...VRM_SCULPTURE_DARK_PEDESTAL_HINT],
    })),
    ...BENCH_POSITIONS.map(([x, , z]) => ({
      x,
      z,
      phrases: ['near a bench'],
    })),
  ]
}

export function buildHintLandmarksForVenue(venueId: VenueId): HintLandmark[] {
  return venueId === 'club' ? buildClubHintLandmarks() : buildMuseumHintLandmarks()
}

export function getDecorMeebitIdsForVenue(venueId: VenueId) {
  return venueId === 'club' ? getClubDecorMeebitIds() : getVrmSculptureMeebitIds()
}
