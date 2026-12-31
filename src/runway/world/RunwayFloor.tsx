import { useMemo } from 'react'
import { MeshReflectorMaterial } from '@react-three/drei'
import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three'
import { isMobilePerfMode } from '../../game/perfConfig'
import { RUNWAY } from '../config'

const BASE_SAMPLE = 'vec4 base = texture2DProj(tDiffuse, new_vUv);'
const DIFFUSE_MIX =
  'diffuseColor.rgb = diffuseColor.rgb * ((1.0 - min(1.0, mirror)) + newMerge.rgb * mixStrength);'

/**
 * drei の反射素材を 2 点だけ差し替える。
 * - 標準のぼかしは格子模様が出るので、円形に散らした 16 点の平均にする
 * - 標準は床の明るさに反射を掛け算するので、暗い床では消える。光として足す
 */
function patchReflection(
  this: MeshStandardMaterial,
  shader: WebGLProgramParametersWithUniforms,
) {
  Object.getPrototypeOf(this).onBeforeCompile.call(this, shader)
  const { blur, strength } = RUNWAY.floorReflection
  shader.fragmentShader = shader.fragmentShader
    .replace(
      BASE_SAMPLE,
      `vec2 reflectUv = new_vUv.xy / new_vUv.w;
      float spin = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      vec4 base = vec4(0.0);
      for (int i = 0; i < 16; i++) {
        float radius = sqrt((float(i) + 0.5) / 16.0) * ${blur.toFixed(4)};
        float theta = float(i) * 2.3999632 + spin;
        base += min(texture2D(tDiffuse, reflectUv + radius * vec2(cos(theta), sin(theta))), vec4(1.0));
      }
      base /= 16.0;`,
    )
    .replace(DIFFUSE_MIX, `totalEmissiveRadiance += merge.rgb * ${strength.toFixed(4)};`)
}

/** 磨いた黒い床。PC では会場がうっすら映り込む（スマホは描画が倍になるので映り込みなし） */
export function RunwayFloor({
  width,
  depth,
  centerZ,
}: {
  width: number
  depth: number
  centerZ: number
}) {
  const reflective = useMemo(() => !isMobilePerfMode(), [])
  return (
    <mesh position={[0, 0, centerZ]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[width, depth]} />
      {reflective ? (
        <MeshReflectorMaterial
          color={RUNWAY.colors.floor}
          roughness={0.8}
          resolution={RUNWAY.floorReflection.resolution}
          mirror={0}
          onBeforeCompile={patchReflection}
        />
      ) : (
        <meshStandardMaterial color={RUNWAY.colors.floor} roughness={0.8} />
      )}
    </mesh>
  )
}
