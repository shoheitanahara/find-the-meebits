import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { type DirectionalLight, Object3D, Vector3 } from 'three'
import { getPlayerWorldState } from '../avatar/playerWorldState'
import type { VenueId } from '../game/venueConfig'
import { getShadowMapSize } from '../game/perfConfig'
import { getVenueTheme } from '../game/venueConfig'

type LightingProps = {
  venueId: VenueId
}

/**
 * 影を計算する範囲（プレイヤー周辺の半径）。
 * 会場全体（180m 四方）を 1 枚に収めると影がぼやけ、遠くの全員ぶんを毎フレーム描くことにもなる。
 */
const SHADOW_HALF = 38
/** カメラは常に -Z を見るので、範囲を画面の奥側へ寄せる */
const SHADOW_FORWARD = 20
/** 範囲を動かす刻み。細かく動かすと影の縁がちらつく */
const SHADOW_STEP = 4

export function Lighting({ venueId }: LightingProps) {
  const theme = getVenueTheme(venueId)
  const shadowMapSize = getShadowMapSize()
  const lightRef = useRef<DirectionalLight>(null)
  const target = useMemo(() => new Object3D(), [])
  // 向きは元の光源のまま、影が届く距離まで離す
  const offset = useMemo(
    () => new Vector3(...theme.directionalPosition).normalize().multiplyScalar(60),
    [theme],
  )

  useFrame(() => {
    const light = lightRef.current
    if (!light) return
    const player = getPlayerWorldState()
    const x = Math.round(player.x / SHADOW_STEP) * SHADOW_STEP
    const z = Math.round((player.z - SHADOW_FORWARD) / SHADOW_STEP) * SHADOW_STEP
    target.position.set(x, 0, z)
    light.position.set(x + offset.x, offset.y, z + offset.z)
  })

  return (
    <>
      <ambientLight intensity={theme.ambientIntensity} />
      <hemisphereLight
        args={[theme.hemisphereSky, theme.hemisphereGround, theme.hemisphereIntensity]}
      />
      <primitive object={target} />
      <directionalLight
        ref={lightRef}
        castShadow
        target={target}
        intensity={theme.directionalIntensity}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
        shadow-camera-bottom={-SHADOW_HALF}
        shadow-camera-far={130}
        shadow-camera-left={-SHADOW_HALF}
        shadow-camera-near={1}
        shadow-camera-right={SHADOW_HALF}
        shadow-camera-top={SHADOW_HALF}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
      />
      {theme.pointLights.map((light, index) => (
        <pointLight
          key={`${index}-${light.color}-${light.position.join('-')}`}
          color={light.color}
          distance={light.distance}
          intensity={light.intensity}
          position={light.position}
        />
      ))}
    </>
  )
}
