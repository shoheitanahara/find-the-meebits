/**
 * Starlight Rush 日替わりコース。
 * UTC 日付シードで「巡航パターン × ゼニス接近パターン」を選び、制御点を揺らす。
 * Z 方向の間隔は固定（ライドの尺・速度感は日によって変えない）。
 * 出発直後と到着直前は直線に固定し、駅ベイへの出入りを安定させる。
 */

import { Vector3 } from 'three'
import { createSeededRng, getUtcDateKey, hashStringToSeed } from '../top/dailyFeatured'

export const STARLIGHT_CRUISE_PATTERNS = ['slalom', 'corkscrew', 'coaster', 'sweep'] as const
export const STARLIGHT_FINALE_PATTERNS = ['zigzag', 'spiral', 'dive'] as const

export type StarlightCruisePattern = (typeof STARLIGHT_CRUISE_PATTERNS)[number]
export type StarlightFinalePattern = (typeof STARLIGHT_FINALE_PATTERNS)[number]

export type DailyStarlightRoute = {
  dateKey: string
  cruise: StarlightCruisePattern
  finale: StarlightFinalePattern
  points: Vector3[]
  /** 通過リングの progress（0..1） */
  ringProgress: number[]
}

/** 制御点の Z（21 点）。index 0 = 出発、20 = 到着ベイ手前。 */
const Z_STEPS = [
  36, 24, 12, 0, -12, -24, -36, -48, -60, -72, -84, -96, -108, -118, -128, -138, -148, -158, -166,
  -172, -180,
] as const

const CRUISE_FIRST = 2
const CRUISE_LAST = 12
const FINALE_FIRST = 13
const FINALE_LAST = 17

/** 天体（太陽・氷惑星）に近い区間は横振れを抑える */
const NEAR_CELESTIAL_Z = -70

let memoryCache: DailyStarlightRoute | null = null

export function getDailyStarlightRoute(dateKey = getUtcDateKey()): DailyStarlightRoute {
  if (memoryCache?.dateKey === dateKey) return memoryCache

  const rng = createSeededRng(hashStringToSeed(`meebits-starlight-route:${dateKey}`))
  const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)] ?? list[0]!
  const sign = () => (rng() < 0.5 ? -1 : 1)
  const jitter = (amount: number) => (rng() - 0.5) * 2 * amount

  const cruise = pick(STARLIGHT_CRUISE_PATTERNS)
  const finale = pick(STARLIGHT_FINALE_PATTERNS)
  const cruiseSign = sign()
  const cruisePhase = rng() * Math.PI * 2
  const finaleSign = sign()
  const finalePhase = rng() * Math.PI * 2

  const points: Vector3[] = []

  // 出発: ベイから真っ直ぐ出る
  points.push(new Vector3(0, 3, Z_STEPS[0]))
  points.push(new Vector3(jitter(1.2), 3, Z_STEPS[1]))

  for (let i = CRUISE_FIRST; i <= CRUISE_LAST; i += 1) {
    const k = i - CRUISE_FIRST
    let x = 0
    let y = 5
    if (cruise === 'slalom') {
      x = cruiseSign * (k % 2 === 0 ? 1 : -1) * (5 + rng() * 3)
      y = 3.5 + rng() * 4.5
    } else if (cruise === 'corkscrew') {
      const angle = cruisePhase + k * 0.95 * cruiseSign
      x = 7 * Math.cos(angle)
      y = 6 + 3.2 * Math.sin(angle)
    } else if (cruise === 'coaster') {
      x = cruiseSign * 3.2 * Math.sin(k * 0.7 + cruisePhase)
      y = 6.3 + 4.6 * Math.sin(k * 1.15 + cruisePhase)
    } else {
      x = cruiseSign * 11 * Math.sin(k * 0.42 + cruisePhase)
      y = 5.2 + 1.6 * Math.sin(k * 0.9 + cruisePhase)
    }
    x += jitter(1)
    y += jitter(0.6)

    // 出発直後はなだらかに振り始める
    const ramp = k === 0 ? 0.4 : k === 1 ? 0.75 : 1
    x *= ramp
    y = 3 + (y - 3) * ramp

    const z = Z_STEPS[i]
    const xLimit = z > NEAR_CELESTIAL_Z ? 10 : 13
    points.push(new Vector3(clamp(x, -xLimit, xLimit), clamp(y, 1.6, 11), z))
  }

  for (let i = FINALE_FIRST; i <= FINALE_LAST; i += 1) {
    const j = i - FINALE_FIRST
    let x = 0
    let y = 7.5
    if (finale === 'zigzag') {
      x = finaleSign * (j % 2 === 0 ? 1 : -1) * (14 + rng() * 6)
      y = 6.2 + rng() * 3.3
    } else if (finale === 'spiral') {
      const angle = finalePhase + j * 1.25 * finaleSign
      x = 13 * Math.cos(angle)
      y = 8 + 3.8 * Math.sin(angle)
    } else {
      x = finaleSign * (j % 2 === 0 ? 1 : -1) * (9 + rng() * 3)
      y = j % 2 === 0 ? 11 + rng() : 3 + rng()
    }
    points.push(new Vector3(clamp(x + jitter(0.8), -20, 20), clamp(y, 2.5, 12.5), Z_STEPS[i]))
  }

  // 到着: 最後に一振りしてから直線でベイへ
  const settleX = -Math.sign(points[points.length - 1]!.x || 1) * (6 + rng() * 4)
  points.push(new Vector3(settleX, 8, Z_STEPS[18]))
  points.push(new Vector3(settleX * 0.22, 7.5, Z_STEPS[19]))
  points.push(new Vector3(0, 7.5, Z_STEPS[20]))

  const ringProgress = [0.28 + rng() * 0.12, 0.55 + rng() * 0.13]
  if (rng() < 0.6) ringProgress.push(0.74 + rng() * 0.06)

  memoryCache = { dateKey, cruise, finale, points, ringProgress }
  return memoryCache
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}
