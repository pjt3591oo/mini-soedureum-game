// 앞의 다섯 스테이지를 깨고 대주조당에 들어서서 마을 종과 곁종을 울린 저장. 되울림과 의뢰의 시험이 함께 쓴다.
import { STAGES } from '../../src/data/stages.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { stageSave } from './stageSave.ts'
import { tongueSave } from './tongueRun.ts'

export function courtyardSave(): SaveData {
  const { village } = STAGES['stage.greatFoundry']
  return stageSave('stage.greatFoundry', {
    ...{ body: tongueSave(11), did: ['poi.foundryHallBell', 'poi.gateBell', village] },
  })
}
