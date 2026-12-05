import { useEffect, useRef, useState } from 'react'
import { Disc3, GripVertical, Pause, Play, Repeat1, SkipBack, Trash2, Upload, X } from 'lucide-react'
import {
  clearQueue,
  addLocalFiles,
  insertIntoQueue,
  enqueueMany,
  getDeckPosition,
  jumpToStart,
  moveQueueItem,
  pressCue,
  registerYoutubeContainer,
  removeFromQueue,
  setPitch,
  setPitchRange,
  switchToQueueItem,
  togglePlay,
  transferQueueItem,
  otherDeck,
  toggleRepeat,
  useDjStore,
} from '../store'
import { youtubeThumb } from '../engine/sources'
import { formatTime, useDjCopy } from '../i18n'
import type { DeckId } from '../types'
import { Fader } from './controls'
import { DeckMark } from './deckMarks'
import { JogWheel } from './JogWheel'
import { useDragAutoScroll } from './useDragAutoScroll'
import { DECK_ACCENT, OverviewWaveform, readDraggedTrackIds, TRACK_DRAG_TYPE } from './waveforms'

const QUEUE_DRAG_TYPE = 'application/x-meebits-dj-queue'
/** どのデッキのリストから持ってきたか（dragover 中は中身を読めないので、種類名で区別する） */
const queueFromType = (deck: DeckId) => `application/x-meebits-dj-queue-from-${deck.toLowerCase()}`

/** もう一方のデッキの NEXT リストからのドラッグか */
function isTransferDrag(e: React.DragEvent, deck: DeckId) {
  return e.dataTransfer.types.includes(queueFromType(otherDeck(deck)))
}

function useDeckClock(deck: DeckId) {
  const [pos, setPos] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setPos(getDeckPosition(deck)), 100)
    return () => window.clearInterval(id)
  }, [deck])
  return pos
}

/** 小さなサムネイル枠。YouTube の iframe もここに差し込む */
function Artwork({ deck }: { deck: DeckId }) {
  const trackId = useDjStore((s) => s.decks[deck].trackId)
  const track = useDjStore((s) => s.tracks.find((t) => t.id === trackId) ?? null)
  const ytRef = useRef<HTMLDivElement>(null)
  const isYoutube = track?.source === 'youtube'

  useEffect(() => {
    registerYoutubeContainer(deck, ytRef.current)
    return () => registerYoutubeContainer(deck, null)
  }, [deck])

  const accent = DECK_ACCENT[deck]
  return (
    <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-md bg-black/50 ring-1 ring-white/5">
      {track && isYoutube && track.videoId ? (
        <img src={youtubeThumb(track.videoId)} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
      {/* iframe は React 管理外の子要素として入る。ローカル再生中は隠す */}
      <div
        ref={ytRef}
        className={`absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full ${isYoutube ? '' : 'invisible'}`}
      />
      {track && !isYoutube ? (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1117]">
          <div
            className="h-10 w-10 rounded-full border-[3px] border-black/60 shadow-lg"
            style={{
              background: `conic-gradient(from 0deg, ${accent}, #222 40%, ${accent} 70%, #222)`,
            }}
          />
        </div>
      ) : null}
      {!track ? (
        <div className="absolute inset-0 flex items-center justify-center text-2xl font-black text-white/5">{deck}</div>
      ) : null}
    </div>
  )
}

/** 値が変わってからしばらく true を返す（キューに入った瞬間の演出用） */
function usePulseFlash(pulse: number, ms = 500) {
  const [flashing, setFlashing] = useState(false)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setFlashing(true)
    const id = window.setTimeout(() => setFlashing(false), ms)
    return () => window.clearTimeout(id)
  }, [pulse, ms])
  return flashing
}

/** プレイリストの曲・PC の音源ファイルのドラッグか（リスト内の並べ替えではない） */
function isExternalDrag(e: React.DragEvent) {
  const types = e.dataTransfer.types
  return types.includes(TRACK_DRAG_TYPE) || types.includes('Files')
}

