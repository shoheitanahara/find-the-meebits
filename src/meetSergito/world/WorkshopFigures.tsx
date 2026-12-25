import { VRMUtils } from '@pixiv/three-vrm'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { Group } from 'three'
import { freezePosedVrm } from '../../avatar/mergeVrmMeshes'
import { applyVRMAttentionPose } from '../../avatar/VRMLocomotion'
import { getMeebitVrmUrl, loadVRM } from '../../avatar/VRMLoader'
import { enqueueVrmLoad } from '../../avatar/vrmLoadQueue'
import { isDevForceSilhouette } from '../../game/devBootstrap'
import { VRM_WORLD_SCALE } from '../../game/gameConfig'
import { useMeetSergitoStore } from '../store'
import {
  getWorkshopFigureDateKey,
  getWorkshopFigurePlacements,
  type WorkshopFigurePlacement,
} from './workshopFigureLayout'
import { applyWorkshopFigureVrmQuality } from './workshopFigureVrmQuality'

/** 部屋・歩く人・Sergito の読み込みが先 */
const FIGURE_LOAD_PRIORITY = 4500

/** フィギュアは freezePosedVrm で足裏＝group 原点。台座上面にそのまま置く */
const PEDESTAL_HEIGHT = 0.055
const PEDESTAL_SIZE = 0.26

function BlackSquarePedestal() {
  return (
    <group position={[0, PEDESTAL_HEIGHT / 2, 0]}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[PEDESTAL_SIZE, PEDESTAL_HEIGHT, PEDESTAL_SIZE]} />
        <meshStandardMaterial color="#0a0a0c" roughness={0.38} metalness={0.48} />
      </mesh>
      <mesh position={[0, PEDESTAL_HEIGHT / 2 + 0.003, 0]} receiveShadow>
        <boxGeometry args={[PEDESTAL_SIZE * 0.92, 0.006, PEDESTAL_SIZE * 0.92]} />
        <meshStandardMaterial color="#18181c" roughness={0.25} metalness={0.62} />
      </mesh>
    </group>
  )
}

/** 動かない展示なので、直立ポーズのまま骨のないメッシュに焼き込んで使う */
function useWorkshopFigure(meebitId: number) {
  const [state, setState] = useState<{ figure: Group | null; status: 'loading' | 'ready' | 'error' }>({
    figure: null,
    status: 'loading',
  })

  useEffect(() => {
    let cancelled = false
    let figure: Group | null = null
    setState({ figure: null, status: 'loading' })

    enqueueVrmLoad(() => loadVRM(getMeebitVrmUrl(meebitId)), FIGURE_LOAD_PRIORITY)
      .then((vrm) => {
        if (cancelled) {
          VRMUtils.deepDispose(vrm.scene)
          return
        }
        // Photo Booth・OpenSea Market の彫刻と同じ完全な直立（気をつけ）
        applyVRMAttentionPose(vrm)
        vrm.update(0)
        // 元の VRM は一度も描画していないので、GPU 側に解放するものはない
        figure = freezePosedVrm(vrm.scene)
        applyWorkshopFigureVrmQuality(figure)
        // DEV `?silhouette=1` では従来どおり本体を出さない
        setState({ figure: isDevForceSilhouette() ? null : figure, status: 'ready' })
      })
      .catch(() => {
        if (!cancelled) setState({ figure: null, status: 'error' })
      })

    return () => {
      cancelled = true
      if (figure) VRMUtils.deepDispose(figure)
    }
  }, [meebitId])

  return state
}

function WorkshopFigure({
  placement,
  index,
}: {
  placement: WorkshopFigurePlacement
  index: number
}) {
  const { figure, status } = useWorkshopFigure(placement.meebitId)
  const setFigureVrmReady = useMeetSergitoStore((state) => state.setFigureVrmReady)
  const figureScale = VRM_WORLD_SCALE * placement.scale

  // ファイル取得だけでなく、ポーズ・足元合わせ・焼き込みまで終えて置かれてから ready
  useLayoutEffect(() => {
    if (status !== 'loading') setFigureVrmReady(index)
  }, [index, setFigureVrmReady, status])

  return (
    <group position={[placement.x, placement.y, placement.z]} rotation={[0, placement.rotationY, 0]}>
      <BlackSquarePedestal />
      {figure ? (
        <group position={[0, PEDESTAL_HEIGHT, 0]}>
          <primitive object={figure} scale={figureScale} />
        </group>
      ) : null}
    </group>
  )
}

export function WorkshopFigures() {
  const dateKey = useMemo(() => getWorkshopFigureDateKey(), [])
  const placements = useMemo(() => getWorkshopFigurePlacements(), [])

  return (
    <group key={dateKey}>
      {placements.map((placement, index) => (
        <WorkshopFigure
          key={`fig-${dateKey}-${index}-${placement.meebitId}`}
          placement={placement}
          index={index}
        />
      ))}
    </group>
  )
}
