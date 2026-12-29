import { useFrame } from '@react-three/fiber'
import { useEffect } from 'react'
import { PLAYER_AVOID_ID, removeNpcPosition, reportNpcPosition } from './npcAvoidance'

/**
 * プレイヤーの位置を、NPC がよける相手として毎フレーム知らせる。
 * NPC の群れのコンポーネントで 1 回だけ呼ぶ。プレイヤーの動きには影響しない。
 */
export function useNpcAvoidPlayer(player: { x: number; z: number; ready?: boolean }) {
  useFrame(() => {
    if (player.ready !== false) reportNpcPosition(PLAYER_AVOID_ID, player.x, player.z)
  })
  useEffect(() => () => removeNpcPosition(PLAYER_AVOID_ID), [])
}
