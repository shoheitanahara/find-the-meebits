import { useEffect, useState } from 'react'
import {
  resolveMeebitTraitVisual,
  type MeebitTraitVisual,
} from '../data/meebitTraitRenders'
import { getTintedTraitIcon, type TraitTint } from './traitIconTint'

type TraitQuestVisualProps = {
  traitType: string
  traitValue: string
  /** 色つきお題（例: Shirt Color / Red）。アイコンをその色・柄に塗り替える */
  colorType?: string | null
  colorValue?: string | null
  sizeClassName?: string
  className?: string
}

/** Trait swatch / render for /v2 quest HUD. */
export function TraitQuestVisual({
  traitType,
  traitValue,
  colorType,
  colorValue,
  sizeClassName = 'h-28 w-28',
  className = '',
}: TraitQuestVisualProps) {
  const [visual, setVisual] = useState<MeebitTraitVisual | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const base = await resolveMeebitTraitVisual(traitType, traitValue)
      if (cancelled) return
      if (base?.kind !== 'image' || !colorType || !colorValue) {
        setVisual(base)
        return
      }
      // 色や柄のアイコンを先に出さず、塗り替え後をそのまま出す
      const colorVisual = await resolveMeebitTraitVisual(colorType, colorValue)
      const tint: TraitTint | null =
        colorVisual?.kind === 'color'
          ? { kind: 'color', hex: colorVisual.hex }
          : colorVisual?.kind === 'image'
            ? { kind: 'pattern', path: colorVisual.path }
            : null
      const tinted = tint
        ? await getTintedTraitIcon(base.path, tint, colorType === 'Hair Color' ? 'hair' : 'part')
        : null
      if (!cancelled) setVisual(tinted ? { kind: 'image', path: tinted } : base)
    })()
    return () => {
      cancelled = true
    }
  }, [traitType, traitValue, colorType, colorValue])

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-black/10 bg-white ${sizeClassName} ${className}`}
      aria-hidden
    >
      {visual?.kind === 'image' ? (
        <img
          alt=""
          className="h-full w-full object-contain p-1"
          src={visual.path}
          draggable={false}
        />
      ) : visual?.kind === 'color' ? (
        <div className="h-full w-full" style={{ backgroundColor: visual.hex }} />
      ) : (
        <div className="flex h-full w-full items-center justify-center px-2 text-center text-[0.65rem] font-bold leading-tight text-neutral-500">
          {traitValue}
        </div>
      )}
    </div>
  )
}
