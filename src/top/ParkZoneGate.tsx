import { Text } from '../world/WorldText'
import { useRef } from 'react'
import { Object3D } from 'three'
import { PARK_GROUND_Z, type ParkGateDef, type ParkZoneId } from './parkZones'
import { ZONE_GATE_PILLAR_OUTER } from './parkPerimeterSpec'
import { VoxelBlockMat } from './VoxelBlockMat'

/**
 * 看板を裏返す（ローカル +X 向きにする）か。
 * 既定の看板はローカル −X を向く。読ませたい向きは
 * - 東西の門: エリアの内側（プレイヤーが近づいてくる側）
 * - 手前・奥の門: カメラ側（+Z）
 * 門の位置と yaw から判定するので、新しい門を足しても個別指定は要らない。
 */
export function shouldFlipGateSign(gate: Pick<ParkGateDef, 'x' | 'z' | 'yaw'>) {
  const yaw = gate.yaw ?? 0
  // ローカル −X をワールドへ（Three.js の Y 回転）
  const faceX = -Math.cos(yaw)
  const faceZ = Math.sin(yaw)
  const isSideGate = Math.abs(gate.x) > Math.abs(gate.z - PARK_GROUND_Z)
  const wantX = isSideGate ? -Math.sign(gate.x) : 0
  const wantZ = isSideGate ? 0 : 1
  return faceX * wantX + faceZ * wantZ < 0
}

/**
 * 行き先ごとの色。形はどのゲートも同じで、色で行き先を見分ける。
 * パークの建物と同じく、飾りは付けず、光も控えめにする。
 */
const GATE_LOOK: Record<ParkZoneId, { frame: string; base: string; accent: string; panel: string; text: string }> = {
  plaza: { frame: '#e6ddcc', base: '#b5aa97', accent: '#c9a24a', panel: '#2a2722', text: '#f5ecd8' },
  mountain: { frame: '#5d636a', base: '#42474d', accent: '#86b9a0', panel: '#1f2428', text: '#eef3f6' },
  culture: { frame: '#ece3d4', base: '#c6b59e', accent: '#c8553d', panel: '#2b2321', text: '#f6eee4' },
  sea: { frame: '#f2f4f3', base: '#cbd5d7', accent: '#2fa3b2', panel: '#16323a', text: '#eef8f9' },
  astro: { frame: '#2e323a', base: '#1e2127', accent: '#6cc4f5', panel: '#0f1218', text: '#e6f4ff' },
  musicArt: { frame: '#2b2731', base: '#1c1920', accent: '#dc6a9c', panel: '#121016', text: '#f7e9f0' },
  jungle: { frame: '#5c4834', base: '#3e3024', accent: '#8dbf55', panel: '#1f1a14', text: '#eef3e2' },
}

/** 門の寸法 */
const GATE = {
  pillar: 0.5,
  height: 4.0,
  beamH: 0.42,
  beamDepth: 0.62,
  panelH: 0.92,
  plinthH: 0.28,
}

/**
 * ゾーン間ゲート。2 本の柱と梁、梁の正面に行き先のパネル。
 * 柱の内側と梁の下に、行き先の色の細い帯（夜はほんのり光る）。
 * 足もとには、門の下を横切る行き先の色の線。
 * 形は左右（ローカル ±X）対称なので、どちらから近づいても同じに見える。
 */
