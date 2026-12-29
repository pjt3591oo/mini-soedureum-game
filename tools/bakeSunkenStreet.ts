// 가라앉은 거리의 집과 무리의 자리를 셈해 파일에 적는다. 지형, 건물, 무리의 줄을 고치면 다시 돌린다.
//   node tools/bakeSunkenStreet.ts
import { writeFileSync } from 'node:fs'
import { sunkenHouses } from '../src/data/world/stages/sunkenStreetHouses.ts'
import { sunkenPacks } from '../src/data/world/stages/sunkenStreetPacks.ts'
import { SUNKEN_BUILT } from '../src/data/world/stages/sunkenStreetPlaces.ts'

const num = (value: number) => String(Math.round(value * 1000) / 1000)

export function bakeSunkenStreet(): string {
  const houses = sunkenHouses(SUNKEN_BUILT)
  const groups = new Map<string, string[]>()
  for (const { kind, state = '', x, z, facing } of houses) {
    const key = `${kind} ${state}`
    groups.set(key, [...(groups.get(key) ?? []), [x, z, facing].map(num).join(' ')])
  }
  const packs = sunkenPacks([...SUNKEN_BUILT, ...houses]).map(({ id, at, poi, members }) => {
    const rows = members.map(({ enemy, medium, dx, dz, facing, elite }) =>
      [
        ...[enemy.slice(6), medium, num(dx), num(dz)],
        ...[facing === undefined ? '-' : num(facing), elite ?? '-'],
      ].join(' '),
    )
    return `  '${[id, at.x, at.z, poi ?? '-'].join(' ')}|${rows.join(',')}',`
  })
  return [
    '// `node tools/bakeSunkenStreet.ts`가 적는다. 손으로 고치지 않는다. 불러오는 때에 셈하면 0.3초쯤 걸린다.',
    '',
    '/** `종류 상태|x z 방향,…` */',
    'export const BAKED_HOUSES: readonly string[] = [',
    ...[...groups].map(([key, rows]) => `  '${key}|${rows.join(',')}',`),
    ']',
    '',
    '/** `이름 x z 지점|적 매질 dx dz 방향 정예,…` */',
    'export const BAKED_PACKS: readonly string[] = [',
    ...packs,
    ']',
    '',
  ].join('\n')
}

if (import.meta.main)
  writeFileSync(
    new URL('../src/data/world/stages/sunkenStreetBaked.ts', import.meta.url),
    bakeSunkenStreet(),
  )
