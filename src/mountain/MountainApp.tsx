import { Suspense, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera } from '@react-three/drei'
import { getEnableAntialias, getMaxCanvasDpr } from '../game/perfConfig'
import { getClimbTheme } from './climbTheme'
import { ClimbController, useMountainKeyboardBridge } from './player/ClimbController'
import { MountainMobileControls } from './player/MobileControls'
import { useMountainStore, applyDevMountainBootstrap } from './store'
import { ParkReturnButton } from '../ui/ParkReturnButton'
import {
  LANGUAGE_SWITCHER_ATTRACTION_CLASS,
  LanguageSwitcher,
} from '../ui/LanguageSwitcher'
import { ClearOverlay, ClimbHud, FallBlackout, TitleScreen } from './ui/Screens'
import { MountainAtmosphere, VoxelMountain } from './world/VoxelMountain'
import { MountainTrailNpcs } from './world/MountainTrailNpcs'

function useTabFrameloop() {
  const [frameloop, setFrameloop] = useState<'always' | 'never'>(() =>
    typeof document !== 'undefined' && document.visibilityState === 'hidden' ? 'never' : 'always',
  )

  useEffect(() => {
    const onVisibilityChange = () => {
      setFrameloop(document.visibilityState === 'hidden' ? 'never' : 'always')
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  return frameloop
}

function MountainScene() {
  const phase = useMountainStore((state) => state.phase)
  const enabled = phase === 'playing'
  const camFar = 400

  return (
    <>
      <PerspectiveCamera makeDefault fov={50} near={0.1} far={camFar} position={[0, 5, 10]} />
      <MountainAtmosphere />
      <VoxelMountain />
      <MountainTrailNpcs />
      <ClimbController enabled={enabled} />
    </>
  )
}

/** Mt. Meeb / Jerry Mountain 共用シェル（世界観は climbTheme） */
export function MountainApp() {
  const phase = useMountainStore((state) => state.phase)
  const frameloop = useTabFrameloop()
  const theme = getClimbTheme()
  useMountainKeyboardBridge()
  const showWorld = phase !== 'title'

  useEffect(() => {
    applyDevMountainBootstrap()
  }, [])

  return (
    <main className={`relative h-dvh w-dvw overflow-hidden text-slate-100 ${theme.shellBg}`}>
      {showWorld ? (
        <Canvas
          frameloop={frameloop}
          dpr={[1, Math.min(getMaxCanvasDpr(), 1.5)]}
          shadows
          gl={{ antialias: getEnableAntialias(), powerPreference: 'high-performance' }}
          className="absolute inset-0"
        >
          {/* シーン内の読み込み待ち（フォント・画像）で、画面全体が「読み込み中…」に戻らないようにする */}
          <Suspense fallback={null}>
            <MountainScene />
          </Suspense>
        </Canvas>
      ) : null}

      <TitleScreen />
      <FallBlackout />
      <ClimbHud />
      <ClearOverlay />
      <ParkReturnButton />
      {phase === 'title' ? (
        <LanguageSwitcher className={LANGUAGE_SWITCHER_ATTRACTION_CLASS} />
      ) : null}
      {phase === 'playing' ? <MountainMobileControls /> : null}
    </main>
  )
}
