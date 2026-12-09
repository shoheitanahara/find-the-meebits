/**
 * Sergito がおぼえていること（来店をまたいで保存）。
 * - これまで話した回数（あいさつを「ふだん → 常連」へ変える）
 * - 前回いっしょに来た Meebit（ちがう Meebit で来たら、そのことに触れる）
 * - 最近話したセリフ（続けて同じセリフを出さない）
 */
const STORAGE_KEY = 'meebits-sergito-memory-v1'

/** 覚えておく最近のセリフの数 */
const RECENT_LINES_LIMIT = 16

export type SergitoMemory = {
  talks: number
  lastGuest: number | null
  recentLines: string[]
}

export function loadSergitoMemory(): SergitoMemory {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { talks: 0, lastGuest: null, recentLines: [] }
    const data = JSON.parse(raw) as Partial<SergitoMemory>
    return {
      talks: typeof data.talks === 'number' ? data.talks : 0,
      lastGuest: typeof data.lastGuest === 'number' ? data.lastGuest : null,
      recentLines: Array.isArray(data.recentLines)
        ? data.recentLines.filter((line): line is string => typeof line === 'string')
        : [],
    }
  } catch {
    return { talks: 0, lastGuest: null, recentLines: [] }
  }
}

export function rememberSergitoTalk(guest: number, spokenLines: string[] = []) {
  try {
    const current = loadSergitoMemory()
    const recentLines = [...spokenLines, ...current.recentLines.filter((line) => !spokenLines.includes(line))]
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        talks: current.talks + 1,
        lastGuest: guest,
        recentLines: recentLines.slice(0, RECENT_LINES_LIMIT),
      } satisfies SergitoMemory),
    )
  } catch {
    // 保存できなくても会話はできる
  }
}
