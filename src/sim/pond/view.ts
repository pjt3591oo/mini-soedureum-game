// 회차의 뷰. 상태를 그대로 비추는 게터라 한 번만 만든다. 읽는 이름과 뜻은 sim/view.ts에 있다.

import { BELL_TONGUE } from '../../data/bellTongue.ts'
import { FOREMAN, YARDS } from '../../data/bosses.ts'
import { FIRST_RACK, FIRST_RACK_RATTLES, PIT_RACKS } from '../../data/chimes.ts'
import { ALTAR_WAVES } from '../../data/waves.ts'
import type { PoiId, RattleId } from '../../shared/ids.ts'
import { clamp } from '../../shared/math.ts'
import { STAGE_IDS, type StageData } from '../../shared/stages.ts'
import { nozzleOf } from '../ai/bellowsYard.ts'
import { bellHeat01, bellOf } from '../ai/bellPlates.ts'
import { beat01 } from '../ai/ringerBeat.ts'
import { isThreatened } from '../ai/threat.ts'
import { statusLeft } from '../combat/status.ts'
import { createDelveView, createOfferView } from '../delve/view.ts'
import { withMastery } from '../echo/mastery.ts'
import { createEchoView } from '../echo/view.ts'
import { createFieldEventView } from '../events/view.ts'
import { createGoalsView } from '../goals/view.ts'
import { gearStats } from '../growth/gear.ts'
import { createGrowthView } from '../growth/growthView.ts'
import { xp01 } from '../growth/level.ts'
import { createTradeView } from '../growth/trade.ts'
import { travelLock } from '../growth/travel.ts'
import { createQuestView } from '../quests/view.ts'
import { canGo } from '../stage/stage.ts'
import type { SimState } from '../state.ts'
import { createStreetLogView, createStreetView } from '../street/view.ts'
import type { AltarView, BossView, EndingView, FacilitiesView, RunView, UseView } from '../view.ts'
import type { SimWorld } from '../world/world.ts'
import { rattlesIn } from './pits.ts'
import type { RunState } from './run.ts'
import { offerOf, rackTaken, skillLockOf } from './use.ts'
import { isHolding, wedgeOwner } from './wedge.ts'

/** 받은 값들이 그대로면 앞서 만든 것을 준다. 화면은 같은 객체인지로 다시 그릴지 정한다 */
export function remember<K extends readonly unknown[], T>(keysOf: () => K, make: () => T): () => T {
  let last: K | null = null
  let made: T
  return () => {
    const keys = keysOf()
    if (last?.every((each, i) => each === keys[i])) return made
    last = keys
    made = make()
    return made
  }
}

const lockOf = (state: SimState): UseView['locked'] =>
  state.safe ? null : isThreatened(state) ? 'foe' : 'calm'

