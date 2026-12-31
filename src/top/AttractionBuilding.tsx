import { useTexture } from '@react-three/drei'
import { Text } from '../world/WorldText'
import { useFrame } from '@react-three/fiber'
import { Suspense, useMemo, useRef, type ReactNode } from 'react'
import type { Mesh } from 'three'
import type { Attraction } from './topConfig'
import { VisitPassPromoBoard } from './VisitPassPromoBoard'
import { TiledBlock } from './TiledBlock'
import { JerryMountainLandmark } from './JerryMountainLandmark'
import { buildEighthStreetModel, EIGHTH_STREET_ICON } from './landmarks/eighthStreetModel'
import { buildHipHopClubModel } from './landmarks/hipHopClubModel'
import { buildJazzBarModel } from './landmarks/jazzBarModel'
import { buildPodcastStudioModel } from './landmarks/podcastStudioModel'
import {
  LANDMARK_LAYOUT,
  type LandmarkEntrance,
  type LandmarkIconPlacement,
} from './landmarks/landmarkParts'
import { buildLearnArtModel } from './landmarks/learnArtModel'
import {
  buildMeetSergitoModel,
  SERGITO_ICON,
  SERGITO_STATUE_BASE_Y,
} from './landmarks/meetSergitoModel'
import { buildOpenSeaMarketModel, getOpenSeaStatues } from './landmarks/openSeaMarketModel'
import { buildShoreFishingModel } from './landmarks/shoreFishingModel'
import { SpaceStationLandmark, StarlightBayLandmark } from './landmarks/SpaceLandmarks'
import { buildShootingGalleryModel, SHOOTING_TARGET } from './landmarks/shootingGalleryModel'
import { buildRunwayModel } from './landmarks/runwayModel'
import { buildLookLockerModel } from './landmarks/lookLockerModel'
import { buildPhotoBoothModel } from './landmarks/photoBoothModel'
import { SERGITO_MEEBIT_ID } from '../meetSergito/config'
import { VrmSculpture } from '../world/VrmSculpture'
import type { VoxelModel } from './voxel/voxelBuilder'
import { VoxelModelMesh, type VoxelBuildingLook } from './voxel/VoxelModelMesh'
import { getEntranceHollowMaterial } from './entranceHollow'
import { getFinishMaterial } from './voxel/buildingFinish'
import { OCCLUDER_USER_DATA } from '../world/CameraOcclusionFader'

/**
 * Park アトラクションのランドマーク入口。
 * - find: ドーム付き美術館
 * - traits: 白い船体の宇宙ステーション
 * - street: L字レンガ町屋＋アーチ
 * - mountain: ボクセル山エントランス（Mt. Meeb）
 * - neon: ゼリーのブロックを積んだ小山（Jerry Mountain）
 * - runway: 暗いパビリオン＋発光ランウェイ
 * - closet: カルチャー調のルックロッカー（きせかえ試着室）
 * - sergito: シーエリアの工房（Meet Sergito）
 * - fishing: シーエリア西のショアフィッシング
 * - opensea: シーエリア中央の OpenSea Market
 * - shooting: マウンテンエリアのロッジの射的バー
 * - starlight: アストロ中央の発着ベイ（屋根のレールに船）
 * - cinema: アストロ西のドキュメンタリー映画館
 * - learnArt: Music & Art 中央の現代アート上映
 * - jazzBar: Music & Art 東のジャズバー
 * - podcast: プラザ西のポッドキャストスタジオ
 * - pfp: カルチャー東のフォトブース
 */
