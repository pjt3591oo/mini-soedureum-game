# 쇳울음 — 식은 종의 골짜기

**때려서 무기를 달구고, 뜨거울 때 적에게 담가 터뜨린다.**
브라우저에서 도는 어두운 3D 오픈월드 액션 RPG입니다. 떼로 몰려오는 적을 쓸어 내는 핵앤슬래시이고, 제목 화면부터 엔딩과 그 뒤까지 이어집니다.

_Soedureum is a dark, isometric 3D action RPG that runs in the browser. Strike to heat your weapon, then quench it in your enemies. Built with Three.js and TypeScript. The game is in Korean._

![떼를 쓸어 내는 싸움](docs/assets/screens/fight.jpg)

**[▶ 브라우저에서 바로 하기](https://pjt3591oo.github.io/mini-soedureum-game/)** (데스크톱 Chrome·Edge, 키보드와 마우스)

## 어떤 게임인가

- **달구고 담그는 싸움:** 때릴수록 무기가 달아오르고 세집니다. 뜨거울 때 `F`로 적에게 담그면 모은 열기가 한꺼번에 터집니다.
- **직업 넷:** 종메로 내리치는 담금장이, 멀리서 불을 뿜는 풀무잡이, 사슬로 휩쓸고 끌어모으는 사슬꾼, 끌날로 파고드는 날벼림이. 스킬마다 갈래를 골라 싸우는 방식을 바꿉니다.
- **여섯 땅:** 저마다 넓은 땅 한 장과 마을 하나가 있고, 끝 보스를 꺾으면 다음 땅으로 가는 문이 열립니다. 지난 땅에는 언제든 돌아갈 수 있습니다.
- **마을 여섯:** 어느 마을에나 대장장이와 상점, 보관지기, 의뢰판이 있습니다. 마을마다 사는 사람과 이야기가 다릅니다.
- **엔딩 뒤:** 더 세지는 되울림, 매번 바뀌는 깊은 거푸집, 끝없이 내려가는 바닥 없는 거푸집, 공적과 칭호가 있습니다.

|     | 땅            | 어떤 곳                                              | 마을          | 끝 보스   |
| --- | ------------- | ---------------------------------------------------- | ------------- | --------- |
| 1   | 못골          | 검은 못에 반쯤 잠긴 대장간 마을                      | 물목 마을     | 굴림바퀴  |
| 2   | 숯막 숲       | 재가 눈처럼 쌓인 탄 숲                               | 숯막 마을     | 숯어미    |
| 3   | 찌끼벌        | 쇠찌끼 언덕과 기름 수렁                              | 더미 마을     | 솥지기    |
| 4   | 식은 능선     | 바람이 빛을 깎는 눈 덮인 돌 계단밭                   | 바람막이 마을 | 큰풀무    |
| 5   | 가라앉은 거리 | 쇳물에 반쯤 묻힌 옛 도시. 계단 아래에 거리가 더 있다 | 등불 마을     | 옛 종지기 |
| 6   | 대주조당      | 성벽과 용광로가 늘어선 폐허. 한가운데에 먼동종       | 문앞 마을     | 종의 혀   |

|                                                            |                                                             |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| ![물목 마을](docs/assets/screens/village-pond.jpg)         | ![숯막 마을](docs/assets/screens/village-charWood.jpg)      |
| 못골의 물목 마을                                           | 숯막 숲의 숯막 마을                                         |
| ![더미 마을](docs/assets/screens/village-slagFlat.jpg)     | ![바람막이 마을](docs/assets/screens/village-coldRidge.jpg) |
| 찌끼벌의 더미 마을                                         | 식은 능선의 바람막이 마을                                   |
| ![등불 마을](docs/assets/screens/village-sunkenStreet.jpg) | ![문앞 마을](docs/assets/screens/village-greatFoundry.jpg)  |
| 가라앉은 거리의 등불 마을                                  | 대주조당의 문앞 마을                                        |

![대장간에서 직업 넷 가운데 하나를 고르는 화면](docs/assets/screens/jobs.jpg)

|                                                     |                                                                    |
| --------------------------------------------------- | ------------------------------------------------------------------ |
| ![계단 아래의 거리](docs/assets/screens/street.jpg) | ![옛 종지기](docs/assets/screens/ringer.jpg)                       |
| 계단 아래의 거리                                    | 보스 옛 종지기                                                     |
| ![숯어미](docs/assets/screens/charMother.jpg)       | ![솥지기](docs/assets/screens/cauldronKeeper.jpg)                  |
| 보스 숯어미                                         | 보스 솥지기                                                        |
| ![의뢰판](docs/assets/screens/board.jpg)            | ![바닥 없는 거푸집에서 덕 고르기](docs/assets/screens/endless.jpg) |
| 의뢰판                                              | 바닥 없는 거푸집의 덕                                              |

## 실행하기

[Node.js](https://nodejs.org) 24.12 이상과 [pnpm](https://pnpm.io) 10이 필요합니다.

```bash
git clone https://github.com/pjt3591oo/mini-soedureum-game.git
cd mini-soedureum-game
pnpm install
node tools/models/build.ts   # 캐릭터 모형 만들기. 한 번만, 크롬 필요
pnpm build
pnpm preview
```

터미널에 나오는 주소를 브라우저로 엽니다. 고치면서 볼 때는 `pnpm dev`를 씁니다.

- 데스크톱의 최신 Chrome이나 Edge를 권합니다. WebGL2, 키보드와 마우스가 필요하고 모바일은 지원하지 않습니다.
- 저장은 브라우저에 남습니다. 주소나 포트가 바뀌면 저장이 보이지 않습니다.

> [!WARNING]
> 어두운 화면과 밝은 타격 빛이 번갈아 나옵니다. 빛에 민감하다면 처음 화면에서 "섬광과 흔들림을 낮춘다"를 고르세요.

## 조작

| 키                          | 동작                                              |
| --------------------------- | ------------------------------------------------- |
| `W` `A` `S` `D` / 마우스    | 이동 / 조준                                       |
| 왼쪽 버튼                   | 약공격. 누르고 있으면 이어집니다                  |
| 오른쪽 버튼                 | 강공격. 모았다가 놓습니다                         |
| `Space`                     | 구르기                                            |
| `F`                         | 담금. 대화, 상자, 입구도 이 키입니다              |
| `Q` `E` `R` `T`             | 스킬                                              |
| `1` ~ `4` / `C`             | 빠른 칸의 물건 / 못물병                           |
| `Tab`                       | 정비 화면                                         |
| `I` `U` `K` `J` `M` `L` `O` | 장비, 능력치, 스킬, 문양과 방울, 지도, 기록, 공적 |
| `G`                         | 맡은 일                                           |
| `V` / `N`                   | 바닥 장비 거르기 / 작은 지도 크기                 |
| `Esc`                       | 일시 정지                                         |

## 만든 방법

Three.js, Preact, TypeScript, Vite로 만들었습니다. 적과 지형, 효과의 대부분을 코드로 만들고, 효과음과 음악은 Web Audio로 그 자리에서 합성합니다.

| 폴더                                  | 내용                                                              |
| ------------------------------------- | ----------------------------------------------------------------- |
| `src/sim`                             | 화면과 떨어져 도는 게임 규칙. 같은 입력이면 늘 같은 결과가 납니다 |
| `src/data`                            | 적, 장비, 스킬, 지도의 값                                         |
| `src/render` · `src/audio` · `src/ui` | 그림 · 소리 · 화면                                                |
| `tools`                               | 규칙 시험, 게임을 대신 해 보는 봇, 그림 굽기                      |
| `docs`                                | [기획과 설계 문서](docs/README.md)                                |

```bash
pnpm test     # 시험
pnpm verify   # 서식, 타입, 시험, 빌드와 배포 검사
```

## 출처

- UI 틀: [Classic Dark Fantasy RPG UI Kit](https://amompharetus.itch.io/classic-dark-fantasy-rpg-ui-kit), Amompharetus (CC0 1.0)
- 마을 소품: [Fantasy Props MegaKit](https://quaternius.itch.io/fantasy-props-megakit), Quaternius (CC0 1.0)
- 서체: Gowun Batang, Song Myung, Cinzel (SIL Open Font License)

고지 전문은 [public/licenses](public/licenses)에 있습니다. 이 저장소의 코드에는 아직 라이선스를 정하지 않았습니다.
