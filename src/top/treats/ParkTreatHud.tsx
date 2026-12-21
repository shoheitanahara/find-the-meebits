import { useEffect } from 'react'
import { useDialogueStore } from '../../dialogue/dialogueStore'
import { useTopStore } from '../topStore'
import { useTreatToastStore } from './treatToastStore'

/** 自販機・風船スタンドのひとこと（上部に数秒だけ出すトースト） */
export function ParkTreatHud() {
  const toastText = useTreatToastStore((state) => state.text)
  const toastId = useTreatToastStore((state) => state.id)
  const isDialogueOpen = useDialogueStore((state) => state.isOpen)
  const aboutBrowserOpen = useTopStore((state) => state.aboutBrowserOpen)

  // 別のページ（アトラクション）から戻ったときなど、トーストは持ち越さない
  useEffect(() => () => useTreatToastStore.getState().hide(), [])

  if (!toastText || isDialogueOpen || aboutBrowserOpen) return null

  return (
    <div className="pointer-events-none absolute inset-x-0 top-24 z-30 flex justify-center px-4">
      <div
        key={toastId}
        className="rounded-full border border-white/25 bg-[#080912]/85 px-5 py-2 text-sm font-bold text-[#f4ead2] shadow-xl backdrop-blur-md"
      >
        {toastText}
      </div>
    </div>
  )
}
