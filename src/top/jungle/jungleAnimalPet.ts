/**
 * Jungle の動物を「なでる」ための共有状態。
 *
 * - target: いまなでられる動物（近くにいて、来場者よりも近いとき）。UI のボタン表示に使う
 * - junglePetSession: なでている最中の様子（毎フレーム読むので zustand にしない）
 *   - プレイヤーは動物の頭の前へ歩み寄り、右手で頭をなでる（petGesture.ts）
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

/** 動物の足元の高さ（JungleAnimals の GROUND_Y） */
export const PET_GROUND_Y = 0.12

/**
 * なで方。寸法は jungleAnimalModels のボクセルから測った値（足元が原点、forward は体の中心から前）。
 * 手は start → end へ頭に沿ってなで、少し浮かせて start へ戻る。
 */
type PetStyle = {
  /** 鼻先（体がめり込まない立ち位置に使う） */
  front: number
  /** 手のひらが触れる場所（頭の表面） */
  start: { forward: number; y: number }
  end: { forward: number; y: number }
  /** top = 頭のてっぺん / face = 額から鼻すじ（牛は頭が肩より高いので正面からなでる） */
  surface: 'top' | 'face'
  /** 1 往復の長さ（秒）と回数 */
  strokeSec: number
  strokes: number
  /** 上体の前かがみ（rad） */
  lean: number
  /** 膝をついてなでる */
  kneel?: boolean
}
export const PET_STYLES: Record<AnimalSpecies, PetStyle> = {
  pig: { front: 0.9, start: { forward: 0.75, y: 0.95 }, end: { forward: 0.57, y: 0.96 }, surface: 'top', strokeSec: 0.95, strokes: 3, lean: 0.26 },
  cow: { front: 1.24, start: { forward: 1.14, y: 1.05 }, end: { forward: 1.14, y: 0.93 }, surface: 'face', strokeSec: 1.05, strokes: 3, lean: 0.1 },
  sheep: { front: 0.88, start: { forward: 0.74, y: 0.98 }, end: { forward: 0.56, y: 0.99 }, surface: 'top', strokeSec: 0.95, strokes: 3, lean: 0.26 },
  // 耳のあいだは手より狭いので、耳の手前のおでこを小刻みにかく
  meepet: { front: 0.44, start: { forward: 0.41, y: 0.55 }, end: { forward: 0.365, y: 0.55 }, surface: 'top', strokeSec: 0.5, strokes: 6, lean: 0.16, kneel: true },
}
/** なでられる動物の上に出す赤いマーカーの高さ（頭のてっぺんの少し上。来場者と同じくらいの間） */
export const JUNGLE_PET_PIN_Y: Record<AnimalSpecies, number> = {
  pig: PET_GROUND_Y + 0.97 + 0.42,
  cow: PET_GROUND_Y + 1.25 + 0.42,
  sheep: PET_GROUND_Y + 0.98 + 0.42,
  // とがった耳の上
  meepet: PET_GROUND_Y + 0.68 + 0.3,
}
/** 鼻先からプレイヤーの体の中心までの最小距離（体が顔にめり込まない） */
const BODY_CLEARANCE = 0.26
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

/** 歩み寄る速さ（m/s）と、かける時間の範囲 */
const STEP_SPEED = 1.7
const STEP_MIN_SEC = 0.3
const STEP_MAX_SEC = 0.95
/** 膝をつく・手を伸ばす・手を戻す時間（秒） */
const KNEEL_SEC = 0.5
const REACH_SEC = 0.55
const RETRACT_SEC = 0.5
/** 立ち位置がふさがっているとき、動物のまわりを回って探す角度 */
const STAND_TRY_ANGLES = [0, 0.45, -0.45, 0.9, -0.9, 1.4, -1.4]