function DeckQueue({ deck, onExternalDrop }: { deck: DeckId; onExternalDrop?: () => void }) {
  const t = useDjCopy()
  const queue = useDjStore((s) => s.queues[deck])
  const tracks = useDjStore((s) => s.tracks)
  const playing = useDjStore((s) => s.decks[deck].playing)
  const [dragKey, setDragKey] = useState<string | null>(null)
  // プレイリストの曲や音源ファイルを、リストの上でドラッグしている（ドロップした位置に差し込む）
  const [incoming, setIncoming] = useState(false)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const accent = DECK_ACCENT[deck]
  const pulse = useDjStore((s) => s.deckPulse[deck])
  const flashing = usePulseFlash(pulse)
  const currentKey = useDjStore((s) => s.queueCurrent[deck])
  const currentIndex = queue.findIndex((q) => q.key === currentKey)
  // 並べ替えのドラッグ中、枠の上下の端へ寄せると自動でスクロール
  const autoScroll = useDragAutoScroll<HTMLOListElement>()
  const listRef = autoScroll.ref

  /** その曲をデッキに読み込む。再生中なら切り替えてそのまま再生を続ける */
  const loadNow = (key: string) => switchToQueueItem(deck, key)

  // 今の曲が変わったら、その行が見えるところまでスクロール
  useEffect(() => {
    if (!currentKey) return
    const row = listRef.current?.querySelector<HTMLElement>(`[data-key="${currentKey}"]`)
    const list = listRef.current
    if (!row || !list) return
    // scrollIntoView はページ全体までスクロールしてしまうので、NEXT の枠の中だけを動かす
    const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop
    const bottom = top + row.offsetHeight
    if (top < list.scrollTop) list.scrollTo({ top, behavior: 'smooth' })
    else if (bottom > list.scrollTop + list.clientHeight)
      list.scrollTo({ top: bottom - list.clientHeight, behavior: 'smooth' })
  }, [currentKey])

  return (
    <div
      className="flex min-h-0 flex-1 flex-col rounded-lg bg-black/25 ring-1 ring-white/5 transition-shadow duration-300"
      // キューに入った瞬間だけ枠がデッキの色で光る（ring の box-shadow を上書き）
      style={flashing ? { boxShadow: `inset 0 0 0 1px ${accent}, 0 0 18px ${accent}33` } : undefined}
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <span className="text-[10px] font-black tracking-[0.16em]" style={{ color: accent }}>
          {t.queue}
        </span>
        <span
          key={pulse}
          className="inline-block font-mono text-[10px] animate-[dj-pop_0.35s_ease-out]"
          style={{ color: flashing ? accent : 'rgba(255,255,255,0.35)' }}
        >
          {currentIndex >= 0 ? `${currentIndex + 1} / ${queue.length}` : queue.length}
        </span>
        <button
          type="button"
          disabled={!queue.length}
          onClick={() => clearQueue(deck)}
          title={t.clearQueue}
          aria-label={t.clearQueue}
          className="ml-auto flex h-6 w-6 items-center justify-center rounded text-white/35 hover:bg-white/10 hover:text-white/70 disabled:opacity-0"
        >
          <Trash2 size={12} />
        </button>
      </div>
      {queue.length === 0 ? (
        <p className="px-3 pb-3 pt-1 text-[11px] leading-snug text-white/30">{t.queueEmpty}</p>
      ) : (
        // 枠いっぱいまでリストを表示する（中身で枠が伸びないよう absolute で敷き詰める）
        <div className="relative min-h-[7.5rem] flex-1">
          <ol
            ref={listRef}
            className="absolute inset-0 overflow-y-auto px-1 pb-1"
            onDragOver={(e) => {
              const reorder = Boolean(dragKey) && e.dataTransfer.types.includes(QUEUE_DRAG_TYPE)
              const transfer = isTransferDrag(e, deck)
              const external = isExternalDrag(e) || transfer
              if (!reorder && !external) return
              e.preventDefault()
              if (external) {
                e.dataTransfer.dropEffect = transfer ? 'move' : 'copy'
                if (!incoming) setIncoming(true)
                // 行の外（リストの下の余白）なら末尾に差し込む
                if (e.target === e.currentTarget) setDropIndex(queue.length)
              }
              autoScroll.onDragOver(e)
            }}
            onDragLeave={(e) => {
              autoScroll.onDragLeave(e)
              if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return
              if (incoming) {
                setIncoming(false)
                setDropIndex(null)
              }
            }}
            onDrop={(e) => {
              autoScroll.stop()
              const at = dropIndex ?? queue.length
              if (isTransferDrag(e, deck)) {
                // もう一方のデッキのリストから、この位置へ移す
                e.preventDefault()
                e.stopPropagation()
                setIncoming(false)
                setDropIndex(null)
                onExternalDrop?.()
                const from = otherDeck(deck)
                transferQueueItem(from, e.dataTransfer.getData(queueFromType(from)), deck, at)
                return
              }
              if (isExternalDrag(e)) {
                // デッキ全体のドロップ（末尾に追加）には渡さず、この位置に差し込む
                e.preventDefault()
                e.stopPropagation()
                setIncoming(false)
                setDropIndex(null)
                onExternalDrop?.()
                const ids = e.dataTransfer.types.includes(TRACK_DRAG_TYPE)
                  ? readDraggedTrackIds(e.dataTransfer.getData(TRACK_DRAG_TYPE))
                  : addLocalFiles(Array.from(e.dataTransfer.files))
                insertIntoQueue(deck, ids, at)
                return
              }
              if (!dragKey || !e.dataTransfer.types.includes(QUEUE_DRAG_TYPE)) return
              e.preventDefault()
              e.stopPropagation()
              moveQueueItem(deck, dragKey, at)
              setDragKey(null)
              setDropIndex(null)
            }}
          >
            {queue.map((item, index) => {
              const track = tracks.find((tr) => tr.id === item.trackId)
              if (!track) return null
              const current = item.key === currentKey
              return (
                <li
                  key={item.key}
                  data-key={item.key}
                  onDoubleClick={(e) => {
                    if ((e.target as HTMLElement).closest('button')) return
                    void loadNow(item.key)
                  }}
                  draggable
                  onDragStart={(e) => {
                    setDragKey(item.key)
                    e.dataTransfer.effectAllowed = 'move'
                    e.dataTransfer.setData(QUEUE_DRAG_TYPE, item.key)
                    e.dataTransfer.setData(queueFromType(deck), item.key)
                  }}
                  onDragEnd={() => {
                    autoScroll.stop()
                    setDragKey(null)
                    setDropIndex(null)
                  }}
                  onDragOver={(e) => {
                    if (!dragKey && !isExternalDrag(e) && !isTransferDrag(e, deck)) return
                    const rect = e.currentTarget.getBoundingClientRect()
                    setDropIndex(e.clientY < rect.top + rect.height / 2 ? index : index + 1)
                  }}
                  className={`group relative flex cursor-default select-none items-center gap-2 rounded px-1.5 py-1 hover:bg-white/[0.04] animate-[dj-slide-in_0.28s_ease-out] ${
                    dragKey === item.key ? 'opacity-30' : ''
                  }`}
                  // 再生中（読み込み中）の曲はデッキの色で示す
                  style={current ? { background: `${accent}1a`, boxShadow: `inset 2px 0 0 ${accent}` } : undefined}
                >
                  {(dragKey || incoming) && dropIndex === index ? (
                    <div
                      className="absolute inset-x-1 -top-px h-0.5 rounded"
                      style={{ background: incoming ? accent : 'rgba(255,255,255,0.7)' }}
                    />
                  ) : null}
                  {(dragKey || incoming) && dropIndex === index + 1 && index === queue.length - 1 ? (
                    <div
                      className="absolute inset-x-1 -bottom-px h-0.5 rounded"
                      style={{ background: incoming ? accent : 'rgba(255,255,255,0.7)' }}
                    />
                  ) : null}
                  <GripVertical size={12} className="shrink-0 cursor-grab text-white/20" />
                  <span
                    className="flex w-4 shrink-0 justify-end font-mono text-[10px]"
                    style={{ color: current ? accent : 'rgba(255,255,255,0.3)' }}
                  >
                    {current ? <DeckMark deck={deck} spinning={playing} size={12} showLetter={false} /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-xs font-semibold"
                      style={{ color: current ? '#fff' : 'rgba(255,255,255,0.85)' }}
                    >
                      {track.title}
                    </div>
                    {track.artist ? <div className="truncate text-[10px] text-white/35">{track.artist}</div> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void loadNow(item.key)}
                    title={t.loadNow}
                    aria-label={t.loadNow}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/40 hover:bg-white/10 hover:text-white disabled:opacity-0"
                  >
                    <Upload size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromQueue(deck, item.key)}
                    title={t.remove}
                    aria-label={t.remove}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-white/30 hover:bg-white/10 hover:text-white/70"
                  >
                    <X size={12} />
                  </button>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </div>
  )
}

export function DeckPanel({ deck }: { deck: DeckId }) {
  const t = useDjCopy()
  const d = useDjStore((s) => s.decks[deck])
  const track = useDjStore((s) => s.tracks.find((tr) => tr.id === d.trackId) ?? null)
  const pendingTrack = useDjStore((s) => s.tracks.find((tr) => tr.id === s.deckPending[deck]) ?? null)
  const pos = useDeckClock(deck)
  const accent = DECK_ACCENT[deck]
  const ready = Boolean(track && !d.loading && !d.error)
  const effBpm = d.bpm ? d.bpm * d.rate : null
  const pitchPct = (d.rate - 1) * 100
  const mirror = deck === 'B'
  const [dropActive, setDropActive] = useState(false)
  const deckFlash = usePulseFlash(useDjStore((s) => s.deckPulse[deck]))
  const dragDepth = useRef(0)

  // プレイリストの曲（複数可）と、PC から直接ドラッグした音源ファイルを受け付ける
  // もう一方のデッキの NEXT リストからのドラッグも受け付ける（移動）
  const isTrackDrag = (e: React.DragEvent) =>
    e.dataTransfer.types.includes(TRACK_DRAG_TYPE) || e.dataTransfer.types.includes('Files') || isTransferDrag(e, deck)

  return (
    <section
      className="relative flex min-w-0 flex-1 gap-3 rounded-xl border bg-[#12151c] p-3 transition-colors"
      style={{
        flexDirection: mirror ? 'row-reverse' : 'row',
        borderColor: dropActive || deckFlash ? accent : 'rgba(255,255,255,0.05)',
      }}
      aria-label={`Deck ${deck}`}
      onDragEnter={(e) => {
        if (!isTrackDrag(e)) return
        dragDepth.current += 1
        setDropActive(true)
      }}
      onDragLeave={(e) => {
        if (!isTrackDrag(e)) return
        dragDepth.current = Math.max(0, dragDepth.current - 1)
        if (dragDepth.current === 0) setDropActive(false)
      }}
      onDragOver={(e) => {
        if (!isTrackDrag(e)) return
        e.preventDefault()
        e.dataTransfer.dropEffect = isTransferDrag(e, deck) ? 'move' : 'copy'
      }}
      onDrop={(e) => {
        if (!isTrackDrag(e)) return
        e.preventDefault()
        // ページ全体のファイルドロップ（プレイリストへの追加だけ）には渡さない
        e.stopPropagation()
        dragDepth.current = 0
        setDropActive(false)
        if (isTransferDrag(e, deck)) {
          // もう一方のデッキのリストから、このデッキのリストの末尾へ移す
          const from = otherDeck(deck)
          transferQueueItem(from, e.dataTransfer.getData(queueFromType(from)), deck, Infinity)
          return
        }
        const ids = e.dataTransfer.types.includes(TRACK_DRAG_TYPE)
          ? readDraggedTrackIds(e.dataTransfer.getData(TRACK_DRAG_TYPE))
          : addLocalFiles(Array.from(e.dataTransfer.files))
        enqueueMany(deck, ids)
      }}
    >
      {/* ピッチ */}
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPitchRange(deck, d.pitchRange === 0.08 ? 0.16 : d.pitchRange === 0.16 ? 0.5 : 0.08)}
          className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-white/50 hover:bg-white/10"
          title="Pitch range"
        >
          ±{Math.round(d.pitchRange * 100)}
        </button>
        <Fader
          label={`${t.pitch} ${deck}`}
          orientation="vertical"
          invert
          length={200}
          min={1 - d.pitchRange}
          max={1 + d.pitchRange}
          value={d.rate}
          defaultValue={1}
          centerMark
          accent={accent}
          onChange={(v) => setPitch(deck, Math.abs(v - 1) < d.pitchRange * 0.03 ? 1 : v)}
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {/* タイトル + BPM */}
        <div className="flex items-start gap-3">
          <div
            className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-[box-shadow] duration-300"
            style={{
              borderColor: `${accent}55`,
              background: `radial-gradient(circle at 50% 50%, ${accent}26, transparent 70%)`,
              boxShadow: deckFlash ? `0 0 0 3px ${accent}40, 0 0 20px ${accent}66` : undefined,
            }}
            aria-hidden
          >
            <Disc3
              size={22}
              strokeWidth={1.5}
              style={{ color: accent }}
            />
            <span
              className="absolute -bottom-1 -right-1.5 rounded-sm bg-[#12151c] px-1 font-mono text-[10px] font-bold leading-[14px]"
              style={{ color: accent, boxShadow: `inset 0 0 0 1px ${accent}55` }}
            >
              {deck}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-white">
              {d.loading ? t.loading : d.error ? t.loadError : (track?.title ?? pendingTrack?.title ?? t.emptyDeck)}
            </div>
            <div className="truncate text-xs text-white/45">
              {!track && pendingTrack ? <span className="text-[#ffb547]">{t.deckMissing}</span> : null}
              {track?.artist || (track ? ' ' : '')}
              {track?.source === 'youtube' ? <span className="ml-2 text-white/25">{t.youtubeNote}</span> : null}
            </div>
          </div>
          <div className="text-right">
            <div
              className="font-mono text-lg font-bold leading-none tabular-nums"
              style={{ color: effBpm ? accent : '#ffffff40' }}
            >
              {effBpm ? effBpm.toFixed(1) : '---.-'}
            </div>
            <div className="mt-1 font-mono text-[10px] tabular-nums text-white/40">
              {pitchPct >= 0 ? '+' : ''}
              {pitchPct.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* ジョグ + サムネイル・時間・波形・トランスポート */}
        <div className="flex items-center gap-4">
          <JogWheel deck={deck} />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            {/* サムネイル + 時間 + 全体波形 */}
            <div className="flex items-center gap-3">
              <Artwork deck={deck} />
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <div className="flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-lg font-bold text-white">{formatTime(pos)}</span>
                  <span className="text-xs text-white/45">-{formatTime(Math.max(0, d.duration - pos))}</span>
                </div>
                <div className="h-10">
                  <OverviewWaveform deck={deck} />
                </div>
              </div>
            </div>
            {/* トランスポート */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!ready}
                onClick={() => jumpToStart(deck)}
                aria-label={t.toStart}
                title={t.toStart}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/15 text-white/60 transition hover:border-white/40 hover:text-white disabled:opacity-30"
              >
                <SkipBack size={16} fill="currentColor" />
              </button>
              <button
                type="button"
                disabled={!ready}
                onClick={() => pressCue(deck)}
                className="h-10 w-14 rounded-full border-2 border-[#ff8a3d]/70 text-xs font-black text-[#ff8a3d] transition hover:bg-[#ff8a3d]/10 disabled:opacity-30"
              >
                {t.cue}
              </button>
              <button
                type="button"
                disabled={!ready}
                onClick={() => togglePlay(deck)}
                aria-label={d.playing ? t.pause : t.play}
                className="flex h-10 w-14 items-center justify-center rounded-full border-2 transition disabled:opacity-30"
                style={{
                  borderColor: d.playing ? '#3ee69a' : '#3ee69a99',
                  background: d.playing ? '#3ee69a22' : 'transparent',
                  color: '#3ee69a',
                }}
              >
                {d.playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
              </button>
              <button
                type="button"
                onClick={() => toggleRepeat(deck)}
                aria-label={t.repeat}
                aria-pressed={d.repeat}
                title={t.repeat}
                className="flex h-10 w-10 items-center justify-center rounded-full border-2 transition"
                style={{
                  borderColor: d.repeat ? DECK_ACCENT[deck] : 'rgba(255,255,255,0.15)',
                  background: d.repeat ? `${DECK_ACCENT[deck]}22` : 'transparent',
                  color: d.repeat ? DECK_ACCENT[deck] : 'rgba(255,255,255,0.45)',
                }}
              >
                <Repeat1 size={16} />
              </button>
            </div>
          </div>
        </div>

        <DeckQueue
          deck={deck}
          onExternalDrop={() => {
            // リストの途中に差し込んだときは、デッキ全体のドロップ表示もここで消す
            dragDepth.current = 0
            setDropActive(false)
          }}
        />
      </div>

      {dropActive ? (
        <div
          className="pointer-events-none absolute inset-0 flex items-end justify-center rounded-xl pb-6"
          style={{ background: `${accent}14` }}
        >
          <span className="rounded-full px-3 py-1 text-xs font-black text-black" style={{ background: accent }}>
            {t.queueDrop(deck)}
          </span>
        </div>
      ) : null}
    </section>
  )
}