export function ParkZoneGate({
  gate,
  locale,
}: {
  gate: ParkGateDef
  locale: 'en' | 'ja'
}) {
  const yaw = gate.yaw ?? 0
  const look = GATE_LOOK[gate.targetZone]
  // 柱の外側の端 = 開口の半幅 + ZONE_GATE_PILLAR_OUTER（外周の壁はここに突き当たる）
  const pillarZ = gate.halfWidth + ZONE_GATE_PILLAR_OUTER - GATE.pillar / 2
  const span = pillarZ * 2 + GATE.pillar
  const beamY = GATE.height - GATE.beamH / 2
  // 看板は読ませたい側へ（東西＝エリアの内側、手前・奥＝カメラ側）
  const flip = shouldFlipGateSign(gate)
  const signSide = flip ? 1 : -1
  const signRotationY = flip ? Math.PI / 2 : -Math.PI / 2

  return (
    <group position={[gate.x, 0, gate.z]} rotation={[0, yaw, 0]}>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, 0, side * pillarZ]}>
          {/* 台座 */}
          <mesh position={[0, GATE.plinthH / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[GATE.pillar + 0.22, GATE.plinthH, GATE.pillar + 0.22]} />
            <meshStandardMaterial color={look.base} roughness={0.85} />
          </mesh>
          {/* 柱 */}
          <mesh position={[0, GATE.height / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[GATE.pillar, GATE.height, GATE.pillar]} />
            <meshStandardMaterial color={look.frame} roughness={0.7} metalness={0.05} />
          </mesh>
          {/* 柱の内側の細い帯（通路に向いた面） */}
          <mesh position={[0, GATE.plinthH + (GATE.height - GATE.beamH - GATE.plinthH) / 2, -side * (GATE.pillar / 2 + 0.006)]}>
            <boxGeometry args={[0.18, GATE.height - GATE.beamH - GATE.plinthH - 0.3, 0.012]} />
            <meshStandardMaterial color={look.accent} emissive={look.accent} emissiveIntensity={0.3} roughness={0.5} />
          </mesh>
        </group>
      ))}

      {/* 梁 */}
      <mesh position={[0, beamY, 0]} castShadow receiveShadow>
        <boxGeometry args={[GATE.beamDepth, GATE.beamH, span]} />
        <meshStandardMaterial color={look.frame} roughness={0.7} metalness={0.05} />
      </mesh>
      {/* 梁の上の縁（行き先の色の細い線） */}
      <mesh position={[0, GATE.height + 0.02, 0]} castShadow>
        <boxGeometry args={[GATE.beamDepth + 0.04, 0.04, span + 0.04]} />
        <meshStandardMaterial color={look.accent} roughness={0.6} />
      </mesh>
      {/* 梁の下の細い帯 */}
      <mesh position={[0, GATE.height - GATE.beamH - 0.006, 0]}>
        <boxGeometry args={[0.22, 0.012, pillarZ * 2 - GATE.pillar]} />
        <meshStandardMaterial color={look.accent} emissive={look.accent} emissiveIntensity={0.3} roughness={0.5} />
      </mesh>

      {/* 足もとの線（門の真下を横切る） */}
      <mesh position={[0, 0.02, 0]} receiveShadow>
        <boxGeometry args={[0.16, 0.03, pillarZ * 2 - GATE.pillar]} />
        <meshStandardMaterial color={look.accent} roughness={0.7} />
      </mesh>

      {/* 行き先らしい飾り（梁の上） */}
      <GateCrest zone={gate.targetZone} look={look} pillarZ={pillarZ} span={span} />

      {/* 行き先のパネル（梁の正面） */}
      <group position={[signSide * (GATE.beamDepth / 2 + 0.03), beamY, 0]} rotation={[0, signRotationY, 0]}>
        <mesh castShadow>
          <boxGeometry args={[Math.min(span - 0.6, 3.6), GATE.panelH, 0.06]} />
          <meshStandardMaterial color={look.panel} roughness={0.6} />
        </mesh>
        {/* パネルの下の行き先の色の線 */}
        <mesh position={[0, -GATE.panelH / 2 + 0.06, 0.035]}>
          <boxGeometry args={[Math.min(span - 0.6, 3.6) - 0.24, 0.035, 0.01]} />
          <meshStandardMaterial color={look.accent} emissive={look.accent} emissiveIntensity={0.25} roughness={0.5} />
        </mesh>
        <Text position={[0, 0.13, 0.04]} fontSize={0.28} color={look.text} anchorX="center" anchorY="middle" letterSpacing={0.04}>
          {gate.label[locale]}
        </Text>
        <Text position={[0, -0.17, 0.04]} fontSize={0.14} color={look.accent} anchorX="center" anchorY="middle" letterSpacing={0.06}>
          {gate.subtitle[locale]}
        </Text>
      </group>
    </group>
  )
}

type GateLook = (typeof GATE_LOOK)[ParkZoneId]

