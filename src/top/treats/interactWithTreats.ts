/**
 * 自販機（買う）／リサイクルボックス（捨てる）／風船スタンド（もらう・色替え）。
 * 持てるのは 1 つだけで、ほかの物を手にすると風船は空へ昇っていく。
 */
import { getLocale } from '../../i18n/locale'
import { playSfx } from '../../ui/sfx'
import type { ParkZoneId } from '../parkZones'
import { useTopStore, type PopcornSpot } from '../topStore'
import {
  BALLOON_COLORS,
  DRINKS,
  TREAT_INTERACT_DISTANCE,
  getTodaysBalloonColors,
  getTreatSpots,
} from './treatConfig'
import { useTreatCarryStore } from './treatCarryStore'
import { useTreatToastStore } from './treatToastStore'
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

function buyDrink(zoneId: ParkZoneId) {
  const ja = getLocale() === 'ja'
  const toast = useTreatToastStore.getState()
  const carry = useTreatCarryStore.getState()
  dropOtherItems('drink')
  const drinkId = getTreatSpots(zoneId).drink
  const drink = DRINKS[drinkId]
  carry.setDrink(drinkId)
  playSfx('vendingDrop')
  toast.show(ja ? `ガコン！ ${drink.label.ja}` : `Clunk! ${drink.label.en}`)
}

function recycleDrink() {
  const carry = useTreatCarryStore.getState()
  if (!carry.drink) return
  carry.setDrink(null)
  playSfx('canRecycle')
  useTreatToastStore.getState().show(getLocale() === 'ja' ? 'カラン。リサイクル完了！' : 'Clink. Recycled!')
}

function takeBalloon(zoneId: ParkZoneId) {
  const ja = getLocale() === 'ja'
  const colors = getTodaysBalloonColors(zoneId)
  const held = useTreatCarryStore.getState().balloon
  dropOtherItems('balloon')
  const index = held ? colors.indexOf(held) : -1
  const next = colors[(index + 1) % colors.length]
  useTreatCarryStore.getState().setBalloon(next)
  playSfx('balloonGet')
  const label = BALLOON_COLORS[next].label
  useTreatToastStore
    .getState()
    .show(
      held
        ? ja
          ? `${label.ja}の風船に取りかえたよ`
          : `Swapped for a ${label.en} balloon`
        : ja
          ? `${label.ja}の風船をもらった！`
          : `Got a ${label.en} balloon!`,
    )
}

/** E / タップ。使えたら true */
export function interactWithTreats(): boolean {
  const top = useTopStore.getState()
  if (!top.started || top.aboutBrowserOpen) return false
  const spot = top.nearestPopcornSpot
  if (spot === 'vending') {
    buyDrink(top.activeZoneId)
    return true
  }
  if (spot === 'recycle') {
    recycleDrink()
    top.setNearestPopcornSpot(null)
    return true
  }
  if (spot === 'balloon') {
    takeBalloon(top.activeZoneId)
    return true
  }
  return false
}
