/**
 * 来場者どうしの交流（動きだけ。会話文は出さない）。
 *
 * - chat: 近くの 2 人が歩み寄り、向かい合って立ち話（身振り・うなずき）
 * - wave: 少し離れた 2 人が立ち止まって手を振り合う
 * - jog : 2 人が並んで、同じ方向へ少し走る
 *
 * 歩き回っている来場者（role: walk）だけが参加する。
 * 各 NPC は毎フレーム reportSocialAgent で位置を知らせ、
 * ParkNpcSocialSystem が tickNpcSocial で組み合わせを決める。
 * Meet Sergito の工房（WorkshopWalkers） と Hip Hop Club（ClubAudience）も、立ち話だけに絞って使う。
 */

import { hasNpcSpace } from '../npc/npcAvoidance'

export type NpcSocialKind = 'chat' | 'wave' | 'jog'

type Agent = {
  x: number
  z: number
  rotY: number
  /** 自由に歩いている（立ち止まり・会話中ではない） */
  free: boolean
  lastSeen: number
  /** この時刻までは次の交流に誘わない */
  cooldownUntil: number
}

export type NpcSocialInteraction = {
  kind: NpcSocialKind
  ids: [string, string]
  /** approach = 位置へ歩いて向かう / act = 本番 */
  phase: 'approach' | 'act'
  /** 本番が始まった時刻（act になってから） */
  startedAt: number
  /** 本番の長さ（秒） */
  duration: number
  /** 各自の立ち位置（approach の目的地。wave は今いる場所） */
  slots: [{ x: number; z: number }, { x: number; z: number }]
  /** jog の走る向き（rad, ワールド Y） */
  runYaw: number
  arrived: [boolean, boolean]
  createdAt: number
  /** 立ち話で、だれが身振りをするかの順番の種 */
  seed: number
}

export type NpcSocialAssignment = { interaction: NpcSocialInteraction; role: 0 | 1 }

const agents = new Map<string, Agent>()
const assignments = new Map<string, NpcSocialAssignment>()
const interactions = new Set<NpcSocialInteraction>()

const CONFIG = {
  /** 何秒ごとに組み合わせを探すか */
  scanInterval: 1.6,
  /** 同時に起きる交流の上限 */
  maxConcurrent: 3,
  /** 1 回の交流のあと、その人を誘わない秒数 */
  cooldown: [18, 32] as const,
  /** 1 回の探索で交流を始める確率（にぎやかすぎないように） */
  startChance: 0.55,
  /** 立ち話・ジョグの相手の距離（m） */
  nearRange: [1.6, 6.5] as const,
  /** 手を振り合う相手の距離（m） */
  waveRange: [3.5, 7] as const,
  /** 立ち話で向かい合う間隔（中心間, m） */
  chatGap: 1.15,
  /** ジョグで並ぶ間隔（m） */
  jogGap: 1.0,
  duration: { chat: [7, 12], wave: [2.4, 3.2], jog: [3.5, 5.5] } as const,
  /** 歩み寄りがこの秒数で終わらなければやめる */
  approachTimeout: 9,
}

/** 毎フレーム、各 NPC が今の位置と自由かどうかを知らせる */
export function reportSocialAgent(id: string, x: number, z: number, rotY: number, free: boolean, now: number) {
  const agent = agents.get(id)
  if (agent) {
    agent.x = x
    agent.z = z
    agent.rotY = rotY
    agent.free = free
    agent.lastSeen = now
  } else {
    // 入ってすぐ全員が組み合わさらないよう、最初は少しばらけて待つ
    agents.set(id, { x, z, rotY, free, lastSeen: now, cooldownUntil: now + 4 + Math.random() * 14 })
  }
}

export function getNpcSocial(id: string): NpcSocialAssignment | null {
  return assignments.get(id) ?? null
}

/** 自分の立ち位置に着いた */
export function markNpcSocialArrived(id: string) {
  const assignment = assignments.get(id)
  if (assignment) assignment.interaction.arrived[assignment.role] = true
}

/** 交流をやめる（相手もいっしょにやめる）。プレイヤーが話しかけたときなど */
export function endNpcSocial(id: string, now: number) {
  const assignment = assignments.get(id)
  if (assignment) finish(assignment.interaction, now)
}

/** ゾーンを出るときなどに全部消す */
export function resetNpcSocial() {
  agents.clear()
  assignments.clear()
  interactions.clear()
}

function finish(interaction: NpcSocialInteraction, now: number) {
  interactions.delete(interaction)
  for (const id of interaction.ids) {
    assignments.delete(id)
    const agent = agents.get(id)
    if (agent) agent.cooldownUntil = now + rand(CONFIG.cooldown[0], CONFIG.cooldown[1])
  }
}

function rand(min: number, max: number) {
  return min + Math.random() * (max - min)
}

let scanTimer = 0

export type NpcSocialOptions = {
  /** 立ち話だけにする（狭い屋内用） */
  chatOnly?: boolean
  /** 同時に起きる交流の上限 */
  maxConcurrent?: number
  /** 1 回の探索で交流を始める確率 */
  startChance?: number
}

/**
 * 1 フレームに 1 回だけ呼ぶ。進行（歩み寄り → 本番 → 終わり）と新しい組み合わせ。
 * isWalkable は立ち位置・走る先が歩ける場所かの判定。
 */