export const junglePetSession = {
  active: false,
  index: -1,
  species: 'pig' as AnimalSpecies,
  elapsed: 0,
  /** 動物の位置と、なでられるあいだに向く向き */
  animalX: 0,
  animalZ: 0,
  animalYaw: 0,
  /** 歩み寄る前の位置と向き */
  fromX: 0,
  fromZ: 0,
  fromYaw: 0,
  /** 時間割（秒）: 歩み寄り終わり / 手を伸ばし始め / なで始め / なで終わり / 全体 */
  stepEnd: 0,
  reachStart: 0,
  strokeStart: 0,
  strokeEnd: 0,
  duration: 0,
  /** プレイヤーの立ち位置と向き */
  standX: 0,
  standZ: 0,
  standYaw: 0,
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

  const style = PET_STYLES[target.species]
  const fromX = parkPlayerWorld.x
  const fromZ = parkPlayerWorld.z
  // 動物 → プレイヤーの向き。動物はこちらを向くので、頭はこの線の上に来る
  const baseAngle = Math.atan2(fromX - target.x, fromZ - target.z)

  // 肘が軽く曲がる距離に立つ。ただし顔にはめり込まない（残りは前かがみで補う）
  const handForward = (style.start.forward + style.end.forward) / 2
  const forward = Math.max(style.front + BODY_CLEARANCE - handForward, parkPlayerRig.armLength * 0.78)

  // その場から近い順に、障害物に重ならない立ち位置を探す
  let stand = null as { x: number; z: number; yaw: number; animalYaw: number } | null
  for (const offset of STAND_TRY_ANGLES) {
    const angle = baseAngle + offset
    const ux = Math.sin(angle)
    const uz = Math.cos(angle)
    // プレイヤーの向きは動物のほう（-u）。ローカル +X（体の左）のワールド方向は (cos, -sin)
    const yaw = Math.atan2(-ux, -uz)
    // 右肩が頭の正面に来るよう、体の中心を横へずらす
    const x = target.x + ux * (handForward + forward) - Math.cos(yaw) * parkPlayerRig.shoulderX
    const z = target.z + uz * (handForward + forward) + Math.sin(yaw) * parkPlayerRig.shoulderX
    if (collidesWithParkObstacles(x, z, PLAYER_COLLISION_RADIUS)) continue
    stand = { x, z, yaw, animalYaw: angle }
    break
  }
  // どこにも立てなければ、その場でなでる
  const goal = stand ?? { x: fromX, z: fromZ, yaw: baseAngle + Math.PI, animalYaw: baseAngle }

  const distance = Math.hypot(goal.x - fromX, goal.z - fromZ)
  const stepEnd = Math.min(STEP_MAX_SEC, Math.max(STEP_MIN_SEC, distance / STEP_SPEED))
  // 歩き終わるころに手を伸ばし始める。膝をつくときは、しゃがみかけてから
  const reachStart = style.kneel ? stepEnd + KNEEL_SEC * 0.6 : stepEnd * 0.8
  const strokeStart = reachStart + REACH_SEC
  const strokeEnd = strokeStart + style.strokes * style.strokeSec

  Object.assign(junglePetSession, {
    active: true,
    index: target.index,
    species: target.species,
    elapsed: 0,
    animalX: target.x,
    animalZ: target.z,
    animalYaw: goal.animalYaw,
    fromX,
    fromZ,
    fromYaw: parkPlayerWorld.rotationY,
    stepEnd,
    reachStart,
    strokeStart,
    strokeEnd,
    duration: strokeEnd + RETRACT_SEC + (style.kneel ? KNEEL_SEC * 0.5 : 0),
    standX: goal.x,
    standZ: goal.z,
    standYaw: goal.yaw,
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

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** 歩み寄っている最中か（歩くモーションを出す） */
export function isPetStepping() {
  const s = junglePetSession
  return s.active && s.elapsed < s.stepEnd && Math.hypot(s.standX - s.fromX, s.standZ - s.fromZ) > 0.12
}

/** 歩み寄りの進み具合（0〜1） */
export function getPetStepProgress() {
  return smooth(junglePetSession.elapsed / junglePetSession.stepEnd)
}

/** 手の伸ばし具合（0 = 下ろしている / 1 = 頭に触れている） */
export function getPetReach() {
  const s = junglePetSession
  if (!s.active) return 0
  return Math.min(smooth((s.elapsed - s.reachStart) / REACH_SEC), smooth((s.strokeEnd + RETRACT_SEC - s.elapsed) / RETRACT_SEC))
}

/** 膝のつき具合（0〜1） */
export function getPetKneel() {
  const s = junglePetSession
  if (!s.active || !PET_STYLES[s.species].kneel) return 0
  return Math.min(smooth((s.elapsed - s.stepEnd * 0.8) / KNEEL_SEC), smooth((s.duration - s.elapsed) / KNEEL_SEC))
}

/** 1 往復のうち、頭に触れてなでている割合（残りは浮かせて戻す） */
const STROKE_CONTACT = 0.64

/**
 * なでる手の動き。along = 0〜1（start → end）、lift = 0〜1（頭からの浮き）。
 * ゆっくりなでて、少し浮かせて前へ戻す。最後は戻さず、なで終わった所で手を離す。
 */
export function getPetStroke() {
  const s = junglePetSession
  const { strokeSec, strokes } = PET_STYLES[s.species]
  const t = Math.min(strokes - (1 - STROKE_CONTACT), Math.max(0, (s.elapsed - s.strokeStart) / strokeSec))
  const phase = t - Math.floor(t)
  if (phase <= STROKE_CONTACT) return { along: smooth(phase / STROKE_CONTACT), lift: 0 }
  const back = (phase - STROKE_CONTACT) / (1 - STROKE_CONTACT)
  return { along: 1 - smooth(back), lift: Math.sin(back * Math.PI) }
}

/** なでる手の押し具合（-1〜1）。動物が頭を手に合わせて揺らすのに使う */
export function getPetPress() {
  if (!junglePetSession.active) return 0
  const { along, lift } = getPetStroke()
  return (along - 0.5) * 2 * (1 - lift * 0.4) * getPetReach()
}