export function createRunView(state: SimState, run: RunState, world: SimWorld): RunView {
  const growth = createGrowthView(state, run, world)
  const trade = createTradeView({ state, world }, run)
  const echo = createEchoView({ state, world }, run)
  const delveOffer = createOfferView(state, run)
  const delve = createDelveView(state, run)
  const fieldEvent = createFieldEventView(run)
  const street = createStreetView(state, run)
  const streetLog = createStreetLogView(state, run)
  const goals = createGoalsView({ state }, run)
  const quests = createQuestView({ state, world }, run)
  const { player } = state
  const landOf = () => {
    if (!state.land) throw new Error('땅이 없는 회차다')
    return state.land
  }
  const stats = remember(
    () => [player.gear, player.level, run.equipped, run.job],
    () =>
      player.gear ??
      withMastery(gearStats(player.level, run.equipped, run.growth, run.job), run.growth.mastery),
  )
  // 쓸 수 있는 시렁 앞이면 굴의 적은 이미 없다
  const rackHere = () => (run.use?.kind === 'rack' ? run.use.poi : FIRST_RACK)
  const offer = remember(
    () => [run.rattles, run.done.length, rackHere()],
    (): readonly RattleId[] => offerOf(run, rackHere()),
  )
  const stage = remember(
    () => [
      ...[run.stage.now, run.stage.cleared, !!run.echo, run.wedgesDriven, run.wedgeFrom],
      ...[travelLock(state, run), !!run.leaving],
    ],
    (): StageData => ({
      ...{
        now: run.stage.now,
        cleared: [...run.stage.cleared],
        lock: travelLock(state, run),
        leaving: !!run.leaving,
      },
      open: STAGE_IDS.filter((id) => canGo(run, id, wedgeOwner(state.land?.beaten ?? [], run))),
    }),
  )
  const use = remember(
    () => [run.use?.kind, run.use?.poi, run.use?.npc, lockOf(state)],
    (): UseView | null => run.use && { ...run.use, locked: lockOf(state) },
  )
  const altar = remember(
    () => [
      run.altar,
      run.altar?.stage,
      run.altar?.phase,
      run.altar?.restLeft,
      run.altar?.members.length,
    ],
    (): AltarView | null => {
      if (!run.altar) return null
      const { poi, wave, stage, phase, restLeft, total, members } = run.altar
      const { stages } = ALTAR_WAVES[wave]
      return { poi, stage, stages: stages.length, phase, left: members.length, total, restLeft }
    },
  )
  return {
    get runSeed() {
      return run.runSeed
    },
    get playTicks() {
      return state.playTicks
    },
    get safe() {
      return state.safe
    },
    get threatened() {
      return isThreatened(state)
    },
    get skillLock() {
      return skillLockOf(state)
    },
    get job() {
      return run.job
    },
    get level() {
      return player.level
    },
    get xp() {
      return run.xp
    },
    get xp01() {
      return xp01({ level: player.level, xp: run.xp })
    },
    get scrap() {
      return run.scrap
    },
    get equipped() {
      return run.equipped
    },
    get bag() {
      return run.bag
    },
    get stats() {
      return stats()
    },
    get spree() {
      return run.spree
    },
    get skills() {
      return run.skills
    },
    get rattles() {
      return run.rattles
    },
    get rings() {
      return player.rings
    },
    get bells() {
      return landOf().rung
    },
    get lastTouched() {
      return run.lastTouched
    },
    get found() {
      return run.found
    },
    get done() {
      return run.done
    },
    get chests() {
      return run.chests
    },
    get coldGateOpen() {
      return Object.keys(run.gateHeat).some((id) => landOf().gates[id])
    },
    get rackTaken() {
      return rackTaken(run)
    },
    get rackOffer() {
      return offer()
    },
    get stage() {
      return stage()
    },
    get wedgesDriven() {
      return run.wedgesDriven
    },
    get wedge() {
      if (run.wedge.seated) return 'seated'
      return isHolding(landOf().beaten, run.wedgesDriven) ? 'held' : 'none'
    },
    get wedgeFrom() {
      return wedgeOwner(landOf().beaten, run)
    },
    get use() {
      return use()
    },
    get altar() {
      return altar()
    },
    get kills() {
      return run.kills
    },
    get falls() {
      return run.falls ?? 0
    },
    get itemsTaken() {
      return run.itemsTaken
    },
    growth,
    get trade() {
      return trade()
    },
    get echo() {
      return echo()
    },
    get delveOffer() {
      return delveOffer()
    },
    get delve() {
      return delve()
    },
    get street() {
      return street()
    },
    get streetLog() {
      return streetLog()
    },
    get quests() {
      return quests()
    },
    get fieldEvent() {
      return fieldEvent()
    },
    get goals() {
      return goals()
    },
  }
}

/** 이름마다 지금 값을 읽는 게터를 둔 객체 */
function live<K extends string, V>(ids: readonly K[], read: (id: K) => V): Record<K, V> {
  const made = {} as Record<K, V>
  for (const id of ids) {
    Object.defineProperty(made, id, { enumerable: true, get: () => read(id) })
  }
  return made
}

/** 옛 종지기의 마당에 매단 종은 셋이다 */
const RINGER_BELLS = 3
const NO_BELLS: readonly never[] = []

