/**
 * パークの「おやつ」系の小物: Meebits ドリンク自販機（＋リサイクルボックス）と風船スタンド。
 * どちらも無人で、E / タップで使う。位置はエリアごと（ポップコーンワゴン・マップ看板の外側）。
 */
import { createSeededRng, getUtcDateKey, hashStringToSeed } from '../dailyFeatured'
import type { ParkZoneId } from '../parkZones'
import { PARK_NPC_POPCORN_RATE, npcHoldsPopcorn } from '../../world/popcorn/npcPopcorn'

export type DrinkId =
  | 'cola'
  | 'cocoa'
  | 'matcha'
  | 'ramune'
  | 'grape'
  | 'peach'
  | 'mango'
  | 'snoutzOrange'
  | 'snoutzMonogram'
  | 'stylizedSunset'
  | 'punkLime'
  | 'glyphBlue'

/**
 * ドリンクのブランド。Meebits のほかに、別ブランドの自販機がある。
 * - Snoutz: 白×オレンジ。横長の鼻（鼻の穴 2 つ）のロゴ（Culture）
 * - Stylized: ラベンダー×4 色のストライプ（Music & Art）
 * - Zombie Punk: 薄い緑にゾンビの顔（Jungle）
 * - Glyph: 白に紺のピクセルの紋様（Astro）
 */
export type DrinkBrand = 'meebits' | 'snoutz' | 'stylized' | 'punk' | 'glyph'

export type DrinkInfo = {
  label: { en: string; ja: string }
  /** 缶の地色 */
  can: string
  /** 帯・ロゴの差し色 */
  accent: string
  brand: DrinkBrand
  /** 同じブランドの中の柄違い（Snoutz のモノグラム = 白地に紺の鼻のロゴを敷き詰めた柄） */
  pattern?: 'monogram'
}

export const DRINKS: Record<DrinkId, DrinkInfo> = {
  cola: { label: { en: 'Meebits Cola', ja: 'ミービッツコーラ' }, can: '#c8323a', accent: '#f4efe6', brand: 'meebits' },
  cocoa: { label: { en: 'Summit Cocoa', ja: 'サミットココア' }, can: '#6b4330', accent: '#f1d9b8', brand: 'meebits' },
  matcha: { label: { en: 'Matcha Soda', ja: '抹茶ソーダ' }, can: '#4f7d4a', accent: '#eef3e0', brand: 'meebits' },
  ramune: { label: { en: 'Ramune Splash', ja: 'ラムネスプラッシュ' }, can: '#4aa3d6', accent: '#f2fbff', brand: 'meebits' },
  grape: { label: { en: 'Cosmic Grape', ja: 'コズミックグレープ' }, can: '#5b3d8f', accent: '#e6dcff', brand: 'meebits' },
  peach: { label: { en: 'Peach Fizz', ja: 'ピーチフィズ' }, can: '#e98a9a', accent: '#fff1f1', brand: 'meebits' },
  mango: { label: { en: 'Jungle Mango', ja: 'ジャングルマンゴー' }, can: '#e59a2b', accent: '#fff6df', brand: 'meebits' },
  snoutzOrange: {
    label: { en: 'Snoutz Orange Soda', ja: 'スナウツ オレンジソーダ' },
    can: '#f6f4ef',
    accent: '#ee5a24',
    brand: 'snoutz',
  },
  snoutzMonogram: {
    label: { en: 'Snoutz Monogram Soda', ja: 'スナウツ モノグラムソーダ' },
    can: '#f4f3f8',
    accent: '#2b2e4f',
    brand: 'snoutz',
    pattern: 'monogram',
  },
  punkLime: {
    label: { en: 'Zombie Punk Lime Soda', ja: 'ゾンビパンク ライムソーダ' },
    can: '#b7d3ae',
    accent: '#262833',
    brand: 'punk',
  },
  glyphBlue: {
    label: { en: 'Glyph Blue Soda', ja: 'グリフ ブルーソーダ' },
    can: '#f3f3f7',
    accent: '#24263c',
    brand: 'glyph',
  },
  stylizedSunset: {
    label: { en: 'Stylized Sunset Soda', ja: 'スタイライズド サンセットソーダ' },
    can: '#c9cdf4',
    accent: '#3a2fb0',
    brand: 'stylized',
  },
}

/** 自販機の看板・味の名前の文字色（白い缶の Snoutz はオレンジ、Stylized は藍色） */
export function drinkInk(id: DrinkId) {
  const info = DRINKS[id]
  return info.brand === 'meebits' ? info.can : info.accent
}