export function AttractionBuilding({
  attraction,
  locale,
}: {
  attraction: Attraction
  locale: 'en' | 'ja'
}) {
  const accent =
    attraction.id === 'find'
      ? '#d4b46a'
      : attraction.id === 'traits'
        ? '#5ee0ff'
        : attraction.id === 'street'
          ? '#c9a46a'
          : attraction.id === 'neon'
            ? '#ff2bd6'
            : attraction.id === 'runway'
              ? '#f0f0f0'
              : attraction.id === 'closet'
                ? '#8eb4e8'
                : attraction.id === 'sergito'
                  ? '#d4a060'
                  : attraction.id === 'fishing'
                    ? '#7ec8e8'
                    : attraction.id === 'opensea'
                      ? '#2081e2'
                      : attraction.id === 'shooting'
                        ? '#e8b060'
                        : attraction.id === 'starlight'
                          ? '#5ce0ff'
                          : attraction.id === 'cinema'
                            ? '#5ce0ff'
                          : attraction.id === 'podcast'
                            ? '#b8763a'
                          : attraction.id === 'hiphop'
                            ? '#e85cff'
                          : attraction.id === 'learnArt'
                            ? '#d8c8a8'
                          : attraction.id === 'jazzBar'
                            ? '#4a8cff'
                          : attraction.id === 'pfp'
                            ? '#8eb4e8'
                            : '#c4a060'
  const frontZ = attraction.footprint.halfDepth

  return (
    <group position={[attraction.x, 0, attraction.z]} userData={OCCLUDER_USER_DATA}>
      {attraction.id === 'find' ? (
        <MuseumLandmark color={attraction.color} roofColor={attraction.roofColor} accent={accent} />
      ) : attraction.id === 'traits' ? (
        <SpaceStationLandmark footprint={attraction.footprint} />
      ) : attraction.id === 'street' ? (
        <VoxelLandmark
          build={buildEighthStreetModel}
          footprint={attraction.footprint}
          icon={EIGHTH_STREET_ICON}
          iconLightColor="#ffd2a8"
        />
      ) : attraction.id === 'neon' ? (
        <JerryMountainLandmark accent={accent} footprint={attraction.footprint} />
      ) : attraction.id === 'runway' ? (
        <VoxelLandmark build={buildRunwayModel} footprint={attraction.footprint} />
      ) : attraction.id === 'closet' ? (
        <VoxelLandmark build={buildLookLockerModel} footprint={attraction.footprint} />
      ) : attraction.id === 'sergito' ? (
        <VoxelLandmark
          build={buildMeetSergitoModel}
          footprint={attraction.footprint}
          icon={SERGITO_ICON}
          iconLightColor="#ffd8a8"
        >
          {/* 切り株の台座に立つ木彫りの Sergito（正面を向かせる） */}
          <VrmSculpture
            meebitId={SERGITO_MEEBIT_ID}
            position={[SERGITO_ICON.x, SERGITO_STATUE_BASE_Y, SERGITO_ICON.z]}
            pedestal="light"
            facingY={0}
            sculptureTone="wood"
            hidePedestal
          />
        </VoxelLandmark>
      ) : attraction.id === 'fishing' ? (
        <VoxelLandmark build={buildShoreFishingModel} footprint={attraction.footprint} />
      ) : attraction.id === 'opensea' ? (
        <VoxelLandmark build={buildOpenSeaMarketModel} footprint={attraction.footprint}>
          {getOpenSeaStatues(attraction.footprint.doorHalfWidth).map((statue) => (
            <VrmSculpture
              key={statue.meebitId}
              meebitId={statue.meebitId}
              position={statue.position}
              pedestal="light"
              facingY={0}
              hidePedestal
              scale={OPEN_SEA_STATUE_SCALE}
            />
          ))}
        </VoxelLandmark>
      ) : attraction.id === 'shooting' ? (
        <VoxelLandmark build={buildShootingGalleryModel} footprint={attraction.footprint}>
          <ShootingGalleryTarget />
        </VoxelLandmark>
      ) : attraction.id === 'starlight' ? (
        <StarlightBayLandmark footprint={attraction.footprint} />
      ) : attraction.id === 'cinema' ? (
        <CinemaLandmark color={attraction.color} accent={accent} />
      ) : attraction.id === 'podcast' ? (
        <VoxelLandmark build={buildPodcastStudioModel} footprint={attraction.footprint} />
      ) : attraction.id === 'hiphop' ? (
        <VoxelLandmark build={buildHipHopClubModel} footprint={attraction.footprint} />
      ) : attraction.id === 'learnArt' ? (
        <VoxelLandmark build={buildLearnArtModel} footprint={attraction.footprint} />
      ) : attraction.id === 'jazzBar' ? (
        <VoxelLandmark build={buildJazzBarModel} footprint={attraction.footprint} />
      ) : attraction.id === 'pfp' ? (
        <VoxelLandmark build={buildPhotoBoothModel} footprint={attraction.footprint} />
      ) : (
        <MountainLandmark
          color={attraction.color}
          snowColor={attraction.roofColor}
          accent={accent}
          footprint={attraction.footprint}
        />
      )}

      <EntrancePortal
        accent={accent}
        frontZ={frontZ}
        doorHalfWidth={attraction.footprint.doorHalfWidth}
      />
      <TitleBanner
        attraction={attraction}
        accent={accent}
        locale={locale}
        y={LANDMARK_LAYOUT.bannerY}
        z={frontZ + LANDMARK_LAYOUT.bannerZOffset}
      />
      <pointLight position={[0, 2.4, frontZ + 1.4]} intensity={12} distance={12} color={accent} />
      {attraction.id === 'pfp' && !attraction.underConstruction ? (
        <VisitPassPromoBoard
          position={[attraction.infoBoardLocal[0], 0, attraction.infoBoardLocal[1]]}
          accentColor={accent}
          locale={locale}
        />
      ) : (
        <AttractionInfoBoard
          position={[attraction.infoBoardLocal[0], 0, attraction.infoBoardLocal[1]]}
          accentColor={accent}
          description={attraction.description[locale]}
          heading={attraction.storyTitle[locale]}
          locale={locale}
          underConstruction={attraction.underConstruction}
        />
      )}
    </group>
  )
}

