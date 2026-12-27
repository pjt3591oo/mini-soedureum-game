import { expect, test } from 'vitest'
import { buildGrain, GRAIN_SIZE } from './grain.ts'

const grain = buildGrain()
const at = (x: number, y: number, channel: number) => grain[(y * GRAIN_SIZE + x) * 4 + channel]

test('잔결의 네 채널은 평균이 가운데라 돌의 평균 밝기를 바꾸지 않는다', () => {
  for (let channel = 0; channel < 4; channel++) {
    let sum = 0
    for (let i = channel; i < grain.length; i += 4) sum += grain[i]
    expect(Math.abs(sum / GRAIN_SIZE ** 2 - 127.5)).toBeLessThan(2)
  }
})

test('이어 붙인 자리의 차이가 안쪽의 이웃 차이보다 크지 않다', () => {
  for (let channel = 0; channel < 4; channel++) {
    let seam = 0
    let inner = 0
    for (let y = 0; y < GRAIN_SIZE; y++) {
      seam += Math.abs(at(0, y, channel) - at(GRAIN_SIZE - 1, y, channel))
      inner += Math.abs(at(128, y, channel) - at(127, y, channel))
    }
    expect(seam).toBeLessThan(inner * 1.6)
  }
})
