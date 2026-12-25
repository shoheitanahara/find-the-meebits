import { getLocale } from '../../i18n/locale'
import { EIGHT_STREET, NIGHT_MOOD } from '../config'
import { eightStreetUi } from '../i18n'
import { useEightStreetStore } from '../store'
import { FogVeil } from './FogVeil'
import { StreetDressing } from './StreetDressing'
import {
  drawRulesPoster,
  drawStreetSign,
  rulesPosterPixelSize,
  usePosterTexture,
} from './posterTextures'

function SignPlate({
  position,
  rotationY = 0,
}: {
  position: [number, number, number]
  rotationY?: number
}) {
  const progress = useEightStreetStore((s) => s.progress)
  const locale = getLocale()
  const label = eightStreetUi().streetLabel(progress)
  const map = usePosterTexture(
    (ctx, w, h) => drawStreetSign(ctx, w, h, label, locale),
    640,
    280,
    [label, locale],
  )

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Weathered iron tray */}
      <mesh>
        <boxGeometry args={[2.55, 1.15, 0.12]} />
        <meshStandardMaterial color="#2a241c" roughness={0.88} metalness={0.18} />
      </mesh>
      {/* Thin brass rim */}
      <mesh position={[0, 0, 0.055]}>
        <boxGeometry args={[2.48, 1.08, 0.03]} />
        <meshStandardMaterial color="#8a7355" roughness={0.45} metalness={0.55} />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <boxGeometry args={[2.32, 0.94, 0.04]} />
        <meshStandardMaterial
          map={map}
          color="#ffffff"
          roughness={0.62}
          emissiveMap={map}
          emissive="#ffffff"
          emissiveIntensity={0.12}
        />
      </mesh>
    </group>
  )
}

/** Rules poster beside the street-number sign (locale-switched copy). */
function RulesPlate({
  position,
  rotationY = 0,
}: {
  position: [number, number, number]
  rotationY?: number
}) {
  const copy = eightStreetUi()
  const { width: texW, height: texH } = rulesPosterPixelSize(copy.wallRulesTitle, copy.wallRules)
  const map = usePosterTexture(
    (ctx, w, h) => drawRulesPoster(ctx, w, h, copy.wallRulesTitle, copy.wallRules),
    texW,
    texH,
    [copy.wallRulesTitle, ...copy.wallRules, texW, texH],
  )

  // World size from texture aspect — compact board, little empty foot.
  const faceW = 2.05
  const faceH = faceW * (texH / texW)
  const frameW = faceW + 0.12
  const frameH = faceH + 0.12

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh>
        <boxGeometry args={[frameW, frameH, 0.1]} />
        <meshStandardMaterial color="#78716c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[faceW, faceH, 0.03]} />
        <meshStandardMaterial
          map={map}
          color="#ffffff"
          roughness={0.72}
          emissiveMap={map}
          emissive="#ffffff"
          emissiveIntensity={0.1}
        />
      </mesh>
    </group>
  )
}

/**
 * Crank-shaped alley:
 *   straight (−Z) → right (+X) → left (−Z) → next street.
 *
 * 壁・店先・街灯は StreetDressing、ここは標識とワープ部の霧だけを置く。
 */
export function LAlleyStreet() {
  const { halfWidth, corner1Z, corner2X } = EIGHT_STREET

  return (
    <group>
      <StreetDressing />

      <SignPlate position={[-halfWidth + 0.07, 2.55, -6]} rotationY={Math.PI / 2} />
      {/* Compact rules board tucked beside the street number, eye-level. */}
      <RulesPlate position={[-halfWidth + 0.07, 2.35, -3.55]} rotationY={Math.PI / 2} />

      {/* Dead-end wall at the first corner — faces players walking down Leg A (−Z). */}
      <SignPlate
        position={[0, 2.55, corner1Z - halfWidth + 0.07]}
        rotationY={0}
      />

      {/* 背後（引き返す側）と、最後の角の先（進む側）。切り替え線は霧が濃くなる途中にある */}
      <FogVeil x={0} startZ={3.8} direction={1} length={14} ramp={6} density={1} slices={8} />
      <FogVeil x={corner2X} startZ={-28} direction={-1} length={26} ramp={13} density={0.8} slices={13} />
    </group>
  )
}

export function AlleyEnvironment() {
  return (
    <>
      <fog attach="fog" args={[NIGHT_MOOD.sky, NIGHT_MOOD.fogNear, NIGHT_MOOD.fogFar]} />
      <color attach="background" args={[NIGHT_MOOD.sky]} />
      <hemisphereLight
        args={[NIGHT_MOOD.hemiSky, NIGHT_MOOD.hemiGround, NIGHT_MOOD.hemiIntensity]}
      />
      <ambientLight intensity={NIGHT_MOOD.ambient} />
      <directionalLight
        position={[-8, 22, 10]}
        intensity={NIGHT_MOOD.moonIntensity}
        color={NIGHT_MOOD.moonColor}
        castShadow={false}
      />
    </>
  )
}
