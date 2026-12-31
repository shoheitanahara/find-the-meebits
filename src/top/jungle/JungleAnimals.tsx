/**
 * Jungle の動物たち。柵はなく、エリア全体のランダムな場所に現れて「止まる → 歩く → 止まる」で自由に歩き回る。
 * - 木・街灯・門などパークの障害物は避ける（当たりそうなら別の行き先を選ぶ）
 * - 他の動物や来場者が前にいたら立ち止まる。来場者も動物をよけて歩く（npcAvoidance に体の位置を知らせる）
 * - 胴体は VoxelModelMesh（1体あたり1ドローコール）、脚は腰を支点に前後へ振る
 * - プレイヤーが近づくと、いちばん近い1頭が立ち止まってプレイヤーのほうを向く（なでるボタンが出る）
 * - なでると、プレイヤーが頭の前へ歩み寄ってなでる。動物はじっとして、ほんの少しだけ頭を寄せる
 * 更新は1つの useFrame でまとめて行う。
 */
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'
import { useDialogueStore } from '../../dialogue/dialogueStore'
import { useNpcStore } from '../../stores/npcStore'
import {
  forEachPerson,
  PLAYER_AVOID_ID,
  removeNpcPosition,
  reportAvoidCircle,
} from '../../npc/npcAvoidance'
import { parkPlayerWorld } from '../parkPlayerWorld'
import { collidesWithParkObstacles } from '../topCollisions'
import { useTopStore } from '../topStore'
import { VoxelModelMesh } from '../voxel/VoxelModelMesh'
import { OCCLUDER_USER_DATA } from '../../world/CameraOcclusionFader'
import { buildAnimalModel, type AnimalLeg, type AnimalModel } from './jungleAnimalModels'
import {
  endJunglePetSession,
  getPetPress,
  getPetReach,
  getPetStepProgress,
  junglePetSession,
  useJunglePetStore,
  type JunglePetTarget,
} from './jungleAnimalPet'
import { JUNGLE_HERDS, JUNGLE_ROAM_BOUNDS, type AnimalSpecies } from './jungleConfig'

/** 向きを変える速さ（rad/s） */
const TURN_RATE = 2.2
/** 目的地に着いたとみなす距離 */
const ARRIVE_DISTANCE = 0.18
/** 脚の振り幅（rad） */
const LEG_SWING = 0.55
/** 歩くときの胴の上下 */
const BODY_BOB = 0.035
/** 床タイルの上面（足元をここに合わせる） */
const GROUND_Y = 0.12
/** 1回に歩く距離の範囲 */
const WALK_MIN = 2
const WALK_MAX = 8

/** 体の縁からこの距離まで近づくと、なでられる */
const PET_REACH = 1.3
/** 立ち止まってプレイヤーのほうを向く速さ（rad/s） */
const ATTEND_TURN_RATE = 3.2
/** なでられたとき、手に合わせて頭を寄せる傾き（rad） */
const PET_NOD = 0.03

/** 人の体の半径（肩幅＋少しの余白）。人の側はこれより広めに動物をよける */
const PERSON_BODY_RADIUS = 0.42
/** 動物どうしの間隔 */
const ANIMAL_GAP = 0.1
/** 現れてすぐのあいだは、来場者と重なっていたら場所を選び直す（秒） */
const SETTLE_SECONDS = 0.5

/** 種類ごとの体の半径（障害物との間隔・なでられる距離） */
const BODY_RADIUS: Record<AnimalSpecies, number> = {
  pig: 0.45,
  cow: 0.75,
  sheep: 0.55,
  meepet: 0.3,
}

type AnimalSpawn = {
  key: string
  species: AnimalSpecies
  variant: number
  x: number
  z: number
  yaw: number
}

type BodyCircle = { z: number; radius: number }

