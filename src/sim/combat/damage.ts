// 피해식의 공통 부분과 적의 생명을 깎는 한 곳(06의 11.1절).
import { ANVIL_BACK } from '../../data/anvilBack.ts'
import { basePower } from '../../data/balance.ts'
import { CART } from '../../data/deepFoes.ts'
import { enemyOf, isElite, PLATE_REDUCTION } from '../../data/enemies.ts'
import { MILL_WHEEL } from '../../data/millWheel.ts'
import { OLD_RINGER } from '../../data/oldRinger.ts'
import { bandAtLeast } from '../../data/player.ts'
import { angleDelta, angleTo, toRadians } from '../../shared/math.ts'
import type { HitSource } from '../../shared/types.ts'
import type { EnemyState } from '../ai/enemyState.ts'
import { breakLamp, lampShade } from '../ai/foeFields.ts'
import type { SimContext } from '../context.ts'
import type { PlayerState } from '../player/playerState.ts'
import { branchOf } from './effects.ts'
import { boundMore, crackedMore } from './marks.ts'
import { hasStatus, statusPower } from './status.ts'

/** 받는 피해가 아무리 줄어도 이 배수는 남는다 */
const MIN_TAKEN = 0.1

/** W. 뾰족메 약공격 1타의 비치명 피해. 온 불 벼림과 옛 이름패의 몫까지 곱한다 */
export const playerPower = ({ level, itemLevel, gear, forged, bold }: PlayerState): number =>
  (gear?.power ?? basePower(level, itemLevel)) * (1 + (forged ?? 0) + (bold ?? 0))

/** 백열 효과가 켜져 있다. 뚜껑지기의 방패와 외피판의 감소를 무시한다 */
export const piercesHide = ({ band, rules }: PlayerState): boolean =>
  bandAtLeast(band, rules.whiteFrom)

/** 1 + 받는 피해 증감의 합. 담금 폭발은 `ignorePlates`로 외피판을 무시한다 */
export function takenFactor(
  player: PlayerState,
  enemy: EnemyState,
  ignorePlates = piercesHide(player),
): number {
  const plates = enemy.plates > 0 && !ignorePlates ? PLATE_REDUCTION : 0
  const more =
    statusPower(enemy, 'status.wet') + crackedMore(enemy) + boundMore(enemy) + edgeOn(player, enemy)
  return Math.max(1 + more - plates, MIN_TAKEN) * gapOf(player, enemy) * lampShade(enemy)
}

/** 드러난 틈은 크게 맞고, 모루등은 박혀 있지 않은 동안 앞을 모루로 막는다 */
function gapOf(player: PlayerState, enemy: EnemyState): number {
  const { id, open } = enemy
  if (id === 'enemy.ironCart') return open ? CART.openMul : 1
  if (id === 'boss.millWheel') return open ? MILL_WHEEL.openMul : 1
  if (id === 'boss.oldRinger') return open ? OLD_RINGER.openMul : 1
  if (id !== 'boss.anvilBack') return 1
  if (open) return ANVIL_BACK.openMul
  if (hasStatus(enemy, 'status.groggy')) return 1
  const off = Math.abs(angleDelta(enemy.facing, angleTo(enemy, player)))
  return off <= toRadians(ANVIL_BACK.guard.halfDegrees) ? ANVIL_BACK.guard.mul : 1
}

/** 결 읽기, 어미의 두건, 정예 피해. 회차에만 있다 */
function edgeOn({ edge, gear }: PlayerState, enemy: EnemyState): number {
  if (!edge) return 0
  const isMarked = !!enemy.cracked || hasStatus(enemy, 'status.wet')
  const isBig = isElite(enemy) || !!enemyOf(enemy.id).boss
  return (
    (isMarked ? edge.marked : 0) +
    (hasStatus(enemy, 'status.burning') ? edge.burning : 0) +
    (isBig ? (gear?.eliteDamage ?? 0) : 0)
  )
}

export interface EnemyHit {
  /** 배수를 모두 곱한 피해 */
  amount: number
  source: HitSource
  step: 0 | 1 | 2
  critical: boolean
  /** 때린 방향 */
  facing: number
  /** 죽으면 몸이 날아가는 차례(1부터). 0이면 날지 않는다. 빼면 강공격과 담금만 1이다 */
  fling?: number
  /** 날아온 몸이 때렸다 */
  byBody?: true
  /** 얽힌 그물이 나눈 것. 다시 나누지 않는다 */
  shared?: true
}

/** 크게 맞아 죽은 졸개와 재항아리만 날아간다. 정예와 도편수는 제자리에 쓰러진다 */
function markFling(enemy: EnemyState, { source, fling }: EnemyHit): void {
  const isBig = source === 'heavy' || source === 'quench' || source === 'execute'
  const chain = fling ?? (isBig ? 1 : 0)
  const { boss, rooted } = enemyOf(enemy.id)
  if (chain === 0 || isElite(enemy) || boss || rooted) return
  if (enemy.minor || enemy.id === 'enemy.ashUrn') enemy.flung = chain
}

/** 등은 강공격과 담금, 이만큼 센 스킬에 깨진다(W의 배수) */
const LAMP_BREAK = 1.5
const isHardOnLamp = ({ state: { player } }: SimContext, { source, amount }: EnemyHit): boolean =>
  source === 'heavy' ||
  source === 'quench' ||
  source === 'execute' ||
  (source === 'skill' && amount >= LAMP_BREAK * playerPower(player))

/** 얽힌 그물. 이 틱에 가장 크게 다친 하나를 적어 두면 11단계가 나눈다 */
function tangle({ state: { player, run, enemies } }: SimContext, index: number, amount: number) {
  if (branchOf(run, 'skill.ironBind') !== 'c' || amount <= (player.tangle?.amount ?? 0)) return
  player.tangle = { target: { index, gen: enemies.items[index].gen }, amount }
}

/**
 * 피해를 주고 `hitLanded`를 낸다. 죽였으면 true다. 이미 죽은 적에게는 아무 일도 없다.
 * 방패, 치명타, 젖음, 외피판의 감소, 경직, 히트스톱, 열기는 부르는 쪽(전투)이 먼저 정한다.
 */
export function damageEnemy(ctx: SimContext, index: number, hit: EnemyHit): boolean {
  const enemy = ctx.state.enemies.items[index]
  if (!enemy.isTarget) return false
  enemy.health -= hit.amount
  if (enemy.bound && !hit.shared) tangle(ctx, index, hit.amount)
  // 맞으면 거리와 무관하게 감지한다
  enemy.aware = true
  enemy.lastHit.source = hit.source
  enemy.lastHit.facing = hit.facing
  const lethal = enemy.health <= 0
  if (lethal) markFling(enemy, hit)
  if (enemy.lamp === 'lit' && (lethal || isHardOnLamp(ctx, hit))) breakLamp(ctx, index)
  ctx.emit({
    type: 'hitLanded',
    target: { index, gen: enemy.gen },
    id: enemy.id,
    source: hit.source,
    step: hit.step,
    damage: hit.amount,
    critical: hit.critical,
    lethal,
    ...(hit.byBody && { byBody: true as const }),
    facing: hit.facing,
    x: enemy.x - enemy.radius * Math.cos(hit.facing),
    z: enemy.z - enemy.radius * Math.sin(hit.facing),
  })
  return lethal
}
