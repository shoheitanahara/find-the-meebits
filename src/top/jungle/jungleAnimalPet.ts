/**
 * Jungle の動物を「なでる」ための共有状態。
 *
 * - target: いまなでられる動物（近くにいて、来場者よりも近いとき）。UI のボタン表示に使う
 * - junglePetSession: なでている最中の様子（毎フレーム読むので zustand にしない）
 *   - プレイヤーは動物の頭の前へ少し歩み寄り、右手で頭をなでる（petGesture.ts）
 *   - カメラは話しかけたときと同じように、プレイヤーと動物へ寄る（TopFollowCamera）
 *   - 動物は立ち止まってプレイヤーのほうを向き、じっとなでられる（JungleAnimals）
 */
import { create } from 'zustand'
import { usePlayerStore } from '../../stores/playerStore'
import { playSfx } from '../../ui/sfx'
import { parkPlayerWorld } from '../parkPlayerWorld'
import { collidesWithParkObstacles, PLAYER_COLLISION_RADIUS } from '../topCollisions'
import { useTopStore } from '../topStore'
import type { AnimalSpecies } from './jungleConfig'

export type JunglePetTarget = {
  /** JungleAnimals の並び順の番号 */
  index: number
  species: AnimalSpecies
  x: number
  z: number
}

type JunglePetState = {
  target: JunglePetTarget | null
  /** なでている最中か（ボタンを隠す・カメラを寄せる） */
  petting: boolean
  setTarget: (target: JunglePetTarget | null) => void
  setPetting: (petting: boolean) => void
}

export const useJunglePetStore = create<JunglePetState>((set) => ({
  target: null,
  petting: false,
  setTarget: (target) => set({ target }),
  setPetting: (petting) => set({ petting }),
}))

/** なでる長さ（秒）。歩み寄る → なでる → 手を戻す */
export const PET_DURATION = 3.0

/** 動物の足元の高さ（JungleAnimals の GROUND_Y） */
const ANIMAL_GROUND_Y_FOR_PIN = 0.12

/**
 * 頭の寸法（足元が原点、体の中心から前方向の距離）。jungleAnimalModels のボクセルから測った値。
 * - y: 頭のてっぺんの高さ / forward: てっぺんの中心 / front: 鼻先
 */
const HEAD_TOP: Record<AnimalSpecies, { y: number; forward: number; front: number }> = {
  pig: { y: 0.97, forward: 0.66, front: 0.9 },
  cow: { y: 1.25, forward: 0.88, front: 1.24 },
  sheep: { y: 0.98, forward: 0.64, front: 0.88 },
  // 頭のてっぺん（耳は除く）。半分の大きさ
  meepet: { y: 0.55, forward: 0.28, front: 0.44 },
}
/** なでられる動物の上に出す赤いマーカーの高さ（頭のてっぺんの少し上。来場者と同じくらいの間） */
export const JUNGLE_PET_PIN_Y: Record<AnimalSpecies, number> = {
  pig: ANIMAL_GROUND_Y_FOR_PIN + 0.97 + 0.42,
  cow: ANIMAL_GROUND_Y_FOR_PIN + 1.25 + 0.42,
  sheep: ANIMAL_GROUND_Y_FOR_PIN + 0.98 + 0.42,
  // とがった耳の上
  meepet: ANIMAL_GROUND_Y_FOR_PIN + 0.68 + 0.3,
}
/** なでる手を、頭のてっぺんの中心からどれだけ前（おでこ寄り）に置くか */
const HAND_ON_FOREHEAD = 0.1
/** 鼻先からプレイヤーの体の中心までの最小距離（体が顔にめり込まない） */
const BODY_CLEARANCE = 0.26
/** 動物の足元の高さ（JungleAnimals の GROUND_Y） */
const ANIMAL_GROUND_Y = 0.12
/** 手首を頭のてっぺんからどれだけ上に置くか（手のひらの厚みぶん） */
const HAND_ABOVE_HEAD = 0.07

/**
 * プレイヤーの体の寸法（TopPlayer が VRM の骨から毎フレーム測って書き込む）。
 * 立ち位置を決めるのに使う。読み込み前は Meebit のだいたいの値。
 */
export const parkPlayerRig = {
  /** 右肩の位置（プレイヤーのローカル。+X が体の左） */
  shoulderX: -0.17,
  shoulderY: 1.32,
  /** 肩から手首までの長さ */
  armLength: 0.58,
  /** すねの長さ（膝をつくと腰がこのぶん下がる） */
  shinLength: 0.4,
}

/** 膝をついてなでる小さな動物 */
export const KNEEL_SPECIES: ReadonlySet<AnimalSpecies> = new Set(['meepet'])

