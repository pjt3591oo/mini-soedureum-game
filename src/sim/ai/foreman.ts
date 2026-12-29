// 도편수 터의 드나듦과 처치(02의 10절, 01의 14절). 한 번에 하나만 나와 있다.

import { enemyHealth } from '../../data/balance.ts'
import {
  type BOSSES,
  FOREMAN,
  isDeepBoss,
  isReadyBoss,
  isSideBoss,
  type ReadyBossId,
  YARDS,
} from '../../data/bosses.ts'
import { FOREMAN_RATTLES } from '../../data/chimes.ts'
import { foremanMore, TIER_BOSS, tierHealth, tierLevels } from '../../data/echo.ts'
import { enemyOf } from '../../data/enemies.ts'
import { salvageOf } from '../../data/items.ts'
import { scrapOf, xpOf } from '../../data/levels.ts'
import { OLD_RINGER } from '../../data/oldRinger.ts'
import { STAGES } from '../../data/stages.ts'
import type { PoiDef, WorldLayout } from '../../data/world/worldDef.ts'
import { ECHO_TIERS, type EchoSave } from '../../shared/echo.ts'
import type { DeepBossId, PoiId } from '../../shared/ids.ts'
import { angleTo, distance } from '../../shared/math.ts'
import { nextInt } from '../../shared/rng.ts'
import type { Item, Vec2 } from '../../shared/types.ts'
import type { SimContext } from '../context.ts'
import { addSlain, countEchoKill, hasSlain, isTongueOpen, noteNamed, tierOf } from '../echo/tier.ts'
import { gainGoods } from '../growth/goodsWork.ts'
import { foremanUnique, rollForemanDrops, rollNamed, temperItems } from '../growth/loot.ts'
import { rollSet } from '../growth/setPool.ts'
import { pickUnique } from '../growth/uniquePool.ts'
import {
  earnRattle,
  earnScrap,
  earnXp,
  finishPoi,
  giveKept,
  requestSave,
  setRollOf,
  stowItems,
  uniquesOf,
} from '../pond/rewards.ts'
import type { RunState } from '../pond/run.ts'
import { isHolding } from '../pond/wedge.ts'
import { gainTickets } from '../quests/commands.ts'
import { FOREMAN_IDS } from '../save/catalog.ts'
import { clearStage, isPastPond } from '../stage/stage.ts'
import type { SimState } from '../state.ts'
import { setProgressGates } from '../world/doors.ts'
import { enemyLevels } from '../world/progress.ts'
import { leaveAnvil, thinkAnvil, tickAnvil } from './anvilBack.ts'
import {
  isTongueSpent,
  leaveTongue,
  outliveTongue,
  settleTongue,
  standTongue,
  startTongue,
  thinkTongue,
  tickTongue,
} from './bellTongue.ts'
import { leaveKeeper, thinkKeeper, tickKeeper } from './cauldronKeeper.ts'
import { settleWind, thinkCharMother, tickWind } from './charMother.ts'
import type { EnemyState } from './enemyState.ts'
import type { ForemanState } from './foremanState.ts'
import {
  leaveBellows,
  settleBellows,
  standBellows,
  thinkBellows,
  tickBellows,
} from './greatBellows.ts'
import { leaveWheel, thinkWheel, tickWheel } from './millWheel.ts'
import { startRinger, thinkRinger, tickRinger } from './oldRinger.ts'
import { removeEnemy, spawnEnemy } from './spawn.ts'
import { stand } from './steer.ts'
import { addSorted } from './wake.ts'

type Yard = PoiDef & { boss: keyof typeof BOSSES }
const isYard = (poi: PoiDef): poi is Yard =>
  (poi.kind === 'foremanYard' || poi.kind === 'greatBell') &&
  poi.boss !== undefined &&
  isReadyBoss(poi.boss)

