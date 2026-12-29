// 여섯 스테이지의 글. `pondStrings.ko.ts`가 펼쳐 담는다.
import { CHAR_WOOD_TEXT } from './charWood.ko.ts'
import { COLD_RIDGE_TEXT } from './coldRidge.ko.ts'
import { GREAT_FOUNDRY_TEXT } from './greatFoundry.ko.ts'
import { POND_TEXT } from './pond.ko.ts'
import { SLAG_FLAT_TEXT } from './slagFlat.ko.ts'
import { SUNKEN_STREET_TEXT } from './sunkenStreet.ko.ts'
import { STAGE_UI_TEXT } from './ui.ko.ts'

export const STAGE_TEXT = {
  ...POND_TEXT,
  ...CHAR_WOOD_TEXT,
  ...SLAG_FLAT_TEXT,
  ...COLD_RIDGE_TEXT,
  ...SUNKEN_STREET_TEXT,
  ...GREAT_FOUNDRY_TEXT,
  ...STAGE_UI_TEXT,
} as const
