import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import { Vector3 } from 'three'
import { CameraOcclusionFader } from '../world/CameraOcclusionFader'
import { useDialogueStore } from '../dialogue/dialogueStore'
import { marketNpcPositions, openSeaMarketPlayerWorld } from './playerWorld'
import { getEnableAntialias, getMaxCanvasDpr } from '../game/perfConfig'
import { ParkReturnButton } from '../ui/ParkReturnButton'
import {
  LANGUAGE_SWITCHER_ATTRACTION_CLASS,
  LanguageSwitcher,
} from '../ui/LanguageSwitcher'
import { TargetPreviewCapture } from '../ui/TargetPreviewCapture'
import { kickVrmLoadQueue } from '../avatar/vrmLoadQueue'
import { TabResumeInvalidator } from '../systems/TabResumeInvalidator'
import { loadMeebitsListings } from '../opensea/loadMeebitsListings'
import { recordOpenSeaVisit } from '../park/dailyRecords'
import { OPEN_SEA_MARKET } from './config'
import { MarketDialogueBox } from './dialogue/MarketDialogueBox'
import { MarketDialogueSystem, MarketInteractionPrompt } from './dialogue/MarketDialogueSystem'
import { pickSessionGalleries, pickSessionWalkerIds } from './pickSessionListings'
import { MarketPlayer } from './player/MarketPlayer'
import { MarketMobileControls } from './player/MarketMobileControls'
import { LookControlsHint } from '../ui/LookControlsHint'
import { MarketTouchLookPad } from './player/MarketTouchLookPad'
import { resetOpenSeaMarketPlayerWorld } from './playerWorld'
import { useOpenSeaMarketControlsStore } from './controlsStore'
import { useOpenSeaMarketStore } from './store'
import { MarketBgmSystem } from './MarketBgmSystem'
import { MarketGalleryFade } from './ui/MarketGalleryFade'
import { MarketLoadingOverlay } from './ui/MarketLoadingOverlay'
import { MarketMinimap } from './ui/MarketMinimap'
import { MarketExitPad } from './world/MarketExitPad'
import { MarketGalleryPortals } from './world/MarketGalleryPortals'
import { MarketRoom } from './world/MarketRoom'

function useTabFrameloop() {
  const [frameloop, setFrameloop] = useState<'always' | 'never'>(() =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'never' : 'always',
  )

  useEffect(() => {
    const sync = () => {
      setFrameloop(document.visibilityState === 'hidden' ? 'never' : 'always')
    }
    document.addEventListener('visibilitychange', sync)
    window.addEventListener('pageshow', sync)
    window.addEventListener('focus', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      window.removeEventListener('pageshow', sync)
      window.removeEventListener('focus', sync)
    }
  }, [])

  return frameloop
}

/**
 * 室内では常に、カメラとプレイヤー（胸・頭）のあいだにある壁を透かす（アバターは重いので対象外）。
 * カメラは壁の裏まで回り込むので、間に入った壁が透けて中が見える。
 */
const occlusionTargets = [new Vector3(), new Vector3(), new Vector3(), new Vector3()]
function getOcclusionTargets(): Vector3[] {
  if (!openSeaMarketPlayerWorld.ready) return []
  occlusionTargets[0].set(openSeaMarketPlayerWorld.x, 1.0, openSeaMarketPlayerWorld.z)
  occlusionTargets[1].set(openSeaMarketPlayerWorld.x, 1.5, openSeaMarketPlayerWorld.z)
  // 会話中は相手（案内の歩行 NPC・台座の作品）も見たい相手に加える
  const dialogue = useDialogueStore.getState()
  const activeId = dialogue.activeNpcId
  if (dialogue.isOpen && typeof activeId === 'string' && activeId.startsWith('opensea-')) {
    const npc = marketNpcPositions.get(Number(activeId.replace('opensea-', '')))
    if (npc) {
      occlusionTargets[2].set(npc.x, 1.1, npc.z)
      occlusionTargets[3].set(npc.x, 1.7, npc.z)
      return occlusionTargets
    }
  }
  return occlusionTargets.slice(0, 2)
}

function MarketScene() {
  return (
    <>
      <TabResumeInvalidator />
      <PerspectiveCamera
        makeDefault
        fov={50}
        near={0.1}
        far={160}
        position={[
          OPEN_SEA_MARKET.playerStart.x + OPEN_SEA_MARKET.cameraFollow.x,
          OPEN_SEA_MARKET.cameraFollow.y,
          OPEN_SEA_MARKET.playerStart.z + OPEN_SEA_MARKET.cameraFollow.z,
        ]}
      />
      <MarketRoom />
      <CameraOcclusionFader getTargets={getOcclusionTargets} />
      <MarketExitPad />
      <MarketGalleryPortals />
      <MarketPlayer />
    </>
  )
}

