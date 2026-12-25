import { useEffect, useState } from 'react'
import { ui } from '../i18n/ui'
import { PLAYER_START_POSITION } from '../game/gameConfig'
import { resetPlayerWorldState } from '../avatar/playerWorldState'
import {
  getGameModeDescription,
  getGameModeLabel,
} from '../game/gameMode'
import {
  getProgressionStep,
  getProgressionSummary,
  getStageDescription,
  getStageLabel,
} from '../game/gameProgression'
import { getNpcById } from '../npc/npcData'
import { isAfterHoursUnlocked } from '../systems/save/unlockProgress'
import { useGameStore } from '../stores/gameStore'
import { usePlayerStore } from '../stores/playerStore'
import { getCachedAppEdition } from '../game/appEdition'
import { questIgnoresColorAndPattern, formatQuestDisplayName } from '../game/traitHunt'
import { START_SCREEN_TARGET_PREVIEW_PRIORITY } from './targetPreviewCache'
import { TargetPreview } from './TargetPreview'
import { TraitQuestVisual } from './TraitQuestVisual'
import { playSfx, unlockAudioIfNeeded } from './sfx'

export function StartScreen() {
  const [afterHoursUnlocked, setAfterHoursUnlocked] = useState(false)
  const gamePhase = useGameStore((state) => state.gamePhase)
  const gameMode = useGameStore((state) => state.gameMode)
  const venueId = useGameStore((state) => state.venueId)
  const setGameMode = useGameStore((state) => state.setGameMode)
  const progressionIndex = useGameStore((state) => state.progressionIndex)
  const activeNpcCount = useGameStore((state) => state.activeNpcCount)
  const targetNpcIds = useGameStore((state) => state.targetNpcIds)
  const startGame = useGameStore((state) => state.startGame)
  const startAfterHours = useGameStore((state) => state.startAfterHours)
  const resetGame = useGameStore((state) => state.resetGame)
  const rerollTargets = useGameStore((state) => state.rerollTargets)
  const firstTargetNpc = getNpcById(targetNpcIds[0] ?? '')
  const currentStep = getProgressionStep(progressionIndex, venueId)
  const isClubVenue = venueId === 'club'
  const isTraitHunt = getCachedAppEdition() === 'v2'
  const quest = currentStep?.quest
  const t = ui()

  useEffect(() => {
    if (gamePhase !== 'intro' || isTraitHunt) {
      return
    }

    setAfterHoursUnlocked(isAfterHoursUnlocked())
  }, [gamePhase, isTraitHunt])

  if (gamePhase !== 'intro' || !firstTargetNpc || !currentStep) {
    return null
  }

  const handleStart = () => {
    unlockAudioIfNeeded()
    playSfx('uiConfirm')
    resetPlayerWorldState(
      [PLAYER_START_POSITION[0], PLAYER_START_POSITION[1], PLAYER_START_POSITION[2]],
      Math.PI,
    )
    usePlayerStore.getState().setMovementLocked(true)
    startGame()
  }

  const handleEnterAfterHours = () => {
    unlockAudioIfNeeded()
    playSfx('uiConfirm')
    startAfterHours()
  }

  const handleBackToMuseum = () => {
    unlockAudioIfNeeded()
    playSfx('uiClick')
    resetGame()
  }

  return (
    <div
      className={`pointer-events-auto absolute inset-0 z-40 overflow-y-auto backdrop-blur-sm max-lg:flex max-lg:items-center max-lg:justify-center max-lg:px-3 max-lg:pb-3 max-lg:pt-[calc(env(safe-area-inset-top)+3.25rem)] lg:grid lg:place-items-center lg:px-6 lg:pb-6 lg:pt-16 phone-land:!items-start phone-land:!justify-center phone-land:!overflow-y-auto phone-land:!px-2 phone-land:!pb-[max(0.35rem,env(safe-area-inset-bottom))] phone-land:!pt-[max(2.35rem,calc(env(safe-area-inset-top)+1.9rem))] ${
        isClubVenue ? 'bg-violet-950/85' : 'bg-neutral-950/80'
      }`}
    >
      <section
        className={`grid w-full max-w-4xl gap-6 rounded-[2rem] border p-5 shadow-2xl max-lg:max-h-[calc(100dvh-1rem)] max-lg:max-w-none max-lg:gap-3 max-lg:rounded-3xl max-lg:p-3 lg:grid-cols-[auto_1fr] lg:p-8 phone-land:!my-0 phone-land:!h-auto phone-land:!max-h-full phone-land:min-h-0 phone-land:grid-cols-[auto_1fr] phone-land:gap-2 phone-land:overflow-y-auto phone-land:p-2 ${
          isClubVenue
            ? 'border-fuchsia-400/40 bg-neutral-950 text-white'
            : 'border-white/15 bg-neutral-50 text-neutral-950'
        }`}
      >
        <div className="max-lg:hidden phone-land:block">
          {quest ? (
            <TraitQuestVisual
              traitType={quest.traitType}
              traitValue={quest.traitValue}
              colorType={quest.colorType}
              colorValue={quest.colorValue}
              sizeClassName="h-40 w-40 phone-land:!h-[4.5rem] phone-land:!w-[4.5rem]"
            />
          ) : (
            <TargetPreview
              capturePriority={START_SCREEN_TARGET_PREVIEW_PRIORITY}
              meebitNumber={firstTargetNpc.meebitNumber}
              sizeClassName="h-40 w-40 phone-land:!h-[4.5rem] phone-land:!w-[4.5rem]"
            />
          )}
        </div>
        <div className="relative phone-land:min-h-0">
          <p
            className={`text-xs font-semibold uppercase tracking-[0.35em] max-lg:text-[0.6rem] max-lg:tracking-[0.25em] ${
              isClubVenue
                ? 'text-fuchsia-300'
                : isTraitHunt
                  ? 'text-amber-700'
                  : 'text-neutral-500'
            }`}
          >
            {isClubVenue
              ? t.afterHours
              : isTraitHunt
                ? t.traitHuntPrototype
                : t.museumHunt}
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-tight max-lg:mt-1 max-lg:text-xl lg:text-5xl phone-land:mt-0 phone-land:text-lg">
            {t.title}
          </h1>
          <p
            className={`mt-4 text-base leading-relaxed max-lg:mt-1.5 max-lg:text-xs max-lg:leading-snug phone-land:hidden ${
              isClubVenue ? 'text-neutral-300' : 'text-neutral-600'
            }`}
          >
            {getStageDescription(currentStep)} · {getProgressionSummary(venueId)}.
          </p>

          <div
            className={`mt-5 rounded-2xl border p-4 max-lg:mt-2 max-lg:p-2.5 phone-land:mt-1.5 phone-land:p-2 ${
              isClubVenue ? 'border-fuchsia-400/30 bg-violet-950/50' : 'border-neutral-200 bg-white'
            }`}
          >
            <p className={`text-sm font-semibold max-lg:text-xs phone-land:hidden ${isClubVenue ? 'text-fuchsia-200' : 'text-neutral-500'}`}>
              {t.gameMode}
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['challenge', 'enjoy'] as const).map((mode) => {
                const isSelected = gameMode === mode

                return (
                  <button
                    key={mode}
                    type="button"
                    className={`rounded-xl border px-3 py-2.5 text-left transition max-lg:px-2.5 max-lg:py-2 phone-land:px-2 phone-land:py-1.5 ${
                      isSelected
                        ? isClubVenue
                          ? 'border-fuchsia-300 bg-fuchsia-500 text-white'
                          : 'border-neutral-950 bg-neutral-950 text-white'
                        : isClubVenue
                          ? 'border-fuchsia-400/25 bg-neutral-950 text-neutral-300 hover:border-fuchsia-300'
                          : 'border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-neutral-400'
                    }`}
                    onClick={() => {
                      unlockAudioIfNeeded()
                      playSfx('uiClick')
                      setGameMode(mode)
                    }}
                  >
                    <p className="text-sm font-black uppercase tracking-[0.12em] max-lg:text-xs">
                      {getGameModeLabel(mode)}
                    </p>
                    <p
                      className={`mt-1 text-xs leading-snug max-lg:text-[0.65rem] phone-land:hidden ${
                        isSelected
                          ? isClubVenue
                            ? 'text-fuchsia-100'
                            : 'text-neutral-300'
                          : isClubVenue
                            ? 'text-neutral-400'
                            : 'text-neutral-500'
                      }`}
                    >
                      {getGameModeDescription(mode)}
                    </p>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            className={`mt-5 rounded-2xl border p-4 max-lg:mt-2 max-lg:p-2.5 phone-land:mt-1.5 phone-land:p-2 ${
              isClubVenue ? 'border-fuchsia-400/30 bg-violet-950/50' : 'border-neutral-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-3 phone-land:gap-2">
              {quest ? (
                <TraitQuestVisual
                  traitType={quest.traitType}
                  traitValue={quest.traitValue}
                  colorType={quest.colorType}
                  colorValue={quest.colorValue}
                  sizeClassName="h-20 w-20 shrink-0 lg:hidden phone-land:hidden"
                />
              ) : (
                <TargetPreview
                  capturePriority={START_SCREEN_TARGET_PREVIEW_PRIORITY}
                  meebitNumber={firstTargetNpc.meebitNumber}
                  modelScale={1}
                  sizeClassName="h-20 w-20 shrink-0 lg:hidden phone-land:hidden"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold max-lg:text-xs ${isClubVenue ? 'text-fuchsia-200' : 'text-neutral-500'}`}>
                  {quest
                    ? t.traitHunt
                    : `${getStageLabel(currentStep)} ${currentStep.targetCount > 1 ? t.targets : t.target}`}
                </p>
                <p className="text-3xl font-black max-lg:text-xl phone-land:text-lg">
                  {quest
                    ? t.findTraitLabel(
                        quest.findCount,
                        formatQuestDisplayName(quest),
                      )
                    : `Meebit #${firstTargetNpc.meebitNumber}`}
                </p>
                <p
                  className={`mt-1 text-xs font-medium max-lg:mt-0 max-lg:text-[0.65rem] ${
                    isClubVenue ? 'text-neutral-400' : 'text-neutral-500'
                  }`}
                >
                  {t.meebitsInVenue(activeNpcCount, isClubVenue ? t.club : t.museum)}
                </p>
                {quest && questIgnoresColorAndPattern(quest) ? (
                  <p
                    className={`mt-1 text-xs font-semibold max-lg:text-[0.65rem] ${
                      isClubVenue ? 'text-amber-200/90' : 'text-amber-700'
                    }`}
                  >
                    {t.traitIgnoreColor}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-black uppercase tracking-[0.15em] transition max-lg:px-2.5 max-lg:py-1 max-lg:text-[0.6rem] ${
                  isClubVenue
                    ? 'border-fuchsia-400/40 text-fuchsia-100 hover:border-fuchsia-300 hover:text-white'
                    : 'border-neutral-300 text-neutral-700 hover:border-neutral-950 hover:text-neutral-950'
                }`}
                onClick={() => {
                  unlockAudioIfNeeded()
                  playSfx('uiClick')
                  rerollTargets()
                }}
              >
                {t.random}
              </button>
            </div>
          </div>

          <button
            type="button"
            className={`mt-6 w-full rounded-full px-6 py-3.5 text-sm font-black uppercase tracking-[0.25em] transition max-lg:mt-2.5 max-lg:py-3 max-lg:text-xs phone-land:mt-2 phone-land:py-2 ${
              isClubVenue
                ? 'bg-fuchsia-500 text-white hover:bg-fuchsia-400'
                : 'bg-neutral-950 text-white hover:bg-neutral-700'
            }`}
            onClick={handleStart}
          >
            {t.startVenue(isClubVenue ? t.afterHours : t.museum)}
          </button>

          {isClubVenue ? (
            <button
              type="button"
              className="mt-3 w-full rounded-full border border-fuchsia-400/35 px-6 py-3 text-xs font-black uppercase tracking-[0.2em] text-fuchsia-100 transition hover:border-fuchsia-300 hover:text-white max-lg:py-2.5"
              onClick={handleBackToMuseum}
            >
              {t.backToMuseum}
            </button>
          ) : !isTraitHunt && afterHoursUnlocked ? (
            <button
              type="button"
              className="after-hours-enter-pulse mt-3 w-full rounded-full border-2 border-violet-700 bg-gradient-to-r from-violet-700 via-fuchsia-600 to-violet-700 px-6 py-3.5 text-sm font-black uppercase tracking-[0.2em] text-white shadow-lg shadow-violet-600/40 transition hover:from-violet-600 hover:via-fuchsia-500 hover:to-violet-600 max-lg:py-3 max-lg:text-xs phone-land:mt-1.5 phone-land:py-2"
              onClick={handleEnterAfterHours}
            >
              {t.enterAfterHours}
            </button>
          ) : null}
        </div>
      </section>
    </div>
  )
}
