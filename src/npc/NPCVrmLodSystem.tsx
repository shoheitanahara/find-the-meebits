import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import {
  CREATOR_NPC_ID,
  INTERACTION_DISTANCE,
  PLAYER_START_POSITION,
} from '../game/gameConfig'
import { getNpcMaxConcurrentVrm, getWarmupLoadDistance } from '../game/perfConfig'
import { getPlayerWorldPosition } from '../avatar/playerWorldState'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { useGameStore } from '../stores/gameStore'
import { useNpcStore } from '../stores/npcStore'
import { getActiveVrmNpcIdsSnapshot, setActiveVrmNpcIds } from './vrmLodState'
import { isNpcWithinVrmRange } from './vrmLodUtils'
import { updateNpcView } from './npcView'
import type { Vector3Tuple } from '../types/game'

type LodCandidate = {
  id: string
  distance: number
}

function isForcedVrmNpc(
  npcId: string,
  dialogueNpcId: string | null,
  nearestNpcId: string | null,
) {
  return npcId === CREATOR_NPC_ID || npcId === dialogueNpcId || npcId === nearestNpcId
}

function selectActiveVrmNpcIds(
  candidates: LodCandidate[],
  forcedNpcIds: string[],
  maxConcurrent: number,
) {
  const sorted = [...candidates].sort((left, right) => left.distance - right.distance)
  const activeIds = new Set<string>()
  const forcedSet = new Set(forcedNpcIds)

  for (const forcedId of forcedNpcIds) {
    activeIds.add(forcedId)
  }

  for (const candidate of sorted) {
    if (activeIds.size >= maxConcurrent) {
      break
    }

    activeIds.add(candidate.id)
  }

  if (activeIds.size <= maxConcurrent) {
    return activeIds
  }

  const rankedActive = sorted.filter((candidate) => activeIds.has(candidate.id))

  while (activeIds.size > maxConcurrent) {
    const farthestRemovable = [...rankedActive]
      .reverse()
      .find((candidate) => !forcedSet.has(candidate.id))

    if (!farthestRemovable) {
      break
    }

    activeIds.delete(farthestRemovable.id)
  }

  return activeIds
}

/** 表示する NPC の選び直しは数フレームおきで十分（近い相手・会話相手が変わったときは即時） */
const LOD_EVERY_FRAMES = 4

export function NPCVrmLodSystem() {
  const frameRef = useRef(0)
  const lastSelectionKeyRef = useRef('')

  useFrame(({ camera }) => {
    updateNpcView(camera)
    const { gamePhase, npcProfiles, npcLayoutVersion, npcResetVersion } = useGameStore.getState()
    const { isOpen: isDialogueOpen, activeNpcId: dialogueNpcId } = useDialogueStore.getState()

    if (gamePhase !== 'intro' && gamePhase !== 'preparing' && gamePhase !== 'playing' && gamePhase !== 'timedOut') {
      lastSelectionKeyRef.current = ''
      setActiveVrmNpcIds([])
      useNpcStore.getState().setNearestNpcId(null)
      return
    }

    const isWarmupPhase = gamePhase === 'intro' || gamePhase === 'preparing'
    const playerPosition: Vector3Tuple = isWarmupPhase
      ? [PLAYER_START_POSITION[0], PLAYER_START_POSITION[1], PLAYER_START_POSITION[2]]
      : getPlayerWorldPosition()
    const npcPositions = useNpcStore.getState().npcPositions
    const canDetectInteraction = gamePhase === 'playing' && !isDialogueOpen

    let nearestNpcId: string | null = null
    if (canDetectInteraction) {
      let nearestDistance = Infinity
      for (const npc of npcProfiles) {
        const npcPosition = npcPositions[npc.id] ?? npc.position
        const distance = Math.hypot(playerPosition[0] - npcPosition[0], playerPosition[2] - npcPosition[2])
        if (distance <= INTERACTION_DISTANCE && distance < nearestDistance) {
          nearestDistance = distance
          nearestNpcId = npc.id
        }
      }
    }
    useNpcStore.getState().setNearestNpcId(nearestNpcId)

    frameRef.current += 1
    const selectionKey = `${gamePhase}|${npcLayoutVersion}|${npcResetVersion}|${dialogueNpcId}|${nearestNpcId}`
    if (selectionKey === lastSelectionKeyRef.current && frameRef.current % LOD_EVERY_FRAMES !== 0) return
    lastSelectionKeyRef.current = selectionKey

    const previousActiveIds = getActiveVrmNpcIdsSnapshot()
    const eligibleCandidates: LodCandidate[] = []

    for (const npc of npcProfiles) {
      const position = npcPositions[npc.id] ?? npc.position
      const distance = Math.hypot(playerPosition[0] - position[0], playerPosition[2] - position[2])
      const wasActive = previousActiveIds.has(npc.id)
      const isForced = isForcedVrmNpc(npc.id, dialogueNpcId, nearestNpcId)
      const inRange = isNpcWithinVrmRange(distance, playerPosition, position, wasActive)

      if (!inRange && !isForced) {
        continue
      }

      if (isWarmupPhase && !isForced && distance > getWarmupLoadDistance()) {
        continue
      }

      eligibleCandidates.push({ id: npc.id, distance })
    }

    const hasCreator = npcProfiles.some((npc) => npc.id === CREATOR_NPC_ID)
    const forcedNpcIds = [
      hasCreator ? CREATOR_NPC_ID : null,
      dialogueNpcId,
      nearestNpcId,
    ].filter((npcId): npcId is string => Boolean(npcId))

    setActiveVrmNpcIds(
      selectActiveVrmNpcIds(eligibleCandidates, forcedNpcIds, getNpcMaxConcurrentVrm()),
    )
  })

  return null
}
