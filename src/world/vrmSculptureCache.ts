import type { VRM } from '@pixiv/three-vrm'
import { VRMUtils } from '@pixiv/three-vrm'
import { Group, MeshStandardMaterial } from 'three'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { applyVRMAttentionPose } from '../avatar/VRMLocomotion'
import { bakePosedMesh, freezePosedVrm } from '../avatar/mergeVrmMeshes'
import { getMeebitVrmUrl, loadVRM } from '../avatar/VRMLoader'
import { enqueueVrmLoad } from '../avatar/vrmLoadQueue'
import {
  CLUB_SCULPTURE_VRM_LOAD_PRIORITY,
  MUSEUM_SCULPTURE_VRM_LOAD_PRIORITY,
} from '../game/perfConfig'
import type { VenueId } from '../game/venueConfig'
import { getClubVrmSculptureMeebitIds } from './clubLandmarks'
import { getVrmSculptureMeebitIds } from './worldLandmarks'

const SCULPTURE_GRAY_MATERIAL = new MeshStandardMaterial({
  color: '#a8a29e',
  roughness: 0.52,
  metalness: 0.12,
})

/** ポーズ・マテリアル適用済みのマスターシーン（NPC プールとは別管理） */
const masterScenes = new Map<number, Group>()
const inflight = new Map<number, Promise<Group>>()
/** 同一 ID を複数配置するときだけ clone を使う */
const masterRefCounts = new Map<number, number>()

function freezeVrmAsSculpture(vrm: VRM): Group {
  applyVRMAttentionPose(vrm)
  vrm.update(0)

  // 動かないので骨のない 1 メッシュに焼き込む（位置・向きは元のシーンに合わせる）
  const mesh = bakePosedMesh(vrm.scene, SCULPTURE_GRAY_MATERIAL)
  mesh.castShadow = true
  const sculpture = new Group()
  sculpture.position.copy(vrm.scene.position)
  sculpture.quaternion.copy(vrm.scene.quaternion)
  sculpture.add(mesh)
  VRMUtils.deepDispose(vrm.scene)
  return sculpture
}

/** グレー化せずポーズのみ固定（OpenSea Market 等） */
function freezeVrmAsColorExhibit(vrm: VRM): Group {
  applyVRMAttentionPose(vrm)
  vrm.update(0)
  // 動かないので骨を外す。まだ一度も描画していないので、GPU 側に解放するものはない
  return freezePosedVrm(vrm.scene, 'root')
}

async function ensureMasterScene(
  meebitId: number,
  priority = MUSEUM_SCULPTURE_VRM_LOAD_PRIORITY,
): Promise<Group> {
  const cached = masterScenes.get(meebitId)
  if (cached) {
    return cached
  }

  let pending = inflight.get(meebitId)
  if (!pending) {
    pending = enqueueVrmLoad(() => loadVRM(getMeebitVrmUrl(meebitId)), priority).then((vrm) => {
      const master = freezeVrmAsSculpture(vrm)
      masterScenes.set(meebitId, master)
      return master
    }).finally(() => inflight.delete(meebitId))
    inflight.set(meebitId, pending)
  }

  return pending
}

/** カラー展示用マスター（博物館グレー彫刻とは別キャッシュ） */
const colorMasterScenes = new Map<number, Group>()
const colorInflight = new Map<number, Promise<Group>>()
const colorMasterRefCounts = new Map<number, number>()

async function ensureColorMasterScene(
  meebitId: number,
  priority = MUSEUM_SCULPTURE_VRM_LOAD_PRIORITY,
): Promise<Group> {
  const cached = colorMasterScenes.get(meebitId)
  if (cached) return cached

  let pending = colorInflight.get(meebitId)
  if (!pending) {
    pending = enqueueVrmLoad(() => loadVRM(getMeebitVrmUrl(meebitId)), priority).then((vrm) => {
      const master = freezeVrmAsColorExhibit(vrm)
      colorMasterScenes.set(meebitId, master)
      return master
    }).finally(() => colorInflight.delete(meebitId))
    colorInflight.set(meebitId, pending)
  }
  return pending
}

/** ワールド常設彫刻用。同一 meebitId はマスターを共有し、複数台あるときだけ clone。 */
export async function acquireVrmSculptureScene(meebitId: number): Promise<Group> {
  const master = await ensureMasterScene(meebitId)
  const refs = masterRefCounts.get(meebitId) ?? 0

  if (refs === 0) {
    masterRefCounts.set(meebitId, 1)
    return master
  }

  masterRefCounts.set(meebitId, refs + 1)
  return cloneSkeleton(master) as Group
}

export function releaseVrmSculptureScene(meebitId: number, scene: Group) {
  const master = masterScenes.get(meebitId)
  const refs = (masterRefCounts.get(meebitId) ?? 1) - 1

  if (refs <= 0) {
    masterRefCounts.delete(meebitId)
  } else {
    masterRefCounts.set(meebitId, refs)
  }

  if (master && scene !== master) {
    VRMUtils.deepDispose(scene)
  }
}

/** OpenSea Market 等 — 元カラーのまま静止ポーズ */
export async function acquireVrmColorExhibitScene(meebitId: number): Promise<Group> {
  const master = await ensureColorMasterScene(meebitId)
  const refs = colorMasterRefCounts.get(meebitId) ?? 0

  if (refs === 0) {
    colorMasterRefCounts.set(meebitId, 1)
    return master
  }

  colorMasterRefCounts.set(meebitId, refs + 1)
  return cloneSkeleton(master) as Group
}

export function releaseVrmColorExhibitScene(meebitId: number, scene: Group) {
  const master = colorMasterScenes.get(meebitId)
  const refs = (colorMasterRefCounts.get(meebitId) ?? 1) - 1

  if (refs <= 0) {
    colorMasterRefCounts.delete(meebitId)
  } else {
    colorMasterRefCounts.set(meebitId, refs)
  }

  if (master && scene !== master) {
    VRMUtils.deepDispose(scene)
  }
}

export function preloadVrmSculpturesForVenue(venueId: VenueId = 'museum') {
  const meebitIds =
    venueId === 'club' ? getClubVrmSculptureMeebitIds() : getVrmSculptureMeebitIds()
  const priority =
    venueId === 'club' ? CLUB_SCULPTURE_VRM_LOAD_PRIORITY : MUSEUM_SCULPTURE_VRM_LOAD_PRIORITY

  for (const meebitId of meebitIds) {
    ensureMasterScene(meebitId, priority).catch(() => {})
  }
}

export function preloadVrmSculptures() {
  preloadVrmSculpturesForVenue('museum')
}
