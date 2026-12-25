import { useEffect, useMemo } from 'react'
import { AdditiveBlending, MeshBasicMaterial, MeshStandardMaterial, Vector2 } from 'three'
import { getGlowPoolTexture } from '../../top/treats/treatTextures'
import { NIGHT_MOOD } from '../config'
import { collectLamps } from './streetLayout'
import { buildStreetGeometry, LAMP_LIGHT } from './streetModel'
import { createAsphaltMaps, createBrickMaps, createGrainMap, createPaneAtlas } from './streetTextures'

function createStreetMaterials() {
  const grain = createGrainMap()
  return {
    brick: new MeshStandardMaterial({
      ...createBrickMaps(), normalScale: new Vector2(0.9, 0.9), vertexColors: true, roughness: 0.93,
    }),
    trim: new MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.85 }),
    iron: new MeshStandardMaterial({ map: grain, vertexColors: true, roughness: 0.48, metalness: 0.45 }),
    // 窓明かりは光源を置かず、描いた明るさのまま見せる
    pane: new MeshBasicMaterial({ map: createPaneAtlas(), vertexColors: true, toneMapped: false }),
    ground: new MeshStandardMaterial({ ...createAsphaltMaps(), normalScale: new Vector2(0.5, 0.5), roughness: 0.86 }),
    glow: new MeshBasicMaterial({
      map: getGlowPoolTexture(), color: NIGHT_MOOD.lampColor, transparent: true, opacity: 0.2,
      blending: AdditiveBlending, depthWrite: false,
    }),
  }
}

type StreetMaterials = ReturnType<typeof createStreetMaterials>
let sharedMaterials: StreetMaterials | null = null

/** 壁・店先・街灯・床。素材ごとに 1 メッシュ */
export function StreetDressing() {
  const geometry = useMemo(() => buildStreetGeometry(), [])
  const lamps = useMemo(() => collectLamps(), [])
  const materials = (sharedMaterials ??= createStreetMaterials())
  useEffect(() => () => Object.values(geometry).forEach((g) => g.dispose()), [geometry])

  return (
    <group>
      {(Object.keys(geometry) as Array<keyof typeof geometry>).map((key) => (
        <mesh key={key} geometry={geometry[key]} material={materials[key]} />
      ))}
      {lamps.map((lamp) => (
        <pointLight
          key={`${lamp.x}:${lamp.z}`}
          position={[lamp.x + lamp.nx * LAMP_LIGHT.n, LAMP_LIGHT.y, lamp.z + lamp.nz * LAMP_LIGHT.n]}
          intensity={NIGHT_MOOD.fillIntensity}
          distance={NIGHT_MOOD.fillDistance}
          decay={NIGHT_MOOD.lampDecay}
          color={NIGHT_MOOD.lampColor}
        />
      ))}
    </group>
  )
}
