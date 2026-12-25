/**
 * 自販機（もらう）／リサイクルボックス（捨てる）／風船スタンド（もらう・色替え）。
 * 持てるのは 1 つだけで、ほかの物を手にすると風船は空へ昇っていく。
 */
import { getLocale } from '../../i18n/locale'
import { playSfx, unlockAudioIfNeeded } from '../../ui/sfx'
import { useDialogueStore } from '../../dialogue/dialogueStore'
import type { DialogueLine } from '../../npc/npcTypes'
import { usePlayerStore } from '../../stores/playerStore'
import type { ParkZoneId } from '../parkZones'
import { useTopStore, type PopcornSpot } from '../topStore'
import {
  BALLOON_COLORS,
  DRINKS,
  TREAT_INTERACT_DISTANCE,
  type BalloonColorId,
  type DrinkId,
  getTodaysBalloonColors,
  getTreatSpots,
} from './treatConfig'
import { useTreatCarryStore } from './treatCarryStore'
import { usePopcornCarryStore } from '../../world/popcorn/popcornCarryStore'

export type CarryItem = 'popcorn' | 'drink' | 'balloon'

/**
 * 持てるのは 1 つだけ。新しく手にしたら、ほかの持ち物は手放す
 * （ポップコーン・缶はそのまま消し、風船は空へ昇らせる）。
 */
export function dropOtherItems(keep: CarryItem) {
  if (keep !== 'popcorn' && usePopcornCarryStore.getState().holding) {
    usePopcornCarryStore.getState().setFlavor(null)
  }
  const carry = useTreatCarryStore.getState()
  if (keep !== 'drink' && carry.drink) carry.setDrink(null)
  if (keep !== 'balloon' && useTreatCarryStore.getState().balloon) {
    useTreatCarryStore.getState().releaseBalloon()
    playSfx('balloonRelease')
  }
}

export type TreatSpot = Extract<PopcornSpot, 'vending' | 'recycle' | 'balloon'>

/** 今いる位置で使える自販機・リサイクル・風船スタンド */
export function getTreatSpotAt(zoneId: ParkZoneId, x: number, z: number): TreatSpot | null {
  const { vending, recycle, balloon } = getTreatSpots(zoneId)
  const carry = useTreatCarryStore.getState()
  const dist = (p: readonly number[]) => Math.hypot(x - p[0], z - p[2])
  if (carry.drink && dist(recycle) < TREAT_INTERACT_DISTANCE) return 'recycle'
  if (dist(vending) < TREAT_INTERACT_DISTANCE) return 'vending'
  if (dist(balloon) < TREAT_INTERACT_DISTANCE) return 'balloon'
  return null
}

/** 会話ボックスの話し手（自販機・風船スタンド。Meebit ではない） */
export const VENDING_SPEAKER_ID = 'park-vending-machine'
export const BALLOON_STAND_SPEAKER_ID = 'park-balloon-stand'

function buyDrink(drink: DrinkId) {
  // もらったあとのひとことは出さない（会話を閉じて、缶が手に来るだけ）
  dropOtherItems('drink')
  useTreatCarryStore.getState().setDrink(drink)
  playSfx('vendingDrop')
}

function line(id: string, text: string, extra?: Partial<DialogueLine>): DialogueLine {
  return { id: `treat-${id}`, text, category: 'greeting', ...extra }
}

function openTreatDialogue(speakerId: string, lines: DialogueLine[]) {
  void unlockAudioIfNeeded()
  playSfx('talk')
  usePlayerStore.getState().setMovementLocked(true)
  useDialogueStore.getState().openDialogue(speakerId, lines)
}

/** 味を選べる自販機（施設の中の自販機でも使う） */
export function buildVendingPickLines(menu: readonly DrinkId[]): DialogueLine[] {
  const ja = getLocale() === 'ja'
  return [
    line('vending-pick', ja ? 'どれにしようかな？' : 'Which one should I get?', {
      choices: [
        ...menu.map((id) => ({
          label: DRINKS[id].label[ja ? 'ja' : 'en'],
          onSelect: () => {
            buyDrink(id)
            return null
          },
        })),
        { label: ja ? 'やめる' : 'Never mind', onSelect: () => null },
      ],
    }),
  ]
}

/** 自販機: 選べる自販機は「どれにしようかな？」、1 種類なら「〇〇をもらう？ はい／いいえ」 */
function buildVendingLines(zoneId: ParkZoneId): DialogueLine[] {
  const ja = getLocale() === 'ja'
  const { menu } = getTreatSpots(zoneId)
  if (menu.length > 1) return buildVendingPickLines(menu)
  const drink = menu[0]!
  const label = DRINKS[drink].label
  return [
    line('vending-ask', ja ? `${label.ja}をもらう？` : `Get a ${label.en}?`, {
      choices: [
        {
          label: ja ? 'はい' : 'Yes',
          onSelect: () => {
            buyDrink(drink)
            return null
          },
        },
        { label: ja ? 'いいえ' : 'No', onSelect: () => null },
      ],
    }),
  ]
}

function recycleDrink() {
  const carry = useTreatCarryStore.getState()
  if (!carry.drink) return
  carry.setDrink(null)
  playSfx('canRecycle')
}

/** 次にもらえる風船（今日の色を順番に。持っていれば次の色） */
function nextBalloon(zoneId: ParkZoneId): BalloonColorId {
  const colors = getTodaysBalloonColors(zoneId)
  const held = useTreatCarryStore.getState().balloon
  const index = held ? colors.indexOf(held) : -1
  return colors[(index + 1) % colors.length]!
}

function takeBalloon(color: BalloonColorId) {
  dropOtherItems('balloon')
  useTreatCarryStore.getState().setBalloon(color)
  playSfx('balloonGet')
}

/** 風船スタンド:「〇〇の風船をもらう？」（持っていれば「取りかえる？」） はい／いいえ */
function buildBalloonLines(zoneId: ParkZoneId): DialogueLine[] {
  const ja = getLocale() === 'ja'
  const held = useTreatCarryStore.getState().balloon
  const next = nextBalloon(zoneId)
  const label = BALLOON_COLORS[next].label
  const text = held
    ? ja
      ? `${label.ja}の風船に取りかえる？`
      : `Swap for a ${label.en} balloon?`
    : ja
      ? `${label.ja}の風船をもらう？`
      : `Take a ${label.en} balloon?`
  return [
    line('balloon-ask', text, {
      choices: [
        {
          label: ja ? 'はい' : 'Yes',
          onSelect: () => {
            takeBalloon(next)
            return null
          },
        },
        { label: ja ? 'いいえ' : 'No', onSelect: () => null },
      ],
    }),
  ]
}

/** E / タップ。使えたら true */
export function interactWithTreats(): boolean {
  const top = useTopStore.getState()
  if (!top.started || top.aboutBrowserOpen) return false
  const spot = top.nearestPopcornSpot
  if (spot === 'vending') {
    openTreatDialogue(VENDING_SPEAKER_ID, buildVendingLines(top.activeZoneId))
    return true
  }
  if (spot === 'recycle') {
    recycleDrink()
    top.setNearestPopcornSpot(null)
    return true
  }
  if (spot === 'balloon') {
    openTreatDialogue(BALLOON_STAND_SPEAKER_ID, buildBalloonLines(top.activeZoneId))
    return true
  }
  return false
}
