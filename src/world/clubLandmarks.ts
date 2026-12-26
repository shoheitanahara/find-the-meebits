/** After Hours（クラブ）の配置。描画・当たり判定・会話のヒントが同じ値を使う。 */

import type { VrmSculpturePedestal, VrmSculpturePlacement } from './worldLandmarks'

/** 部屋の内側。奥 = -Z、入口 = +Z（入口側はカメラが通るので壁を作らない） */
export const CLUB_ROOM = { halfX: 60, backZ: -56, frontZ: 80, wallHeight: 8.5 } as const

export type ClubZone = 'entrance' | 'front' | 'center' | 'back' | 'west' | 'east'

/** 床の色が変わる境目 */
export const CLUB_ZONE_EDGES = { sideX: 20, backZ: -20, frontZ: 18, entranceZ: 34 } as const

export function getClubZone(x: number, z: number): ClubZone {
  if (z < CLUB_ZONE_EDGES.backZ) return 'back'
  if (x < -CLUB_ZONE_EDGES.sideX) return 'west'
  if (x > CLUB_ZONE_EDGES.sideX) return 'east'
  if (z > CLUB_ZONE_EDGES.entranceZ) return 'entrance'
  if (z > CLUB_ZONE_EDGES.frontZ) return 'front'
  return 'center'
}

/** 光る床（1 枚 2m） */
export const CLUB_DANCE_FLOOR = { size: 28, tiles: 14, z: 0 } as const

/** 入口の低い壁（「AFTER」「HOURS」）。中央 7m は通路 */
export const CLUB_ENTRANCE_SIGN = { z: 50, gap: 7, width: 7, depth: 0.7, height: 1.5 } as const

type Footprint = {
  position: readonly [number, number, number]
  rotationY: number
  /** 回転前の幅（X）と奥行き（Z） */
  footprint: readonly [number, number]
}

/** VIP 席。背もたれは外側の壁、開いているほうがフロア側 */
export const CLUB_LOUNGE_PLACEMENTS: ReadonlyArray<Footprint & { tone: 'red' | 'blue' }> = [
  { position: [-46, 0, 10], rotationY: Math.PI / 2, footprint: [8.2, 7], tone: 'red' },
  { position: [-46, 0, -10], rotationY: Math.PI / 2, footprint: [8.2, 7], tone: 'red' },
  { position: [46, 0, 10], rotationY: -Math.PI / 2, footprint: [8.2, 7], tone: 'blue' },
  { position: [46, 0, -10], rotationY: -Math.PI / 2, footprint: [8.2, 7], tone: 'blue' },
]

export const CLUB_SPEAKER_PLACEMENTS: ReadonlyArray<Footprint> = [
  { position: [-11, 0, -43], rotationY: 0.12, footprint: [1.5, 1.2] },
  { position: [11, 0, -43], rotationY: -0.12, footprint: [1.5, 1.2] },
  { position: [-54, 0, -50], rotationY: 0.35, footprint: [1.5, 1.2] },
  { position: [54, 0, -50], rotationY: -0.35, footprint: [1.5, 1.2] },
]

export const CLUB_BAR_PLACEMENTS = [
  { position: [-28, 0, -38], rotationY: 0, footprint: [9, 2.02], color: '#ff5fa8', sign: 'PINK BAR' },
  { position: [28, 0, -38], rotationY: 0, footprint: [9, 2.02], color: '#4fb4ff', sign: 'BLUE BAR' },
] as const satisfies ReadonlyArray<Footprint & { color: string; sign: string }>

/** フロアの見どころ。どれも会場に 1 つしかないので、ヒントで場所が決まる */
export type ClubFeatureId = 'ropes' | 'cocktails' | 'aquarium' | 'billiards' | 'champagne' | 'arcade'

export const CLUB_FEATURES: ReadonlyArray<Footprint & { id: ClubFeatureId; hint: string }> = [
  { id: 'ropes', position: [-12.5, 0, 38], rotationY: 0, footprint: [9, 2.4], hint: 'near the red velvet ropes' },
  { id: 'cocktails', position: [12.5, 0, 38], rotationY: 0, footprint: [9, 2.4], hint: 'near the candlelit standing tables' },
  { id: 'aquarium', position: [-36, 0, 24], rotationY: 0, footprint: [12, 2.4], hint: 'near the big glowing aquarium' },
  { id: 'billiards', position: [36, 0, 24], rotationY: 0, footprint: [12, 3.2], hint: 'near the pool tables' },
  { id: 'champagne', position: [-34, 0, -23], rotationY: 0, footprint: [6, 2.6], hint: 'near the champagne tower' },
  { id: 'arcade', position: [34, 0, -23], rotationY: 0, footprint: [9, 1.6], hint: 'near the arcade machines' },
]

