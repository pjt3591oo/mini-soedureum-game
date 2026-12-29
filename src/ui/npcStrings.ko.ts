// 물목 마을 사람들의 말과 대화·상점 화면의 글. 다른 다섯 마을의 이름과 말은 folk/<마을>.ko.ts에 있다. 한 번에 두 문장까지이고 느낌표를 쓰지 않는다(02의 1.3절).
// `pondStrings.ko.ts`가 `NPC_STRINGS`를 펼쳐 담는다. 모두 본문 서체다.
import type { StringEntry } from '../data/strings.ko.ts'
import type { NpcId } from '../shared/ids.ts'
import { type FavorNpc, isFavorNpc } from '../shared/quests.ts'
import type { StageData } from '../shared/stages.ts'
import { GATE_NAMES, GATE_TALKS } from './folk/gate.ko.ts'
import { HEAP_NAMES, HEAP_TALKS } from './folk/heap.ko.ts'
import { KILN_NAMES, KILN_TALKS } from './folk/kiln.ko.ts'
import { LAMP_NAMES, LAMP_TALKS } from './folk/lamp.ko.ts'
import { LEE_NAMES, LEE_TALKS } from './folk/lee.ko.ts'
import { PEDDLER_TALKS } from './folk/peddler.ko.ts'
import type { TownTalk } from './folk/townTalk.ts'

export const NPC_STRINGS = {
  'npc.guide': { text: '여울' },
  'npc.elder': { text: '한재' },
  'npc.smith': { text: '무쇠' },
  'npc.grocer': { text: '달래' },
  'npc.peddler': { text: '뭇돌' },
  'npc.keeper': { text: '서리' },
  'npc.guide.trade': { text: '못지기' },
  'npc.elder.trade': { text: '촌장' },
  'npc.smith.trade': { text: '대장장이' },
  'npc.grocer.trade': { text: '잡화상' },
  'npc.peddler.trade': { text: '보따리장수' },
  'npc.keeper.trade': { text: '보관지기' },
  ...KILN_NAMES,
  ...HEAP_NAMES,
  ...LEE_NAMES,
  ...LAMP_NAMES,
  ...GATE_NAMES,
  'npc.full': { text: '{0} {1}' },
  'use.npc': { text: '말하기' },

  'talk.more': { text: '이야기 더 듣기' },
  'talk.noMore': { text: '더 할 말이 없다' },
  'talk.buy': { text: '사기' },
  'talk.sell': { text: '팔기' },
  'talk.bundle': { text: '꾸러미 사기' },
  'talk.forge': { text: '벼림' },
  'talk.forgeClosed': { text: '굴림바퀴를 멈춘 뒤에 연다' },
  'talk.stash': { text: '보관함 열기' },
  'talk.leave': { text: '나가기' },
  'talk.keys': { text: '방향키로 고르고 Enter로 정한다' },
  'talk.shopKeys': { text: '방향키 · Enter · Q와 E로 사기와 팔기를 넘긴다' },

  'shop.smith': { text: '{0}의 진열대' },
  'shop.usable': { text: '쓰는 물건' },
  'shop.materials': { text: '재료' },
  'shop.peddler': { text: '부위를 고른다' },
  'shop.sold': { text: '팔렸다' },
  'shop.left': { text: '{0}개 남음' },
  'shop.out': { text: '다 나갔다' },
  'shop.have': { text: '{0}/{1}' },
  'shop.owned': { text: '가진 것 {0}' },
  'shop.scrap': { text: '가진 쇳조각' },
  'shop.price': { text: '값 {0}' },
  'shop.restock': { text: '새 물건은 {0} 뒤에 들어온다' },
  'shop.minutes': { text: '{0}분' },
  'shop.seconds': { text: '{0}초' },
  'shop.buy': { text: '산다' },
  'shop.buyMany': { text: '{0}개 산다' },
  'shop.short': { text: '쇳조각이 {0} 모자란다' },
  'shop.bagFull': { text: '가방에 빈 자리가 없다' },
  'shop.cap': { text: '더 가질 수 없다' },
  'shop.emptySlot': { text: '팔린 자리다. 새 물건이 들어오면 채워진다' },
  'shop.bundle': { text: '{0} 꾸러미' },
  'shop.bundleHelp': { text: '풀어 보기 전에는 무엇인지 모른다. 부위만 맞는다.' },
  'shop.bundleLevel': { text: '장비 레벨 {0}으로 나온다' },
  'shop.wornNow': { text: '지금 낀 것' },
  'shop.again': { text: '하나 더 산다' },
  'shop.opened': { text: '풀어 보니' },

  'sell.title': { text: '가방에서 팔 것을 고른다' },
  'sell.upTo': { text: '{0}까지' },
  'sell.clear': { text: '모두 놓기' },
  'sell.go': { text: '{0}점을 판다' },
  'sell.none': { text: '팔 것을 고르지 않았다' },
  'sell.gain': { text: '받는 쇳조각 {0}' },
  'sell.named': { text: '이름쇠가 섞여 있다. 길게 누른다' },
  'sell.lockedItem': { text: '잠근 것은 팔지 않는다' },
  'sell.pick': { text: '고른다' },
  'sell.unpick': { text: '놓는다' },
  'sell.emptyBag': { text: '가방이 비었다' },
  'sell.emptyCell': { text: '빈 칸이다' },
  'sell.back': { text: '방금 판 것' },
  'sell.backNone': { text: '판 것이 여기에 걸린다. 판 값으로 되산다' },
  'sell.buyBack': { text: '되산다' },
} as const satisfies Record<string, StringEntry>

