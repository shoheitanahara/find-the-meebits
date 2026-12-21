/**
 * パークの「おやつ」系の小物: Meebits ドリンク自販機（＋リサイクルボックス）と風船スタンド。
 * どちらも無人で、E / タップで使う。位置はエリアごと（ポップコーンワゴン・マップ看板の外側）。
 */
import { createSeededRng, getUtcDateKey, hashStringToSeed } from '../dailyFeatured'
import type { ParkZoneId } from '../parkZones'
import { PARK_NPC_POPCORN_RATE, npcHoldsPopcorn } from '../../world/popcorn/npcPopcorn'

export type DrinkId = 'cola' | 'cocoa' | 'matcha' | 'ramune' | 'grape' | 'peach' | 'mango'

export type DrinkInfo = {
  label: { en: string; ja: string }
  /** 缶の地色 */
  can: string
  /** 帯・ロゴの差し色 */
  accent: string
}

export const DRINKS: Record<DrinkId, DrinkInfo> = {
  cola: { label: { en: 'Meebits Cola', ja: 'ミービッツコーラ' }, can: '#c8323a', accent: '#f4efe6' },
  cocoa: { label: { en: 'Summit Cocoa', ja: 'サミットココア' }, can: '#6b4330', accent: '#f1d9b8' },
  matcha: { label: { en: 'Matcha Soda', ja: '抹茶ソーダ' }, can: '#4f7d4a', accent: '#eef3e0' },
  ramune: { label: { en: 'Ramune Splash', ja: 'ラムネスプラッシュ' }, can: '#4aa3d6', accent: '#f2fbff' },
  grape: { label: { en: 'Cosmic Grape', ja: 'コズミックグレープ' }, can: '#5b3d8f', accent: '#e6dcff' },
  peach: { label: { en: 'Peach Fizz', ja: 'ピーチフィズ' }, can: '#e98a9a', accent: '#fff1f1' },
  mango: { label: { en: 'Jungle Mango', ja: 'ジャングルマンゴー' }, can: '#e59a2b', accent: '#fff6df' },
}

export type BalloonColorId = 'red' | 'blue' | 'yellow' | 'green' | 'pink' | 'purple' | 'logo'

export const BALLOON_COLORS: Record<BalloonColorId, { color: string; label: { en: string; ja: string } }> = {
  red: { color: '#e0474c', label: { en: 'red', ja: '赤' } },
  blue: { color: '#3f8ee0', label: { en: 'blue', ja: '青' } },
  yellow: { color: '#f2c94c', label: { en: 'yellow', ja: '黄色' } },
  green: { color: '#55b86a', label: { en: 'green', ja: '緑' } },
  pink: { color: '#f08bb8', label: { en: 'pink', ja: 'ピンク' } },
  purple: { color: '#9b6ad6', label: { en: 'purple', ja: '紫' } },
  /** Meebits ロゴ入り（白地） */
  logo: { color: '#f4f1ea', label: { en: 'Meebits logo', ja: 'Meebits ロゴ' } },
}

const BALLOON_ORDER: readonly BalloonColorId[] = ['red', 'blue', 'yellow', 'green', 'pink', 'purple']

export type TreatSpots = {
  drink: DrinkId
  /** 自販機の中心（正面 = +Z、カメラ側） */
  vending: [number, number, number]
  /** リサイクルボックス（自販機の右） */
  recycle: [number, number, number]
  /** 風船スタンド中心 */
  balloon: [number, number, number]
}

function spots(drink: DrinkId, vx: number, vz: number, bx: number, bz: number): TreatSpots {
  return {
    drink,
    vending: [vx, 0, vz],
    recycle: [vx + 1.05, 0, vz + 0.1],
    balloon: [bx, 0, bz],
  }
}

export const TREAT_SPOTS: Record<ParkZoneId, TreatSpots> = {
  plaza: spots('cola', 10.9, 11.7, -12.6, 11.6),
  mountain: spots('cocoa', 10.9, 11.7, -12.6, 11.6),
  culture: spots('matcha', 10.9, 11.7, -12.6, 11.6),
  sea: spots('ramune', 12.6, 7.8, -12.5, 6.5),
  astro: spots('grape', 10.9, 11.7, -12.6, 11.6),
  musicArt: spots('peach', 10.9, 11.7, -12.6, 11.6),
  jungle: spots('mango', -13.6, 11.8, 2.8, 12.6),
}

export function getTreatSpots(zoneId: ParkZoneId): TreatSpots {
  return TREAT_SPOTS[zoneId]
}

/** 当たり判定・使える距離 */
export const VENDING_HALF_X = 0.55
export const VENDING_HALF_Z = 0.42
export const RECYCLE_RADIUS = 0.3
export const BALLOON_STAND_RADIUS = 0.42
export const TREAT_INTERACT_DISTANCE = 1.6

/** 今日の風船の色（スタンドに並ぶ 3 色 ＋ ロゴ入り） */
export function getTodaysBalloonColors(zoneId: ParkZoneId, now = new Date()): BalloonColorId[] {
  const rng = createSeededRng(hashStringToSeed(`meebits-balloons:${zoneId}:${getUtcDateKey(now)}`))
  const pool = [...BALLOON_ORDER]
  const picked: BalloonColorId[] = []
  while (picked.length < 3) {
    picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
  }
  return [...picked, 'logo']
}

/** 番号ごとに固定の擬似乱数（0..1） */
function hash01(n: number, salt: number) {
  const v = Math.sin((n + salt * 7919) * 12.9898) * 43758.5453
  return v - Math.floor(v)
}

/**
 * 来場者の持ち物は 1 人 1 つまで（ポップコーン・缶・風船のどれか）。
 * ポップコーンの人（約 2 割）はそのまま、残りの人から缶（約 1 割）、さらに残りから風船（約 1 割）。
 */
export function npcHoldsDrink(meebitNumber: number): boolean {
  if (npcHoldsPopcorn(meebitNumber, PARK_NPC_POPCORN_RATE)) return false
  return hash01(meebitNumber, 3) < 0.12
}

/** 風船を持っている来場者なら、その色（ポップコーン・缶の人は持たない） */
export function npcBalloonColor(meebitNumber: number): BalloonColorId | null {
  if (npcHoldsPopcorn(meebitNumber, PARK_NPC_POPCORN_RATE) || npcHoldsDrink(meebitNumber)) return null
  if (hash01(meebitNumber, 5) >= 0.12) return null
  const all = Object.keys(BALLOON_COLORS) as BalloonColorId[]
  return all[Math.floor(hash01(meebitNumber, 9) * all.length)]
}
