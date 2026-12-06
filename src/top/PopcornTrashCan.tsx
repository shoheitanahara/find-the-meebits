import { RoundedBox } from '@react-three/drei'
import type { ReactNode } from 'react'
import type { ParkZoneId } from './parkZones'

/**
 * エリアごとのゴミ箱（テーマパークのトラッシュカンの形）。文字なしでゴミ箱と分かる形にする。
 * 骨格はどこも同じ：
 *   四角い胴 → 角の丸い「頭」（上が丸い）→ 頭の正面に大きな投入口（内側へ少し押し込まれたフラップ）
 * 形・素材・飾りはエリアのテーマから拾う。色はエリアの雰囲気に合わせつつ、
 * 地面ともワゴンとも違う色にして目立たせる。胴の正面に Meebits ロゴ（形だけで作る）。
 * 光るのは細い帯をほんのり程度。
 *
 * 寸法は全エリア共通（当たり判定 POPCORN_TRASH_RADIUS=0.36 に収まる）。
 */

/** 胴の幅・奥行き */
const W = 0.5
/** 足元の台座 */
const BASE_H = 0.05
/** 胴の高さ（全体でおよそ 1.4m。ワゴンの横で目に入る高さ） */
const BODY_H = 0.9
/** 頭（角の丸い箱）。胴よりひと回り大きい */
const HEAD_W = 0.56
const HEAD_H = 0.42
const HEAD_RADIUS = 0.12
const HEAD_Y = BASE_H + BODY_H
/** 投入口（頭の正面） */
const MOUTH_W = 0.42
const MOUTH_H = 0.18
const MOUTH_Y = HEAD_Y + 0.17

type Mat = { color: string; metal?: number; rough?: number; glow?: number; flat?: boolean }

function M({ color, metal = 0.1, rough = 0.6, glow = 0, flat = false }: Mat) {
  return (
    <meshStandardMaterial
      color={color}
      metalness={metal}
      roughness={rough}
      emissive={glow > 0 ? color : '#000000'}
      emissiveIntensity={glow}
      flatShading={flat}
    />
  )
}

type CanTheme = {
  body: Mat
  head: Mat
  /** 台座・縁・投入口の枠 */
  trim: Mat
  /** 投入口のフラップ */
  flap: Mat
  /** 胴を角柱でなく少し絞る（上が細い） */
  taper?: boolean
  /** 胴・頭に足す飾り */
  decor?: ReactNode
  /** 頭のてっぺんの飾り */
  top?: ReactNode
  /** ロゴを胴の正面からどれだけ前に出すか（板や竹の飾りより手前に） */
  logoOffset?: number
}

/**
 * Meebits ロゴ（四角い地に縦長の目 2 つ）。色はそのゴミ箱に合わせる：
 * 地＝頭の色、目＝胴の色、縁＝金具の色
 */
const LOGO_SIZE = 0.2
function MeebitsLogo({ ground, eye, border }: { ground: Mat; eye: Mat; border: Mat }) {
  const eyeW = (28 / 250) * LOGO_SIZE
  const eyeH = (55 / 250) * LOGO_SIZE
  const eyeX = ((69 - 125) / 250) * LOGO_SIZE
  return (
    <group>
      <mesh>
        <boxGeometry args={[LOGO_SIZE + 0.024, LOGO_SIZE + 0.024, 0.008]} />
        <M {...border} />
      </mesh>
      <mesh position={[0, 0, 0.005]}>
        <boxGeometry args={[LOGO_SIZE, LOGO_SIZE, 0.008]} />
        <M {...ground} flat={false} glow={0} />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * -eyeX, 0, 0.01]}>
          <boxGeometry args={[eyeW, eyeH, 0.006]} />
          <M {...eye} flat={false} glow={0} />
        </mesh>
      ))}
    </group>
  )
}

/** 4 面それぞれに同じ飾りを置く（面の中心・外向き。children は +Z 面の座標で書く） */
function OnFaces({ children, offset = W / 2 }: { children: ReactNode; offset?: number }) {
  return (
    <>
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
          <group position={[0, 0, offset]}>{children}</group>
        </group>
      ))}
    </>
  )
}

