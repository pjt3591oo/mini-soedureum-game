import { BELL_TONGUE } from '../../data/bellTongue.ts'
import { HEADS } from '../../data/heads.ts'
import { MEDIUMS } from '../../data/mediums.ts'
import { HEAT, PLAYER_RADIUS } from '../../data/player.ts'
import { AIM_STEPS_PER_METER } from '../../shared/constants.ts'
import { DELVE_GATE_IDS, type DelveCommand, FIELD_EVENT_IDS } from '../../shared/delve.ts'
import type { EchoCommand } from '../../shared/echo.ts'
import type { GoalsCommand } from '../../shared/goals.ts'
import type { GrowthCommand, SkillSlotIndex } from '../../shared/growth.ts'
import type { EliteId } from '../../shared/ids.ts'
import type { QuestCommand } from '../../shared/quests.ts'
import type { StageCommand } from '../../shared/stages.ts'
import type { StreetCommand } from '../../shared/street.ts'
import type { TradeCommand } from '../../shared/trade.ts'
import type {
  Command,
  DebugCommand,
  MenuCommand,
  MoveDir,
  RejectReason,
} from '../../shared/types.ts'
import { bellOf } from '../ai/bellPlates.ts'
import { isSwarm } from '../ai/moths.ts'
import { isReadyEnemy, spawnEnemy } from '../ai/spawn.ts'
import { addSorted } from '../ai/wake.ts'
import { revivePlayer } from '../arena/revive.ts'
import { setHeat } from '../combat/heat.ts'
import type { SimContext } from '../context.ts'
import { applyDelve, enterAt, isDelveCommand } from '../delve/commands.ts'
import { applyEcho, isEchoCommand } from '../echo/commands.ts'
import { hearEnding } from '../ending.ts'
import { enterEndless } from '../endless/run.ts'
import { startFieldEvent } from '../events/fieldEvent.ts'
import { applyGoals, isGoalsCommand } from '../goals/commands.ts'
import { applyGrowth, isGrowthCommand } from '../growth/commands.ts'
import { applyTrade, isTradeCommand } from '../growth/trade.ts'
import { READY_RATTLES, wearRattle } from '../player/build.ts'
import { clearInput, pressIntent } from '../player/intent.ts'
import { endMotion } from '../player/motion.ts'
import { equipFrom, equipSkill, salvageFrom, takeRattle, wearAtBell } from '../pond/use.ts'
import { applyQuest, isQuestCommand } from '../quests/commands.ts'
import { FOREMAN_IDS, SKILL_IDS, SKILL_SLOTS } from '../save/catalog.ts'
import { goStage, isStageCommand } from '../stage/stage.ts'
import { applyStreet, enterStreet, isStreetCommand } from '../street/run.ts'
import { placeBody } from '../world/collide.ts'
import { setGate, setSootStage } from '../world/doors.ts'
import { clampToWalkable } from '../world/walkable.ts'
import { landPlayer } from './moveAll.ts'

/**
 * 1단계. 명령을 배열 순서대로 적용한다. 멈춘 동안의 메뉴 명령도 이 함수가 처리한다.
 * 디버그 콘솔과 불러온 기록에서는 타입이 지켜지지 않을 수 있어 값을 다시 검사한다.
 */
export function applyCommands(ctx: SimContext, commands: readonly (Command | MenuCommand)[]): void {
  // 멈춘 화면의 명령도 엔딩에서는 두 입력만 듣는다. 틱의 명령은 `tickEnding`이 먼저 받는다
  if (ctx.state.ending) {
    hearEnding(ctx, ctx.state.ending, commands)
    return
  }
  for (const command of commands) {
    const reason = applyCommand(ctx, command)
    if (reason) ctx.emit({ type: 'commandRejected', command: command.type, reason })
  }
}

