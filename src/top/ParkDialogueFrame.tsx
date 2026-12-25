import { useDialogueStore } from '../dialogue/dialogueStore'
import type { DialogueChoice } from '../npc/npcTypes'
import { TargetPreview } from '../ui/TargetPreview'

/**
 * パークの吹き出し（来場者・店員・自販機）の見た目。
 * パークと、施設の中の売店（src/concession）で同じものを使う。
 * meebitNumber があれば、PC では左に姿を出す。
 */
export function ParkDialogueFrame({
  positionClassName,
  ...content
}: ParkDialogueContentProps & { positionClassName: string }) {
  const { meebitNumber } = content
  return (
    <div className={positionClassName}>
      <div className="rounded-3xl border border-[#d4b46a]/40 bg-[#0c0d18]/92 px-5 py-4 text-[#f4ead2] shadow-2xl backdrop-blur-md max-lg:px-3.5 max-lg:py-3 sm:px-6 sm:py-5">
        <div className={meebitNumber == null ? 'hidden lg:block' : 'hidden lg:grid lg:grid-cols-[auto_1fr] lg:gap-4'}>
          {meebitNumber == null ? null : (
            <TargetPreview
              meebitNumber={meebitNumber}
              modelScale={1.1}
              sizeClassName="h-40 w-40 rounded-2xl border border-[#d4b46a]/30 bg-[#10111d]"
            />
          )}
          <ParkDialogueContent {...content} />
        </div>
        <div className="lg:hidden">
          <ParkDialogueContent {...content} compact />
        </div>
      </div>
    </div>
  )
}

type ParkDialogueContentProps = {
  role: string
  name: string
  /** null = Meebit ではない話し手（自販機など）。番号と「このアバターを使う」を出さない */
  meebitNumber: number | null
  isCurrentAvatar: boolean
  currentLine: string
  currentIndex: number
  linesLength: number
  onClose: () => void
  onNext: () => void
  onUseAvatar: () => void
  yourAvatarLabel: string
  useAvatarLabel: string
  closeLabel: string
  nextLabel: string
  choices?: DialogueChoice[]
  choiceIndex: number
  onSelectChoice: (index: number) => void
}

function ParkDialogueContent({
  role,
  name,
  meebitNumber,
  isCurrentAvatar,
  currentLine,
  currentIndex,
  linesLength,
  onClose,
  onNext,
  onUseAvatar,
  yourAvatarLabel,
  useAvatarLabel,
  closeLabel,
  nextLabel,
  choices,
  choiceIndex,
  onSelectChoice,
  compact = false,
}: ParkDialogueContentProps & { compact?: boolean }) {
  const avatarAction = isCurrentAvatar ? (
    <span
      className={`rounded-full bg-white/10 px-2 py-0.5 font-semibold uppercase tracking-[0.12em] text-[#d8c9aa] ${
        compact ? 'text-[0.55rem]' : 'text-[0.6rem]'
      }`}
    >
      {yourAvatarLabel}
    </span>
  ) : (
    <button
      type="button"
      className={`rounded-full border border-[#d4b46a]/40 bg-[#d4b46a]/10 px-2 py-0.5 font-semibold uppercase tracking-[0.12em] text-[#e9cf91] transition hover:bg-[#d4b46a]/20 ${
        compact ? 'text-[0.55rem]' : 'text-[0.6rem]'
      }`}
      onClick={onUseAvatar}
    >
      {useAvatarLabel}
    </button>
  )

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p
            className={`font-semibold uppercase tracking-[0.25em] text-[#caa75b] ${
              compact ? 'text-[0.6rem]' : 'text-xs'
            }`}
          >
            {role}
          </p>
          {/* 名前の横に「このアバターを使う」（作成者は名前の下に番号と並べる） */}
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className={`font-black text-[#f4ead2] ${compact ? 'text-base' : 'text-xl sm:text-2xl'}`}>
              {name}
            </h2>
            {meebitNumber != null && name.includes(`#${meebitNumber}`) ? avatarAction : null}
          </div>
          {meebitNumber == null || name.includes(`#${meebitNumber}`) ? null : (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className={`font-semibold text-[#b8b2a6] ${compact ? 'text-xs' : 'text-sm'}`}>
                Meebit #{meebitNumber}
              </p>
              {avatarAction}
            </div>
          )}
        </div>
        <button
          type="button"
          className={`shrink-0 rounded-full border border-white/15 bg-white/5 font-semibold text-[#d8c9aa] transition hover:bg-white/10 ${
            compact ? 'px-2.5 py-1 text-xs' : 'px-3 py-1 text-sm'
          }`}
          onClick={onClose}
        >
          {closeLabel}
        </button>
      </div>

      <p
        className={`leading-relaxed text-[#f1eadc] ${
          compact ? 'mt-2.5 text-sm leading-snug' : 'mt-4 text-base sm:text-lg'
        }`}
      >
        {currentLine}
      </p>

      <div className={`flex items-center justify-between gap-3 ${compact ? 'mt-3' : 'mt-5'}`}>
        <p className="shrink-0 whitespace-nowrap text-xs font-medium text-[#8f897e]">
          {currentIndex + 1} / {linesLength}
        </p>
        {choices?.length ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {choices.map((choice, index) => (
              <button
                key={choice.label}
                type="button"
                className={`rounded-full border font-bold transition hover:brightness-110 ${
                  compact ? 'px-4 py-2 text-xs' : 'px-5 py-2.5 text-sm'
                } ${
                  index === choiceIndex
                    ? 'border-[#ead394]/60 bg-gradient-to-b from-[#b18a3f] to-[#7f5d22] text-[#fff9e9]'
                    : 'border-white/20 bg-white/5 text-[#d8c9aa] hover:bg-white/10'
                }`}
                onMouseEnter={() => useDialogueStore.getState().setChoiceIndex(index)}
                onClick={() => onSelectChoice(index)}
              >
                {choice.label}
              </button>
            ))}
          </div>
        ) : (
        <button
          type="button"
          className={`rounded-full border border-[#ead394]/50 bg-gradient-to-b from-[#b18a3f] to-[#7f5d22] font-bold text-[#fff9e9] transition hover:brightness-110 ${
            compact ? 'px-4 py-2 text-xs' : 'px-5 py-2.5 text-sm'
          }`}
          onClick={onNext}
        >
          {nextLabel}
        </button>
        )}
      </div>
    </div>
  )
}