export const CLUB_DJ_BOOTH_POSITION: [number, number, number] = [0, 0, -42]

/** Shawn T. — in the alcove behind the decks, facing the dance floor */
export const CLUB_CREATOR_DJ_POSITION: [number, number, number] = [0, 0.06, -42.62]
export const CLUB_CREATOR_DJ_ROTATION: [number, number, number] = [0, 0, 0]

/** Local offsets from CLUB_DJ_BOOTH_POSITION — keep collision in sync with ClubProps */
export const CLUB_DJ_BOOTH_LAYOUT = {
  counter: { offsetZ: 0.95, width: 7.8, height: 0.76, depth: 1.45 },
  sideCabinet: { offsetX: 3.75, offsetZ: -0.12, width: 0.72, height: 1.45, depth: 1.25 },
} as const

const DARK: VrmSculpturePedestal = 'dark'

/** 金色の Meebit 像 */
export const CLUB_VRM_SCULPTURE_PLACEMENTS: ReadonlyArray<VrmSculpturePlacement> = [
  { meebitId: 11143, position: [-13.5, 0, 51], pedestal: DARK },
  { meebitId: 17600, position: [13.5, 0, 51], pedestal: DARK },
  { meebitId: 605, position: [-52, 0, 26], pedestal: DARK },
  { meebitId: 11796, position: [52, 0, 26], pedestal: DARK },
  { meebitId: 8506, position: [-45, 0, -34], pedestal: DARK },
  { meebitId: 7347, position: [45, 0, -34], pedestal: DARK },
]

export type HintLandmark = {
  x: number
  z: number
  phrases: string[]
}

const STATUE_HINTS: Record<ClubZone, string> = {
  entrance: 'near a gold Meebit statue at the entrance',
  front: 'near a gold Meebit statue',
  center: 'near a gold Meebit statue',
  back: 'near a gold Meebit statue in the back',
  west: 'near the gold Meebit statue in the Red Lounge',
  east: 'near the gold Meebit statue in the Blue Lounge',
}

export function buildClubHintLandmarks(): HintLandmark[] {
  const at = (position: readonly [number, number, number], phrase: string): HintLandmark => ({
    x: position[0],
    z: position[2],
    phrases: [phrase],
  })
  return [
    ...CLUB_FEATURES.map(({ position, hint }) => at(position, hint)),
    ...CLUB_LOUNGE_PLACEMENTS.map(({ position, tone }) =>
      at(position, tone === 'red' ? 'near the red sofas' : 'near the blue sofas'),
    ),
    at(CLUB_BAR_PLACEMENTS[0].position, 'near the pink bar'),
    at(CLUB_BAR_PLACEMENTS[1].position, 'near the blue bar'),
    ...CLUB_VRM_SCULPTURE_PLACEMENTS.map(({ position }) =>
      at(position, STATUE_HINTS[getClubZone(position[0], position[2])]),
    ),
    at(CLUB_CREATOR_DJ_POSITION, 'near the DJ booth'),
  ]
}

export function getClubVrmSculptureMeebitIds() {
  return CLUB_VRM_SCULPTURE_PLACEMENTS.map((placement) => placement.meebitId)
}

/** Collision footprint per prop type — kept in sync with ClubProps geometry. */
export const CLUB_COLLISION = {
  djBooth: CLUB_DJ_BOOTH_LAYOUT,
  sculpture: { width: 2.8, depth: 2.8 },
} as const

/** Map local footprint to world XZ when Y-rotated ~±90° */
export function clubWorldFootprint(
  localWidth: number,
  localDepth: number,
  rotationY: number,
): { width: number; depth: number } {
  const swap = Math.abs(Math.cos(rotationY)) < 0.5
  return swap
    ? { width: localDepth, depth: localWidth }
    : { width: localWidth, depth: localDepth }
}