type AnimalState = {
  x: number
  z: number
  yaw: number
  radius: number
  /** 人や他の動物と重ならないための、体の形 */
  circles: BodyCircle[]
  /** attend = プレイヤーのほうを向いて待つ / pet = なでられて反応中 */
  mode: 'idle' | 'walk' | 'attend' | 'pet'
  timer: number
  /** なでられてからの経過秒（反応中でなければ -1） */
  petTime: number
  targetX: number
  targetZ: number
  /** 歩行サイクルの位相 */
  phase: number
  /** 0 = 止まっている / 1 = 歩いている（脚の振りを滑らかに出し入れ） */
  gait: number
}

function randomIn(min: number, max: number) {
  return min + Math.random() * (max - min)
}

/** エリア全体からランダムな1点 */
function randomRoamPoint() {
  const b = JUNGLE_ROAM_BOUNDS
  return { x: randomIn(b.minX + 1, b.maxX - 1), z: randomIn(b.minZ + 1, b.maxZ - 1) }
}

function insideRoamBounds(x: number, z: number, radius: number) {
  const b = JUNGLE_ROAM_BOUNDS
  return x > b.minX + radius && x < b.maxX - radius && z > b.minZ + radius && z < b.maxZ - radius
}

function isFree(x: number, z: number, radius: number) {
  return insideRoamBounds(x, z, radius) && !collidesWithParkObstacles(x, z, radius)
}

/** 角度差を -π〜π に */
function wrapAngle(a: number) {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

/** 東門から入ってきたプレイヤーのすぐ前には出さない */
const ENTRY_CLEAR = { x: 19.5, z: 1, radius: 3 } as const

/** 種類と頭数は群れの定義から。出現位置はエリア全体からランダムに選ぶ */
function createSpawns(): AnimalSpawn[] {
  const spawns: AnimalSpawn[] = []
  for (const herd of JUNGLE_HERDS) {
    for (const { species, count } of herd.animals) {
      for (let i = 0; i < count; i += 1) {
        const radius = BODY_RADIUS[species]
        let point = randomRoamPoint()
        for (let attempt = 0; attempt < 40; attempt += 1) {
          const crowded = spawns.some((s) => Math.hypot(s.x - point.x, s.z - point.z) < 1.8)
          const nearEntry =
            Math.hypot(point.x - ENTRY_CLEAR.x, point.z - ENTRY_CLEAR.z) < ENTRY_CLEAR.radius
          if (!crowded && !nearEntry && isFree(point.x, point.z, radius)) break
          point = randomRoamPoint()
        }
        spawns.push({
          key: `${herd.id}-${species}-${i}`,
          species,
          variant: i,
          x: point.x,
          z: point.z,
          yaw: Math.random() * Math.PI * 2,
        })
      }
    }
  }
  return spawns
}

/** 今いる場所から、障害物に当たらずに行ける次の目的地 */
function pickTarget(state: AnimalState) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const angle = Math.random() * Math.PI * 2
    const distance = randomIn(WALK_MIN, WALK_MAX)
    const x = state.x + Math.sin(angle) * distance
    const z = state.z + Math.cos(angle) * distance
    if (!isFree(x, z, state.radius)) continue
    // 途中も障害物に当たらないか（数点だけ確認）
    let clear = true
    for (const t of [0.33, 0.66]) {
      if (!isFree(state.x + (x - state.x) * t, state.z + (z - state.z) * t, state.radius)) {
        clear = false
        break
      }
    }
    if (clear) return { x, z }
  }
  return null
}

