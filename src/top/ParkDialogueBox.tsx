import { DIALOGUE_BOX_POSITION } from '../ui/dialogueChrome'
import { ui } from '../i18n/ui'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { playSfx, unlockAudioIfNeeded } from '../ui/sfx'
import { usePlayerStore } from '../stores/playerStore'
import { getLocale } from '../i18n/locale'
import { advanceParkDialogue, closeParkDialogue, selectParkDialogueChoice } from './interactWithParkNpc'
import { getParkNpcById } from './parkNpcRegistry'
import { ParkDialogueFrame } from './ParkDialogueFrame'
import { useTopStore } from './topStore'
import { BALLOON_STAND_SPEAKER_ID, VENDING_SPEAKER_ID } from './treats/interactWithTreats'
import { DRINKS, getTreatSpots } from './treats/treatConfig'

const BRAND_MACHINE_NAME = {
  meebits: 'Meebits Drinks',
  snoutz: 'Snoutz Soda',
  stylized: 'Stylized',
  punk: 'Zombie Punk',
  glyph: 'Glyph',
} as const

/** パーク専用の会話ボックス（Hunt の DialogueBox と同型、NPC 解決だけパーク用）。 */
export function ParkDialogueBox() {
  const isOpen = useDialogueStore((state) => state.isOpen)
  const activeNpcId = useDialogueStore((state) => state.activeNpcId)
  const lines = useDialogueStore((state) => state.lines)
  const currentIndex = useDialogueStore((state) => state.currentIndex)
  const choiceIndex = useDialogueStore((state) => state.choiceIndex)
  const playerMeebitNumber = useTopStore((state) => state.meebitNumber)
  const setPlayerMeebitNumber = usePlayerStore((state) => state.setMeebitNumber)
  const setTopMeebitNumber = useTopStore((state) => state.setMeebitNumber)
  const t = ui()

  if (!isOpen || !activeNpcId) return null

  if (activeNpcId === VENDING_SPEAKER_ID || activeNpcId === BALLOON_STAND_SPEAKER_ID) {
    return <ParkMachineDialogueBox speakerId={activeNpcId} />
  }

  const npc = getParkNpcById(activeNpcId)
  const currentLine = lines[currentIndex]
  if (!npc || !currentLine) return null

  const isLastLine = currentIndex >= lines.length - 1
  const isCurrentAvatar = playerMeebitNumber === npc.meebitNumber
  const role = npc.isCreator
    ? getLocale() === 'ja'
      ? '作成者'
      : 'Creator'
    : npc.isPopcornVendor
      ? getLocale() === 'ja'
        ? 'ポップコーン屋さん'
        : 'Popcorn Vendor'
      : getParkRoleLabel(npc.isFeatured, npc.matched)
  const name = npc.isCreator ? 'Shawn T. Art' : `Meebit #${npc.meebitNumber}`

  const handleUseAvatar = () => {
    if (isCurrentAvatar) return
    void unlockAudioIfNeeded().then(() => playSfx('uiConfirm'))
    // 表示中のアバターは topStore、永続化は playerStore
    setTopMeebitNumber(npc.meebitNumber)
    setPlayerMeebitNumber(npc.meebitNumber)
  }

  return (
    <ParkDialogueFrame
      positionClassName={DIALOGUE_BOX_POSITION}
      role={role}
      name={name}
      meebitNumber={npc.meebitNumber}
      isCurrentAvatar={isCurrentAvatar}
      currentLine={currentLine.text}
      currentIndex={currentIndex}
      linesLength={lines.length}
      onClose={closeParkDialogue}
      onNext={advanceParkDialogue}
      onUseAvatar={handleUseAvatar}
      yourAvatarLabel={t.yourAvatar}
      useAvatarLabel={t.useThisAvatar}
      closeLabel={t.close}
      nextLabel={isLastLine ? t.done : t.nextLine}
      choices={currentLine.choices}
      choiceIndex={choiceIndex}
      onSelectChoice={selectParkDialogueChoice}
    />
  )
}

/** 自販機・風船スタンドの会話（Meebit のプレビューなし、選択肢だけ） */
function ParkMachineDialogueBox({ speakerId }: { speakerId: string }) {
  const lines = useDialogueStore((state) => state.lines)
  const currentIndex = useDialogueStore((state) => state.currentIndex)
  const choiceIndex = useDialogueStore((state) => state.choiceIndex)
  const zoneId = useTopStore((state) => state.activeZoneId)
  const t = ui()
  const currentLine = lines[currentIndex]
  if (!currentLine) return null
  const ja = getLocale() === 'ja'
  const vending = speakerId === VENDING_SPEAKER_ID
  const role = vending ? (ja ? '自販機' : 'Vending Machine') : ja ? '風船スタンド' : 'Balloon Stand'
  const name = vending ? BRAND_MACHINE_NAME[DRINKS[getTreatSpots(zoneId).drink].brand] : 'Meebits Balloons'
  const isLastLine = currentIndex >= lines.length - 1
  return (
    <ParkDialogueFrame
      positionClassName={DIALOGUE_BOX_POSITION}
      role={role}
      name={name}
      meebitNumber={null}
      isCurrentAvatar={false}
      currentLine={currentLine.text}
      currentIndex={currentIndex}
      linesLength={lines.length}
      onClose={closeParkDialogue}
      onNext={advanceParkDialogue}
      onUseAvatar={() => {}}
      yourAvatarLabel={t.yourAvatar}
      useAvatarLabel={t.useThisAvatar}
      closeLabel={t.close}
      nextLabel={isLastLine ? t.done : t.nextLine}
      choices={currentLine.choices}
      choiceIndex={choiceIndex}
      onSelectChoice={selectParkDialogueChoice}
    />
  )
}

function getParkRoleLabel(isFeatured: boolean, matched: boolean) {
  const ja = getLocale() === 'ja'
  if (isFeatured) return ja ? '本日の主役' : "Today's Star"
  if (matched) return ja ? '共通点ゲスト' : 'Theme Guest'
  return ja ? '来場者' : 'Park Visitor'
}
