import { create } from 'zustand'
import { BALLOON_COLORS, DRINKS, type BalloonColorId, type DrinkId } from './treatConfig'

/**
 * 左手の缶ドリンクと、左手首に結んだ風船（null = なし）。持てるのはポップコーンも含めて 1 つだけ。
 * ページ遷移（アトラクション）をまたいでも sessionStorage で持ったまま。
 */
const STORAGE_KEY = 'meebits.treatCarry'

type Stored = { drink: DrinkId | null; balloon: BalloonColorId | null }

function readStored(): Stored {
  const empty: Stored = { drink: null, balloon: null }
  if (typeof sessionStorage === 'undefined') return empty
  try {
    const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<Stored> | null
    if (!raw) return empty
    return {
      drink: raw.drink && raw.drink in DRINKS ? raw.drink : null,
      balloon: raw.balloon && raw.balloon in BALLOON_COLORS ? raw.balloon : null,
    }
  } catch {
    return empty
  }
}

function writeStored(value: Stored) {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
  } catch {
    // 保存できなくても、そのページ内では持ったまま
  }
}

type TreatCarryState = Stored & {
  /** 手放した回数（ほかの物を手にして風船が飛んでいく演出のきっかけ） */
  releasedCount: number
  releasedColor: BalloonColorId | null
  setDrink: (drink: DrinkId | null) => void
  setBalloon: (balloon: BalloonColorId | null) => void
  releaseBalloon: () => void
  clearAll: () => void
}

const initial = readStored()

export const useTreatCarryStore = create<TreatCarryState>((set, get) => ({
  ...initial,
  releasedCount: 0,
  releasedColor: null,
  setDrink: (drink) => {
    const next = { drink, balloon: get().balloon }
    writeStored(next)
    set(next)
  },
  setBalloon: (balloon) => {
    const next = { drink: get().drink, balloon }
    writeStored(next)
    set(next)
  },
  releaseBalloon: () => {
    const color = get().balloon
    if (!color) return
    const next = { drink: get().drink, balloon: null }
    writeStored(next)
    set({ ...next, releasedCount: get().releasedCount + 1, releasedColor: color })
  },
  clearAll: () => {
    const next = { drink: null, balloon: null }
    writeStored(next)
    set(next)
  },
}))
