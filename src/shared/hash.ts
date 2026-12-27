// 32비트 해시. 섞는 식은 Austin Appleby의 MurmurHash3(x86_32, 퍼블릭 도메인)을 따른다.

const float = new Float64Array(1)
const words = new Uint32Array(float.buffer)

/** MurmurHash3의 마무리 함수. 모든 입력 비트가 모든 출력 비트에 퍼진다 */
export function finalize32(value: number): number {
  let h = value
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

function mixWord(hash: number, word: number): number {
  let k = Math.imul(word, 0xcc9e2d51)
  k = Math.imul((k << 15) | (k >>> 17), 0x1b873593)
  const h = hash ^ k
  return (Math.imul((h << 13) | (h >>> 19), 5) + 0xe6546b64) | 0
}

function mixNumber(hash: number, value: number): number {
  float[0] = value
  return mixWord(mixWord(hash, words[0] ?? 0), words[1] ?? 0)
}

function mixString(hash: number, value: string): number {
  let h = mixWord(hash, value.length)
  for (let i = 0; i < value.length; i++) h = mixWord(h, value.charCodeAt(i))
  return h
}

type StateClass = abstract new (...args: never[]) => object

/** 내용을 `Object.keys`로 모두 읽을 수 있는 객체인가. Date나 Map의 내용은 읽을 수 없다 */
function isReadable(value: object, classes: readonly StateClass[]): boolean {
  const prototype: unknown = Object.getPrototypeOf(value)
  const known =
    prototype === Object.prototype ||
    prototype === Array.prototype ||
    classes.some((each) => each.prototype === prototype)
  // 심볼 키와 열거되지 않는 속성은 Object.keys에 나오지 않는다. 배열의 length는 따로 섞는다
  const hidden = Reflect.ownKeys(value).length - Object.keys(value).length
  return known && hidden === (Array.isArray(value) ? 1 : 0)
}

function mixValue(hash: number, value: unknown, classes: readonly StateClass[]): number {
  switch (typeof value) {
    case 'number':
      return mixNumber(mixWord(hash, 1), value)
    case 'string':
      return mixString(mixWord(hash, 2), value)
    case 'boolean':
      return mixWord(hash, value ? 4 : 3)
    case 'object': {
      if (value === null) return mixWord(hash, 5)
      if (!isReadable(value, classes)) break
      const entries = Object.entries(value)
      if (Array.isArray(value)) {
        // 빈 칸이 있거나 이름 붙은 속성을 단 배열은 순번만으로 읽을 수 없다
        if (entries.length !== value.length) break
        let h = mixWord(mixWord(hash, 7), value.length)
        for (const child of value) h = mixValue(h, child, classes)
        return h
      }
      let h = mixWord(mixWord(hash, 6), entries.length)
      for (const [key, child] of entries) h = mixValue(mixString(h, key), child, classes)
      return h
    }
  }
  // 조용히 건너뛰면 갈라진 상태를 같다고 보고하게 된다
  throw new Error(`해시할 수 없는 값이다: ${Object.prototype.toString.call(value)}`)
}

/** 시드 유도용. 같은 인자는 언제나 같은 값을 낸다 */
export function hash(...parts: readonly (number | string)[]): number {
  let h = 0
  for (const part of parts) h = mixValue(h, part, [])
  return finalize32(h)
}

/**
 * 상태의 모든 키와 값을 비트 그대로 섞는다(06의 5.3절). 필드는 선언 순서대로 돈다.
 * 평범한 객체, 배열, `classes`에 있는 클래스만 받는다. 나머지는 내용을 다 읽었는지 알 수 없어 실패한다.
 * `#private` 필드는 실행 중에 알 수 없으므로 tools/checks/architecture.test.ts가 소스에서 막는다.
 * 게터처럼 다른 값에서 계산하는 속성은 프로토타입에 있어 섞이지 않는다.
 */
export function hashState(state: object, classes: readonly StateClass[] = []): number {
  return finalize32(mixValue(0, state, classes))
}