/** 同じブランドの見本の並び（自販機の 2 段目） */
export const BRAND_LINEUP: Record<DrinkBrand, readonly DrinkId[]> = {
  meebits: ['cola', 'cocoa', 'matcha', 'ramune', 'grape', 'peach', 'mango'],
  snoutz: ['snoutzOrange', 'snoutzMonogram'],
  stylized: ['stylizedSunset'],
  punk: ['punkLime'],
  glyph: ['glyphBlue'],
}

/** 風船の色（どの色にも Meebits ロゴが入る） */
export type BalloonColorId =
  | 'red'
  | 'blue'
  | 'yellow'
  | 'green'
  | 'pink'
  | 'purple'
  | 'white'
  | 'snoutz'
  | 'snoutzMonogram'
  | 'stylized'
  | 'punk'
  | 'glyph'

export const BALLOON_COLORS: Record<BalloonColorId, { color: string; label: { en: string; ja: string } }> = {
  red: { color: '#e0474c', label: { en: 'red', ja: '赤' } },
  blue: { color: '#3f8ee0', label: { en: 'blue', ja: '青' } },
  yellow: { color: '#f2c94c', label: { en: 'yellow', ja: '黄色' } },
  green: { color: '#55b86a', label: { en: 'green', ja: '緑' } },
  pink: { color: '#f08bb8', label: { en: 'pink', ja: 'ピンク' } },
  purple: { color: '#9b6ad6', label: { en: 'purple', ja: '紫' } },
  white: { color: '#f4f1ea', label: { en: 'white', ja: '白' } },
  // ブランドの風船（スタンドに毎日 1 個ずつ）
  snoutz: { color: '#ee5a24', label: { en: 'Snoutz', ja: 'Snoutz' } },
  snoutzMonogram: { color: '#f4f3f8', label: { en: 'Snoutz monogram', ja: 'Snoutz のモノグラム' } },
  punk: { color: '#b7d3ae', label: { en: 'Zombie Punk', ja: 'ゾンビパンク' } },
  glyph: { color: '#f3f3f7', label: { en: 'Glyph', ja: 'グリフ' } },
  stylized: { color: '#c9cdf4', label: { en: 'Stylized', ja: 'Stylized' } },
}

const BALLOON_ORDER: readonly BalloonColorId[] = ['red', 'blue', 'yellow', 'green', 'pink', 'purple', 'white']

export type TreatSpots = {
  drink: DrinkId
  /** 自販機で選べる味（先頭 = drink。1 種類だけの自販機は「もらう？ はい／いいえ」） */
  menu: readonly DrinkId[]
  /** 自販機の中心（正面 = +Z、カメラ側） */
  vending: [number, number, number]
  /** リサイクルボックス（自販機の右） */
  recycle: [number, number, number]
  /** 風船スタンド中心 */
  balloon: [number, number, number]
}

function spots(
  drink: DrinkId,
  vx: number,
  vz: number,
  bx: number,
  bz: number,
  more: readonly DrinkId[] = [],
): TreatSpots {
  return {
    drink,
    menu: [drink, ...more],
    vending: [vx, 0, vz],
    recycle: [vx + 1.05, 0, vz + 0.1],
    balloon: [bx, 0, bz],
  }
}

export const TREAT_SPOTS: Record<ParkZoneId, TreatSpots> = {
  plaza: spots('cola', 10.9, 11.7, -12.6, 11.6, ['ramune', 'peach']),
  mountain: spots('cocoa', 10.9, 11.7, -12.6, 11.6, ['matcha', 'grape']),
  culture: spots('snoutzOrange', 10.9, 11.7, -12.6, 11.6),
  sea: spots('snoutzMonogram', 12.6, 7.8, -12.5, 6.5),
  astro: spots('glyphBlue', 10.9, 11.7, -12.6, 11.6),
  musicArt: spots('stylizedSunset', 10.9, 11.7, -12.6, 11.6),
  jungle: spots('punkLime', 10.9, 11.7, -12.6, 11.6),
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

/** 今日の風船（日替わりの Meebits の 3 色 + Snoutz と Stylized の風船） */
export function getTodaysBalloonColors(zoneId: ParkZoneId, now = new Date()): BalloonColorId[] {
  const rng = createSeededRng(hashStringToSeed(`meebits-balloons:${zoneId}:${getUtcDateKey(now)}`))
  const pool = [...BALLOON_ORDER]
  const picked: BalloonColorId[] = []
  while (picked.length < 3) {
    picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0])
  }
  // Sea の風船スタンドは、Snoutz をモノグラム柄にする（Sea の自販機と同じ柄）
  const extra: BalloonColorId[] = zoneId === 'jungle' ? ['punk'] : zoneId === 'astro' ? ['glyph'] : []
  return [...picked, zoneId === 'sea' ? 'snoutzMonogram' : 'snoutz', 'stylized', ...extra]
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
