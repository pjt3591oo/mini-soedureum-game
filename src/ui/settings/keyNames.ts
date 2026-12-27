// 물리 키의 이름. 화면에 적는 키는 모두 여기를 지난다.
import { STRINGS_KO, type StringKey } from '../../data/strings.ko.ts'

const NAMES: Readonly<Record<string, string>> = {
  Mouse1: '가운데 버튼',
  Mouse3: '뒤로 버튼',
  Mouse4: '앞으로 버튼',
  ShiftLeft: '왼쪽 Shift',
  ShiftRight: '오른쪽 Shift',
  CapsLock: 'Caps Lock',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  PageUp: 'Page Up',
  PageDown: 'Page Down',
}

/** 표에 없으면 `KeyW`의 W처럼 코드에서 뗀다 */
export function keyName(code: string): string {
  const key = `key.${code}`
  if (Object.hasOwn(STRINGS_KO, key)) return STRINGS_KO[key as StringKey].text
  return NAMES[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad(?=.)/, '숫자판 ')
}
