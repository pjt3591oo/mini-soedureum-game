// 가방, 방울 고르기, 결과, 못골의 계기에 나오는 글(01의 17.8절). 짧은 평서형이고 느낌표를 쓰지 않는다.
// 모두 본문 서체로 보인다. 제목 서체로 바꾸려면 strings.ko.ts로 옮기고 `title`을 달아 글자 검사를 받는다.
import { STRINGS_KO, type StringEntry, type StringKey } from '../data/strings.ko.ts'
import { BRANCH_STRINGS } from './branchStrings.ko.ts'
import { DELVE_STRINGS } from './delveStrings.ko.ts'
import { ECHO_STRINGS } from './echoStrings.ko.ts'
import { ENDING_STRINGS } from './endingStrings.ko.ts'
import { FOE_STRINGS } from './foeStrings.ko.ts'
import { GOAL_STRINGS } from './goalStrings.ko.ts'
import { GROWTH_STRINGS } from './growthStrings.ko.ts'
import { HUD_STRINGS } from './hudStrings.ko.ts'
import { JOB_STRINGS } from './jobStrings.ko.ts'
import { NPC_STRINGS } from './npcStrings.ko.ts'
import { PLATE_STRINGS } from './plateStrings.ko.ts'
import { QUEST_STRINGS } from './questStrings.ko.ts'
import { SET_STRINGS } from './setStrings.ko.ts'
import { STREET_STRINGS } from './streetStrings.ko.ts'
import { UNIQUE_STRINGS } from './uniqueStrings.ko.ts'

