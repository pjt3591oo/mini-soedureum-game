// 쏟아지는 떼. 땅이 갈라진 자리에서 시간이 다 될 때까지 적이 이어서 나온다.
import { SURGE } from '../../data/fieldEvents.ts'
import type { FieldEventGrade } from '../../shared/delve.ts'
import type { SimContext } from '../context.ts'
import { callCrowd } from './crowd.ts'
import type { FieldEventState } from './state.ts'

export const gradeOf = (kills: number): FieldEventGrade =>
  SURGE.marks.filter((mark) => kills >= mark).length as FieldEventGrade

export function tickSurge(ctx: SimContext, event: FieldEventState): void {
  event.grade = gradeOf(event.kills)
  event.next -= 1
  if (event.next > 0 || ctx.state.player.health <= 0) return
  event.next = SURGE.every
  const count = Math.min(SURGE.count, SURGE.most - event.members.length)
  if (count <= 0) return
  callCrowd(ctx, event, count, SURGE.ring, event.wave)
  event.wave += 1
}
