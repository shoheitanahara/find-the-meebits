/**
 * 各エリアのポップコーンワゴン（エリアごとに味とカップの色が違う。Plaza = 塩）。
 * ワゴン横の店員（日替わりの女性 Meebit）に話しかけ「はい」でバケツを左手に持つ。
 * ワゴン右隣のゴミ箱で E → 捨てる。
 */
import type { DialogueLine } from '../npc/npcTypes'
import { getLocale } from '../i18n/locale'
import { playSfx } from '../ui/sfx'
import { usePopcornCarryStore } from '../world/popcorn/popcornCarryStore'
import { getPopcornFlavor, type PopcornFlavorId } from '../world/popcorn/popcornFlavors'
import { createSeededRng, getUtcDateKey, hashStringToSeed } from './dailyFeatured'
import type { ParkNpcRecord } from './parkNpcRegistry'
import type { ParkZoneId } from './parkZones'
import { useTopStore, type PopcornSpot } from './topStore'
import { dropOtherItems, interactWithTreats } from './treats/interactWithTreats'
import { useTreatCarryStore } from './treats/treatCarryStore'

export type PopcornStand = {
  flavor: PopcornFlavorId
  /** ワゴン中心（+Z 向き＝売り口が手前のカメラ側） */
  cart: [number, number, number]
  /** 店員（ワゴンの左＝押し手側） */
  vendor: [number, number, number]
  vendorRotationY: number
  /** ゴミ箱（ワゴンの右＝+X 側） */
  trash: [number, number, number]
}

/** ワゴン中心から店員・ゴミ箱への相対位置（どのエリアも同じ並び） */
function stand(flavor: PopcornFlavorId, x: number, z: number, vendorRotationY = -0.35): PopcornStand {
  return {
    flavor,
    cart: [x, 0, z],
    vendor: [x - 1.35, 0, z + 0.15],
    vendorRotationY,
    trash: [x + 1.4, 0, z + 0.2],
  }
}

/**
 * エリアごとのワゴン。基本はパークマップ看板（左手前）と左右対称の右手前。
 * - Sea: 手前は波打ち際とヤシなので、砂浜の中ほど
 */
export const POPCORN_STANDS: Record<ParkZoneId, PopcornStand> = {
  plaza: stand('salt', 7.4, 12.0),
  mountain: stand('caramel', 7.4, 12.0),
  culture: stand('pepper', 7.4, 12.0),
  sea: stand('soda', 8.4, 8.0),
  astro: stand('cottonCandy', 7.4, 12.0),
  musicArt: stand('strawberry', 7.4, 12.0),
  jungle: stand('curry', 7.4, 12.0),
}

export function getPopcornStand(zoneId: ParkZoneId): PopcornStand {
  return POPCORN_STANDS[zoneId]
}

/** 当たり半サイズ（車輪・取っ手込み） */
export const POPCORN_CART_HALF_X = 0.98
export const POPCORN_CART_HALF_Z = 0.72
export const POPCORN_TRASH_RADIUS = 0.36
export const POPCORN_TRASH_INTERACT_DISTANCE = 1.55

/**
 * 店員（日替わりの女性 Meebit）。
 * 候補 = 女性の体（スカート／レギンス）× ポニーテール・おさげ・お団子・ロング等、
 * 帽子・ひげ・顔を隠すメガネなし。全 20,000 体から等間隔に 60 人（#4229 は初代店員）。
 */
export const POPCORN_VENDOR_POOL: readonly number[] = [
  4229, 12, 361, 700, 1017, 1332, 1605, 1963, 2391, 2688, 2960, 3398, 3730, 4063, 4388,
  4621, 4961, 5306, 5570, 5778, 6132, 6451, 6793, 7154, 7543, 7916, 8164, 8528, 8879,
  9213, 9479, 9866, 10226, 10484, 10885, 11161, 11528, 11911, 12330, 12683, 12960,
  13350, 13688, 14011, 14440, 14696, 15027, 15354, 15756, 16073, 16499, 16798, 17143,
  17580, 17892, 18258, 18488, 18736, 18989, 19300,
]

