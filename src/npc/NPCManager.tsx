import { useLayoutEffect } from 'react'
import { finalizeVrmInstancePoolEviction } from '../avatar/vrmInstancePool'
import { useGameStore } from '../stores/gameStore'
import { getPlayerWorldState } from '../avatar/playerWorldState'
import { NPC } from './NPC'
import { useNpcAvoidPlayer } from './useNpcAvoidPlayer'
import { NpcCrowdInstances } from './NpcCrowdInstances'

export function NPCManager() {
  useNpcAvoidPlayer(getPlayerWorldState())
  const npcProfiles = useGameStore((state) => state.npcProfiles)
  const npcLayoutVersion = useGameStore((state) => state.npcLayoutVersion)

  useLayoutEffect(() => {
    finalizeVrmInstancePoolEviction()
  }, [npcLayoutVersion])

  return (
    <group key={`layout-${npcLayoutVersion}`}>
      {npcProfiles.map((profile) => (
        <NPC key={`${profile.id}-${profile.meebitNumber}`} profile={profile} />
      ))}
      {npcProfiles.length > 0 ? <NpcCrowdInstances capacity={npcProfiles.length} /> : null}
    </group>
  )
}
