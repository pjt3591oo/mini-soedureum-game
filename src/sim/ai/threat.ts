import { SAFE } from '../../data/player.ts'
import { distance } from '../../shared/math.ts'
import type { SimState } from '../state.ts'

/** 플레이어를 감지한 적이 가까이 있는가(01의 4.5절) */
export const isThreatened = ({ player, enemies }: SimState): boolean =>
  enemies.items.some(
    (enemy) =>
      // 종 안에 숨은 추는 때릴 수 없어도 싸움이 이어진다. 그동안 짐을 고치거나 쉬지 못한다
      enemy.aware && (enemy.hidden || (enemy.isTarget && distance(enemy, player) <= SAFE.distance)),
  )
