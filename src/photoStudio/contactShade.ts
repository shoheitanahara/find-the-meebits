import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import {
  DepthTexture,
  Matrix4,
  Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  SkinnedMesh,
  UnsignedIntType,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type Scene,
  type Skeleton,
  type WebGLRenderer,
} from 'three'

/**
 * 段差のきわを少し暗くする（アンビエントオクルージョン）。
 * 鼻や帽子のつばは、うしろの面と同じ向き・同じ色だと光だけでは見分けられず、溶けて見える。
 * 先に奥行きだけを描いておき、各画素のまわりに「手前へ出っ張ったもの」がどれだけあるかを数える。
 * 乱数を使わないので、GIF にしてもざらつかない。
 * Photo Booth と GIF ジェネレーターで共用する。
 */
const CONTACT_SHADE = {
  /** 陰が届く距離（m） */
  radius: 0.13,
  /** いちばん濃いところで、どれだけ暗くするか */
  strength: 0.9,
  /** 同じ面を自分自身の出っ張りと数えないためのゆとり（m） */
  bias: 0.006,
  samples: 96,
}
/** 奥行きを描くものだけを入れるレイヤー */
const DEPTH_LAYER = 5

const SHADE_FUNCTION = /* glsl */ `
uniform sampler2D contactDepth;
uniform mat4 contactProjection;
uniform mat4 contactProjectionInverse;

float contactViewZ(vec2 uv) {
  float depth = texture2D(contactDepth, uv).x;
  vec4 view = contactProjectionInverse * vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  return view.z / view.w;
}

float contactShade(vec3 position) {
  vec3 n = normalize(cross(dFdx(position), dFdy(position)));
  vec3 side = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
  vec3 across = cross(n, side);
  float hit = 0.0;
  float total = 0.0;
  for (int i = 0; i < CONTACT_SAMPLES; i++) {
    float k = (float(i) + 0.5) / float(CONTACT_SAMPLES);
    float angle = float(i) * 2.3999632;
    float reach = CONTACT_RADIUS * sqrt(k);
    float lift = 0.2 + 0.5 * fract(float(i) * 0.618034);
    vec3 p = position + reach * ((cos(angle) * side + sin(angle) * across) * sqrt(1.0 - lift * lift) + n * lift);
    vec4 clip = contactProjection * vec4(p, 1.0);
    float gap = contactViewZ(clip.xy / clip.w * 0.5 + 0.5) - p.z;
    // 近いものほど濃く。ずっと手前にある腕などは、離れているので数えない
    float weight = 1.0 - 0.8 * k;
    total += weight;
    hit += weight * smoothstep(CONTACT_BIAS, CONTACT_BIAS * 5.0, gap) * (1.0 - smoothstep(CONTACT_RADIUS, CONTACT_RADIUS * 2.0, gap));
  }
  return hit / total;
}
`

function createContactShade() {
  const target = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1, UnsignedIntType) })
  const depthMaterial = new MeshDepthMaterial()
  const size = new Vector2()
  const uniforms = {
    contactDepth: { value: target.depthTexture },
    contactProjection: { value: new Matrix4() },
    contactProjectionInverse: { value: new Matrix4() },
  }

  const addShade = (material: MeshStandardMaterial) => {
    material.defines = {
      ...material.defines,
      CONTACT_SAMPLES: CONTACT_SHADE.samples,
      CONTACT_RADIUS: CONTACT_SHADE.radius.toFixed(4),
      CONTACT_BIAS: CONTACT_SHADE.bias.toFixed(4),
    }
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${SHADE_FUNCTION}`)
        .replace(
          '#include <opaque_fragment>',
          `outgoingLight *= 1.0 - ${CONTACT_SHADE.strength.toFixed(2)} * contactShade(-vViewPosition);\n#include <opaque_fragment>`,
        )
    }
    material.customProgramCacheKey = () => 'studio-contact-shade'
    material.needsUpdate = true
  }

  let skeletons = new Set<Skeleton>()

  /** 今の姿勢の奥行きだけを描く */
  const renderDepth = (gl: WebGLRenderer, scene: Scene, camera: Camera) => {
    gl.getDrawingBufferSize(size)
    if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
    uniforms.contactProjection.value.copy(camera.projectionMatrix)
    uniforms.contactProjectionInverse.value.copy(camera.projectionMatrixInverse)

    const { background, overrideMaterial } = scene
    const previousTarget = gl.getRenderTarget()
    const cameraLayers = camera.layers.mask
    const { autoUpdate } = gl.shadowMap
    scene.background = null
    scene.overrideMaterial = depthMaterial
    camera.layers.set(DEPTH_LAYER)
    gl.shadowMap.autoUpdate = false
    // three は影を描いた次の描画で骨の更新を省く。そのままだと、陰だけ 1 コマ前の姿勢になる
    for (const skeleton of skeletons) skeleton.update()
    gl.setRenderTarget(target)
    gl.render(scene, camera)
    gl.setRenderTarget(previousTarget)
    gl.shadowMap.autoUpdate = autoUpdate
    camera.layers.mask = cameraLayers
    scene.overrideMaterial = overrideMaterial
    scene.background = background
  }

  return {
    /** Meebit の材質に陰を足す。読み込んだら 1 回だけ */
    attach: (root: Object3D) => {
      skeletons = new Set()
      root.traverse((object) => {
        if (!(object instanceof Mesh)) return
        if (object instanceof SkinnedMesh) skeletons.add(object.skeleton)
        object.layers.enable(DEPTH_LAYER)
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const material of materials) if (material instanceof MeshStandardMaterial) addShade(material)
      })
    },
    /** scene を描くたびに、直前で奥行きを描く。画面・写真・GIF のどの描画でも効く */
    install: (scene: Scene) => {
      const previous = scene.onBeforeRender
      let rendering = false
      scene.onBeforeRender = (gl, _scene, camera) => {
        if (rendering) return
        rendering = true
        renderDepth(gl, scene, camera)
        rendering = false
      }
      return () => {
        scene.onBeforeRender = previous
      }
    },
    dispose: () => {
      target.depthTexture?.dispose()
      target.dispose()
      depthMaterial.dispose()
    },
  }
}

/** Canvas の中で使う。返り値の関数に、読み込んだ Meebit を渡す */
export function useContactShade() {
  const scene = useThree((state) => state.scene)
  const shade = useMemo(createContactShade, [])
  useEffect(() => {
    const uninstall = shade.install(scene)
    return () => {
      uninstall()
      shade.dispose()
    }
  }, [shade, scene])
  return shade.attach
}
