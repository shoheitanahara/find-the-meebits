import { create } from 'zustand'
import { recordHiphopVisit } from '../park/dailyRecords'

export type ClubPhase = 'title' | 'playing'

type ClubState = {
  phase: ClubPhase
  audienceIds: number[]
  playbackStarted: boolean
  soundMuted: boolean
  episodeTitle: string | null
  /** プレイヤーが踊っているか */
  dancing: boolean
  /** 踊るボタンを押した回数（増えるたびに次の踊りを選ぶ） */
  danceRequests: number
  start: (payload: { audienceIds: number[] }) => void
  setSoundMuted: (muted: boolean) => void
  setEpisodeTitle: (title: string | null) => void
  dance: () => void
  stopDance: () => void
}

export const useClubStore = create<ClubState>((set) => ({
  phase: 'title',
  audienceIds: [],
  playbackStarted: false,
  soundMuted: true,
  episodeTitle: null,
  dancing: false,
  danceRequests: 0,
  start: ({ audienceIds }) => {
    recordHiphopVisit()
    set({
      phase: 'playing',
      audienceIds,
      playbackStarted: true,
      soundMuted: true,
      episodeTitle: null,
      dancing: false,
    })
  },
  setSoundMuted: (soundMuted) => set({ soundMuted }),
  setEpisodeTitle: (episodeTitle) =>
    set((state) => (state.episodeTitle === episodeTitle ? state : { episodeTitle })),
  dance: () => set((state) => ({ dancing: true, danceRequests: state.danceRequests + 1 })),
  stopDance: () => set((state) => (state.dancing ? { dancing: false } : state)),
}))
