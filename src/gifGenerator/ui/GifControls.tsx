import { useState, type ReactNode } from 'react'
import { getLocale } from '../../i18n/locale'
import { getGmMugColorVariant, PHOTO_STUDIO } from '../../photoStudio/config'
import { usePhotoStudioStore } from '../../photoStudio/store'
import { MeebitIdBar } from '../../photoStudio/ui/MeebitIdBar'
import { playSfx, unlockAudioIfNeeded } from '../../ui/sfx'
import { GIF_GENERATOR, getFrameCount } from '../config'
import { cancelGifExport, exportGif } from '../export/exportGif'
import { hasCaptionColor, isFlatCaption, type CaptionPosition, type CaptionStyle } from '../caption/drawCaption'
import { gifUi } from '../i18n'
import { getMotion, getMotionPreset, GIF_MOTIONS } from '../motion/motions'
import { isSameYaw, resetGifFraming, resetGifRotation, useGifStore } from '../store'

const LABEL = 'text-[0.6rem] font-bold uppercase tracking-[0.2em] text-white/50'
const MOTION_GROUPS = ['season', 'meebin', 'daily', 'action', 'dance'] as const
const CAPTION_STYLES: CaptionStyle[] = ['pop', 'backdrop', 'pixel', 'text']
const CAPTION_POSITIONS: CaptionPosition[] = ['top', 'bottom']

function Section({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="flex min-h-5 items-center justify-between gap-2">
        <p className={LABEL}>{label}</p>
        {aside}
      </div>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`rounded-full px-3 py-1.5 text-[0.68rem] font-bold transition ${
        active ? 'bg-[#8eb4e8] text-[#101820]' : 'bg-white/10 text-white/80 hover:bg-white/15'
      }`}
      onClick={() => {
        playSfx('uiClick')
        onClick()
      }}
    >
      {children}
    </button>
  )
}

function Swatch({
  label,
  background,
  active,
  onClick,
}: {
  label: string
  background: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`h-8 w-8 shrink-0 rounded-full border-2 transition ${active ? 'scale-110 border-white' : 'border-white/20'}`}
      style={{ background }}
      onClick={() => {
        playSfx('uiClick')
        onClick()
      }}
    />
  )
}

function Slider({
  label,
  value,
  onChange,
  ...range
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
}) {
  return (
    <input
      type="range"
      aria-label={label}
      {...range}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className="w-full accent-[#8eb4e8]"
    />
  )
}

function ResetButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="rounded-full border border-white/20 px-2.5 py-0.5 text-[0.6rem] font-bold text-white/70"
      onClick={() => {
        playSfx('uiClick')
        onClick()
      }}
    >
      {label}
    </button>
  )
}