function TrashCan({ theme }: { theme: CanTheme }) {
  const bodyTop = theme.taper ? W * 0.92 : W
  return (
    <group>
      {/* 台座 */}
      <mesh position={[0, BASE_H / 2, 0]} receiveShadow>
        <boxGeometry args={[W + 0.06, BASE_H, W + 0.06]} />
        <M {...theme.trim} />
      </mesh>
      {/* 胴（四角。taper なら上をわずかに絞る＝4 角の円すい台） */}
      <mesh position={[0, BASE_H + BODY_H / 2, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[(bodyTop / 2) * Math.SQRT2, (W / 2) * Math.SQRT2, BODY_H, 4]} />
        <M {...theme.body} flat />
      </mesh>
      {/* 胴と頭の境の帯 */}
      <mesh position={[0, HEAD_Y, 0]}>
        <boxGeometry args={[HEAD_W + 0.02, 0.035, HEAD_W + 0.02]} />
        <M {...theme.trim} />
      </mesh>
      {/* 頭：角の丸い箱。下側の丸みは帯の下に隠れる */}
      <RoundedBox
        args={[HEAD_W, HEAD_H, HEAD_W]}
        radius={HEAD_RADIUS}
        smoothness={4}
        position={[0, HEAD_Y + HEAD_H / 2 - 0.02, 0]}
        castShadow
      >
        <M {...theme.head} />
      </RoundedBox>
      {/* 投入口：枠 → 暗い口 → 内側へ押し込まれたフラップ（下にすき間が見える） */}
      <group position={[0, MOUTH_Y, HEAD_W / 2]}>
        <mesh position={[0, 0, 0.004]}>
          <boxGeometry args={[MOUTH_W + 0.05, MOUTH_H + 0.05, 0.012]} />
          <M {...theme.trim} />
        </mesh>
        <mesh position={[0, 0, 0.008]}>
          <boxGeometry args={[MOUTH_W, MOUTH_H, 0.012]} />
          <meshStandardMaterial color="#07080a" roughness={1} />
        </mesh>
        <group position={[0, MOUTH_H / 2 - 0.006, 0.012]} rotation={[-0.32, 0, 0]}>
          <mesh position={[0, -MOUTH_H * 0.42, 0]}>
            <boxGeometry args={[MOUTH_W - 0.02, MOUTH_H * 0.84, 0.01]} />
            <M {...theme.flap} />
          </mesh>
          {/* 蝶番 */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, MOUTH_W - 0.04, 6]} />
            <M {...theme.trim} />
          </mesh>
        </group>
      </group>
      {theme.decor}
      {/* ロゴ：胴の正面、上寄り */}
      <group position={[0, BASE_H + BODY_H * 0.66, (theme.taper ? W * 0.96 : W) / 2 + (theme.logoOffset ?? 0.006)]}>
        <MeebitsLogo ground={theme.head} eye={theme.body} border={theme.trim} />
      </group>
      <group position={[0, HEAD_Y + HEAD_H - 0.02, 0]}>{theme.top}</group>
    </group>
  )
}

function Knob({ mat, r = 0.035 }: { mat: Mat; r?: number }) {
  return (
    <mesh position={[0, r * 0.6, 0]}>
      <sphereGeometry args={[r, 12, 8]} />
      <M {...mat} />
    </mesh>
  )
}

// ── テーマ ───────────────────────────────────────────

const BRASS: Mat = { color: '#c9a457', metal: 0.55, rough: 0.38 }

/** 広場：メインストリート風の額縁パネルと真鍮。広場の紺を濃くしたロイヤルネイビーに象牙色の頭 */
function plazaTheme(): CanTheme {
  return {
    body: { color: '#1f3f7a', metal: 0.2, rough: 0.45 },
    head: { color: '#f4efe2', rough: 0.55 },
    trim: BRASS,
    flap: { color: '#17305e', metal: 0.2, rough: 0.5 },
    decor: (
      <OnFaces offset={W / 2 + 0.004}>
        {/* 額縁のような細い真鍮の枠 */}
        {[
          [0, BASE_H + BODY_H - 0.07, 0.34, 0.012],
          [0, BASE_H + 0.07, 0.34, 0.012],
          [-0.165, BASE_H + BODY_H / 2, 0.012, BODY_H - 0.13],
          [0.165, BASE_H + BODY_H / 2, 0.012, BODY_H - 0.13],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0]}>
            <boxGeometry args={[w, h, 0.008]} />
            <M {...BRASS} />
          </mesh>
        ))}
      </OnFaces>
    ),
    top: <Knob mat={BRASS} />,
  }
}

