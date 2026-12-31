/**
 * ゼリーの素材。
 * 本物の半透明は重く、重なり順も崩れるので、不透明のまま「中を光が通る」ように見せる。
 * - 視線を屈折させてブロックの反対側まで進め、通った長さだけ色を濃くする（縁は明るく、芯は濃い）
 * - 深いところほど暗い（すき間 = 奈落が見分けやすい）
 * - 近くでは中の気泡が見える
 * - 表面のつやは環境マップ（柔らかい窓の映り込み）
 */
import {
  BackSide,
  BoxGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { JELLY_OFFSET_GLSL, jellyImpacts } from './jellyImpact'
import { JELLY_SKY } from './jellyPalette'

/** 空と、つやに映る柔らかい光の板だけの小さなシーンから環境マップを作る */
export function createJellyEnvironment(gl: WebGLRenderer) {
  const scene = new Scene()
  const sky = new Mesh(new SphereGeometry(20, 24, 16), createJellySkyMaterial())
  scene.add(sky)
  const addPanel = (position: [number, number, number], size: [number, number], strength: number) => {
    const panel = new Mesh(
      new BoxGeometry(size[0], size[1], 0.1),
      new MeshBasicMaterial({ color: new Color(strength, strength * 0.97, strength * 0.94) }),
    )
    panel.position.set(...position)
    panel.lookAt(0, 0, 0)
    scene.add(panel)
  }
  addPanel([7, 9, 3], [6, 4], 8)
  addPanel([-5, 5, 9], [4, 2.5], 3)

  const generator = new PMREMGenerator(gl)
  const target = generator.fromScene(scene, 0.02)
  generator.dispose()
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    object.material.dispose()
  })
  return target
}