export function GifControls({ ready }: { ready: boolean }) {
  const t = gifUi()
  const locale = getLocale()
  const gif = useGifStore()
  const studio = usePhotoStudioStore()
  const set = useGifStore.setState
  const busy = gif.progress !== null
  const { seconds } = getMotion(gif.motionId)
  const frames = getFrameCount(seconds, gif.speed, gif.fps)
  const { zoom, height, yaw } = getMotionPreset(gif.motionId).stage
  const rotated = !isSameYaw(studio.rotYaw, yaw)
  const reframed = studio.customZoom !== zoom || studio.customHeight !== height

  return (
    <aside className="contents h-full min-h-0 w-full flex-col border-white/10 bg-[#0c121a]/95 lg:flex lg:w-[22rem] lg:shrink-0 lg:border-r xl:w-[24rem] phone-land:flex phone-land:border-r">
      {/* 書き出し中は設定を変えられないようにする（途中で変わると GIF がつながらない） */}
      <fieldset disabled={busy} className="contents">
        <MeebitIdBar
          onEntrance={() => window.location.assign(locale === 'ja' ? '/jp/photo-booth' : '/photo-booth')}
        />
        <div
          className={`order-2 min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 transition-opacity phone-land:space-y-3 phone-land:px-3 phone-land:py-2 ${busy ? 'opacity-40' : ''}`}
        >
          <Section label={t.motion}>
            <div className="space-y-2.5">
              {MOTION_GROUPS.map((group) => (
                <div key={group}>
                  <p className="mb-1 text-[0.62rem] text-white/40">{t.groups[group]}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {GIF_MOTIONS.filter((motion) => motion.group === group).map((motion) => (
                      <Chip
                        key={motion.id}
                        active={gif.motionId === motion.id}
                        onClick={() => gif.selectMotion(motion.id)}
                      >
                        {motion.label[locale]}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {gif.motionId === 'gm' ? (
            <Section label={t.mug}>
              <div className="flex gap-1.5">
                {PHOTO_STUDIO.gmMug.colorVariants.map((variant) => (
                  <Swatch
                    key={variant.id}
                    label={getGmMugColorVariant(variant.id).label[locale]}
                    background={variant.swatch}
                    active={studio.gmMugColorId === variant.id}
                    onClick={() => studio.setGmMugColorId(variant.id)}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          {gif.motionId === 'newYear' ? (
            <Section label={t.yearColor}>
              <div className="flex gap-1.5">
                {GIF_GENERATOR.yearColors.map(({ id, color, label }) => (
                  <Swatch
                    key={id}
                    label={label[locale]}
                    background={color}
                    active={gif.yearColor === color}
                    onClick={() => set({ yearColor: color })}
                  />
                ))}
              </div>
            </Section>
          ) : null}

          <Section
            label={t.speed}
            aside={<span className="font-mono text-[0.68rem] text-white/60">×{gif.speed.toFixed(2)}</span>}
          >
            <Slider label={t.speed} {...GIF_GENERATOR.speed} value={gif.speed} onChange={(speed) => set({ speed })} />
          </Section>

          <Section label={t.caption}>
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label={t.caption}
                value={gif.caption}
                maxLength={GIF_GENERATOR.captionMaxLength}
                placeholder={t.captionPlaceholder}
                onChange={(event) => set({ caption: event.target.value })}
                className="w-full min-w-0 rounded-lg border border-white/20 bg-black/40 px-3 py-2 text-base text-white outline-none placeholder:text-white/30 focus:border-[#8eb4e8]"
              />
              <button
                type="button"
                disabled={!gif.caption}
                className="shrink-0 rounded-full border border-[#8eb4e8]/50 px-4 py-2 text-xs font-bold text-[#c5d8f2] disabled:opacity-35"
                onClick={() => {
                  playSfx('uiClick')
                  set({ caption: '' })
                }}
              >
                {t.clearCaption}
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {GIF_GENERATOR.captionPresets.map((text) => (
                <Chip
                  key={text}
                  active={gif.caption === text}
                  onClick={() => set({ caption: gif.caption === text ? '' : text })}
                >
                  {text}
                </Chip>
              ))}
            </div>
            {gif.caption.trim() ? (
              <div className="mt-2 space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {CAPTION_STYLES.map((id) => (
                    <Chip key={id} active={gif.captionStyle === id} onClick={() => set({ captionStyle: id })}>
                      {t.captionStyle[id]}
                    </Chip>
                  ))}
                </div>
                {isFlatCaption(gif.captionStyle) ? (
                  <div className="flex gap-1.5">
                    {CAPTION_POSITIONS.map((id) => (
                      <Chip key={id} active={gif.captionPosition === id} onClick={() => set({ captionPosition: id })}>
                        {t.captionPosition[id]}
                      </Chip>
                    ))}
                  </div>
                ) : null}
                {hasCaptionColor(gif.captionStyle) ? (
                  <div className="flex gap-1.5" role="group" aria-label={t.captionColor}>
                    {GIF_GENERATOR.captionColors.map(({ id, color, label }) => (
                      <Swatch
                        key={id}
                        label={label[locale]}
                        background={color}
                        active={gif.captionColor === color}
                        onClick={() => set({ captionColor: color })}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </Section>

          <Section label={t.background}>
            <div className="flex flex-wrap items-center gap-1.5">
              <Swatch
                label={t.transparent}
                background="repeating-conic-gradient(#fff 0 25%, #b9c0c9 0 50%) 50% / 12px 12px"
                active={gif.transparent}
                onClick={() => set({ transparent: true })}
              />
              {PHOTO_STUDIO.backgrounds.map((bg) => (
                <Swatch
                  key={bg.id}
                  label={bg.label[locale]}
                  background={bg.color}
                  active={!gif.transparent && studio.backgroundId === bg.id}
                  onClick={() => {
                    set({ transparent: false })
                    studio.setBackgroundId(bg.id)
                  }}
                />
              ))}
            </div>
          </Section>

          <Section
            label={t.framing}
            aside={reframed ? <ResetButton label={t.resetFraming} onClick={resetGifFraming} /> : null}
          >
            <div className="space-y-1.5 text-[0.65rem] text-white/50">
              <p>{t.zoom}</p>
              <Slider
                label={t.zoom}
                min={PHOTO_STUDIO.customFraming.zoomMin}
                max={PHOTO_STUDIO.customFraming.zoomMax}
                step={0.01}
                value={studio.customZoom}
                onChange={studio.setCustomZoom}
              />
              <p>{t.height}</p>
              <Slider
                label={t.height}
                min={PHOTO_STUDIO.customFraming.heightMin}
                max={PHOTO_STUDIO.customFraming.heightMax}
                step={0.01}
                value={studio.customHeight}
                onChange={studio.setCustomHeight}
              />
            </div>
          </Section>

          <Section
            label={t.camera}
            aside={rotated ? <ResetButton label={t.resetRotation} onClick={resetGifRotation} /> : null}
          >
            <div className="flex flex-wrap gap-1.5">
              {PHOTO_STUDIO.cameraAngles.map((angle) => (
                <Chip
                  key={angle.id}
                  active={studio.cameraAngleId === angle.id}
                  onClick={() => studio.setCameraAngleId(angle.id)}
                >
                  {angle.label[locale]}
                </Chip>
              ))}
            </div>
          </Section>

          <Section label={t.brightness}>
            <Slider
              label={t.brightness}
              min={PHOTO_STUDIO.lighting.exposureMin}
              max={PHOTO_STUDIO.lighting.exposureMax}
              step={0.01}
              value={studio.brightness}
              onChange={studio.setBrightness}
            />
          </Section>

          <Section label={t.output}>
            <div className="flex flex-wrap gap-1.5">
              {GIF_GENERATOR.sizes.map((size) => (
                <Chip key={size} active={gif.size === size} onClick={() => set({ size })}>
                  {size}px
                </Chip>
              ))}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {GIF_GENERATOR.frameRates.map((fps) => (
                <Chip key={fps} active={gif.fps === fps} onClick={() => set({ fps })}>
                  {t.smoothness[fps]}
                </Chip>
              ))}
            </div>
          </Section>
        </div>
      </fieldset>

      <div className="order-3 shrink-0 space-y-1.5 border-t border-white/10 px-4 py-3 phone-land:px-3 phone-land:py-2">
        {busy ? (
          <button
            type="button"
            className="relative w-full overflow-hidden rounded-full border border-[#8eb4e8]/50 px-5 py-2.5 text-xs font-black tracking-wider text-white"
            onClick={cancelGifExport}
          >
            <span
              className="absolute inset-y-0 left-0 bg-[#8eb4e8]/35"
              style={{ width: `${(gif.progress ?? 0) * 100}%` }}
            />
            <span className="relative">
              {t.generating} {Math.round((gif.progress ?? 0) * 100)}% · {t.cancel}
            </span>
          </button>
        ) : (
          <button
            type="button"
            disabled={!ready}
            className="w-full rounded-full bg-[#8eb4e8] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-[#101820] transition hover:brightness-110 disabled:opacity-40"
            onClick={() => {
              playSfx('uiClick')
              void exportGif()
            }}
          >
            {t.generate}
          </button>
        )}
        <p className={`text-center text-[0.65rem] ${gif.failed ? 'text-[#ffb4a8]' : 'text-white/45'}`} role="status">
          {gif.failed ? t.failed : t.loopInfo((frames / gif.fps).toFixed(1), frames)}
        </p>
      </div>
    </aside>
  )
}