export const POND_STRINGS = {
  ...GROWTH_STRINGS,
  ...BRANCH_STRINGS,
  ...ENDING_STRINGS,
  ...ECHO_STRINGS,
  ...DELVE_STRINGS,
  ...FOE_STRINGS,
  ...GOAL_STRINGS,
  ...HUD_STRINGS,
  ...JOB_STRINGS,
  ...NPC_STRINGS,
  ...QUEST_STRINGS,
  ...STREET_STRINGS,
  ...SET_STRINGS,
  ...UNIQUE_STRINGS,
  'slot.head': { text: '무기' },
  'slot.apron': { text: '앞치마' },
  'slot.tongGloves': { text: '집게장갑' },
  'slot.hood': { text: '두건' },
  'slot.boots': { text: '장화' },
  'slot.belt': { text: '공구띠' },
  'slot.seal': { text: '인장' },
  'slot.nameTag': { text: '목패' },
  'tier.blackIron': { text: '흑철' },
  'tier.redCopper': { text: '적동' },
  'tier.brass': { text: '황동' },
  'tier.quenchSteel': { text: '담금강' },
  'tier.named': { text: '이름쇠' },

  'affix.damage': { text: '피해 +{0}%' },
  'affix.attackSpeed': { text: '공격 속도 +{0}%' },
  'affix.health': { text: '최대 생명 +{0}%' },
  'affix.armor': { text: '방어 +{0}' },
  'affix.crit': { text: '치명타 확률 +{0}%p' },
  'affix.moveSpeed': { text: '이동 속도 +{0}%' },
  'affix.healOnKill': { text: '처치하면 생명 +{0}' },
  'affix.scrapGain': { text: '처치로 얻는 쇳조각 +{0}%' },
  'affix.heavyHeat': { text: '강공격의 열기 +{0}' },
  'affix.fieldDuration': { text: '담금이 남긴 장판의 지속 시간 +{0}%' },
  'affix.skillPower': { text: '스킬 피해 +{0}%' },
  'affix.cooldown': { text: '스킬 재사용 -{0}%' },
  'affix.quenchPower': { text: '담금 폭발 피해 +{0}%' },
  'affix.heatGain': { text: '얻는 열기 +{0}%' },
  'affix.critDamage': { text: '치명타 피해 +{0}%p' },
  'affix.ailResist': { text: '해로운 상태의 시간 -{0}%' },
  'affix.flaskHeal': { text: '못물병의 회복 +{0}%' },
  'affix.eliteDamage': { text: '정예와 보스에게 주는 피해 +{0}%' },

  'stat.damage': { text: '한 대의 피해' },
  'stat.rate': { text: '1초에 치는 수' },
  'stat.heat': { text: '한 대의 열기' },

  // 장비의 글귀(02의 16.2절). 황동 메머리는 계열마다 다르고, 쌍메의 글귀는 아직 없다
  'quote.slot.head.brass.head.broad': { text: '못 박는 데 쓰지 말 것. 종 치는 데만.' },
  'quote.slot.head.brass.head.pick': { text: '끝이 닳으면 갈지 말고 새로 부을 것.' },
  'quote.slot.apron.brass': { text: '주문서대로 두 겹. 무겁다는 말은 받지 않음.' },
  'quote.slot.tongGloves.brass': { text: '검수 통과. 손가락 다섯 개 확인.' },
  'quote.slot.head.blackIron': { text: '연습용. 떨어뜨려도 됨.' },
  'quote.slot.head.redCopper': { text: '자루 다시 끼움. 두 번째.' },
  'quote.slot.apron.blackIron': { text: '견습용. 끈이 짧음.' },
  'quote.slot.apron.redCopper': { text: '불똥 구멍 일곱. 기우지 않음.' },
  'quote.slot.tongGloves.blackIron': { text: '오른손만 닳았음. 왼손은 새것.' },
  'quote.slot.tongGloves.redCopper': { text: '빌려 간 사람은 말려서 돌려줄 것.' },
  'quote.rattle.downbeat': {
    text: '하나, 둘, 셋에 힘. 셋을 비우는 놈은 망치를 놓아라.',
  },
  'quote.rattle.twiceQuench': { text: '한 번에 다 식히면 금 간다. 두 번에 나눌 것.' },
  'quote.rattle.ashWindPouch': { text: '불이 크면 이걸 턴다. 작으면 두어라.' },
  'quote.rattle.spreadingTemper': { text: '옆에 둔 쇠까지 색이 변했다. 띄어 놓을 것.' },

  'bag.scrap': { text: '쇳조각 {0}' },
  'bag.itemLevel': { text: '{0} · 장비 레벨 {1}' },
  'bag.itemLabel': { text: '{0}, 장비 레벨 {1}' },
  'bag.up': { text: '오름' },
  'bag.down': { text: '내림' },
  'ui.locked': { text: '적이 가까이 있다' },
  'ui.lockedBoss': { text: '싸우는 동안에는 스킬을 바꾸지 못한다' },
  'ui.lockedSoon': { text: '숨을 고른 뒤에 쓸 수 있다' },

  'choice.rattle': { text: '방울을 하나 고른다' },
  'choice.rattleHelp': { text: '하나만 가져간다. 빈 고리가 있으면 바로 무기에 달린다' },
  'choice.hold': { text: '길게 눌러 고르기' },
  'choice.leave': { text: '고르지 않고 닫기' },

  'fallen.at': { text: '{0}에서 다시 일어난다' },
  'fallen.yard': { text: '{0} 터의 어귀에서 다시 일어난다' },
  'fallen.weak': { text: '거듭 싸운 상처가 남는다. 다음에는 {0}의 생명이 {1}% 깎인 채로 시작한다' },
  'fallen.start': { text: '시작 못에서 다시 일어난다' },
  'fallen.keeps': { text: '레벨과 가진 것은 그대로다' },

  'clear.title': { text: '쐐기 셋을 모두 박았다' },
  'clear.help': { text: '골짜기의 그을음이 걷히고 안뜰이 열렸다. 먼동종만 남았다' },
  'clear.order': { text: '식힌 차례' },
  'clear.beaten': { text: '식힌 도편수' },
  'clear.time': { text: '걸린 시간' },
  'clear.minutes': { text: '{0}분 {1}초' },
  'clear.kills': { text: '처치' },
  'clear.level': { text: '레벨' },
  'clear.bells': { text: '울린 종' },
  'clear.gained': { text: '얻은 것' },
  'clear.items': { text: '장비 {0}점' },
  'clear.stay': { text: '안뜰로 간다' },

  'poi.start': { text: '시작 못' },
  'poi.sluiceBell': { text: '물목 종' },
  'poi.jettyBell': { text: '잔교 종' },
  'poi.gateBell': { text: '쐐기문 종' },
  'poi.stokeBell': { text: '아궁이 종' },
  'poi.ashBell': { text: '잿골 종' },
  'poi.stackBell': { text: '굴뚝 종' },
  'poi.mireBell': { text: '수렁 종' },
  'poi.stepBell': { text: '돌층 종' },
  'poi.leewardBell': { text: '바람받이 종' },
  ...PLATE_STRINGS,

  'passage.pond': { text: '쐐기문 종이 울렸다' },
  'passage.pond.next': { text: '못골을 지났다. 둘레길이 세 지역으로 이어진다' },
  'passage.taken': { text: '{0}가 식었다. 쐐기를 얻었다' },
  'passage.taken.next': { text: '들고 쐐기문으로 돌아가 받침에 박는다' },
  'passage.driven': { text: '{0}의 쐐기를 박았다. 그을음이 옅어진다' },
  'passage.driven.next': { text: '남은 쐐기 {1}. 무기에 방울 고리가 하나 늘었다' },
  'passage.last': { text: '마지막 쐐기를 박았다' },
  'passage.last.next': { text: '그을음이 걷히고 안뜰로 가는 쐐기문이 열렸다' },

  'boss.wind': { text: '재바람' },
  'boss.groggy': { text: '주저앉음' },
  'boss.guard': { text: '마지막 판이 아직 단단하다' },
  'boss.scar': { text: '지난 싸움의 상처 {0}%' },
  'bellows.lead': { text: '바람을 모은다' },
  'bellows.blow': { text: '찬바람. 몸이 가려졌다' },
  'bellows.still': { text: '바람이 멎었다' },

  'block.yard': { text: '쐐기를 든 동안에는 열리지 않는다. 쐐기부터 박는다' },
  'block.wedges': { text: '쐐기 셋을 모두 박아야 열린다. 남은 쐐기 {0}' },
  'block.bank': { text: '그을음 둑이 막고 있다. 쐐기를 {0}개 더 박으면 걷힌다' },
  'block.rack': { text: '굴의 쇳것을 모두 쓰러뜨려야 방울을 고른다' },

  'where.title': { text: '갈 곳' },
  'where.suggested': { text: '권하는 곳' },
  'where.pick': { text: '갈 곳 고르기' },
  'where.done': { text: '쐐기를 박았다' },
  'where.wedge': { text: '쐐기를 들었다' },
  'where.closed': { text: '쐐기문 종을 울린 뒤에 간다' },
  'where.holding': { text: '쐐기를 먼저 박는다. 그동안 다른 도편수의 터는 닫혀 있다' },
  'where.finished': { text: '쐐기문이 열렸다. 안뜰의 먼동종으로 간다. 기록은 쐐기문 종에서 본다' },

  'hud.level': { text: '레벨 {0}' },
  'hud.saved': { text: '저장됨' },
  'hud.saveFailed': { text: '저장하지 못했다. 브라우저의 저장 공간을 확인한다' },
  'hud.saveStopped': { text: '다른 탭에서 저장했다. 이 탭은 이제 저장하지 않는다' },
  'hud.levelUp': { text: '레벨 {0}' },
  'hud.levelUpEngraving': { text: '레벨 {0}. 새길 문양이 있다' },
  'hud.far': { text: '{0} m' },
  'hud.scrap': { text: '쇳조각 +{0}' },
  'hud.bagFull': { text: '가방이 가득 찼다' },

  'spree.step0': { text: '몰아치기' },
  'spree.step1': { text: '달아오름' },
  'spree.step2': { text: '몰아침' },
  'spree.step3': { text: '휩쓺' },
  'spree.step4': { text: '쇳바람' },
  'spree.over': { text: '몰아치기가 끊겼다' },
  'spree.best': { text: '가장 긴 기록 {0}' },
  'spree.newBest': { text: '가장 긴 기록이다' },

  'use.chest': { text: '상자를 연다' },
  'use.bell': { text: '종을 울린다' },
  'use.bellService': { text: '못물병을 채운다' },
  'use.bellRecord': { text: '못물병을 채우고 지나온 기록을 본다' },
  'use.altar': { text: '모루를 울린다' },
  'use.rack': { text: '방울을 고른다' },
  'use.vat': { text: '통에 담근다' },
  'use.wedge': { text: '쐐기를 끼운다' },
  'use.plate': { text: '비문을 읽는다' },

  'goal.coldGate': { text: '식은 쇠문을 달궈서 연다' },
  'goal.sluiceBell': { text: '물목 종을 울린다' },
  'goal.oilVat': { text: '등잔집의 담금통에 담근다' },
  'goal.millCamp': { text: '수차 야영지의 상자를 연다' },
  'goal.pondAltar': { text: '못가 모루 제단의 파도를 버틴다' },
  'goal.rack': { text: '제단 뒤 시렁에서 방울을 고른다' },
  'goal.gateBell': { text: '쐐기문 종을 울린다' },
  'goal.stokeBell': { text: '숲 어귀의 아궁이 종을 울린다' },
  'goal.kilnCamp': { text: '숯가마 야영지의 상자를 연다' },
  'goal.eavesVat': { text: '숯쟁이 처마의 담금통에 담근다' },
  'goal.charAltar': { text: '숯마당 모루 제단의 파도를 버틴다' },
  'goal.logCamp': { text: '장작 야영지의 상자를 연다' },
  'goal.ashBell': { text: '잿골 종을 울린다' },
  'goal.charMotherYard': { text: '숯어미를 식힌다' },
  'goal.stackBell': { text: '굴뚝 종을 울린다' },
  'goal.ladleCamp': { text: '바가지 야영지의 상자를 연다' },
  'goal.mireBell': { text: '수렁 종을 울린다' },
  'goal.slagAltar': { text: '찌끼 모루 제단의 파도를 버틴다' },
  'goal.rainVat': { text: '빗물 담금통에 담근다' },
  'goal.pipeCamp': { text: '기름 관 야영지의 상자를 연다' },
  'goal.keeperYard': { text: '솥지기를 식힌다' },
  'goal.stepBell': { text: '돌층 종을 울린다' },
  'goal.buttressCamp': { text: '버팀벽 야영지의 상자를 연다' },
  'goal.leewardBell': { text: '바람받이 종을 울린다' },
  'goal.ridgeAltar': { text: '바람막이 모루 제단의 파도를 버틴다' },
  'goal.ribCamp': { text: '갈비 야영지의 상자를 연다' },
  'goal.cinderVat': { text: '재받이 담금통에 담근다' },
  'goal.bellowsYard': { text: '큰풀무를 식힌다' },
  'goal.seatWedge': { text: '쐐기문의 받침에 쐐기를 끼운다' },
  'goal.driveWedge': { text: '쐐기를 달궈 문에 박는다' },

  'elite.chilling': { text: '식힘' },
  'elite.echoing': { text: '메아리' },
  'elite.plated': { text: '겹껍질' },
  'elite.pulling': { text: '끄는' },
} as const satisfies Record<string, StringEntry>

export type PondKey = keyof typeof POND_STRINGS
/** `goal.rack`이면 `rack` */
export type KeyTail<Head extends string> =
  Extract<PondKey, `${Head}.${string}`> extends `${Head}.${infer T}` ? T : never

const TABLE: Readonly<Record<StringKey | PondKey, StringEntry>> = { ...STRINGS_KO, ...POND_STRINGS }

/** 두 표에서 찾아 `{0}` 자리에 값을 넣는다 */
export const say = (key: StringKey | PondKey, ...values: (string | number)[]): string =>
  TABLE[key].text.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))

/** 표에 아직 없을 수 있는 글. 없으면 null이다 */
export const sayIfAny = (key: string): string | null =>
  Object.hasOwn(TABLE, key) ? say(key as StringKey | PondKey) : null