const yards = new WeakMap<WorldLayout, readonly PoiDef[]>()
/** 이야기의 터와, 되울림에서만 서는 새 보스의 터 */
function yardsIn(layout: WorldLayout): readonly PoiDef[] {
  const known = yards.get(layout)
  if (known) return known
  const all = [...layout.pois, ...(layout.deepYards ?? [])].filter(({ boss }) => boss)
  yards.set(layout, all)
  return all
}

/** 도편수마다 다른 싸움. 터를 드나드는 것과 처치는 아래의 공통 규칙이다 */
interface Fight {
  /** 터에 선 틱에 한 번 */
  stand?(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void
  /** 싸움이 열린 틱에 한 번 */
  start?(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void
  /** 5단계(세계 틱). 싸우는 동안의 한 틱 */
  think(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void
  /** 10단계(세계 틱). 예고를 판정하기 전에 싸움의 시계를 돌린다 */
  tick(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void
  /** 12단계. 틱마다 부른다 */
  settle?(ctx: SimContext, foreman: ForemanState): void
  /** 13단계. 생명이 다했지만 쓰러지지 않는 도편수가 다음 막으로 넘어간다 */
  outlive?(ctx: SimContext, foreman: ForemanState, enemy: EnemyState): void
  /** 되돌리거나 꺾을 때 터에 남긴 것을 거둔다 */
  leave?(ctx: SimContext): void
}
const FIGHTS: Readonly<Record<ReadyBossId, Fight>> = {
  'boss.charMother': { think: thinkCharMother, tick: tickWind, settle: settleWind },
  'boss.cauldronKeeper': { think: thinkKeeper, tick: tickKeeper, leave: leaveKeeper },
  'boss.greatBellows': {
    ...{ stand: standBellows, think: thinkBellows, tick: tickBellows },
    ...{ settle: settleBellows, leave: leaveBellows },
  },
  'boss.bellTongue': {
    ...{ stand: standTongue, start: startTongue, think: thinkTongue, tick: tickTongue },
    ...{ settle: settleTongue, outlive: outliveTongue, leave: leaveTongue },
  },
  'boss.anvilBack': { think: thinkAnvil, tick: tickAnvil, leave: leaveAnvil },
  'boss.millWheel': { think: thinkWheel, tick: tickWheel, leave: leaveWheel },
  'boss.oldRinger': { start: startRinger, think: thinkRinger, tick: tickRinger },
}

/** 첫 스테이지의 끝은 고정 레벨이다. 굴림바퀴는 굴과 되울림에서도 서서 제 상수에 두지 않는다 */
const STORY_LEVELS: Partial<Record<ReadyBossId, number>> = { 'boss.millWheel': 3 }
const levelOf = ({ state }: SimContext, boss: ReadyBossId): number =>
  tierOf(state) > 0
    ? tierLevels(tierOf(state)).foreman
    : (STORY_LEVELS[boss] ??
      YARDS[boss].level ??
      enemyLevels(state.land?.beaten.length ?? 0, state.player.level).foreman)

/** 지점이 보는 쪽으로 `ahead` m 나간 자리 */
const aheadOf = ({ at, facing }: PoiDef, ahead: number): Vec2 => ({
  x: at.x + ahead * Math.cos(facing),
  z: at.z + ahead * Math.sin(facing),
})
/** 전장의 가운데 */
const centerOf = (poi: Yard): Vec2 => aheadOf(poi, YARDS[poi.boss].ahead ?? 0)

/** 숨은 종의 혀는 때릴 수 없지만 싸움은 이어진다 */
const isUp = (enemy: EnemyState): boolean => enemy.isTarget || enemy.hidden === true

/**
 * 박지 않은 쐐기를 들고 터 안에 있는가. 그동안은 터의 문이 닫혀 있지만, 어떻게든 들어와도 도편수가 서지 않는다.
 * 서 있으면 싸우지 않고도 꺾을 수 있고, 쐐기 둘을 들면 저장할 수 없다.
 * 종의 혀는 쐐기 셋을 다 박아야 서고, 되울림에서는 그 단계의 도편수 셋을 꺾어야 선다. 안뜰의 둑 너머에서 싸움이 열리지 않게 한다
 */
const isLocked = ({ state: { run, land } }: SimContext, boss: ReadyBossId, away: number): boolean =>
  !!run &&
  !!land &&
  ((boss === 'boss.bellTongue' &&
    (run.wedgesDriven < FOREMAN_IDS.length || (!!run.echo && !isTongueOpen(run.echo)))) ||
    // 거리의 끝에는 쐐기가 없다
    (boss !== 'boss.oldRinger' &&
      isHolding(land.beaten, run.wedgesDriven) &&
      away <= YARDS[boss].yardRadius))

const isStageBoss = (run: SimState['run'], boss: ReadyBossId): boolean =>
  !!run && STAGES[run.stage.now].boss === boss

/** 굴의 보스가 들판의 터에도 서는 되울림의 단계 */
const DEEP_FROM_TIER = 2

/** 되울림에서는 이번 단계에 꺾은 이만 비운다. 모루등과 굴림바퀴는 2단계부터 서지만, 스테이지의 끝 보스는 늘 선다 */
const isGone = ({ run, land }: SimState, boss: ReadyBossId): boolean =>
  boss === 'boss.millWheel' && tierOf({ run }) === 0
    ? !!run && isPastPond(run)
    : isDeepBoss(boss) && tierOf({ run }) < DEEP_FROM_TIER && !isStageBoss(run, boss)
      ? true
      : run?.echo
        ? hasSlain(run.echo, boss)
        : boss === 'boss.oldRinger'
          ? !!run?.ringerDown
          : !!land?.beaten.some((each) => each === boss)

/** 3단계. 도편수를 터에 세우고, 들어서면 싸움을 열고, 벗어나면 처음으로 돌린다 */
export function watchYards(ctx: SimContext): void {
  const { state, world } = ctx
  const { player, land } = state
  if (!world.land || !land) return
  const foreman = state.boss
  forgetAct(ctx)
  // 굴이 연 싸움은 굴이 끝낸다
  if (foreman?.led) return
  if (!foreman) {
    for (const poi of yardsIn(world.land.layout)) {
      if (!isYard(poi) || isGone(state, poi.boss)) continue
      const away = distance(player, centerOf(poi))
      if (away <= (YARDS[poi.boss].show?.at ?? FOREMAN.showDistance)) {
        if (!isLocked(ctx, poi.boss, away)) show(ctx, poi)
        return
      }
    }
    return
  }
  const away = distance(player, foreman)
  const { yardRadius, yardEdge, show: seen } = YARDS[foreman.boss]
  if (foreman.fighting) {
    if (away <= yardRadius + yardEdge.leave) return
    resetForeman(ctx)
  } else if (away > (seen?.gone ?? FOREMAN.hideDistance) || isLocked(ctx, foreman.boss, away))
    resetForeman(ctx)
  else if (away <= yardRadius - yardEdge.enter && player.health > 0) startFight(ctx, foreman)
}

/**
 * 종의 혀의 막은 쓰러져 어귀에서 일어났을 때만 남는다. 싸우다 걸어서 벗어나거나, 쓰러진 뒤 떠나면 1막부터다.
 * 먼 곳으로 한 번에 옮겨 가면 터에 선 몸이 없을 수도 있어 자리로만 잰다
 */
function forgetAct({ state, world }: SimContext): void {
  const { run, boss, player } = state
  if (!run?.tongueAct) return
  const poi = world.land?.layout.pois.find(({ boss: id }) => id === 'boss.bellTongue')
  if (!poi || !isYard(poi)) return
  const { yardRadius, yardEdge, show: seen } = YARDS[poi.boss]
  const most = boss?.fighting ? yardRadius + yardEdge.leave : (seen?.gone ?? FOREMAN.hideDistance)
  if (distance(player, centerOf(poi)) > most) delete run.tongueAct
}

function show(ctx: SimContext, poi: Yard): void {
  const { id, boss } = poi
  const at = centerOf(poi)
  const { state } = ctx
  const level = levelOf(ctx, boss)
  const gate = entranceOf(ctx, id)
  const { medium, stand: off } = YARDS[boss]
  const body = { x: at.x + (off?.x ?? 0), z: at.z + (off?.z ?? 0) }
  // 가장자리에 박힌 몸은 문이 아니라 터의 가운데를 본다
  const facing = off ? angleTo(body, at) : angleTo(at, gate)
  const index = spawnEnemy(ctx, {
    ...{ id: boss, ...body, medium, level },
    ...{ aware: false, passive: true, facing },
  })
  // 칸이 없으면 다음 틱에 다시 본다
  if (index < 0) return
  const enemy = state.enemies.items[index]
  enemy.mode = 'idle'
  state.boss = {
    ...{ boss, poi: id, x: at.x, z: at.z, target: { index, gen: enemy.gen }, level },
    ...{ fighting: false, phase: 0, clock: 0, attack: null, wind: null, windPending: false },
    ...{ swarms: [], swarmsSent: 0 },
  }
  FIGHTS[boss].stand?.(ctx, state.boss, enemy)
}

/** 굴의 끝에 세우고 곧바로 싸움을 연다. 이미 도편수가 나와 있거나 칸이 없으면 false다. 그만둘 때는 `resetForeman`을 부른다 */
export function raiseDeepBoss(
  ctx: SimContext,
  boss: DeepBossId,
  { poi, x, z, level, facing }: DeepBossSpot,
): boolean {
  const { state } = ctx
  if (state.boss) return false
  const { medium, firstRestTicks } = YARDS[boss]
  const index = spawnEnemy(ctx, {
    ...{ id: boss, x, z, medium, level, aware: true, passive: false, facing },
  })
  if (index < 0) return false
  const enemy = state.enemies.items[index]
  state.boss = {
    ...{ boss, poi, x, z, target: { index, gen: enemy.gen }, level },
    ...{ fighting: true, phase: 0, clock: 0, attack: null, wind: null, windPending: false },
    ...{ swarms: [], swarmsSent: 0, led: true },
  }
  enemy.mode = 'chase'
  enemy.restLeft = firstRestTicks
  ctx.emit({ type: 'bossFightStarted', boss, poi, level, x: enemy.x, z: enemy.z })
  return true
}
/** 싸움터의 가운데. 여기서 반경 17 m가 비면 가장 좋다 */
export interface DeepBossSpot extends Vec2 {
  poi: PoiId
  level: number
  facing?: number
}

/** 이 도편수와 싸우다 쓰러진 횟수. 다른 도편수에게 쓰러진 것은 세지 않는다 */
const fallsTo = (run: RunState, boss: ReadyBossId): number =>
  boss === 'boss.charMother' ? run.yardFalls : (run.otherFalls?.[boss] ?? 0)

const MOST_FALLS = 999

/** 굴과 되울림의 곁 보스는 상처를 남기지 않는다. 이야기에서 그 땅의 끝에 서면 남긴다 */
const keepsScar = (run: RunState, boss: ReadyBossId): boolean =>
  !isSideBoss(boss) || (!run.delve && !run.echo && isStageBoss(run, boss))

/** 도편수와 싸우다 쓰러졌다 */
export function countFall(run: RunState, boss: ReadyBossId): void {
  if (!keepsScar(run, boss)) return
  const falls = Math.min(fallsTo(run, boss) + 1, MOST_FALLS)
  if (boss === 'boss.charMother') run.yardFalls = falls
  else run.otherFalls = { ...run.otherFalls, [boss]: falls }
}

/** 꺾은 도편수에게 쓰러진 것은 잊는다 */
function forgetFalls(run: RunState, boss: ReadyBossId): void {
  if (boss === 'boss.charMother') {
    run.yardFalls = 0
    return
  }
  if (!run.otherFalls) return
  const { [boss]: _, ...rest } = run.otherFalls
  if (Object.keys(rest).length > 0) run.otherFalls = rest
  else delete run.otherFalls
}

/** 거듭 쓰러진 뒤 깎인 채로 시작하는 생명의 비율 */
function scarOf({ state }: SimContext, boss: ReadyBossId): number {
  const { after, step, most } = FOREMAN.scar
  const { run } = state
  const falls = run && keepsScar(run, boss) ? fallsTo(run, boss) : 0
  return Math.min(Math.max(falls - after + 1, 0) * step, most)
}

/** 레벨은 들어설 때 정하고 싸움이 끝날 때까지 바꾸지 않는다 */
function startFight(ctx: SimContext, foreman: ForemanState): void {
  const enemy = ctx.state.enemies.get(foreman.target)
  if (!enemy) return
  // 싸움과 엔딩에는 저장하지 않으므로, 엔딩 뒤에 이을 칸을 여기서 한 번 남긴다(06의 12.3절)
  if (foreman.boss === 'boss.bellTongue' && ctx.state.run) {
    requestSave(ctx, ctx.state.run, 'bossFight')
  }
  const level = levelOf(ctx, foreman.boss)
  foreman.level = level
  foreman.fighting = true
  enemy.level = level
  enemy.healthMax = enemyHealth(enemyOf(enemy.id).healthMul, level) * tierHealth(tierOf(ctx.state))
  enemy.health = enemy.healthMax * (1 - scarOf(ctx, foreman.boss))
  enemy.passive = false
  enemy.aware = true
  enemy.mode = 'chase'
  const { boss, poi } = foreman
  enemy.restLeft = YARDS[boss].firstRestTicks
  ctx.emit({ type: 'bossFightStarted', boss, poi, level, x: enemy.x, z: enemy.z })
  FIGHTS[boss].start?.(ctx, foreman, enemy)
}

/** 몸과 예고와 땔감 떼를 거둔다. 플레이어가 가까우면 다음 틱에 가득 찬 몸으로 다시 선다 */
export function resetForeman(ctx: SimContext): void {
  const foreman = ctx.state.boss
  if (!foreman) return
  const enemy = ctx.state.enemies.get(foreman.target)
  const { x, z } = enemy ?? foreman
  if (enemy) removeEnemy(ctx, foreman.target.index)
  dismissFuel(ctx, foreman)
  FIGHTS[foreman.boss].leave?.(ctx)
  ctx.state.boss = null
  const { boss, poi } = foreman
  if (foreman.fighting) ctx.emit({ type: 'bossReset', boss, poi, x, z })
}

function dismissFuel(ctx: SimContext, { swarms }: ForemanState): void {
  for (const each of swarms) if (ctx.state.enemies.get(each)) removeEnemy(ctx, each.index)
}

/** 문에서 바깥으로 이만큼 나간 자리가 어귀다(m). 숯어미의 터에서는 (137.6, 775)다 */
const MOUTH = 3.4

/** 터의 어귀. 싸우다 쓰러지면 여기서 일어난다. 터의 문이 없는 배치면 화면 아래쪽의 터 밖이다 */
export function entranceOf({ world }: SimContext, yard: string): Vec2 {
  const layout = world.land?.layout
  const gate = layout?.gates.find((each) => each.yard === yard)
  if (gate) {
    const { at, facing } = gate
    return { x: at.x + MOUTH * Math.cos(facing), z: at.z + MOUTH * Math.sin(facing) }
  }
  const poi = layout && yardsIn(layout).find(({ id }) => id === yard)
  if (poi && isYard(poi) && YARDS[poi.boss].mouth) return aheadOf(poi, YARDS[poi.boss].mouth ?? 0)
  const at = poi?.at ?? { x: 0, z: 0 }
  const { yardRadius, yardEdge } =
    YARDS[poi?.boss && isReadyBoss(poi.boss) ? poi.boss : 'boss.charMother']
  const away = (yardRadius + yardEdge.leave + 2) * Math.SQRT1_2
  return { x: at.x + away, z: at.z + away }
}

/** 5단계(세계 틱) */
export function thinkForeman(ctx: SimContext): void {
  const foreman = ctx.state.boss
  const enemy = foreman && ctx.state.enemies.get(foreman.target)
  if (!foreman || !enemy || !isUp(enemy)) return
  if (foreman.fighting) FIGHTS[foreman.boss].think(ctx, foreman, enemy)
  else stand(enemy)
}

/** 10단계(세계 틱) */
export function tickForeman(ctx: SimContext): void {
  const foreman = ctx.state.boss
  const enemy = foreman && ctx.state.enemies.get(foreman.target)
  if (foreman?.fighting && enemy && isUp(enemy)) FIGHTS[foreman.boss].tick(ctx, foreman, enemy)
}

/** 12단계 */
export function settleForeman(ctx: SimContext): void {
  const { boss, run } = ctx.state
  if (!boss) return
  // 엔딩의 연출은 이야기에서 한 번뿐이다. 되울림에서는 종이 백열에 닿으면 그 자리에서 단계가 끝난다
  if (run?.echo && isTongueSpent(ctx, boss)) fallTongue(ctx, run, boss)
  else FIGHTS[boss.boss].settle?.(ctx, boss)
}

/**
 * 13단계. 생명이 다한 적을 치우기 전에 묻는다. 막을 넘겨 살아남는 도편수면 true다. 무엇에 맞아 다했든 여기를 지난다.
 * 이 단계 안에서 이미 지나온 번호가 뒤늦게 다하면 다음 틱에 지난다
 */
export function standsOn(ctx: SimContext, index: number): boolean {
  const { boss, enemies } = ctx.state
  if (!boss || boss.target.index !== index) return false
  const { outlive } = FIGHTS[boss.boss]
  const enemy = enemies.get(boss.target)
  if (!outlive || !enemy) return false
  outlive(ctx, boss, enemy)
  return true
}

/** 쐐기를 들고 먼 길을 되돌아가야 하므로 몸과 못물병을 채운다. 함께 쓰러졌으면 그대로다 */
function refresh({ state: { player } }: SimContext): void {
  if (player.health <= 0) return
  player.health = player.healthMax
  player.flask.charges = player.flask.max
}

/** 13단계. 쐐기와 방울과 장비는 줍지 않고 바로 손에 든다. 꺾은 도편수는 `beaten`에 남고, 박은 수는 `wedgesDriven`이다 */
export function fallForeman(ctx: SimContext, run: RunState, enemy: EnemyState): void {
  const { state } = ctx
  const foreman = state.boss
  // 종의 혀는 죽지 않는다. 생명이 다하면 2막이고 끝은 엔딩이다
  if (!foreman || foreman.boss === 'boss.bellTongue') return
  dismissFuel(ctx, foreman)
  FIGHTS[foreman.boss].leave?.(ctx)
  state.boss = null
  const { poi, level } = foreman
  const { boss } = foreman
  const at = { x: enemy.x, z: enemy.z }
  // 굴의 보상과 진행은 굴이 준다
  if (foreman.led) {
    run.kills += 1
    countEchoKill(run)
    ctx.emit({ type: 'bossSlain', boss, poi, ...at })
    return
  }
  if (run.echo) {
    payEchoForeman(ctx, run, run.echo, foreman, at)
    refresh(ctx)
    requestSave(ctx, run, 'foreman')
    return
  }
  if (boss === 'boss.oldRinger') {
    payRinger(ctx, run, foreman, at)
    return
  }
  if (boss === 'boss.millWheel') {
    payWheel(ctx, run, foreman, at)
    return
  }
  if (isDeepBoss(boss) || !state.land) return
  run.kills += 1
  forgetFalls(run, boss)
  addSorted(state.land.beaten, boss)
  if (state.land.beaten.length > 1) run.wedgeFrom = boss
  // 쐐기를 든 동안에는 다른 도편수의 터가 닫힌다
  setProgressGates(ctx, true)
  ctx.emit({ type: 'bossSlain', boss, poi, ...at })
  ctx.emit({ type: 'wedgeTaken', boss, ...at })
  finishPoi(ctx, run, poi, at)
  earnXp(ctx, run, xpOf(level, FOREMAN.xpGrade))
  earnScrap(ctx, run, scrapOf(level, FOREMAN.xpGrade))
  const rattle = FOREMAN_RATTLES[boss]
  if (rattle) earnRattle(ctx, run, rattle)
  // 도편수는 다시 나오지 않는다. 가방에 못 넣은 것을 바닥에 두면 떠날 때 사라지므로 쇳조각으로 바꾼다
  const { loot } = state.rng
  const items = temperItems(loot, 'foreman', rollForemanDrops(loot, level))
  const unique = foremanUnique(boss)
  if (unique) giveKept(ctx, run, rollNamed(loot, unique, level), at)
  payPiece(ctx, run, level, at)
  gainGoods(ctx, run, [{ good: 'material.foremanCore', count: 1 }])
  stowOrMelt(ctx, run, items, at)
  refresh(ctx)
  requestSave(ctx, run, 'foreman')
}

/** 이야기에서 옛 종지기를 처음 꺾었다. 쐐기와 방울은 없고, 정해진 이름쇠 하나와 의뢰 표가 있다 */
function payRinger(
  ctx: SimContext,
  run: RunState,
  { boss, poi, level }: ForemanState,
  at: Readonly<Vec2>,
): void {
  const { loot } = ctx.state.rng
  run.kills += 1
  forgetFalls(run, boss)
  run.ringerDown = true
  ctx.emit({ type: 'bossSlain', boss, poi, ...at })
  earnXp(ctx, run, xpOf(level, FOREMAN.xpGrade))
  earnScrap(ctx, run, scrapOf(level, FOREMAN.xpGrade))
  const items = temperItems(loot, 'foreman', rollForemanDrops(loot, level))
  giveKept(ctx, run, rollNamed(loot, OLD_RINGER.first.unique, level), at)
  payPiece(ctx, run, level, at)
  gainGoods(ctx, run, [{ good: 'material.foremanCore', count: 1 }])
  gainTickets(ctx, run, OLD_RINGER.first.tickets)
  stowOrMelt(ctx, run, items, at)
  refresh(ctx)
  clearStage(ctx, run, 'stage.sunkenStreet', at)
  requestSave(ctx, run, 'foreman')
}

/** 첫 스테이지의 끝을 처음 꺾었다. 쐐기와 방울은 없다 */
function payWheel(
  ctx: SimContext,
  run: RunState,
  { boss, poi, level }: ForemanState,
  at: Readonly<Vec2>,
): void {
  run.kills += 1
  forgetFalls(run, boss)
  ctx.emit({ type: 'bossSlain', boss, poi, ...at })
  finishPoi(ctx, run, poi, at)
  earnXp(ctx, run, xpOf(level, FOREMAN.xpGrade))
  earnScrap(ctx, run, scrapOf(level, FOREMAN.xpGrade))
  const items = temperItems(
    ctx.state.rng.loot,
    'foreman',
    rollForemanDrops(ctx.state.rng.loot, level),
  )
  stowOrMelt(ctx, run, items, at)
  refresh(ctx)
  clearStage(ctx, run, 'stage.pond', at)
  requestSave(ctx, run, 'foreman')
}

/** 도편수가 덤으로 주는 벌의 부위 */
function payPiece(ctx: SimContext, run: RunState, level: number, at: Readonly<Vec2>): void {
  const piece = rollSet(ctx.state.rng.loot, 'foreman', level, setRollOf(ctx, run))
  if (piece) giveKept(ctx, run, piece, at)
}

/** 가방에 넣고, 못 넣은 것은 쇳조각으로 바꾼다 */
function stowOrMelt(
  ctx: SimContext,
  run: RunState,
  items: readonly Item[],
  at: Readonly<Vec2>,
): void {
  const left = stowItems(ctx, run, items, at)
  if (left.length === 0) return
  const { x, z } = ctx.state.player
  earnScrap(
    ctx,
    run,
    left.reduce((sum, { tier, itemLevel }) => sum + salvageOf(tier, itemLevel), 0),
  )
  ctx.emit({ type: 'bagFull', x, z })
}

// ── 되울림 ──

/**
 * 되울림에서 꺾은 도편수와 종의 혀의 보상. 쐐기와 문과 이야기의 진행은 건드리지 않는다.
 * 저마다의 묶음에서 이름쇠 하나를 반드시 주고, 단계가 오를수록 하나 더 줄 확률이 오른다
 */
function payEchoForeman(
  ctx: SimContext,
  run: RunState,
  echo: EchoSave,
  { boss, poi, level }: ForemanState,
  at: Readonly<Vec2>,
): void {
  const { tier } = echo
  const isTongue = boss === 'boss.bellTongue'
  const { loot } = ctx.state.rng
  run.kills += 1
  countEchoKill(run)
  forgetFalls(run, boss)
  ctx.emit({ type: 'bossSlain', boss, poi, ...at })
  const grade = FOREMAN.xpGrade * (isTongue ? TIER_BOSS.tongueGrade : 1)
  earnXp(ctx, run, xpOf(level, grade))
  earnScrap(ctx, run, scrapOf(level, grade))
  const rattle = boss === 'boss.bellTongue' ? undefined : FOREMAN_RATTLES[boss]
  if (rattle && !run.rattles.includes(rattle)) earnRattle(ctx, run, rattle)
  const items = temperItems(loot, 'foreman', rollForemanDrops(loot, level, tier), tier)
  const more = foremanMore(tier) + (isTongue ? TIER_BOSS.tongue : 0)
  const count = 1 + (nextInt(loot, 100) < more ? 1 : 0)
  for (let i = 0; i < count; i++) {
    const unique = pickUnique(loot, { job: run.job, tier, foreman: boss, owned: uniquesOf(run) })
    if (!unique) continue
    noteNamed(run, unique)
    giveKept(ctx, run, rollNamed(loot, unique, level), at)
  }
  payPiece(ctx, run, level, at)
  const cores = isTongue ? TIER_BOSS.tongueCores : TIER_BOSS.cores
  gainGoods(ctx, run, [{ good: 'material.foremanCore', count: cores }])
  stowOrMelt(ctx, run, items, at)
  // 센 것과 이름쇠를 다 적은 뒤에 꺾은 것으로 친다. 종의 혀면 여기서 셈이 멈춘다
  addSlain(echo, boss)
}

/** 12단계. 되울림의 종의 혀. 식히러 온 적을 거두고 다음 단계를 연다 */
function fallTongue(ctx: SimContext, run: RunState, foreman: ForemanState): void {
  const { state } = ctx
  const { echo } = run
  if (!echo) return
  const at = { x: foreman.x, z: foreman.z }
  FIGHTS[foreman.boss].leave?.(ctx)
  if (state.enemies.get(foreman.target)) removeEnemy(ctx, foreman.target.index)
  state.boss = null
  delete run.tongueAct
  payEchoForeman(ctx, run, echo, foreman, at)
  const next = Math.min(echo.tier + 1, ECHO_TIERS)
  const opened = next > echo.open ? next : null
  echo.open = Math.max(echo.open, next)
  refresh(ctx)
  const { tier, ticks, kills, named } = echo
  ctx.emit({ type: 'echoCleared', tier, opened, ticks, kills, named: [...named], ...at })
  requestSave(ctx, run, 'echo')
}