/** ボクセル風の山エントランス（基壇＋積みブロック＋雪頂） */
function MountainLandmark({
  color: _color,
  snowColor: _snowColor,
  accent,
  footprint,
}: {
  color: string
  snowColor: string
  accent: string
  footprint: Attraction['footprint']
}) {
  const tiers: Array<{
    y: number
    w: number
    d: number
    h: number
    kind: 'dirt' | 'grass' | 'stone' | 'snow'
  }> = [
    { y: 0.45, w: 7.2, d: 7.4, h: 0.9, kind: 'dirt' },
    { y: 1.35, w: 6.2, d: 6.4, h: 1.0, kind: 'grass' },
    { y: 2.4, w: 5.0, d: 5.1, h: 1.1, kind: 'grass' },
    { y: 3.45, w: 3.8, d: 3.9, h: 1.0, kind: 'stone' },
    { y: 4.4, w: 2.6, d: 2.7, h: 0.95, kind: 'stone' },
    { y: 5.25, w: 1.7, d: 1.8, h: 0.8, kind: 'snow' },
  ]

  return (
    <group>
      {tiers.map((tier, index) => (
        <TiledBlock key={index} position={[0, tier.y, -0.35]} size={[tier.w, tier.h, tier.d]} kind={tier.kind} />
      ))}
      {/* 脇の岩塊 */}
      <TiledBlock position={[-2.8, 1.5, -1.4]} size={[2.4, 2.8, 3.2]} kind="stone" />
      <TiledBlock position={[2.6, 1.3, -1.0]} size={[2.1, 2.4, 2.8]} kind="dirt" />
      {/* 山頂旗 */}
      <mesh position={[0, 5.85, -0.2]} castShadow material={getFinishMaterial({ finish: 'metal', color: '#d8c8a0' })}>
        <cylinderGeometry args={[0.06, 0.07, 1.4, 8]} />
      </mesh>
      <mesh position={[0.45, 6.35, -0.2]} castShadow>
        <boxGeometry args={[0.9, 0.55, 0.06]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.35} />
      </mesh>
      <MountainTrailPortal
        frontZ={footprint.halfDepth}
        doorHalfWidth={footprint.doorHalfWidth}
        accent={accent}
      />
    </group>
  )
}

/**
 * Mt. Meeb の入口: 石の柱とまぐさ石の坑道ゲート。
 * 扉板が山の手前に浮いて見えないよう、扉の左右と上を石で囲む。
 */
