import { create } from 'zustand'

/** 自販機・風船スタンドのひとこと（画面上部に数秒だけ出す） */
type TreatToastState = {
  id: number
  text: string | null
  show: (text: string, delayMs?: number) => void
  hide: () => void
}

let hideTimer: number | undefined
let showTimer: number | undefined

export const useTreatToastStore = create<TreatToastState>((set, get) => ({
  id: 0,
  text: null,
  show: (text, delayMs = 0) => {
    window.clearTimeout(showTimer)
    const apply = () => {
      window.clearTimeout(hideTimer)
      set({ id: get().id + 1, text })
      hideTimer = window.setTimeout(() => set({ text: null }), 2600)
    }
    if (delayMs > 0) showTimer = window.setTimeout(apply, delayMs)
    else apply()
  },
  hide: () => {
    window.clearTimeout(hideTimer)
    window.clearTimeout(showTimer)
    set({ text: null })
  },
}))
