import { enemyOf, type FoeId } from '../../data/enemies.ts'
import type { AttackId, EliteId, Medium } from '../../shared/ids.ts'
import { STATUS_IDS } from '../../shared/ids.ts'
import type { BountyId } from '../../shared/quests.ts'
import type { EntityRef, HitSource } from '../../shared/types.ts'
import type { EnemyData } from '../view.ts'

/** 06의 10.3절. `wake`는 막 나타나 움직이지 않는 동안이다 */
export type EnemyMode =
  'wake' | 'idle' | 'chase' | 'circle' | 'windup' | 'strike' | 'recover' | 'disabled' | 'return'

export class EnemyState implements EnemyData {
  alive = false
  gen = 0
  id: FoeId = 'enemy.shambler'
  x = 0
  y = 0
  z = 0
  facing = 0
  px = 0
  py = 0
  pz = 0
  pfacing = 0

  /** 'idle', 'walk', 'stagger', 또는 `공격ID.windup|strike|recover` */
  motion = 'idle'
  motionTick = 0
  motionTicks = 0
  freezeTicks = 0
  frozen = false

  level = 1
  health = 0
  healthMax = 1
  medium: Medium = 'water'
  elite: EliteId | null = null
  /** 되울림의 정예가 하나 더 갖는 성질. 있을 때만 생긴다 */
  declare elite2?: EliteId
  /** 의뢰의 현상범 */
  declare bounty?: BountyId
  plates = 0
  platesMax = 0
  shield = false
  /** 방패가 닳은 정도 0~6 */
  shieldWear = 0
  executable = false
  /** `STATUS_IDS`의 순번마다 한 칸 */
  statuses: { left: number; power: number }[] = STATUS_IDS.map(() => ({ left: 0, power: 0 }))

  // ── 행동 ──
  mode: EnemyMode = 'idle'
  /** 이 상태에 머문 세계 틱 */
  modeTicks = 0
  /** 플레이어를 감지했다 */
  aware = false
  /** 디버그로 세운 과녁. 생각하지 않는다 */
  passive = false
  attack: AttackId | null = null
  hazard: EntityRef | null = null
  /** 마지막 판정이 빗나갔다. 돌진 뒤에 멈추는 틱을 정한다 */
  missed = false
  /** 상태 이상으로 멈춘 남은 세계 틱. 더 긴 것이 새로 걸렸는지 가린다 */
  disabledLeft = 0
  /** 플레이어까지 벽 없이 곧장 갈 수 있다. 몇 틱에 한 번만 다시 잰다 */
  direct = false
  /** 다음 공격을 시작할 수 있기까지의 세계 틱 */
  restLeft = 0
  token: 'melee' | 'shoot' | null = null
  /** 둘러설 때 도는 방향 */
  turn: 1 | -1 = 1
  homeX = 0
  homeZ = 0
  /** 바라는 속도(m/s). 5단계가 정하고 7단계가 옮긴다. 둔화는 7단계가 곱한다 */
  moveX = 0
  moveZ = 0
  /** 돌진과 넉백(m/세계 틱). `left`가 남은 동안 바라는 속도를 덮는다 */
  push = { x: 0, z: 0, left: 0 }
  /** 마지막으로 맞은 수단과 방향. 죽음을 알릴 때 쓴다 */
  lastHit: { source: HitSource | 'debug'; facing: number } = { source: 'debug', facing: 0 }

  get radius(): number {
    return enemyOf(this.id).radius
  }

  /** 큰풀무의 관. 다른 적은 없다 */
  get neck(): { length: number; radius: number } | undefined {
    return enemyOf(this.id).neck
  }

  get health01(): number {
    return Math.max(this.health / this.healthMax, 0)
  }

  /** 죽인 나방의 수와, 도편수가 부른 것이라 곧장 오고 보상이 없는가. 처음 쓸 때 생긴다 */
  declare slain?: number
  declare fuel?: boolean
  /** 종 안으로 물러난 종의 혀. 때리지도 담그지도 못하고 몸도 막지 않는다. 물러날 때 생긴다 */
  declare hidden?: boolean

  /** 금 감(combat/marks.ts). 처음 걸릴 때 생기고 풀리면 없어진다 */
  declare cracked?: { stacks: number; left: number }

  /** 쇠그물에 걸린 남은 세계 틱. 풀리면 없어진다 */
  declare bound?: number

  /** 실금 장갑의 실금이 남은 세계 틱(combat/uniqueJobs.ts). 터지거나 다 되면 없어진다 */
  declare thinCrack?: number

  /** 불돋이가 달구고 있다(ai/deepFoes.ts). 틱마다 다시 정한다 */
  declare kindled?: true
  /** 드러난 틈이 남은 세계 틱. 크게 맞는다(combat/damage.ts) */
  declare open?: number
  /** 떠 있는 모루등의 높이 0~1. 떠 있는 동안 몸이 막지 않는다 */
  declare aloft01?: number
  /** 돌진하는 무쇠 수레. 더 나가야 하는 틱과, 벽에 박혔는가, 이미 친 적 */
  declare ram?: { left: number; crashed: boolean; met: EntityRef[] }
  /** 부싯돌이. 몇 번째로 이어진 터짐에 맞았는가와, 스스로 터졌는가 */
  declare lit?: number
  declare spent?: true
  /** 무리에 들지 않은 채 남은 적. 멀어지면 사라진다 */
  declare loose?: true
  /** 등지기의 등(ai/foeFields.ts)과, 등불 안에 든 적. 뒤의 것은 틱마다 다시 정한다 */
  declare lamp?: 'lit' | 'broken'
  declare lamplit?: true
  /** 벽손의 구멍. 플레이어가 멀어진 뒤의 세계 틱이다. 물밑이와 그루터기에는 돌아가 숨을 자리가 있다는 표시다. 숨을 자리가 없으면 없다 */
  declare lair?: number
  /** 그루터기인 척 서 있다(ai/regionFoes.ts). 맞거나 플레이어가 다가오면 없어진다 */
  declare dormant?: true
  /** 천장에서 처음 떨어지는 그을음꾼 */
  declare loosed?: true
  /** 습격받는 수레로 가는 적(sim/events/siege.ts). 맞으면 없어진다 */
  declare sieger?: true

  /** 죽으면 몸이 날아가는 차례(combat/fling.ts). 죽는 타격이 정한다 */
  declare flung?: number

  /** 졸개(`MINOR`). 졸개로 깨어날 때만 있다 */
  declare minor?: true

  /** 때리고 담글 수 있다. 생명이 0이면 그 틱부터 대상이 아니다. 나방 떼는 마리마다 따로 맞는다(ai/moths.ts) */
  get isTarget(): boolean {
    return this.alive && this.health > 0 && this.id !== 'enemy.sootMoths' && !this.hidden
  }

  get statusMask(): number {
    let mask = 0
    for (let i = 0; i < this.statuses.length; i++) if (this.statuses[i].left > 0) mask |= 1 << i
    return mask
  }
}