function MountainTrailPortal({
  frontZ,
  doorHalfWidth,
  accent,
}: {
  frontZ: number
  doorHalfWidth: number
  accent: string
}) {
  const pillarWidth = 0.7
  const depth = 1.3
  const height = 3.3
  const x = doorHalfWidth + pillarWidth / 2
  const z = frontZ - depth / 2
  return (
    <group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <TiledBlock position={[side * x, height / 2, z]} size={[pillarWidth, height, depth]} kind="stone" />
          {/* 柱の足元の石 */}
          <TiledBlock position={[side * (x + 0.35), 0.3, z + 0.1]} size={[0.6, 0.6, 0.8]} kind="stone" />
          {/* 柱のランタン（点滅なし） */}
          <mesh position={[side * (x + pillarWidth / 2 + 0.08), 2.55, frontZ - 0.2]}>
            <boxGeometry args={[0.2, 0.28, 0.2]} />
            <meshStandardMaterial
              color="#ffd8a0"
              emissive="#ffb860"
              emissiveIntensity={1.2}
              roughness={0.5}
            />
          </mesh>
        </group>
      ))}
      {/* まぐさ石と木の梁 */}
      <TiledBlock position={[0, height + 0.25, z]} size={[doorHalfWidth * 2 + pillarWidth * 2 + 0.3, 0.5, depth]} kind="stone" />
      <mesh position={[0, height - 0.1, frontZ - 0.02]} castShadow material={getFinishMaterial({ finish: 'wood', color: '#5a4030', box: [doorHalfWidth * 2 + 0.1, 0.2, 0.2] })}>
        <boxGeometry args={[doorHalfWidth * 2 + 0.1, 0.2, 0.2]} />
      </mesh>
      <pointLight position={[0, 2.6, frontZ + 0.8]} intensity={4} distance={6} color={accent} />
    </group>
  )
}

/** 美術館: 広い基壇・両翼・中央ドーム */
function MuseumLandmark({
  color,
  roofColor,
  accent,
}: {
  color: string
  roofColor: string
  accent: string
}) {
  return (
    <group>
      {/* 階段 */}
      {[0, 1, 2].map((step) => (
        <mesh
          key={step}
          position={[0, 0.1 + step * 0.14, 3.55 - step * 0.35]}
          castShadow
          receiveShadow
         material={getFinishMaterial({ finish: 'stone', color: '#9a9288', box: [6.2 - step * 0.4, 0.16, 0.7] })}>
          <boxGeometry args={[6.2 - step * 0.4, 0.16, 0.7]} />
        </mesh>
      ))}

      {/* 中央本館 */}
      <mesh position={[0, 2.6, 0]} castShadow receiveShadow material={getFinishMaterial({ finish: 'stone', color: color, box: [6.4, 5.2, 6.2] })}>
        <boxGeometry args={[6.4, 5.2, 6.2]} />
      </mesh>

      {/* 両翼（中央本館 半幅 3.2 に内側を密着） */}
      {[-4.5, 4.5].map((x) => (
        <mesh key={`wing-${x}`} position={[x, 1.7, 0.3]} castShadow receiveShadow material={getFinishMaterial({ finish: 'stone', color: '#c4bdb2', box: [2.6, 3.4, 4.2] })}>
          <boxGeometry args={[2.6, 3.4, 4.2]} />
        </mesh>
      ))}

      {/* コーニス */}
      <mesh position={[0, 5.3, 0]} castShadow material={getFinishMaterial({ finish: 'stone', color: '#e4ddd2', box: [6.8, 0.28, 6.5] })}>
        <boxGeometry args={[6.8, 0.28, 6.5]} />
      </mesh>

      {/* ドーム */}
      <mesh position={[0, 6.55, -0.2]} castShadow material={getFinishMaterial({ finish: 'metal', color: roofColor })}>
        <sphereGeometry args={[2.15, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
      </mesh>
      <mesh position={[0, 7.85, -0.2]} castShadow material={getFinishMaterial({ finish: 'metal', color: accent })}>
        <cylinderGeometry args={[0.22, 0.28, 0.7, 12]} />
      </mesh>
      <mesh position={[0, 8.35, -0.2]} castShadow>
        <sphereGeometry args={[0.28, 12, 10]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.55}
          metalness={0.6}
          roughness={0.3}
        />
      </mesh>

      {/* 列柱 */}
      {[-2.4, -0.8, 0.8, 2.4].map((x) => (
        <group key={`col-${x}`} position={[x, 0, 3.15]}>
          <mesh position={[0, 0.35, 0]} castShadow material={getFinishMaterial({ finish: 'stone', color: '#cfc6b8', box: [0.48, 0.25, 0.48] })}>
            <boxGeometry args={[0.48, 0.25, 0.48]} />
          </mesh>
          <mesh position={[0, 2.5, 0]} castShadow material={getFinishMaterial({ finish: 'stone', color: '#ebe4d8' })}>
            <cylinderGeometry args={[0.18, 0.22, 4.0, 14]} />
          </mesh>
          <mesh position={[0, 4.6, 0]} castShadow material={getFinishMaterial({ finish: 'stone', color: '#cfc6b8', box: [0.46, 0.22, 0.46] })}>
            <boxGeometry args={[0.46, 0.22, 0.46]} />
          </mesh>
        </group>
      ))}

      {/* ペディメント帯 */}
      <mesh position={[0, 5.55, 3.15]} castShadow material={getFinishMaterial({ finish: 'stone', color: '#d8d0c4', box: [5.8, 0.55, 0.35] })}>
        <boxGeometry args={[5.8, 0.55, 0.35]} />
      </mesh>
      <mesh position={[0, 5.55, 3.35]}>
        <boxGeometry args={[5.2, 0.08, 0.06]} />
        <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.4} />
      </mesh>
    </group>
  )
}

// Sea エリアに入る前に読み込んでおく
useTexture.preload('/brand-opensea-floor.png')

/** 展示ニッチに収まる、等身大に近い大きさ */
const OPEN_SEA_STATUE_SCALE = 0.98
/** ロゴ画像は 1024×266 */
const OPEN_SEA_LOGO_WIDTH = 2.7

/** OpenSea Market の看板の文字。ロゴと MARKET を 1 行に並べる */
function OpenSeaBannerTitle() {
  const map = useTexture('/brand-opensea-floor.png')
  return (
    <group position={[0, 0.15, 0.13]}>
      <mesh position={[-1.02, 0, 0]}>
        <planeGeometry args={[OPEN_SEA_LOGO_WIDTH, OPEN_SEA_LOGO_WIDTH * (266 / 1024)]} />
        <meshBasicMaterial map={map} transparent toneMapped={false} />
      </mesh>
      <Text position={[0.5, 0, 0]} fontSize={0.42} color="#ffffff" anchorX="left" anchorY="middle">
        MARKET
      </Text>
    </group>
  )
}

/**
 * 電球が一列に流れるチェイスライト。
 * 材質は各電球で1つずつ・ジオメトリは共有して軽さを保つ。
 */
function ChaseLights({
  xs,
  y,
  z,
  color,
}: {
  xs: number[]
  y: number
  z: number
  color: string
}) {
  const refs = useRef<Array<Mesh | null>>([])

  useFrame((state) => {
    const step = Math.floor(state.clock.elapsedTime * 7)
    refs.current.forEach((mesh, i) => {
      const mat = mesh?.material as { emissiveIntensity?: number } | undefined
      if (!mat) return
      // 3つおきに明るい「流れ」を作る
      mat.emissiveIntensity = (step + i) % 3 === 0 ? 1.9 : 0.35
    })
  })

  return (
    <>
      {xs.map((x, i) => (
        <mesh
          key={`chase-${x}`}
          ref={(el) => {
            refs.current[i] = el
          }}
          position={[x, y, z]}
        >
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} />
        </mesh>
      ))}
    </>
  )
}