/** 도편수의 뷰. 부르는 쪽이 싸우는 동안에만 내놓는다 */
export function createBossView(state: SimState): BossView {
  const body = () => state.enemies.items[state.boss?.target.index ?? 0]
  const now = () => state.boss?.bellows
  const nozzle = {
    get x() {
      return nozzleOf(body()).x
    },
    get z() {
      return nozzleOf(body()).z
    },
    get facing() {
      return now()?.facing ?? 0
    },
  }
  const bellows: BossView['bellows'] = {
    get stage() {
      return now()?.stage ?? 'lead'
    },
    get stage01() {
      const { tick = 0, ticks = 1 } = now() ?? {}
      return tick / ticks
    },
    nozzle,
    get covered() {
      return now()?.stage === 'blow'
    },
  }
  const swing = () => state.boss?.tongue
  const HOME = { x: 0, z: 0 }
  const tongue: BossView['tongue'] = {
    get stage() {
      return swing()?.stage ?? 'still'
    },
    get stage01() {
      const { tick = 0, ticks = 0 } = swing() ?? {}
      return ticks > 0 ? Math.min(tick / ticks, 1) : 0
    },
    get hang() {
      return swing()?.hang ?? HOME
    },
    get facing() {
      return swing()?.lane ?? 0
    },
    get out() {
      return swing()?.out ?? 0
    },
    get hidden() {
      return state.boss?.phase === 1
    },
    get coolers() {
      const list = bellOf(state)?.coolers ?? []
      return list.filter(({ target }) => state.enemies.get(target)).length
    },
    get waveLeft() {
      const now = bellOf(state)
      return now && state.boss ? Math.max(now.waveAt - state.boss.clock, 0) : 0
    },
  }
  const rung = () => state.boss?.ringer
  const bells = Array.from({ length: RINGER_BELLS }, (_, index) => {
    const bell = () => rung()?.bells[index]
    return {
      get x() {
        return bell()?.x ?? 0
      },
      get z() {
        return bell()?.z ?? 0
      },
      get ready01() {
        const { readyAt = 0, rest = 1 } = bell() ?? {}
        return 1 - clamp((readyAt - (state.boss?.clock ?? 0)) / rest, 0, 1)
      },
      get wave01() {
        const { waveLeft = 0, waveTicks = 1 } = bell() ?? {}
        return waveLeft > 0 ? 1 - waveLeft / waveTicks : 0
      },
      get fallen() {
        return bell()?.fallen ?? false
      },
    }
  })
  const ringer: BossView['ringer'] = {
    get beats() {
      return rung()?.order.length ?? 0
    },
    get beat() {
      return rung()?.beat ?? 0
    },
    get beat01() {
      const now = rung()
      return now ? beat01(now) : 0
    },
    get bells() {
      // 종이 없는 마당이면 비어 있다
      return rung()?.bells.length ? bells : NO_BELLS
    },
  }
  return {
    get id() {
      return state.boss?.boss ?? 'boss.charMother'
    },
    get phase() {
      return state.boss?.phase ?? 0
    },
    get health01() {
      return body().health01
    },
    get level() {
      return body().level
    },
    get plates() {
      return body().plates
    },
    get platesMax() {
      return body().platesMax
    },
    get wind01() {
      const wind = state.boss?.wind && state.hazards.get(state.boss.wind)
      return wind ? wind.elapsed / wind.total : 0
    },
    get groggy01() {
      return statusLeft(body(), 'status.groggy') / FOREMAN.groggyTicks
    },
    get guard01() {
      const { boss } = state
      const ticks = boss && YARDS[boss.boss].guardTicks
      return ticks ? Math.max((boss.guardUntil ?? 0) - boss.clock, 0) / ticks : 0
    },
    get bellHeat01() {
      const plates = bellOf(state)
      return plates ? bellHeat01(plates) : 0
    },
    get bellows() {
      return state.boss?.bellows && bellows
    },
    get tongue() {
      return state.boss?.tongue && tongue
    },
    get ringer() {
      return state.boss?.ringer && ringer
    },
  }
}

/** 엔딩의 뷰. 부르는 쪽이 엔딩 동안에만 내놓는다 */
export function createEndingView(state: SimState): EndingView {
  const HOME = { x: 0, z: 0 }
  return {
    get step() {
      return state.ending?.step ?? 'quench'
    },
    get step01() {
      const { tick = 0, ticks = 0 } = state.ending ?? {}
      return ticks > 0 ? tick / ticks : 0
    },
    get bells() {
      return state.ending?.bells ?? 0
    },
    get best() {
      return state.ending?.best ?? 0
    },
    get bell() {
      return state.ending?.bell ?? HOME
    },
  }
}

const WEDGE_HEATS = ['cold', 'warm', 'hot', 'bright'] as const

export function createFacilitiesView(
  state: SimState,
  run: RunState,
  chests: readonly PoiId[],
  anvils: number,
  plates = 0,
  sockets = 3,
): FacilitiesView {
  const heat = () => (run.wedge.seated ? WEDGE_HEATS[run.wedge.heat] : 'socket')
  const wedge = (index: number) => {
    if (sockets === 1) return run.stage.cleared.includes(run.stage.now) ? 'driven' : heat()
    if (index < run.wedgesDriven) return 'driven'
    return index === run.wedgesDriven ? heat() : 'socket'
  }
  return {
    gateHeat: live(Object.keys(run.gateHeat), (id) => run.gateHeat[id].heat),
    chestsOpen: live(chests, (id) => run.chests.includes(id)),
    // 고르기 전에는 셋이 걸려 있고, 고르면 남은 둘을 거둔다
    rattlesLeft: live([FIRST_RACK, ...PIT_RACKS], (id) => {
      if (id !== FIRST_RACK) return rattlesIn(run, id)
      return rackTaken(run) ? 0 : FIRST_RACK_RATTLES.length
    }),
    vatsEmpty: live(Object.keys(run.vats) as PoiId[], (id) => run.vats[id] > 0),
    get wedges() {
      return Array.from({ length: sockets }, (_, i) => wedge(i))
    },
    ...(anvils > 0 && {
      anvils: Array.from({ length: anvils }, (_, i) => i).reduce<(0 | 1 | 2 | 3)[]>(
        (list, i) =>
          Object.defineProperty(list, i, {
            enumerable: true,
            get: () => state.boss?.bellows?.anvils[i].heat ?? 0,
          }),
        [],
      ),
    }),
    ...(plates > 0 && {
      bellPlates: Array.from({ length: plates }, (_, i) => i).reduce<number[]>(
        (list, i) =>
          Object.defineProperty(list, i, {
            enumerable: true,
            get: () => (bellOf(state)?.plates[i] ?? 0) / BELL_TONGUE.plateHeat,
          }),
        [],
      ),
    }),
  }
}
