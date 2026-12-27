// 공적의 셈을 듣는 한 곳. 사건 하나에 수 하나를 올리기만 한다. 이루었는지는 `tickGoals`가 이따금 본다.

import { isElite } from '../../data/enemies.ts'
import { GOAL } from '../../data/goals.ts'
import type { GoalCountId } from '../../shared/goals.ts'
import { isJobSkill, type JobId } from '../../shared/jobs.ts'
import type { SimEventBody } from '../../shared/types.ts'
import type { RunState } from '../pond/run.ts'
import type { SimState } from '../state.ts'
import { addCount, bestFloor, clearCount, raiseCount, setRecord } from './counts.ts'

type Job = 'quencher' | 'bellows' | 'chain' | 'edge'
const JOB_KEYS: Readonly<Record<JobId, Job>> = {
  'job.quencher': 'quencher',
  'job.bellows': 'bellows',
  'job.chain': 'chain',
  'job.edge': 'edge',
}
const ofJob = <K extends 'Kills' | 'Skills' | 'Echo'>(run: RunState, kind: K): GoalCountId =>
  `${JOB_KEYS[run.job]}${kind}`

const EVENTS = {
  'event.siege': 'carts',
  'event.thief': 'thieves',
  'event.surge': 'surges',
} as const

const nearlyOut = ({ player }: SimState): boolean =>
  player.health > 0 && player.health <= GOAL.lastBreath * player.healthMax

export function noteGoal(state: SimState, run: RunState, event: SimEventBody): void {
  switch (event.type) {
    case 'enemyDied': {
      if (event.source === 'debug') return
      addCount(run, ofJob(run, 'Kills'))
      if (run.street?.inside) addCount(run, 'streetKills')
      const enemy = state.enemies.items[event.target.index]
      if (isElite(enemy)) {
        addCount(run, 'elites')
        if (nearlyOut(state)) addCount(run, 'lastBreath')
      }
      if (event.source === 'heavy') addCount(run, 'heavyKills')
      if (event.source === 'burning' || event.source === 'field') addCount(run, 'fireKills')
      const { tick } = state
      const now = run.goalKills?.tick === tick ? run.goalKills.count + 1 : 1
      run.goalKills = { tick, count: now }
      raiseCount(run, 'manyAtOnce', now)
      return
    }
    case 'hitLanded':
      if (event.byBody && event.lethal) addCount(run, 'bodyKills')
      return
    case 'bossSlain':
      addCount(run, 'bosses')
      if (run.delve) addCount(run, 'delveBosses')
      if (event.boss === 'boss.oldRinger') addCount(run, 'ringer')
      if (nearlyOut(state)) addCount(run, 'lastBreath')
      return
    case 'ringerBellStruck':
      if (event.rang) addCount(run, 'ringerBells')
      return
    case 'quenched':
      addCount(run, 'quenches')
      if (event.perfect) addCount(run, 'perfectQuenches')
      if (event.executed) addCount(run, 'executes')
      return
    case 'perfectDodge':
      addCount(run, 'dodges')
      return
    case 'parried':
      addCount(run, 'parries')
      return
    case 'skillUsed':
      if (isJobSkill(event.skill)) addCount(run, ofJob(run, 'Skills'))
      return
    case 'itemReforged':
      addCount(run, 'reforges')
      return
    case 'tierRaised':
      addCount(run, 'raises')
      return
    case 'playerDied':
      if (run.echo && !run.delve) addCount(run, 'echoFalls')
      return
    case 'echoStarted':
      clearCount(run, 'echoFalls')
      return
    case 'echoCleared': {
      const { tier, ticks } = event
      addCount(run, ofJob(run, 'Echo'))
      if (ticks <= GOAL.fastEcho) addCount(run, 'fastEcho')
      if (!run.goals?.counts?.echoFalls) addCount(run, 'flawlessEcho')
      const echo = run.goals?.records?.echo ?? []
      const old = echo.find((each) => each.tier === tier)
      if (old && old.ticks <= ticks) return
      const rest = echo.filter((each) => each.tier !== tier)
      setRecord(run, { echo: [...rest, { tier, ticks }].sort((a, b) => a.tier - b.tier) })
      tell(run, 'echo', ticks)
      return
    }
    case 'delveWon': {
      if (event.floor !== undefined || !run.delve) return
      if (event.fast) addCount(run, 'fastDelves')
      const { ticks } = event
      const old = run.goals?.records?.delve
      if (old && old.ticks <= ticks) return
      setRecord(run, { delve: { ticks, depth: run.delve.depth } })
      tell(run, 'delve', ticks)
      return
    }
    case 'floorCleared': {
      const { floor } = event
      if (floor >= GOAL.dryFloors && !run.delve?.endless?.wet) addCount(run, 'dryDescent')
      if (floor <= bestFloor(run)) return
      setRecord(run, { floors: { ...run.goals?.records?.floors, [run.job]: floor } })
      tell(run, 'floor', floor)
      return
    }
    case 'blessingTaken':
      addCount(run, 'blessings')
      return
    case 'fieldEventEnded':
      if (event.outcome !== 'won') return
      addCount(run, 'events')
      addCount(run, EVENTS[event.event])
      return
    case 'chestOpened':
      if (event.chest.startsWith('poi.streetChest')) addCount(run, 'streetChests')
      return
  }
}

/** 듣는 도중에는 새 사건을 내지 않는다. 다음 `tickGoals`가 알린다 */
function tell(run: RunState, record: 'floor' | 'echo' | 'delve' | 'spree', value: number): void {
  run.goalNews = [
    ...(run.goalNews ?? []).filter((each) => each.record !== record),
    { record, value },
  ]
}