/** 山：板張りの箱に鉄の角金具。山小屋のバーンレッドに、生成りの頭 */
function mountainTheme(): CanTheme {
  const iron: Mat = { color: '#2e2c2a', metal: 0.5, rough: 0.55 }
  return {
    body: { color: '#a3392c', rough: 0.75 },
    head: { color: '#efe4cc', rough: 0.7 },
    trim: iron,
    flap: { color: '#7e2a20', rough: 0.8 },
    decor: (
      <>
        <OnFaces offset={W / 2 + 0.003}>
          {[0.2, 0.4, 0.6, 0.8].map((t) => (
            <mesh key={t} position={[0, BASE_H + BODY_H * t, 0]}>
              <boxGeometry args={[W - 0.02, 0.008, 0.006]} />
              <M color="#7a2a20" rough={0.85} />
            </mesh>
          ))}
        </OnFaces>
        {/* 角の鉄の帯 */}
        {[0, 1, 2, 3].map((i) => {
          const a = (i * Math.PI) / 2 + Math.PI / 4
          const r = (W / 2) * Math.SQRT2 - 0.01
          return (
            <mesh key={i} position={[Math.sin(a) * r, BASE_H + BODY_H / 2, Math.cos(a) * r]} rotation={[0, a, 0]}>
              <boxGeometry args={[0.05, BODY_H, 0.012]} />
              <M {...iron} />
            </mesh>
          )
        })}
      </>
    ),
    top: (
      <mesh position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.04, 0.009, 6, 12]} />
        <M {...iron} />
      </mesh>
    ),
  }
}

/** カルチャー：ギャラリーの角柱と黒い帯。ギャラリーの青を濃くしたコバルトに、白い頭 */
function cultureTheme(): CanTheme {
  return {
    body: { color: '#2f5fcf', metal: 0.15, rough: 0.4 },
    head: { color: '#f2f2f4', rough: 0.45 },
    trim: { color: '#1c2230', metal: 0.3, rough: 0.45 },
    flap: { color: '#1c2230', metal: 0.3, rough: 0.45 },
    decor: (
      <>
        {[0.2, 0.28].map((t) => (
          <mesh key={t} position={[0, BASE_H + BODY_H * t, 0]}>
            <boxGeometry args={[W + 0.006, 0.03, W + 0.006]} />
            <M color="#1c2230" rough={0.45} />
          </mesh>
        ))}
      </>
    ),
  }
}

/** 海：縦板とロープの帯（浜小屋）。夕焼けのコーラルのペンキに、白い頭 */
function seaTheme(): CanTheme {
  const drift: Mat = { color: '#f0845c', rough: 0.7 }
  const driftDark: Mat = { color: '#d96a44', rough: 0.7 }
  const aqua: Mat = { color: '#8a3a26', rough: 0.55 }
  return {
    body: driftDark,
    head: { color: '#ffffff', rough: 0.55 },
    trim: aqua,
    flap: { color: '#d96a44', rough: 0.55 },
    logoOffset: 0.026,
    decor: (
      <>
        <OnFaces offset={W / 2 + 0.008}>
          {[-0.18, -0.06, 0.06, 0.18].map((x, i) => (
            <mesh key={x} position={[x, BASE_H + BODY_H / 2 + (i % 2 ? 0.01 : -0.005), 0]}>
              <boxGeometry args={[0.105, BODY_H - 0.02 + (i % 3) * 0.01, 0.016]} />
              <M {...(i % 3 === 1 ? driftDark : drift)} />
            </mesh>
          ))}
        </OnFaces>
        {/* ロープの帯 */}
        {[0.2, 0.75].map((t) => (
          <mesh key={t} position={[0, BASE_H + BODY_H * t, 0]}>
            <boxGeometry args={[W + 0.04, 0.026, W + 0.04]} />
            <M color="#f2e6c8" rough={0.95} />
          </mesh>
        ))}
      </>
    ),
    top: <Knob mat={aqua} r={0.03} />,
  }
}

