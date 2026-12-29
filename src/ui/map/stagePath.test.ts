import { expect, test } from 'vitest'
import { STAGES } from '../../data/stages.ts'
import { STAGE_IDS } from '../../shared/stages.ts'
import { rungIn, stageMark, villageName } from './stagePath.tsx'

test('길의 표식은 지금 있는 곳, 지나온 곳, 갈 수 있는 곳, 잠긴 곳으로 갈린다', () => {
  const stages = {
    now: 'stage.pond',
    cleared: ['stage.pond', 'stage.charWood'],
    open: ['stage.pond', 'stage.charWood', 'stage.slagFlat'],
  } as const
  const marks = STAGE_IDS.map((id) => stageMark(id, stages))
  expect(marks).toEqual(['now', 'cleared', 'open', 'locked', 'locked', 'locked'])
})

test('갈 수 있는 종은 그 스테이지의 울린 것뿐이고 마을의 종이 먼저다', () => {
  const { village } = STAGES['stage.charWood']
  expect(rungIn('stage.charWood', ['poi.sluiceBell'])).toEqual([])
  expect(rungIn('stage.charWood', ['poi.stokeBell', 'poi.sluiceBell', village])).toEqual([
    village,
    'poi.stokeBell',
  ])
})

test('스테이지마다 마을의 이름이 있다', () => {
  for (const id of STAGE_IDS) expect(villageName(id), id).toBeTruthy()
})
