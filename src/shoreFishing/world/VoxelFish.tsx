import { useEffect, useMemo, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type Material } from 'three'
import type { FishKindId } from '../config'
import { getFishModel, type FishModel } from './fishModels'

/** 泳ぎ・はねの強さと速さ。毎フレーム書き換える */
export type FishMotionState = { amount: number; speed: number }

type SwimUniforms = { uPhase: { value: number }; uAmount: { value: number } }

/** 頭を軸に、尾へ行くほど大きくしならせる */
function patchSwim(material: Material, model: FishModel, uniforms: SwimUniforms) {
  const span = (model.headZ - model.tailZ).toFixed(3)
  const motion = {
    swim: `
      float s = clamp((${model.headZ.toFixed(3)} - position.z) / ${span}, 0.0, 1.0);
      transformed.x += sin(uPhase - s * 3.6) * uAmount * (0.12 + s * s) * ${(model.length * 0.2).toFixed(3)};`,
    flap: `
      float s = abs(position.x) / ${model.halfSpan.toFixed(3)};
      float tail = clamp(-position.z / ${(-model.tailZ).toFixed(3)}, 0.0, 1.0);
      transformed.y += sin(uPhase + position.z * 2.2) * uAmount * s * s * ${(model.length * 0.2).toFixed(3)};
      transformed.x += sin(uPhase * 0.7) * uAmount * tail * tail * (1.0 - s) * 0.16;`,
    sway: `
      float s = clamp(0.5 - position.y / ${model.length.toFixed(3)}, 0.0, 1.0);
      transformed.z += sin(uPhase - s * 2.0) * uAmount * s * s * 0.1;`,
  }[model.motion]
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPhase;\nuniform float uAmount;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${motion}`)
  }
  material.customProgramCacheKey = () => `shore-fish-${motion}`
  return material
}

/** 釣れた魚。1 メッシュで、体のしなりは頂点シェーダーで動かす */
export function VoxelFish({ fishId, motionRef }: { fishId: FishKindId; motionRef: RefObject<FishMotionState> }) {
  const { model, uniforms, material, depthMaterial } = useMemo(() => {
    const model = getFishModel(fishId)
    const uniforms: SwimUniforms = { uPhase: { value: 0 }, uAmount: { value: 0 } }
    return {
      model,
      uniforms,
      material: patchSwim(new MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.08 }), model, uniforms),
      depthMaterial: patchSwim(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }), model, uniforms),
    }
  }, [fishId])

  useEffect(() => () => {
    material.dispose()
    depthMaterial.dispose()
  }, [material, depthMaterial])

  useFrame((_, delta) => {
    const motion = motionRef.current
    uniforms.uPhase.value += Math.min(delta, 0.05) * motion.speed
    uniforms.uAmount.value = motion.amount
  })

  return (
    <mesh geometry={model.geometry} material={material} customDepthMaterial={depthMaterial} castShadow frustumCulled={false} />
  )
}