/** 梁の上の飾り。行き先ごとに 1 つだけ、控えめな大きさで */
function GateCrest({
  zone,
  look,
  pillarZ,
  span,
}: {
  zone: ParkZoneId
  look: GateLook
  pillarZ: number
  span: number
}) {
  const top = GATE.height + 0.04
  const mat = (color: string, extra?: { emissive?: boolean; metal?: number }) => (
    <meshStandardMaterial
      color={color}
      roughness={0.6}
      metalness={extra?.metal ?? 0.05}
      emissive={extra?.emissive ? color : '#000000'}
      emissiveIntensity={extra?.emissive ? 0.25 : 0}
    />
  )

  if (zone === 'plaza') {
    // 柱の上に金の四角い頭（広場の門柱らしく）
    return (
      <group>
        {[-1, 1].map((side) => (
          <group key={side} position={[0, top, side * pillarZ]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <boxGeometry args={[0.56, 0.28, 0.56]} />
              {mat(look.frame)}
            </mesh>
            <mesh position={[0, 0.4, 0]} castShadow>
              <boxGeometry args={[0.3, 0.24, 0.3]} />
              {mat(look.accent, { metal: 0.45 })}
            </mesh>
          </group>
        ))}
      </group>
    )
  }

  if (zone === 'mountain') {
    // 中央に小さな雪山（ボクセルの段）
    const s = 0.34
    const rows: Array<{ y: number; zs: number[] }> = [
      { y: 0, zs: [-2, -1, 0, 1, 2] },
      { y: 1, zs: [-1, 0, 1] },
      { y: 2, zs: [0] },
    ]
    return (
      <group position={[0, top, 0]}>
        {rows.map((row) =>
          row.zs.map((z) => {
            const snowy = row.y === 2 || (row.y === 1 && z === 0)
            return (
              <mesh key={`${row.y}-${z}`} position={[0, s / 2 + row.y * s, z * s]} castShadow>
                <boxGeometry args={[s, s, s]} />
                {mat(snowy ? '#eef2f5' : row.y === 0 ? look.base : look.frame)}
              </mesh>
            )
          }),
        )}
      </group>
    )
  }

  if (zone === 'culture') {
    // ギャラリーの破風（段になった低い三角）
    const tiers = [0.9, 0.62, 0.34]
    return (
      <group position={[0, top, 0]}>
        {tiers.map((w, i) => (
          <mesh key={i} position={[0, 0.08 + i * 0.16, 0]} castShadow>
            <boxGeometry args={[0.5 - i * 0.06, 0.16, span * w]} />
            {mat(i === tiers.length - 1 ? look.accent : look.frame)}
          </mesh>
        ))}
      </group>
    )
  }

  if (zone === 'sea') {
    // 波の列（ボクセルの高さを波打たせ、てっぺんは白い波頭）
    const n = 9
    const w = (span * 0.84) / n
    return (
      <group position={[0, top, 0]}>
        {Array.from({ length: n }, (_, i) => {
          const z = -span * 0.42 + w * (i + 0.5)
          const h = 0.14 + (Math.sin(i * 1.1) * 0.5 + 0.5) * 0.24
          return (
            <group key={i} position={[0, 0, z]}>
              <mesh position={[0, h / 2, 0]} castShadow>
                <boxGeometry args={[0.36, h, w * 0.94]} />
                {mat(look.accent)}
              </mesh>
              <mesh position={[0, h + 0.04, 0]}>
                <boxGeometry args={[0.36, 0.08, w * 0.94]} />
                {mat('#f4f8f8')}
              </mesh>
            </group>
          )
        })}
      </group>
    )
  }

  if (zone === 'astro') {
    // 輪のある惑星
    return (
      <group position={[0, top + 0.5, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.36, 20, 14]} />
          {mat(look.frame, { metal: 0.3 })}
        </mesh>
        <mesh rotation={[Math.PI / 2 - 0.35, 0, 0.25]}>
          <torusGeometry args={[0.56, 0.035, 8, 40]} />
          {mat(look.accent, { emissive: true })}
        </mesh>
        <mesh position={[0, -0.36, 0]}>
          <cylinderGeometry args={[0.05, 0.08, 0.2, 8]} />
          {mat(look.base)}
        </mesh>
      </group>
    )
  }

  if (zone === 'musicArt') {
    // 鍵盤（白鍵の上に黒鍵）
    const white = 12
    const w = (span * 0.78) / white
    const blackAt = [0, 1, 3, 4, 5, 7, 8, 10]
    return (
      <group position={[0, top, 0]}>
        {Array.from({ length: white }, (_, i) => (
          <mesh key={`w${i}`} position={[0, 0.07, -span * 0.39 + w * (i + 0.5)]} castShadow>
            <boxGeometry args={[0.42, 0.14, w * 0.9]} />
            {mat('#f3f0ea')}
          </mesh>
        ))}
        {blackAt.map((i) => (
          <mesh key={`b${i}`} position={[0.06, 0.18, -span * 0.39 + w * (i + 1)]} castShadow>
            <boxGeometry args={[0.28, 0.1, w * 0.55]} />
            {mat('#16131a')}
          </mesh>
        ))}
        <mesh position={[0, 0.005, 0]}>
          <boxGeometry args={[0.46, 0.01, span * 0.8]} />
          {mat(look.accent, { emissive: true })}
        </mesh>
      </group>
    )
  }

  // jungle: 柱の上の葉と、梁から下がる短いつる
  const leaf = '#5f9a3a'
  const leafDark = '#467a2b'
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side} position={[0, top, side * pillarZ]}>
          {[
            [0, 0.18, 0, 0.5, leaf],
            [0.18, 0.12, side * -0.22, 0.34, leafDark],
            [-0.16, 0.36, side * 0.12, 0.3, leaf],
          ].map(([x, y, z, size, color], i) => (
            <mesh key={i} position={[x as number, y as number, z as number]} castShadow>
              <boxGeometry args={[size as number, size as number, size as number]} />
              {mat(color as string)}
            </mesh>
          ))}
        </group>
      ))}
      {[-0.55, 0.1, 0.7].map((z, i) => (
        <mesh key={`vine-${i}`} position={[0.2, GATE.height - GATE.beamH - 0.28 - i * 0.06, z * (span / 4)]}>
          <boxGeometry args={[0.06, 0.56 + i * 0.12, 0.06]} />
          {mat(i % 2 ? leafDark : leaf)}
        </mesh>
      ))}
    </group>
  )
}

