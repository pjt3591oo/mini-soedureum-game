import { STRINGS_KO, type StringKey } from '../data/strings.ko.ts'

/** 동작 이름마다 화면에 적을 키 이름. app이 바인딩에서 만들어 준다 */
export type KeyLabels = Readonly<Record<string, string>>

/** `{0}`, `{1}` 자리에 값을 넣는다 */
export function format(key: StringKey, ...values: (string | number)[]): string {
  return STRINGS_KO[key].text.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))
}

/** 문장 속의 `{동작}`을 키 표시로 바꿔 보여 준다 */
export function KeyedText({ id, labels }: { id: StringKey; labels: KeyLabels }) {
  // 묶음이 있는 정규식으로 나누면 홀수 번째가 동작 이름이다
  const parts = STRINGS_KO[id].text.split(/\{(\w+)\}/)
  return (
    <>
      {parts.map((part, i) =>
        // biome-ignore lint/suspicious/noArrayIndexKey: 고정된 문장이라 순서가 바뀌지 않는다
        i % 2 === 1 ? <kbd key={i}>{labels[part] ?? part}</kbd> : part,
      )}
    </>
  )
}
