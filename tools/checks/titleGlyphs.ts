// 제목 서체 문자 검사(06의 18.2절 6번). 실행: node tools/checks/titleGlyphs.ts
// Song Myung의 한글은 KS X 1001의 2,350자뿐이다. title: true인 문자열에 그 밖의 한글이 있으면 실패한다.
import { STRINGS_KO, type StringEntry } from '../../src/data/strings.ko.ts'

const SYLLABLE_COUNT = 2350

/** KS X 1001의 한글 음절. EUC-KR의 0xB0A1~0xC8FE를 풀어 만든다 */
export function ksx1001Syllables(): ReadonlySet<string> {
  const decoder = new TextDecoder('euc-kr', { fatal: true })
  const syllables = new Set<string>()
  for (let lead = 0xb0; lead <= 0xc8; lead++) {
    for (let trail = 0xa1; trail <= 0xfe; trail++) {
      syllables.add(decoder.decode(Uint8Array.of(lead, trail)))
    }
  }
  return syllables
}

/** 문제를 한 줄씩 돌려준다. 빈 배열이면 통과다 */
export function checkTitleGlyphs(table: Readonly<Record<string, StringEntry>>): string[] {
  const syllables = ksx1001Syllables()
  if (syllables.size !== SYLLABLE_COUNT) {
    return [`글자 집합이 ${syllables.size}자다. ${SYLLABLE_COUNT}자여야 한다`]
  }
  const titles = Object.entries(table).filter(([, entry]) => entry.title)
  if (titles.length === 0) return ['title: true인 문자열이 하나도 없다. 검사할 대상이 없다']

  const problems: string[] = []
  for (const [key, { text }] of titles) {
    // 자모로 풀린 한글도 여기서 걸린다(음절이 아니므로 집합에 없다)
    const outside = [...new Set(text)].filter(
      (char) => /\p{Script=Hangul}/u.test(char) && !syllables.has(char),
    )
    for (const char of outside) {
      const code = char.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0')
      problems.push(`${key} "${text}": '${char}'(U+${code})는 제목 서체의 2,350자 밖이다`)
    }
  }
  return problems
}

if (import.meta.main) {
  const problems = checkTitleGlyphs(STRINGS_KO)
  for (const problem of problems) console.error(`[제목 서체] ${problem}`)
  if (problems.length > 0) {
    console.error(`[제목 서체] 실패 ${problems.length}건`)
    process.exitCode = 1
  } else {
    console.log('[제목 서체] 통과')
  }
}