export function JungleAnimals() {
  const spawns = useMemo(createSpawns, [])
  const models = useMemo(
    () => spawns.map((spawn) => buildAnimalModel(spawn.species, spawn.variant)),
    [spawns],
  )
  const states = useRef<AnimalState[]>(
    spawns.map((spawn, index) => ({
      x: spawn.x,
      z: spawn.z,
      yaw: spawn.yaw,
      radius: BODY_RADIUS[spawn.species],
      circles: buildBodyCircles(models[index]),
      mode: 'idle',
      // 最初は全員ばらばらのタイミングで歩き出す
      timer: randomIn(0.3, 4),
      petTime: -1,
      targetX: spawn.x,
      targetZ: spawn.z,
      phase: Math.random() * Math.PI * 2,
      gait: 0,
    })),
  )
  const rootRefs = useRef<Array<Group | null>>([])
  const bodyRefs = useRef<Array<Group | null>>([])
  const legRefs = useRef<Array<Array<Group | null>>>(spawns.map(() => []))

  const settleTime = useRef(0)

  useEffect(() => {
    const all = states.current
    return () => {
      all.forEach((state, index) =>
        state.circles.forEach((_, i) => removeNpcPosition(animalAvoidId(index, i))),
      )
    }
  }, [])

  // エリアを出たらボタンを消し、なでている途中なら終える
  useEffect(() => {
    return () => {
      endJunglePetSession()
      useJunglePetStore.getState().setTarget(null)
    }
  }, [])

  useFrame((_, rawDelta) => {
    // タブ復帰時などの大きな dt でワープしないように
    const delta = Math.min(rawDelta, 0.1)
    const all = states.current
    if (settleTime.current < SETTLE_SECONDS) {
      settleTime.current += delta
      settleAwayFromPeople(all)
    }
    const targetIndex = findPetTarget(all)
    updatePetTarget(targetIndex, all, spawns)

    const session = junglePetSession
    if (session.active) {
      session.elapsed += delta
      stepPlayerIn()
      if (session.elapsed >= session.duration) endJunglePetSession()
    }

    for (let index = 0; index < all.length; index += 1) {
      const state = all[index]
      if (session.active && index === session.index && state.mode !== 'pet') {
        state.mode = 'pet'
        state.petTime = 0
      }
      if (state.mode === 'pet') {
        updatePetted(state, delta, index === targetIndex)
      } else if (index === targetIndex) {
        updateAttending(state, delta, all)
      } else {
        if (state.mode === 'attend') {
          // プレイヤーが離れたら、少し待ってからまた歩き出す
          state.mode = 'idle'
          state.timer = randomIn(0.6, 2)
        }
        updateAnimal(state, models[index], delta, all)
      }

      for (let i = 0; i < state.circles.length; i += 1) {
        const circle = state.circles[i]
        reportAvoidCircle(
          animalAvoidId(index, i),
          state.x + Math.sin(state.yaw) * circle.z,
          state.z + Math.cos(state.yaw) * circle.z,
          circle.radius,
        )
      }

      const root = rootRefs.current[index]
      if (root) {
        root.position.set(state.x, GROUND_Y, state.z)
        root.rotation.y = state.yaw
      }
      const body = bodyRefs.current[index]
      if (body) {
        body.position.y = Math.abs(Math.sin(state.phase)) * BODY_BOB * state.gait
        // なでられているあいだは、頭を手へ寄せて、手の動きに合わせてゆっくり揺れる
        const petted = state.mode === 'pet' && index === session.index
        body.rotation.x = petted ? -PET_NOD * (getPetReach() * 0.4 + getPetPress() * 0.6) : 0
        body.rotation.z = petted ? Math.sin(state.petTime * 2.6) * 0.025 * getPetReach() : 0
      }
      const legs = legRefs.current[index]
      for (let i = 0; i < legs.length; i += 1) {
        const leg = legs[i]
        if (!leg) continue
        // 左後ろと右前、左前と右後ろが同じ向きに振れる
        const diagonal = i === 0 || i === 3 ? 1 : -1
        leg.rotation.x = Math.sin(state.phase) * LEG_SWING * state.gait * diagonal
      }
    }
  })

  return (
    <group>
      {spawns.map((spawn, index) => (
        <group
          key={spawn.key}
          ref={(el) => {
            rootRefs.current[index] = el
          }}
          position={[spawn.x, GROUND_Y, spawn.z]}
          rotation={[0, spawn.yaw, 0]}
          userData={OCCLUDER_USER_DATA}
        >
          <group
            ref={(el) => {
              bodyRefs.current[index] = el
            }}
          >
            <VoxelModelMesh model={models[index].body} />
          </group>
          {models[index].legs.map((leg, legIndex) => (
            <AnimalLegMesh
              key={legIndex}
              leg={leg}
              legRef={(el) => {
                legRefs.current[index][legIndex] = el
              }}
            />
          ))}
        </group>
      ))}
    </group>
  )
}

