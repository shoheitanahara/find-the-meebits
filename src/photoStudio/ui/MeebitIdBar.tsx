import { usePlayerStore } from '../../stores/playerStore'
import { playSfx, unlockAudioIfNeeded } from '../../ui/sfx'
import { PHOTO_STUDIO } from '../config'
import { photoStudioUi } from '../i18n'
import { usePhotoStudioStore } from '../store'

/**
 * 操作パネルの一番上。入口へ戻るボタンと Meebit ID の変更。
 * Photo Booth の撮影画面と GIF ジェネレーターで共用する。
 */
export function MeebitIdBar({ onEntrance }: { onEntrance: () => void }) {
  const t = photoStudioUi()
  const meebitNumber = usePhotoStudioStore((state) => state.meebitNumber)
  const draft = usePhotoStudioStore((state) => state.draftMeebitInput)
  const setDraft = usePhotoStudioStore((state) => state.setDraftMeebitInput)

  return (
    // スマホ縦は操作欄が低いので 1 行、左パネルのときは 2 行
    <div className="flex items-center gap-2 border-b border-white/10 px-4 py-3 lg:flex-col lg:items-stretch phone-land:flex-col phone-land:items-stretch phone-land:px-3 phone-land:py-2">
      <button
        type="button"
        className="shrink-0 self-center rounded-full border border-white/20 px-3 py-1.5 text-[0.65rem] font-bold text-white/75 transition hover:bg-white/10 lg:self-start phone-land:self-start phone-land:py-1"
        onClick={() => {
          playSfx('uiClick')
          onEntrance()
        }}
      >
        <span aria-hidden="true">←</span> {t.entrance}
      </button>
      <form
        // 範囲外の数字は、入口と同じく 1〜20000 に丸める
        noValidate
        className="flex min-w-0 flex-1 items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!draft.trim() || !usePhotoStudioStore.getState().applyDraftMeebit()) return
          usePlayerStore.getState().setMeebitNumber(usePhotoStudioStore.getState().meebitNumber)
          void unlockAudioIfNeeded().then(() => playSfx('uiConfirm'))
        }}
      >
        <label className="flex min-w-0 flex-1 items-center gap-2">
          <span className="sr-only shrink-0 text-[0.6rem] font-bold uppercase tracking-[0.2em] text-white/50 sm:not-sr-only phone-land:not-sr-only">
            {t.meebitId}
          </span>
          {/* 16px 未満だと iPhone が入力時に画面を拡大する */}
          <input
            type="number"
            inputMode="numeric"
            min={PHOTO_STUDIO.meebitIdMin}
            max={PHOTO_STUDIO.meebitIdMax}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="w-full min-w-0 rounded-lg border border-white/20 bg-black/40 px-3 py-1.5 font-mono text-base text-white outline-none focus:border-[#8eb4e8]"
          />
        </label>
        <button
          type="submit"
          disabled={draft === String(meebitNumber)}
          className="shrink-0 rounded-full border border-[#8eb4e8]/50 px-4 py-2 text-xs font-bold text-[#c5d8f2] disabled:opacity-35"
        >
          {t.applyId}
        </button>
      </form>
    </div>
  )
}
