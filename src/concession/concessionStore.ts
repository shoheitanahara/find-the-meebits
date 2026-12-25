import { create } from 'zustand'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { getLocale } from '../i18n/locale'
import type { DialogueLine } from '../npc/npcTypes'
import { usePlayerStore } from '../stores/playerStore'
import { createSeededRng, getUtcDateKey, hashStringToSeed } from '../top/dailyFeatured'
import { buildPopcornLines, POPCORN_VENDOR_POOL } from '../top/popcorn'
import { buildVendingPickLines, dropOtherItems } from '../top/treats/interactWithTreats'
import { DRINKS, type DrinkId } from '../top/treats/treatConfig'
import { useTreatCarryStore } from '../top/treats/treatCarryStore'
import { playSfx, unlockAudioIfNeeded } from '../ui/sfx'
import type { ConcessionStand, ConcessionVenue } from './concessionConfig'

type ConcessionState = {
  venue: ConcessionVenue | null
  /** 今使える売店 */
  near: ConcessionStand | null
  /** 会話を開いている売店 */
  open: ConcessionStand | null
  setNear: (venue: ConcessionVenue | null, near: ConcessionStand | null) => void
}

export const useConcessionStore = create<ConcessionState>((set, get) => ({
  venue: null,
  near: null,
  open: null,
  setNear: (venue, near) => {
    if (get().near !== near) set({ venue, near })
  },
}))

/** 会話を開いているあいだは歩かない */
export function isConcessionOpen() {
  return useConcessionStore.getState().open !== null
}

/** 今日の店員（UTC 0:00 で交代。パークのワゴンと同じ候補から） */
export function getAttendantMeebitId(venue: ConcessionVenue, standId: string) {
  const rng = createSeededRng(hashStringToSeed(`concession:${venue}:${standId}:${getUtcDateKey()}`))
  return POPCORN_VENDOR_POOL[Math.floor(rng() * POPCORN_VENDOR_POOL.length)]!
}

/** バー:「何にする？」→ 選んだドリンクを渡してひとこと */
function buildBarLines(menu: readonly DrinkId[]): DialogueLine[] {
  const ja = getLocale() === 'ja'
  const line = (id: string, text: string, choices?: DialogueLine['choices']): DialogueLine => ({
    id: `bar-${id}`,
    text,
    category: 'greeting',
    choices,
  })
  return [
    line('ask', ja ? 'いらっしゃい！ 何にする？' : 'Welcome! What would you like?', [
      ...menu.map((id) => {
        const label = DRINKS[id].label[ja ? 'ja' : 'en']
        return {
          label,
          onSelect: () => {
            // 持てるのは 1 つだけ（ポップコーン・風船は手放す）
            dropOtherItems('drink')
            useTreatCarryStore.getState().setDrink(id)
            playSfx('canRecycle')
            return [line('serve', ja ? `はい、${label}！ 楽しんでね！` : `Here’s your ${label}. Enjoy!`)]
          },
        }
      }),
      {
        label: ja ? 'やめる' : 'Never mind',
        onSelect: () => [line('no', ja ? 'そっか、またいつでも寄ってね！' : 'No problem. Come back anytime!')],
      },
    ]),
  ]
}

function buildLines(stand: ConcessionStand) {
  if (stand.kind === 'popcorn') return buildPopcornLines(stand.flavor, true)
  return stand.kind === 'bar' ? buildBarLines(stand.menu) : buildVendingPickLines(stand.menu)
}

export function openConcession() {
  const { near, open } = useConcessionStore.getState()
  if (!near || open) return
  void unlockAudioIfNeeded()
  playSfx('talk')
  // マウスでも選べるように、視点操作のロックを外す
  if (document.pointerLockElement) document.exitPointerLock()
  usePlayerStore.getState().setMovementLocked(true)
  useConcessionStore.setState({ open: near })
  useDialogueStore.getState().openDialogue(near.id, buildLines(near))
}

export function closeConcession() {
  if (!isConcessionOpen()) return
  useDialogueStore.getState().closeDialogue()
  usePlayerStore.getState().setMovementLocked(false)
  useConcessionStore.setState({ open: null })
}

/** 選択肢を決定。続きのセリフがあれば差し替え、なければ閉じる（パークの会話と同じ） */
export function selectConcessionChoice(index: number) {
  const dialogue = useDialogueStore.getState()
  const choice = dialogue.lines[dialogue.currentIndex]?.choices?.[index]
  if (!choice) return
  playSfx('uiClick')
  const next = choice.onSelect()
  if (next?.length) useDialogueStore.getState().replaceLines(next)
  else closeConcession()
}

export function advanceConcession() {
  const dialogue = useDialogueStore.getState()
  if (dialogue.lines[dialogue.currentIndex]?.choices?.length) selectConcessionChoice(dialogue.choiceIndex)
  else if (!dialogue.nextLine()) closeConcession()
}
