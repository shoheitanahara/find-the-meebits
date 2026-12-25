import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm'
import { Box3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Object3D } from 'three'
import { mergeVrmMeshes } from './mergeVrmMeshes'
import { DEFAULT_PLAYER_MEEBIT_ID, VRM_FEET_Y_OFFSET, VRM_WORLD_SCALE } from '../game/gameConfig'

export const DEFAULT_MEEBIT_ID = DEFAULT_PLAYER_MEEBIT_ID

const VRM_BASE_URL = (import.meta.env.VITE_VRM_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

export function getMeebitVrmUrl(meebitId: number = DEFAULT_MEEBIT_ID) {
  // Production: Cloudflare Worker + R2 (CORS enabled).
  // Dev: leave VITE_VRM_BASE_URL empty — Vite proxies /vrm/* to wrangler dev.
  const path = `/vrm/${meebitId}.vrm`
  return VRM_BASE_URL ? `${VRM_BASE_URL}${path}` : path
}

/** これだけ何も届かなければ、止まった通信とみなしてやり直す */
const STALL_TIMEOUT_MS = 8000
const MAX_ATTEMPTS = 3

/** 止まった通信は打ち切る。スマホの回線では応答が途切れたまま、エラーにもならないことがある */
async function fetchVrmBuffer(url: string): Promise<ArrayBuffer> {
  const controller = new AbortController()
  let timer = 0
  const keepAlive = () => {
    window.clearTimeout(timer)
    timer = window.setTimeout(() => controller.abort(), STALL_TIMEOUT_MS)
  }
  try {
    keepAlive()
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) throw new VrmHttpError(response.status)
    if (!response.body) return await response.arrayBuffer()

    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      keepAlive()
      const { done, value } = await reader.read()
      if (done) break
      chunks.push(value)
      size += value.byteLength
    }
    const bytes = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      bytes.set(chunk, offset)
      offset += chunk.byteLength
    }
    return bytes.buffer
  } finally {
    window.clearTimeout(timer)
  }
}

class VrmHttpError extends Error {
  readonly status: number
  constructor(status: number) {
    super(`Could not load VRM model (HTTP ${status}).`)
    this.status = status
  }
}

async function fetchVrmBufferWithRetry(url: string) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await fetchVrmBuffer(url)
    } catch (error) {
      // 4xx（ファイルがないなど）は、やり直しても同じ
      const isPermanent = error instanceof VrmHttpError && error.status < 500 && error.status !== 429
      if (isPermanent || attempt >= MAX_ATTEMPTS) throw error
      await new Promise((resolve) => window.setTimeout(resolve, attempt * 500))
    }
  }
}

export async function loadVRM(url: string): Promise<VRM> {
  const buffer = await fetchVrmBufferWithRetry(url)
  const loader = new GLTFLoader()
  loader.register((parser) => new VRMLoaderPlugin(parser))
  const gltf = await loader.parseAsync(buffer, '')
  const vrm = gltf.userData.vrm as VRM | undefined
  if (!vrm) throw new Error('VRM data was not found in the loaded file.')

  VRMUtils.removeUnnecessaryVertices(vrm.scene)
  mergeVrmMeshes(vrm.scene)
  VRMUtils.rotateVRM0(vrm)
  alignVrmFeetToGround(vrm.scene)
  enableShadows(vrm.scene)
  return vrm
}

function alignVrmFeetToGround(scene: Object3D) {
  const box = new Box3().setFromObject(scene)
  if (!Number.isFinite(box.min.y)) {
    return
  }

  // primitive の scale を考慮し、ワールド座標で足元が VRM_FEET_Y_OFFSET になるよう調整
  scene.position.y = -box.min.y + VRM_FEET_Y_OFFSET / VRM_WORLD_SCALE
}

function enableShadows(root: Object3D) {
  setVrmCastShadow(root, true)
  root.traverse((object) => {
    // 足を浮かせた状態で receiveShadow すると、足元に不自然な影が乗りやすい
    object.receiveShadow = false
  })
}

export function setVrmCastShadow(root: Object3D, castShadow: boolean) {
  root.traverse((object) => {
    object.castShadow = castShadow
  })
}
