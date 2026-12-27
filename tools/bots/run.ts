// 전체 봇(06의 18.4절, 03의 12절). `node tools/bots/run.ts [--seeds 이름] [--chains 100] [--threads n] [--out 폴더]`
// 종료 코드: 0 합격, 1 기준 미달, 2 재지 못했다.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { HEAD_IDS } from '../../src/data/heads.ts'
import { HANDS, type Policy } from './bot.ts'
import type { Job } from './job.ts'
import { runCells } from './pool.ts'
import { judge, type Summary, summarize } from './report.ts'

const POLICY_NAMES = {
  now: '곧바로 담금',
  white: '백열까지',
  boil: '끓음에서만',
  finish: '마무리',
  mixed: '혼합(관문)',
  none: '담그지 않음',
} as const satisfies Record<Policy, string>
/** 담그지 않는 놀이는 견주기만 한다 */
const POLICY_ORDER = ['now', 'white', 'boil', 'finish', 'mixed', 'none'] as const

const HEAD_NAMES = { 'head.broad': '넓적메', 'head.pick': '뾰족메', 'head.twin': '쌍메' } as const

const { values } = parseArgs({
  options: {
    /** 조정에는 tune을 쓴다. final은 판정용이라 조정이 끝난 뒤에만 돌린다 */
    seeds: { type: 'string', default: 'tune' },
    chains: { type: 'string', default: '100' },
    threads: { type: 'string' },
    out: { type: 'string' },
  },
})
const chains = Number(values.chains)
const threads = values.threads === undefined ? undefined : Number(values.threads)
if (!Number.isInteger(chains) || chains < 1 || (threads !== undefined && !(threads >= 1))) {
  console.error('--chains와 --threads는 1 이상의 정수다')
  process.exit(2)
}

interface Row {
  label: string
  options: Job['options']
  chains: number
  /** 끝나지 않는 판이 있을 수 있다. 적기만 하고 실패로 보지 않는다 */
  mayStall?: true
}
const rows: Row[] = []
for (const head of HEAD_IDS) {
  for (const policy of POLICY_ORDER) {
    const label = `${HEAD_NAMES[head]} · ${POLICY_NAMES[policy]}`
    const options = { head, policy, hand: HANDS.standard, pace: 'measure' } as const
    rows.push({ label, options, chains })
  }
}
const measured = rows.length
// 처음 하는 사람의 첫 두 판. 노는 방 그대로 치르고 메머리는 처음 드는 뾰족메다
for (const policy of ['none', 'now', 'mixed'] as const) {
  const options = {
    head: 'head.pick',
    policy,
    hand: HANDS.novice,
    pace: 'play',
    fights: 2,
  } as const
  rows.push({
    label: `처음 · ${policy === 'mixed' ? '혼합' : POLICY_NAMES[policy]}`,
    options,
    chains: chains * 3,
  })
}
rows.push({
  label: '뚜껑 앞에서 약공격만',
  options: { head: 'head.pick', policy: 'mixed', hand: HANDS.stubborn, pace: 'play', fights: 2 },
  ...{ chains: chains * 3, mayStall: true },
})

const started = performance.now()
const cells = await runCells(rows, values.seeds, threads).catch((error: unknown) => {
  console.error('봇이 멈췄다:', error)
  process.exit(2)
})
const summaries = cells.map(summarize)
const seconds = (performance.now() - started) / 1000

const pc = (value: number) => `${(100 * value).toFixed(0)}%`
const one = (value: number) => value.toFixed(1)
const two = (value: number) => value.toFixed(2)
const line = (cellsOf: readonly string[]) => console.log(`| ${cellsOf.join(' | ')} |`)
const table = (head: readonly string[], body: readonly string[][]) => {
  console.log('')
  line(head)
  line(head.map(() => '---'))
  for (const each of body) line(each)
}

const distribution = ({ share, seconds: s, perFight, deaths, fights, after }: Summary) => [
  ...[share.red, share.yellow, share.white, share.perfect].map(pc),
  ...s.map(one),
  ...[perFight.quenches, perFight.fizzles, perFight.flasks].map(two),
  pc(perFight.hurt),
  `${pc(deaths / fights)}(${deaths})`,
  one(after.flasks),
]
table(
  [
    ...['계열 · 정책', '적열', '황열', '백열', '완전', '소 초', '중 초', '대 초'],
    ...['판당 담금', '판당 헛김', '판당 병', '판당 잃은 생명', '죽은 판', '남은 병'],
  ],
  rows.slice(0, measured).map(({ label }, i) => [label, ...distribution(summaries[i])]),
)

/** 사슬이 두 판뿐이다. 판마다 새 회차가 아니라 이어서 치른 두 판을 센다 */
const firstTwo = rows.slice(measured).map(({ label }, i) => {
  const all = cells[measured + i].chains
  const died = (test: (fights: (typeof all)[number]) => boolean) => all.filter(test).length
  return {
    label,
    chains: all.length,
    first: died(([first]) => !first.won) / all.length,
    second: died(([first, second]) => first.won && second?.won === false) / all.length,
    either: died((fights) => fights.some(({ won }) => !won)) / all.length,
    ...{ hurt: summaries[measured + i].perFight.hurt, seconds: summaries[measured + i].seconds },
  }
})
table(
  [
    '첫 두 판',
    '회차',
    '첫 판에서 죽음',
    '둘째 판에서 죽음',
    '두 판 안에 죽음',
    '판당 잃은 생명',
    '소 초',
    '중 초',
  ],
  firstTwo.map((each) => [
    ...[each.label, String(each.chains), pc(each.first), pc(each.second), pc(each.either)],
    ...[pc(each.hurt), one(each.seconds[0]), one(each.seconds[1])],
  ]),
)

const failures = rows.flatMap(({ label, options }, i) =>
  i < measured && options.policy === 'mixed' ? judge(label, summaries[i]) : [],
)
const problems = cells.flatMap((cell, i) =>
  rows[i].mayStall ? [] : cell.problems.map((each) => `${rows[i].label}: ${each}`),
)
const ticks = cells.reduce((sum, cell) => sum + cell.ticks, 0)

const out = resolve(
  values.out ?? join('artifacts', `bot-${new Date().toISOString().replace(/[:.]/g, '-')}`),
)
mkdirSync(out, { recursive: true })
const file = join(out, 'result.json')
const result = {
  ...{ seeds: values.seeds, chains, ticks, seconds, passed: failures.length === 0 },
  ...{ failures, problems, hands: HANDS, firstTwo },
  cells: rows.map(({ label, options, chains: count }, i) => {
    const { head, policy, pace } = options
    return { ...summaries[i], label, head, policy, pace, chains: count }
  }),
}
writeFileSync(file, `${JSON.stringify(result, null, 2)}\n`)

console.log(
  `\n시드 ${values.seeds}, 사슬 ${chains}개씩, ${(ticks / 1e6).toFixed(1)}백만 틱, ${one(seconds)}초`,
)
console.log(`결과: ${file}`)
for (const each of [...problems.slice(0, 20), ...failures]) console.error(`실패: ${each}`)
if (problems.length > 0) process.exitCode = 2
else if (failures.length > 0) process.exitCode = 1
else console.log('합격: 세 계열 모두 완전 담금 25~50%, 다른 구간 60% 이하')
