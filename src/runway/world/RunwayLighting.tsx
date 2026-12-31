import { useMemo } from 'react'
import { Object3D } from 'three'
import { getShadowMapSize } from '../../game/perfConfig'
import { RUNWAY } from '../config'

type Point = readonly [number, number, number]

/**
 * 会場の照明。白のみ・動かさない。
 * 主役は正面のキーライト 1 灯（影もこれだけ）で、残りは輪郭と客席の顔を読ませるための弱い光。
 */
export function RunwayLighting() {
  const { ambient, hemisphere, key, pools, rim, audience } = RUNWAY.lighting
  const shadowMapSize = getShadowMapSize()

  return (
    <>
      <ambientLight intensity={ambient} />
      <hemisphereLight args={['#ffffff', '#3a3a3a', hemisphere]} />

      {/* キー: 入口側の上から。歩いてくるモデルの顔を照らし、影を奥へ落とす */}
      <AimedSpot
        position={key.position}
        target={key.target}
        angle={key.angle}
        intensity={key.intensity}
        shadowMapSize={shadowMapSize}
      />

      {/* 真上: ランウェイに沿って緩やかな明暗をつくる */}
      {pools.z.map((z) => (
        <AimedSpot
          key={`pool-${z}`}
          position={[0, pools.y, z]}
          target={[0, 0, z]}
          angle={pools.angle}
          intensity={pools.intensity}
        />
      ))}

      {/* 奥の上から: 肩と髪の輪郭、ランウェイ表面の艶 */}
      <AimedSpot
        position={rim.position}
        target={rim.target}
        angle={rim.angle}
        intensity={rim.intensity}
      />

      {/* 白いランウェイからの照り返し: 左右の客席の顔 */}
      {[-1, 1].map((side) => (
        <AimedSpot
          key={`audience-${side}`}
          position={[side * audience.x, audience.y, audience.z]}
          target={[side * audience.targetX, audience.targetY, audience.z]}
          angle={audience.angle}
          intensity={audience.intensity}
        />
      ))}
    </>
  )
}

/** 距離で減衰しないスポット（明るさを会場全体で揃えるため decay は使わない） */
function AimedSpot({
  position,
  target,
  angle,
  intensity,
  shadowMapSize,
}: {
  position: Point
  target: Point
  angle: number
  intensity: number
  /** 指定したときだけ影を落とす */
  shadowMapSize?: number
}) {
  const targetObject = useMemo(() => new Object3D(), [])
  return (
    <>
      <primitive object={targetObject} position={target} />
      <spotLight
        position={position}
        target={targetObject}
        angle={angle}
        penumbra={1}
        decay={0}
        intensity={intensity}
        castShadow={shadowMapSize !== undefined}
        shadow-mapSize={[shadowMapSize ?? 512, shadowMapSize ?? 512]}
        shadow-camera-near={2}
        shadow-camera-far={34}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={4}
      />
    </>
  )
}
