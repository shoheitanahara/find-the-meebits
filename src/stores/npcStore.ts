import { create } from 'zustand'
import type { Vector3Tuple } from '../types/game'

const NPC_POSITION_EPSILON = 0.05

type NpcState = {
  nearestNpcId: string | null
  npcPositions: Record<string, Vector3Tuple>
  setNearestNpcId: (npcId: string | null) => void
  setNpcPosition: (npcId: string, position: Vector3Tuple) => void
  /** 指定 ID 以外の座標を捨てる（ゾーン切替・パーク入場時の幽霊座標対策） */
  retainNpcPositions: (npcIds: Iterable<string>) => void
}

/** 座標の変更を購読側へまとめて知らせる間隔 */
const POSITION_NOTIFY_INTERVAL_MS = 100
let positionNotifyTimer: ReturnType<typeof setTimeout> | null = null

/**
 * 座標は数百体ぶんが絶えず変わる。1 体ごとに全体をコピーして全購読者へ知らせると重いので、
 * 値はその場で書き換え（getState() では常に最新）、通知は 100ms ごとに 1 回へまとめる。
 */
export const useNpcStore = create<NpcState>((set, get) => ({
  nearestNpcId: null,
  npcPositions: {},
  setNearestNpcId: (nearestNpcId) => {
    if (get().nearestNpcId !== nearestNpcId) set({ nearestNpcId })
  },
  setNpcPosition: (npcId, position) => {
    const positions = get().npcPositions
    const current = positions[npcId]
    if (
      current &&
      Math.abs(current[0] - position[0]) < NPC_POSITION_EPSILON &&
      Math.abs(current[2] - position[2]) < NPC_POSITION_EPSILON
    ) {
      return
    }

    positions[npcId] = position
    if (positionNotifyTimer !== null) return
    positionNotifyTimer = setTimeout(() => {
      positionNotifyTimer = null
      set((state) => ({ npcPositions: { ...state.npcPositions } }))
    }, POSITION_NOTIFY_INTERVAL_MS)
  },
  retainNpcPositions: (npcIds) =>
    set((state) => {
      const keep = new Set(npcIds)
      const next: Record<string, Vector3Tuple> = {}
      for (const [id, position] of Object.entries(state.npcPositions)) {
        if (keep.has(id)) next[id] = position
      }
      const nearestNpcId =
        state.nearestNpcId && keep.has(state.nearestNpcId) ? state.nearestNpcId : null
      return { npcPositions: next, nearestNpcId }
    }),
}))
