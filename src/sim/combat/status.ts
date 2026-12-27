// 적의 상태 이상(06의 11.2절). 남은 시간은 세계 틱으로 센다.
import { enemyOf } from '../../data/enemies.ts'
import { WEIGHT } from '../../data/fling.ts'
import { STATUS_IDS, type StatusId } from '../../shared/ids.ts'
import type { EnemyState } from '../ai/enemyState.ts'

const slotOf = (enemy: EnemyState, status: StatusId) => enemy.statuses[STATUS_IDS.indexOf(status)]

export const hasStatus = (enemy: EnemyState, status: StatusId): boolean =>
  slotOf(enemy, status).left > 0

export const statusLeft = (enemy: EnemyState, status: StatusId): number =>
  slotOf(enemy, status).left

export const statusPower = (enemy: EnemyState, status: StatusId): number => {
  const { left, power } = slotOf(enemy, status)
  return left > 0 ? power : 0
}

/** 상태를 건다. 둔화와 젖음의 `power`는 비율, 불붙음의 `power`는 30틱마다의 피해다. 이미 걸려 있으면 남은 시간이 긴 쪽을 남긴다. 면역이면 false */
export function addStatus(enemy: EnemyState, status: StatusId, ticks: number, power = 0): boolean {
  if (enemyOf(enemy.id).immune.includes(status)) return false
  if (status === 'status.stagger' && enemy.plates > 0) return false
  const slot = slotOf(enemy, status)
  if (slot.left < ticks) {
    slot.left = ticks
    slot.power = power
  }
  return true
}

/** 밀거나 끈다. 총 (dx, dz) m를 `ticks`세계 틱에 나눠 옮긴다. 새 힘이 앞의 것을 바꾼다 */
export function displace(enemy: EnemyState, dx: number, dz: number, ticks: number): boolean {
  const slot = slotOf(enemy, 'status.displaced')
  if (enemyOf(enemy.id).immune.includes('status.displaced')) return false
  slot.left = ticks
  enemy.push.x = dx / ticks
  enemy.push.z = dz / ticks
  enemy.push.left = ticks
  return true
}

/** `facing`으로 `away` m를 민다. 가벼운 몸은 더, 무거운 몸은 덜 밀린다. 끌어 옮기는 것은 `displace`를 쓴다 */
export const shove = (enemy: EnemyState, facing: number, away: number, ticks: number): boolean => {
  const gone = away * WEIGHT[enemyOf(enemy.id).weight ?? 'normal']
  return displace(enemy, gone * Math.cos(facing), gone * Math.sin(facing), ticks)
}

/** 경직, 기절, 그로기, 강제 이동. 이 동안 적은 행동하지 못한다 */
export const isDisabled = (enemy: EnemyState): boolean =>
  hasStatus(enemy, 'status.stagger') ||
  hasStatus(enemy, 'status.groggy') ||
  hasStatus(enemy, 'status.stun') ||
  hasStatus(enemy, 'status.displaced')

export function ageStatuses(enemy: EnemyState): void {
  for (const status of enemy.statuses) if (status.left > 0) status.left -= 1
}
