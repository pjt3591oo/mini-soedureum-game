// 미리 셈해 적어 둔 집과 무리를 읽는다. 셈은 sunkenStreetHouses.ts와 sunkenStreetPacks.ts에 있고 `tools/bakeSunkenStreet.ts`가 돌린다.
import type { EnemyId, Medium } from '../../../shared/ids.ts'
import { moduleAt, type Structure } from '../structures.ts'
import type { HandPackDef, HandPackMember } from '../worldDef.ts'
import { BAKED_HOUSES, BAKED_PACKS } from './sunkenStreetBaked.ts'

const split = (row: string) => {
  const [head, body] = row.split('|')
  return [head.split(' '), body.split(',').map((each) => each.split(' '))] as const
}

export const SUNKEN_HOUSES: readonly Structure[] = BAKED_HOUSES.flatMap((row) => {
  const [[kind, state], spots] = split(row)
  return spots.map(([x, z, facing]) => ({
    ...moduleAt(kind as Parameters<typeof moduleAt>[0], { x: +x, z: +z }, +facing),
    ...(state && { state }),
  }))
})

export const SUNKEN_PACKS: readonly HandPackDef[] = BAKED_PACKS.map((row) => {
  const [[id, x, z, poi], members] = split(row)
  return {
    ...{ id: id as HandPackDef['id'], at: { x: +x, z: +z } },
    ...(poi !== '-' && { poi: poi as HandPackDef['poi'] }),
    members: members.map(
      ([enemy, medium, dx, dz, facing, elite]): HandPackMember => ({
        ...{ enemy: `enemy.${enemy}` as EnemyId, medium: medium as Medium, dx: +dx, dz: +dz },
        ...(facing !== '-' && { facing: +facing }),
        ...(elite !== '-' && { elite: elite as HandPackMember['elite'] }),
      }),
    ),
  }
})
