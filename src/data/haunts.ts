// 이름쇠와 벌이 어디서 잘 나오는가. 모음집이 못 찾은 것 곁에 적는다. 확률은 gearExtra.ts, echo.ts, sets.ts, delve.ts에 있다.
import type { SetId, UniqueId } from '../shared/growthIds.ts'
import type { ForemanId } from '../shared/ids.ts'
import { FOREMAN_UNIQUES, UNIQUES } from './uniques.ts'

export type Haunt =
  /** 처음 꺾으면 반드시 준다 */
  | { at: 'firstFall'; boss: ForemanId }
  /** 되울림에서 그를 꺾으면 이 묶음에서 나온다 */
  | { at: 'echoFall'; boss: ForemanId }
  /** 어느 도편수든, 둘을 꺾은 뒤부터 */
  | { at: 'anyFall' }
  | { at: 'elite' }
  | { at: 'chest' }
  | { at: 'delve' }

const FOREMEN = Object.keys(FOREMAN_UNIQUES) as ForemanId[]

/** 잘 나오는 곳부터다 */
export function hauntsOf(id: UniqueId | SetId): Haunt[] {
  if (id.startsWith('set.')) {
    return [{ at: 'anyFall' }, { at: 'delve' }, { at: 'elite' }, { at: 'chest' }]
  }
  const unique = id as UniqueId
  const { foreman } = UNIQUES[unique]
  const echo = FOREMEN.filter((boss) => FOREMAN_UNIQUES[boss].includes(unique))
  return [
    ...(foreman ? [{ at: 'firstFall', boss: foreman } as const] : []),
    ...echo.map((boss) => ({ at: 'echoFall', boss }) as const),
    { at: 'delve' },
    { at: 'elite' },
    { at: 'chest' },
  ]
}
