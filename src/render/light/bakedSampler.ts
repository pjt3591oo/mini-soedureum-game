// 움직이는 개체가 구운 빛을 받는 법(05의 8.4절). GPU에서 읽지 않고 CPU에 남긴 같은 배열을 읽는다.
import { CHUNK_SIZE } from '../../shared/constants.ts'
import { LIGHTMAP_SIZE, MAX_FIXED_LIGHT } from '../build/bake.ts'

/** 달빛 가시도, 가로등, 고정 불. 뒤의 둘은 E0의 배수이고 가로등은 점등을 곱하기 전이다 */
export function sampleBaked(
  map: Uint8Array | undefined,
  localX: number,
  localZ: number,
  out: Float32Array,
): void {
  if (!map) {
    out[0] = 1
    out[1] = 0
    out[2] = 0
    return
  }
  const last = LIGHTMAP_SIZE - 1
  const u = Math.min(Math.max((localX / CHUNK_SIZE) * last, 0), last)
  const v = Math.min(Math.max((localZ / CHUNK_SIZE) * last, 0), last)
  const i = Math.min(Math.floor(u), last - 1)
  const j = Math.min(Math.floor(v), last - 1)
  const fu = u - i
  const fv = v - j
  const at = (j * LIGHTMAP_SIZE + i) * 4
  const below = at + LIGHTMAP_SIZE * 4
  for (let c = 0; c < 3; c++) {
    const top = map[at + c] * (1 - fu) + map[at + 4 + c] * fu
    const bottom = map[below + c] * (1 - fu) + map[below + 4 + c] * fu
    out[c] = (top * (1 - fv) + bottom * fv) / 255
  }
  out[1] = MAX_FIXED_LIGHT * out[1] ** 2
  out[2] = MAX_FIXED_LIGHT * out[2] ** 2
}
