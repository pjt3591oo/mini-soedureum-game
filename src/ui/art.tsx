// 칠한 그림(tools/art에서 굽는다). 이름은 데이터의 ID와 같다. 그림이 없으면 null이라 부르는 쪽이 기호로 대신한다.
const files = import.meta.glob<string>('./art/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
})
const urls = new Map(
  Object.entries(files).map(([path, url]) => [path.slice('./art/'.length, -'.webp'.length), url]),
)

export const artOf = (id: string): string | undefined => urls.get(id)

/** 이름은 둘레의 글이나 aria-label이 알린다 */
export function Art({ id, class: extra = '' }: { id: string; class?: string }) {
  const url = urls.get(id)
  return url ? <img class={`art ${extra}`} src={url} alt="" draggable={false} /> : null
}
