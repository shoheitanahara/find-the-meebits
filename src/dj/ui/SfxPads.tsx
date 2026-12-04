import { useEffect, useRef, useState } from 'react'
import { Plus, Square } from 'lucide-react'
import { useDjCopy } from '../i18n'
import {
  assignSfxFile,
  DEFAULT_SFX_PADS,
  initSfx,
  playSfx,
  renameSfx,
  resetSfxPad,
  setSfxVolume,
  stopAllSfx,
  useSfxStore,
} from '../sfx'
import { Knob } from './controls'

export const SFX_ACCENT = '#c084fc'

const isAudioFile = (file: File) => file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name)

/** ヘッダー右上の効果音パッド（8 個）。押すと曲に重ねて鳴る */
export function SfxPads() {
  const t = useDjCopy()
  const pads = useSfxStore((s) => s.pads)
  const volume = useSfxStore((s) => s.volume)
  const anyPlaying = pads.some((p) => p.voices > 0)
  const [menu, setMenu] = useState<number | null>(null)
  const [dropOver, setDropOver] = useState<number | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const pickFor = useRef<number | null>(null)

  useEffect(() => {
    void initSfx()
  }, [])

  const choose = (index: number) => {
    pickFor.current = index
    fileInput.current?.click()
  }

  return (
    <section
      aria-label={t.sfx}
      className="flex shrink-0 flex-col gap-1.5 rounded-xl border border-white/5 bg-[#12151c] px-2.5 py-2 lg:w-[19rem]"
    >
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-black tracking-[0.16em]" style={{ color: SFX_ACCENT }}>
          {t.sfx}
        </span>
        <span className="truncate text-[9px] text-white/30">{t.sfxShortHint}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={stopAllSfx}
            disabled={!anyPlaying}
            aria-label={t.sfxStop}
            title={t.sfxStop}
            className="flex h-6 w-6 items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-25"
          >
            <Square size={10} fill="currentColor" />
          </button>
          <Knob
            label={t.sfxVolume}
            value={volume}
            min={0}
            max={1}
            defaultValue={0.8}
            onChange={setSfxVolume}
            accent={SFX_ACCENT}
            size={24}
            hideLabel
          />
        </div>
      </div>
      <div className="grid flex-1 grid-cols-4 gap-1.5" title={t.sfxHint}>
        {pads.map((pad, index) => {
          const active = pad.voices > 0
          return (
            <div key={index} className="relative min-w-0">
              <button
                type="button"
                aria-label={`${t.sfx} ${index + 1}${pad.name ? ` ${pad.name}` : ''}`}
                title={pad.ready ? `${pad.name || index + 1} — ${t.sfxHint}` : t.sfxEmpty}
                onPointerDown={(e) => {
                  if (e.button !== 0 || !pad.ready) return
                  playSfx(index)
                }}
                onClick={() => {
                  if (!pad.ready) choose(index)
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setMenu(menu === index ? null : index)
                }}
                onDragOver={(e) => {
                  if (!e.dataTransfer.types.includes('Files')) return
                  e.preventDefault()
                  e.stopPropagation()
                  e.dataTransfer.dropEffect = 'copy'
                  if (dropOver !== index) setDropOver(index)
                }}
                onDragLeave={() => setDropOver(null)}
                onDrop={(e) => {
                  if (!e.dataTransfer.types.includes('Files')) return
                  // ページ全体のドロップ（プレイリストへの追加）には渡さない
                  e.preventDefault()
                  e.stopPropagation()
                  setDropOver(null)
                  const file = Array.from(e.dataTransfer.files).find(isAudioFile)
                  if (file) void assignSfxFile(index, file)
                }}
                className={`flex h-full min-h-10 w-full select-none flex-col items-center justify-center rounded-md border px-1 leading-none transition active:scale-95 ${
                  pad.ready ? '' : 'border-dashed'
                }`}
                style={{
                  borderColor:
                    dropOver === index
                      ? SFX_ACCENT
                      : pad.ready
                        ? `${SFX_ACCENT}${active ? 'ff' : '55'}`
                        : 'rgba(255,255,255,0.15)',
                  background: active ? `${SFX_ACCENT}40` : pad.ready ? `${SFX_ACCENT}12` : 'transparent',
                  boxShadow: active ? `0 0 14px ${SFX_ACCENT}66` : undefined,
                  color: pad.ready ? '#fff' : 'rgba(255,255,255,0.3)',
                }}
              >
                <span className="font-mono text-[10px]" style={{ color: pad.ready ? SFX_ACCENT : undefined }}>
                  {index + 1}
                </span>
                {pad.ready ? (
                  <span className="mt-0.5 w-full truncate text-center text-[10px] font-semibold">
                    {pad.name || '—'}
                  </span>
                ) : (
                  <Plus size={10} className="mt-0.5" />
                )}
              </button>
              {menu === index ? (
                <PadMenu index={index} onClose={() => setMenu(null)} onChoose={() => choose(index)} />
              ) : null}
            </div>
          )
        })}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          const index = pickFor.current
          e.target.value = ''
          if (file && index !== null) void assignSfxFile(index, file)
        }}
      />
    </section>
  )
}

/** 右クリックで開く編集メニュー（名前・音源の差し替え・デフォルトに戻す） */
function PadMenu({ index, onClose, onChoose }: { index: number; onClose: () => void; onChoose: () => void }) {
  const t = useDjCopy()
  const pad = useSfxStore((s) => s.pads[index])
  const [name, setName] = useState(pad.name)
  const ref = useRef<HTMLDivElement>(null)
  const hasDefault = Boolean(DEFAULT_SFX_PADS[index]?.src)

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [onClose])

  const commit = () => {
    if (name !== pad.name) void renameSfx(index, name)
  }

  return (
    <div
      ref={ref}
      role="menu"
      className="absolute right-0 top-full z-50 mt-1 flex w-52 flex-col gap-1 rounded-lg border border-white/10 bg-[#171b24] p-2 shadow-2xl"
    >
      <label className="px-1 text-[10px] font-bold text-white/40">{t.sfxName}</label>
      <input
        autoFocus
        value={name}
        maxLength={24}
        placeholder={`${t.sfx} ${index + 1}`}
        onChange={(e) => setName(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit()
            onClose()
          }
        }}
        className="rounded bg-black/40 px-2 py-1 text-xs text-white outline-none ring-1 ring-white/10 focus:ring-white/30"
      />
      <button
        type="button"
        onClick={() => {
          commit()
          onChoose()
          onClose()
        }}
        className="rounded px-2 py-1.5 text-left text-xs text-white/80 hover:bg-white/10"
      >
        {t.sfxChoose}
      </button>
      {pad.custom || pad.name !== (DEFAULT_SFX_PADS[index]?.name ?? '') ? (
        <button
          type="button"
          onClick={() => {
            void resetSfxPad(index)
            onClose()
          }}
          className="rounded px-2 py-1.5 text-left text-xs text-[#ff8a8a] hover:bg-white/10"
        >
          {hasDefault ? t.sfxReset : t.sfxClear}
        </button>
      ) : null}
      <p className="px-1 pt-1 text-[10px] leading-snug text-white/30">{t.sfxDropHint}</p>
    </div>
  )
}
