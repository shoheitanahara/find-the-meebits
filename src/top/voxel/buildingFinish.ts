/**
 * 建物の素材の質感（石・レンガ・木・金属…）。
 * 画像は使わず、ワールド座標から目地・木目・ざらつきを描く。1 つの材質で全部まかなうので、
 * ボクセル建物の描画コールは増えない。
 * 細かい模様は、画面上で 1 画素より細かくなる距離では消す（ちらつき防止）。
 */
import { MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three'

/** 並び順がシェーダーの番号になる */
const FINISHES = ['plaster', 'stone', 'brick', 'wood', 'metal', 'lacquer', 'glass', 'fabric'] as const
export type BuildingFinish = (typeof FINISHES)[number]

export function finishIndex(finish: BuildingFinish) {
  return FINISHES.indexOf(finish)
}

/** 色の名前ごとの素材指定を、色コードから引ける表にする */
export function finishByColor<T extends Record<string, string>>(
  colors: T,
  groups: Partial<Record<BuildingFinish, ReadonlyArray<keyof T>>>,
): ReadonlyMap<string, BuildingFinish> {
  const map = new Map<string, BuildingFinish>()
  for (const [finish, names] of Object.entries(groups)) {
    for (const name of names ?? []) map.set(colors[name], finish as BuildingFinish)
  }
  return map
}

const VERTEX_COMMON = /* glsl */ `#include <common>
#ifdef FINISH_INSTANCED
  /** 素材番号。積みブロックは +0.5 */
  attribute float aFinish;
#endif
uniform vec4 uFinishBox;
varying vec3 vFinishWorld;
varying vec3 vFinishNormal;
varying vec3 vFinishLocal;
varying vec3 vFinishBuilding;
varying vec3 vFinishHalf;
varying float vFinishKind;`

const VERTEX_BODY = /* glsl */ `#include <begin_vertex>
vec4 finishPosition = vec4(transformed, 1.0);
#ifdef FINISH_INSTANCED
  vec3 finishScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  vFinishHalf = finishScale * 0.5;
  vFinishLocal = transformed * finishScale;
  vFinishKind = aFinish;
  finishPosition = instanceMatrix * finishPosition;
#else
  vFinishHalf = uFinishBox.xyz * 0.5;
  vFinishLocal = transformed;
  vFinishKind = uFinishBox.w;
#endif
vFinishBuilding = finishPosition.xyz;
vFinishWorld = (modelMatrix * finishPosition).xyz;
vFinishNormal = mat3(modelMatrix) * objectNormal;`

const FRAGMENT_COMMON = /* glsl */ `#include <common>
varying vec3 vFinishWorld;
varying vec3 vFinishNormal;
varying vec3 vFinishLocal;
varying vec3 vFinishBuilding;
varying vec3 vFinishHalf;
varying float vFinishKind;

float finishHash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
float finishNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(finishHash(i), finishHash(i + vec3(1, 0, 0)), f.x), mix(finishHash(i + vec3(0, 1, 0)), finishHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(finishHash(i + vec3(0, 0, 1)), finishHash(i + vec3(1, 0, 1)), f.x), mix(finishHash(i + vec3(0, 1, 1)), finishHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
/** 模様の細かさ（m）に対して画素が粗いほど 0 */
float finishDetail(float size, float pixel) {
  return 1.0 - smoothstep(size * 0.35, size * 1.1, pixel);
}
/** 目地。x: 線の濃さ, y: 線をはさんだ面の傾き */
vec2 finishSeam(float at, float spacing, float width, float pixel) {
  float d = (fract(at / spacing + 0.5) - 0.5) * spacing;
  float w = max(width, pixel * 0.75);
  float line = (1.0 - smoothstep(w * 0.4, w, abs(d))) * min(1.0, width / w * 1.3);
  return vec2(line, -sign(d) * line);
}`

/** 色・粗さ・法線の傾きをまとめて求める */
const FRAGMENT_SURFACE = /* glsl */ `#include <color_fragment>
int finishKind = int(floor(vFinishKind + 0.01));
bool finishStacked = fract(vFinishKind + 0.01) > 0.3;
vec3 finishN = normalize(vFinishNormal);
vec3 finishAxis = step(vec3(0.7), abs(finishN));
vec3 finishTilt = vec3(0.0);
float finishRough = 0.88;
float finishMetal = 0.0;
{
  vec3 p = vFinishWorld;
  float pixel = max(length(fwidth(p)) * 0.7, 1e-4);
  // 面の上の横 (u) と縦 (v)
  bool flatTop = finishAxis.y > 0.5;
  float u = finishAxis.x > 0.5 ? p.z : p.x;
  float v = flatTop ? p.z : p.y;
  vec3 uDir = finishAxis.x > 0.5 ? vec3(0, 0, 1) : vec3(1, 0, 0);
  vec3 vDir = flatTop ? vec3(0, 0, 1) : vec3(0, 1, 0);
  float shade = 1.0;
  // どの素材にも共通の、大きくゆるい色むら
  shade += (finishNoise(p * 1.3) - 0.5) * 0.12;
  bool joints = finishStacked;

  if (finishKind == 1) {
    // 石: 細かい粒と、にじんだむら
    float grain = finishDetail(0.05, pixel);
    shade += (finishNoise(p * 5.0) - 0.5) * 0.15 + (finishNoise(p * 38.0) - 0.5) * 0.18 * grain;
    finishRough = 0.74 + finishNoise(p * 7.0) * 0.16;
  } else if (finishKind == 2) {
    // レンガ: 段ごとに半分ずらす。1 個ずつ焼き色が少し違う
    joints = false;
    float rowH = 0.14;
    float brickW = 0.36;
    float row = floor(v / rowH);
    float shifted = u + mod(row, 2.0) * brickW * 0.5;
    vec2 bed = finishSeam(v, rowH, 0.016, pixel);
    vec2 head = finishSeam(shifted, brickW, 0.016, pixel);
    float near = finishDetail(rowH, pixel);
    float tone = finishHash(vec3(floor(shifted / brickW), row, floor(dot(p, finishAxis) * 2.0)));
    shade += (tone - 0.5) * 0.3 * near + (finishNoise(p * 30.0) - 0.5) * 0.14 * finishDetail(0.06, pixel);
    shade *= 1.0 - max(bed.x, head.x) * 0.45 * near;
    finishTilt += (vDir * bed.y + uDir * head.y) * 0.45 * near;
    finishRough = 0.9;
  } else if (finishKind == 3) {
    // 木: 長い方向へ流れる木目。積んだ壁は横張りの板
    joints = false;
    bool alongV = !finishStacked && (flatTop ? vFinishHalf.z > vFinishHalf.x : vFinishHalf.y > max(vFinishHalf.x, vFinishHalf.z));
    float along = alongV ? v : u;
    float across = alongV ? u : v;
    vec3 acrossDir = alongV ? uDir : vDir;
    float board = finishStacked ? floor(across / 0.25) : floor(dot(vFinishBuilding - vFinishLocal, vec3(3.1, 5.3, 7.7)));
    vec3 grainAt = vec3(along * 1.1 + board * 7.3, across * 24.0, board * 3.7);
    float bend = finishNoise(vec3(along * 1.7, across * 4.0, board)) * 2.6;
    float grain = finishNoise(grainAt + vec3(0.0, bend, 0.0));
    float close = finishDetail(0.07, pixel);
    shade += (grain - 0.5) * 0.36 * close + (finishHash(vec3(board, 4.0, 9.0)) - 0.5) * 0.16;
    finishTilt += acrossDir * (grain - 0.5) * 0.14 * close;
    if (finishStacked) {
      vec2 gap = finishSeam(across, 0.25, 0.016, pixel);
      shade *= 1.0 - gap.x * 0.5;
      finishTilt += acrossDir * gap.y * 0.4;
    }
    finishRough = 0.66 + grain * 0.16;
  } else if (finishKind == 4) {
    // 金属: 使い込んだ、にぶいつや
    float brushed = finishNoise(vec3(u * 3.0, v * 60.0, 2.0));
    shade += (brushed - 0.5) * 0.1 * finishDetail(0.03, pixel);
    finishRough = 0.34 + finishNoise(p * 4.0) * 0.16;
    finishMetal = 0.5;
  } else if (finishKind == 5) {
    // 塗装パネル: なめらかな半つや
    finishRough = 0.54 + finishNoise(p * 2.2) * 0.1;
    finishMetal = 0.08;
  } else if (finishKind == 6) {
    finishRough = 0.12;
    finishMetal = 0.1;
  } else if (finishKind == 7) {
    // 布: 織り目
    float close = finishDetail(0.03, pixel);
    shade += (finishNoise(p * vec3(70.0, 70.0, 70.0)) - 0.5) * 0.22 * close;
    finishRough = 0.98;
  } else {
    // 塗り壁: こてむら
    float trowel = finishNoise(p * vec3(6.0, 9.0, 6.0));
    shade += (trowel - 0.5) * 0.1 + (finishNoise(p * 45.0) - 0.5) * 0.08 * finishDetail(0.045, pixel);
    joints = false;
    finishRough = 0.9;
  }

  // 角の面取り。単体の部材は角が光を拾い、積んだブロックどうしは細い目地になる
  float thinnest = min(vFinishHalf.x, min(vFinishHalf.y, vFinishHalf.z));
  if (thinnest > 0.012 && (joints || !finishStacked)) {
    vec3 toEdge = vFinishHalf - abs(vFinishLocal);
    float width = min(0.028, thinnest * 0.35);
    vec3 edge = (1.0 - smoothstep(vec3(width * 0.25), vec3(max(width, pixel)), toEdge)) * (1.0 - finishAxis);
    edge *= min(1.0, width / pixel);
    finishTilt += sign(vFinishLocal) * edge * 0.6;
    float strongest = max(edge.x, max(edge.y, edge.z));
    shade *= joints ? 1.0 - strongest * 0.32 : 1.0 + strongest * 0.1;
  }

  // 地面ぎわと、看板の下の陰
  float occlusion = mix(0.68, 1.0, smoothstep(-0.05, 0.75, p.y + step(0.5, finishN.y)));
  #ifdef FINISH_EAVE
    float below = FINISH_EAVE - vFinishBuilding.y;
    if (finishN.z > 0.5 && below > 0.0) {
      occlusion *= 1.0 - 0.36 * exp(-below * 1.7) * (1.0 - smoothstep(2.9, 3.3, abs(vFinishBuilding.x)));
    }
  #endif
  diffuseColor.rgb *= max(shade, 0.0) * occlusion;
}`

type FinishMaterialOptions = {
  instanced: boolean
  finish?: BuildingFinish
  /** 直方体の寸法。角の面取りに使う（箱でない形は省略） */
  box?: readonly [number, number, number]
  /** この高さの張り出しの下を陰にする */
  eaveY?: number
}

function createFinishMaterial({ instanced, finish = 'plaster', box, eaveY }: FinishMaterialOptions) {
  const material = new MeshStandardMaterial()
  material.defines = {
    ...material.defines,
    ...(instanced ? { FINISH_INSTANCED: '' } : {}),
    ...(eaveY !== undefined ? { FINISH_EAVE: eaveY.toFixed(3) } : {}),
  }
  const uFinishBox = { value: [...(box ?? [0, 0, 0]), finishIndex(finish)] }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFinishBox = uFinishBox
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', VERTEX_COMMON)
      .replace('#include <begin_vertex>', VERTEX_BODY)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', FRAGMENT_COMMON)
      .replace('#include <color_fragment>', FRAGMENT_SURFACE)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = finishRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = finishMetal;')
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        normal = normalize(normal + (viewMatrix * vec4(finishTilt, 0.0)).xyz);`,
      )
  }
  material.customProgramCacheKey = () => 'building-finish'
  return material
}

/** ボクセル建物用（色と素材はインスタンスごと） */
export function createVoxelFinishMaterial(eaveY: number) {
  return createFinishMaterial({ instanced: true, eaveY })
}

const partCache = new Map<string, MeshStandardMaterial>()

export type FinishPart = {
  finish: BuildingFinish
  color: string
  box?: readonly [number, number, number]
  emissive?: string
  emissiveIntensity?: number
}

/** 単体メッシュ用。同じ指定なら使い回す */
export function getFinishMaterial({ finish, color, box, emissive, emissiveIntensity = 0 }: FinishPart) {
  const key = [finish, color, box?.join('x'), emissive, emissiveIntensity].join('|')
  let material = partCache.get(key)
  if (!material) {
    material = createFinishMaterial({ instanced: false, finish, box })
    material.color.set(color)
    if (emissive) material.emissive.set(emissive)
    material.emissiveIntensity = emissiveIntensity
    partCache.set(key, material)
  }
  return material
}

const GLOW_CENTER = new Vector3(0, 0.14, 0)

/** 発光面。大きな窓は、奥の明かりから縁へ少しずつ落ちる（電球などの小物は均一のまま） */
export function createVoxelGlowMaterial() {
  const material = new MeshBasicMaterial({ toneMapped: false })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGlowCenter = { value: GLOW_CENTER }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGlowLocal;\nvarying float vGlowSize;')
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vGlowLocal = position;
        vec3 glowScale = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vGlowSize = min(max(glowScale.x, glowScale.z), glowScale.y);`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vGlowLocal;\nvarying float vGlowSize;\nuniform vec3 uGlowCenter;',
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float glowFall = smoothstep(0.12, 0.72, length(vGlowLocal - uGlowCenter)) * smoothstep(0.2, 0.5, vGlowSize);
        // 縁は暗く、その明かりの色味のまま少し濃く（白い窓は白のまま）
        vec3 glowTint = diffuseColor.rgb / max(max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), 1e-3);
        diffuseColor.rgb *= mix(vec3(1.0), 0.66 * pow(glowTint, vec3(0.45)), glowFall);`,
      )
  }
  material.customProgramCacheKey = () => 'building-glow'
  return material
}
