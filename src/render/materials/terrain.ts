import { type ShaderMaterial, type Texture, Uniform, Vector2, Vector3, Vector4 } from 'three'
import type { DeepYardMark } from '../build/terrainMap.ts'
import type { SharedUniforms } from '../frame/uniforms.ts'
import fragment from '../shaders/terrain.frag?raw'
import vertex from '../shaders/terrain.vert?raw'
import { ALBEDO } from './palette.ts'
import { createShaderMaterial, joinChunks, LIT_BY_POINTS } from './shaderSource.ts'

const GROUND = [
  ...(['common', 'lighting', 'look', 'shapes', 'bellPattern', 'fog', 'grain', 'slabs'] as const),
  ...(['ash', 'farGround', 'foundryGround', 'deepYard', 'bank'] as const),
] as const

/** deepYard.glsl의 `uDeepYard`에 담는 터의 수와 자국의 번호 */
const YARDS = 2
const MARKS = { crush: 1, rut: 2 } as const

const yardUniform = (yards: readonly DeepYardMark[]) =>
  Array.from({ length: YARDS }, (_, i) => {
    const yard = yards[i]
    return yard ? new Vector4(yard.x, yard.z, MARKS[yard.mark], yard.radius) : new Vector4()
  })

/** 청크마다 하나. 소스가 같아 프로그램은 함께 쓰고 라이트맵만 다르다. `isWild`면 길, 절벽, 물가를 그린다 */
export function createTerrainMaterial(
  shared: SharedUniforms,
  light: Texture,
  originX: number,
  originZ: number,
  isWild = false,
  yards: readonly DeepYardMark[] = [],
  /** 가라앉은 거리의 윗동네면 참이다(shaders/sunkenGround.glsl) */
  isSunken = false,
): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      tLight: new Uniform(light),
      uChunkOrigin: new Uniform(new Vector2(originX, originZ)),
      uStone: new Uniform(new Vector3(...ALBEDO.stone)),
      uSoil: new Uniform(new Vector3(...ALBEDO.soil)),
      uDeepYard: new Uniform(yardUniform(yards)),
    },
    vertex,
    joinChunks(
      [...GROUND, ...(isSunken ? (['delveGround', 'streetGround', 'sunkenGround'] as const) : [])],
      fragment,
    ),
    { defines: { ...LIT_BY_POINTS, ...(isWild && { WILD: 1 }), ...(isSunken && { SUNKEN: 1 }) } },
  )
}

/** 굴의 바닥. 한 장의 라이트맵을 굴 전체가 쓴다. `area`는 서북 모서리와 1 m가 차지하는 비율이다 */
export function createDelveMaterial(
  shared: SharedUniforms,
  light: Uniform<Texture>,
  area: Uniform<Vector4>,
  /** 가라앉은 거리의 바닥이면 참이다(shaders/streetGround.glsl) */
  isStreet = false,
): ShaderMaterial {
  return createShaderMaterial(
    shared,
    {
      tLight: light,
      uDelveMap: area,
      uChunkOrigin: new Uniform(new Vector2()),
      uStone: new Uniform(new Vector3(...ALBEDO.stone)),
      uSoil: new Uniform(new Vector3(...ALBEDO.soil)),
    },
    vertex,
    joinChunks(
      [...GROUND, 'delveGround', ...(isStreet ? (['streetGround'] as const) : [])],
      fragment,
    ),
    { defines: { ...LIT_BY_POINTS, DELVE: 1, ...(isStreet && { STREET: 1 }) } },
  )
}