/** 물목 사람들의 이야기가 바뀌는 고비. 뒤의 것이 이긴다 */
export const TALK_STAGES = ['start', 'bell', 'pond', 'wedge1', 'wedge2', 'wedge3', 'end'] as const
export type TalkStage = (typeof TALK_STAGES)[number]

export interface TalkProgress {
  wedges: number
  pondDone: boolean
  ended: boolean
  bellRung: boolean
}
export function talkStage({ wedges, pondDone, ended, bellRung }: TalkProgress): TalkStage {
  if (ended) return 'end'
  if (wedges > 0) return `wedge${Math.min(wedges, 3) as 1 | 2 | 3}`
  if (pondDone) return 'pond'
  return bellRung ? 'bell' : 'start'
}

/** 물목 마을에서 하는 말. 줄 하나가 한 번에 하는 말이고 첫 줄은 만나자마자 한다 */
export const TALKS: Readonly<Record<FavorNpc, Readonly<Record<TalkStage, readonly string[]>>>> = {
  'npc.guide': {
    start: [
      '일어났군. 앞의 쇠문이 식어서 붙었다.',
      '문을 두드리면 손에 든 쇠가 달궈진다. 벌겋게 되면 힘을 모아 문을 쳐라.',
      '문을 지나 왼쪽 길 끝이 물목 마을이다. 거기 종부터 울려라.',
    ],
    bell: [
      '물목 종 소리가 여기까지 왔다. 등에 기름을 채워 두었다.',
      '다음은 등잔집이다. 담금통 하나가 젖지 않고 남았다.',
    ],
    pond: [
      '못골의 물이 잠잠하다. 이제 바가지가 쇠에 걸리지 않는다.',
      '다음 길은 숯막 숲이다. 재가 날리니 병부터 채워라.',
    ],
    wedge1: [
      '둑 하나가 걷혔다. 못에 등이 하나 더 비친다.',
      '남은 쐐기는 둘이다. 병은 채우고 가라.',
    ],
    wedge2: [
      '물빛이 달라졌다. 장대 끝이 바닥까지 보인다.',
      '하나 남았다. 서두르다 병을 빠뜨리지 마라.',
    ],
    wedge3: [
      '쐐기 셋이 다 박혔다고 들었다. 나는 못을 비울 수 없다.',
      '남은 길에는 물이 없다. 담글 것은 거기서 찾아라.',
    ],
    end: [
      '물 위가 밝다. 등을 끄고 장대를 말리는 중이다.',
      '오늘은 바가지 셋을 건졌다. 하나는 네 것으로 두었다.',
    ],
  },
  'npc.elder': {
    start: [
      '사람이 걸어오는 것은 오랜만이다. 저 종이 식어서 등도 꺼졌다.',
      '물목 종을 울려라. 종이 울린 자리에는 쇠허물이 들지 않는다.',
      '곁종은 마을과 길목마다 있다. 하나씩 울리면 그만큼 밝아진다.',
    ],
    bell: [
      '등이 켜졌다. 이제 장부를 읽을 수 있다.',
      '등잔집 담금통, 수차 야영지, 못가 제단을 차례로 돌아라. 끝에 굴림바퀴가 있다.',
      '쏟아진 밤에 마을 아래쪽이 잠겼다. 남은 집이 여섯이다.',
    ],
    pond: [
      '못골은 정리되었다. 이제 쐐기 셋을 찾아야 한다.',
      '도편수 셋이 하나씩 빼 갔다. 숯막 숲, 찌끼벌, 식은 능선에 있다.',
      '길은 하나로 이어진다. 숲의 마을부터 들러라.',
    ],
    wedge1: [
      '첫 쐐기가 박혔다. 종이 한 치 섰다.',
      '그들은 도둑이 아니다. 종이 또 터질까 봐 빼 갔고, 일터에서 굳었다.',
    ],
    wedge2: ['둘째가 박혔다. 하늘의 그을음이 얇다.', '하나 남았다. 가는 길의 곁종도 울려 두어라.'],
    wedge3: [
      '셋이 다 박혔다. 묻힌 거리를 지나면 대주조당이고 거기 먼동종이 있다.',
      '종 안에 옛 주종 장인이 있다. 종이 깨진다고 믿어 손을 막을 것이다.',
    ],
    end: [
      '스무 해 전에 주문한 것이 이제 왔다. 장부에 받았다고 적었다.',
      '아침이라는 것이 이렇게 생겼다. 눈이 부셔서 오래 못 본다.',
    ],
  },
  'npc.smith': {
    start: [
      '어둡다. 물건은 손으로 만져 보고 골라라.',
      '화덕은 종이 울려야 붙는다. 그래도 팔 것은 있다.',
    ],
    bell: [
      '화덕이 붙었다. 쇳조각을 가져와라.',
      '안 쓰는 쇠는 여기 두고 가라. 녹여서 다음 것을 친다.',
    ],
    pond: [
      '벼림을 받는다. 등급을 올리든 다시 굴리든 값부터 봐라.',
      '황동은 무르다고들 한다. 때리는 놈이 무른 것이다.',
    ],
    wedge1: [
      '쐐기 자국이 손바닥에 남았군. 들고 온 쇠를 보여 봐라.',
      '쇠비늘을 모아 와라. 등급을 올릴 때 든다.',
    ],
    wedge2: [
      '네 쇠는 소리가 고르다. 이음매만 조이면 된다.',
      '담금강이 가끔 들어온다. 비싸고, 값을 한다.',
    ],
    wedge3: [
      '큰 종을 치러 간다고 들었다. 무기부터 손보고 가라.',
      '무뎌지면 돌아와라. 화덕은 끄지 않는다.',
    ],
    end: [
      '종소리가 맞았다. 한 음도 흐리지 않았다.',
      '이제 못과 경첩을 칠 차례다. 문이 많이 남았다.',
    ],
  },
  'npc.grocer': {
    start: [
      '불이 없어서 값표가 안 보인다. 값은 내가 외운다.',
      '고약 하나는 품에 넣고 가라. 없으면 꼭 찾게 된다.',
    ],
    bell: [
      '등이 켜지니 먼지부터 보인다. 천천히 골라라.',
      '재료는 들어올 때마다 다섯씩만 놓는다. 먼저 온 사람이 가져간다.',
    ],
    pond: [
      '멀리 간다고 들었다. 숲은 재, 벌은 기름, 능선은 바람이다.',
      '돌아가는 끈을 하나 챙겨라. 걸어온 길이 길다.',
    ],
    wedge1: [
      '쐐기를 박는 소리에 단지 뚜껑이 울렸다. 깨진 것은 없다.',
      '빈 병은 가져오지 마라. 씻을 물이 아직 탁하다.',
    ],
    wedge2: ['능선 소금이 귀하다. 있을 때 사 두어라.', '손님이 늘었다. 어제는 둘이었다.'],
    wedge3: [
      '큰 종 앞에는 가게가 없다. 여기서 다 채우고 가라.',
      '비늘 기름은 바르고, 재는 턴다. 바꾸면 안 된다.',
    ],
    end: ['햇빛에 값표가 바래겠다. 처마를 달아야 한다.', '오늘 고약은 많이 남았다. 좋은 일이다.'],
  },
  'npc.peddler': {
    start: ['꾸러미는 풀어 봐야 안다. 나도 안을 안 봤다.', '부위는 맞는다. 나머지는 묻지 마라.'],
    bell: [
      '등이 켜져도 꾸러미 속은 안 보인다. 그게 규칙이다.',
      '무거운 것이 좋은 것은 아니다. 가벼운 것도 그렇다.',
    ],
    pond: ['세 지역의 폐가에서 주웠다. 주인은 못 찾았다.', '되팔아도 된다. 무쇠도 달래도 받는다.'],
    wedge1: [
      '둑이 걷혀서 짐길이 하나 늘었다. 어깨가 바쁘다.',
      '이름이 적힌 쇠가 가끔 섞인다. 드물다.',
    ],
    wedge2: [
      '숯막 쪽 꾸러미는 재가 묻었다. 털면 쓴다.',
      '지난번 것이 별로였다면 이번 것을 사라. 그렇게 먹고산다.',
    ],
    wedge3: [
      '대주조당 앞까지는 짐을 진다. 그 안은 네가 다녀와라.',
      '큰 종 밑에서 주운 것은 없다. 거기 가 본 사람이 없다.',
    ],
    end: [
      '밝으니 짐이 더 커 보인다. 내일 내려놓겠다.',
      '햇빛에서 풀면 꾸러미 값이 떨어진다. 빨리 골라라.',
    ],
  },
  'npc.keeper': {
    start: [
      '열쇠는 내가 갖는다. 맡긴 것은 그대로 돌려준다.',
      '칸은 마흔여덟이다. 섞이지 않게 적어 둔다.',
    ],
    bell: [
      '등이 켜져서 이름표를 다시 썼다. 네 칸은 여기다.',
      '종 곁에서도 같은 함이 열린다. 자물쇠는 하나다.',
    ],
    pond: [
      '멀리 간다면 무거운 것은 두고 가라. 가방은 스물네 칸이다.',
      '주인이 안 온 칸이 셋 있다. 비우지 않는다.',
    ],
    wedge1: ['네 함에 재가 묻었다. 닦아 두었다.', '녹슬 것은 위 칸에 두었다. 아래는 습하다.'],
    wedge2: [
      '주인 하나가 칸을 찾으러 왔다. 이름이 맞았다.',
      '이름쇠는 따로 싸 두어라. 부딪치면 자국이 난다.',
    ],
    wedge3: ['돌아올 때까지 칸은 비우지 않는다. 다녀와라.', '열쇠를 하나 더 깎았다. 네 것이다.'],
    end: ['주인들이 줄을 섰다. 셋 다 왔다.', '빛이 들어서 창고 바닥이 처음 보인다. 쓸 것이 많다.'],
  },
}

const TOWN_TALKS: Readonly<Record<Exclude<NpcId, FavorNpc>, TownTalk>> = {
  ...KILN_TALKS,
  ...HEAP_TALKS,
  ...LEE_TALKS,
  ...LAMP_TALKS,
  ...GATE_TALKS,
}

/** 지금 그 사람이 할 말. `stage`는 뷰의 `run.stage`이고 없으면 첫 스테이지로 본다 */
export function talkOf(
  npc: NpcId,
  progress: TalkProgress,
  stage?: Readonly<{ now: StageData['now']; cleared: readonly StageData['now'][] }>,
): readonly string[] {
  const now = stage?.now ?? 'stage.pond'
  const said = (talk: Pick<TownTalk, 'first' | 'cleared'>) =>
    (stage?.cleared.includes(now) && talk.cleared) || talk.first
  if (!isFavorNpc(npc)) {
    const talk = TOWN_TALKS[npc]
    return progress.ended ? talk.end : said(talk)
  }
  if (npc === 'npc.peddler' && now !== 'stage.pond' && !progress.ended)
    return said(PEDDLER_TALKS[now])
  return TALKS[npc][talkStage(progress)]
}
