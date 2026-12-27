import { SIEGE, SURGE } from '../../data/fieldEvents.ts'
import type { RunState } from '../pond/run.ts'
import { remember } from '../pond/view.ts'
import type { FieldEventData } from '../view.ts'

/** 자리와 시계와 셈은 볼 때마다 읽는다. 사건이 바뀔 때만 새 객체다 */
export function createFieldEventView(run: RunState): () => FieldEventData | null {
  return remember(
    () => [run.fieldEvent, run.fieldEvent?.stage] as const,
    () => {
      const event = run.fieldEvent
      if (!event || event.stage === 'gone') return null
      const { id, stage, facing, total } = event
      const siege = id === 'event.siege'
      return {
        ...{ id, stage, facing, total },
        get x() {
          return event.x
        },
        get z() {
          return event.z
        },
        get left() {
          return event.left
        },
        get kills() {
          return event.kills
        },
        get grade() {
          return event.grade
        },
        get wave() {
          return siege ? event.wave : 0
        },
        get health01() {
          return siege ? event.health / SIEGE.health : 1
        },
        get thief() {
          return id === 'event.thief' ? (event.members[0] ?? null) : null
        },
        marks: id === 'event.surge' ? [...SURGE.marks] : [],
        waves: siege ? SIEGE.waves.length : 0,
      }
    },
  )
}
