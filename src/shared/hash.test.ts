import { describe, expect, test } from 'vitest'
import { hash, hashState } from './hash.ts'

describe('hash', () => {
  test('인자의 순서와 경계를 가린다', () => {
    const values = [hash(1, 2), hash(2, 1), hash('ab', 'c'), hash('a', 'bc'), hash(1), hash('1')]
    expect(new Set(values).size).toBe(values.length)
  })
})

describe('hashState', () => {
  test('값이 같으면 다른 객체라도 같다', () => {
    const create = () => ({ a: 1.5, b: { c: [1, 2, null], d: 'x', e: true } })
    expect(hashState(create())).toBe(hashState(create()))
  })

  test.each([
    ['마지막 비트', { v: 0.3 }, { v: 0.1 + 0.2 }],
    ['0의 부호', { v: 0 }, { v: -0 }],
    ['깊은 곳의 값', { v: [{ w: 1 }] }, { v: [{ w: 2 }] }],
    ['배열의 순서', { v: [1, 2] }, { v: [2, 1] }],
    ['묶음의 경계', { v: [[1], 2] }, { v: [[1, 2]] }],
    ['null과 0', { v: null }, { v: 0 }],
    ['객체의 키', { d: { 'district.a': 10 } }, { d: { 'district.b': 10 } }],
    ['키와 값의 경계', { ab: 'c' }, { a: 'bc' }],
    ['빈 배열과 빈 객체', { v: [] }, { v: {} }],
  ])('%s가 다르면 다르다', (_, a, b) => {
    expect(hashState(a)).not.toBe(hashState(b))
  })

  test('해시할 수 없는 값은 건너뛰지 않고 실패한다', () => {
    expect(() => hashState({ v: undefined })).toThrow()
    expect(() => hashState({ v: () => 1 })).toThrow()
    expect(() => hashState({ v: new Map([[1, 2]]) })).toThrow()
  })

  test.each([
    ['Date', new Date(1)],
    ['DataView', new DataView(new ArrayBuffer(4))],
    ['형식화 배열', new Float32Array(2)],
    ['빈 칸이 있는 배열', new Array(2)],
    ['이름 붙은 속성을 단 배열', Object.assign([1], { extra: 2 })],
    ['심볼 키', { [Symbol('a')]: 1 }],
    ['열거되지 않는 속성', Object.defineProperty({}, 'a', { value: 1 })],
  ])('내용을 다 읽을 수 없는 %s은 실패한다', (_, v) => {
    expect(() => hashState({ v })).toThrow('해시할 수 없는')
  })

  test('클래스의 객체는 알려 준 클래스만 받는다', () => {
    class Known {
      value: number
      constructor(value: number) {
        this.value = value
      }
    }
    expect(() => hashState({ v: new Known(1) })).toThrow()
    const at = (value: number) => hashState({ v: new Known(value) }, [Known])
    expect(at(1)).toBe(at(1))
    expect(at(1)).not.toBe(at(2))
  })
})
