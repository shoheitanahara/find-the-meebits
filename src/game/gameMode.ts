import { ui } from '../i18n/ui'

export type GameMode = 'challenge' | 'enjoy'

export const DEFAULT_GAME_MODE: GameMode = 'challenge'

export function isTimedGameMode(gameMode: GameMode) {
  return gameMode === 'challenge'
}

export function getGameModeLabel(gameMode: GameMode) {
  return gameMode === 'challenge' ? ui().challenge : ui().enjoy
}

/** stageCount = その会場の全ステージ数（Museum 8 / After Hours 5 / Trait Hunt 3） */
export function getGameModeDescription(gameMode: GameMode, stageCount: number) {
  return gameMode === 'challenge' ? ui().challengeDesc(stageCount) : ui().enjoyDesc
}