/** アストロ：少し絞った宇宙船ふうの箱とアンテナ。白銀の機体にオレンジの頭（宇宙服の色） */
function astroTheme(): CanTheme {
  const dark: Mat = { color: '#2a3040', metal: 0.6, rough: 0.4 }
  const cyan: Mat = { color: '#5ce0ff', rough: 0.4, glow: 0.5 }
  return {
    body: { color: '#e4e9f1', metal: 0.55, rough: 0.3 },
    head: { color: '#ff7a2e', metal: 0.2, rough: 0.4 },
    trim: dark,
    flap: dark,
    taper: true,
    decor: (
      <OnFaces offset={W / 2 - 0.012}>
        <mesh position={[0, BASE_H + BODY_H * 0.55, 0]}>
          <boxGeometry args={[W * 0.7, 0.03, 0.006]} />
          <M {...dark} />
        </mesh>
      </OnFaces>
    ),
    top: (
      <>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.007, 0.007, 0.12, 6]} />
          <M {...dark} />
        </mesh>
        <mesh position={[0, 0.125, 0]}>
          <sphereGeometry args={[0.02, 10, 8]} />
          <M {...cyan} />
        </mesh>
      </>
    ),
  }
}

/** ミュージック＆アート：ラウンジの金の縦線とアールデコの飾り。レトロなターコイズに黒漆の頭 */
function musicArtTheme(): CanTheme {
  const gold: Mat = { color: '#c9a457', metal: 0.6, rough: 0.35 }
  return {
    body: { color: '#22a99c', metal: 0.2, rough: 0.4 },
    head: { color: '#1a1420', metal: 0.3, rough: 0.35 },
    trim: gold,
    flap: { color: '#1a1420', metal: 0.3, rough: 0.4 },
    decor: (
      <OnFaces offset={W / 2 + 0.003}>
        {[-0.15, -0.075, 0, 0.075, 0.15].map((x) => (
          <mesh key={x} position={[x, BASE_H + BODY_H / 2, 0]}>
            <boxGeometry args={[0.006, BODY_H - 0.1, 0.005]} />
            <M {...gold} />
          </mesh>
        ))}
      </OnFaces>
    ),
    top: (
      <>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.05, 0.07, 0.04, 4]} />
          <M {...gold} />
        </mesh>
        <Knob mat={gold} r={0.025} />
      </>
    ),
  }
}

/** ジャングル：竹を並べてロープで縛る。生成りの竹に、ティキ風の赤い頭 */
function jungleTheme(): CanTheme {
  const bamboo: Mat = { color: '#ead9a8', rough: 0.6 }
  const bambooDark: Mat = { color: '#d4bd80', rough: 0.65 }
  return {
    body: { color: '#6a4a1a', rough: 0.9 },
    head: { color: '#b8392a', rough: 0.6 },
    trim: { color: '#4a2a14', rough: 0.85 },
    flap: { color: '#7e2418', rough: 0.65 },
    logoOffset: 0.056,
    decor: (
      <>
        <OnFaces offset={W / 2 + 0.02}>
          {[-0.19, -0.115, -0.04, 0.035, 0.11, 0.185].map((x, i) => (
            <mesh key={x} position={[x, BASE_H + BODY_H / 2 + (i % 3) * 0.008, 0]}>
              <cylinderGeometry args={[0.028, 0.03, BODY_H + (i % 3) * 0.016, 7]} />
              <M {...(i % 2 ? bamboo : bambooDark)} />
            </mesh>
          ))}
        </OnFaces>
        {[0.25, 0.75].map((t) => (
          <mesh key={t} position={[0, BASE_H + BODY_H * t, 0]}>
            <boxGeometry args={[W + 0.1, 0.022, W + 0.1]} />
            <M color="#5a3a1a" rough={0.95} />
          </mesh>
        ))}
      </>
    ),
    top: (
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.012, 0.022, 0.07, 6]} />
        <M color="#8a6a44" rough={0.95} />
      </mesh>
    ),
  }
}

const THEMES: Record<ParkZoneId, () => CanTheme> = {
  plaza: plazaTheme,
  mountain: mountainTheme,
  culture: cultureTheme,
  sea: seaTheme,
  astro: astroTheme,
  musicArt: musicArtTheme,
  jungle: jungleTheme,
}

/** そのエリアのゴミ箱 */
export function PopcornTrashCan({ zoneId }: { zoneId: ParkZoneId }) {
  return <TrashCan theme={THEMES[zoneId]()} />
}