/** 建設予定のランドマーク棟（足場・未完成躯体・看板） */
export function ComingSoonPad({
  position,
  locale,
  theme = 'mountain',
  title,
  subtitle,
}: {
  position: [number, number, number]
  locale: 'en' | 'ja'
  theme?: 'classic' | 'mountain' | 'culture' | 'sea' | 'astro' | 'musicArt'
  title?: { en: string; ja: string }
  subtitle?: { en: string; ja: string }
}) {
  const heading = locale === 'ja' ? '工事中' : 'UNDER CONSTRUCTION'
  const mountain = theme === 'mountain'
  const culture = theme === 'culture'
  const sea = theme === 'sea'
  const astro = theme === 'astro'
  const musicArt = theme === 'musicArt'
  const titleText = title?.[locale]
  const subtitleText = subtitle?.[locale]
  const variant =
    title?.en === 'LUNAR LAB' ? 'lab' : title?.en === 'ORBITAL PORT' ? 'port' : 'dome'

  return (
    <group position={position}>
      {mountain ? (
        <MountainComingSoonShell />
      ) : culture ? (
        <CultureComingSoonShell />
      ) : sea ? (
        <SeaComingSoonShell />
      ) : astro ? (
        <AstroComingSoonShell variant={variant} />
      ) : musicArt ? (
        <MusicArtComingSoonShell />
      ) : (
        <ClassicComingSoonShell />
      )}
      <ComingSoonBarricade
        mountain={mountain}
        culture={culture}
        sea={sea}
        astro={astro}
        musicArt={musicArt}
      />
      <ComingSoonSignboard
        heading={heading}
        mountain={mountain}
        culture={culture}
        sea={sea}
        astro={astro}
        musicArt={musicArt}
        title={titleText}
        subtitle={subtitleText}
      />
      {astro ? null : (
        <pointLight
          position={[0, 3.2, 2.8]}
          intensity={sea ? 10 : culture || musicArt ? 11 : mountain ? 8 : 10}
          distance={11}
          color={
            sea
              ? '#c8e8f8'
              : musicArt
                ? '#ff9ae0'
                : culture
                  ? '#a8c8f0'
                  : mountain
                    ? '#ffb060'
                    : '#ffd080'
          }
        />
      )}
    </group>
  )
}

