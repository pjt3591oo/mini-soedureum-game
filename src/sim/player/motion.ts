// 플레이어 동작 상태 기계의 틀(06의 11.7절).
// 끝이 정해진 동작은 시작한 틱의 `motionTick`이 1이고, `motionTicks`인 틱까지 이어진 뒤 다음 틱에 끝난다.
// 그래서 "n틱째에 판정한다"는 `atMotionTick(player, 'light1', n)`이다.
import { COMBO_TICKS, QUENCH, ROLL } from '../../data/player.ts'
import type { PlayerIntent } from '../../shared/types.ts'
import type { PlayerMotion } from '../view.ts'
import type { PlayerState } from './playerState.ts'

/** 하던 동작을 끊고 새 동작을 시작한다. `swing`·`cast`·`quench`·`glide`는 부른 뒤에 채운다 */
export function startMotion(player: PlayerState, motion: PlayerMotion, ticks: number): void {
  // 회수를 끊고 마신 못물병도 타수를 기다리는 시간을 여기서부터 센다
  if (motion === 'flask' && isLight(player.motion)) player.combo.left = COMBO_TICKS
  player.motion = motion
  player.motionTick = 1
  player.motionTicks = ticks
  player.glide.left = 0
  player.swing = null
  player.cast = null
  player.quench = null
  // 약공격이 아닌 동작 뒤에는 1타부터다. 못물병은 01의 7.1절 목록에 없어 타수를 잇는다
  if (!isLight(motion) && motion !== 'flask') resetCombo(player)
}

/** 동작을 끝내고 선 자세로 돌아간다. 이 틱의 걷기 판정이 `idle`이나 `run`을 고른다 */
export function endMotion(player: PlayerState): void {
  // 다음 타를 기다리는 시간은 회수가 끝난 뒤부터 센다
  if (isLight(player.motion)) player.combo.left = COMBO_TICKS
  player.motion = 'idle'
  player.motionTick = -1
  player.motionTicks = 0
  player.glide.left = 0
  player.swing = null
  player.cast = null
  player.quench = null
}

export function resetCombo(player: PlayerState): void {
  player.combo.next = 0
  player.combo.left = 0
}

export const isLight = (motion: PlayerMotion): boolean =>
  motion === 'light1' || motion === 'light2' || motion === 'light3'

/** 이 틱이 그 동작의 n틱째인가. 히트스톱으로 멈춘 틱은 아니다 */
export const atMotionTick = (player: PlayerState, motion: PlayerMotion, tick: number): boolean =>
  !player.frozen && player.motion === motion && player.motionTick === tick

/** 동작 시계를 1틱 돌린다. 끝났으면 선 자세가 된다 */
export function advanceMotion(player: PlayerState): void {
  const { motion, motionTick, motionTicks } = player
  // 휘두르는 동안에는 `left`가 0이라 타수가 줄지 않는다
  if (player.combo.left > 0 && --player.combo.left === 0) resetCombo(player)
  if (motion === 'idle' || motion === 'run') return
  if (motionTick < motionTicks) {
    player.motionTick += 1
    return
  }
  // 다 모은 강공격은 놓을 때까지 그 자세로 기다린다
  if (motion !== 'charge') endMotion(player)
}

/** 휘두름의 회수를 끊는 입력 */
const CUTS: ReadonlySet<PlayerIntent> = new Set(['roll', 'use', 'flask'])

/** 지금 동작이 이 입력을 받아들이는가. 충전, 열기, 재사용은 보지 않는다 */
export function canStart(player: PlayerState, intent: PlayerIntent): boolean {
  const { motion, motionTick, swing } = player
  switch (motion) {
    case 'idle':
    case 'run':
      return true
    case 'light1':
    case 'light2':
    case 'light3':
    case 'heavy':
      // 타격 판정이 지난 뒤에는 구르기, 담금, 못물병으로 회수를 끊는다. 강공격과 스킬은 회수가 끝나면 나간다
      return CUTS.has(intent) && swing !== null && motionTick > swing.hitTick
    case 'charge':
      return intent !== 'light' && intent !== 'heavy'
    case 'roll':
      return motionTick > ROLL.moveTicks
    case 'quench':
      return intent === 'roll' && motionTick >= QUENCH.recoverTick
    case 'flask':
      return intent === 'roll' || intent === 'use'
    case 'skill':
      return intent === 'roll' && player.isWhirling
    case 'stagger':
    case 'dead':
      return false
  }
}