export const junglePetSession = {
  active: false,
  index: -1,
  species: 'pig' as AnimalSpecies,
  elapsed: 0,
  /** 動物の位置と、なでられるあいだに向く向き */
  animalX: 0,
  animalZ: 0,
  animalYaw: 0,
  /** 手を置く頭のてっぺん（ワールド） */
  headX: 0,
  headY: 0,
  headZ: 0,
  /** プレイヤーの立ち位置と向き */
  standX: 0,
  standZ: 0,
  standYaw: 0,
  /** 立ち位置が障害物に重なるなら、その場から動かない */
  canStand: false,
}

const PET_SFX = {
  pig: 'petPig',
  cow: 'petCow',
  sheep: 'petSheep',
  meepet: 'petMeepet',
} as const

/** E / タップ。近くの動物をなでる。なでたら（なでている最中も）true */
export function petNearestJungleAnimal(): boolean {
  const top = useTopStore.getState()
  if (!top.started || top.aboutBrowserOpen || top.activeZoneId !== 'jungle') return false
  if (junglePetSession.active) return true
  const target = useJunglePetStore.getState().target
  if (!target) return false

  const head = HEAD_TOP[target.species]
  // 動物 → プレイヤーの向き。動物はこちらを向くので、頭はこの線の上に来る
  let ux = parkPlayerWorld.x - target.x
  let uz = parkPlayerWorld.z - target.z
  const length = Math.hypot(ux, uz) || 1
  ux /= length
  uz /= length

  const handForward = head.forward + HAND_ON_FOREHEAD
  const headX = target.x + ux * handForward
  const headZ = target.z + uz * handForward
  const headY = ANIMAL_GROUND_Y + head.y + HAND_ABOVE_HEAD

  // 肩から頭までが、腕を少し曲げて届く距離になる位置に立つ。ただし顔にはめり込まない
  // （届かないぶんは petGesture で前かがみになって補う）
  // 小さい動物（Meepet）は膝をついてなでるので、肩はすねの長さぶん低い
  const kneel = KNEEL_SPECIES.has(target.species)
  const drop = parkPlayerRig.shoulderY - (kneel ? parkPlayerRig.shinLength : 0) - headY
  const reach = parkPlayerRig.armLength * 0.88
  const forward = Math.max(
    head.front + BODY_CLEARANCE - handForward,
    Math.sqrt(Math.max(0.12 * 0.12, reach * reach - drop * drop)),
  )
  // プレイヤーの向きは動物のほう（-u）。ローカル +X（体の左）のワールド方向は (cos, -sin)
  const standYaw = Math.atan2(-ux, -uz)
  const leftX = Math.cos(standYaw)
  const leftZ = -Math.sin(standYaw)
  // 右肩が頭の正面に来るよう、体の中心を横へずらす
  const standX = headX + ux * forward - leftX * parkPlayerRig.shoulderX
  const standZ = headZ + uz * forward - leftZ * parkPlayerRig.shoulderX

  Object.assign(junglePetSession, {
    active: true,
    index: target.index,
    species: target.species,
    elapsed: 0,
    animalX: target.x,
    animalZ: target.z,
    animalYaw: Math.atan2(ux, uz),
    headX,
    headY,
    headZ,
    standX,
    standZ,
    standYaw,
    canStand: !collidesWithParkObstacles(standX, standZ, PLAYER_COLLISION_RADIUS),
  })
  usePlayerStore.getState().setMovementLocked(true)
  useJunglePetStore.getState().setTarget(null)
  useJunglePetStore.getState().setPetting(true)
  playSfx(PET_SFX[target.species])
  return true
}

/** なで終わり（時間切れ・エリアを出たとき） */
export function endJunglePetSession() {
  if (!junglePetSession.active) return
  junglePetSession.active = false
  junglePetSession.index = -1
  usePlayerStore.getState().setMovementLocked(false)
  useJunglePetStore.getState().setPetting(false)
}

/** なでている最中のカメラの相手（動物の位置）。なでていなければ null */
export function getJunglePetFocus(): { x: number; z: number } | null {
  if (!junglePetSession.active) return null
  return { x: junglePetSession.animalX, z: junglePetSession.animalZ }
}

/**
 * なでる手の重み（0〜1）。歩み寄るあいだに上げ、最後に下ろす。
 * 歩み寄り 0.35 秒 → 手を伸ばす 0.3 秒 → なでる → 手を戻す 0.35 秒。
 */
export function getPetHandWeight(elapsed: number) {
  const raise = Math.min(1, Math.max(0, (elapsed - 0.2) / 0.3))
  const lower = Math.min(1, Math.max(0, (PET_DURATION - elapsed) / 0.35))
  const w = Math.min(raise, lower)
  return w * w * (3 - 2 * w)
}