function MountainComingSoonShell() {
  return (
    <group>
      {/* 石基壇 */}
      <mesh position={[0, 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.36, 5.8]} />
        <VoxelBlockMat kind="dirt" />
      </mesh>
      <mesh position={[0, 0.4, 0]} receiveShadow>
        <boxGeometry args={[5.8, 0.12, 5.2]} />
        <VoxelBlockMat kind="grass" face="top" />
      </mesh>

      {/* 未完成のボクセル躯体（高さムラ） */}
      {[
        { x: -1.6, z: -0.4, w: 2.6, h: 2.8, d: 2.4, kind: 'stone' as const },
        { x: 1.5, z: -0.6, w: 2.4, h: 3.6, d: 2.2, kind: 'darkStone' as const },
        { x: 0.1, z: -1.6, w: 2.0, h: 1.8, d: 1.6, kind: 'stone' as const },
        { x: -2.2, z: 1.0, w: 1.5, h: 1.4, d: 1.5, kind: 'grass' as const },
      ].map((b) => (
        <mesh key={`${b.x}-${b.z}`} position={[b.x, 0.45 + b.h * 0.5, b.z]} castShadow receiveShadow>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <VoxelBlockMat kind={b.kind} face={b.kind === 'grass' ? 'top' : 'all'} />
        </mesh>
      ))}
      {/* 雪っぽい頂部ブロック */}
      <mesh position={[1.5, 4.25, -0.6]} castShadow>
        <boxGeometry args={[1.6, 0.45, 1.4]} />
        <VoxelBlockMat kind="snow" />
      </mesh>

      {/* 足場 */}
      {[-2.6, 2.6].map((x) => (
        <group key={`scaffold-${x}`}>
          <mesh position={[x, 1.6, 1.6]} castShadow>
            <boxGeometry args={[0.14, 3.2, 0.14]} />
            <VoxelBlockMat kind="path" />
          </mesh>
          <mesh position={[x, 1.6, -1.8]} castShadow>
            <boxGeometry args={[0.14, 3.2, 0.14]} />
            <VoxelBlockMat kind="path" />
          </mesh>
          <mesh position={[x, 2.4, -0.1]} castShadow>
            <boxGeometry args={[0.12, 0.12, 3.5]} />
            <VoxelBlockMat kind="path" />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.45, 1.6]} castShadow>
        <boxGeometry args={[5.3, 0.1, 0.7]} />
        <VoxelBlockMat kind="path" />
      </mesh>
      {/* 青シートはそのまま（非ボクセル小物） */}
      <mesh position={[0.2, 3.1, 0.4]} rotation={[0.08, 0.2, -0.12]} castShadow>
        <boxGeometry args={[3.4, 0.06, 2.6]} />
        <meshStandardMaterial color="#3a6a9a" roughness={0.7} metalness={0.05} />
      </mesh>
      {/* 資材箱 */}
      <mesh position={[-2.4, 0.55, 2.0]} castShadow>
        <boxGeometry args={[1.1, 0.7, 0.9]} />
        <VoxelBlockMat kind="dirt" />
      </mesh>
      <mesh position={[2.3, 0.45, 2.1]} castShadow>
        <boxGeometry args={[0.9, 0.55, 0.7]} />
        <VoxelBlockMat kind="dirt" />
      </mesh>
    </group>
  )
}

function ClassicComingSoonShell() {
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.2, 0.32, 5.6]} />
        <meshStandardMaterial color="#8a8278" roughness={0.9} />
      </mesh>
      {/* 未完成の石壁 */}
      <mesh position={[-1.4, 1.6, -0.8]} castShadow receiveShadow>
        <boxGeometry args={[2.8, 2.8, 2.2]} />
        <meshStandardMaterial color="#6a6570" roughness={0.88} />
      </mesh>
      <mesh position={[1.6, 1.2, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 2.0, 2.4]} />
        <meshStandardMaterial color="#4a4552" roughness={0.86} />
      </mesh>
      <mesh position={[0, 2.85, -0.6]} castShadow>
        <boxGeometry args={[2.2, 0.35, 2.0]} />
        <meshStandardMaterial color="#c4a060" metalness={0.35} roughness={0.45} />
      </mesh>
      {/* 柱の足場 */}
      {[-2.5, 2.5].flatMap((x) =>
        [-2.0, 1.8].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 1.7, z]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 3.2, 8]} />
            <meshStandardMaterial color="#8a7050" roughness={0.8} />
          </mesh>
        )),
      )}
      <mesh position={[0, 2.6, 1.8]} castShadow>
        <boxGeometry args={[5.2, 0.12, 0.55]} />
        <meshStandardMaterial color="#c4a060" metalness={0.25} roughness={0.55} />
      </mesh>
      <mesh position={[0.3, 3.2, 0.2]} rotation={[0.05, -0.15, 0.08]} castShadow>
        <boxGeometry args={[3.2, 0.05, 2.4]} />
        <meshStandardMaterial color="#7a4538" roughness={0.75} />
      </mesh>
    </group>
  )
}

/** カルチャーエリアの工事棟（濃紺ギャラリー躯体＋ランウェイ基壇） */
function CultureComingSoonShell() {
  const marble = '#2a4068'
  const accent = '#6a9ee8'
  const highlight = '#8eb4e8'
  const scaffold = '#3a5070'

  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.28, 5.8]} />
        <meshStandardMaterial color="#152038" roughness={0.85} />
      </mesh>
      {/* ランウェイ風の細い基壇 */}
      <mesh position={[0, 0.32, 1.4]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 0.18, 4.2]} />
        <meshStandardMaterial color={marble} roughness={0.4} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.42, 1.4]} receiveShadow>
        <boxGeometry args={[1.7, 0.06, 3.8]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.22}
          roughness={0.45}
        />
      </mesh>

      {/* 未完成ギャラリー壁 */}
      <mesh position={[-1.5, 1.7, -0.9]} castShadow receiveShadow>
        <boxGeometry args={[2.6, 3.0, 2.0]} />
        <meshStandardMaterial color="#1a2a48" roughness={0.72} />
      </mesh>
      <mesh position={[1.6, 1.35, -0.6]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 2.3, 2.2]} />
        <meshStandardMaterial color="#0e1a30" roughness={0.78} />
      </mesh>
      <mesh position={[0.1, 3.05, -0.7]} castShadow>
        <boxGeometry args={[2.0, 0.28, 1.8]} />
        <meshStandardMaterial color={highlight} metalness={0.4} roughness={0.4} />
      </mesh>

      {/* 足場 */}
      {[-2.55, 2.55].flatMap((x) =>
        [-1.9, 1.7].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 1.75, z]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 3.3, 8]} />
            <meshStandardMaterial color={scaffold} roughness={0.75} />
          </mesh>
        )),
      )}
      <mesh position={[0, 2.7, 1.7]} castShadow>
        <boxGeometry args={[5.2, 0.1, 0.5]} />
        <meshStandardMaterial color={highlight} metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0.2, 3.3, 0.15]} rotation={[0.06, 0.12, -0.08]} castShadow>
        <boxGeometry args={[3.3, 0.05, 2.5]} />
        <meshStandardMaterial color="#1a3858" roughness={0.7} />
      </mesh>
      {/* 資材箱 */}
      <mesh position={[-2.3, 0.5, 2.1]} castShadow>
        <boxGeometry args={[1.0, 0.65, 0.8]} />
        <meshStandardMaterial color="#1e304c" roughness={0.85} />
      </mesh>
      <mesh position={[2.2, 0.42, 2.15]} castShadow>
        <boxGeometry args={[0.85, 0.5, 0.7]} />
        <meshStandardMaterial color="#152848" roughness={0.85} />
      </mesh>
    </group>
  )
}

