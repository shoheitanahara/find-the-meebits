import { useEffect, useRef, useState } from 'react'
import { getLocale } from '../../i18n/locale'
import { playSfx, unlockAudioIfNeeded } from '../../ui/sfx'
import { usePlayerStore } from '../../stores/playerStore'
import { TargetPreview } from '../../ui/TargetPreview'
import {
  clampMeebitId,
  getBackground,
  getGmMugColorVariant,
  PHOTO_STUDIO,
  type PhotoStudioBackgroundId,
  type PhotoStudioCameraAngleId,
  type PhotoStudioFramingId,
  type PhotoStudioGmMugColorId,
  type PhotoStudioPoseId,
} from '../config'
import { captureSquarePfp, downloadDataUrl } from '../capture/captureSquare'
import { composeVisitPass, preloadVisitPassQr } from '../capture/composeVisitPass'
import {
  getVisitPassThemeById,
  VISIT_PASS_THEMES,
  type VisitPassThemeId,
} from '../capture/visitPassTheme'
import { hasStudioGl, renderStudioSnapshot } from '../capture/studioGlBridge'
import { CustomPosePanel } from '../customPose/CustomPosePanel'
import { pickCustomPoseJoint } from '../customPose/customPoseRuntime'
import { photoStudioUi } from '../i18n'
import { MeebitIdBar } from './MeebitIdBar'
import { usePhotoStudioStore } from '../store'
import {
  PHONE_LAND_OVERLAY_CARD,
  PHONE_LAND_OVERLAY_FRAME,
  PHONE_LAND_OVERLAY_TITLE,
} from '../../ui/phoneLandscape'
import { POPCORN_FLAVOR_IDS, getPopcornFlavor } from '../../world/popcorn/popcornFlavors'
import { BALLOON_COLORS, DRINKS, type BalloonColorId, type DrinkId } from '../../top/treats/treatConfig'

const DRINK_IDS = Object.keys(DRINKS) as DrinkId[]
const BALLOON_IDS = Object.keys(BALLOON_COLORS) as BalloonColorId[]

