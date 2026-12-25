import { useMemo } from 'react'
import { Stars } from '@react-three/drei'
import { applyOutdoorTimeOfDay, getSharedTimeOfDay, type OutdoorLook } from '../../park/outdoorTimeOfDay'
import { mixHex } from '../../top/parkTimeOfDay'
import { FishingWorldFx } from './FishingTackle'
import { IslandVoxelRocks } from './IslandVoxelRocks'
import { SeaSplashes } from './SeaSplashes'
import { SeaSurface } from './SeaSurface'
import { SeaFishShadows } from './SeaFishShadows'
import { VoxelIslandGround } from './VoxelIslandGround'

/** 昼の見た目（基準）。パークと同じ時間帯で明るさと色を変える */
const DAY_LOOK: OutdoorLook = {
  background: '#b9d6f2',
  fog: '#c8dff2',
  ambient: 0.78,
  ambientColor: '#fff6ea',
  hemiSky: '#dff0ff',
  hemiGround: '#e8c9a0',
  hemiIntensity: 0.85,
  sunIntensity: 1.45,
  sunColor: '#ffe2b0',
  fill: 1,
  showStars: false,
}

/** 孤島ビーチ：ボクセル砂浜＋海。 */
export function ShoreBeach() {
  const look = useMemo(() => applyOutdoorTimeOfDay(DAY_LOOK, getSharedTimeOfDay()), [])
  return (
    <>
      <color attach="background" args={[look.background]} />
      <fog attach="fog" args={[look.fog, 42, 120]} />
      {look.showStars ? <Stars radius={90} depth={30} count={1200} factor={3} saturation={0.1} fade speed={0.2} /> : null}
      <ambientLight intensity={look.ambient} color={look.ambientColor} />
      <hemisphereLight args={[look.hemiSky, look.hemiGround, look.hemiIntensity]} />
      <directionalLight
        position={[10, 18, 8]}
        intensity={look.sunIntensity}
        color={look.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-6, 8, -4]} intensity={0.35 * look.fill} color="#a8c8e8" />

      <SeaSurface fill={look.fill} />
      <VoxelIslandGround />
      <IslandVoxelRocks />

      <SeaFishShadows />
      <FishingWorldFx />
      <SeaSplashes color={mixHex('#8fb4c6', '#f2fbfb', look.fill)} />
    </>
  )
}
