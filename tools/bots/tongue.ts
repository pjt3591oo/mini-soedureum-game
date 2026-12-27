// 종의 혀의 봇전. 손마다 몇 판을 돌려 막마다의 시간과 승패를 적는다.
// 사용: node tools/bots/tongue.ts [판 수=1] [--tries=1] [--hands=standard,casual,beginner] [--minutes=10]
import { HANDS, type HandId } from './bot.ts'
import { runTongue } from './tongueRun.ts'
import { createTongueWorld } from './tongueWorld.ts'

const option = (name: string, or: string) =>
  process.argv.find((each) => each.startsWith(`--${name}=`))?.split('=')[1] ?? or
const maxTicks = 3_600 * Number(option('minutes', '10'))
const count = Number(process.argv[2]?.startsWith('--') ? 1 : (process.argv[2] ?? 1))
const tries = Number(option('tries', '1'))
const hands = option('hands', 'standard,casual,beginner')
  .split(',')
  .filter((each): each is HandId => Object.hasOwn(HANDS, each))
const seconds = (ticks: number | null) => (ticks === null ? '-' : `${Math.round(ticks / 60)}초`)

const world = createTongueWorld()
for (const hand of hands) {
  for (let seed = 1; seed <= count; seed++) {
    const run = runTongue({ world, seed, hand, head: 'head.pick', plan: 'long', tries, maxTicks })
    const { won, falls, actOne, actTwo, hurt, bossHealth01, bell01, problems, flasksUsed } = run
    const times = `1막 ${seconds(actOne)} 2막 ${seconds(actTwo)}`
    const left = won ? '' : ` 남은 생명 ${bossHealth01.toFixed(2)} 종의 열기 ${bell01.toFixed(2)}`
    console.log(
      `${hand} ${seed}: ${won ? '이김' : '짐'} ${times}${left} 쓰러짐 ${falls} 못물 ${flasksUsed}`,
      JSON.stringify(hurt),
      `어긋남 ${problems.length}`,
      ...problems.slice(0, 5),
      run.log.join(' '),
      JSON.stringify(run.counts),
    )
  }
}