/** 入口で「写真」か「GIF」を選ぶボタン */
function BoothChoice({
  label,
  hint,
  disabled,
  onClick,
}: {
  label: string
  hint: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-20 flex-col items-center justify-center rounded-2xl bg-[#8eb4e8] px-2 py-3 text-center text-[#101820] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40 phone-land:min-h-14 phone-land:py-2"
    >
      <span className="text-sm font-black leading-tight">{label}</span>
      <span className="mt-1 text-[0.68rem] leading-snug text-[#101820]/75">{hint}</span>
    </button>
  )
}

/** スタート: 引き継いだ ID を表示しつつ変更可能。 */
export function PhotoStudioStartScreen() {
  const phase = usePhotoStudioStore((state) => state.phase)
  const draftMeebitInput = usePhotoStudioStore((state) => state.draftMeebitInput)
  const setDraftMeebitInput = usePhotoStudioStore((state) => state.setDraftMeebitInput)
  const enterStudio = usePhotoStudioStore((state) => state.enterStudio)
  const t = photoStudioUi()
  const savedMeebit = usePlayerStore((state) => state.meebitNumber)

  useEffect(() => {
    if (phase !== 'idle') return
    setDraftMeebitInput(String(clampMeebitId(savedMeebit)))
  }, [phase, savedMeebit, setDraftMeebitInput])

  if (phase !== 'idle') return null

  const parsed = Number(draftMeebitInput.trim())
  const canEnter = Number.isFinite(parsed)
  const previewMeebitNumber = clampMeebitId(
    Number.isFinite(parsed) ? parsed : savedMeebit,
  )

  const enterPhoto = () => {
    const id = clampMeebitId(parsed)
    usePlayerStore.getState().setMeebitNumber(id)
    enterStudio(id)
    void unlockAudioIfNeeded().then(() => playSfx('uiConfirm'))
  }
  const enterGif = () => {
    // GIF ページは開いたときに playerStore の ID を読む
    usePlayerStore.getState().setMeebitNumber(clampMeebitId(parsed))
    playSfx('uiConfirm')
    window.location.assign(getLocale() === 'ja' ? '/jp/gif-generator' : '/gif-generator')
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 overflow-y-auto bg-black/55 backdrop-blur-sm">
      <div className={`flex min-h-full items-start justify-center px-4 pb-6 pt-[max(5.5rem,calc(env(safe-area-inset-top)+4.75rem))] sm:items-center sm:py-6 ${PHONE_LAND_OVERLAY_FRAME}`}>
        <section className={`w-full max-w-md rounded-[2rem] border border-[#8eb4e8]/40 bg-[#101820]/95 grid grid-cols-[auto_1fr] items-center gap-x-4 p-5 text-[#f4ead2] shadow-2xl sm:block sm:p-7 phone-land:grid phone-land:max-w-2xl ${PHONE_LAND_OVERLAY_CARD}`}>
          <p className="col-span-2 text-center text-[0.65rem] font-semibold uppercase tracking-[0.3em] text-[#8eb4e8]/85 phone-land:hidden">
            {t.rulesTitle}
          </p>
          <h1 className={`col-span-2 mt-2 text-center text-3xl sm:text-4xl ${PHONE_LAND_OVERLAY_TITLE}`}>
            {t.title}
          </h1>
          <p className="col-span-2 mt-3 text-center text-sm text-white/65 phone-land:mt-1 phone-land:text-xs">{t.subtitle}</p>
          <p className="col-span-2 mt-1 text-center text-xs leading-relaxed text-[#8eb4e8]/75 phone-land:hidden">{t.storyLine}</p>
          <p className="col-span-2 mt-2 text-center text-xs leading-relaxed text-white/50 phone-land:hidden">{t.controls}</p>

          <div className="mt-4 flex flex-col items-center sm:mt-5 phone-land:row-span-2 phone-land:mt-0">
            <TargetPreview
              meebitNumber={previewMeebitNumber}
              sizeClassName="h-24 w-24 rounded-[1.35rem] border border-[#8eb4e8]/35 bg-[#0a1018] shadow-xl sm:h-44 sm:w-44 phone-land:!h-24 phone-land:!w-24"
            />
            <p className="mt-2 font-mono text-sm tracking-wide text-[#8eb4e8]/90">
              #{previewMeebitNumber}
            </p>
          </div>

          <div className="mt-4 sm:mt-5 phone-land:mt-0">
            <label className="block">
              <span className="text-[0.65rem] font-bold uppercase tracking-[0.2em] text-white/55">
                {t.meebitId}
              </span>
              <input
                type="number"
                min={PHOTO_STUDIO.meebitIdMin}
                max={PHOTO_STUDIO.meebitIdMax}
                value={draftMeebitInput}
                onChange={(event) => setDraftMeebitInput(event.target.value)}
                className="mt-2 w-full rounded-xl border border-white/20 bg-black/40 px-4 py-3 font-mono text-lg text-white outline-none focus:border-[#8eb4e8] phone-land:py-2"
              />
              <span className="mt-1 block text-[0.65rem] text-white/40">{t.meebitHint}</span>
            </label>
          </div>

          <div className="col-span-2 mt-4 grid grid-cols-2 gap-3 sm:mt-5 phone-land:col-span-1 phone-land:col-start-2 phone-land:mt-2">
            <BoothChoice label={t.choosePhoto} hint={t.choosePhotoHint} disabled={!canEnter} onClick={enterPhoto} />
            <BoothChoice label={t.chooseGif} hint={t.chooseGifHint} disabled={!canEnter} onClick={enterGif} />
          </div>
        </section>
      </div>
    </div>
  )
}

/**
 * プレビュー枠内だけの左右ドラッグ。
 * カスタムポーズ中は、ほぼ動かさずに離したら関節マーカーのタップ選択として扱う。
 */
export function PhotoStudioDragLayer() {
  const phase = usePhotoStudioStore((state) => state.phase)
  const nudgeYaw = usePhotoStudioStore((state) => state.nudgeYaw)
  const draggingRef = useRef(false)
  const lastXRef = useRef(0)
  const startRef = useRef({ x: 0, y: 0, moved: false })
  const t = photoStudioUi()

  if (phase !== 'studio') return null

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-10 touch-none cursor-grab active:cursor-grabbing"
      aria-label={t.dragHint}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        draggingRef.current = true
        lastXRef.current = event.clientX
        startRef.current = { x: event.clientX, y: event.clientY, moved: false }
        event.currentTarget.setPointerCapture(event.pointerId)
      }}
      onPointerMove={(event) => {
        if (!draggingRef.current) return
        const start = startRef.current
        if (
          !start.moved &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >
            PHOTO_STUDIO.customPose.tapMoveTolerancePx
        ) {
          start.moved = true
        }
        const dxPx = event.clientX - lastXRef.current
        lastXRef.current = event.clientX
        const scale = 1 / PHOTO_STUDIO.orbit.pixelsPerRadian
        // 右ドラッグでモデルが右回り（直感的なターンテーブル）
        nudgeYaw(dxPx * scale)
      }}
      onPointerUp={(event) => {
        const wasDragging = draggingRef.current
        draggingRef.current = false
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
        const state = usePhotoStudioStore.getState()
        if (!wasDragging || startRef.current.moved || state.poseId !== 'custom') return
        const jointId = pickCustomPoseJoint(
          event.clientX,
          event.clientY,
          event.currentTarget.getBoundingClientRect(),
          PHOTO_STUDIO.customPose.tapRadiusPx,
        )
        if (!jointId) return
        state.setCustomPoseJointId(jointId)
        playSfx('uiClick')
      }}
      onPointerCancel={() => {
        draggingRef.current = false
      }}
    />
  )
}