export function tickNpcSocial(
  dt: number,
  now: number,
  isWalkable: (x: number, z: number) => boolean,
  options: NpcSocialOptions = {},
) {
  // 見えなくなった NPC（ゾーン移動・アンマウント）を消す
  for (const [id, agent] of agents) {
    if (now - agent.lastSeen > 1.5) {
      endNpcSocial(id, now)
      agents.delete(id)
    }
  }

  for (const interaction of [...interactions]) {
    if (interaction.phase === 'approach') {
      if (interaction.arrived[0] && interaction.arrived[1]) {
        interaction.phase = 'act'
        interaction.startedAt = now
      } else if (now - interaction.createdAt > CONFIG.approachTimeout) {
        finish(interaction, now)
      }
    } else if (now - interaction.startedAt > interaction.duration) {
      finish(interaction, now)
    }
  }

  scanTimer -= dt
  if (scanTimer > 0) return
  scanTimer = CONFIG.scanInterval * rand(0.7, 1.3)
  if (interactions.size >= (options.maxConcurrent ?? CONFIG.maxConcurrent)) return
  if (Math.random() > (options.startChance ?? CONFIG.startChance)) return

  const free = [...agents.entries()].filter(
    ([id, agent]) => agent.free && !assignments.has(id) && agent.cooldownUntil <= now,
  )
  if (free.length < 2) return

  // ランダムな順で、最初に条件の合うペアを 1 組だけ
  free.sort(() => Math.random() - 0.5)
  for (let i = 0; i < free.length; i += 1) {
    for (let j = i + 1; j < free.length; j += 1) {
      const [idA, a] = free[i]
      const [idB, b] = free[j]
      const interaction = tryCreate(idA, a, idB, b, now, isWalkable, options.chatOnly ?? false)
      if (interaction) {
        interactions.add(interaction)
        assignments.set(idA, { interaction, role: 0 })
        assignments.set(idB, { interaction, role: 1 })
        return
      }
    }
  }
}

function tryCreate(
  idA: string,
  a: Agent,
  idB: string,
  b: Agent,
  now: number,
  isWalkable: (x: number, z: number) => boolean,
  chatOnly: boolean,
): NpcSocialInteraction | null {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const distance = Math.hypot(dx, dz)
  const base = {
    ids: [idA, idB] as [string, string],
    phase: 'approach' as const,
    startedAt: 0,
    arrived: [false, false] as [boolean, boolean],
    createdAt: now,
    seed: Math.random() * 10,
    runYaw: 0,
  }

  const near = distance >= CONFIG.nearRange[0] && distance <= CONFIG.nearRange[1]
  const waveOk = distance >= CONFIG.waveRange[0] && distance <= CONFIG.waveRange[1]
  if (!near && (chatOnly || !waveOk)) return null

  const roll = Math.random()
  const kind: NpcSocialKind = near ? (chatOnly || roll < 0.5 ? 'chat' : roll < 0.75 ? 'jog' : 'wave') : 'wave'

  if (kind === 'wave') {
    return {
      ...base,
      kind,
      duration: rand(CONFIG.duration.wave[0], CONFIG.duration.wave[1]),
      // その場で立ち止まる
      slots: [
        { x: a.x, z: a.z },
        { x: b.x, z: b.z },
      ],
      arrived: [true, true],
    }
  }

  const ux = dx / distance
  const uz = dz / distance
  const mx = (a.x + b.x) / 2
  const mz = (a.z + b.z) / 2

  if (kind === 'chat') {
    const half = CONFIG.chatGap / 2
    const slots: NpcSocialInteraction['slots'] = [
      { x: mx - ux * half, z: mz - uz * half },
      { x: mx + ux * half, z: mz + uz * half },
    ]
    if (!slots.every((s) => isWalkable(s.x, s.z) && hasNpcSpace(s.x, s.z, base.ids))) return null
    return { ...base, kind, duration: rand(CONFIG.duration.chat[0], CONFIG.duration.chat[1]), slots }
  }

  // jog: 2 人の並び（A→B）に直角な向きへ走る。走った先も歩ける場所だけ
  const half = CONFIG.jogGap / 2
  const slots: NpcSocialInteraction['slots'] = [
    { x: mx - ux * half, z: mz - uz * half },
    { x: mx + ux * half, z: mz + uz * half },
  ]
  const duration = rand(CONFIG.duration.jog[0], CONFIG.duration.jog[1])
  const sign = Math.random() < 0.5 ? 1 : -1
  // 直角の向き（ワールド: 前 = (sin yaw, cos yaw)）
  const rx = -uz * sign
  const rz = ux * sign
  const runYaw = Math.atan2(rx, rz)
  const reach = NPC_JOG_SPEED * duration
  const ok = slots.every((s) =>
    [0.33, 0.66, 1].every((f) => isWalkable(s.x + rx * reach * f, s.z + rz * reach * f)),
  )
  if (!ok || !slots.every((s) => isWalkable(s.x, s.z) && hasNpcSpace(s.x, s.z, base.ids))) return null
  return { ...base, kind, duration, slots, runYaw }
}

/** 今の向きから目標の向きへ、近い回りでなめらかに向ける */
export function turnToward(current: number, target: number, delta: number, speed: number) {
  const diff = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + diff * (1 - Math.exp(-delta * speed))
}

/** ジョグの速さ（m/s） */
export const NPC_JOG_SPEED = 2.4

/** 開発用: いま起きている交流の一覧 */
export function debugNpcSocial() {
  return [...interactions].map((i) => ({ kind: i.kind, phase: i.phase, ids: i.ids, arrived: i.arrived }))
}
