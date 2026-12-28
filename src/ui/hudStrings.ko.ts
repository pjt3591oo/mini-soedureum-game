// 싸우는 화면의 계기에만 나오는 글: 조작부의 짧은 이름, 지역에 들어설 때의 한 줄, 바로가기의 짧은 이름.
import type { StringEntry } from '../data/strings.ko.ts'

const text = (text: string) => ({ text })

export const HUD_STRINGS = {
  'cell.flask': text('못물'),
  'cell.roll': text('구르기'),
  // 빠른 칸은 좁다. 온전한 쓰임은 마우스를 올리면 뜬다
  'cell.good.salve': text('생명'),
  'cell.good.emberLump': text('열기'),
  'cell.good.scaleOil': text('버팀'),
  'cell.good.coldCloth': text('화상'),
  'cell.good.whetstone': text('치명'),
  'cell.good.washAsh': text('씻기'),
  'cell.good.lampOil': text('시야'),
  'cell.good.returnCord': text('귀환'),

  'enter.region.pondVillage': text('물이 식지 않은 마지막 마을'),
  'enter.region.charWood': text('타다 만 나무가 아직 숨을 쉰다'),
  'enter.region.slagFlat': text('쇠 찌끼가 굳어 땅이 된 벌'),
  'enter.region.coldRidge': text('바람이 열기를 앗아 가는 마루'),
  'enter.region.greatFoundry': text('종을 붓던 불이 꺼진 곳'),
  'enter.region.sunkenStreet': text('그을음 아래 잠긴 옛 장인의 길'),

  'short.gear': text('장비'),
  'short.attributes': text('능력'),
  'short.skills': text('스킬'),
  'short.engravings': text('문양'),
  'short.map': text('지도'),
  'short.records': text('기록'),
  'short.feats': text('공적'),
} as const satisfies Record<string, StringEntry>
