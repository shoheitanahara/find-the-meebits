import { create } from 'zustand'
import { getSharedTimeOfDay, rememberParkTimeOfDay } from '../park/outdoorTimeOfDay'
import { resetParkPlayerWorld } from './parkPlayerWorld'
import {
  getParkTimeOfDayFromDate,
  type ParkTimeOfDay,
} from './parkTimeOfDay'
import {
  DEFAULT_PARK_ZONE,
  getParkZone,
  readStoredParkZone,
  writeStoredParkZone,
  type ParkZoneId,
} from './parkZones'

/** E で使える小物（ポップコーンのゴミ箱・自販機・リサイクル・風船スタンド） */
export type PopcornSpot = 'trash' | 'vending' | 'recycle' | 'balloon'

export type AttractionId =
  | 'find'
  | 'traits'
  | 'street'
  | 'mountain'
  | 'neon'
  | 'runway'
  | 'closet'
  | 'sergito'
  | 'shooting'
  | 'starlight'
  | 'cinema'
  | 'podcast'
  | 'hiphop'
  | 'learnArt'
  | 'jazzBar'
  | 'pfp'
  | 'fishing'
  | 'opensea'

type TopState = {
  started: boolean
  meebitNumber: number
  nearestAttraction: AttractionId | null
  nearestGateId: string | null
  /** Culture の About Meebits 看板に近づいているか */
  nearestAboutBoard: boolean
  /** アプリ内ブラウザ表示中 */
  aboutBrowserOpen: boolean
  /** Plaza のポップコーン用ゴミ箱のそば（E で捨てる） */
  nearestPopcornSpot: PopcornSpot | null
  activeZoneId: ParkZoneId
  /** ゾーン切替中の短いフェード用 */
  zoneTransitioning: boolean
  /** 朝／昼／夕／夜。初期は現行 look と同じ夜 */
  timeOfDay: ParkTimeOfDay
  start: (
    meebitNumber: number,
    spawn?: { x?: number; z?: number; rotationY?: number; zoneId?: ParkZoneId },
  ) => void
  setMeebitNumber: (meebitNumber: number) => void
  setNearestAttraction: (attraction: AttractionId | null) => void
  setNearestGateId: (gateId: string | null) => void
  setNearestAboutBoard: (nearestAboutBoard: boolean) => void
  setAboutBrowserOpen: (aboutBrowserOpen: boolean) => void
  setNearestPopcornSpot: (spot: PopcornSpot | null) => void
  setActiveZone: (zoneId: ParkZoneId, spawn?: { x: number; z: number; rotationY: number }) => void
  setZoneTransitioning: (zoneTransitioning: boolean) => void
  setTimeOfDay: (timeOfDay: ParkTimeOfDay) => void
}

export const useTopStore = create<TopState>((set) => ({
  started: false,
  meebitNumber: 4274,
  nearestAttraction: null,
  nearestGateId: null,
  nearestAboutBoard: false,
  aboutBrowserOpen: false,
  nearestPopcornSpot: null,
  activeZoneId: readStoredParkZone(),
  zoneTransitioning: false,
  timeOfDay: getSharedTimeOfDay(),
  start: (meebitNumber, spawn) => {
    const zoneId = spawn?.zoneId ?? DEFAULT_PARK_ZONE
    const zone = getParkZone(zoneId)
    writeStoredParkZone(zoneId)
    resetParkPlayerWorld(
      spawn?.x ?? zone.spawn.x,
      spawn?.z ?? zone.spawn.z,
      spawn?.rotationY ?? zone.spawn.rotationY,
    )
    set({
      started: true,
      meebitNumber,
      activeZoneId: zoneId,
      nearestAttraction: null,
      nearestGateId: null,
      nearestAboutBoard: false,
      aboutBrowserOpen: false,
      nearestPopcornSpot: null,
      zoneTransitioning: false,
    })
  },
  setMeebitNumber: (meebitNumber) => set({ meebitNumber }),
  setNearestAttraction: (nearestAttraction) => set({ nearestAttraction }),
  setNearestGateId: (nearestGateId) => set({ nearestGateId }),
  setNearestAboutBoard: (nearestAboutBoard) => set({ nearestAboutBoard }),
  setAboutBrowserOpen: (aboutBrowserOpen) => set({ aboutBrowserOpen }),
  setNearestPopcornSpot: (nearestPopcornSpot) => set({ nearestPopcornSpot }),
  setActiveZone: (zoneId, spawn) => {
    const zone = getParkZone(zoneId)
    writeStoredParkZone(zoneId)
    resetParkPlayerWorld(
      spawn?.x ?? zone.spawn.x,
      spawn?.z ?? zone.spawn.z,
      spawn?.rotationY ?? zone.spawn.rotationY,
    )
    set({
      activeZoneId: zoneId,
      nearestAttraction: null,
      nearestGateId: null,
      nearestAboutBoard: false,
      aboutBrowserOpen: false,
      nearestPopcornSpot: null,
    })
  },
  setZoneTransitioning: (zoneTransitioning) => set({ zoneTransitioning }),
  setTimeOfDay: (timeOfDay) => {
    // アトラクション（Mt. Meeb・フィッシング）でも同じ時間帯にする
    rememberParkTimeOfDay(timeOfDay)
    set({ timeOfDay })
  },
}))
