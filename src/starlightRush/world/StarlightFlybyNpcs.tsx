import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group } from 'three'
import { getTabPausedMs } from '../../systems/tabPause'
import { STARLIGHT_RUSH } from '../config'
import { getDailyStarlightFlyby, type StarlightFlybyPilot } from '../dailyStarlightFlyby'
import { useStarlightRushStore } from '../store'
import { StarlightFlybyPilotView } from './StarlightFlybyPilot'

/**
 * 日替わり僚機の横切り（星とは別ルート：前方の上空を左右に）。
 * idle 中から VRM を先読みし、出現時のヒッチを抑える。
 * 表示・移動は playing 中のみ。
 */
export function StarlightFlybyNpcs() {
  const sessionKey = useStarlightRushStore((state) => state.sessionKey)
  const lineup = useMemo(() => getDailyStarlightFlyby(), [sessionKey])

  return (
    <group>
      {lineup.pilots.map((pilot) => (
        <StarlightFlybySlot key={`${lineup.dateKey}-${pilot.meebitNumber}`} pilot={pilot} />
      ))}
    </group>
  )
}

function StarlightFlybySlot({ pilot }: { pilot: StarlightFlybyPilot }) {
  const groupRef = useRef<Group>(null)
  const visibleRef = useRef(false)

  useFrame(() => {
    const group = groupRef.current
    if (!group) return

    const { phase, startedAt } = useStarlightRushStore.getState()
    if (phase !== 'playing' || startedAt === null) {
      if (visibleRef.current) {
        visibleRef.current = false
        group.visible = false
      }
      return
    }

    const elapsed = (performance.now() - startedAt - getTabPausedMs()) / 1000
    const { crossHalfWidth, crossCenterX, arcZ, yawTowardCamera } = STARLIGHT_RUSH.flyby
    const travel = pilot.speed * (elapsed - pilot.spawnAtSec)
    const span = crossHalfWidth * 2
    if (elapsed < pilot.spawnAtSec || travel > span) {
      if (visibleRef.current) {
        visibleRef.current = false
        group.visible = false
      }
      return
    }

    if (!visibleRef.current) {
      visibleRef.current = true
      group.visible = true
    }
    const s = travel / span
    const dir = pilot.direction
    const x = crossCenterX + dir * (travel - crossHalfWidth)
    // 中央付近で少し手前へ膨らむ弧 + ゆったり上下
    const arc = Math.sin(Math.PI * s)
    const z = pilot.depthZ + arcZ * arc
    const y = pilot.y + Math.sin(elapsed * 1.6 + pilot.meebitNumber) * 0.12
    group.position.set(x, y, z)
    // 機首は進行方向（±X）。少しカメラ側（+Z）へ振って横顔を見せる。弧に合わせて軽くバンク
    group.rotation.set(
      0,
      -dir * (Math.PI / 2 + yawTowardCamera * (0.6 + 0.4 * arc)),
      dir * 0.18 * Math.cos(Math.PI * s),
    )
  })

  return (
    <group
      ref={groupRef}
      visible={false}
      scale={STARLIGHT_RUSH.flyby.craftScale}
      userData={{ flyby: true }}
    >
      <StarlightFlybyPilotView pilot={pilot} />
    </group>
  )
}
