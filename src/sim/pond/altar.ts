// 모루 제단(02의 8.3절). 파도를 모두 버티면 스킬을 준다. 떠나거나 죽으면 처음부터다.
import { MEDIUM_IDS } from '../../data/mediums.ts'
import { ALTAR, ALTAR_WAVES } from '../../data/waves.ts'
import type { PoiDef } from '../../data/world/worldDef.ts'
import { hash } from '../../shared/hash.ts'
import type { Medium, PoiId } from '../../shared/ids.ts'
import { distance } from '../../shared/math.ts'
import { nextInt } from '../../shared/rng.ts'
import { removeEnemy, spawnEnemy } from '../ai/spawn.ts'
import { addSorted, claimSlots } from '../ai/wake.ts'
import type { SimContext } from '../context.ts'
import { addSite, tierOf } from '../echo/tier.ts'
import { gainSkill } from '../growth/gains.ts'
import { levelsAt } from '../world/progress.ts'
import { earnSite, finishPoi, paySite, requestSave } from './rewards.ts'
import type { AltarState, RunState } from './run.ts'

const poiOf = ({ world }: SimContext, id: PoiId): PoiDef => {
  const poi = world.land?.layout.pois.find((each) => each.id === id)
  if (!poi) throw new Error(`없는 지점이다: ${id}`)
  return poi
}
/** 같은 자리에서 나오는 둘이 겹치지 않게 벌리는 거리(m) */
const SPREAD = 1.2

export function startAltar(ctx: SimContext, run: RunState, id: PoiId): void {
  const { wave, at } = poiOf(ctx, id)
  if (!wave || !ALTAR_WAVES[wave]) throw new Error(`파도가 없는 제단이다: ${id}`)
  run.altar = {
    poi: id,
    wave,
    stage: 0,
    phase: 'rest',
    restLeft: ALTAR.firstTicks,
    total: 0,
    members: [],
  }
  ctx.emit({ type: 'altarStarted', altar: id, ...at })
}

/** 14단계 */
export function tickAltar(ctx: SimContext, run: RunState): void {
  const { altar } = run
  if (!altar) return
  const { at } = poiOf(ctx, altar.poi)
  if (distance(ctx.state.player, at) > ALTAR.leaveRadius) {
    resetAltar(ctx, run)
    return
  }
  if (ctx.state.player.health <= 0) return
  const { stages } = ALTAR_WAVES[altar.wave]
  if (altar.phase === 'fight') {
    if (altar.members.length > 0) return
    ctx.emit({ type: 'waveCleared', wave: altar.stage, ...at })
    altar.stage += 1
    if (altar.stage === stages.length) {
      clearAltar(ctx, run, altar.poi)
      return
    }
    altar.phase = 'rest'
    altar.restLeft = ALTAR.restTicks
    return
  }
  if (altar.restLeft > 0) altar.restLeft -= 1
  // 자리가 모자라면 새 무리를 막아 두고 다음 틱에 다시 본다
  if (altar.restLeft === 0 && claimSlots(ctx, stages[altar.stage].length)) callWave(ctx, altar)
}

function callWave(ctx: SimContext, altar: AltarState): void {
  const { land } = ctx.world
  const { state } = ctx
  if (!land || !state.land) return
  const { at, region } = poiOf(ctx, altar.poi)
  const { stages, spots } = ALTAR_WAVES[altar.wave]
  const index = land.layout.regions.findIndex(({ id }) => id === region)
  const { common } = levelsAt(
    land.layout,
    { ...at, region: index },
    state.land.beaten.length,
    state.player.level,
    tierOf(state),
  )
  const [least, most] = common
  const members = stages[altar.stage]
  members.forEach((id, i) => {
    const slot = `${altar.wave}:${altar.stage}:${i}`
    const spot = spots[i % spots.length]
    const aside = Math.floor(i / spots.length) * SPREAD
    const spawned = spawnEnemy(ctx, {
      ...{ id, x: spot.x + aside, z: spot.z, aware: true, passive: false },
      medium: pickMedium(ctx, land.layout.regions[index].mediums),
      level: least + (hash(slot, 'level') % (most - least + 1)),
    })
    if (spawned < 0) throw new Error('자리를 받았는데 풀이 가득 찼다')
    altar.members.push({ target: { index: spawned, gen: state.enemies.items[spawned].gen }, slot })
  })
  altar.phase = 'fight'
  altar.total = members.length
  ctx.emit({
    ...{ type: 'waveStarted', wave: altar.stage, size: 'small', count: members.length },
    ...{ x: at.x, z: at.z },
  })
}

function pickMedium({ state }: SimContext, weights: Readonly<Record<Medium, number>>): Medium {
  let left = nextInt(
    state.rng.ai,
    MEDIUM_IDS.reduce((sum, id) => sum + weights[id], 0),
  )
  const found = MEDIUM_IDS.find((id) => {
    left -= weights[id]
    return left < 0
  })
  return found ?? MEDIUM_IDS[0]
}

/** 13단계. 파도의 적이면 명단에서 뺀다. 이 자리의 보상을 이미 주었으면 true다 */
export function leaveWave({ altar, spentSpawns }: RunState, index: number, gen: number): boolean {
  if (!altar) return false
  const at = altar.members.findIndex(({ target }) => target.index === index && target.gen === gen)
  if (at < 0) return false
  const [{ slot }] = altar.members.splice(at, 1)
  if (spentSpawns.includes(slot)) return true
  addSorted(spentSpawns, slot)
  return false
}

/** 파도의 적을 거두고 처음으로 돌린다. 이미 준 보상은 다시 주지 않는다 */
export function resetAltar(ctx: SimContext, run: RunState): void {
  const { altar } = run
  if (!altar) return
  for (const { target } of altar.members) {
    if (ctx.state.enemies.get(target)) removeEnemy(ctx, target.index)
  }
  claimSlots(ctx, 0)
  run.altar = null
  ctx.emit({ type: 'altarReset', altar: altar.poi, ...poiOf(ctx, altar.poi).at })
}

function clearAltar(ctx: SimContext, run: RunState, id: PoiId): void {
  const { at, gives } = poiOf(ctx, id)
  const { player } = ctx.state
  run.altar = null
  finishPoi(ctx, run, id, at)
  ctx.emit({ type: 'altarCleared', altar: id, ...at })
  earnSite(ctx, run, 'altar', id)
  if (!gives || run.skills.includes(gives)) {
    // 되울림에서는 스킬 자리를 장비와 재료가 갈음한다
    paySite(ctx, run, id, at)
    return
  }
  if (run.echo) addSite(run.echo, id)
  const { owned, slots } = gainSkill(
    { owned: run.skills, slots: player.skills.map((each) => each.id) },
    gives,
  )
  run.skills = owned
  // 이미 들고 있던 스킬의 재사용은 그대로 둔다
  player.skills = player.skills.map((each, i) =>
    each.id === slots[i] ? each : { ...each, id: slots[i] },
  )
  const { x, z } = player
  ctx.emit({ type: 'skillGained', id: gives, equipped: slots.includes(gives), x, z })
  requestSave(ctx, run, 'skill')
}
