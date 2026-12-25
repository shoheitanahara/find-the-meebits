/**
 * 美術館 / Trait Hunt の看板とタイトル壁。
 * 立て看板はすべて同じ作り（床置きの台座・2 本の支柱・枠つきの板）で、文字は必ず板の面に載せる。
 */
import { useEffect, useMemo } from 'react'
import { isMatchHallVenue } from '../game/venueConfig'
import { mergeStatic, staticBox } from './staticGeometry'
import { Text } from './WorldText'
import { RULE_BOARD, SIGNBOARD_POSITION, STAGE } from './worldLandmarks'

type SignPalette = { panel: string; frame: string; ink: string; subInk: string; accent: string }

const MUSEUM_PALETTE: SignPalette = {
  panel: '#f6f3ec',
  frame: '#2a2622',
  ink: '#1b1816',
  subInk: '#5b544d',
  accent: '#1b1816',
}
const MATCH_HALL_PALETTE: SignPalette = {
  panel: '#10222f',
  frame: '#4f7486',
  ink: '#eef8fc',
  subInk: '#a9c6d3',
  accent: '#5ee0ff',
}

/** 会話できる相手の上に出る赤い印と同じ色 */
const RED_DOT = '#b91c1c'

/** 板の表面。文字はここから 6mm だけ手前（離すと浮いて見え、同じ面だとちらつく） */
const PANEL_FRONT = 0.04
const PRINT_Z = PANEL_FRONT + 0.006
const FRAME_WIDTH = 0.035
const MARGIN = 0.2

function buildStandGeometry(width: number, height: number, bottom: number, palette: SignPalette) {
  const centerY = bottom + height / 2
  const postHeight = bottom + height * 0.7
  const posts = [-1, 1].flatMap((side) => {
    const x = side * (width / 2 - 0.26)
    return [
      staticBox([0.34, 0.05, 0.56], [x, 0.045, -0.06], palette.frame),
      staticBox([0.08, postHeight, 0.06], [x, postHeight / 2 + 0.04, -0.06], palette.frame),
    ]
  })
  return mergeStatic([
    ...posts,
    staticBox([width + FRAME_WIDTH * 2, height + FRAME_WIDTH * 2, 0.05], [0, centerY, -0.012], palette.frame),
    staticBox([width, height, 0.05], [0, centerY, PANEL_FRONT - 0.025], palette.panel),
    // 見出しの上の短い線
    staticBox([0.3, 0.028, 0.01], [-width / 2 + MARGIN + 0.15, bottom + height - MARGIN, PANEL_FRONT], palette.accent),
  ])
}

type StandProps = {
  position: readonly [number, number, number]
  rotationY?: number
  width: number
  height: number
  bottom: number
  title: string
  titleSize: number
  /** 見出しの行数（本文の位置を決める） */
  titleLines?: number
  body: string
  bodySize: number
  palette: SignPalette
  children?: React.ReactNode
}

function SignStand({
  position,
  rotationY = 0,
  width,
  height,
  bottom,
  title,
  titleSize,
  titleLines = 1,
  body,
  bodySize,
  palette,
  children,
}: StandProps) {
  const geometry = useMemo(
    () => buildStandGeometry(width, height, bottom, palette),
    [width, height, bottom, palette],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  const left = -width / 2 + MARGIN
  const titleY = bottom + height - MARGIN - 0.1
  const maxWidth = width - MARGIN * 2

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh castShadow receiveShadow geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.72} />
      </mesh>
      <Text
        color={palette.ink}
        fontSize={titleSize}
        lineHeight={1.08}
        letterSpacing={-0.01}
        maxWidth={maxWidth}
        anchorX="left"
        anchorY="top"
        position={[left, titleY, PRINT_Z]}
      >
        {title}
      </Text>
      <Text
        color={palette.subInk}
        fontSize={bodySize}
        lineHeight={1.5}
        maxWidth={maxWidth}
        anchorX="left"
        anchorY="top"
        position={[left, titleY - titleSize * 1.08 * titleLines - 0.1, PRINT_Z]}
      >
        {body}
      </Text>
      {children}
    </group>
  )
}

