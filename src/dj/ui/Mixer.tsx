import { useMemo } from 'react'
import { RotateCcw } from 'lucide-react'
import { getAudioGraph } from '../engine/audioGraph'
import {
  resetControls,
  setAutomix,
  setCrossfader,
  setEq,
  setFilter,
  setMaster,
  setMixSeconds,
  setTrim,
  setVolume,
  toggleKill,
  useDjStore,
} from '../store'
import { useDjCopy } from '../i18n'
import type { DeckId, EqBand } from '../types'
import { Fader, Knob, Meter } from './controls'
import { DECK_ACCENT } from './waveforms'

const BANDS: EqBand[] = ['high', 'mid', 'low']
const BAND_LABEL: Record<EqBand, string> = { high: 'HI', mid: 'MID', low: 'LOW' }

function Channel({ deck }: { deck: DeckId }) {
  const t = useDjCopy()
  const d = useDjStore((s) => s.decks[deck])
  const isYoutube = useDjStore((s) => s.tracks.find((tr) => tr.id === d.trackId)?.source === 'youtube')
  const meter = useMemo(() => getAudioGraph().channels[deck].meter, [deck])
  const accent = DECK_ACCENT[deck]

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="text-xs font-black" style={{ color: accent }}>
        {deck}
      </div>
      <Knob label={t.trim} value={d.trim} min={0} max={2} defaultValue={1} onChange={(v) => setTrim(deck, v)} size={30} />
      {BANDS.map((band) => (
        <Knob
          key={band}
          label={BAND_LABEL[band]}
          value={d.eq[band]}
          min={0}
          max={1}
          defaultValue={0.5}
          bipolar
          size={34}
          disabled={isYoutube}
          accent={d.kills[band] ? '#ff4d6d' : accent}
          onChange={(v) => setEq(deck, band, v)}
        >
          <button
            type="button"
            disabled={isYoutube}
            onClick={() => toggleKill(deck, band)}
            aria-label={`Kill ${BAND_LABEL[band]}`}
            className="h-2 w-2 rounded-full"
            style={{ background: d.kills[band] ? '#ff4d6d' : 'rgba(255,255,255,0.15)' }}
          />
        </Knob>
      ))}
      <Knob
        label={t.filter}
        value={d.filter}
        min={-1}
        max={1}
        defaultValue={0}
        bipolar
        size={34}
        disabled={isYoutube}
        accent="#a78bfa"
        onChange={(v) => setFilter(deck, v)}
      />
      <div className="mt-1 flex items-end gap-1.5">
        <Meter analyser={isYoutube ? null : meter} height={104} />
        <Fader
          label={`Volume ${deck}`}
          orientation="vertical"
          length={104}
          min={0}
          max={1}
          value={d.volume}
          accent={accent}
          onChange={(v) => setVolume(deck, v)}
        />
      </div>
    </div>
  )
}

export function Mixer() {
  const t = useDjCopy()
  const crossfader = useDjStore((s) => s.crossfader)
  const master = useDjStore((s) => s.master)
  const automix = useDjStore((s) => s.automix)
  const mixSeconds = useDjStore((s) => s.mixSeconds)
  const masterMeter = useMemo(() => getAudioGraph().masterMeter, [])

  return (
    <section
      className="flex shrink-0 flex-col items-center gap-2.5 rounded-xl border border-white/5 bg-[#161a22] px-4 py-3"
      aria-label="Mixer"
    >
      <div className="flex gap-5">
        <Channel deck="A" />
        <div className="flex flex-col items-center justify-between py-1">
          <Knob label={t.master} value={master} min={0} max={1} defaultValue={0.9} onChange={setMaster} size={34} />
          <Meter analyser={masterMeter} height={130} />
        </div>
        <Channel deck="B" />
      </div>

      <div className="flex w-full flex-col items-center gap-1">
        <div className="flex w-full justify-between px-1 text-[10px] font-black">
          <span style={{ color: DECK_ACCENT.A }}>A</span>
          <span style={{ color: DECK_ACCENT.B }}>B</span>
        </div>
        <Fader
          label="Crossfader"
          orientation="horizontal"
          length={220}
          min={0}
          max={1}
          value={crossfader}
          defaultValue={0.5}
          centerMark
          onChange={(v) => setCrossfader(Math.abs(v - 0.5) < 0.02 ? 0.5 : v)}
        />
      </div>

      <div className="flex w-full items-center gap-2">
        <button
          type="button"
          onClick={() => setAutomix(!automix)}
          title={t.automixHint}
          className="flex-1 rounded-md py-2 text-xs font-black tracking-[0.14em] transition"
          style={{
            background: automix ? '#3ee69a' : 'rgba(255,255,255,0.06)',
            color: automix ? '#000' : 'rgba(255,255,255,0.75)',
            boxShadow: automix ? '0 0 18px #3ee69a55' : undefined,
          }}
        >
          {t.automix}
        </button>
        <label className="flex items-center gap-1 text-[10px] font-bold text-white/45">
          {t.mixLength}
          <select
            value={mixSeconds}
            onChange={(e) => setMixSeconds(Number(e.target.value))}
            className="rounded bg-white/5 px-1 py-1 text-[11px] text-white/80 outline-none"
          >
            {[4, 8, 12, 16, 24, 32].map((s) => (
              <option key={s} value={s} className="bg-[#161a22]">
                {s}s
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            if (window.confirm(t.resetControlsConfirm)) resetControls()
          }}
          title={t.resetControls}
          aria-label={t.resetControls}
          className="flex h-8 w-8 items-center justify-center rounded-md bg-white/5 text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          <RotateCcw size={14} />
        </button>
      </div>
    </section>
  )
}
