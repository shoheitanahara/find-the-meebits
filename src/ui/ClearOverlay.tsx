import { useEffect, useRef } from 'react'
import { ui } from '../i18n/ui'
import { PLAYER_START_POSITION } from '../game/gameConfig'
import { resetPlayerWorldState } from '../avatar/playerWorldState'
import { getProgressionStep, getStageDescription, getStageLabel, getChallengeNpcCount } from '../game/gameProgression'
import { getCachedAppEdition } from '../game/appEdition'
import { getNpcById } from '../npc/npcData'
import { getCurrentStageLabel, useGameStore } from '../stores/gameStore'
import { usePlayerStore } from '../stores/playerStore'
import { getHuntClearTheme, type HuntClearTheme } from './huntPanelTheme'
import { TargetPreview } from './TargetPreview'
import { playSfx, unlockAudioIfNeeded } from './sfx'

export function ClearOverlay() {
  const gamePhase = useGameStore((state) => state.gamePhase)
  const clearedNpcId = useGameStore((state) => state.clearedNpcId)
  const clearTimeSeconds = useGameStore((state) => state.clearTimeSeconds)
  const progressionIndex = useGameStore((state) => state.progressionIndex)
  const venueId = useGameStore((state) => state.venueId)
  const activeNpcCount = useGameStore((state) => state.activeNpcCount)
  const continueToNextStage = useGameStore((state) => state.continueToNextStage)
  const resetGame = useGameStore((state) => state.resetGame)
  const playerMeebitNumber = usePlayerStore((state) => state.meebitNumber)
  const clearedNpc = clearedNpcId ? getNpcById(clearedNpcId) : null
  const isVisible = gamePhase === 'cleared' || gamePhase === 'conquered'
  const isConquered = gamePhase === 'conquered'
  const isClubVenue = venueId === 'club'
  const isTraitHunt = getCachedAppEdition() === 'v2'
  const clearedStep = getProgressionStep(isConquered ? progressionIndex : progressionIndex - 1, venueId)
  const nextStep = isConquered ? null : getProgressionStep(progressionIndex, venueId)
  const wasVisibleRef = useRef(false)

  useEffect(() => {
    if (isVisible && !wasVisibleRef.current) {
      unlockAudioIfNeeded()
      playSfx('clear')
    }

    wasVisibleRef.current = isVisible
  }, [isVisible])

  const handleContinue = () => {
    unlockAudioIfNeeded()
    playSfx('uiConfirm')
    resetPlayerWorldState(
      [PLAYER_START_POSITION[0], PLAYER_START_POSITION[1], PLAYER_START_POSITION[2]],
      Math.PI,
    )
    usePlayerStore.getState().setMovementLocked(false)

    if (isConquered) {
      resetGame()
      return
    }

    continueToNextStage()
  }

  useEffect(() => {
    if (!isVisible || isConquered) {
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Enter') return
      if (event.repeat) return
      if (event.metaKey || event.ctrlKey || event.altKey) return

      event.preventDefault()
      handleContinue()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isVisible, isConquered, continueToNextStage, resetGame])

  if (!isVisible) {
    return null
  }

  const clearedStageLabel = clearedStep ? getStageLabel(clearedStep) : getCurrentStageLabel(progressionIndex, venueId)
  const theme = getHuntClearTheme(venueId, isConquered)
  const t = ui()

  return (
    <div
      className={`pointer-events-auto absolute inset-0 z-50 overflow-y-auto backdrop-blur-sm max-lg:flex max-lg:items-center max-lg:justify-center max-lg:px-3 max-lg:pb-3 max-lg:pt-[calc(env(safe-area-inset-top)+3.25rem)] lg:grid lg:place-items-center lg:p-6 phone-land:px-2 phone-land:pb-2 phone-land:pt-[calc(env(safe-area-inset-top)+2.5rem)] ${theme.backdrop}`}
    >
      <section
        className={`mx-auto grid w-full gap-6 rounded-[2rem] p-5 shadow-2xl max-lg:my-auto sm:grid-cols-[auto_1fr] sm:p-8 phone-land:max-h-[calc(100dvh-env(safe-area-inset-top)-3rem)] phone-land:gap-3 phone-land:overflow-y-auto phone-land:p-3 ${
          isConquered ? 'max-w-3xl' : 'max-w-2xl'
        } ${theme.panel}`}
      >
        {isConquered ? (
          <div className="mx-auto flex flex-row items-end justify-center gap-4 max-lg:mx-auto lg:mx-0 lg:flex-col lg:items-start lg:gap-4">
            {clearedNpc ? (
              <ConqueredAvatarPreview
                label={t.finalTarget}
                meebitNumber={clearedNpc.meebitNumber}
                theme={theme}
              />
            ) : null}
            <ConqueredAvatarPreview
              label={t.you}
              meebitNumber={playerMeebitNumber}
              theme={theme}
            />
          </div>
        ) : clearedNpc ? (
          <TargetPreview
            meebitNumber={clearedNpc.meebitNumber}
            modelScale={1.14}
            sizeClassName="mx-auto h-48 w-48 max-lg:h-36 max-lg:w-36 phone-land:!h-24 phone-land:!w-24"
          />
        ) : null}
        <div className="text-center sm:text-left">
          <p className={`text-xs font-semibold uppercase tracking-[0.35em] ${theme.eyebrow}`}>
            {isConquered ? (isClubVenue ? t.afterHoursClear : t.fullConquest) : t.stageClear}
          </p>
          <h2 className={`mt-3 text-4xl font-black phone-land:mt-1 phone-land:text-2xl ${theme.title}`}>
            {isConquered
              ? isClubVenue
                ? t.ownedNight
                : isTraitHunt
                  ? t.conqueredStation
                  : t.conqueredMuseum
              : t.youFoundIt}
          </h2>
          {!isConquered ? (
            <p className={`mt-4 text-lg font-bold phone-land:mt-1 phone-land:text-base ${theme.sub}`}>
              Meebit #{clearedNpc?.meebitNumber ?? '????'}
            </p>
          ) : (
            <p className={`mt-4 text-sm font-semibold phone-land:mt-1 ${theme.sub}`}>
              {clearedNpc ? t.finalTargetHash(clearedNpc.meebitNumber) : null}
              {clearedNpc ? ' · ' : null}
              {t.youHash(playerMeebitNumber)}
            </p>
          )}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 phone-land:mt-2 phone-land:gap-2">
            <div className={`rounded-2xl border p-4 phone-land:px-3 phone-land:py-2 ${theme.card}`}>
              <p className={`text-xs font-semibold uppercase tracking-[0.25em] ${theme.cardLabel}`}>
                {t.clearTime}
              </p>
              <p className="mt-1 text-2xl font-black">{formatClearTime(clearTimeSeconds)}</p>
            </div>
            <div className={`rounded-2xl border p-4 phone-land:px-3 phone-land:py-2 ${theme.card}`}>
              <p className={`text-xs font-semibold uppercase tracking-[0.25em] ${theme.cardLabel}`}>
                {t.stage}
              </p>
              <p className="mt-1 text-2xl font-black">{isConquered ? t.complete : clearedStageLabel}</p>
            </div>
          </div>
          <p className={`mt-4 text-sm leading-relaxed phone-land:mt-2 ${theme.body}`}>
            {isConquered
              ? isClubVenue
                ? t.conqueredClubBody(getChallengeNpcCount('club'))
                : isTraitHunt
                  ? t.conqueredStationBody(activeNpcCount)
                  : t.conqueredMuseumBody(getChallengeNpcCount('museum'))
              : nextStep
                ? t.nextColon(getStageLabel(nextStep), getStageDescription(nextStep))
                : t.nextStageNpcs(activeNpcCount)}
          </p>
          {isConquered && !isClubVenue && !isTraitHunt ? (
            <div className="mt-5 rounded-2xl border border-violet-300/80 bg-violet-950/10 p-4 text-center sm:text-left">
              <p className="text-[0.65rem] font-bold uppercase tracking-[0.3em] text-violet-500">{t.newVenue}</p>
              <p className="mt-2 text-2xl font-black uppercase tracking-[0.08em] text-violet-700">{t.afterHoursUnlocked}</p>
              <p className="mt-2 text-sm font-medium text-violet-900/80">
                {t.returnTitleForAfterHours}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            className={`mt-6 w-full rounded-full px-6 py-3.5 text-sm font-black uppercase tracking-[0.25em] transition max-lg:py-4 sm:w-auto phone-land:mt-2 phone-land:!py-2.5 ${theme.primary}`}
            onClick={handleContinue}
          >
            {isConquered ? t.backToTitle : t.nextStage}
          </button>
          {isConquered ? (
            <p className={`mt-3 text-xs font-semibold uppercase tracking-[0.2em] phone-land:hidden ${theme.note}`}>
              {t.clickToContinue}
            </p>
          ) : null}
        </div>
      </section>
    </div>
  )
}

type ConqueredAvatarPreviewProps = {
  label: string
  meebitNumber: number
  theme: HuntClearTheme
}

function ConqueredAvatarPreview({ label, meebitNumber, theme }: ConqueredAvatarPreviewProps) {
  return (
    <div className="text-center lg:text-left">
      <div className={`overflow-hidden rounded-[1.75rem] border-2 ${theme.avatarFrame}`}>
        <TargetPreview
          meebitNumber={meebitNumber}
          sizeClassName="h-32 w-32 rounded-none border-0 lg:h-44 lg:w-44 phone-land:!h-20 phone-land:!w-20"
        />
      </div>
      <p className={`mt-2 text-[0.65rem] font-bold uppercase tracking-[0.2em] ${theme.avatarLabel}`}>
        {label}
      </p>
      <p className="mt-0.5 text-base font-black">#{meebitNumber}</p>
    </div>
  )
}

function formatClearTime(seconds: number | null) {
  if (seconds === null) {
    return '--:--'
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  const centiseconds = Math.floor((seconds % 1) * 100)

  if (minutes === 0) {
    return `${remainingSeconds}.${String(centiseconds).padStart(2, '0')}s`
  }

  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}