/** 今日のそのエリアの店員（UTC 0:00 で交代。パークの日替わりと同じ境界） */
export function getPopcornVendorMeebitId(zoneId: ParkZoneId, now = new Date()): number {
  const rng = createSeededRng(hashStringToSeed(`popcorn-vendor:${zoneId}:${getUtcDateKey(now)}`))
  return POPCORN_VENDOR_POOL[Math.floor(rng() * POPCORN_VENDOR_POOL.length)]
}

export const POPCORN_VENDOR_NPC_ID = 'park-npc-popcorn-vendor'
export const POPCORN_VENDOR_RADIUS = 0.34
/** この距離まで来たらプレイヤーの方を向く */
export const POPCORN_VENDOR_LOOK_DISTANCE = 4.5

export function popcornVendorRecord(meebitNumber: number): ParkNpcRecord {
  return {
    id: POPCORN_VENDOR_NPC_ID,
    meebitNumber,
    matched: false,
    isFeatured: false,
    isPopcornVendor: true,
  }
}

/** 今いる位置で使えるゴミ箱（ポップコーンか缶を持っているときだけ） */
export function getPopcornSpotAt(
  zoneId: ParkZoneId,
  x: number,
  z: number,
  holding: boolean,
): PopcornSpot | null {
  if (!holding) return null
  const { trash } = getPopcornStand(zoneId)
  const nearTrash = Math.hypot(x - trash[0], z - trash[2]) < POPCORN_TRASH_INTERACT_DISTANCE
  return nearTrash ? 'trash' : null
}

/** E / タップ。ゴミ箱の前なら捨てる（ポップコーンが先、次に缶） */
export function interactWithPopcorn(): boolean {
  const top = useTopStore.getState()
  if (!top.started || top.aboutBrowserOpen) return false
  const carry = usePopcornCarryStore.getState()
  if (top.nearestPopcornSpot === 'trash' && carry.holding) {
    carry.setFlavor(null)
    top.setNearestPopcornSpot(null)
    playSfx('popcornToss')
    return true
  }
  const treats = useTreatCarryStore.getState()
  if (top.nearestPopcornSpot === 'trash' && treats.drink) {
    treats.setDrink(null)
    top.setNearestPopcornSpot(null)
    playSfx('canRecycle')
    return true
  }
  return interactWithTreats()
}

function line(id: string, text: string, extra?: Partial<DialogueLine>): DialogueLine {
  return { id: `popcorn-${id}`, text, category: 'greeting', ...extra }
}

/** パークのワゴンの店員との会話 */
export function buildPopcornVendorLines(zoneId: ParkZoneId): DialogueLine[] {
  return buildPopcornLines(getPopcornStand(zoneId).flavor)
}

/** 店員との会話。最後の行で「もらう？ はい／いいえ」。indoors = 施設の中の売店 */
export function buildPopcornLines(flavorId: PopcornFlavorId, indoors = false): DialogueLine[] {
  const ja = getLocale() === 'ja'
  const flavor = getPopcornFlavor(flavorId).label
  return [
    line(
      'hello',
      ja
        ? `いらっしゃいませ！ できたての${flavor.ja}味ポップコーンだよ。Meebits 特製カップに入れてるの。`
        : `Hi there! Fresh ${flavor.en} popcorn, served in our special Meebits cup.`,
    ),
    line('ask', ja ? 'ポップコーン、もらう？' : 'Would you like some popcorn?', {
      choices: [
        {
          label: ja ? 'はい' : 'Yes',
          onSelect: () => {
            // 持てるのは 1 つだけ（缶・風船は手放す）
            dropOtherItems('popcorn')
            usePopcornCarryStore.getState().setFlavor(flavorId)
            playSfx('popcornGet')
            return [
              line(
                'yes',
                indoors
                  ? ja
                    ? 'はい、どうぞ！ 楽しんでね！'
                    : 'Here you go! Enjoy!'
                  : ja
                  ? 'はい、どうぞ！ 持ったままアトラクションにも行けるよ。楽しんでね！'
                  : 'Here you go! You can take it into the attractions, too. Enjoy!',
              ),
            ]
          },
        },
        {
          label: ja ? 'いいえ' : 'No',
          onSelect: () => [
            line('no', ja ? 'そっか、またいつでも寄ってね！' : 'No problem. Come back anytime!'),
          ],
        },
      ],
    }),
  ]
}