/** 夕暮れの空（天頂の濃紺 → 地平の桃色） */
export function createJellySkyMaterial() {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      zenith: { value: new Color(JELLY_SKY.zenith) },
      middle: { value: new Color(JELLY_SKY.middle) },
      horizon: { value: new Color(JELLY_SKY.horizon) },
      glow: { value: new Color(JELLY_SKY.glow) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 zenith;
      uniform vec3 middle;
      uniform vec3 horizon;
      uniform vec3 glow;
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        vec3 color = mix(horizon, middle, smoothstep(0.0, 0.32, d.y));
        color = mix(color, zenith, smoothstep(0.2, 0.85, d.y));
        // 山の向こう（-Z）の空だけ、ほんのり明るい
        float far = max(0.0, dot(d, normalize(vec3(0.25, 0.12, -1.0))));
        color = mix(color, glow, pow(far, 7.0) * 0.4 * smoothstep(-0.05, 0.1, d.y));
        float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
        gl_FragColor = vec4(color + grain * 0.006, 1.0);
        // 霧はトーンマッピングされないので、空もしない（水平線で色をつなげる）
        #include <colorspace_fragment>
      }
    `,
  })
}

/** 宙に浮く気泡。縁だけが光り、中は透ける */
export function createBubbleMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint: { value: new Color('#ffb8dc') } },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vPositionView;
      void main() {
        vec4 viewPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vPositionView = viewPosition.xyz;
        gl_Position = projectionMatrix * viewPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 tint;
      varying vec3 vNormalView;
      varying vec3 vPositionView;
      void main() {
        vec3 n = normalize(vNormalView);
        float rim = pow(1.0 - abs(dot(n, normalize(vPositionView))), 2.6);
        float shine = smoothstep(0.955, 0.985, dot(n, normalize(vec3(0.45, 0.65, 0.6))));
        float distanceFade = 1.0 - smoothstep(90.0, 230.0, -vPositionView.z);
        gl_FragColor = vec4(mix(tint, vec3(1.0), shine), (rim * 0.55 + shine * 0.6 + 0.03) * distanceFade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

export function createJellyMaterial(environment: Texture, options: {
  wobble: boolean
  bubbles: boolean
  /** 地形の柱ではなく、単体の立方体として描く（aHeight 不要・拡大縮小できる） */
  cube?: boolean
}) {
  const material = new MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.2,
    metalness: 0,
    envMap: environment,
    envMapIntensity: 0.75,
  })
  material.defines = {
    ...material.defines,
    ...(options.wobble ? { JELLY_WOBBLE: '' } : {}),
    ...(options.cube ? { JELLY_CUBE: '' } : {}),
    ...(options.bubbles ? { JELLY_BUBBLES: '' } : {}),
  }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uImpacts = { value: jellyImpacts }
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        #ifndef JELLY_CUBE
          attribute float aHeight;
        #endif
        varying vec3 vJellyLocal;
        varying vec3 vJellyWorld;
        varying vec3 vJellyNormal;
        varying float vJellyHeight;
        ${JELLY_OFFSET_GLSL}`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vec2 jellyCell = instanceMatrix[3].xz;
        vJellyWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #ifdef JELLY_CUBE
          vJellyLocal = transformed;
          vJellyHeight = 1.0;
        #else
          vJellyLocal = vec3(vJellyWorld.x - jellyCell.x, vJellyWorld.y - aHeight, vJellyWorld.z - jellyCell.y);
          vJellyHeight = aHeight;
        #endif
        vJellyNormal = objectNormal;
        #ifdef JELLY_WOBBLE
          // 下端は動かさず、上ほど沈む。沈んだぶん、少しだけ横へふくらむ
          float jellyDrop = jellyOffset(jellyCell) * clamp(1.0 + transformed.y, 0.0, 1.0);
          transformed.y += jellyDrop;
          transformed.xz *= 1.0 - jellyDrop * 0.45;
        #endif`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vJellyLocal;
        varying vec3 vJellyWorld;
        varying vec3 vJellyNormal;
        varying float vJellyHeight;
        uniform vec4 uImpacts[2];
        #ifdef JELLY_BUBBLES
          float jellyHash(vec3 p) {
            return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          }
          /** 視線がかすめる気泡。x = 縁の明るさ, y = 中の暗さ */
          float jellyBubble(vec3 p, vec3 ray) {
            vec3 grid = p * 3.2;
            vec3 id = floor(grid);
            float pick = jellyHash(id);
            if (pick > 0.3) return 0.0;
            vec3 center = id + 0.35 + 0.3 * vec3(jellyHash(id + 3.0), jellyHash(id + 7.0), jellyHash(id + 11.0));
            vec3 to = center - grid;
            float distanceToRay = length(to - ray * dot(to, ray));
            float radius = 0.08 + pick * 0.45;
            float shell = smoothstep(radius, radius * 0.86, distanceToRay);
            return shell * (0.25 + 0.75 * smoothstep(radius * 0.45, radius * 0.9, distanceToRay));
          }
        #endif`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        vec3 jellyColor = diffuseColor.rgb;
        vec3 jellyGlow = vec3(0.0);
        {
          vec3 n = normalize(vJellyNormal);
          vec3 view = normalize(vJellyWorld - cameraPosition);
          vec3 ray = refract(view, n, 0.74);
          // ブロックの反対側へ抜けるまでの長さ
          vec3 lo = vec3(-0.5, -vJellyHeight, -0.5);
          vec3 hi = vec3(0.5, 0.0, 0.5);
          vec3 safeRay = sign(ray + 1e-5) * max(abs(ray), vec3(1e-3));
          vec3 toWall = max((lo - vJellyLocal) / safeRay, (hi - vJellyLocal) / safeRay);
          float travel = clamp(min(min(toWall.x, toWall.y), toWall.z), 0.0, 2.2);
          vec3 leave = vJellyLocal + ray * travel;

          // 通った長さだけ色が濃くなる
          vec3 clear = mix(jellyColor, vec3(1.0), 0.07);
          vec3 through = pow(clear, vec3(0.62 + travel * 0.95));
          // 上から入った光は、深いほど弱い
          float light = 0.16 + 0.95 * exp(min(leave.y, 0.0) * 0.62);
          // 抜けた先の面のうち、日の当たる側から光がにじむ
          light += 0.28 * smoothstep(0.1, 0.5, leave.x) * exp(min(leave.y, 0.0) * 0.5);
          vec3 body = through * light;

          #ifdef JELLY_BUBBLES
            float nearView = 1.0 - smoothstep(9.0, 20.0, distance(vJellyWorld, cameraPosition));
            if (nearView > 0.0) {
              float bubble = jellyBubble(vJellyWorld + ray * 0.16, ray) + 0.6 * jellyBubble(vJellyWorld + ray * 0.42 + 17.0, ray);
              body += clear * bubble * 0.3 * nearView * light;
            }
          #endif

          // 着地した場所から広がる、淡い光の輪
          for (int i = 0; i < 2; i++) {
            float age = uImpacts[i].z;
            float ring = distance(vJellyWorld.xz, uImpacts[i].xy) - age * 6.5;
            body += clear * uImpacts[i].w * 3.6 * exp(-ring * ring * 3.0 - age * 3.2);
          }

          diffuseColor.rgb = body * 0.72;
          jellyGlow = body * 0.27;
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        totalEmissiveRadiance += jellyGlow;
        // 深い胴まで窓が映り込むと、すき間が明るくなって足場と見分けにくい
        float jellyGloss = exp(min(vJellyLocal.y + 0.8, 0.0) * 0.7);
        roughnessFactor = mix(0.75, roughnessFactor, jellyGloss);`,
      )
  }
  material.customProgramCacheKey = () => `jelly-${options.wobble}-${options.bubbles}-${options.cube ?? false}`
  return material
}
