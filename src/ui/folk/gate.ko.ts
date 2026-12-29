// 문앞 마을 사람들. 대주조당 앞을 지키는 수비대다. 번과 자리와 수를 먼저 말한다.
import type { StringEntry } from '../../data/strings.ko.ts'
import type { TownTalks } from './townTalk.ts'

export const GATE_NAMES = {
  'npc.gateElder': { text: '빗장' },
  'npc.gateSmith': { text: '굽쇠' },
  'npc.gateGrocer': { text: '군불' },
  'npc.gateKeeper': { text: '뒤주' },
  'npc.gateElder.trade': { text: '수비대장' },
  'npc.gateSmith.trade': { text: '대장장이' },
  'npc.gateGrocer.trade': { text: '잡화상' },
  'npc.gateKeeper.trade': { text: '보관지기' },
} as const satisfies Record<string, StringEntry>

export const GATE_TALKS: TownTalks<'gate'> = {
  // 문을 지키는 사람. 보고하듯 말하고 물러서지 않는다
  'npc.gateElder': {
    first: [
      '여기까지 걸어온 것은 네가 처음이다. 적어 두겠다.',
      '우리는 열둘이 문을 지킨다. 들어가는 것이 아니라 나오는 것을 막는다.',
      '종 안에 옛 주종 장인이 있다. 종이 깨진다고 믿어 치려는 손을 막는다.',
      '추가 지나가면 끝에서 멎는다. 그때 들어가서 쳐라.',
      '그가 종 안으로 물러나면 금 간 종판 여섯을 달궈라. 종이 울리면 우리 일도 끝난다.',
    ],
    end: [
      '종이 울렸고 문을 열어 두었다. 닫으라는 명령은 내가 안 내린다.',
      '열둘 모두 있다. 오늘 번은 없다고 적었다.',
    ],
  },
  // 갑옷을 기우는 사람. 맞은 자리를 보고 싸움을 읽는다
  'npc.gateSmith': {
    first: [
      '갑옷을 벗겨 보면 어디서 물러섰는지 안다. 너는 앞이 닳았다.',
      '안에 들어가면 고칠 사람이 없다. 이음매를 지금 다 보여라.',
      '여기 모루는 종을 짓던 때의 것이다. 쇠를 얹으면 낮게 운다.',
    ],
    end: [
      '갑옷 열두 벌을 풀었다. 보습 여섯과 솥 셋이 나온다.',
      '모루가 종소리에 같이 울었다. 메를 들고 있지도 않았다.',
    ],
  },
  // 수비대의 밥을 맡은 사람. 먹이고 챙기는 것이 일이다
  'npc.gateGrocer': {
    first: [
      '먹고 가라. 빈속으로 들어간 사람은 병부터 찾는다.',
      '이 뒤로 가게는 없다. 고약과 끈은 여기서 채워라.',
      '솥에 늘 한 그릇을 더 잡는다. 돌아온 사람이 먹는다.',
    ],
    end: [
      '한 그릇 남겨 둔 것이 네 것이었다. 식기 전에 먹어라.',
      '바깥에 상을 폈다. 밥에 재가 안 들어가는 것은 처음이다.',
    ],
  },
  // 병기고를 지키는 늙은 병사. 빌려준 것을 모두 기억한다
  'npc.gateKeeper': {
    first: [
      '병기고의 반을 비워 네 칸으로 둔다. 반은 돌아오지 않은 사람들 것이다.',
      '맡기는 것마다 표를 묶는다. 이름을 대고, 날은 모르면 됐다.',
    ],
    end: [
      '창 열둘을 세워 두고 문을 잠갔다. 열쇠는 우물에 걸었다.',
      '주인 없는 표에도 오늘 날을 적었다. 이제 날을 센다.',
    ],
  },
}
