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

/** 네모 바탕까지 칠한 그림의 앞머리. 이런 그림은 가장자리를 어둠에 스미게 해 네모가 보이지 않게 한다(frame.css) */
const BAKED =
  /^(?:ailment|attribute|blessing|bonus|boon|boss|branch|enemy|engraving|event|glow|hard|help|mark|mastery|npc|passive|skill|status|temper)\.|^quest\.(?!board|ticket|pay)|^delve\.mouth|^endless\.gate/

/** 이름은 둘레의 글이나 aria-label이 알린다 */
export function Art({ id, class: extra = '' }: { id: string; class?: string }) {
  const url = urls.get(id)
  return url ? (
    <img
      class={`art ${BAKED.test(id) ? 'baked ' : ''}${extra}`}
      src={url}
      alt=""
      draggable={false}
    />
  ) : null
}
