import { useEffect, useRef, useState } from 'react'
import { FolderPlus, Search, GripVertical, Loader2, Music2, Shuffle, Trash2, X, TvMinimalPlay } from 'lucide-react'
import {
  addLocalFiles,
  addYoutube,
  clearLibrary,
  findNextTrack,
  hasUpcoming,
  loadTrack,
  moveTracks,
  removeTrack,
  shufflePlaylist,
  useDjStore,
} from '../store'
import { youtubeThumb } from '../engine/sources'
import { formatTime, useDjCopy } from '../i18n'
import { DECK_IDS, type DeckId, type Track } from '../types'
import { DECK_ACCENT, TRACK_DRAG_TYPE } from './waveforms'
import { AddToDeckButton, DeckMark } from './deckMarks'
import { useDragAutoScroll } from './useDragAutoScroll'

/** 検索用に文字をそろえる（全角英数→半角、大文字→小文字） */
function normalizeSearch(text: string) {
  return text.normalize('NFKC').toLowerCase()
}

function TrackArt({ track }: { track: Track }) {
  if (track.source === 'youtube' && track.videoId) {
    return <img src={youtubeThumb(track.videoId)} alt="" loading="lazy" className="h-8 w-14 shrink-0 rounded object-cover" />
  }
  return (
    <div className="flex h-8 w-14 shrink-0 items-center justify-center rounded bg-gradient-to-br from-[#262b36] to-[#171a21] text-white/30">
      <Music2 size={14} />
    </div>
  )
}

function YoutubeForm() {
  const t = useDjCopy()
  const [value, setValue] = useState('')
  const importState = useDjStore((s) => s.youtubeImport)
  const loading = importState.status === 'loading'

  return (
    <form
      className="flex min-w-0 flex-1 items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!value.trim() || loading) return
        // 追加したら URL 欄からフォーカスを外す（残っていると、Shift などのキーで Chrome がこの欄まで画面をスクロールする）
        ;(document.activeElement as HTMLElement | null)?.blur()
        void addYoutube(value).then(() => {
          if (useDjStore.getState().youtubeImport.status !== 'error') setValue('')
        })
      }}
    >
      <div className="relative min-w-0 flex-1">
        <TvMinimalPlay size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#ff4d4d]" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={t.youtubePlaceholder}
          className="h-9 w-full rounded-md border border-white/10 bg-black/30 pl-8 pr-2 text-sm text-white placeholder:text-white/30 outline-none focus:border-white/30"
        />
      </div>
      <button
        type="submit"
        disabled={loading || !value.trim()}
        className="flex h-9 items-center gap-1.5 rounded-md bg-white/10 px-3 text-xs font-bold text-white transition-transform duration-100 hover:bg-white/15 active:scale-95 disabled:opacity-40"
      >
        {loading ? <Loader2 size={14} className="animate-spin" /> : null}
        {loading ? t.youtubeLoading : t.youtubeAdd}
      </button>
      {importState.status === 'error' ? (
        <span className="hidden text-xs text-[#ff7a8a] lg:inline">
          {importState.message === 'invalid' ? t.youtubeInvalid : t.youtubePlaylistError}
        </span>
      ) : null}
    </form>
  )
}

