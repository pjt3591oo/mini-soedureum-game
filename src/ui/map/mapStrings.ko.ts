// 지도의 글. 지점의 이름은 02의 3.1절 표를 옮긴 것이다. 모두 본문 서체다.
import type { StringEntry } from '../../data/strings.ko.ts'
import { sayIfAny } from '../pondStrings.ko.ts'

export const MAP_STRINGS = {
  'poi.oilVat': { text: '등잔집 담금통' },
  'poi.millCamp': { text: '수차 야영지' },
  'poi.pondAltar': { text: '못가 모루 제단' },
  'poi.kilnCamp': { text: '숯가마 야영지' },
  'poi.eavesVat': { text: '숯쟁이 담금통' },
  'poi.charAltar': { text: '숯마당 모루 제단' },
  'poi.logCamp': { text: '장작 야영지' },
  'poi.charMotherYard': { text: '숯어미 터' },
  'poi.ladleCamp': { text: '바가지 야영지' },
  'poi.slagAltar': { text: '찌끼 모루 제단' },
  'poi.rainVat': { text: '빗물 담금통' },
  'poi.pipeCamp': { text: '기름 관 야영지' },
  'poi.keeperYard': { text: '솥지기 터' },
  'poi.buttressCamp': { text: '버팀벽 야영지' },
  'poi.ridgeAltar': { text: '바람막이 모루 제단' },
  'poi.ribCamp': { text: '갈비 야영지' },
  'poi.cinderVat': { text: '재받이 담금통' },
  'poi.anvilYard': { text: '모루등 터' },
  'poi.wheelYard': { text: '굴림바퀴 터' },
  'poi.bellowsYard': { text: '큰풀무 터' },
  'poi.frameCamp': { text: '거푸집 야영지' },
  'poi.bellVat': { text: '종머리 담금통' },
  'poi.greatBell': { text: '먼동종' },

  'region.greatFoundry': { text: '대주조당' },

  'kind.sideBell': { text: '곁종' },
  'kind.camp': { text: '야영지' },
  'kind.anvilAltar': { text: '모루 제단' },
  'kind.quenchVat': { text: '담금통' },
  'kind.moldPit': { text: '거푸집 굴' },
  'kind.inscription': { text: '비문' },
  'kind.foremanYard': { text: '도편수 터' },
  'kind.greatBell': { text: '큰 종' },

  'state.rung': { text: '울린 종' },
  'state.quiet': { text: '아직 울리지 않았다' },
  'state.done': { text: '끝냈다' },
  'state.left': { text: '할 일이 남았다' },
  'state.opened': { text: '상자를 열었다' },
  'state.shut': { text: '상자가 닫혀 있다' },

  'map.folk': { text: '여기 있는 사람' },
  'map.here': { text: '지금 있는 곳' },
  'map.far': { text: '{0}까지 {1} m' },
  'map.travel': { text: '여기로 간다' },
  'map.travelHold': { text: '길게 누른다' },
  'map.already': { text: '이미 이 종 곁에 있다' },
  'map.lock.foe': { text: '적이 가까이 있어 갈 수 없다' },
  'map.lock.calm': { text: '싸움이 멎고 조금 뒤에 갈 수 있다' },
  'map.lock.altar': { text: '제단의 파도가 끝나야 갈 수 있다' },
  'map.lock.boss': { text: '도편수의 터에서는 갈 수 없다' },
  'map.lock.closed': { text: '쐐기문 종을 울리면 울린 종 사이를 오갈 수 있다' },
  'map.bells': { text: '울린 곁종' },
  'map.noBells': { text: '곁종을 울리면 여기에 적힌다' },
  'map.back': { text: '곁종 목록' },
  'map.marks': { text: '표식 {0}/{1}' },
  'map.markHow': { text: '오른쪽 단추나 X로 찍고 지운다' },
  'map.markFull': { text: '표식을 더 찍을 수 없다. 하나를 지운다' },
  'map.myMark': { text: '내 표식' },
  'map.removeMark': { text: '표식을 지운다' },
  'map.goal': { text: '할 일' },
  'map.legend': { text: '기호 보기' },
  'map.legendClose': { text: '기호 접기' },
  'map.north': { text: '북' },
  'map.toMe': { text: '나에게로' },
  'map.closer': { text: '가까이' },
  'map.farther': { text: '멀리' },
  'map.summary': { text: '곁종 {0}/{1} · 쐐기 {2}/3 · 밝힌 구역 {0}/{1}' },
  'map.label': { text: '지도. 화살표로 옮기고 Enter로 가운데의 것을 고른다' },
  'map.keys': { text: '화살표로 옮긴다. + - 확대, C 나에게로, X 표식' },

  'mark.cross': { text: '가위표' },
  'mark.ring': { text: '고리' },
  'mark.square': { text: '네모' },
  'mark.wedge': { text: '쐐기' },
  'mark.star': { text: '별' },
  'mark.flag': { text: '깃발' },

  'legend.runner': { text: '탕도' },
  'legend.ring': { text: '둘레길' },
  'legend.side': { text: '샛길' },
  'legend.bright': { text: '밝힌 구역' },
  'legend.bank': { text: '그을음 둑' },
  'legend.wind': { text: '바람 구간' },
  'legend.goal': { text: '할 일' },
  'legend.filled': { text: '채운 기호는 끝낸 곳' },
} as const satisfies Record<string, StringEntry>
export type MapKey = keyof typeof MAP_STRINGS

/** `{0}` 자리에 값을 넣는다 */
export const sayMap = (key: MapKey, ...values: (string | number)[]): string =>
  MAP_STRINGS[key].text.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))

/** 지점과 지역의 이름. 곁종과 비문은 옛 표에 있다 */
export const placeName = (id: string): string =>
  sayIfAny(id) ?? (Object.hasOwn(MAP_STRINGS, id) ? sayMap(id as MapKey) : id)
