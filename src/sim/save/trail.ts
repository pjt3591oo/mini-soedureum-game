// 지도 자취의 비트와 base64(06의 12.1절 9번). sim에는 atob와 btoa가 없어 직접 옮긴다.

/** 8 m 칸 128 × 128. 칸 `z × 128 + x`는 바이트 `칸 >> 3`의 비트 `칸 & 7`이다 */
export const TRAIL_BYTES = (128 * 128) / 8

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
const SEXTETS = new Map([...ALPHABET].map((char, value) => [char, value]))
/** 2,048바이트는 3바이트씩 묶으면 2바이트가 남아 끝에 `=`가 하나 붙는다 */
const TRAIL_CHARS = Math.ceil(TRAIL_BYTES / 3) * 4

export function encodeTrail(bytes: Uint8Array): string {
  if (bytes.length !== TRAIL_BYTES) throw new Error(`자취는 ${TRAIL_BYTES}바이트여야 한다`)
  let text = ''
  for (let i = 0; i < TRAIL_BYTES; i += 3) {
    const word = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0)
    for (const shift of [18, 12, 6, 0]) text += ALPHABET[(word >> shift) & 63]
  }
  return `${text.slice(0, -1)}=`
}

/** 우리가 쓴 모양과 한 글자라도 다르면 null이다 */
export function decodeTrail(text: string): Uint8Array | null {
  if (text.length !== TRAIL_CHARS) return null
  const bytes = new Uint8Array(TRAIL_BYTES)
  for (let i = 0; i < TRAIL_CHARS; i += 4) {
    let word = 0
    // 모르는 글자는 0으로 읽는다. 다시 쓴 글과 달라져 아래에서 걸린다
    for (let k = 0; k < 4; k++) word = (word << 6) | (SEXTETS.get(text[i + k]) ?? 0)
    const at = (i / 4) * 3
    bytes[at] = word >> 16
    bytes[at + 1] = word >> 8
    bytes[at + 2] = word
  }
  return encodeTrail(bytes) === text ? bytes : null
}

export const EMPTY_TRAIL = encodeTrail(new Uint8Array(TRAIL_BYTES))
