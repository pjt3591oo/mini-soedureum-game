// 의뢰와 부탁을 읽을 말과 그림으로 바꾼다. 의뢰판, 마을 사람의 화면, 계기가 함께 쓴다. DOM을 모른다.
import type { FavorData, FavorKind, QuestCellData } from '../../shared/quests.ts'
import type { DeepReadonly } from '../../shared/types.ts'
import { placeName } from '../map/mapStrings.ko.ts'
import { say, sayIfAny } from '../pondStrings.ko.ts'

export type Cell = DeepReadonly<QuestCellData>
export type Favor = DeepReadonly<FavorData>
/** 둘에서 함께 읽는 칸 */
export type Job = DeepReadonly<
  Pick<FavorData, 'kind' | 'need' | 'have' | 'region' | 'enemy' | 'item' | 'bounty'> &
    Partial<Pick<FavorData, 'poi' | 'good'>> &
    Partial<Pick<QuestCellData, 'gate' | 'depth' | 'hurry'>>
>

const nameOf = (id: string | undefined) => (id && sayIfAny(id)) ?? ''
export const kindName = (kind: FavorKind) => say(`quest.kind.${kind}`)
export const whereOf = ({ region }: Pick<Job, 'region'>) =>
  region ? placeName(region) : say('quest.anywhere')

/** 짧은 이름. 계기에도 들어간다 */
export function titleOf(job: Job): string {
  switch (job.kind) {
    case 'hunt':
      return say('quest.title.hunt', nameOf(job.enemy))
    case 'bounty':
      return nameOf(job.bounty)
    case 'gather':
      return say('quest.title.gather', nameOf(job.item))
    case 'visit':
      return say('quest.title.visit', job.poi ? placeName(job.poi) : '')
    case 'bring':
      return say('quest.title.bring', nameOf(job.good))
    default:
      return say(`quest.title.${job.kind}`)
  }
}

/** 무엇을 하면 되는지 한 문장 */
export function doOf(job: Job): string {
  const where = whereOf(job)
  switch (job.kind) {
    case 'hunt':
      return say('quest.do.hunt', where, nameOf(job.enemy), job.need)
    case 'bounty':
      return say('quest.do.bounty')
    case 'gather':
      return say('quest.do.gather', where, nameOf(job.item), job.need)
    case 'visit':
      return say('quest.do.visit', where, job.poi ? placeName(job.poi) : '')
    case 'bring':
      return say('quest.do.bring', nameOf(job.good), job.need)
    case 'delve':
      return job.gate ? say('quest.do.delve', nameOf(job.gate)) : say('quest.do.anyDelve', job.need)
    case 'event':
      return say('quest.do.event')
  }
}

/** 되울림의 굴에만 붙는 조건 */
export const termsOf = ({ depth, hurry }: Job): string[] => [
  ...(depth ? [say('quest.depth', depth)] : []),
  ...(hurry ? [say('quest.hurry')] : []),
]
/** 무엇을 찾는지 보이는 그림. 사냥은 그 적, 되찾기는 그 물건이다 */
export const artIdOf = (job: Job): string =>
  (job.kind === 'hunt' && job.enemy) ||
  (job.kind === 'gather' && job.item) ||
  (job.kind === 'bring' && job.good) ||
  `quest.${job.kind}`
