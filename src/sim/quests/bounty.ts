// 현상범. 맡은 동안 정해진 자리에 다가가면 떼와 함께 선다. 무리의 생성점(`Land.spawns`)에 넣지 않아 저장의 번호가 밀리지 않는다.

import type { ReadyEnemyId } from '../../data/enemies.ts'
import { MEDIUM_IDS } from '../../data/mediums.ts'
import { BOUNTIES, BOUNTY } from '../../data/quests.ts'
import { STAGES } from '../../data/stages.ts'
import { hash } from '../../shared/hash.ts'
import { distance, TAU } from '../../shared/math.ts'
import type { BountyId } from '../../shared/quests.ts'
import type { EntityRef } from '../../shared/types.ts'
import { removeEnemy, spawnEnemy } from '../ai/spawn.ts'
import type { SimContext } from '../context.ts'
import type { RunState } from '../pond/run.ts'
import { canGo } from '../world/collide.ts'
import { levelsAt } from '../world/progress.ts'
import { echoOf } from './board.ts'
import type { BountyStand, QuestState } from './state.ts'
import { wantedBounties } from './tasks.ts'

/** 졸개로 서지 않는 원형. 부싯돌이는 스스로 약하고 뚜껑지기는 늘 온전하다 */
const WHOLE: readonly ReadyEnemyId[] = ['enemy.sparker', 'enemy.lidbearer']
const TRIES = 12
/** 황금각. 떼가 고르게 흩어진다 */
const TURN = 2.399963

/** 14단계 */
export function tickBounties(ctx: SimContext, run: RunState, quests: QuestState): void {
  const { enemies } = ctx.state
  if (quests.stands.length > 0) {
    quests.stands = quests.stands.filter((stand) => {
      if (enemies.get(stand.lead)) {
        shareAlarm(ctx, stand)
        return true
      }
      // 굴에 들거나 되살아나거나 멀어져 거두어졌다. 다시 다가가면 온전한 떼가 선다
      for (const each of stand.crowd) if (enemies.get(each)) removeEnemy(ctx, each.index)
      return false
    })
  }
  const { player, boss } = ctx.state
  // 도편수의 터 곁에도 자리가 있다. 도편수가 서 있기만 하면 막지 않고, 싸우는 동안에만 세우지 않는다
  if (run.delve || boss?.fighting || player.health <= 0) return
  for (const id of wantedBounties(quests)) {
    if (quests.stands.some(({ bounty }) => bounty === id)) continue
    // 거리의 자리는 골짜기의 자리와 겹친다
    if (run.street?.inside || BOUNTIES[id].region !== STAGES[run.stage.now].region) continue
    if (distance(player, BOUNTIES[id].at) > BOUNTY.wake) continue
    const stand = raise(ctx, run, id)
    if (stand) quests.stands = [...quests.stands, stand]
  }
}

/** 하나가 알면 모두 안다 */
function shareAlarm({ state: { enemies } }: SimContext, { lead, crowd }: BountyStand): void {
  const living = [lead, ...crowd].flatMap((each) => enemies.get(each) ?? [])
  if (!living.some(({ aware }) => aware)) return
  for (const each of living) if (!each.aware && each.mode !== 'return') each.aware = true
}

function raise(ctx: SimContext, run: RunState, bounty: BountyId): BountyStand | null {
  const { state, world } = ctx
  const { land } = world
  const { at, region, lead, medium, marks, crowd } = BOUNTIES[bounty]
  const forms = crowd.flatMap(({ enemy, count }) => new Array<ReadyEnemyId>(count).fill(enemy))
  const free = state.enemies.items.filter(({ alive }) => !alive).length
  if (!land || !state.land || free < forms.length + 1 + BOUNTY.spare) return null
  const { layout } = land
  const spot = { ...at, region: layout.regions.findIndex(({ id }) => id === region) }
  const { beaten } = state.land
  const levels = levelsAt(layout, spot, beaten.length, state.player.level, echoOf(run))
  const refOf = (index: number): EntityRef => ({ index, gen: state.enemies.items[index].gen })

  const slot = spawnEnemy(ctx, {
    ...{ id: lead, ...at, medium, level: levels.elite, aware: false, passive: false, loose: true },
    ...{ elite: marks[0], elite2: marks[1] },
  })
  if (slot < 0) return null
  const chief = state.enemies.items[slot]
  chief.bounty = bounty
  chief.healthMax *= BOUNTY.healthMul
  chief.health = chief.healthMax

  const stand: BountyStand = { bounty, lead: refOf(slot), crowd: [] }
  const [least, most] = BOUNTY.ring
  forms.forEach((id, i) => {
    const seed = hash(run.runSeed, bounty, i, 'bounty')
    for (let k = 0; k < TRIES; k++) {
      const angle = (i + 1) * TURN + (k / TRIES) * TAU
      const away = least + (most - least) * Math.sqrt((i + 1) / forms.length)
      const [dx, dz] = [away * Math.cos(angle), away * Math.sin(angle)]
      const near = { x: at.x + dx, z: at.z + dz }
      if (world.walk.clearanceAt(near.x, near.z) < 1) continue
      // 담이나 물 너머에 서지 않는다
      if (!canGo(world, near.x, near.z, -dx * 0.6, -dz * 0.6, 0.3)) continue
      const minor = !WHOLE.includes(id) && i % BOUNTY.wholeIn !== 0
      const index = spawnEnemy(ctx, {
        ...{ id, ...near, medium: MEDIUM_IDS[seed % MEDIUM_IDS.length], level: levels.common[1] },
        ...{ aware: false, passive: false, loose: true },
        ...(minor && { minor: true as const }),
      })
      if (index >= 0) stand.crowd.push(refOf(index))
      return
    }
  })
  ctx.emit({ type: 'bountyStood', bounty, target: stand.lead, x: chief.x, z: chief.z })
  return stand
}