/**
 * いまなでられる動物。体の縁から PET_REACH 以内でいちばん近い1頭。
 * 来場者のほうが近ければ、話すほうを優先する（-1）。
 */
function findPetTarget(all: AnimalState[]) {
  const top = useTopStore.getState()
  if (!top.started || top.zoneTransitioning || !parkPlayerWorld.ready) return -1
  if (junglePetSession.active) return -1
  if (useDialogueStore.getState().isOpen) return -1
  const px = parkPlayerWorld.x
  const pz = parkPlayerWorld.z
  let best = -1
  let bestDistance = Infinity
  for (let index = 0; index < all.length; index += 1) {
    const state = all[index]
    const distance = Math.hypot(state.x - px, state.z - pz)
    if (distance - state.radius <= PET_REACH && distance < bestDistance) {
      best = index
      bestDistance = distance
    }
  }
  if (best < 0) return -1
  const npcStore = useNpcStore.getState()
  const npcPosition = npcStore.nearestNpcId ? npcStore.npcPositions[npcStore.nearestNpcId] : null
  if (npcPosition && Math.hypot(npcPosition[0] - px, npcPosition[2] - pz) < bestDistance) return -1
  return best
}

/** UI 用の target を、変わったときだけ更新する */
function updatePetTarget(index: number, all: AnimalState[], spawns: AnimalSpawn[]) {
  const store = useJunglePetStore.getState()
  const current = store.target
  if (index < 0) {
    if (current) store.setTarget(null)
    return
  }
  const state = all[index]
  if (current?.index === index) {
    // 位置は毎フレーム書き換えるだけ（再描画しない）
    current.x = state.x
    current.z = state.z
    return
  }
  const target: JunglePetTarget = {
    index,
    species: spawns[index].species,
    x: state.x,
    z: state.z,
  }
  store.setTarget(target)
}

/** yaw を目標の向きへ、最大 rate × delta だけ回す */
function turnToward(state: AnimalState, desiredYaw: number, rate: number, delta: number) {
  const turn = wrapAngle(desiredYaw - state.yaw)
  const maxTurn = rate * delta
  state.yaw = wrapAngle(state.yaw + Math.max(-maxTurn, Math.min(maxTurn, turn)))
}

function yawToPlayer(state: AnimalState) {
  return Math.atan2(parkPlayerWorld.x - state.x, parkPlayerWorld.z - state.z)
}

/** 近くにプレイヤーがいる: 立ち止まって、そちらを向いて待つ */
function updateAttending(state: AnimalState, delta: number, all: AnimalState[]) {
  state.mode = 'attend'
  state.gait = Math.max(0, state.gait - delta * 5)
  const previousYaw = state.yaw
  const before = bodyOverlap(state, state.x, state.z, previousYaw, all, PLAYER_AVOID_ID)
  turnToward(state, yawToPlayer(state), ATTEND_TURN_RATE, delta)
  // 横にいる来場者へ頭やお尻がぶつかるなら、そこまでで止める
  if (before <= 0 && bodyOverlap(state, state.x, state.z, state.yaw, all, PLAYER_AVOID_ID) > 0) {
    state.yaw = previousYaw
  }
}