/** シーエリアの工事棟（砂の基壇＋木の躯体） */
function SeaComingSoonShell() {
  const sand = '#d2b48c'
  const wood = '#8a6a48'
  const woodDark = '#5a4030'
  const foam = '#a8d8e8'

  return (
    <group>
      <mesh position={[0, 0.14, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.28, 5.8]} />
        <meshStandardMaterial color="#b89868" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.32, 1.2]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.16, 3.8]} />
        <meshStandardMaterial color={wood} roughness={0.82} />
      </mesh>
      <mesh position={[-1.5, 1.55, -0.8]} castShadow receiveShadow>
        <boxGeometry args={[2.5, 2.7, 2.0]} />
        <meshStandardMaterial color={woodDark} roughness={0.85} />
      </mesh>
      <mesh position={[1.55, 1.2, -0.5]} castShadow receiveShadow>
        <boxGeometry args={[2.2, 2.0, 2.2]} />
        <meshStandardMaterial color="#6e5238" roughness={0.86} />
      </mesh>
      <mesh position={[0.1, 2.85, -0.6]} castShadow>
        <boxGeometry args={[2.0, 0.26, 1.8]} />
        <meshStandardMaterial color={sand} roughness={0.9} />
      </mesh>
      {[-2.5, 2.5].flatMap((x) =>
        [-1.9, 1.7].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 1.7, z]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 3.2, 8]} />
            <meshStandardMaterial color={wood} roughness={0.8} />
          </mesh>
        )),
      )}
      <mesh position={[0, 2.6, 1.7]} castShadow>
        <boxGeometry args={[5.2, 0.1, 0.5]} />
        <meshStandardMaterial color={foam} emissive={foam} emissiveIntensity={0.12} roughness={0.55} />
      </mesh>
      <mesh position={[0.2, 3.2, 0.2]} rotation={[0.05, -0.12, 0.06]} castShadow>
        <boxGeometry args={[3.2, 0.05, 2.4]} />
        <meshStandardMaterial color="#3a6a88" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** Astro 工事中シェル。中央ドーム / 西ラボ / 東ポートでシルエットを変える。 */
