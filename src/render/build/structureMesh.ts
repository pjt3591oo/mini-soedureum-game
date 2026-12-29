// 놓인 구조물 하나의 메시를 고른다. 전투 방의 폐허는 propMesh.ts, 못골의 시설과 건물은 pondMesh.ts가 만든다.
import type { Structure } from '../../data/world/structures.ts'
import { hash } from '../../shared/hash.ts'
import type { MeshData } from './meshBuilder.ts'
import type { PondPaints } from './pondKit.ts'
import { buildPondMesh, isPondKind, POND_MODELS, type PondKind } from './pondMesh.ts'
import { buildPropMesh, PROP_VARIANTS, type PropKind } from './propMesh.ts'

export type MeshKind = PropKind | PondKind
export type Shaped = Readonly<Omit<Structure, 'kind'>> & { readonly kind: MeshKind }

/** 여럿이 나란히 놓여 모양이 달라야 하는 것. 나머지는 하나로 그려 드로우콜을 아낀다 */
const VARIED: ReadonlySet<PondKind> = new Set([
  ...([
    'plainWall',
    'brokenWallEnd',
    'buttress',
    'steps',
    'railing',
    'waterReed',
    'deadTree',
    'slagHeap',
    'logPile',
    'barrels',
    'woodFence',
    'folkMat',
    'banner',
    'cargoHeap',
    'castWall',
    'castCurb',
    'moldRow',
    'houseFront',
    'houseRoof',
    'coldFlow',
    'flowCurb',
    'canalEdge',
    'scrapWall',
    'rampart',
    'moldHall',
    'campTent',
    'palisade',
    'leeHouse',
    'snowWall',
    'iceFall',
  ] as const),
])

/** 곁종 틀은 두 벌이다. 상태를 적은 것이 구역의 불을 따라 빛나는 못골의 것이다 */
const isPond = ({ kind, state }: Shaped): boolean =>
  isPondKind(kind) && (kind !== 'sideBellFrame' || state !== undefined)

/** 1/100 m로 세어 자리마다 늘 같은 모양을 고른다. 이웃한 칸끼리는 다르게 한다 */
export const variantFor = ({ x, z }: Readonly<{ x: number; z: number }>) =>
  (hash(Math.round(x * 100)) + Math.round(z / 4)) % PROP_VARIANTS

/** 모듈의 크기 그대로가 아니라 행렬로 늘이는 것 */
export const isStretched = ({ kind }: Shaped) =>
  kind === 'filler' || kind === 'debris' || kind === 'ashDrift'

/** 실행 중에 가질 수 있는 상태. 바뀌지 않는 것은 놓인 상태 하나다 */
export function statesOf(each: Shaped): readonly (string | undefined)[] {
  if (!isPond(each)) return [undefined]
  const { states }: { states: readonly string[] } = POND_MODELS[each.kind as PondKind]
  return each.key === undefined ? [each.state ?? states[0]] : states
}

/** 이 값이 같으면 메시 하나를 함께 쓴다 */
export function meshKeyOf(each: Shaped, state: string | undefined): string {
  const { kind, width, height, depth } = each
  if (!isPond(each)) return `${kind}:${variantFor(each)}`
  const variant = VARIED.has(kind as PondKind) ? variantFor(each) : 0
  return `${kind}:${variant}:${state}:${width}x${height}x${depth}`
}

export function buildStructureMesh(
  each: Shaped,
  state: string | undefined,
  paints: PondPaints,
): MeshData {
  const { kind, width, height, depth } = each
  if (!isPond(each)) return buildPropMesh(kind as PropKind, variantFor(each), paints)
  const variant = VARIED.has(kind as PondKind) ? variantFor(each) : 0
  const size = { width, height, depth }
  return buildPondMesh(kind as PondKind, { variant, state, size }, paints)
}