/** 現れた直後に来場者や他の動物と重なっていたら、空いている場所へ移す */
function settleAwayFromPeople(all: AnimalState[]) {
  for (const state of all) {
    if (bodyOverlap(state, state.x, state.z, state.yaw, all) <= 0) continue
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const point = randomRoamPoint()
      if (Math.hypot(point.x - ENTRY_CLEAR.x, point.z - ENTRY_CLEAR.z) < ENTRY_CLEAR.radius) continue
      if (!isFree(point.x, point.z, state.radius)) continue
      if (bodyOverlap(state, point.x, point.z, state.yaw, all) > 0) continue
      state.x = point.x
      state.z = point.z
      state.mode = 'idle'
      break
    }
  }
}

/** なでられている: 立ち止まって、なでる人のほうを向いたまま */
function updatePetted(state: AnimalState, delta: number, stillNear: boolean) {
  state.petTime += delta
  state.gait = Math.max(0, state.gait - delta * 6)
  turnToward(state, junglePetSession.animalYaw, ATTEND_TURN_RATE * 1.5, delta)
  if (!junglePetSession.active) {
    state.petTime = -1
    state.mode = stillNear ? 'attend' : 'idle'
    state.timer = randomIn(1, 2.5)
  }
}

/** なでる人が、動物の頭の前の立ち位置へ歩み寄る */
function stepPlayerIn() {
  const session = junglePetSession
  const k = getPetStepProgress()
  parkPlayerWorld.x = session.fromX + (session.standX - session.fromX) * k
  parkPlayerWorld.z = session.fromZ + (session.standZ - session.fromZ) * k
  // 向きは歩き始めのうちに変え終える
  const turn = Math.min(1, session.elapsed / Math.min(0.35, session.stepEnd))
  parkPlayerWorld.rotationY =
    session.fromYaw + wrapAngle(session.standYaw - session.fromYaw) * turn * turn * (3 - 2 * turn)
}

/**
 * 体の実寸を、前後に並べた円で表す（動物は前後に長く、1 つの円では頭やお尻がはみ出す）。
 * z は体の中心から前への距離。
 */
function buildBodyCircles(model: AnimalModel): BodyCircle[] {
  let halfWidth = 0
  let back = Infinity
  let front = -Infinity
  for (const box of [...model.body.lit, ...model.body.glow]) {
    halfWidth = Math.max(halfWidth, Math.abs(box.x) + box.sx / 2)
    back = Math.min(back, box.z - box.sz / 2)
    front = Math.max(front, box.z + box.sz / 2)
  }
  const first = back + halfWidth
  const span = Math.max(0, front - halfWidth - first)
  const gaps = Math.ceil(span / halfWidth)
  return Array.from({ length: gaps + 1 }, (_, i) => ({
    z: gaps === 0 ? (back + front) / 2 : first + (span * i) / gaps,
    radius: halfWidth,
  }))
}

const animalAvoidId = (index: number, circle: number) => `jungle-animal-${index}-${circle}`

/**
 * その位置・向きに立ったとき、人や他の動物へ食い込む深さ（m）。0 以下なら重なっていない。
 */
function bodyOverlap(
  state: AnimalState,
  x: number,
  z: number,
  yaw: number,
  all: AnimalState[],
  ignoreId?: string,
) {
  let deepest = -Infinity
  const sin = Math.sin(yaw)
  const cos = Math.cos(yaw)
  for (const circle of state.circles) {
    const cx = x + sin * circle.z
    const cz = z + cos * circle.z
    forEachPerson((px, pz, id) => {
      if (id === ignoreId) return
      deepest = Math.max(deepest, circle.radius + PERSON_BODY_RADIUS - Math.hypot(px - cx, pz - cz))
    })
    for (const other of all) {
      if (other === state) continue
      const otherSin = Math.sin(other.yaw)
      const otherCos = Math.cos(other.yaw)
      for (const oc of other.circles) {
        const distance = Math.hypot(other.x + otherSin * oc.z - cx, other.z + otherCos * oc.z - cz)
        deepest = Math.max(deepest, circle.radius + oc.radius + ANIMAL_GAP - distance)
      }
    }
  }
  return deepest
}

