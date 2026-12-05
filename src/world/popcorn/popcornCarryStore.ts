import { create } from 'zustand'
import { POPCORN_FLAVORS, type PopcornFlavorId } from './popcornFlavors'

/**
 * いま左手に持っているポップコーンの味（null = 手ぶら）。
 * アトラクションはページ遷移なので sessionStorage で引き継ぐ（パーク⇄各アトラクション）。
 * パークに新しく入り直したときだけ手ぶらに戻す（TopApp の入園処理）。
 */
const STORAGE_KEY = 'meebits.popcornCarry'

function readStored(): PopcornFlavorId | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    // 旧形式（'1'）は塩として扱う
    if (raw in POPCORN_FLAVORS) return raw as PopcornFlavorId
    return 'salt'
  } catch {
    return null
  }
}

function writeStored(flavor: PopcornFlavorId | null) {
  if (typeof sessionStorage === 'undefined') return
  try {
    if (flavor) sessionStorage.setItem(STORAGE_KEY, flavor)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    // 保存できなくても、そのページ内では持ったまま
  }
}

type PopcornCarryState = {
  flavor: PopcornFlavorId | null
  holding: boolean
  setFlavor: (flavor: PopcornFlavorId | null) => void
}

const initial = readStored()

export const usePopcornCarryStore = create<PopcornCarryState>((set) => ({
  flavor: initial,
  holding: initial != null,
  setFlavor: (flavor) => {
    writeStored(flavor)
    set({ flavor, holding: flavor != null })
  },
}))