/** 入口の左右の看板（左 = ゲーム名、右 = 遊び方） */
function EntranceSigns({ palette, matchHall }: { palette: SignPalette; matchHall: boolean }) {
  const { z, panelWidth: width, offsetX } = RULE_BOARD
  const shared = { width, height: 1.7, bottom: 0.42, palette }
  return (
    <>
      <SignStand
        {...shared}
        position={[-offsetX, 0, z]}
        title={matchHall ? 'Trait\nHunt' : 'Find the\nMeebit'}
        titleSize={0.31}
        titleLines={2}
        body={matchHall ? 'Spot the trait\nin the crowd.' : 'Your target is\nin the crowd.'}
        bodySize={0.15}
      />
      <SignStand
        {...shared}
        position={[offsetX, 0, z]}
        title="How to play"
        titleSize={0.24}
        body={'1   Check your target\n2   Walk the gallery\n3   Talk at the red dot'}
        bodySize={0.15}
      >
        {/* 3 行目の右に、実物と同じ赤い印 */}
        <mesh position={[width / 2 - 0.2, 0.9, PRINT_Z]}>
          <circleGeometry args={[0.07, 24]} />
          <meshStandardMaterial color={RED_DOT} roughness={0.9} />
        </mesh>
      </SignStand>
    </>
  )
}

/** 中央の通路をはさむ 2 枚のタイトル壁。文字は左右の壁に半分ずつ載せる */
function TitleStage({ palette, matchHall }: { palette: SignPalette; matchHall: boolean }) {
  const { z, totalWidth, depth, gap } = STAGE
  const wingWidth = (totalWidth - gap) / 2
  const offsetX = gap / 2 + wingWidth / 2
  const wallHeight = 1.7
  const wallZ = -depth / 2 + 0.6
  const wallDepth = 0.4
  const top = 0.34

  const geometry = useMemo(
    () =>
      mergeStatic(
        [-offsetX, offsetX].flatMap((x) => [
          // 足元を引っ込めた低い台と、その上のタイトル壁
          staticBox([wingWidth - 0.24, 0.12, depth - 0.24], [x, 0.06, 0], '#141210'),
          staticBox([wingWidth, top - 0.1, depth], [x, 0.1 + (top - 0.1) / 2, 0], matchHall ? '#1d3442' : '#3a3530'),
          staticBox([wingWidth - 0.3, wallHeight, wallDepth], [x, top + wallHeight / 2 - 0.01, wallZ], palette.panel),
          staticBox([wingWidth - 0.24, 0.06, wallDepth + 0.06], [x, top + wallHeight + 0.02, wallZ], palette.frame),
        ]),
      ),
    [depth, matchHall, offsetX, palette, wingWidth],
  )
  useEffect(() => () => geometry.dispose(), [geometry])

  const words = matchHall ? ['TRAIT', 'HUNT'] : ['FIND THE', 'MEEBIT']
  return (
    <group position={[0, 0, z]}>
      <mesh castShadow receiveShadow geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.76} />
      </mesh>
      {words.map((word, i) => (
        <Text
          key={word}
          color={palette.ink}
          fontSize={matchHall ? 0.95 : 0.74}
          letterSpacing={0.01}
          anchorX="center"
          anchorY="middle"
          position={[i === 0 ? -offsetX : offsetX, top + wallHeight / 2, wallZ + wallDepth / 2 + 0.006]}
        >
          {word}
        </Text>
      ))}
    </group>
  )
}

export function MuseumSigns() {
  const matchHall = isMatchHallVenue()
  const palette = matchHall ? MATCH_HALL_PALETTE : MUSEUM_PALETTE
  return (
    <group>
      <EntranceSigns palette={palette} matchHall={matchHall} />
      <TitleStage palette={palette} matchHall={matchHall} />
      <SignStand
        position={SIGNBOARD_POSITION}
        rotationY={0.45}
        width={3.5}
        height={1.3}
        bottom={0.42}
        title="No name labels here"
        titleSize={0.25}
        body={'Walk up to a Meebit and talk\nto find out who it is.'}
        bodySize={0.16}
        palette={palette}
      />
    </group>
  )
}
