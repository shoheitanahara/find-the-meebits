import type { usePopcornCarry } from '../../world/popcorn/usePopcornCarry'
import { DrinkCan, HAND_CAN_SCALE } from './TreatProps'
import { TetheredBalloon } from './TetheredBalloon'

/**
 * プレイヤーの缶（左手）と風船（左手首）。プレイヤー root の子に置く。
 * 位置は usePopcornCarry の follow が毎フレーム合わせる（風船はシーン直下に描く）。
 */
export function CarriedTreats({ carry }: { carry: ReturnType<typeof usePopcornCarry> }) {
  return (
    <>
      <group ref={carry.drinkRef} visible={false}>
        {carry.drink ? <DrinkCan drink={carry.drink} scale={HAND_CAN_SCALE} /> : null}
      </group>
      {carry.balloon ? (
        <TetheredBalloon
          colorId={carry.balloon}
          getAnchor={carry.getBalloonAnchor}
          getBody={carry.getBalloonBody}
          trackPlayer
          seed={0.7}
          length={1.4}
        />
      ) : null}
    </>
  )
}