function AstroComingSoonShell({ variant }: { variant: 'dome' | 'lab' | 'port' }) {
  const hull = '#1a2234'
  const hullDark = '#0e1422'
  const panel = '#2a3448'
  const accent = '#5ce0ff'
  const purple = '#a878ff'

  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.32, 5.8]} />
        <meshStandardMaterial color={hullDark} roughness={0.55} metalness={0.5} />
      </mesh>
      <mesh position={[0, 0.38, 0]} receiveShadow>
        <boxGeometry args={[5.8, 0.1, 5.2]} />
        <meshStandardMaterial color={panel} roughness={0.45} metalness={0.55} />
      </mesh>

      {variant === 'dome' ? (
        <>
          <mesh position={[0, 1.6, -0.4]} castShadow receiveShadow>
            <cylinderGeometry args={[2.2, 2.4, 2.4, 16]} />
            <meshStandardMaterial color={hull} roughness={0.42} metalness={0.62} />
          </mesh>
          <mesh position={[0, 3.15, -0.4]} castShadow>
            <sphereGeometry args={[1.55, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial
              color={accent}
              emissive={accent}
              emissiveIntensity={0.25}
              transparent
              opacity={0.55}
              roughness={0.25}
              metalness={0.4}
            />
          </mesh>
          <mesh position={[0, 0.85, 1.5]} castShadow>
            <boxGeometry args={[2.4, 1.2, 1.4]} />
            <meshStandardMaterial color={panel} roughness={0.4} metalness={0.58} />
          </mesh>
        </>
      ) : variant === 'lab' ? (
        <>
          <mesh position={[-0.8, 1.7, -0.3]} castShadow receiveShadow>
            <boxGeometry args={[3.2, 2.8, 2.6]} />
            <meshStandardMaterial color={hull} roughness={0.42} metalness={0.6} />
          </mesh>
          <mesh position={[1.5, 1.2, -0.6]} castShadow receiveShadow>
            <boxGeometry args={[2.0, 1.8, 2.2]} />
            <meshStandardMaterial color={panel} roughness={0.4} metalness={0.55} />
          </mesh>
          <mesh position={[-0.8, 3.4, -0.3]} castShadow>
            <cylinderGeometry args={[0.15, 0.2, 1.4, 8]} />
            <meshStandardMaterial color={hullDark} metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[-0.8, 4.2, -0.3]}>
            <sphereGeometry args={[0.28, 12, 10]} />
            <meshStandardMaterial color={purple} emissive={purple} emissiveIntensity={0.7} />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 1.3, -0.5]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <torusGeometry args={[1.9, 0.35, 10, 24]} />
            <meshStandardMaterial color={hull} roughness={0.4} metalness={0.65} />
          </mesh>
          <mesh position={[0, 1.3, -0.5]} castShadow>
            <cylinderGeometry args={[1.2, 1.4, 1.6, 16]} />
            <meshStandardMaterial color={panel} roughness={0.42} metalness={0.58} />
          </mesh>
          <mesh position={[0, 2.4, -0.5]}>
            <torusGeometry args={[1.35, 0.08, 8, 24]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.55} />
          </mesh>
          <mesh position={[1.8, 0.9, 0.8]} castShadow>
            <boxGeometry args={[1.5, 1.2, 1.3]} />
            <meshStandardMaterial color={hullDark} roughness={0.45} metalness={0.55} />
          </mesh>
        </>
      )}

      {[-2.7, 2.7].map((x) => (
        <group key={`astro-scaffold-${x}`}>
          <mesh position={[x, 1.7, 1.5]} castShadow>
            <boxGeometry args={[0.12, 3.4, 0.12]} />
            <meshStandardMaterial color={panel} metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[x, 1.7, -1.7]} castShadow>
            <boxGeometry args={[0.12, 3.4, 0.12]} />
            <meshStandardMaterial color={panel} metalness={0.6} roughness={0.4} />
          </mesh>
          <mesh position={[x, 2.6, -0.1]} castShadow>
            <boxGeometry args={[0.1, 0.1, 3.3]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 2.65, 1.5]} castShadow>
        <boxGeometry args={[5.4, 0.1, 0.65]} />
        <meshStandardMaterial color={hull} metalness={0.55} roughness={0.42} />
      </mesh>
      <mesh position={[-2.5, 0.55, 2.1]} castShadow>
        <boxGeometry args={[1.0, 0.7, 0.85]} />
        <meshStandardMaterial color={panel} metalness={0.5} roughness={0.45} />
      </mesh>
      <mesh position={[2.4, 0.48, 2.0]} castShadow>
        <cylinderGeometry args={[0.35, 0.35, 0.7, 12]} />
        <meshStandardMaterial color={hullDark} metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0.8, 0.42, 2.2]} castShadow>
        <boxGeometry args={[0.9, 0.5, 0.6]} />
        <meshStandardMaterial color={purple} emissive={purple} emissiveIntensity={0.2} />
      </mesh>
    </group>
  )
}

function MusicArtComingSoonShell() {
  const hull = '#1c1228'
  const panel = '#3a2448'
  const accent = '#e85cff'
  const amber = '#ffc46a'
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.2, 0.32, 5.6]} />
        <meshStandardMaterial color="#120818" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.55, -0.3]} castShadow receiveShadow>
        <boxGeometry args={[4.8, 2.8, 4.2]} />
        <meshStandardMaterial color={hull} roughness={0.78} />
      </mesh>
      {/* スクリーン枠 */}
      <mesh position={[0, 2.15, 1.85]} castShadow>
        <boxGeometry args={[3.4, 1.9, 0.18]} />
        <meshStandardMaterial color={panel} roughness={0.45} metalness={0.35} />
      </mesh>
      <mesh position={[0, 2.15, 1.96]}>
        <planeGeometry args={[2.9, 1.45]} />
        <meshStandardMaterial color="#2a1030" emissive={accent} emissiveIntensity={0.28} />
      </mesh>
      {/* 波形バー（静的シルエット） */}
      {[-1.0, -0.6, -0.2, 0.2, 0.6, 1.0].map((x, i) => (
        <mesh key={x} position={[x, 1.05 + (i % 3) * 0.12, 2.05]}>
          <boxGeometry args={[0.22, 0.35 + (i % 4) * 0.18, 0.08]} />
          <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.4} />
        </mesh>
      ))}
      {/* 屋上ライト */}
      <mesh position={[0, 3.2, -0.2]} castShadow>
        <boxGeometry args={[5.1, 0.28, 4.5]} />
        <meshStandardMaterial color="#241830" roughness={0.7} />
      </mesh>
      {[-1.6, 1.6].map((x) => (
        <mesh key={`bulb-${x}`} position={[x, 3.55, 1.4]}>
          <sphereGeometry args={[0.14, 10, 10]} />
          <meshStandardMaterial color={amber} emissive={amber} emissiveIntensity={1.0} />
        </mesh>
      ))}
    </group>
  )
}