/** 左カラム: 調整パネル。 */
export function PhotoStudioControls() {
  const phase = usePhotoStudioStore((state) => state.phase)
  const backgroundId = usePhotoStudioStore((state) => state.backgroundId)
  const poseId = usePhotoStudioStore((state) => state.poseId)
  const framingId = usePhotoStudioStore((state) => state.framingId)
  const customZoom = usePhotoStudioStore((state) => state.customZoom)
  const customHeight = usePhotoStudioStore((state) => state.customHeight)
  const setCustomZoom = usePhotoStudioStore((state) => state.setCustomZoom)
  const setCustomHeight = usePhotoStudioStore((state) => state.setCustomHeight)
  const cameraAngleId = usePhotoStudioStore((state) => state.cameraAngleId)
  const gmMugColorId = usePhotoStudioStore((state) => state.gmMugColorId)
  const brightness = usePhotoStudioStore((state) => state.brightness)
  const rotYaw = usePhotoStudioStore((state) => state.rotYaw)
  const setBackgroundId = usePhotoStudioStore((state) => state.setBackgroundId)
  const setPoseId = usePhotoStudioStore((state) => state.setPoseId)
  const setFramingId = usePhotoStudioStore((state) => state.setFramingId)
  const setCameraAngleId = usePhotoStudioStore((state) => state.setCameraAngleId)
  const setGmMugColorId = usePhotoStudioStore((state) => state.setGmMugColorId)
  const popcornFlavorId = usePhotoStudioStore((state) => state.popcornFlavorId)
  const setPopcornFlavorId = usePhotoStudioStore((state) => state.setPopcornFlavorId)
  const drinkId = usePhotoStudioStore((state) => state.drinkId)
  const setDrinkId = usePhotoStudioStore((state) => state.setDrinkId)
  const balloonColorId = usePhotoStudioStore((state) => state.balloonColorId)
  const setBalloonColorId = usePhotoStudioStore((state) => state.setBalloonColorId)
  const setBrightness = usePhotoStudioStore((state) => state.setBrightness)
  const resetRotation = usePhotoStudioStore((state) => state.resetRotation)
  const exitToIdle = usePhotoStudioStore((state) => state.exitToIdle)
  const t = photoStudioUi()
  const locale = getLocale()
  const rotationDirty = Math.abs(rotYaw - PHOTO_STUDIO.orbit.defaultYaw) > 0.001

  if (phase !== 'studio') return null

  return (
    <aside className="pointer-events-auto contents h-full min-h-0 w-full flex-col border-white/10 bg-[#0c121a]/95 lg:flex lg:w-[22rem] lg:shrink-0 lg:border-r xl:w-[24rem] phone-land:flex phone-land:border-r">
      <MeebitIdBar onEntrance={exitToIdle} />

      <div className="order-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 phone-land:space-y-3 phone-land:px-3 phone-land:py-2">
        <p className="text-[0.65rem] text-white/40">{t.dragHint}</p>

        <label className="block">
          <span className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
            {t.brightness}
          </span>
          <input
            type="range"
            min={PHOTO_STUDIO.lighting.exposureMin}
            max={PHOTO_STUDIO.lighting.exposureMax}
            step={0.01}
            value={brightness}
            onChange={(event) => setBrightness(Number(event.target.value))}
            className="mt-1.5 w-full accent-[#8eb4e8]"
          />
        </label>

        <div>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">{t.background}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PHOTO_STUDIO.backgrounds.map((bg) => (
              <button
                key={bg.id}
                type="button"
                title={bg.label[locale]}
                aria-label={bg.label[locale]}
                className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${
 backgroundId === bg.id ? 'scale-110 border-white' : 'border-white/20'
 }`}
                style={{ backgroundColor: bg.color }}
                onClick={() => {
                  setBackgroundId(bg.id as PhotoStudioBackgroundId)
                  playSfx('uiClick')
                }}
              />
            ))}
          </div>
          <p className="mt-1.5 text-[0.6rem] text-white/35">
            {getBackground(backgroundId).label[locale]}
          </p>
        </div>

        <div>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">{t.pose}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PHOTO_STUDIO.poses.map((pose) => (
              <button
                key={pose.id}
                type="button"
                className={`rounded-full px-3 py-1.5 text-[0.65rem] font-bold transition ${
 poseId === pose.id
 ? 'bg-[#8eb4e8] text-[#101820]'
 : 'bg-white/10 text-white/80 hover:bg-white/15'
 }`}
                onClick={() => {
                  setPoseId(pose.id as PhotoStudioPoseId)
                  playSfx('uiClick')
                }}
              >
                {pose.label[locale]}
              </button>
            ))}
          </div>
        </div>

        {poseId === 'custom' ? <CustomPosePanel /> : null}

        {poseId === 'popcorn' ? (
          <div>
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
              {t.popcornFlavor}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {POPCORN_FLAVOR_IDS.map((id) => {
                const flavor = getPopcornFlavor(id)
                return (
                  <button
                    key={id}
                    type="button"
                    title={flavor.label[locale]}
                    aria-label={flavor.label[locale]}
                    className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${
                      popcornFlavorId === id ? 'scale-110 border-white' : 'border-white/20'
                    }`}
                    // カップの縞 2 色を半分ずつ
                    style={{
                      background: `linear-gradient(90deg, ${flavor.cup} 0 50%, ${flavor.cupStripe} 50% 100%)`,
                    }}
                    onClick={() => {
                      setPopcornFlavorId(id)
                      playSfx('uiClick')
                    }}
                  />
                )
              })}
            </div>
            <p className="mt-1.5 text-[0.6rem] text-white/35">
              {getPopcornFlavor(popcornFlavorId).label[locale]}
            </p>
          </div>
        ) : null}

        {poseId === 'drink' ? (
          <div>
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
              {t.drinkDesign}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DRINK_IDS.map((id) => {
                const drink = DRINKS[id]
                return (
                  <button
                    key={id}
                    type="button"
                    title={drink.label[locale]}
                    aria-label={drink.label[locale]}
                    className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${
                      drinkId === id ? 'scale-110 border-white' : 'border-white/20'
                    }`}
                    // 缶の地の色とアクセントを半分ずつ
                    style={{ background: `linear-gradient(90deg, ${drink.can} 0 50%, ${drink.accent} 50% 100%)` }}
                    onClick={() => {
                      setDrinkId(id)
                      playSfx('uiClick')
                    }}
                  />
                )
              })}
            </div>
            <p className="mt-1.5 text-[0.6rem] text-white/35">{DRINKS[drinkId].label[locale]}</p>
          </div>
        ) : null}

        {poseId === 'balloon' ? (
          <div>
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
              {t.balloonDesign}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BALLOON_IDS.map((id) => {
                const balloon = BALLOON_COLORS[id]
                return (
                  <button
                    key={id}
                    type="button"
                    title={balloon.label[locale]}
                    aria-label={balloon.label[locale]}
                    className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${
                      balloonColorId === id ? 'scale-110 border-white' : 'border-white/20'
                    }`}
                    style={{ background: balloon.color }}
                    onClick={() => {
                      setBalloonColorId(id)
                      playSfx('uiClick')
                    }}
                  />
                )
              })}
            </div>
            <p className="mt-1.5 text-[0.6rem] text-white/35">{BALLOON_COLORS[balloonColorId].label[locale]}</p>
          </div>
        ) : null}

        {poseId === 'gm' ? (
          <div>
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
              {t.mugColor}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {PHOTO_STUDIO.gmMug.colorVariants.map((variant) => (
                <button
                  key={variant.id}
                  type="button"
                  title={variant.label[locale]}
                  aria-label={variant.label[locale]}
                  className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${
 gmMugColorId === variant.id ? 'scale-110 border-white' : 'border-white/20'
 }`}
                  style={{ backgroundColor: variant.swatch }}
                  onClick={() => {
                    setGmMugColorId(variant.id as PhotoStudioGmMugColorId)
                    playSfx('uiClick')
                  }}
                />
              ))}
            </div>
            <p className="mt-1.5 text-[0.6rem] text-white/35">
              {getGmMugColorVariant(gmMugColorId).label[locale]}
            </p>
          </div>
        ) : null}

        <div>
          <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">{t.framing}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PHOTO_STUDIO.framings.map((framing) => (
              <button
                key={framing.id}
                type="button"
                className={`rounded-full px-3 py-1.5 text-[0.65rem] font-bold transition ${
 framingId === framing.id
 ? 'bg-white text-[#101820]'
 : 'bg-white/10 text-white/80 hover:bg-white/15'
 }`}
                onClick={() => {
                  setFramingId(framing.id as PhotoStudioFramingId)
                  playSfx('uiClick')
                }}
              >
                {framing.label[locale]}
              </button>
            ))}
          </div>
          {framingId === 'custom' ? (
            <div className="mt-2.5 space-y-2">
              <label className="block">
                <span className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
                  {t.customZoom}
                </span>
                <input
                  type="range"
                  min={PHOTO_STUDIO.customFraming.zoomMin}
                  max={PHOTO_STUDIO.customFraming.zoomMax}
                  step={0.01}
                  value={customZoom}
                  onChange={(event) => setCustomZoom(Number(event.target.value))}
                  className="mt-1 w-full accent-[#8eb4e8]"
                />
              </label>
              <label className="block">
                <span className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
                  {t.customHeight}
                </span>
                <input
                  type="range"
                  min={PHOTO_STUDIO.customFraming.heightMin}
                  max={PHOTO_STUDIO.customFraming.heightMax}
                  step={0.01}
                  value={customHeight}
                  onChange={(event) => setCustomHeight(Number(event.target.value))}
                  className="mt-1 w-full accent-[#8eb4e8]"
                />
              </label>
            </div>
          ) : null}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.2em] text-white/45">
              {t.cameraAngle}
            </p>
            {rotationDirty ? (
              <button
                type="button"
                className="rounded-full border border-white/20 px-2.5 py-1 text-[0.6rem] font-bold text-white/70"
                onClick={() => {
                  resetRotation()
                  playSfx('uiClick')
                }}
              >
                {t.resetRotation}
              </button>
            ) : null}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {PHOTO_STUDIO.cameraAngles.map((angle) => (
              <button
                key={angle.id}
                type="button"
                className={`rounded-full px-3 py-1.5 text-[0.65rem] font-bold transition ${
 cameraAngleId === angle.id
 ? 'bg-[#8eb4e8] text-[#101820]'
 : 'bg-white/10 text-white/80 hover:bg-white/15'
 }`}
                onClick={() => {
                  setCameraAngleId(angle.id as PhotoStudioCameraAngleId)
                  playSfx('uiClick')
                }}
              >
                {angle.label[locale]}
              </button>
            ))}
          </div>
        </div>
      </div>

      <VisitPassIssuePanel />
    </aside>
  )
}

/** プレビュー下の撮影ステータス。 */
export function PhotoStudioPreviewChrome() {
  const phase = usePhotoStudioStore((state) => state.phase)
  const capturing = usePhotoStudioStore((state) => state.capturing)
  const avatarStatus = usePhotoStudioStore((state) => state.avatarStatus)
  const isCustom = usePhotoStudioStore((state) => state.poseId === 'custom')
  const t = photoStudioUi()

  if (phase !== 'studio') return null

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center pb-3">
      {capturing ? (
        <p className="rounded-full bg-black/55 px-3 py-1 text-[0.65rem] text-white/70 backdrop-blur-sm">
          {t.downloading}
        </p>
      ) : avatarStatus !== 'ready' ? (
        <p role="status" className="rounded-full bg-black/65 px-4 py-1.5 text-center text-xs text-white/85">
          {avatarStatus === 'error' ? t.loadError : t.loadingMeebit}
        </p>
      ) : (
        <p className="rounded-full bg-black/40 px-3 py-1 text-[0.6rem] text-white/45 backdrop-blur-sm">
          {isCustom ? t.customDragHint : t.dragHint}
        </p>
      )}
    </div>
  )
}

function CaptureButton({ className = '' }: { className?: string }) {
  const ready = usePhotoStudioStore((state) => state.avatarStatus === 'ready')
  const meebitNumber = usePhotoStudioStore((state) => state.meebitNumber)
  const capturing = usePhotoStudioStore((state) => state.capturing)
  const setCapturing = usePhotoStudioStore((state) => state.setCapturing)
  const t = photoStudioUi()

  return (
    <button
      type="button"
      disabled={capturing || !ready}
      className={`rounded-full bg-[#8eb4e8] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#101820] disabled:opacity-50 ${className}`}
      onClick={() => {
        if (!hasStudioGl()) return
        setCapturing(true)
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const snapshot = renderStudioSnapshot()
            const dataUrl = snapshot ? captureSquarePfp(snapshot) : null
            setCapturing(false)
            if (!dataUrl) return
            downloadDataUrl(dataUrl, `meebit-${meebitNumber}-pfp.png`)
            void unlockAudioIfNeeded().then(() => playSfx('uiConfirm'))
          })
        })
      }}
    >
      {t.capture}
    </button>
  )
}