export function OpenSeaMarketApp() {
  const frameloop = useTabFrameloop()
  const bootPhase = useOpenSeaMarketStore((state) => state.bootPhase)

  useState(() => {
    useOpenSeaMarketStore.getState().resetBoot()
    resetOpenSeaMarketPlayerWorld(
      OPEN_SEA_MARKET.playerStart.x,
      OPEN_SEA_MARKET.playerStart.z,
      OPEN_SEA_MARKET.playerStart.rotationY,
    )
  })

  useEffect(() => {
    let cancelled = false
    void loadMeebitsListings().then((payload) => {
      if (cancelled) return
      if (payload.error) {
        console.warn('[OpenSeaMarket] listings error:', payload.error)
      }
      const galleries = pickSessionGalleries(payload.listings)
      const excludeIds = galleries.flatMap((room) => room.map((p) => p.tokenId))
      const walkerIds = pickSessionWalkerIds(excludeIds, OPEN_SEA_MARKET.maxWalkers)
      useOpenSeaMarketStore
        .getState()
        .setSession(payload.listings, galleries, walkerIds, payload.error ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // 彫刻＋walker 待ちでオーバーレイが固まらないようにする
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const state = useOpenSeaMarketStore.getState()
      if (state.bootPhase !== 'ready' && state.listingsLoaded && state.playerVrmReady) {
        console.warn('[OpenSeaMarket] boot timeout — forcing ready')
        state.forceReady()
      }
    }, 50_000)
    return () => window.clearTimeout(timer)
  }, [])

  // ギャラリー切替の台座ロードが長引いたときフェード解除
  useEffect(() => {
    if (bootPhase !== 'ready') return
    const timer = window.setInterval(() => {
      const state = useOpenSeaMarketStore.getState()
      if (!state.isSwitchingGallery) return
      if (state.pedestalsReadyCount >= state.pedestalsExpected) {
        state.finishGallerySwitch()
        return
      }
    }, 400)
    const forceTimer = window.setTimeout(() => {
      const state = useOpenSeaMarketStore.getState()
      if (state.isSwitchingGallery) {
        console.warn('[OpenSeaMarket] gallery switch timeout — revealing')
        state.finishGallerySwitch()
      }
    }, 20_000)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(forceTimer)
    }
  }, [bootPhase])

  useEffect(() => {
    if (bootPhase !== 'ready') return
    recordOpenSeaVisit()
  }, [bootPhase])

  useEffect(() => {
    const onResume = () => {
      if (document.visibilityState === 'hidden') return
      kickVrmLoadQueue()
      const state = useOpenSeaMarketStore.getState()
      if (state.isSwitchingGallery) {
        state.finishGallerySwitch()
      }
      useOpenSeaMarketControlsStore.getState().consumeLookDelta()
    }
    document.addEventListener('visibilitychange', onResume)
    window.addEventListener('pageshow', onResume)
    window.addEventListener('focus', onResume)
    return () => {
      document.removeEventListener('visibilitychange', onResume)
      window.removeEventListener('pageshow', onResume)
      window.removeEventListener('focus', onResume)
    }
  }, [])

  // 部屋の外（カメラが壁の裏に回り込んだとき）は何も描かれないので、背景は真っ黒にする
  return (
    <main className="relative h-dvh w-dvw overflow-hidden bg-black text-[#e8f4ff]">
      <Canvas
        frameloop={frameloop}
        dpr={[1, Math.min(getMaxCanvasDpr(), 1.5)]}
        shadows
        gl={{ antialias: getEnableAntialias(), powerPreference: 'high-performance' }}
        className="absolute inset-0"
      >
        {/* シーン内の読み込み待ち（フォント・画像）で、画面全体が「読み込み中…」に戻らないようにする */}
        <Suspense fallback={null}>
          <MarketScene />
        </Suspense>
      </Canvas>

      <ParkReturnButton />
      <LanguageSwitcher className={LANGUAGE_SWITCHER_ATTRACTION_CLASS} />
      <TargetPreviewCapture />
      <MarketBgmSystem />
      <MarketLoadingOverlay />
      <MarketGalleryFade />
      {bootPhase === 'ready' ? (
        <>
          <MarketDialogueSystem />
          <MarketDialogueBox />
          <MarketInteractionPrompt />
          <MarketMinimap />
          <LookControlsHint />
          <MarketTouchLookPad />
          <MarketMobileControls />
        </>
      ) : null}
    </main>
  )
}