/** Astro 西棟: クラシック映画館（キャノピー・マーキー文字・チケット・ポスター列）— 宇宙地区の青シアン */
function CinemaLandmark({ color, accent }: { color: string; accent: string }) {
  const hull = '#0e1422'
  const panel = '#2a3448'
  const trim = '#1a3048'
  const neon = accent
  const bulb = '#b8f0ff'
  const marqueeLetters = [-2.35, -1.4, -0.45, 0.45, 1.4, 2.35]
  return (
    <group>
      {/* 基壇 */}
      <mesh position={[0, 0.14, 0]} receiveShadow material={getFinishMaterial({ finish: 'lacquer', color: hull, box: [7.6, 0.28, 6.8] })}>
        <boxGeometry args={[7.6, 0.28, 6.8]} />
      </mesh>
      {/* 本館 */}
      <mesh position={[0, 2.05, -0.45]} castShadow receiveShadow material={getFinishMaterial({ finish: 'lacquer', color: color, box: [6.4, 3.8, 5.6] })}>
        <boxGeometry args={[6.4, 3.8, 5.6]} />
      </mesh>
      {/* 上部パラペット＋センタークレスト */}
      <mesh position={[0, 4.15, -0.45]} castShadow material={getFinishMaterial({ finish: 'metal', color: panel, box: [6.9, 0.42, 6.0] })}>
        <boxGeometry args={[6.9, 0.42, 6.0]} />
      </mesh>
      <mesh position={[0, 4.7, 2.0]} castShadow material={getFinishMaterial({ finish: 'lacquer', color: trim, box: [1.1, 0.85, 0.45] })}>
        <boxGeometry args={[1.1, 0.85, 0.45]} />
      </mesh>
      <mesh position={[0, 5.2, 2.0]}>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshStandardMaterial color={neon} emissive={neon} emissiveIntensity={0.55} />
      </mesh>
      {/* 正面階段（広め） */}
      {[0, 1, 2, 3].map((step) => (
        <mesh key={step} position={[0, 0.14 + step * 0.16, 3.05 - step * 0.26]} castShadow receiveShadow material={getFinishMaterial({ finish: 'stone', color: '#1a2434', box: [5.0 - step * 0.32, 0.15, 0.52] })}>
          <boxGeometry args={[5.0 - step * 0.32, 0.15, 0.52]} />
        </mesh>
      ))}
      {/* チケットブース */}
      <mesh position={[-2.55, 1.15, 2.45]} castShadow material={getFinishMaterial({ finish: 'metal', color: panel, box: [1.65, 1.9, 1.25] })}>
        <boxGeometry args={[1.65, 1.9, 1.25]} />
      </mesh>
      <mesh position={[-2.55, 1.45, 3.1]}>
        <planeGeometry args={[1.15, 0.75]} />
        <meshStandardMaterial color="#061018" emissive={neon} emissiveIntensity={0.22} />
      </mesh>
      <mesh position={[-2.55, 2.25, 3.08]}>
        <boxGeometry args={[1.2, 0.18, 0.08]} />
        <meshStandardMaterial color={neon} emissive={neon} emissiveIntensity={0.4} />
      </mesh>
      {/* ポスターケース 3連 */}
      {[-1.15, 0.15, 1.45].map((x, i) => (
        <group key={`poster-${x}`} position={[x, 2.25, 2.55]}>
          <mesh castShadow material={getFinishMaterial({ finish: 'lacquer', color: '#121820', box: [0.95, 1.55, 0.14] })}>
            <boxGeometry args={[0.95, 1.55, 0.14]} />
          </mesh>
          <mesh position={[0, 0, 0.08]}>
            <planeGeometry args={[0.76, 1.28]} />
            <meshStandardMaterial
              color={i === 1 ? trim : '#152030'}
              emissive={neon}
              emissiveIntensity={0.1 + i * 0.04}
            />
          </mesh>
        </group>
      ))}
      {/* キャノピー */}
      <mesh position={[0, 3.15, 2.85]} castShadow material={getFinishMaterial({ finish: 'lacquer', color: '#101820', box: [6.4, 0.18, 1.8] })}>
        <boxGeometry args={[6.4, 0.18, 1.8]} />
      </mesh>
      {/* 点灯マーキー本体 */}
      <mesh position={[0, 3.65, 2.55]} castShadow>
        <boxGeometry args={[6.0, 0.85, 1.5]} />
        <meshStandardMaterial color={neon} emissive={neon} emissiveIntensity={0.72} roughness={0.28} />
      </mesh>
      {/* マーキー文字ブロック */}
      {marqueeLetters.map((x, i) => (
        <mesh key={`letter-${x}`} position={[x, 3.68, 3.28]}>
          <boxGeometry args={[0.55, 0.42, 0.08]} />
          <meshStandardMaterial
            color="#0a1018"
            emissive={i % 2 === 0 ? '#e8fbff' : '#9ae8ff'}
            emissiveIntensity={0.35}
          />
        </mesh>
      ))}
      {/* 下縁の球電球（順番に流れるチェイスライト）。入口の真上は空けて左右に寄せる */}
      <ChaseLights xs={[-2.7, -2.25, -1.8]} y={2.85} z={3.55} color={bulb} />
      <ChaseLights xs={[1.8, 2.25, 2.7]} y={2.85} z={3.55} color={bulb} />
      {/* 入口アーチ＋枠 */}
      <mesh position={[0, 1.45, 2.7]} castShadow material={getFinishMaterial({ finish: 'lacquer', color: '#060a12', box: [2.55, 2.5, 0.4] })}>
        <boxGeometry args={[2.55, 2.5, 0.4]} />
      </mesh>
      <mesh position={[0, 2.85, 2.72]} material={getFinishMaterial({ finish: 'lacquer', color: trim, box: [2.85, 0.32, 0.45] })}>
        <boxGeometry args={[2.85, 0.32, 0.45]} />
      </mesh>
      {/* 柱装飾 */}
      {[-3.1, 3.1].map((x) => (
        <group key={`col-${x}`}>
          <mesh position={[x, 2.0, 2.15]} castShadow material={getFinishMaterial({ finish: 'metal', color: panel })}>
            <cylinderGeometry args={[0.22, 0.26, 3.6, 10]} />
          </mesh>
          <mesh position={[x, 3.95, 2.15]}>
            <boxGeometry args={[0.55, 0.22, 0.55]} />
            <meshStandardMaterial color={neon} emissive={neon} emissiveIntensity={0.25} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 3.55, 3.4]} intensity={18} distance={14} color={neon} />
      <pointLight position={[-2.55, 1.55, 3.3]} intensity={7} distance={7} color={bulb} />
    </group>
  )
}

/** 看板の下端より下を陰にする（addEntrance の張り出しの高さ） */
const BUILDING_LOOK: VoxelBuildingLook = { eaveY: LANDMARK_LAYOUT.doorHeight + 0.2 }

/** 射的場の妻に掛ける、同心円の木の的 */
function ShootingGalleryTarget() {
  const { y, z, radius } = SHOOTING_TARGET
  return (
    <group position={[0, y, z]} rotation={[Math.PI / 2, 0, 0]}>
      {['#e2d6bc', '#a83c35', '#e2d6bc', '#c49a52'].map((color, i) => (
        <mesh
          key={i}
          position={[0, i * 0.025, 0]}
          material={getFinishMaterial({ finish: i === 3 ? 'metal' : 'wood', color })}
          castShadow={i === 0}
        >
          <cylinderGeometry args={[radius * (1 - i * 0.26), radius * (1 - i * 0.26), 0.08, 32]} />
        </mesh>
      ))}
    </group>
  )
}

/** テーマ彫刻を正面やや上から照らすライト */
const ICON_LIGHT = { height: 2.6, forward: 1.9, intensity: 16, distance: 9 } as const

/**
 * ボクセルモデルの建物（1棟＝通常＋発光の2バッチ）。
 * 形の定義は landmarks/*Model.ts、ここは描画と彫刻用ライトだけ。
 */
function VoxelLandmark({
  build,
  footprint,
  icon,
  iconLightColor,
  children,
}: {
  build: (entrance: LandmarkEntrance) => VoxelModel
  footprint: Attraction['footprint']
  /** 建物横のテーマ彫刻（省略可） */
  icon?: LandmarkIconPlacement
  iconLightColor?: string
  /** ボクセル以外の付属物（ロゴ画像・VRM 像など） */
  children?: ReactNode
}) {
  const { doorHalfWidth, halfDepth } = footprint
  const model = useMemo(
    () => build({ doorHalfWidth, frontZ: halfDepth }),
    [build, doorHalfWidth, halfDepth],
  )

  return (
    <group>
      <VoxelModelMesh model={model} building={BUILDING_LOOK} />
      {children}
      {icon ? (
        <pointLight
          position={[icon.x, ICON_LIGHT.height, icon.z + ICON_LIGHT.forward]}
          intensity={ICON_LIGHT.intensity}
          distance={ICON_LIGHT.distance}
          color={iconLightColor ?? '#fff2e0'}
        />
      ) : null}
    </group>
  )
}

function EntrancePortal({
  accent,
  frontZ,
  doorHalfWidth,
}: {
  accent: string
  frontZ: number
  doorHalfWidth: number
}) {
  const doorW = doorHalfWidth * 2
  return (
    <group position={[0, 0, frontZ]}>
      <mesh position={[0, 0.12, 0.35]} receiveShadow material={getFinishMaterial({ finish: 'stone', color: '#101014', box: [doorW + 0.6, 0.24, 1.1] })}>
        <boxGeometry args={[doorW + 0.6, 0.24, 1.1]} />
      </mesh>
      <mesh position={[0, 1.55, 0.02]} castShadow material={getEntranceHollowMaterial(accent, [doorW, 3.1, 0.18])}>
        <boxGeometry args={[doorW, 3.1, 0.18]} />
      </mesh>
      <mesh position={[0, 3.2, 0.12]}>
        <boxGeometry args={[doorW + 0.25, 0.12, 0.14]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.55}
          metalness={0.4}
          roughness={0.4}
        />
      </mesh>
    </group>
  )
}

function TitleBanner({
  attraction,
  accent,
  locale,
  y,
  z,
}: {
  attraction: Attraction
  accent: string
  locale: 'en' | 'ja'
  y: number
  z: number
}) {
  const underConstruction = Boolean(attraction.underConstruction)
  const title = underConstruction
    ? locale === 'ja'
      ? '工事中'
      : 'UNDER CONSTRUCTION'
    : attraction.title
  const subtitle = underConstruction
    ? locale === 'ja'
      ? 'COMING SOON'
      : 'COMING SOON'
    : attraction.subtitle

  return (
    <group position={[0, y, z]}>
      {/* 細い金属の縁 */}
      <mesh
        position={[0, 0, -0.05]}
        material={getFinishMaterial({ finish: 'metal', color: '#6e5f45', box: [5.98, 1.33, 0.2] })}
      >
        <boxGeometry args={[5.98, 1.33, 0.2]} />
      </mesh>
      <mesh castShadow>
        <boxGeometry args={[5.9, 1.25, 0.22]} />
        <meshStandardMaterial
          color={attraction.id === 'opensea' ? '#0c1a2c' : '#0e0c12'}
          emissive={accent}
          emissiveIntensity={attraction.id === 'opensea' ? 0.03 : 0.14}
          roughness={0.48}
          metalness={0.22}
        />
      </mesh>
      {attraction.id === 'opensea' && !underConstruction ? (
        // 画像の読み込み待ちをここで受け止める（シーン全体を止めない）
        <Suspense fallback={null}>
          <OpenSeaBannerTitle />
        </Suspense>
      ) : (
        <Text
          position={[0, 0.14, 0.15]}
          fontSize={underConstruction ? 0.4 : 0.44}
          color="#f6df9d"
          anchorX="center"
          anchorY="middle"
          maxWidth={5.4}
        >
          {title}
        </Text>
      )}
      <Text
        position={[0, -0.38, 0.13]}
        fontSize={0.22}
        color="#c5bda9"
        anchorX="center"
        anchorY="middle"
      >
        {subtitle}
      </Text>
    </group>
  )
}

function AttractionInfoBoard({
  position,
  accentColor,
  description,
  heading,
  locale,
  underConstruction = false,
}: {
  position: [number, number, number]
  accentColor: string
  description: string
  heading: string
  locale: 'en' | 'ja'
  underConstruction?: boolean
}) {
  const displayHeading = underConstruction
    ? locale === 'ja'
      ? '工事中'
      : 'UNDER CONSTRUCTION'
    : heading
  const displayDescription = underConstruction ? '' : description

  return (
    <group position={position}>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow material={getFinishMaterial({ finish: 'stone', color: '#29242c', box: [2.9, 0.24, 1.05] })}>
        <boxGeometry args={[2.9, 0.24, 1.05]} />
      </mesh>
      {[-1.12, 1.12].map((x) => (
        <mesh key={x} position={[x, 1.15, 0]} castShadow material={getFinishMaterial({ finish: 'metal', color: '#a8864d' })}>
          <cylinderGeometry args={[0.055, 0.075, 2.15, 10]} />
        </mesh>
      ))}
      <mesh position={[0, 1.55, 0.04]} castShadow>
        <boxGeometry args={[3.05, 1.58, 0.16]} />
        <meshStandardMaterial
          color="#17151d"
          emissive={accentColor}
          emissiveIntensity={0.08}
          metalness={0.18}
          roughness={0.5}
        />
      </mesh>
      <Text
        position={[0, displayDescription ? 2.06 : 1.55, 0.15]}
        fontSize={displayDescription ? 0.16 : underConstruction ? 0.24 : 0.28}
        color={accentColor}
        anchorX="center"
        anchorY="middle"
        maxWidth={2.7}
        textAlign="center"
        overflowWrap="normal"
        whiteSpace="nowrap"
      >
        {displayHeading}
      </Text>
      {displayDescription ? (
        <Text
          position={[0, 1.36, 0.15]}
          fontSize={0.145}
          lineHeight={1.22}
          color="#f1eadc"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          maxWidth={2.7}
          overflowWrap="normal"
        >
          {displayDescription}
        </Text>
      ) : null}
    </group>
  )
}
