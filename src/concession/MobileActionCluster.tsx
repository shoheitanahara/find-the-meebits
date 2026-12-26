import type { ReactNode } from 'react'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { ui } from '../i18n/ui'
import { dialogueChromeDimClass } from '../ui/dialogueChrome'
import { DoneIcon, InspectIcon, NextIcon } from '../ui/mobile/MobileActionIcons'
import { unlockAudioIfNeeded } from '../ui/sfx'
import { advanceConcession, openConcession, useConcessionStore } from './concessionStore'

/**
 * シアター・クラブ共通の、スマホ右下のボタンの並び。
 * 右下の角は 1 つの場所を共有する。Talk / Next / Done を優先し、
 * 話せる相手がいないときだけ 座る・踊る を出す。その左にミュート、上に ±30。
 */
export function MobileActionCluster({ sound, seek, action }: { sound: ReactNode; seek: ReactNode; action: ReactNode }) {
  const talking = useConcessionStore((state) => state.open !== null)
  const dim = dialogueChromeDimClass(talking)
  return (
    <div className="flex flex-col items-end gap-2">
      <div className={`flex items-end gap-2 ${dim}`}>{seek}</div>
      <div className="flex items-end gap-2.5">
        <div className={dim}>{sound}</div>
        <TalkButton fallback={action} />
      </div>
    </div>
  )
}

const ROUND_BUTTON =
  'pointer-events-auto flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-2 text-white shadow-2xl backdrop-blur-md active:scale-95'
const LABEL = 'mt-1 text-[0.6rem] font-black uppercase tracking-[0.15em]'

/** パークの ParkTalkButton と同じ見た目・同じ流れ。話す相手がいなければ fallback を出す */
function TalkButton({ fallback }: { fallback: ReactNode }) {
  const near = useConcessionStore((state) => state.near)
  const open = useConcessionStore((state) => state.open)
  const isLastLine = useDialogueStore((state) => state.currentIndex >= state.lines.length - 1)
  const t = ui()

  if (open) {
    return (
      <button
        type="button"
        className={`${ROUND_BUTTON} border-white/50 bg-neutral-950/90`}
        onPointerDown={(event) => {
          event.preventDefault()
          void unlockAudioIfNeeded()
          advanceConcession()
        }}
      >
        {isLastLine ? <DoneIcon /> : <NextIcon />}
        <span className={LABEL}>{isLastLine ? t.done : t.nextLine}</span>
      </button>
    )
  }

  if (!near) return fallback

  return (
    <button
      type="button"
      className={`${ROUND_BUTTON} border-[#e0b04a]/60 bg-neutral-950/85`}
      onPointerDown={(event) => {
        event.preventDefault()
        void unlockAudioIfNeeded()
        openConcession()
      }}
    >
      <InspectIcon />
      <span className={LABEL}>{near.kind === 'vending' ? t.treatAction.vending : t.inspectAction}</span>
    </button>
  )
}
