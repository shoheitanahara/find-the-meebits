import { useEffect } from 'react'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { getLocale } from '../i18n/locale'
import { ui } from '../i18n/ui'
import { usePlayerStore } from '../stores/playerStore'
import { ParkDialogueFrame } from '../top/ParkDialogueFrame'
import { DIALOGUE_BOX_POSITION_ATTRACTION } from '../ui/dialogueChrome'
import { InspectIcon } from '../ui/mobile/MobileActionIcons'
import { playSfx } from '../ui/sfx'
import {
  advanceConcession,
  closeConcession,
  getAttendantMeebitId,
  openConcession,
  selectConcessionChoice,
  useConcessionStore,
} from './concessionStore'

const ROLES = {
  bar: { en: 'Bartender', ja: 'バーテンダー' },
  vending: { en: 'Vending Machine', ja: '自販機' },
  popcorn: { en: 'Popcorn Vendor', ja: 'ポップコーン屋さん' },
} as const

const PREVIOUS_KEYS = ['ArrowLeft', 'ArrowUp', 'KeyA', 'KeyW']
const NEXT_KEYS = ['ArrowRight', 'ArrowDown', 'KeyD', 'KeyS']

function handleKeyDown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const { near, open } = useConcessionStore.getState()
  if (!open && (event.code !== 'KeyE' || !near)) return
  event.preventDefault()
  event.stopImmediatePropagation()
  if (!open) {
    if (!event.repeat) openConcession()
    return
  }
  if (event.code === 'Escape') {
    closeConcession()
  } else if (event.code === 'Enter' || event.code === 'KeyE' || event.code === 'Space') {
    if (!event.repeat) advanceConcession()
  } else {
    const dialogue = useDialogueStore.getState()
    const count = dialogue.lines[dialogue.currentIndex]?.choices?.length ?? 0
    const step = PREVIOUS_KEYS.includes(event.code) ? -1 : NEXT_KEYS.includes(event.code) ? 1 : 0
    if (!count || !step) return
    dialogue.setChoiceIndex((dialogue.choiceIndex + step + count) % count)
    playSfx('uiClick')
  }
}

/** 売店の案内ボタンと、パークと同じ吹き出し。キー操作もパークの会話と同じ */
export function ConcessionUi() {
  const near = useConcessionStore((state) => state.near)
  const open = useConcessionStore((state) => state.open)
  const t = ui()

  useEffect(() => {
    // 座る（E）・早送り・ミュートなどより先に受け取る
    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
      closeConcession()
      useConcessionStore.getState().setNear(null, null)
    }
  }, [])

  if (open) return <ConcessionDialogue />
  if (!near) return null
  const isVending = near.kind === 'vending'
  return (
    <>
      {/* PC: パークの ParkInteractionPrompt と同じ */}
      <div className="pointer-events-none absolute inset-x-0 bottom-28 hidden justify-center lg:flex">
        <div className="rounded-full border border-[#d4b46a]/45 bg-[#080912]/85 px-5 py-2 text-sm font-bold text-[#f4ead2] shadow-xl backdrop-blur-md">
          {isVending ? t.pressETreat.vending : t.pressEInspect}
        </div>
      </div>
      {/* スマホ: パークと同じ丸いボタン。右下は音量・座るボタンが使うので、その上に出す */}
      <button
        type="button"
        className="pointer-events-auto absolute bottom-[calc(max(1rem,env(safe-area-inset-bottom))_+_12rem)] right-4 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 border-[#e0b04a]/60 bg-neutral-950/85 text-white shadow-2xl backdrop-blur-md active:scale-95 lg:hidden"
        onClick={openConcession}
      >
        <InspectIcon />
        <span className="mt-1 text-[0.6rem] font-black uppercase tracking-[0.15em]">
          {isVending ? t.treatAction.vending : t.inspectAction}
        </span>
      </button>
    </>
  )
}

function ConcessionDialogue() {
  const venue = useConcessionStore((state) => state.venue)
  const open = useConcessionStore((state) => state.open)
  const lines = useDialogueStore((state) => state.lines)
  const currentIndex = useDialogueStore((state) => state.currentIndex)
  const choiceIndex = useDialogueStore((state) => state.choiceIndex)
  const playerMeebitNumber = usePlayerStore((state) => state.meebitNumber)
  const setMeebitNumber = usePlayerStore((state) => state.setMeebitNumber)
  const t = ui()
  const currentLine = lines[currentIndex]
  if (!venue || !open || !currentLine) return null

  const meebitNumber = open.kind === 'vending' ? null : getAttendantMeebitId(venue, open.id)
  return (
    <ParkDialogueFrame
      positionClassName={DIALOGUE_BOX_POSITION_ATTRACTION}
      role={ROLES[open.kind][getLocale() === 'ja' ? 'ja' : 'en']}
      name={meebitNumber == null ? 'Meebits Drinks' : `Meebit #${meebitNumber}`}
      meebitNumber={meebitNumber}
      isCurrentAvatar={playerMeebitNumber === meebitNumber}
      currentLine={currentLine.text}
      currentIndex={currentIndex}
      linesLength={lines.length}
      onClose={closeConcession}
      onNext={advanceConcession}
      onUseAvatar={() => {
        if (meebitNumber == null) return
        playSfx('uiConfirm')
        setMeebitNumber(meebitNumber)
      }}
      yourAvatarLabel={t.yourAvatar}
      useAvatarLabel={t.useThisAvatar}
      closeLabel={t.close}
      nextLabel={currentIndex >= lines.length - 1 ? t.done : t.nextLine}
      choices={currentLine.choices}
      choiceIndex={choiceIndex}
      onSelectChoice={selectConcessionChoice}
    />
  )
}
