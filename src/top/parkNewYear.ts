/**
 * Meebits Park のお正月（1/1〜1/7）。
 * Plaza だけ。年の数字を置き、夕方と夜はそのまわりで小さな花火を上げる。建物や地面は変えない。
 */
const LAST_DAY = 7

/** 端末ローカルの 1/1〜1/7 */
export function isParkNewYearSeason(now = new Date()): boolean {
  return now.getMonth() === 0 && now.getDate() <= LAST_DAY
}

/** 年の数字を置く場所（噴水の手前。見た目・当たり判定で共有） */
export const NEW_YEAR_SIGN_POSITION: [number, number, number] = [0, 0, 9.4]
export const NEW_YEAR_SIGN_HALF_X = 2.2
export const NEW_YEAR_SIGN_HALF_Z = 0.42

export type FireworkSite = { x: number; y: number; z: number; radius: number }

/**
 * 花火が開く場所。年の数字のすぐ上と左右だけ。
 * ふだんのカメラは見下ろしていて空が映らないので、画面に入る低い所で開かせる。
 */
export const FIREWORK_SITES: readonly FireworkSite[] = [
  { x: -3, y: 2.2, z: 9.2, radius: 1.05 },
  { x: 3, y: 2.3, z: 9.2, radius: 1.05 },
  { x: -1.5, y: 2.9, z: 9, radius: 1.15 },
  { x: 1.5, y: 3, z: 9, radius: 1.15 },
  { x: 0, y: 3.1, z: 9, radius: 1.25 },
]
