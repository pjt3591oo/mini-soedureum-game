// 못골과 세 지역을 마치고 쐐기문 종에서 잇는 저장. 안뜰부터의 완주와 되울림이 함께 쓴다.
import { JOURNEY } from '../../src/data/journey.ts'
import { decodeSave, encodeSave } from '../../src/sim/save/codec.ts'
import type { SaveData } from '../../src/sim/save/schema.ts'
import { tongueSave } from './tongueRun.ts'

export function courtyardSave(): SaveData {
  const save = tongueSave(11)
  const steps = JOURNEY.flatMap((each) => each.steps)
  const poisOf = (use: string) => steps.filter((each) => each.use === use).map(({ poi }) => poi)
  const rung = [...poisOf('bell'), 'poi.sluiceBell', 'poi.gateBell'].sort()
  const chests = [...poisOf('chest'), 'poi.millCamp'].sort()
  const done = [...new Set([...steps.map(({ poi }) => poi), ...rung, ...chests])]
  done.push('poi.oilVat', 'poi.pondAltar')
  done.sort()
  // `tongueSave`가 비워 둔 보관함 같은 칸은 저장이 채운다
  const { text } = encodeSave({
    ...save,
    bells: { rung, lastTouched: 'poi.gateBell' },
    world: { ...save.world, coldGateOpen: true, found: [...done], done, chests },
  } as SaveData)
  const read = decodeSave(text)
  if (read.status !== 'ok') throw new Error(read.status)
  return read.save
}
