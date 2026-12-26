/**
 * 美術館の展示室。床・展示壁の色、壁の文字、案内図、会話のヒントがすべてここを参照する。
 * 境目は床の石板（2.5m）の目地に合わせてある。奥 = -Z、入口 = +Z、カメラは常に入口側から見る。
 */
export type GalleryId = 'entrance' | 'yellow' | 'center' | 'green' | 'blue' | 'red'

/** ガラス壁の内側（±50m） */
const HALL_HALF = 50

export const GALLERY_COLUMNS = [-HALL_HALF, -25, 25, HALL_HALF] as const
export const GALLERY_ROWS = [-HALL_HALF, -25, 5, 35, HALL_HALF] as const

export type GalleryLook = {
  /** 壁に入れる名前。null は名前を出さない */
  sign: string | null
  /** 展示壁の色 */
  wall: string
  /** 床の石板に掛ける色 */
  floor: string
}

export const GALLERY_LOOKS: Record<GalleryId, GalleryLook> = {
  entrance: { sign: null, wall: '#e7e5e4', floor: '#ffffff' },
  center: { sign: null, wall: '#e7e5e4', floor: '#ffffff' },
  yellow: { sign: 'YELLOW GALLERY', wall: '#c2963c', floor: '#f6e6bb' },
  green: { sign: 'GREEN GALLERY', wall: '#55775b', floor: '#c9dec7' },
  blue: { sign: 'BLUE GALLERY', wall: '#456a93', floor: '#c0d4ea' },
  red: { sign: 'RED GALLERY', wall: '#a34b3f', floor: '#f1cabf' },
}

export function getGalleryAt(x: number, z: number): GalleryId {
  if (x < GALLERY_COLUMNS[1]) return 'blue'
  if (x > GALLERY_COLUMNS[2]) return 'red'
  if (z > GALLERY_ROWS[3]) return 'entrance'
  if (z > GALLERY_ROWS[2]) return 'yellow'
  if (z < GALLERY_ROWS[1]) return 'green'
  return 'center'
}

/** ガラス壁の外にいるか */
export function isOutsideHall(x: number, z: number) {
  return Math.abs(x) > HALL_HALF || Math.abs(z) > HALL_HALF
}

export type DisplayWall = {
  x: number
  z: number
  width: number
  depth: number
  gallery: GalleryId
}

export const DISPLAY_WALL_HEIGHT = 1.2

/** 低い展示壁。色つきの展示室のものは、上に絵を掛け、正面に展示室の名前を入れる */
export const DISPLAY_WALLS: readonly DisplayWall[] = [
  { x: -35.5, z: -27, width: 15, depth: 4, gallery: 'blue' },
  { x: -36, z: 29, width: 15, depth: 4, gallery: 'blue' },
  { x: 35.5, z: -27, width: 15, depth: 4, gallery: 'red' },
  { x: 36, z: 29, width: 15, depth: 4, gallery: 'red' },
  { x: -9.5, z: -43, width: 12, depth: 3.5, gallery: 'green' },
  { x: 9.5, z: -43, width: 12, depth: 3.5, gallery: 'green' },
  { x: -12.5, z: 28, width: 12, depth: 3.5, gallery: 'yellow' },
  { x: 12.5, z: 28, width: 12, depth: 3.5, gallery: 'yellow' },
  { x: -8.5, z: 44, width: 11, depth: 3.5, gallery: 'entrance' },
  { x: 8.5, z: 44, width: 11, depth: 3.5, gallery: 'entrance' },
]