export function Library() {
  const t = useDjCopy()
  const allTracks = useDjStore((s) => s.tracks)
  // プレイリストから削除済みで、A・B のリストにだけ残っている曲は表示しない
  const libraryTracks = allTracks.filter((track) => track.inLibrary !== false)
  // 文字検索（曲名・アーティスト・ファイル名。全角半角・大文字小文字は区別しない）
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean)
  const tracks = terms.length
    ? libraryTracks.filter((track) => {
        const haystack = normalizeSearch(`${track.title} ${track.artist} ${track.fileName ?? ''}`)
        return terms.every((term) => haystack.includes(term))
      })
    : libraryTracks
  const filtering = terms.length > 0
  const numberOf = new Map(libraryTracks.map((track, i) => [track.id, i + 1]))
  const decks = useDjStore((s) => s.decks)
  const automix = useDjStore((s) => s.automix)
  const queues = useDjStore((s) => s.queues)
  const queueCurrent = useDjStore((s) => s.queueCurrent)
  const fileInput = useRef<HTMLInputElement>(null)
  const autoScroll = useDragAutoScroll<HTMLOListElement>()
  const [dragIds, setDragIds] = useState<string[] | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  // 複数選択（プレイリスト順で扱う）
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const anchorId = useRef<string | null>(null)
  const selectedSet = new Set(selectedIds)
  const selection = tracks.filter((track) => selectedSet.has(track.id)).map((track) => track.id)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedIds([])
      // 「/」で検索欄へ（入力中は除く）
      const el = document.activeElement as HTMLElement | null
      const typing = el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      if (e.key === '/' && !typing) {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onRowClick = (e: React.MouseEvent, id: string, index: number) => {
    if ((e.target as HTMLElement).closest('button')) return
    if (e.shiftKey && anchorId.current) {
      const from = tracks.findIndex((track) => track.id === anchorId.current)
      if (from >= 0) {
        const [a, b] = from < index ? [from, index] : [index, from]
        setSelectedIds(tracks.slice(a, b + 1).map((track) => track.id))
        return
      }
    }
    anchorId.current = id
    if (e.metaKey || e.ctrlKey) {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
    } else {
      setSelectedIds((prev) => (prev.length === 1 && prev[0] === id ? [] : [id]))
    }
  }

  const deckOf = (id: string) => DECK_IDS.find((deck) => decks[deck].trackId === id) ?? null
  const liveDeck = DECK_IDS.find((deck) => decks[deck].playing) ?? null
  // オートミックスで次に流れる曲（各デッキのキューが空のときだけプレイリストから選ばれる）
  const nextId =
    automix && !hasUpcoming(queues.A, queueCurrent.A) && !hasUpcoming(queues.B, queueCurrent.B)
      ? findNextTrack(liveDeck ? decks[liveDeck].trackId : null)?.id ?? null
      : null

  const missingCount = allTracks.filter((track) => track.status === 'missing').length

  const freeDeck = (): DeckId => {
    if (!decks.A.playing && !decks.B.playing) return decks.A.trackId && !decks.B.trackId ? 'B' : 'A'
    return decks.A.playing ? 'B' : 'A'
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-white/5 bg-[#12151c]" aria-label={t.playlist}>
      <div className="flex flex-wrap items-center gap-2 border-b border-white/5 p-3">
        <div className="mr-1 flex items-baseline gap-2">
          <h2 className="text-sm font-black tracking-wide text-white">{t.playlist}</h2>
          <span className="text-xs text-white/40">
            {filtering ? `${tracks.length} / ${t.tracks(libraryTracks.length)}` : t.tracks(libraryTracks.length)}
          </span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.opus,.aiff"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addLocalFiles(Array.from(e.target.files))
            e.target.value = ''
          }}
        />
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="flex h-9 items-center gap-1.5 rounded-md bg-white px-3 text-xs font-bold text-black transition-transform duration-100 hover:bg-white/90 active:scale-95"
        >
          <FolderPlus size={15} />
          {t.addFiles}
        </button>
        <YoutubeForm />
        <div className="flex items-center gap-1">
          {[
            { icon: <Shuffle size={14} />, label: t.shuffle, onClick: shufflePlaylist },
            {
              icon: <Trash2 size={14} />,
              label: t.clear,
              onClick: () => {
                if (window.confirm(t.clearConfirm)) clearLibrary()
              },
            },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              title={b.label}
              aria-label={b.label}
              disabled={!libraryTracks.length}
              onClick={b.onClick}
              className="flex h-9 w-9 items-center justify-center rounded-md bg-white/5 text-white/60 transition-transform duration-100 hover:bg-white/10 active:scale-90 disabled:opacity-30"
            >
              {b.icon}
            </button>
          ))}
        </div>
      </div>

      {missingCount ? (
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="border-b border-white/5 bg-[#ffb547]/10 px-4 py-2 text-left text-xs text-[#ffb547] hover:bg-[#ffb547]/15"
        >
          {t.missingHint(missingCount)}
        </button>
      ) : null}

      {selection.length > 1 ? (
        <div className="flex items-center gap-2 border-b border-white/5 bg-white/[0.03] px-4 py-1.5 text-xs">
          <span className="font-bold text-white/80">{t.selectedCount(selection.length)}</span>
          {DECK_IDS.map((deck) => (
            <AddToDeckButton key={deck} deck={deck} trackIds={selection} label={t.addToDeck(deck)} />
          ))}
          <button
            type="button"
            onClick={() => setSelectedIds([])}
            className="ml-auto text-white/40 hover:text-white/70"
          >
            {t.clearSelection}
          </button>
        </div>
      ) : null}

      {libraryTracks.length ? (
        <div className="flex items-center gap-3 border-b border-white/5 px-3 py-1.5">
          <div className="relative w-64 max-w-full">
            <Search size={13} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-white/35" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setQuery('')
                  e.currentTarget.blur()
                }
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
              className="h-7 w-full rounded-md border border-white/10 bg-black/30 pl-7 pr-7 text-xs text-white placeholder:text-white/30 outline-none focus:border-white/30 [&::-webkit-search-cancel-button]:hidden"
            />
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery('')
                  searchRef.current?.focus()
                }}
                aria-label={t.clearSearch}
                title={t.clearSearch}
                className="absolute right-1 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-white/40 hover:bg-white/10 hover:text-white/80"
              >
                <X size={12} />
              </button>
            ) : null}
          </div>
          {selection.length <= 1 && libraryTracks.length > 1 ? (
            <p className="hidden truncate text-[10px] text-white/25 md:block">{t.selectHint}</p>
          ) : null}
        </div>
      ) : null}

      {libraryTracks.length > 0 && tracks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 p-8 text-center">
          <p className="text-sm font-bold text-white/60">{t.noMatches}</p>
          <p className="text-xs text-white/35">“{query.trim()}”</p>
        </div>
      ) : tracks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
          <Music2 size={28} className="text-white/20" />
          <p className="text-sm font-bold text-white/70">{t.emptyLibrary}</p>
          <p className="max-w-md text-xs leading-relaxed text-white/40">{t.emptyLibrarySub}</p>
        </div>
      ) : (
        <ol
          ref={autoScroll.ref}
          className="min-h-0 flex-1 overflow-y-auto p-1.5"
          onDragOver={(e) => {
            if (!dragIds) return
            e.preventDefault()
            // 並べ替えのドラッグ中、上下の端へ寄せると自動でスクロール
            autoScroll.onDragOver(e)
          }}
          onDragLeave={autoScroll.onDragLeave}
          onDrop={(e) => {
            autoScroll.stop()
            if (!dragIds) return
            e.preventDefault()
            e.stopPropagation()
            // 検索で絞り込み中に末尾へ落としたら、絞り込み結果の最後の曲の直後へ（全体の末尾ではなく）
            const target = dropIndex ?? tracks.length
            let beforeId = tracks[target]?.id ?? null
            if (!beforeId && filtering && tracks.length) {
              const last = libraryTracks.findIndex((track) => track.id === tracks[tracks.length - 1].id)
              beforeId = libraryTracks[last + 1]?.id ?? null
            }
            moveTracks(dragIds, beforeId)
            setDragIds(null)
            setDropIndex(null)
          }}
        >
          {tracks.map((track, index) => {
            const onDeck = deckOf(track.id)
            const isNext = track.id === nextId
            const missing = track.status === 'missing'
            const selected = selectedSet.has(track.id)
            return (
              <li
                key={track.id}
                draggable
                onDragStart={(e) => {
                  // 選択中の行をつかんだら選択中の曲をまとめて運ぶ
                  const ids = selected && selection.length > 1 ? selection : [track.id]
                  setDragIds(ids)
                  e.dataTransfer.effectAllowed = 'copyMove'
                  e.dataTransfer.setData(TRACK_DRAG_TYPE, JSON.stringify(ids))
                  e.dataTransfer.setData('text/plain', track.title)
                  if (ids.length > 1) {
                    const ghost = document.createElement('div')
                    ghost.textContent = t.selectedCount(ids.length)
                    ghost.style.cssText =
                      'position:fixed;top:-100px;left:0;padding:6px 12px;border-radius:999px;background:#fff;color:#000;font:700 12px system-ui;'
                    document.body.appendChild(ghost)
                    e.dataTransfer.setDragImage(ghost, 10, 10)
                    window.setTimeout(() => ghost.remove(), 0)
                  }
                }}
                onDragEnd={() => {
                  autoScroll.stop()
                  setDragIds(null)
                  setDropIndex(null)
                }}
                onDragOver={(e) => {
                  if (!dragIds) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  setDropIndex(e.clientY < rect.top + rect.height / 2 ? index : index + 1)
                }}
                onClick={(e) => onRowClick(e, track.id, index)}
                onDoubleClick={() => {
                  if (missing) fileInput.current?.click()
                  else void loadTrack(freeDeck(), track.id)
                }}
                className={`group relative flex select-none items-center gap-3 rounded-md px-2 py-1.5 transition-[background-color,transform] duration-100 hover:bg-white/[0.04] active:scale-[0.995] active:bg-white/[0.07] ${
                  missing ? 'opacity-40' : ''
                } ${dragIds?.includes(track.id) ? 'opacity-30' : ''} ${selected ? 'ring-1 ring-inset ring-white/25' : ''}`}
                style={
                  selected
                    ? { background: 'rgba(255,255,255,0.08)' }
                    : onDeck
                      ? { background: `${DECK_ACCENT[onDeck]}14` }
                      : undefined
                }
              >
                {dropIndex === index && dragIds ? (
                  <div className="absolute inset-x-2 -top-px h-0.5 rounded bg-white/70" />
                ) : null}
                {dropIndex === index + 1 && index === tracks.length - 1 && dragIds ? (
                  <div className="absolute inset-x-2 -bottom-px h-0.5 rounded bg-white/70" />
                ) : null}
                <GripVertical size={14} className="shrink-0 cursor-grab text-white/20 group-hover:text-white/40" />
                <span className="w-5 shrink-0 text-right font-mono text-[11px] text-white/30">
                  {numberOf.get(track.id) ?? index + 1}
                </span>
                <TrackArt track={track} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white/90">{track.title}</span>
                    {onDeck ? <DeckMark deck={onDeck} spinning={decks[onDeck].playing} size={13} /> : null}
                    {missing ? (
                      <span className="shrink-0 rounded bg-[#ffb547]/15 px-1.5 py-px text-[9px] font-bold text-[#ffb547]">
                        {t.missing}
                      </span>
                    ) : null}
                    {isNext ? (
                      <span className="shrink-0 rounded bg-[#3ee69a]/20 px-1.5 py-px text-[9px] font-black text-[#3ee69a]">
                        {t.next}
                      </span>
                    ) : null}
                  </div>
                  <div className="truncate text-xs text-white/40">
                    {track.source === 'youtube' ? 'YouTube' : 'Local'}
                    {track.artist ? ` · ${track.artist}` : ''}
                  </div>
                </div>
                <div className="hidden w-14 shrink-0 text-right font-mono text-xs text-white/55 sm:block">
                  {track.status === 'analyzing' || track.status === 'pending' ? (
                    <Loader2 size={12} className="ml-auto animate-spin text-white/30" aria-label={t.analyzing} />
                  ) : track.bpm ? (
                    track.bpm.toFixed(track.bpm % 1 ? 1 : 0)
                  ) : (
                    '—'
                  )}
                </div>
                <div className="hidden w-12 shrink-0 text-right font-mono text-xs text-white/40 sm:block">
                  {track.duration ? formatTime(track.duration) : '—'}
                </div>
                <div className="flex shrink-0 gap-1">
                  {DECK_IDS.map((deck) => (
                    <AddToDeckButton key={deck} deck={deck} trackIds={[track.id]} label={t.addToDeck(deck)} />
                  ))}
                  <button
                    type="button"
                    title={t.remove}
                    aria-label={t.remove}
                    onClick={() => removeTrack(track.id)}
                    className="flex h-7 w-7 items-center justify-center rounded text-white/30 hover:bg-white/10 hover:text-white/70 disabled:opacity-20"
                  >
                    <X size={14} />
                  </button>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
