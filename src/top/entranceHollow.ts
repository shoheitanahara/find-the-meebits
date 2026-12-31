/**
 * 建物の入口。1 枚の板に、奥へ続く暗い通路を描く（見る角度で奥行きが動く）。
 * 入口ぎわの床と壁だけがうっすら見え、すぐ真っ黒に沈む。
 */
import { Color, ShaderMaterial, Vector3 } from 'three'

const cache = new Map<string, ShaderMaterial>()

/** @param size 入口の板の寸法（幅・高さ・厚み） */
export function getEntranceHollowMaterial(accent: string, size: readonly [number, number, number]) {
  const key = `${accent}|${size.join('x')}`
  let material = cache.get(key)
  if (!material) {
    // 明かりの色味はほんの少しだけ
    const tint = new Color('#b9b2a8').lerp(new Color(accent), 0.35)
    material = new ShaderMaterial({
      uniforms: { uTint: { value: tint }, uHalf: { value: new Vector3(...size).multiplyScalar(0.5) } },
      vertexShader: /* glsl */ `
        varying vec3 vLocal;
        varying vec3 vRay;
        varying float vFront;
        void main() {
          vLocal = position;
          vFront = normal.z;
          // 建物は回転も拡大もしないので、ワールドの向きがそのまま使える
          vRay = (modelMatrix * vec4(position, 1.0)).xyz - cameraPosition;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTint;
        uniform vec3 uHalf;
        varying vec3 vLocal;
        varying vec3 vRay;
        varying float vFront;
        void main() {
          vec3 color = vec3(0.0);
          if (vFront > 0.5 && vRay.z < 0.0) {
            vec3 ray = normalize(vRay);
            // 通路の左右の壁と、床・天井のどちらに先に当たるか
            float side = (uHalf.x - sign(ray.x) * vLocal.x) / max(abs(ray.x), 1e-4);
            float level = (uHalf.y - sign(ray.y) * vLocal.y) / max(abs(ray.y), 1e-4);
            float depth = min(side, level) * -ray.z;
            float lit = side < level ? 0.045 : (ray.y < 0.0 ? 0.15 : 0.02);
            // 光は上の細い明かりから入るので、床の手前がいちばん明るい
            color = uTint * lit * exp(-depth * 1.5);
          }
          gl_FragColor = vec4(color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })
    cache.set(key, material)
  }
  return material
}
