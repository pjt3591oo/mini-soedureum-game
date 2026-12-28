// 할 일의 화살표만 따라 여덟 방향으로 걸어, 물과 담장에 막히지 않고 닿는지 본다.
import { beforeAll, expect, test } from 'vitest'
import { JOURNEY } from '../../src/data/journey.ts'
import { CAMERA_PITCH } from '../../src/shared/camera.ts'
import type { MoveDir } from '../../src/shared/types.ts'
import { createNewSave } from '../../src/sim/save/schema.ts'
import { createSim } from '../../src/sim/sim.ts'
import type { GeneratedWorld } from '../../src/sim/world/generate.ts'
import { type GoalId, goalWay, WAY_FLAT } from '../../src/ui/goals.ts'
import { createPondWorld } from './pondWorld.ts'

let world: GeneratedWorld
beforeAll(() => {
  world = createPondWorld()
})

type Spot = readonly [name: string, x: number, z: number]
const SOUTH: readonly Spot[] = [
  ['시작', 334, 944],
  ['시작 못 서쪽', 310, 955],
  ['쇠문 앞', 404, 920],
]
const NORTH: readonly Spot[] = [
  ['쇠문 너머', 420, 904],
  ['물목 종', 374, 882],
  ['등잔집 안', 498.2, 907.8],
  ['야영지 상자', 632.5, 829],
  ['제단', 496.6, 763.4],
  // 시렁을 막 쓰고 한 걸음 비켜선 자리
  ['시렁 곁', 510, 754.5],
  ['잔교 종', 742, 902],
  ['쐐기문 종', 530, 627.6],
]
/** 쐐기문 종에서 숲을 한 바퀴 돌아오는 차례의 자리들 */
const FOREST: readonly Spot[] = [
  ['쐐기문 종', 530, 627.6],
  ['아궁이 종', 303, 499],
  ['숯가마 야영지', 209, 416.5],
  ['처마 담금통', 113.5, 456],
  ['숯마당 제단', 118, 596],
  ['장작 야영지', 206.5, 678],
  ['잿골 종', 278, 744],
  ['터의 어귀', 137.6, 775],
  ['터의 안', 124, 805],
]

/** 못골을 지나 벌과 능선을 도는 차례의 자리들. 다른 지역에서 건너오는 사람도 있다 */
const SLAG: readonly Spot[] = [
  ['쐐기문 종', 530, 627.6],
  ['아궁이 종', 303, 499],
  ['굴뚝 종', 724, 508],
  ['바가지 야영지', 806, 588],
  ['수렁 종', 880, 718],
  ['찌끼 제단', 922, 518],
  ['빗물 담금통', 902, 396],
  ['기름 관 야영지', 798, 328],
  ['솥지기 어귀', 883.6, 248.4],
  ['솥지기 터의 안', 902, 236],
]
const RIDGE: readonly Spot[] = [
  ['쐐기문 종', 530, 627.6],
  ['굴뚝 종', 724, 508],
  ['돌층 종', 518, 304],
  ['버팀벽 야영지', 398, 240],
  ['바람받이 종', 304, 162],
  ['바람막이 제단', 432, 124],
  ['갈비 야영지', 566, 110],
  ['재받이 담금통', 662, 186],
  ['큰풀무 어귀', 717.7, 110.5],
  ['큰풀무 터의 안', 732, 96],
]

/** 쐐기 셋을 다 박은 뒤 안뜰의 자리들. 종의 혀와 맞서기 전에 어귀 밖에서 드나든다 */
const COURTYARD: readonly Spot[] = [
  ['쐐기문 종', 530, 627.6],
  ['거푸집 야영지', 460, 548],
  ['안뜰 담금통', 564.2, 561.8],
]
const YARD_GOALS: readonly GoalId[] = ['frameCamp', 'bellVat', 'greatBell']

/** 닿은 틱. 막히면 null이다 */
function follow(goal: GoalId, [, x, z]: Spot): number | null {
  const save = createNewSave(7)
  save.world.coldGateOpen = goal !== 'coldGate'
  if (YARD_GOALS.includes(goal)) {
    save.bells = { rung: ['poi.gateBell'], lastTouched: 'poi.gateBell' }
    save.foremen = { beaten: JOURNEY.map(({ boss }) => boss).sort(), wedgesDriven: 3 }
  }
  const sim = createSim({ runSeed: 7, world, save })
  sim.step([{ type: 'debug', op: 'teleport', x, z }])
  for (let tick = 0; tick < 14_400; tick++) {
    const way = goalWay(goal, sim.view)
    if (way === '') return tick
    // 화면의 오른쪽(0°)이 D(3)이고 시계 방향으로 돈다
    // 화살표는 화면의 각도다. 눈금을 끊은 비로 되돌려 가장 가까운 걸음을 고른다
    const angle = (Number.parseInt(way, 10) * Math.PI) / 180
    const seen = Math.sin((CAMERA_PITCH * Math.PI) / 180) / WAY_FLAT
    const turn = Math.round(Math.atan2(Math.sin(angle) / seen, Math.cos(angle)) / (Math.PI / 4))
    const dir = (((turn + 2 + 8) % 8) + 1) as MoveDir
    sim.step([
      { type: 'debug', op: 'kill' },
      { type: 'move', dir },
    ])
    sim.drainEvents()
  }
  return null
}

test.each<[GoalId, readonly Spot[]]>([
  ['coldGate', SOUTH],
  ['sluiceBell', [...SOUTH, ...NORTH]],
  ['oilVat', [...SOUTH, ...NORTH]],
  ['millCamp', [...SOUTH, ...NORTH]],
  ['pondAltar', [...SOUTH, ...NORTH]],
  ['rack', [...SOUTH, ...NORTH]],
  ['gateBell', [...SOUTH, ...NORTH]],
  ['stokeBell', [...SOUTH, ...NORTH, ...FOREST]],
  ['kilnCamp', FOREST],
  ['eavesVat', FOREST],
  ['charAltar', FOREST],
  ['logCamp', FOREST],
  ['ashBell', FOREST],
  ['charMotherYard', FOREST],
  ['stackBell', SLAG],
  ['ladleCamp', SLAG],
  ['mireBell', SLAG],
  ['slagAltar', SLAG],
  ['rainVat', SLAG],
  ['pipeCamp', SLAG],
  ['keeperYard', SLAG],
  ['stepBell', RIDGE],
  ['buttressCamp', RIDGE],
  ['leewardBell', RIDGE],
  ['ridgeAltar', RIDGE],
  ['ribCamp', RIDGE],
  ['cinderVat', RIDGE],
  ['bellowsYard', RIDGE],
  ['seatWedge', [...FOREST, ...SLAG, ...RIDGE]],
  ['driveWedge', FOREST],
  ...YARD_GOALS.map((goal): [GoalId, readonly Spot[]] => [goal, COURTYARD]),
])('%s: 어디서든 화살표를 따라 닿는다', (goal, spots) => {
  const blocked = spots.filter((spot) => follow(goal, spot) === null).map(([name]) => name)
  expect(blocked).toEqual([])
})