function ComingSoonBarricade({
  mountain,
  culture = false,
  sea = false,
  astro = false,
  musicArt = false,
}: {
  mountain: boolean
  culture?: boolean
  sea?: boolean
  astro?: boolean
  musicArt?: boolean
}) {
  const stripe = musicArt
    ? '#e85cff'
    : astro
      ? '#5ce0ff'
      : sea
        ? '#f0c878'
        : culture
          ? '#6a9ee8'
          : mountain
            ? '#c4a060'
            : '#c9a24a'
  const post = musicArt
    ? '#1c1228'
    : astro
      ? '#1a2234'
      : sea
        ? '#5a4030'
        : culture
          ? '#1a2a48'
          : mountain
            ? '#5a4030'
            : '#3a3530'
  return (
    <group position={[0, 0, 2.85]}>
      {[-2.4, -0.8, 0.8, 2.4].map((x) => (
        <mesh key={x} position={[x, 0.55, 0]} castShadow>
          <boxGeometry args={[0.12, 1.1, 0.12]} />
          <meshStandardMaterial
            color={post}
            roughness={astro || musicArt ? 0.45 : 0.85}
            metalness={astro || musicArt ? 0.55 : 0}
          />
        </mesh>
      ))}
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[5.2, 0.22, 0.1]} />
        <meshStandardMaterial
          color={stripe}
          emissive={astro || musicArt ? stripe : '#000000'}
          emissiveIntensity={astro || musicArt ? 0.25 : 0}
          roughness={0.7}
        />
      </mesh>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[5.2, 0.22, 0.1]} />
        <meshStandardMaterial color="#1a1510" roughness={0.75} />
      </mesh>
    </group>
  )
}

function ComingSoonSignboard({
  heading,
  mountain,
  culture = false,
  sea = false,
  astro = false,
  musicArt = false,
  title,
  subtitle,
}: {
  heading: string
  mountain: boolean
  culture?: boolean
  sea?: boolean
  astro?: boolean
  musicArt?: boolean
  title?: string
  subtitle?: string
}) {
  const accent = musicArt
    ? '#e85cff'
    : astro
      ? '#5ce0ff'
      : sea
        ? '#f0c878'
        : culture
          ? '#6a9ee8'
          : mountain
            ? '#c4a060'
            : '#c9a24a'
  const hasDetail = Boolean(title)
  return (
    <group position={[0, 0, 3.35]}>
      <mesh position={[0, 1.15, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 2.2, 8]} />
        <meshStandardMaterial
          color={musicArt ? '#1c1228' : astro ? '#1a2234' : '#8a7050'}
          roughness={astro || musicArt ? 0.45 : 0.85}
          metalness={astro || musicArt ? 0.55 : 0}
        />
      </mesh>
      <mesh position={[0, hasDetail ? 2.65 : 2.45, 0.05]} castShadow>
        <boxGeometry args={[2.9, hasDetail ? 2.15 : 1.55, 0.14]} />
        <meshStandardMaterial color="#1a1510" roughness={0.7} />
      </mesh>
      <mesh position={[0, hasDetail ? 2.65 : 2.45, 0.13]}>
        <boxGeometry args={[2.65, hasDetail ? 1.9 : 1.3, 0.04]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.14} roughness={0.52} />
      </mesh>
      <Text
        position={[0, hasDetail ? 3.2 : 2.45, 0.18]}
        fontSize={0.24}
        color="#1a1208"
        anchorX="center"
        anchorY="middle"
        maxWidth={2.4}
        textAlign="center"
      >
        {heading}
      </Text>
      {title ? (
        <Text
          position={[0, 2.7, 0.18]}
          fontSize={0.18}
          color="#1a1208"
          anchorX="center"
          anchorY="middle"
          maxWidth={2.4}
          textAlign="center"
        >
          {title}
        </Text>
      ) : null}
      {subtitle ? (
        <Text
          position={[0, 2.35, 0.18]}
          fontSize={0.13}
          color="#2a2018"
          anchorX="center"
          anchorY="middle"
          maxWidth={2.45}
          textAlign="center"
        >
          {subtitle}
        </Text>
      ) : null}
    </group>
  )
}