function updateAnimal(state: AnimalState, model: AnimalModel, delta: number, all: AnimalState[]) {
  state.timer -= delta

  if (state.mode === 'idle') {
    state.gait = Math.max(0, state.gait - delta * 4)
    if (state.timer <= 0) {
      const target = pickTarget(state)
      if (!target) {
        state.timer = randomIn(1, 2.5)
        return
      }
      state.targetX = target.x
      state.targetZ = target.z
      state.mode = 'walk'
      // 迷ったまま歩き続けないよう上限時間
      state.timer = 20
    }
    return
  }

  const dx = state.targetX - state.x
  const dz = state.targetZ - state.z
  const distance = Math.hypot(dx, dz)
  if (distance < ARRIVE_DISTANCE || state.timer <= 0) {
    state.mode = 'idle'
    state.timer = randomIn(1.5, 6)
    return
  }

  // 目的地の方へ向きを変えながら、向きが合ってきたら前へ進む
  const desiredYaw = Math.atan2(dx, dz)
  const turn = wrapAngle(desiredYaw - state.yaw)
  const previousYaw = state.yaw
  turnToward(state, desiredYaw, TURN_RATE, delta)

  const facing = Math.max(0, Math.cos(turn))
  const step = Math.min(model.walkSpeed * delta * facing, distance)
  const nextX = state.x + Math.sin(state.yaw) * step
  const nextZ = state.z + Math.cos(state.yaw) * step

  // その場で向きを変えるだけでも、頭やお尻が隣の人に当たることがある。
  // すでに重なっているときは、離れるための動きを止めない
  const overlapBefore = bodyOverlap(state, state.x, state.z, previousYaw, all)
  const overlapTurned = bodyOverlap(state, state.x, state.z, state.yaw, all)
  const overlapNext = bodyOverlap(state, nextX, nextZ, state.yaw, all)
  const hitsBody =
    (overlapBefore <= 0 && overlapTurned > 0) || (overlapNext > 0 && overlapNext > overlapTurned)

  // 障害物や他の動物・来場者にぶつかりそうなら、そこで立ち止まる。
  // 万一いま障害物に重なっていたら（出現時など）、抜け出せるよう障害物では止めない
  const stuck = !isFree(state.x, state.z, state.radius)
  const hitsObstacle = !stuck && !isFree(nextX, nextZ, state.radius)
  if (hitsObstacle || hitsBody) {
    if (overlapBefore <= 0) state.yaw = previousYaw
    state.mode = 'idle'
    state.timer = randomIn(0.8, 2.5)
    return
  }
  state.x = nextX
  state.z = nextZ

  state.gait = Math.min(1, state.gait + delta * 4)
  state.phase += delta * model.strideRate * Math.max(0.35, facing)
}

/** 腰を支点に振る脚（脚本体＋ひづめ） */
function AnimalLegMesh({
  leg,
  legRef,
}: {
  leg: AnimalLeg
  legRef: (el: Group | null) => void
}) {
  const hoofHeight = Math.min(0.08, leg.length * 0.18)
  return (
    <group ref={legRef} position={leg.hip}>
      <mesh position={[0, -(leg.length - hoofHeight) / 2, 0]} castShadow>
        <boxGeometry args={[leg.width, leg.length - hoofHeight, leg.width]} />
        <meshStandardMaterial color={leg.color} roughness={0.88} metalness={0.04} />
      </mesh>
      <mesh position={[0, -leg.length + hoofHeight / 2, 0]} castShadow>
        <boxGeometry args={[leg.width + 0.01, hoofHeight, leg.width + 0.01]} />
        <meshStandardMaterial color={leg.hoofColor} roughness={0.8} metalness={0.04} />
      </mesh>
    </group>
  )
}