/** 정수 명령의 -0은 0으로 바꾼다. JSON을 거친 기록에서는 -0이 0이 되어 재생 해시가 갈라진다 */
function applyCommand(ctx: SimContext, command: Command | MenuCommand): RejectReason | null {
  const { player, run } = ctx.state
  switch (command.type) {
    case 'move':
      if (!Number.isInteger(command.dir) || command.dir < 0 || command.dir > 8) return 'invalid'
      player.moveDir = (command.dir + 0) as MoveDir
      return null
    case 'aim':
      if (!Number.isSafeInteger(command.x) || !Number.isSafeInteger(command.z)) return 'invalid'
      player.aim ??= { x: 0, z: 0 }
      player.aim.x = (command.x + 0) / AIM_STEPS_PER_METER
      player.aim.z = (command.z + 0) / AIM_STEPS_PER_METER
      return null
    case 'light':
      if (typeof command.down !== 'boolean') return 'invalid'
      player.lightHeld = command.down
      if (command.down) pressIntent(player, 'light')
      return null
    case 'heavy':
      if (command.phase !== 'press' && command.phase !== 'release') return 'invalid'
      player.heavyHeld = command.phase === 'press'
      if (player.heavyHeld) pressIntent(player, 'heavy')
      // 모으기도 전에 뗐으면 없던 일이다
      else if (player.buffer?.intent === 'heavy') player.buffer = null
      return null
    case 'heavyCancel':
      clearInput(player)
      if (player.motion === 'charge') {
        endMotion(player)
        player.motionTick = 0
      }
      return null
    case 'roll':
    case 'use':
    case 'flask':
      pressIntent(player, command.type)
      return null
    case 'skill':
      if (!isSkillSlot(command.slot, player.skills.length)) return 'invalid'
      pressIntent(player, 'skill', (command.slot + 0) as SkillSlotIndex)
      return null
    case 'revive':
      if (player.motion !== 'dead') return 'unavailable'
      revivePlayer(ctx)
      return null
    case 'chooseHead':
      if (!Object.hasOwn(HEADS, command.head)) return 'invalid'
      if (run) return 'unavailable'
      player.head = command.head
      return null
    case 'wearRattle':
      if (command.ring !== 0 && command.ring !== 1 && command.ring !== 2) return 'invalid'
      if (command.rattle !== null && !READY_RATTLES.includes(command.rattle)) return 'unavailable'
      if (run) return wearAtBell(ctx, run, command.ring, command.rattle)
      wearRattle(player, command.ring, command.rattle)
      return null
    case 'equip':
      return run ? equipFrom(ctx, run, command.index) : 'unavailable'
    case 'salvage':
      return run ? salvageFrom(ctx, run, command.index) : 'unavailable'
    case 'equipSkill':
      if (!isSkillSlot(command.slot, player.skills.length)) return 'invalid'
      if (!SKILL_IDS.includes(command.skill)) return 'invalid'
      return run
        ? equipSkill(ctx, run, (command.slot + 0) as SkillSlotIndex, command.skill)
        : 'unavailable'
    case 'takeRattle':
      return run ? takeRattle(ctx, run, command.rack, command.rattle) : 'unavailable'
    case 'setAssist':
      if (typeof command.on !== 'boolean') return 'invalid'
      // 끄면 칸도 없앤다. 켠 적 없는 회차와 해시가 같다
      if (command.on) player.assist = true
      else delete player.assist
      return null
    case 'endingInput':
      return 'unavailable'
    case 'debug':
      return applyDebug(ctx, command)
    default:
      return applyGrown(ctx, command)
  }
}

/** 칸의 번호인가. 넷째 칸은 첫 쐐기를 박은 뒤에만 있다 */
const isSkillSlot = (slot: number, slots: number): boolean =>
  Number.isInteger(slot) && slot >= 0 && slot < Math.max(slots, SKILL_SLOTS)

/** 넓힌 성장과 상점의 명령. 기록에서 온 모르는 이름이면 `unknown`, 회차가 없으면 `unavailable`이다 */
function applyGrown(
  ctx: SimContext,
  command:
    | GrowthCommand
    | TradeCommand
    | EchoCommand
    | DelveCommand
    | GoalsCommand
    | QuestCommand
    | StreetCommand
    | StageCommand,
): RejectReason | null {
  const { run } = ctx.state
  if (isQuestCommand(command)) return run ? applyQuest(ctx, run, command) : 'unavailable'
  if (isStageCommand(command)) return run ? goStage(ctx, run, command) : 'unavailable'
  if (isStreetCommand(command)) return run ? applyStreet(ctx, run, command) : 'unavailable'
  if (isDelveCommand(command)) return run ? applyDelve(ctx, run, command) : 'unavailable'
  if (isGoalsCommand(command)) return run ? applyGoals(ctx, run, command) : 'unavailable'
  if (isEchoCommand(command)) return run ? applyEcho(ctx, run, command) : 'unavailable'
  if (isTradeCommand(command)) return run ? applyTrade(ctx, run, command) : 'unavailable'
  if (!isGrowthCommand(command)) return 'unknown'
  return run ? applyGrowth(ctx, run, command) : 'unavailable'
}

const ELITE_IDS: readonly EliteId[] = [
  'elite.chilling',
  'elite.echoing',
  'elite.plated',
  'elite.pulling',
]

