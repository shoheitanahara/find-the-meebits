/**
 * Starlight Rush 日替わり僚機（横切る 3 機）。
 * UTC 日付固定。星（正面から +Z）とは別ルートで、前方の上空を左右に横切る。
 */

import { CREATOR_MEEBIT_ID } from '../game/gameConfig'
import {
  createSeededRng,
  getUtcDateKey,
  hashStringToSeed,
  MEEBIT_ID_MAX,
} from '../top/dailyFeatured'
import { STARLIGHT_RUSH } from './config'

export type StarlightFlybyPilot = {
  meebitNumber: number
  /** 横切る向き: 1 = 左→右、-1 = 右→左 */
  direction: 1 | -1
  /** 横切る奥行き（ライドローカル z） */
  depthZ: number
  y: number
  spawnAtSec: number
  /** 横移動の速さ（ライドローカル単位/秒） */
  speed: number
  /** 射撃ポーズの微差（見た目用） */
  aimPitch: number
}

export type DailyStarlightFlyby = {
  dateKey: string
  pilots: StarlightFlybyPilot[]
}

let memoryCache: DailyStarlightFlyby | null = null

export function getDailyStarlightFlyby(dateKey = getUtcDateKey()): DailyStarlightFlyby {
  if (memoryCache?.dateKey === dateKey) return memoryCache

  const { flyby } = STARLIGHT_RUSH
  const rng = createSeededRng(hashStringToSeed(`meebits-starlight-flyby:${dateKey}`))
  const used = new Set<number>([CREATOR_MEEBIT_ID])
  const pilots: StarlightFlybyPilot[] = []
  // 向きは毎回交互（同じ側からばかり来ないように）。最初の向きは日替わり
  const firstDirection: 1 | -1 = rng() < 0.5 ? 1 : -1

  for (let i = 0; i < flyby.count; i += 1) {
    let meebitNumber = 1
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const id = 1 + Math.floor(rng() * MEEBIT_ID_MAX)
      if (used.has(id)) continue
      meebitNumber = id
      used.add(id)
      break
    }

    const direction: 1 | -1 = i % 2 === 0 ? firstDirection : (-firstDirection as 1 | -1)
    const depthZ = lerp(flyby.depthZ[0], flyby.depthZ[1], rng())
    const y = lerp(flyby.heightY[0], flyby.heightY[1], rng())
    const spawnAtSec =
      flyby.spawnAtSec[i]! + (rng() - 0.5) * 2 * flyby.spawnJitterSec
    const speed = flyby.crossSpeed + (rng() - 0.5) * 2 * flyby.speedJitter
    const aimPitch = (rng() - 0.5) * 0.12

    pilots.push({
      meebitNumber,
      direction,
      depthZ,
      y,
      spawnAtSec: Math.max(4, Math.min(STARLIGHT_RUSH.gameDurationSec - 10, spawnAtSec)),
      speed: Math.max(5.5, speed),
      aimPitch,
    })
  }

  memoryCache = { dateKey, pilots }
  return memoryCache
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}
