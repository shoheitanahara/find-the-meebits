/**
 * Trait Hunt の会場 = 宇宙ステーション。
 * 部屋の境目・当たり判定・置き場所は美術館（museumGalleries / worldLandmarks）と共通で、
 * 見た目と呼び名だけがここにある。
 */
import { SCULPTURE_PLACEMENTS, VRM_SCULPTURE_PLACEMENTS, type HintLandmark } from './worldLandmarks'
import { getGalleryAt, type GalleryId } from './museumGalleries'

export type StationLook = {
  /** 案内図の文字 */
  label: string
  /** 壁に入れる名前。null は名前を出さない */
  sign: string | null
  /** 設備の色 */
  wall: string
  floor: string
  /** 足元や縁の灯り */
  glow: string
}

export const STATION_LOOKS: Record<GalleryId, StationLook> = {
  entrance: { label: 'Dock', sign: null, wall: '#4d5c6b', floor: '#5d6b79', glow: '#bfe6ff' },
  center: { label: 'Main Deck', sign: null, wall: '#4d5c6b', floor: '#6c7b8a', glow: '#bfe6ff' },
  yellow: { label: 'Cargo Bay', sign: 'YELLOW CARGO BAY', wall: '#8a6d2c', floor: '#8d8163', glow: '#ffd166' },
  green: { label: 'Greenhouse', sign: 'GREENHOUSE', wall: '#35654a', floor: '#5a7a69', glow: '#7dffb0' },
  blue: { label: 'Blue\nLab', sign: 'BLUE LAB', wall: '#2f5684', floor: '#54708e', glow: '#6cc4ff' },
  red: { label: 'Red\nEngine\nRoom', sign: 'RED ENGINE ROOM', wall: '#84392f', floor: '#8c655e', glow: '#ff8a6b' },
}

export type StationExhibit = 'satellite' | 'capsule' | 'rocket' | 'reactor' | 'dome' | 'telescope' | 'rover' | 'planet'

/** SCULPTURE_PLACEMENTS と同じ並び・同じ場所。どれも会場に 1 つだけ */
const EXHIBITS: ReadonlyArray<{ id: StationExhibit; hint: string }> = [
  { id: 'satellite', hint: 'near the satellite with solar panels' },
  { id: 'capsule', hint: 'near the round-windowed landing capsule' },
  { id: 'rocket', hint: 'near the red and white rocket' },
  { id: 'reactor', hint: 'near the glowing reactor' },
  { id: 'dome', hint: 'near the tree under the dome' },
  { id: 'telescope', hint: 'near the big white telescope' },
  { id: 'rover', hint: 'near the six-wheeled rover' },
  { id: 'planet', hint: 'near the model of a ringed planet' },
]

export function getStationExhibits() {
  return SCULPTURE_PLACEMENTS.map(({ position }, i) => ({ ...EXHIBITS[i], position }))
}

const HOLOGRAM_HINTS: Record<GalleryId, string> = {
  entrance: 'near a Meebit hologram at the dock',
  yellow: 'near a Meebit hologram in the Yellow Cargo Bay',
  center: 'near a Meebit hologram on the Main Deck',
  green: 'near the Meebit hologram in the Greenhouse',
  blue: 'near the Meebit hologram in the Blue Lab',
  red: 'near the Meebit hologram in the Red Engine Room',
}

export function buildStationHintLandmarks(): HintLandmark[] {
  return [
    ...getStationExhibits().map(({ position: [x, , z], hint }) => ({ x, z, phrases: [hint] })),
    ...VRM_SCULPTURE_PLACEMENTS.map(({ position: [x, , z] }) => ({
      x,
      z,
      phrases: [HOLOGRAM_HINTS[getGalleryAt(x, z)]],
    })),
  ]
}
