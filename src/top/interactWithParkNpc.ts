import { useDialogueStore } from '../dialogue/dialogueStore'
import { useNpcStore } from '../stores/npcStore'
import { usePlayerStore } from '../stores/playerStore'
import { getMeebitTalkCount, recordMeebitTalk } from '../systems/save/localStorage'
import { playSfx, unlockAudioIfNeeded } from '../ui/sfx'
import { interactWithAboutMeebitsBoard } from './AboutMeebitsBrowser'
import { buildPopcornVendorLines, interactWithPopcorn } from './popcorn'
import { petNearestJungleAnimal } from './jungle/jungleAnimalPet'
import type { DailyThemeTrait } from './dailyFeatured'
import { selectParkDialogueLines } from './parkDialogue'
import { getParkNpcById } from './parkNpcRegistry'
import { parkPlayerWorld } from './parkPlayerWorld'
import { useTopStore } from './topStore'

let parkDialogueContext: { featuredId: number; themeTrait: DailyThemeTrait } | null = null

export function setParkDialogueContext(featuredId: number, themeTrait: DailyThemeTrait) {
  parkDialogueContext = { featuredId, themeTrait }
}

export function interactWithNearestParkNpc(): boolean {
  const dialogue = useDialogueStore.getState()
  if (dialogue.isOpen) return false

  const top = useTopStore.getState()
  if (!top.started) return false

  const nearestId = useNpcStore.getState().nearestNpcId
  if (!nearestId) return false

  const npc = getParkNpcById(nearestId)
  if (!npc) return false

  if (npc.isPopcornVendor) {
    void unlockAudioIfNeeded()
    playSfx('talk')
    usePlayerStore.getState().setMovementLocked(true)
    dialogue.openDialogue(nearestId, buildPopcornVendorLines(top.activeZoneId))
    return true
  }

  if (!parkDialogueContext) return false

  void unlockAudioIfNeeded()
  playSfx('talk')

  const talkCount = getMeebitTalkCount(npc.meebitNumber)
  const lines = selectParkDialogueLines(
    npc,
    talkCount,
    parkDialogueContext.featuredId,
    parkDialogueContext.themeTrait,
    top.activeZoneId,
  )

  recordMeebitTalk(npc.meebitNumber, [parkPlayerWorld.x, 0, parkPlayerWorld.z])
  usePlayerStore.getState().setMovementLocked(true)
  dialogue.openDialogue(nearestId, lines)
  return true
}

export function closeParkDialogue() {
  useDialogueStore.getState().closeDialogue()
  usePlayerStore.getState().setMovementLocked(false)
}

export function advanceParkDialogue() {
  const dialogue = useDialogueStore.getState()
  if (!dialogue.isOpen) return
  // 選択肢の行では「次へ」＝いま選んでいる選択肢を決定
  if (dialogue.lines[dialogue.currentIndex]?.choices?.length) {
    selectParkDialogueChoice(dialogue.choiceIndex)
    return
  }
  if (!dialogue.nextLine()) {
    closeParkDialogue()
  }
}

/** 選択肢を決定。続きのセリフがあれば差し替え、なければ閉じる */
export function selectParkDialogueChoice(index: number) {
  const dialogue = useDialogueStore.getState()
  const choice = dialogue.lines[dialogue.currentIndex]?.choices?.[index]
  if (!choice) return
  playSfx('uiClick')
  const next = choice.onSelect()
  if (next && next.length > 0) {
    useDialogueStore.getState().replaceLines(next)
  } else {
    closeParkDialogue()
  }
}

/** パーク用キーボード（E で会話 / 看板 / 会話中は進行）。 */
export function handleParkDialogueKeyDown(event: KeyboardEvent) {
  const dialogue = useDialogueStore.getState()
  const top = useTopStore.getState()

  if (top.aboutBrowserOpen) return

  if (event.code === 'Escape' && dialogue.isOpen) {
    event.preventDefault()
    closeParkDialogue()
    return
  }

  if (dialogue.isOpen) {
    const choices = dialogue.lines[dialogue.currentIndex]?.choices
    if (choices?.length) {
      const step =
        event.code === 'ArrowLeft' || event.code === 'ArrowUp' || event.code === 'KeyA' || event.code === 'KeyW'
          ? -1
          : event.code === 'ArrowRight' || event.code === 'ArrowDown' || event.code === 'KeyD' || event.code === 'KeyS'
            ? 1
            : 0
      if (step !== 0) {
        event.preventDefault()
        dialogue.setChoiceIndex((dialogue.choiceIndex + step + choices.length) % choices.length)
        playSfx('uiClick')
        return
      }
    }
    if (event.code === 'Enter' || event.code === 'KeyE' || event.code === 'Space') {
      event.preventDefault()
      advanceParkDialogue()
    }
    return
  }

  if (event.code === 'KeyE') {
    event.preventDefault()
    if (interactWithAboutMeebitsBoard()) return
    if (interactWithPopcorn()) return
    if (petNearestJungleAnimal()) return
    interactWithNearestParkNpc()
  }
}