const VISIT_PASS_THEME_DEV_LABELS: Record<VisitPassThemeId | 'daily', string> = {
  daily: 'Daily',
    ivorySlate: 'Lilac',
  creamClay: 'Clay',
  mistSage: 'Sage',
  blushInk: 'Blush',
  fogNavy: 'Navy',
}

function VisitPassIssuePanel() {
  const [devThemeId, setDevThemeId] = useState<VisitPassThemeId | 'daily'>('daily')
  const [devChristmas, setDevChristmas] = useState<'auto' | 'on' | 'off'>('auto')
  const isDev = import.meta.env.DEV

  return (
    <div className="order-3 shrink-0 space-y-2 border-t border-white/10 px-4 py-3 phone-land:px-3 phone-land:py-2">
      <CaptureButton className="w-full" />
      <VisitPassButton
        className="w-full"
        themeOverride={
          isDev && devThemeId !== 'daily' ? getVisitPassThemeById(devThemeId) : undefined
        }
        christmasOverride={
          isDev ? (devChristmas === 'auto' ? undefined : devChristmas === 'on') : undefined
        }
      />
      {isDev ? (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.18em] text-amber-300/80">
              DEV · Pass theme
            </p>
            <div className="flex flex-wrap gap-1">
              {(['daily', ...VISIT_PASS_THEMES.map((theme) => theme.id)] as const).map((id) => {
                const active = devThemeId === id
                return (
                  <button
                    key={id}
                    type="button"
                    className={`rounded border px-2 py-0.5 text-[0.55rem] font-semibold tracking-wide transition ${
 active
 ? 'border-amber-300/70 bg-amber-300/20 text-amber-100'
 : 'border-white/15 bg-black/25 text-white/55 hover:border-amber-300/40 hover:text-amber-100/80'
 }`}
                    onClick={() => {
                      setDevThemeId(id)
                      playSfx('uiClick')
                    }}
                  >
                    {VISIT_PASS_THEME_DEV_LABELS[id]}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="space-y-1.5">
            <p className="text-[0.55rem] font-bold uppercase tracking-[0.18em] text-amber-300/80">
              DEV · Xmas decor
            </p>
            <div className="flex flex-wrap gap-1">
              {([
                ['auto', 'Auto'],
                ['on', 'On'],
                ['off', 'Off'],
              ] as const).map(([id, label]) => {
                const active = devChristmas === id
                return (
                  <button
                    key={id}
                    type="button"
                    className={`rounded border px-2 py-0.5 text-[0.55rem] font-semibold tracking-wide transition ${
 active
 ? 'border-amber-300/70 bg-amber-300/20 text-amber-100'
 : 'border-white/15 bg-black/25 text-white/55 hover:border-amber-300/40 hover:text-amber-100/80'
 }`}
                    onClick={() => {
                      setDevChristmas(id)
                      playSfx('uiClick')
                    }}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function VisitPassButton({
  className = '',
  themeOverride,
  christmasOverride,
}: {
  className?: string
  themeOverride?: ReturnType<typeof getVisitPassThemeById>
  christmasOverride?: boolean
}) {
  const meebitNumber = usePhotoStudioStore((state) => state.meebitNumber)
  const capturing = usePhotoStudioStore((state) => state.capturing)
  const [issuing, setIssuing] = useState(false)
  const t = photoStudioUi()
  const ready = usePhotoStudioStore((state) => state.avatarStatus === 'ready')
  const busy = capturing || issuing || !ready

  useEffect(() => {
    void preloadVisitPassQr()
  }, [])

  return (
    <button
      type="button"
      disabled={busy}
      className={`rounded-full border border-[#8eb4e8]/50 bg-[#8eb4e8]/10 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#c5d8f2] transition hover:bg-[#8eb4e8]/18 disabled:opacity-50 ${className}`}
      onClick={() => {
        if (!hasStudioGl()) return
        setIssuing(true)
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const snapshot = renderStudioSnapshot()
            if (!snapshot) {
              setIssuing(false)
              return
            }
            void composeVisitPass(snapshot, {
              meebitNumber,
              theme: themeOverride,
              christmas: christmasOverride,
            })
              .then((dataUrl) => {
                if (dataUrl) {
                  downloadDataUrl(dataUrl, `meebit-${meebitNumber}-visit-pass.png`)
                  void unlockAudioIfNeeded().then(() => playSfx('uiConfirm'))
                }
              })
              .finally(() => setIssuing(false))
          })
        })
      }}
    >
      {issuing ? t.issuingPass : t.issuePass}
    </button>
  )
}
