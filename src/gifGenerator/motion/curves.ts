/** 位相（0..1）で値が一周する曲線。どれも t=0 と t=1 が速度までつながるので、GIF の継ぎ目が見えない。 */

export const TAU = Math.PI * 2

/** 小数部分。負の値でも 0..1 に入る */
export function wrap01(t: number) {
  return t - Math.floor(t)
}

export type Key = readonly [time: number, value: number]

/**
 * キーフレームをなめらかに結ぶ（単調 3 次補間・周期）。
 * キーの値を行き過ぎないので、足が床にめり込んだり腕が裏返ったりしない。
 */
export function keys(t: number, frames: readonly Key[]) {
  const n = frames.length
  const time = (i: number) => frames[((i % n) + n) % n][0] + Math.floor(i / n)
  const value = (i: number) => frames[((i % n) + n) % n][1]
  const slope = (i: number) => (value(i + 1) - value(i)) / (time(i + 1) - time(i))
  /** 前後の傾きの調和平均。山・谷・平らなところでは 0 */
  const tangent = (i: number) => {
    const a = slope(i - 1)
    const b = slope(i)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }

  let x = wrap01(t)
  if (x < frames[0][0]) x += 1
  let i = n - 1
  while (i > 0 && frames[i][0] > x) i -= 1

  const span = time(i + 1) - time(i)
  const u = (x - time(i)) / span
  const u2 = u * u
  const u3 = u2 * u
  return (
    value(i) * (2 * u3 - 3 * u2 + 1) +
    tangent(i) * span * (u3 - 2 * u2 + u) +
    value(i + 1) * (3 * u2 - 2 * u3) +
    tangent(i + 1) * span * (u3 - u2)
  )
}

/** from〜to の間だけ放物線で跳ぶ（重力と同じ形）。それ以外は 0 */
export function arc(t: number, from: number, to: number, height: number) {
  const u = (wrap01(t) - from) / (to - from)
  return u <= 0 || u >= 1 ? 0 : 4 * height * u * (1 - u)
}