function applyDebug(ctx: SimContext, command: DebugCommand): RejectReason | null {
  const { state } = ctx
  const { player, enemies, wave, run } = state
  switch (command.op) {
    case 'teleport':
      if (!Number.isFinite(command.x) || !Number.isFinite(command.z)) return 'invalid'
      player.x = clampToWalkable(ctx.world, command.x)
      player.z = clampToWalkable(ctx.world, command.z)
      placeBody(ctx.world, player, PLAYER_RADIUS)
      landPlayer(ctx)
      return null
    case 'spawn': {
      const { enemy, x, z, medium = 'water', level = 1, passive = false, elite } = command
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Object.hasOwn(MEDIUMS, medium)) {
        return 'invalid'
      }
      if (!Number.isInteger(level) || level < 1 || level > 99) return 'invalid'
      if (typeof passive !== 'boolean') return 'invalid'
      if (elite !== undefined && !ELITE_IDS.includes(elite)) return 'invalid'
      if (!isReadyEnemy(enemy)) return 'unavailable'
      if (elite && enemy === 'enemy.sootMoths') return 'unavailable'
      const at = { x: clampToWalkable(ctx.world, x), z: clampToWalkable(ctx.world, z) }
      const index = spawnEnemy(ctx, {
        ...{ id: enemy, ...at, medium, level, passive, aware: false },
        ...(elite && { elite }),
      })
      return index < 0 ? 'unavailable' : null
    }
    case 'heat':
      if (!Number.isInteger(command.value) || command.value < 0 || command.value > HEAT.max) {
        return 'invalid'
      }
      setHeat(ctx, command.value + 0)
      return null
    case 'health':
      if (!(command.value >= 0 && command.value <= 1)) return 'invalid'
      if (player.motion === 'dead') return 'unavailable'
      player.health = player.healthMax * (command.value + 0)
      return null
    case 'kill':
      for (const each of enemies.items) {
        if (!each.isTarget && !(each.alive && isSwarm(each))) continue
        each.health = 0
        each.lastHit.source = 'debug'
      }
      return null
    case 'waves':
      if (typeof command.on !== 'boolean') return 'invalid'
      if (!wave) return 'unavailable'
      wave.held = !command.on
      return null
    case 'gate':
      if (typeof command.id !== 'string' || typeof command.open !== 'boolean') return 'invalid'
      return setGate(ctx, command.id, command.open) ? null : 'unavailable'
    case 'soot':
      if (![0, 1, 2, 3].includes(command.stage)) return 'invalid'
      return setSootStage(ctx, (command.stage + 0) as 0 | 1 | 2 | 3) ? null : 'unavailable'
    case 'ring': {
      const { land } = ctx.world
      if (!land || !state.land) return 'unavailable'
      const district = land.layout.districts.find(({ bell }) => bell === command.bell)
      if (!district) return 'invalid'
      addSorted(state.land.rung, command.bell)
      if (run) {
        run.boilUnlocked = true
        addSorted(run.found, command.bell)
        addSorted(run.done, command.bell)
        run.districts[district.id] ??= state.tick
      }
      return null
    }
    case 'bell': {
      const { heat } = command
      if (!Number.isInteger(heat) || heat < 0 || heat > BELL_TONGUE.plateHeat) return 'invalid'
      const tongue = bellOf(state)
      if (!tongue) return 'unavailable'
      tongue.plates = tongue.plates.map(() => heat + 0)
      return null
    }
    case 'slay':
      if (!state.land) return 'unavailable'
      if (!FOREMAN_IDS.includes(command.foreman)) return 'invalid'
      addSorted(state.land.beaten, command.foreman)
      return null
    case 'fieldEvent':
      if (!FIELD_EVENT_IDS.includes(command.event)) return 'invalid'
      return run && startFieldEvent(ctx, run, command.event) ? null : 'unavailable'
    case 'delve':
      if (!DELVE_GATE_IDS.includes(command.gate)) return 'invalid'
      if (!run || run.street?.inside) return 'unavailable'
      return enterAt(ctx, run, command.gate, command.pick, command.depth)
    case 'street':
      if (!run || run.delve || run.street?.inside || player.health <= 0) return 'unavailable'
      enterStreet(ctx, run)
      return null
    case 'endless': {
      const { gate, floor } = command
      if (!DELVE_GATE_IDS.includes(gate)) return 'invalid'
      if (!Number.isInteger(floor) || floor < 1 || floor > 200) return 'invalid'
      if (!run || run.delve || run.street?.inside || player.health <= 0) return 'unavailable'
      enterEndless(ctx, run, gate, floor + 0)
      return null
    }
    default:
      return 'unknown'
  }
}
