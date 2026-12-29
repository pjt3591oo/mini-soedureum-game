# 06. 기술 설계 (TDD)

> 상태: 초안 v0.1 · 기준일 2026-12-24 · 대상 독자: 구현 에이전트
> 요약: 『쇳울음』의 소프트웨어 구조를 정한다. 게임 규칙은 화면 없이 도는 결정적 시뮬레이션(sim)에 모으고, 화면·UI·소리는 sim의 상태와 이벤트를 읽기만 한다. 지금은 제목에서 엔딩까지 구현돼 있다. 설계와 코드가 다르면 코드가 앞서고, 재거나 판정하지 않은 것은 그렇다고 적는다.

## 이 문서가 답하는 질문
- 기술 결정(T-01~T-36)은 무엇이고 왜 그렇게 정했는가?
- 코드를 어떤 계층과 파일로 나누고, 그 경계를 무엇으로 지키는가?
- 한 틱(1/60초) 안에서 무엇이 어떤 순서로 일어나는가?
- 콘텐츠 데이터의 타입은 무엇이고, 규칙을 바꾸는 28개 항목은 어느 훅에 붙는가?
- 월드 생성, 길찾기, AI, 저장, 입력, 소리는 어떻게 만드는가?
- 에이전트가 자기 작업을 어떤 명령으로 검증하는가?

**수치 표지**: `[확정]` 설계가 정한 값 · `[계산]` 다른 값에서 계산한 값 · `[가설·시점]` 실측 전 시작값과 확정 시점 · `[출처]` 공식 문서나 레지스트리에서 확인한 외부 사실 · `[실측·날짜]` 돌려서 잰 값. 타입과 함수의 조각에 "초안"이 붙은 것은 설계이고, 이미 구현된 것은 코드가 앞선다.

**다른 문서의 몫**: 게임 규칙과 공통 규약은 [01](01-game-design.md), 콘텐츠 목록은 [02](02-world-and-content.md), 절대 수치는 [03](03-balance.md), 화면의 생김새는 [04](04-art-direction.md), render 계층 내부는 [05](05-rendering-design.md), 일정과 권리 결정(P-xx, R-xx)은 [07](07-roadmap.md)이 정본이다. 이 문서에 규칙의 수치가 나오면 구현 위치를 가리키려는 것이고, 값이 어긋나면 01~03을 따른다.

공통 규약 한 줄 요약(정본은 [01](01-game-design.md)): 오른손 좌표계, x 동·y 위·z 남, 단위 m, 원점은 월드 서북 모서리. 화면 위는 북동이다. sim의 시간은 틱(1/60초) 정수다.

## 1. 기술 결정표 (T-xx)

이 표가 기술 결정의 정본이다. 바꾸려면 이 표를 먼저 고친다.

| ID | 결정 | 내용 | 근거 요약 |
|---|---|---|---|
| T-01 | 플랫폼 | 데스크톱 웹 브라우저, 키보드+마우스, 오프라인 단일 플레이, 정적 호스팅. 최소는 브라우저 표시 영역의 CSS 1280×720이고 화면비 규약은 [01](01-game-design.md)을 따른다. 모바일·터치·게임패드·멀티플레이는 v1 범위 밖 | 미니 규모이고 링크로 공유한다 |
| T-02 | 그래픽 API | WebGL2. v1에서 WebGPU는 쓰지 않고 비교 시험도 하지 않는다 | Firefox·Safari 호환. 2026-12 현재 WebGL 경로가 가장 안정돼 있다 |
| T-03 | 목표 성능 | 백버퍼 1920×1080 고정, 동적 해상도 끔, 표준 전투 시나리오(S2 부하 장면, `scenario=load`) 60초에서 ① rAF 간격이 20 ms를 넘는 프레임이 5% 이하 ② CPU 프레임 작업 시간 p95 ≤ 10 ms. 개발 장비의 높음에서는 0%와 0.9~1.7 ms로 지켰다. 적 sim의 비용은 아직 빠져 있다 `[실측·2026-12-25]`. 보장 대상은 Chrome·Edge와 개발 장비(Apple M 시리즈, 높음 프리셋)다. 중간 프리셋이 내장 GPU 노트북에서 60 fps를 낸다는 것은 **미검증 가설**이다(측정할 장비가 없다) | "p95 ≤ 16.7 ms"는 60 Hz 표시 간격과 여유가 없어 측정 지터만으로 실패한다 |
| T-04 | 렌더 엔진 | Three.js 0.188.0의 `WebGLRenderer`(WebGL2)와 `@types/three` 0.188.0이고 정확히 고정한다 `[확정·2026-12-25 사용자 결정]`. M0 렌더 스파이크는 전환 조건 (c)(수정 5회를 넘은 기능 3개 이상)에 해당했다. 다섯이었다. 사용자가 Babylon.js 9.40.x와의 비교를 건너뛰고 확정했으므로 견준 결과는 없다. 구성과 판정은 [05의 2.2절](05-rendering-design.md#22-엔진-결정-t-04)과 [19.4절](05-rendering-design.md#194-전환-조건의-판정) | 화면 대부분이 자체 셰이딩이라 실광원 다수나 내장 PBR의 이점을 쓰지 않는다 |
| T-05 | 언어·빌드 | TypeScript 7.1.2(`tsc -b`, 타입 검사 전용) + Vite 8.4.5(Rolldown/Oxc) + pnpm 10.33.2. Node 24.22.2(`engines: >=24.12.0`) | create-vite 9.4.2의 공식 `preact-ts` 템플릿과 같은 조합 `[출처: 템플릿 배포본]` |
| T-06 | UI | 게임 캔버스 위의 DOM 오버레이. Preact 11.3.0 + `@preact/signals` 2.12.0 + `@preact/preset-vite` 2.10.6. HUD와 메뉴를 HTML/CSS로 그린다 | 한글 글자 렌더링, 접근성, 반응형이 DOM에서 가장 싸다 |
| T-07 | 테스트·린트 | Vitest 5.1.2(+ `@vitest/coverage-v8` 5.1.2, 독립 `vitest.config.ts`, node 환경), Biome 2.6.12. ESLint와 Prettier는 쓰지 않는다 | typescript-eslint가 TypeScript 7을 받지 않는다 `[출처: 레지스트리 peer 범위]` |
| T-08 | 버전 고정 | 모든 의존성을 `-E`로 정확히 고정하고 lockfile을 커밋한다. `pnpm-workspace.yaml`에 `strictDepBuilds: true`, `strictPeerDependencies: true`. 후퇴 경로는 `typescript@6.0.3`, `preact@10.29.8` | 주요 패키지 최신판이 나온 지 2~7일이다 |
| T-09 | 계층 분리 | `shared` / `data` / `sim` / `render` / `ui` / `audio` / `input` / `app` / `workers`. render·ui·audio는 sim 상태를 읽고 이벤트를 구독한다. input·ui는 명령(Command) 큐로만 sim을 바꾼다. 상세는 2절 | 헤드리스 테스트, 엔진 교체 가능성, 그래픽 작업의 위임 경계 |
| T-10 | 계층 강제 | `tsconfig.sim.json`의 `lib`에 `DOM`을 넣지 않는다 + Biome `noRestrictedImports`(sim·data·shared에서 엔진·preact import 금지) + 의존 방향 테스트 | 사람이 리뷰로 지키지 않아도 명령이 잡는다 |
| T-11 | 시뮬레이션 루프 | 고정 60 Hz(1틱 = 1/60초) 누적기, 프레임당 최대 5스텝, 렌더는 직전·현재 상태를 보간. **시간 배율(dt에 곱하기)은 쓰지 않는다.** 히트스톱은 개체별 정지 타이머(틱), 슬로모는 정수 규칙. 자동 일시 정지(T-36) 때 누적기를 비운다. 카메라 흔들림 같은 연출은 render 전용 | 재현 가능한 전투, 프레임률 독립 |
| T-12 | 결정성 | 시드 PRNG(스트림 분리: 월드 생성 / 전리품 / 전투·AI / 연출. 치명타 판정은 전투·AI를 쓴다). sim에서 `Math.random`, `Date.now`, `performance.now` 금지. sim은 카메라, 화면 크기, 프레임 시간, Worker 메시지 도착 시점을 읽지 않는다. 조준점은 1/32 m로 양자화한 월드 좌표로 싣는다. 틱 단위 명령 기록을 재생하면 같은 결과가 나온다. 보장 범위는 **같은 빌드, 같은 JS 엔진** | 버그 재현과 봇 밸런스 검증. 수학 함수의 끝자리는 엔진마다 다를 수 있다 |
| T-13 | 개체 모델 | ECS-lite: 종류별 풀(플레이어, 적, 투사체, 장판, 드롭, 상호작용물) + 고정 순서의 시스템 함수. 범용 ECS 라이브러리는 쓰지 않는다 | 활성 개체가 수백 이하 |
| T-14 | 충돌 | 2.5D. 개체는 원, 정적 장애물은 원·축정렬 박스·방향 박스. 균일 격자 공간 해시(셀 2 m). 높이는 높이맵에서 읽고 판정에는 쓰지 않는다. 물리 엔진 없음 | 고정 쿼터뷰 전투에 충분하다 |
| T-15 | 길찾기 | 1 m 보행 격자. 추적은 플레이어 중심 흐름장(48×48 m 창, **15틱마다 갱신**) + 분리 조향. 귀환·순찰은 직선+장애물 회피. 내비메시 없음 | 적이 많아도 싸고 결정적이다 |
| T-16 | 월드 데이터 | **스테이지 여섯이 저마다 지도 하나다**(`STAGE_MAPS`). 지도는 1,024×1,024 m, 64 m 청크 16×16. 손으로 정한 거시 구조(`WorldLayout`: 지역 하나, 도로 그래프, POI 앵커, 관문, 둑, 구역) + 고정 시드 절차 디테일. **월드 시드는 빌드 상수**다. sim용 데이터(높이, 보행 격자, 충돌체, 생성점, POI)는 스테이지를 열 때 그 지도 전체를 한 번에 만든다. 한 번에 한 스테이지만 산다 `[가설·M2 실측: 1초 안팎]`. render용 메시와 구이만 Web Worker에서 스트리밍한다 | 월드 검증기와 봇이 Worker 없는 Node에서 같은 함수를 쓴다. Worker 도착 시점이 sim 결과를 바꾸지 않는다 |
| T-17 | 스트리밍(render) | 플레이어 주변 3×3 청크 활성(192×192 m), 진행 방향 선행 생성, 5×5 밖은 해제, 결과는 LRU 캐시(상한 49청크 `[가설·M2]`). 페이드 연출 없음: 새 청크는 64 m 이상 밖에서 생기고 가장 먼 가시 지면 모서리는 16.3 m, 카메라 거리 32 m에서 26.1 m다 `[계산]`. 로딩 화면은 시작, 순간 이동, 스테이지를 건널 때만 | 256청크를 모두 캐시하면 메모리가 과하다 |
| T-18 | 실내 | 지붕 있는 실내, 층 겹침, 점프, 수영, 탈것 없음. 폐허는 지붕이 무너진 것으로 통일하고 "굴"은 지붕 없는 구덩이·협곡으로 만든다. 종의 혀의 전투 공간은 종 앞 안뜰이다 | 실내 컷어웨이와 별도 씬 로딩을 피한다 |
| T-19 | 저장 | `localStorage` JSON, 스키마 버전 + 마이그레이션 함수. 상세는 12절 | 정적 호스팅이고 서버가 없다 |
| T-20 | 캐릭터 표현 | 강체 파트 14~18개(그을음나방은 예외로 마리당 3개)를 표준 휴머노이드 뼈대 이름(Hips, Spine, Chest, Head, UpperArm.L …)에 붙이고 CPU 절차 애니메이션(키 포즈+이징+스프링+2본 IK)으로 움직인다. 같은 모양의 파트는 인스턴싱으로 묶는다. 게임 로직은 `idle`, `run`, `attack1` 같은 동작 이름만 참조한다 | 스키닝과 외부 클립 없이 만든다 |
| T-21 | 외형 공급 | 모든 외형은 `createVisual(id)` 공급 함수 뒤에 둔다. v1은 코드 생성(지오메트리, 정점 색, 절차 텍스처, 합성음)이 기본이다 | 라이선스 위험이 가장 작고 초기 용량이 작다 |
| T-22 | 조명 원칙 | **그림자 맵 패스가 없다(모든 프리셋).** 동적 점광은 고정 크기 풀이고 개수를 실행 중 바꾸지 않는다. 달빛 가림, 고정 불빛, AO는 청크 생성 때 굽는다. 불고랑·불웅덩이 같은 장판은 실광원이 아니다(발광 + 지면 가짜 광원). 형식은 [05](05-rendering-design.md) | 조명 경로를 하나로 유지한다 |
| T-23 | 후처리 원칙 | HDR(half float) 장면 → 블룸 → 통합 최종 패스 1개(노출 → 톤매핑 → 그레이딩 → 비네트 → sRGB → 밝기 보정 → 디더). 화면 공간 AO·TAA 없음 | 암부 밴딩을 막고 내장 GPU 비용을 줄인다. 최종 패스를 직접 짜므로 순서를 지킬 수 있다 |
| T-24 | 품질 프리셋 | 낮음/중간/높음 + 동적 해상도(최근 30프레임 중앙값 기준, 배율 하한 0.67). UI는 원래 해상도. 프리셋의 차이는 해상도 배율, 파티클 수, 블룸 품질, 점광 풀 크기다([05](05-rendering-design.md)). 성능을 잴 때는 동적 해상도를 끈다 | 게임 규칙은 프리셋과 무관하다 |
| T-25 | 성능 예산(중간) | 드로우콜 ≤ 400, 삼각형 ≤ 50만, 그림자 맵 0, 동적 점광 풀 8, 파티클 ≤ 1,500, 깨어난 적 ≤ 240(가장 붐비는 자리에서 157), sim 스텝 ≤ 2 ms, 프레임당 할당 0에 가깝게. 드로우콜, 삼각형, 그림자 맵은 S2(높음)에서 지켰다 `[실측·2026-12-25]`. sim 스텝과 할당은 아직 `[가설·M1]` | 프레임 예산을 계층별로 나눠 회귀를 찾는다 |
| T-26 | 오디오 | WebAudio 직접 합성(효과음·환경음·음악 14곡 `[확정·2026-12-27 사용자 요청]`). 오디오 파일 없음. 버스는 master → sfx / ambience / music / ui. "시작" 버튼에서 `AudioContext`를 재개한다. 큐는 40개 이하(매개변수로 변주)이고 목록은 [02](02-world-and-content.md)가 가진다. 자동 검사는 길이·피크·대역만 보고, 듣기 좋은지는 사람이 판정한다. 외부 샘플 도입은 v1 결정이 아니다 | 에이전트는 소리를 들을 수 없다 |
| T-27 | 글꼴 | 한글 본문 Gowun Batang(11,172자), 한글 제목 Song Myung(2,350자뿐이라 고정 문구만), 라틴 UI·숫자 Cinzel. 라틴 로고 Grenze Gotisch는 영문 제목이 정해질 때까지 **후보**다. 모두 OFL, `@fontsource/*` 패키지. 직접 서브셋은 예약 글꼴 이름이 없는 서체에만 하고, 서브셋 파일에도 저작권 줄과 OFL을 붙인다 | 배포된 웹폰트의 글자표를 세어 확인했다 `[출처: 웹폰트 cmap, OFL FAQ]` |
| T-28 | 문자열·영문 표기 | 모든 UI 문자열을 처음부터 표로 분리한다(한국어 기본, 영어는 나중). 고유명사는 [02](02-world-and-content.md)의 용어집을 따른다. 영문 제목은 공개 전 상표 검색 뒤 사용자가 확정한다. 후보는 Ironcry(1순위), Quenchbell, Unrung, Coldbell이다(웹과 스토어 검색에서 같은 제목이 나오지 않았다. 상표 DB는 미확인). 용어의 영문 표기는 영어판을 만들 때 정하고, 코드의 영문 ID를 공개 표기로 쓰지 않는다. 기존 작품명과 겹치는 직역(Iron Howl, Howl of Iron, Dawn Bell, Dawnbell, Dawnhammer, Husk, Hollow 등)은 쓰지 않는다 | 문자열을 나중에 뽑아내는 비용이 크다 |
| T-29 | 디버그 API | 개발 빌드와 검증용 빌드(`--mode verify`)에서 `window.__game`: `step(n)`, `snapshot()`, `exec(cmd)`, `teleport`, `spawn`, `setQuality`, `lookReport()`. URL 매개변수는 `?scenario=…&seed=…&paused=1&quality=…&ui=0`과 룩 변형용 `heat`, `soot`, `restored`, `foes`, `cam`, `moment`, `layout`, `readable`, `bank`, 회색 방용 `head`, `rattle`. 배포 빌드에는 없다. 상세는 17절 | 에이전트가 화면 없이 상태를 읽고 같은 장면을 반복 재현한다 |
| T-30 | 검증 명령 | **`pnpm verify`**(Node만), **`pnpm verify:browser`**(보이는 브라우저 창), **`pnpm verify:bot`**(Node, 전체 봇, 마일스톤 끝에만). 구성은 18절 | 비대화형이고 종료가 보장된다. 숨은 창은 rAF가 제한될 수 있어 재지 않는다. 가려내는 법은 18.1절 |
| T-31 | 자동 검증기 | 18절의 9종. 1번이 데이터 수량과 소리 큐의 길이·피크·대역도 검사한다 | 월드와 수치를 에이전트가 만들므로 사람이 일일이 볼 수 없다 |
| T-32 | 브라우저 | Chrome·Edge 최신이 주 대상이고 T-03을 보장한다. Safari·Firefox 최신은 **실행 확인**(못골을 끝까지 진행할 수 있고 치명 결함이 없다)까지만 한다. Vite 기본 타깃(baseline-widely-available). 성능 측정은 브라우저 창이 보이는 상태에서만 한다 | 창을 숨기면 rAF 간격이 200~600 ms로 벌어지는 것을 공식 데모에서 관찰했다. `playwright-core`로 띄운 Chrome 159(macOS)에서는 가리거나 최소화해도 느려지지 않았다(18.1절) |
| T-33 | 네트워크·개인정보 | 런타임 외부 요청 0, 분석 도구 없음, 저장은 로컬뿐 | 오프라인 게임 |
| T-34 | 접근성·설정 | 설정 항목과 섬광 규칙의 정본은 [01](01-game-design.md). 저장 형식은 12.6절, 검사 도구는 18절 | 콘솔 접근성 지침의 광과민성 항목, WCAG 2.3.1 |
| T-35 | 입력 규칙 | 14절의 6개 규칙 | 브라우저와 OS가 먼저 가져가는 입력이 많다 |
| T-36 | 화면과 시간 | Tab·M·Esc·선택 화면·곁종 정비는 sim을 멈춘다. `blur`, `visibilitychange`(hidden), 전체 화면 해제, 프레임 간격 250 ms 초과 때 자동으로 일시 정지하고 입력 상태를 비우고 `AudioContext`를 멈춘다. 첫 실행은 제목(시작 = 오디오 재개, 전체 화면 제안, 광과민성 안내 한 줄) → 밝기 보정 1화면(건너뛸 수 있음) → 게임 | 창이 가려진 동안 전투가 느린 배속으로 계속되는 것을 막는다 |

## 2. 아키텍처 개요

### 2.1 계층도

```mermaid
flowchart TD
  input[input<br/>키·마우스 → 명령] -->|Command| app
  ui[ui<br/>HUD·메뉴] -->|MenuCommand| app
  app[app<br/>부트스트랩·메인 루프·디버그 API] -->|step| sim[sim<br/>규칙·AI·월드 데이터]
  sim -->|읽기 전용 뷰 + SimEvent| render[render<br/>엔진 의존]
  sim -->|읽기 전용 뷰 + SimEvent| ui
  sim -->|SimEvent| audio[audio<br/>합성·재생]
  render <-->|메시지| workers[workers<br/>메시·구이 생성]
  sim --> data[data<br/>콘텐츠 상수 표] --> shared[shared<br/>ID·타입·상수]
```

| 계층 | 하는 일 | import해도 되는 계층 | 금지 |
|---|---|---|---|
| `shared` | ID, 공용 타입, 상수, 순수 수학·난수·해시 함수 | 없음 | 다른 모든 계층과 외부 패키지 |
| `data` | 콘텐츠 상수 표, `WorldDef`, UI 문자열 표 | shared | DOM, 엔진, UI |
| `sim` | 게임 규칙 전부, 월드 데이터 생성, 저장용 상태 내보내기 | shared, data | DOM, 엔진, UI, `Math.random`, 시계 |
| `render` | 장면, 셰이더, 절차 애니메이션, 카메라, VFX | shared, data, sim의 읽기 전용 타입 | sim 상태 쓰기, ui, audio, input |
| `ui` | HUD, 화면 10개, 설정 화면 | shared, data, sim의 읽기 전용 타입 | sim 상태 쓰기, render, audio |
| `audio` | 큐 합성, 버스, 재생 | shared, data, sim의 이벤트 타입 | sim 상태 쓰기, render, ui |
| `input` | 브라우저 입력을 `Command`로 바꾼다 | shared | sim 상태 읽기, 카메라 직접 참조(지면 변환 함수는 app이 넣어 준다) |
| `workers` | 청크 메시·구이와 소리 버퍼를 만드는 Worker 진입점 | shared, data, sim의 월드 함수, render의 순수 메시 생성 함수, audio의 합성 함수 | 엔진, DOM, 메인 스레드 상태 |
| `app` | 위 계층을 조립하고 루프를 돌린다. 저장소 입출력, 디버그 API | 전부 | 게임 규칙(규칙이 app에 생기면 sim으로 옮긴다) |

- 데이터는 한 방향으로 흐른다. 입력은 명령으로 들어가고 결과는 뷰와 이벤트로 나온다. render가 준비되지 않았거나 소리가 꺼져 있어도 sim의 결과는 같다.
- render 경계는 그래픽 작업을 맡기는 경계이기도 하다(P-01, [07](07-roadmap.md)). `src/render`만 고치는 작업은 sim 테스트를 깨뜨릴 수 없다.

### 2.2 경계를 강제하는 수단 (T-10)

| 수단 | 잡는 것 | 실행 |
|---|---|---|
| `tsconfig.sim.json`의 `lib: ["ES2023"]`, `types: []` | shared·data·sim에서 `window`, `document`, `performance`, `console`, `setTimeout` 사용 | `tsc -b` |
| Biome `noRestrictedImports` | shared·data·sim에서 `three`, `preact`, `@preact/*` import | `biome ci .` |
| 의존 방향 테스트 `tools/checks/architecture.test.ts` | 위 표에 없는 계층 간 import. import 문을 모아 표와 대조한다 | `vitest run` |
| 금지 식별자 검사(같은 테스트 파일) | shared·data·sim 소스의 `Math.random`, `Date`, `Intl`과 로캘 메서드, `globalThis`, `eval`, `Function`, 브라우저 전역과 타이머, 비동기(`Promise`, `async`, `import()`), `WeakRef`. 검사를 피해 가는 `///` 지시문, `@ts-` 주석, `declare`, `#private`, `accessor`도 막는다. `Date`처럼 ES 표준 타입에 든 것은 `lib`로 막을 수 없으므로 구문을 훑는다 | `vitest run` |

render·ui·audio가 sim에서 가져올 수 있는 타입은 이름이 `…View`인 것과 `PlayerMotion`뿐이다. 쓰기 가능한 `…Data`와 `…State`는 import에서 막힌다. TypeScript는 읽기 전용 값을 쓰기 가능한 타입에 넣는 것을 막지 않기 때문이다. app은 render의 `index.ts`만 실행 코드로 import하고, 타입은 `src/render` 어디서든 가져올 수 있다. `three`는 render만 import한다.

로그와 시간 측정이 필요한 sim 함수는 인자로 받는다(`trace?: (tag: string, value: number) => void`).

## 3. 디렉터리 구조

계층과 폴더 경계는 고정이고 파일 이름은 2026-12-29의 코드다. 시험(`*.test.ts`)은 적지 않았다.

```text
/
├─ index.html
├─ package.json  pnpm-workspace.yaml  pnpm-lock.yaml
├─ tsconfig.json  tsconfig.base.json  tsconfig.app.json  tsconfig.sim.json  tsconfig.node.json
├─ vite.config.ts  vitest.config.ts  biome.json
├─ docs/                      설계 문서
├─ public/licenses/           서체 LICENSE 사본
├─ src/
│  ├─ shared/                 ids.ts(ID의 유니온)  types.ts(Command, SimEvent)  constants.ts  math.ts  rng.ts  hash.ts
│  │                          growth.ts  growthIds.ts  growthLimits.ts(넓힌 성장의 타입, ID, 상한)  trade.ts(상점의 타입)  echo.ts(되울림과 벼린 단의 타입)
│  │                          stages.ts(스테이지의 ID, 저장 칸, 명령과 사건)  jobs  delve  street  quests  goals  spree
│  ├─ data/
│  │  ├─ 싸움: balance  player  heads  rules  loadout  skills  learnedSkills  effects  mediums  enemies  moths  bosses
│  │  │        greatBellows  bellTongue
│  │  ├─ 성장: levels  attributes  passives  affixes  items  gearExtra  uniques  drops  goods  reforge  chimes(방울)
│  │  ├─ 진행: stages(여섯의 차례)  packs  waves  places  journey(스테이지마다 할 일)  bellNotes  village  trade  echo
│  │  │        quests  goals  delve  endless  fieldEvents  street  sets
│  │  ├─ 화면과 소리: soundCues  colorAid  strings.ko
│  │  └─ world/               worldDef  valleyLayout  valleyTerrain  landStrips  structures  wayTrees  arena  villageFolk
│  │     │                    pond·forest·slag·ridge·outer·courtyard마다 …Places  …Packs  …Terrain. 스테이지가 가져다 쓴다
│  │     │                    street…  delvePieces: 계단 아래의 거리와 굴
│  │     └─ stages/           index(STAGE_MAPS, enterStage, stageHere, perStage)  here  stageMap(타입)  morePois
│  │                          스테이지마다 <이름>  …Places  …Pois  …Packs  …Terrain  …Village
│  ├─ sim/
│  │  ├─ sim.ts  replay.ts  state.ts  pools.ts  entities.ts  context.ts  view.ts  invariants.ts  ending.ts
│  │  ├─ systems/             6.4절의 순서표에 대응하는 파일들
│  │  ├─ combat/              damage  strike  swing  parry  heat  quench  boil  cold  flask  status  effects  tempers  marks
│  │  │                       skills  learnedSkills  skillShare  hook  stake  sparks  laneHits  fields  oil
│  │  │                       rattles(방울의 훅)  uniques(이름쇠의 효과)  goods(물건의 효과)
│  │  ├─ player/              build(규칙 값)  playerState  intent  motion  directions  roll  hurt
│  │  ├─ growth/              state  sheet  attributes  level  skillPoints  gains  loot  gear  bagWork  goodsWork  forge  travel
│  │  │                       growCommands  itemCommands  commands  growthView  tradeState  trade
│  │  ├─ pond/                run(회차)  use  gates  wedge  altar  pits  rewards  echo  view
│  │  ├─ echo/                tier  roster(무리)  commands  view  mastery(벼린 단)
│  │  ├─ ai/                  spawn  wake  threat  steer  flowField  attacks  hazards  projectiles  enemyState  moths
│  │  │                       foreman  foremanState  bossMoves  charMother  cauldronKeeper  greatBellows  bellowsYard  bellTongue  bellPlates
│  │  ├─ stage/               stage(깨기, 건너기, 옮길 저장)
│  │  ├─ street/  delve/  endless/  events/  quests/  goals/   거리, 굴, 바닥 없는 거푸집, 들판의 사건, 의뢰, 공적
│  │  ├─ arena/               world  waves  revive(전투 방)
│  │  ├─ world/               world  generate  land  ground  noise  geometry  shapes  shore  collide  spatialHash  walkable  walkGrid
│  │  │                       doors  packs  pits  place  progress  reach
│  │  └─ save/                schema  codec  growthCodec  tradeCodec  echoCodec  stageCodec  streetCodec  delveCodec
│  │                          questCodec  goalsCodec  migrate  catalog  trail  ending  randomSave  examples
│  ├─ render/                 내부 구조는 05
│  │  └─ build/               엔진을 import하지 않는 메시·구이 생성 함수(Worker와 공유)
│  ├─ ui/
│  │  ├─ 브리지: bridge(전투)  pondBridge(회차)  growthBridge(성장)
│  │  ├─ HUD: hud  hudDetail  pondHud  growthHud  bossHud  hints  notices  goals  goalRoute  guideLights  blocked
│  │  ├─ 화면: gameUi  menu  pondUi  loadout  rattleChoice  plateScreen  pondResult  pondResultScreens  openTabs  crash
│  │  ├─ tidy/                정비 화면의 틀과 탭, 재벼림, 물건 카드
│  │  ├─ map/                 도면, 안개, 기호, 작은 지도, stagePath(스테이지 길), 거리와 굴의 지도
│  │  ├─ stageText/  folk/     스테이지마다의 지점·할 일·비문의 글, 마을 사람의 말
│  │  ├─ settings/            설정, 밝기 보정, 빛 안내, 라이선스
│  │  ├─ ending/              엔딩과 의식의 도면
│  │  └─ *.css  *Strings.ko.ts
│  ├─ audio/                  audio  voices  mixer  soundscape(이어 도는 소리)  cueMap
│  │  └─ synth/               cues  bell  growCues  placeCues  dsp. 큐 → Float32Array 순수 함수
│  ├─ input/                  bindings.ts  input.ts
│  ├─ workers/                chunk.worker.ts  synth.worker.ts
│  └─ app/                    main.tsx  game.tsx  loop  session  pondGame  pondStage  worldStage  soundStage  tidy  options  settings
│                             autosave  storage  runNotes  endingFlow  loadout  m1Records  battle  scenarios  urlParams  debugApi
│                             drawGuard  perf  pickGround  cursor  passing(건널 때)  forestDress  slagRidgeDress  courtyardDress
│                             deepYardDress  sunkenDress
└─ tools/
   ├─ checks/                 architecture  dataCounts  worldRules  worldLeaks  worldMeasure  worldFixture  motionMeasure  soundMeasure
   │                          licenses  titleGlyphs  release
   │                          stageRules  stageWorld  stageSaves  스테이지의 시험(stages, stageGround, stageRun)과 규칙마다의 시험
   ├─ bots/                   교전: bot  chain  run  job  worker  pool  report
   │                          완주: pond  pondRun  storyRun  ending  stageSave  roads  roadRun  reach  stance  learned  courtyardSave
   │                          굴과 의뢰: delve  delveRun  deepRun  bountyRun  ringerRun
   │                          보스: yard*  keeper*  bellows*  tongue*
   ├─ bakeSunkenStreet.ts     가라앉은 거리의 배치를 구워 sunkenStreetBaked.ts로 적는다
   └─ browser/                run  launch  look  perf  flash  flashPond  flashPondRecord
```

테스트는 대상 파일 옆에 `*.test.ts`로 두고, 여러 계층을 보는 검사만 `tools/`에 둔다.

## 4. 메인 루프와 시간

### 4.1 프레임 순서

```text
frame(now):                                             // 초안
  elapsed = now - last;  last = now
  if elapsed > 250 ms:  autoPause('frameGap');  return   # 덮개로 가려 자리를 옮기는 동안과 그 뒤 1초는 멈추지 않는다
  input.collect()                                       // 이번 프레임의 입력을 명령으로
  if running:                                           // 메뉴·로딩·자동 일시 정지가 아닐 때
    acc = min(acc + elapsed × 60 / 1000, 5)             // 단위는 틱
    while acc >= 1:  sim.step(input.takeForTick());  acc -= 1
    alpha = acc
  else:
    sim.applyPaused([...ui.takeMenuCommands(), ...app.takeMenuCommands()])   // 틱을 올리지 않는다
  events = sim.drainEvents()
  audio.consume(events);  render.consume(events);  ui.publish(sim.view, events)
  render.draw(sim.view, alpha)
```

- 누적기의 상한은 5틱(83.3 ms `[계산]`)이다. 83.3 ms를 넘고 250 ms 이하인 프레임에서는 넘친 시간을 버린다. 게임이 잠깐 느려질 뿐 따라잡으려고 스텝을 몰아 돌리지 않는다.
- 120 Hz 화면에서는 sim이 돌지 않는 프레임이 생긴다. 누름 같은 순간 입력은 다음 틱까지 보관하고, 한 프레임에 여러 틱이 돌면 순간 입력은 첫 틱에만 싣는다. 이동과 조준은 모든 틱에 같은 값을 싣는다.
- `alpha`는 멈춘 동안 마지막 값을 유지한다. 일시 정지 순간에 화면이 튀지 않는다.

### 4.2 히트스톱, 슬로모, 정지

| 종류 | 구현 | 계속 흐르는 것 |
|---|---|---|
| 히트스톱 | 때린 쪽과 맞은 쪽 개체의 `freezeTicks`에 3·5·11틱(졸개만 쓸었으면 1·2틱)을 넣는다(`max(현재, 새 값)`). 0보다 크면 그 개체의 동작 시계와 이동만 건너뛰고 1 줄인다 | 틱, 끓음, 뜨임, 감쇠, 재사용, 다른 개체 |
| 슬로모(완벽 회피) | `slowmoLeft = 24`. 0보다 큰 동안 3틱에 1틱만 `worldTicks = true`다. 적·투사체·장판 시스템은 `worldTicks`일 때만 돈다. 24틱에 8번 진행한다 `[계산]` | 플레이어, 플레이어의 모든 타이머, 끓음 창, 재생성·담금통 타이머 |
| 일시 정지 | app이 `step`을 부르지 않는다. 틱 번호가 멈춘다 | 메뉴 명령, UI 애니메이션 |
| 로딩 | 일시 정지와 같다. 시작과 순간 이동에서만 쓴다 | render의 청크 준비 |

- 슬로모 동안 적은 3틱에 한 번만 움직인다. 그대로 보간하면 20 Hz로 끊겨 보이므로 render는 16.2절의 3틱 폭 보간을 쓴다.
- 슬로모 중에 완벽 회피가 다시 성립하면 `slowmoLeft`를 24로 되돌린다. 진행 위상(3틱 중 몇 번째인가)은 잇는다.
- 적에게 걸린 상태 이상의 남은 시간은 적의 시간이므로 `worldTicks`일 때만 준다.
- 어떤 계층도 시간에 배율을 곱하지 않는다. render 전용 연출은 rAF 시간(ms)을 쓴다.

### 4.3 자동 일시 정지 (T-36)

`blur`, `visibilitychange`(hidden), 전체 화면 해제, 프레임 간격 250 ms 초과 가운데 하나가 일어나면 다음을 이 순서로 한다.

1. `running = false`, 누적기 0
2. 누르고 있던 키·버튼 상태와 선입력을 비운다. 모으던 강공격은 `heavyCancel` 명령으로 취소한다(다음 틱에 처리된다)
3. `AudioContext`를 멈춘다(`suspend`)
4. 이미 sim을 멈추는 화면이 떠 있으면 그대로 두고, 아니면 일시 정지 화면을 연다

돌아오는 것은 항상 플레이어의 조작이다. 창이 다시 보인다고 저절로 이어지지 않는다.

**검사 도구의 예외.** 개발·검증용 빌드에서 `scenario`가 있으면 `blur`와 전체 화면 해제로 멈추지 않는다. 도구가 띄운 창은 포커스를 잃기 쉽기 때문이다. 성능 측정 중에 `hidden`이 되거나 프레임 간격이 250 ms를 넘으면 멈추지 않고, 그 측정을 무효로 적은 뒤 0이 아닌 종료 코드로 끝낸다.

## 5. 결정성

### 5.1 난수 스트림

| 스트림 | 시드 | 쓰는 곳 | 저장 |
|---|---|---|---|
| `world` | 빌드 상수 `WORLD_SEED` | 월드 생성. 청크와 용도마다 `hash(WORLD_SEED, 청크 번호, 용도)`로 새 스트림을 만들어 생성 순서에 기대지 않는다 | 안 함 |
| `loot` | `hash(회차 시드, 'loot')` | 드롭 여부, 등급, 접사, 재벼림 | 상태를 저장한다(저장 항목 12) |
| `ai` | `hash(회차 시드, 'ai', 플레이 틱)`. 불러올 때 새로 만든다 | 전투·AI 스트림: AI의 선택, 공격 사이 간격, **치명타 판정** | 안 함 |
| `fx` | 세션마다 임의 | 파티클, 카메라 흔들림, 소리 변주. render와 audio만 쓴다 | 안 함 |

- 생성기는 32비트 정수 상태 4개를 쓰는 xoshiro128**(Blackman·Vigna, CC0)이고 `shared/rng.ts`에 직접 구현했다. 해시는 MurmurHash3(Austin Appleby, 퍼블릭 도메인)를 옮긴 `shared/hash.ts`다. 출처와 라이선스는 파일 머리에 적었으나 원문과 대조하지는 않았다. 공개 전에 확인한다(R-04, [07](07-roadmap.md)).
- 스트림은 넷으로 고정한다. 치명타를 `ai`에 넣는 이유는 전리품 스트림이 전투 횟수에 따라 흔들리지 않게 하기 위해서다.
- 방울 시렁의 제시안은 스트림을 쓰지 않는다. `hash(회차 시드, 시렁 ID, 보유 방울 집합)`으로 매번 다시 계산한다. 보유 방울은 ID 순으로 정렬한 뒤 해시한다.

### 5.2 sim이 읽지 못하는 것

카메라 위치와 거리, 화면 크기와 화면비, 프레임 시간, 품질 프리셋, Worker의 도착 시점, 벽시계, 저장소, 로캘. 이 값에 기대는 규칙은 sim이 가진 대용물로 바꾼다: "화면 밖"은 고정 직사각형(10.5절), "활성 청크"는 플레이어 위치로 계산한 3×3이다.

받는 피해 −30% 같은 보조 옵션은 규칙을 바꾸므로 설정 저장소에서 직접 읽지 않고 `setAssist` 명령으로 sim에 넣는다. 그래야 기록에 남는다.

### 5.3 명령 기록과 재생

- 조준점은 `round(좌표 × 32)` 정수 둘로 싣는다. 양자화는 input이 한 번만 한다.
- 기록 형식: `{ build, save, seeds: { world, run }, startTick, endTick, entries: [{ tick, paused, cmd }] }`. `tick`은 명령을 넣기 직전의 틱 번호다. `paused: true`는 멈춘 채 처리한 메뉴 명령이고, 같은 번호의 틱 명령보다 먼저 적용한다. 같은 틱의 명령은 배열 순서대로 적용한다. `save`는 새 회차면 `null`이다.
- 개발 빌드는 최근 10분(36,000틱)의 명령을 남긴다. 앞이 잘린 기록(`startTick`이 0보다 크다)은 처음부터 재생할 수 없다. 결함을 보고할 때 이 기록을 파일로 내보낸다.
- `sim.hash()`는 sim 상태의 모든 값을 비트 그대로, 객체의 키와 배열의 길이까지 섞은 32비트 값이다. 평범한 객체와 배열, `STATE_CLASSES`에 등록한 클래스만 받고 그 밖의 것을 만나면 오류를 낸다. 재생 테스트는 600틱마다 해시를 비교해 처음 갈라진 구간을 찾는다.
- 보장 범위는 같은 빌드, 같은 JS 엔진이다. Node에서 만든 해시를 Safari와 비교하지 않는다.

### 5.4 순서에 기대는 코드의 규칙

- 풀은 번호 순서로 돈다. 빈 칸은 가장 작은 번호부터 채운다.
- 거리로 정렬할 때 같은 거리는 풀 번호로 가른다.
- 한 틱의 결과가 비동기 콜백에 기대지 않는다. sim에는 `Promise`가 없다.

## 6. sim 모델

### 6.1 공개 함수

```ts
// 초안. src/sim/sim.ts
createSim(opts: { runSeed: number; world: SimWorld; save?: SaveData; trace?: Trace }): Sim
sim.step(cmds: readonly Command[]): void              // 틱 1 진행
sim.applyPaused(cmds: readonly MenuCommand[]): void   // 틱을 올리지 않고 메뉴 명령만 처리
sim.view: SimView                                     // 읽기 전용(16절)
sim.drainEvents(): readonly SimEvent[]                // 마지막 호출 뒤에 쌓인 이벤트
sim.exportSave(): SaveData                            // 12절
sim.hash(): number                                    // 5.3절
```

저장할 수 있는 회차는 `SavingSim`이고 `exportSave`는 거기에만 있다. 전투 방의 sim에는 없다. 엔딩이 시작되면 `step`은 직전 값만 맞추고 `tickEnding`만 돌린다. 적, 끓음, 뜨임, 재사용은 멈춘다. `trace`는 매 틱의 상태를 읽기 전용으로 받고 불변식 검사가 쓴다. 명령을 기록하는 sim은 `src/sim/replay.ts`의 `createRecordedSim({ build, runSeed, world, maxTicks })`로 만들고, `playReplay(replay, world)`가 재생한다.

`SimWorld`(타입은 8.3절, 만드는 법은 9절)는 만든 뒤 바뀌지 않는다. 여러 sim이 함께 쓸 수 있어 봇이 월드를 한 번만 만든다.

### 6.2 상태 구조

```ts
// 초안. src/sim/state.ts
interface SimState {
  tick: number                 // 이 세션에서 흐른 틱
  playTicks: number            // 저장되는 누적 플레이 시간
  rng: { loot: RngState; ai: RngState }
  slowmoLeft: number; slowmoPhase: 0 | 1 | 2
  worldTickSpan: 1 | 3; worldTicks: boolean             // 세계 틱의 간격, 이 틱이 세계 틱인가
  player: PlayerState          // 위치, 동작, 열기, 끓음, 뜨임, 충전 수, 재사용
  build: BuildState            // 장비, 스킬, 문양, 방울, 레벨. RuleSet을 만드는 원천
  rules: RuleSet               // build에서 계산한 규칙 값(8.4절)
  enemies: Pool<Enemy>; moths: Pool<Moth>; projectiles: Pool<Projectile>
  fields: Pool<Field>; drops: Pool<Drop>
  hazards: Pool<Hazard>        // 진행 중인 예고. 적의 공격과 되울림이 함께 쓴다
  packs: PackState[]           // 생성점마다: 살아 있는 구성원, 비활성이 된 틱
  poi: PoiState[]              // 지금 스테이지의 POI마다: 발견, 완료, 종류별 진행
  progress: ProgressState      // 꺾은 도편수, 박은 쐐기, 울린 곁종
  tutorial: TutorialState; ending: EndingState
  tokens: { melee: number; shoot: number }
  safe: boolean                // 안전 상태. 매 틱 끝에 다시 계산한다
}
interface Hazard {
  attack: string               // 공격 ID. 되울림은 'elite.echoing'
  shape: Shape | null; x: number; z: number; facing: number
  ground: boolean              // 지면 예고인가. true면 그리고, 맞은 플레이어가 경직된다
  elapsed: number; total: number                       // 세계 틱
  damage: number; owner: EntityRef | null
}
```

**예고의 규칙.** 적의 공격은 `windup`에 들어갈 때 도형마다 `Hazard` 하나를 만든다. 숯덩이 3개면 3칸이다. `elapsed`는 세계 틱에만 늘고, 주인이 히트스톱 중이면 멈춘다. `total`에 닿으면 10단계에서 한 번 판정하고 지운다. 사격은 판정 대신 투사체를 쏜다. 주인의 공격이 끊기거나 주인의 생명이 0 이하가 되면 판정하지 않고 지운다. 되울림은 `owner: null`이라 적의 칸이 비워진 뒤에도 남는다.

위는 처음의 설계다. 지금의 `SimState`는 다음과 같이 다르다(정본은 `src/sim/state.ts`).

| 묶음 | 지금의 자리 |
|---|---|
| 늘 있는 것 | `tick` `playTicks` `rng` 슬로모와 세계 틱 `player` `enemies` `hazards` `fields` `projectiles` `tokens` `safe` `wave` |
| 월드에 들어가면 | `land?`(생성점, 문, 둑), `run?`(회차: 가방, 드롭, POI, 쐐기, 제단, 굴) |
| 넓힌 성장 | `run.growth`: `attributes` `ranks` `branches` `passives` `worn` `stash` `goods` `quick` `marks` `autoSalvage`. 저장하지 않는 `goodCooldown` `effects` `timers`도 여기 있다 |
| 처음 생길 때 | `boss?`, `moths?`, `ending?`, 플레이어의 `stake` `drain` `benched` `assist` |

`?`가 붙은 칸은 필요할 때만 생긴다. 그래서 연습장의 상태 해시는 새 시스템을 더해도 그대로다.

열기는 0.1 단위 정수(0~1,000)로 둔다. 생명과 피해는 실수(double) 그대로 두고 반올림하지 않는다. 화면에 보일 때만 올림한다.

### 6.3 개체 풀

풀은 시작할 때 최대 크기로 만든 객체 배열이다. 개체는 `{ alive, gen, … }`을 가지고, 참조는 `EntityRef = { index, gen }`이다. `gen`이 다르면 이미 사라진 개체다.

| 풀 | 크기 | 가득 찼을 때 |
|---|---|---|
| 적(보스와 나방 떼 포함) | 240 `[확정·2026-12-27 사용자 요청]`. 깨어난 적의 상한과 같다 | 새 무리를 깨우지 않는다 |
| 나방 한 마리 한 마리 | 128 `[가설·M3a]`. 떼의 개체 수는 [03](03-balance.md) | 떼의 개체 수를 줄여 깨운다 |
| 투사체 | 64. 쇠침꾼의 침과 불똥 뿌리기의 불똥이 함께 쓴다 `[가설·M3b]` | 쏘지 않는다. 개발 빌드에서는 오류로 본다 |
| 장판 | 64 `[가설·M1]`. 쌍메로 끓음 중 약공격마다 불고랑을 남기면 공격 속도 +45%(주기 12틱)에서 15줄이 동시에 있다 `[계산: 180 ÷ round(18 ÷ 1.45)]` | 가장 오래된 내 불고랑을 끝낸다. 개발 빌드에서는 경고한다 |
| 예고(`hazards`) | 32 `[가설·M2]` | 그 공격을 시작하지 않는다. 되울림이면 가장 오래된 되울림을 지운다. 개발 빌드에서는 오류로 본다 |
| 드롭 | 160 `[가설]` | 등급이 가장 낮은 것 가운데 가장 오래된 것을 지운다. 새것이 그보다 낮으면 놓지 않는다. 방울·쐐기는 드롭이 아니라 곧바로 지급하므로 사라지지 않는다 |
| 상호작용물 | POI 정의에서 고정 길이로 만든다 | 해당 없음 |

render가 그리는 장판은 32칸이다. sim이 더 많이 가진 경우의 그림 처리는 [05](05-rendering-design.md)가 정한다. 판정은 sim의 풀을 따른다.

### 6.4 한 틱의 시스템 순서

`step`은 먼저 모든 개체의 현재 위치·각도를 직전 값으로 복사하고(보간용), 아래를 순서대로 부른다. "세계 틱"은 슬로모 중 3틱에 1틱만 도는 단계다.

| # | 시스템 | 하는 일 | 세계 틱 |
|---|---|---|---|
| 1 | `applyCommands` | 이 틱의 명령을 읽어 이동 방향, 조준점, 선입력 칸을 갱신한다 | |
| 2 | `advanceClocks` | 틱 번호, 재사용(내려 둔 스킬 포함), 구르기 충전, 못물병 충전 잠금, 슬로모 위상. `worldTicks`를 정한다. 이어 뜨임(`tickTempers`)과 플레이어의 상태 이상·물건의 효과(`tickEffects`)를 1틱 줄인다. 이 둘은 플레이어의 시간이라 슬로모에 느려지지 않는다 | |
| 3 | `updatePacks` | 활성 청크 계산, 무리 깨우기·재우기·재생성 판정, 보스 터 드나듦 | |
| 4 | `updateFlowField` | 틱이 15의 배수이거나 막힘이 바뀌었으면 흐름장을 다시 만든다 | |
| 5 | `thinkEnemies` | 감지, 상태 전이, 공격 토큰, 목표 속도 | 예 |
| 6 | `actPlayer` | 플레이어 동작 상태 기계를 1틱 진행하고 선입력을 꺼낸다 | |
| 7 | `moveAll` | 플레이어 → 적 → 나방 → 투사체 순으로 옮기고 충돌을 푼다. 둑의 감속과 강제 이동 포함 | 적·투사체만 |
| 8 | `resolvePlayerHits` | 날아가는 불똥(세계 틱), 스킬, 휘두름의 차례로 판정한다. 달굼 사물 타격. 직접 타격 열기와 처치 열기를 여기서 바로 더한다. 달군 형의 비용은 스킬을 시작한 틱의 이 단계에서 어떤 획득보다 먼저 뺀다. 타격에 딸린 효과(외피 무시, 불고랑, 쇠문과 쐐기의 조건)는 그 타격의 열기를 더하기 전의 열색으로 판정한다 | |
| 9 | `resolveQuench` | 꽂는 틱이면 담금을 판정한다(11.4절). 6단계에서 시작한 못물병과 재바람 주머니의 열기 변화도 여기서 적용한다 | |
| 10 | `resolveEnemyHits` | `hazards`의 진행과 다 찬 예고의 판정, 투사체의 판정, 완벽 회피 | 예 |
| 11 | `tickFieldsAndStatus` | 장판 피해, 적의 상태 이상과 금 감, 되울림 말뚝의 울림 | 예 |
| 12 | `updateHeat` | 보스의 그로기와 막의 정리, 식힘 효과와 시간 감쇠, 끓음 창의 시간(11.3절, 11.5절). 종의 열기가 다 차서 엔딩을 여는 것도 여기다 | |
| 13 | `settleDeaths` | 생명이 다한 종의 혀는 여기서 막을 넘긴다. 처치 보상, 드롭, 경험치와 레벨, 죽음 훅. 파도와 굴의 적은 `spentSpawns`에 없는 자리만 보상을 주고 그 자리를 적는다. 보스전에 나오는 적은 보상이 없다([01의 14.9절](01-game-design.md#149-이동과-재생성)) | |
| 14 | `updateWorld` | 줍기, POI 발견과 완료, 지도의 자취(등잔 기름이면 16 m 안의 칸), 물건의 재사용, 쇠문과 쐐기의 식음, 파도와 굴, 담금통 타이머, 가르침 힌트, 주기 저장 | |
| 15 | `finishTick` | 플레이어 사망과 쓰러진 수, 안전 상태, 담금·상호작용의 표식, 저장 요청 이벤트 | |

이 순서가 정하는 동시 상황은 다음과 같다.

| 같은 틱에 일어난 일 | 결과 |
|---|---|
| 내 타격으로 적이 죽고, 그 적의 예고도 다 찼다 | 적의 공격은 나가지 않는다(8이 10보다 먼저) |
| F가 접수됐고, 끓음 창의 마지막 틱이다 | 완전 담금이다. 접수(6)가 창의 시간(12)보다 먼저이고, 담금 동작 중에는 창이 멈춘다 |
| 약공격으로 열기가 100에 닿았고, 식힘 효과 안이다 | 창이 열리고 이 틱부터 감소를 무시한다(8이 12보다 먼저) |
| 담금을 꽂았고, 치명적인 공격을 맞는다 | 담금 동작 중에는 무적이라 맞지 않는다 |
| 같은 대상이 처형 문턱과 외피판을 함께 가졌다 | 처형하지 않고 판을 깬다(11.4절) |

달군 형은 비용이 스킬의 열기보다 먼저다. 단위 테스트로 열기 69에서 쓴 풀무 숨이 69 − 10 + 30 = 89로 끝나고 끓음이 열리지 않는 것을 둔다 `[계산]`.

히트스톱과 새로 생긴 장판은 다음 틱부터 효력이 있다.

막을 넘기는 자리를 13단계 한 곳으로 모으면서, 종의 혀와의 싸움이 든 옛 명령 기록은 새 코드에서 해시가 다를 수 있다. 같은 코드 안에서는 결정적이다.

## 7. 명령과 이벤트

### 7.1 명령

명령은 sim을 바꾸는 유일한 길이다. sim이 조건을 다시 검사하고, 거절하면 `commandRejected`나 `useDenied`를 낸다. UI가 버튼을 막았다는 사실에 기대지 않는다. 정본은 `src/shared/types.ts`, `src/shared/growth.ts`, `src/shared/trade.ts`다.

| 명령 | 내용 | 만드는 곳 | 받는 때 |
|---|---|---|---|
| `move` | `dir: 0~8`(0은 멈춤, 1~8은 화면 위(W)에서 시계 방향). 다음 `move`가 올 때까지 이어진다 | input | 매 틱 |
| `aim` | `x, z`: 1/32 m 정수. 다음 `aim`이 올 때까지 이어진다 | input | 매 틱 |
| `light` | `down: boolean` | input | 틱 |
| `heavy` | `phase: 'press' \| 'release'` | input | 틱 |
| `heavyCancel` | 모으기 취소(창 전환, 메뉴 열기) | app | 틱 |
| `roll` · `flask` | — | input | 틱 |
| `use` | F. 담금이 우선이고 아니면 상호작용 | input | 틱 |
| `skill` | `slot: 0 \| 1 \| 2 \| 3`. 넷째 칸은 쐐기 하나를 박은 뒤부터 | input | 틱 |
| `useQuick` | 빠른 칸 0~3의 물건을 쓴다 | input | 틱 |
| `equip` · `salvage` | 가방 칸 번호 | ui | 정지 중, 감지한 적이 12 m 안에 없을 때(3초 조건은 보지 않는다) |
| `setAutoSalvage` | `upTo`: `null \| 'blackIron' \| 'redCopper' \| 'brass'`. 줍자마자 분해하는 가장 높은 등급 | ui | 정지 중. 적이 가까워도 된다. 저장을 부르지 않고 다음 저장에 실린다 |
| `unequip` `moveItem` `lockItem` `sortBag` `salvageMany` | 끼운 것 벗기, 가방과 보관함 사이 옮기기, 잠그기, 정리, 여럿 분해 | ui | 정지 중. 보관함은 울린 곁종이나 보관지기 곁에서만. 잠근 것은 분해하지 않는다 |
| `equipSkill` · `unequipSkill` | 칸, 스킬 ID | ui | 정지 중, 감지한 적이 12 m 안에 없고 쓰러지지 않았을 때. 곁종에서 멀어도 된다. 다른 칸에 있던 스킬이면 맞바꾼다. 남은 재사용은 스킬을 따라가고 내려 둔 동안에도 준다 |
| `spendAttribute` `spendSuggested` `resetAttributes` | 능력치 점수 쓰기, 추천대로 쓰기, 되돌리기 | ui | 정지 중. 되돌리기는 울린 곁종 곁에서만 |
| `rankSkill` `chooseBranch` `rankPassive` `resetSkills` | 스킬 단계, 갈래, 지속 효과, 되돌리기 | ui | 위와 같다 |
| `changeJob` | 직업 ID. 거절은 `invalid` `boss` `foe` `notAtBell` | ui | 정지 중, 울린 곁종 곁. 거저다 `[확정·2026-12-27 사용자 요청]` |
| `startEcho` | `tier`: 되울림의 단계 1~10. 거절은 `invalid` `unavailable`(엔딩 전, 열지 않은 단계) `boss` `foe` `notAtBell` | ui | 정지 중. 처음 한 번은 어디서나, 그 뒤로는 울린 곁종 곁 `[확정·2026-12-27 사용자 요청]` |
| `spendMastery` · `resetMastery` | 벼린 단의 갈래와 점수, 모두 되돌리기 | ui | 정지 중, 감지한 적이 12 m 안에 없을 때 `[확정·2026-12-27 사용자 요청]` |
| `engrave` | 문양 ID. 비어 있는 짝은 어디서나 고르고, 다시 고르기는 울린 곁종 곁에서만 | ui | 정지 중 |
| `wearRattle` | 고리 번호, 방울 ID 또는 빈 고리 | ui | 정지 중, 울린 곁종이나 대장장이 곁 |
| `reforge` · `raiseTier` · `craftGood` | 접사 다시 굴리기, 등급 올리기, 물건 만들기 | ui | 정지 중, 울린 곁종이나 대장장이 곁에서. 앞의 둘은 못골을 깬 뒤(`isPastPond`) |
| `buyGear` · `buyBundle` | 진열의 번호, 꾸러미의 부위 | ui | 정지 중, 감지한 적이 12 m 안에 없을 때. 대장장이 곁, 보따리장수 곁 `[확정·2026-12-27 사용자 요청]` |
| `buyGood` | 물건이나 재료의 ID와 수 | ui | 위와 같고 잡화상 곁 |
| `sellItems` · `buyBack` | 가방 칸 번호들, 되살 것의 번호(방금 판 것이 0) | ui | 위와 같고 상점 셋 가운데 하나의 곁. 잠근 것과 빈칸은 건너뛴다 |
| `useGood` · `setQuick` | 가진 물건 쓰기, 빠른 칸에 놓기 | ui | 정지 중 |
| `placeMark` · `removeMark` | 지도에 표식을 놓고 지우기 | ui | 정지 중 |
| `takeRattle` | 시렁 ID, 방울 ID | ui | 정지 중, 선택 화면. 시렁에 F가 닿는 자리이고 감지한 적이 없을 때 |
| `chooseHead` | 메머리 계열 | ui | 연습장에서만 |
| `travel` | 울린 곁종의 POI ID | ui | 정지 중, 안전 상태(`travelLock`: `foe` `calm` `altar` `boss`). 다른 스테이지의 종이면 `goStage`로 넘어간다. 물건 "돌아가는 끈"은 마지막 곁종으로 데려간다 |
| `goStage` | `to`: 스테이지 ID, `bell?`: 도착할 울린 종. 거절은 `invalid` `unavailable`(아직 열리지 않음) `foe` | ui | `travel`과 같다. 종이 없으면 그 마을의 울린 종, 그것도 없으면 어귀 |
| `revive` | — | ui | 정지 중, 사망 뒤 |
| `endingInput` | `step: 'quench' \| 'strike'` | input | 엔딩 단계 |
| `setAssist` | 보조 옵션 켬/끔 | app | 정지 중. 시작할 때와 설정을 바꿀 때 |
| `debug` | `teleport` `spawn`(정예 수식 포함) `heat` `health` `kill` `waves` `gate` `soot` `ring` `bell` `slay` | 디버그 API | 개발 빌드와 검증용 빌드 |

`revive`와 `setAssist`는 `MenuCommand`이며 멈춘 동안 `applyPaused`로 받는다. `endingInput`, `skill`, `useQuick`은 `step`으로만 받는다. 멈춘 메뉴에서 낸 명령도 `applyCommands`와 같은 함수가 처리한다.

거절의 까닭(`RejectReason`)은 `invalid` `unknown` `unavailable` `points`(점수 부족) `cap`(상한) `level` `materials` `locked` `full` `notAtBell` `foe` `boss`다. `boss`는 스킬을 바꿔 들 수 없는 때(보스전이거나 감지한 적이 가까움)다. 옛 명령(`equip` `salvage` `wearRattle` 등)은 적이 가까우면 `foe`가 아니라 `unavailable`로 답한다. 정리, 잠그기, 빠른 칸, 표식은 저장을 부르지 않고 다음 저장에 함께 실린다.

### 7.2 이벤트

이벤트는 "무슨 일이 있었는지"만 적고 그림이나 소리를 지시하지 않는다. 모든 이벤트는 `tick`을 가지고, 위치가 있는 사건은 `x, z`를 가진다. 만드는 곳은 모두 sim이고 표의 시스템 번호는 6.4절의 것이다.

| 이벤트 | 주요 내용 | 시스템 | 받는 곳 |
|---|---|---|---|
| `swingStarted` | 종류(약·강), 연타 번호, 메머리 계열 | 6 | render, audio |
| `hitLanded` | 대상, 종류, 연타 번호, 피해, 치명 여부 | 8 | render, audio, ui(피해 숫자) |
| `hitBlocked` · `shieldBroken` | 대상 | 8 | render, audio |
| `heatBandChanged` | 이전·새 열색 | 8, 9, 12 | render, audio |
| `boilOpened` · `boilHeld` · `boilResumed` · `boilEnded` | 끝난 까닭: 담금, 헛김, 고른 끓음, 식음, 못물병, 재바람 | 8, 9, 12 | render, audio, ui |
| `quenchStarted` · `quenchCancelled` | 대상 | 6 | render, audio |
| `quenched` | 대상, 담금 단계, 완전 담금 여부, 처형 여부, 깨진 판 수, 폭발 반경, 매질 | 9 | render, audio, ui |
| `platesRestored` · `groggyStarted` | 대상 | 11 | render, audio |
| `temperGained` · `temperEnded` | 종류, 단계 | 2, 9 | ui, audio |
| `useDenied` | 까닭: 열기 부족, 잠김(원인이 된 적. 없으면 빈 값). 대상이 아예 없으면 내지 않는다 | 6 | ui, audio |
| `rolled` · `perfectDodge` | — | 6, 10 | render, audio |
| `playerHurt` · `playerDied` · `revived` | 피해, 방향 | 10, 15 | render, audio, ui |
| `flaskUsed` · `flaskCharged` | 남은 회분 | 6, 9, 14 | ui, audio |
| `skillUsed` | 스킬, 달군 형 여부 | 6 | render, audio |
| `parried` | 받아친 대상 | 10 | render, audio |
| `telegraphStarted` · `telegraphCancelled` | 공격 ID, 도형, 총 틱 | 5~13 | render, audio |
| `shotReady` | 사격 준비 중인 적 | 5 | ui(화면 가장자리 표시), audio |
| `projectileFired` · `projectileEnded` | — | 5, 10 | render, audio |
| `enemyWoke` · `enemyDied` | 적 ID, 매질, 죽인 수단 | 3, 13 | render, audio |
| `mothTouched` | 나방 번호 | 7 | render, audio |
| `fieldStarted` · `fieldEnded` | 장판 종류, 주인 | 8~13 | render, audio |
| `lootDropped` · `lootTaken` · `bagFull` · `scrapGained` | 등급, 개수 | 13, 14 | render, ui, audio |
| `levelUp` | 레벨 | 13 | ui, audio |
| `skillGained` · `rattleGained` | ID, 바로 장착됐는지 | 14 | ui, audio |
| `bellRung` | 곁종 POI, 구역 | 14 | render(점등 파동), audio, ui |
| `wedgeTaken` · `wedgeSeated` · `wedgeStruck` · `wedgeDriven` | 도편수, 받침의 순번, 번진 열과 강공격 여부, 새 그을음 단 | 6, 8, 13 | render, audio, ui |
| `gateOpened` | 식은 쇠문, 쐐기문, 터의 문, 나가는 문 | 8, 14 | render, audio |
| `gateStruck` | 쇠문을 쳤다. 문, 번진 열, 강공격 여부 | 8 | render, audio |
| `rackOpened` · `bellServiceOpened` | 시렁, 이미 울린 곁종에서 F를 눌렀다 | 14 | app(화면) |
| `stageCleared` | 스테이지를 깼다. 그 스테이지와 다음(마지막이면 null). 못골은 `pondFinished`도 함께 난다 | 8, 13 | app(깬 화면), audio, ui |
| `stageLeft` | 다른 스테이지로 떠난다. 떠나는 곳과 가는 곳 | 1 | app(저장하고 새 지도를 연다) |
| `pondFinished` | 못골을 깼다 | 13 | app, audio |
| `forestFinished` | 숯어미의 쐐기를 박았다. 몇 번째든 난다 | 8 | app |
| `regionFinished` | 쐐기를 박았다. 도편수와 몇 번째 쐐기인지 | 8 | app, ui |
| `allWedgesDriven` | 셋째 쐐기를 박았다 | 8 | app, audio |
| `poiFound` · `poiDone` | POI ID | 14 | ui, audio |
| `waveStarted` · `waveCleared` | 파도 번호 | 14 | ui, audio |
| `vatUsed` | 담금통, 매질 | 14 | render, audio, ui |
| `bossFightStarted` · `bossReset` · `bossSlain` | 보스, 터, 레벨 | 3, 13 | app, render, audio, ui |
| `bossPhase` · `bossGroggy` · `bossPlatesRestored` | 보스, 막, 그로기의 틱, 판 수 | 5, 9, 11 | render, audio, ui |
| `ashWindRising` · `ashWindBlown` · `heatBlownOut` | 들이쉬는 틱, 담금 때문에 미뤘는지, 꺼진 열기 | 5 | render, audio, ui |
| `attackCut` | 재바람 주머니로 끊은 적, 쓴 열기 | 6 | render, audio |
| `mothKilled` | 나방 번호, 수단 | 7, 8 | render, audio, ui |
| `hintShown` · `hintHidden` | 힌트 ID | 14 | ui |
| `commandRejected` | 명령, 까닭(`invalid` 값이 틀림, `unknown` 모르는 명령) | 1 | ui |
| `saveRequested` | 까닭(`SaveReason`): `gate` `bell` `level` `skill` `rattle` `gear` `salvage` `chest` `foreman` `wedge` `plate` `bossFight` `periodic` `echo` `stage` | 9~15 | app |
| `endingStep` | 단계: `quench`(입력 기다림) → `quenching` 180틱 → `strike`(입력 기다림) → `striking` 90틱 → `cracking` 240틱 → `done`. 울린 곁종 | 12, 엔딩 틱 | app, render, audio, ui |
| `echoStarted` · `echoCleared` | 되울림의 단계를 시작함, 종의 혀를 꺾음. 새로 열린 단계(없으면 null), 걸린 틱, 처치, 얻은 이름쇠. 같은 틱에 `bossSlain`이 먼저 난다 `[확정·2026-12-27 사용자 요청]` | 1, 12 | app, render, audio, ui |
| `echoSitePaid` · `masteryGained` | 이미 얻은 스킬이나 방울을 갈음함, 벼린 단이 오름(점수인지 쇳조각인지) | 13, 14 | ui, audio |
| `jobChanged` | 직업을 바꿈. 직업과 자리 `[확정·2026-12-27 사용자 요청]` | — | render, audio, ui |
| `skillStruck` · `skillGained` · `skillLearned` · `skillRanked` | 스킬의 타격, 얻음, 레벨로 배움, 단계 | 8, 13, 1 | render, audio, ui |
| `attackStruck` · `fizzleBurst` | 적의 공격이 판정된 순간, 헛김의 폭발 | 10, 12 | render, audio |
| `oilLit` · `anvilStruck` | 솥지기의 기름에 불이 붙음, 큰풀무의 모루를 침 | 8, 11 | render, audio |
| `coldBlastStarted` · `coldBlastEnded` · `coolDrainStarted` | 찬바람, 식힘에 들어섬(바람 구간, 찬바람, 식힘 정예) | 5, 12 | render, audio, ui |
| `pendulumSwung` · `bellPlateStruck` · `bellPlateFilled` · `bellPlateCooled` · `bellWaveCalled` | 종의 혀의 진자, 종판, 파도 | 5, 8, 14 | render, audio, ui |
| `altarStarted` · `altarReset` · `altarCleared` · `pitCleared` | 제단과 굴 | 14 | app, ui, audio |
| `chestOpened` · `plateRead` | 상자, 비문 | 6 | render, app, audio |
| `effectStarted` · `effectEnded` · `foeMarked` | 플레이어의 상태와 효과, 적의 금 감 | 2, 8, 10 | render, ui, audio |
| `goodGained` · `goodUsed` · `goodDenied` | 물건 | 1, 13, 14 | ui, audio |
| `gearWorn` · `engraved` · `itemReforged` · `tierRaised` · `uniqueFired` | 끼움, 문양, 재벼림, 등급 올림, 이름쇠의 효과 | 1, 8 | render, ui, audio |
| `npcMet` | 마을 사람에게 F를 썼다. 그 사람 | 14 | app(화면) |
| `itemBought` · `goodBought` · `itemsSold` | 사고팔았다. 등급이나 물건, 쇳조각 | 1 | ui, audio |
| `travelled` | 곁종으로 옮겨 감. 지도인지 끈인지 | 1, 6 | app, render |

이벤트 배열은 프레임마다 재사용한다. 받는 쪽은 참조를 보관하지 않고 필요한 값을 복사한다.

## 8. ID 규칙과 데이터 스키마

### 8.1 ID 규칙

| 규칙 | 내용 |
|---|---|
| 형식 | `종류.id`, 각각 camelCase. 예: `enemy.shambler`, `rattle.emberIron` |
| 이름 | 뜻풀이 영어로 짓는다. 한국어 이름과의 대응표는 [02](02-world-and-content.md)의 용어집이 정본이다 |
| 접두어 | `region` `enemy` `boss` `elite` `head` `slot` `skill` `engraving` `rattle` `affix` `status` `poi` `district` `bank` `cue` `hint` `attack` `wave` `pack` `screen` `prop` `ui` `stage` `gate` `npc` `goal` |
| 값 목록 | 접두어 없이 쓰는 것: 열색 `black` `red` `yellow` `white`, 매질 `water` `oil` `ash`, 뜨임 `hard` `tough` `keen`, 등급 `blackIron` `redCopper` `brass` `silver`, 장판 `fireFurrow` `firePool` `ashCloud` `wetPatch` `oilPatch` |
| 바꾸기 | 저장에 들어가는 ID를 바꾸면 저장 스키마 버전을 올리고 마이그레이션을 쓴다 |
| 화면 표시 | ID를 화면에 쓰지 않는다. 문자열은 `strings.ko.ts`에서 `이름.<ID>`로 찾는다 |
| 생성점 번호 | `청크 번호 × 64 + 청크 안 순번`. **스테이지 안에서만** 뜻이 있다. 저장의 `deadElites`에 들어가므로 배치를 바꿔 번호가 달라지면 어떻게 이을지 정해야 한다. 스테이지로 나눌 때는 버전을 올리지 않고, `stage` 칸이 없는 저장의 것을 버렸다 |

### 8.2 ID 타입과 콘텐츠 타입 (초안)

ID 타입은 `src/shared/ids.ts`, 넓힌 성장의 ID는 `src/shared/growthIds.ts`에 있다. 아래 조각은 처음의 설계이고 정본은 코드다. 그 뒤에 더해진 것: 스킬 6종(메몰이, 못박기, 쇳물 던지기, 담금물 끼얹기, 불씨 두르기, 덧뜨임), 등급 둘(`quenchSteel` 담금강, `named` 이름쇠), 부위 다섯(`EXTRA_SLOT_IDS`), 능력치 5, 지속 효과 6, 이름쇠 37, 보스 셋(`boss.millWheel` `boss.oldRinger` `boss.anvilBack`), 새 적 서른하나, 쓰는 물건 8과 재료 5, 플레이어의 상태 이상 5.

```ts
// src/shared/ids.ts
type RegionId = 'region.pondVillage' | 'region.charWood' | 'region.slagFlat' | 'region.coldRidge' | 'region.sunkenStreet' | 'region.greatFoundry'
type EnemyId  = 'enemy.shambler' | 'enemy.lidbearer' | 'enemy.lunger' | 'enemy.needler' | 'enemy.sootMoths' | 'enemy.lump'
type BossId   = 'boss.charMother' | 'boss.cauldronKeeper' | 'boss.greatBellows' | 'boss.bellTongue'
type ForemanId = Exclude<BossId, 'boss.bellTongue'>
type EliteId  = 'elite.chilling' | 'elite.echoing' | 'elite.plated' | 'elite.pulling'
type HeadId   = 'head.broad' | 'head.pick' | 'head.twin'
type SlotId   = 'slot.head' | 'slot.apron' | 'slot.tongGloves'
type SkillId  = 'skill.ringIron' | 'skill.bellowsBreath' | 'skill.sparkCast' | 'skill.anvilStance' | 'skill.runnerHook' | 'skill.echoStake'
type EngravingId =
  | 'engraving.afterglow' | 'engraving.strongFire' | 'engraving.deepQuench' | 'engraving.wideQuench'
  | 'engraving.longTemper' | 'engraving.layeredTemper' | 'engraving.longBoil' | 'engraving.evenBoil'
  | 'engraving.whiteMastery' | 'engraving.redMastery'
type RattleId =
  | 'rattle.emberIron' | 'rattle.counterRing' | 'rattle.downbeat' | 'rattle.firstCry' | 'rattle.twiceQuench' | 'rattle.farChain'
  | 'rattle.spreadingTemper' | 'rattle.reverseQuench' | 'rattle.oldTemperStone'
  | 'rattle.ashWindPouch' | 'rattle.boilingLug' | 'rattle.bellowsLung'
type AffixId =
  | 'affix.damage' | 'affix.attackSpeed' | 'affix.health' | 'affix.armor' | 'affix.crit'
  | 'affix.moveSpeed' | 'affix.healOnKill' | 'affix.scrapGain'
  | 'affix.heavyHeat' | 'affix.fieldDuration'
type StatusId = 'status.stagger' | 'status.groggy' | 'status.stun' | 'status.slow' | 'status.burning' | 'status.wet' | 'status.displaced' | 'status.lured'
type Medium = 'water' | 'oil' | 'ash'
type HeatBand = 'black' | 'red' | 'yellow' | 'white'
type Tier = 'blackIron' | 'redCopper' | 'brass' | 'silver'
type FieldKind = 'fireFurrow' | 'firePool' | 'ashCloud' | 'wetPatch' | 'oilPatch'
```

```ts
// src/data/*. 값은 02와 03의 표를 옮긴다
type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'sector'; radius: number; degrees: number }
  | { kind: 'lane'; length: number; width: number }

interface AttackDef {
  id: string; motion: string
  shape: Shape | null                 // null은 터 전체(재바람). 예고를 그리지 않는다
  windupTicks: number                 // 예고. 강한 공격은 36 이상
  strikeTicks: number; recoverTicks: number
  restTicks: number                   // 쉼. 다음 공격을 시작하기까지의 최소 틱
  groundTelegraph: boolean            // true인 공격만 지면에 그리고 플레이어를 경직시킨다
  forward: number                     // 도형 중심의 앞쪽 거리 m. 뚜껑 내려찍기 1.4
  shapeCount?: number                 // 도형의 수. 숯덩이 3. 자리는 brain이 정한다
  travel?: { distance: number; ticks: number }         // 판정 뒤의 이동. 돌진 7 m, 12틱
  knockback: number                   // 밀침 m. 없으면 0
  pick: { min: number; max: number; weight: number }   // 고르는 거리 m(적의 몸 가장자리에서 플레이어 중심까지)와 비중. 범위 안인 공격끼리만 견준다. 값은 02의 9.2절
  damageMul: number                   // 적의 기본 피해에 곱하는 계수
  token: 'melee' | 'shoot' | 'none'
  projectile?: { count: number; gapTicks: number; speed: number; radius: number }
  canBeCut: boolean                   // 재바람 주머니가 끊을 수 있는가
}

interface EnemyDef {
  id: EnemyId; radius: number; speed: number
  healthMul: number; damageMul: number; xp: number; scrap: number   // 기준 적에 대한 배수
  attacks: AttackDef[]; brain: string                               // 행동 함수 이름
  plates: 0 | 3; frontShield: boolean; quenchable: boolean
  immune: StatusId[]; tokenFree: boolean
  staggerTicks: { light: number; heavy: number }                    // 0이면 그 타격에 경직되지 않는다
  turnDegPerSec: number                                             // 뚜껑지기 120
  heatOnTouch?: number; heatOnKill?: number                         // 나방: -30, +20
}

interface BossDef extends Omit<EnemyDef, 'id' | 'brain'> {
  id: BossId; medium: Medium; yard: PoiId; groggyTicks: number      // 300
  phases: { brain: string; until: 'health' | 'platesOff' | 'bellHeat'; value: number }[]
}

interface EliteModDef { id: EliteId; allow: EnemyId[]; hook: string; params: Record<string, number> }

interface SkillDef {
  id: SkillId; cooldownTicks: number; damageMul: number
  shape: Shape | null                 // 모루 서기는 도형이 없다
  range: number                       // 커서 쪽으로 놓는 거리 m. 말뚝 6, 나머지 0
  windup: number; strike: number; recover: number      // 틱. 값은 02의 11절. 모루 서기는 strike 24틱 내내 받는다
  heatGain: number                    // 풀무 숨 300, 모루 서기 성공 250
  action: string; heated: { action: string; params: Record<string, number> }
  source: PoiId
}

interface HeadDef {                   // 메머리 3계열
  id: HeadId; critChance: number      // 뾰족메 0.10, 나머지 0.05
  light: { arcDegrees: number; reach: number }[]       // 길이 3. 3타째만 다르다
  windup: number; strike: number; recover: number      // 약공격의 틱. 합이 주기다
  lightMul: number; lightHeat: number                  // 열기는 0.1 단위
  heavy: HeavyDef                     // 세 계열이 같은 상수를 가리킨다
}
interface HeavyDef { shape: Shape; charge: number; strike: number; recover: number; mul: number }   // 띠 4.2 × 2.6, 30·6·18틱

interface AffixDef {
  id: AffixId; rule: boolean          // true면 규칙형: 가장 큰 값 하나만
  slots: SlotId[]; range: (itemLevel: number) => [min: number, max: number]
}

interface Item {
  slot: SlotId; head?: HeadId; tier: Exclude<Tier, 'silver'>
  itemLevel: number; affixes: { id: AffixId; value: number }[]        // 길이 0, 1, 2
}

interface EngravingDef { id: EngravingId; level: 3 | 5 | 7 | 9 | 11; side: 'a' | 'b' }
interface RattleDef { id: RattleId; group: 'heat' | 'quench' | 'temper' | 'foreman'; from: 'rack' | ForemanId }
```

데이터 표에는 효과의 뜻을 적지 않는다. 문양·방울·규칙형 접사·정예 수식의 효과는 8.4절의 훅 이름과 코드가 정본이고, 사람이 읽는 문장은 문자열 표에 있다(P-05, [07](07-roadmap.md)).

### 8.3 월드 타입 (초안)

`PoiId`, `DistrictId`, `BankId`는 `src/shared/ids.ts`, `SimWorld`와 `Collider`는 `src/sim/world/world.ts`에 있다. 아래는 필드의 뜻이고 정확한 타입의 정본은 코드다. 게임에 넣는 배치는 스테이지마다 하나이고 `src/data/world/stages/index.ts`의 `STAGE_MAPS`에 모인다. 여섯을 통틀어 POI는 104곳이다. 검증기의 시험용 배치는 `tools/checks/worldFixture.ts`에 있다.

| 타입 | 자리 | 내용 |
|---|---|---|
| `StageMap` | `src/data/world/stages/stageMap.ts` | 스테이지 하나: `layout`(`WorldLayout`), `terrains`, `village`(종, 자리, 사람, 의뢰판, 길), `exit`(다음 땅으로 나가는 자리. 마지막은 null), `ways`(화살표만 읽는 오솔길) |
| `WorldDef` | `src/data/world/worldDef.ts` | 틀: `size`(1,024 m), `edgeBand`(30 m), `start`. 전투 방은 이것만 쓴다 |
| `WorldLayout` | 같은 파일, `WorldDef`를 넓힌다 | 손으로 정한 배치. `cornerCut`(산비탈인 모서리), `regions` 1, `roads`, `pois`, `templates`, `gates`, `banks`, `barriers`(절벽·깊은 물·담장의 띠와 틈), `districts`, `courtyard`(대주조당 말고는 null), `heatables`(식은 쇠문은 `gates`에 있다), `windZones`, `quietZones`(무리를 두지 않는 자리), `packs`, `handPacks`(손으로 놓은 무리), `trees`, `usables`(F로 쓰는 것), `deepYards`(되울림 2단계부터의 보스 터) |
| `RegionDef` | 같은 파일 | 다각형이나 원(원을 먼저 판정한다), 고정 레벨, 매질의 비중 `mediums`, 지형 함수 이름, 소품 `scatter`, 무리의 간격과 표, 길 위의 정예 `roadElites`, 출구의 수 `exits` |
| `PoiDef` | 같은 파일 | 종류, 지역, 구역, 자리와 방향, 템플릿, 주 진행 여부, 둑 `behind`, 담금통의 매질, 주는 스킬, `elite`, `boss`, `wave` |
| `TemplateDef` | 같은 파일 | 반경, 구조물, 무리의 자리, 서서 쓰는 자리 `stand`(중심이 먼동종처럼 막혀 있을 때만). 정예는 템플릿의 자리와 POI의 `elite`가 둘 다 있어야 선다 |
| `GateDef` | 같은 파일 | `coldGate` · `wedgeGate` · `yardGate`, 자리, 방향, 폭, 여는 조건 `GateRule`(`heatable` · `sootStage` 0 · `noWedgeInHand` · `cleared`), 도편수 터의 문이면 그 터 `yard`. id는 `gate.`으로 시작한다 |
| `PackRow` | 같은 파일 | 무리와 비중. `from`: 시작 지점에서 걸어 그 POI보다 먼 자리에만 나온다. `minWedges`: 박은 쐐기가 모자라면 `pack.mixed`로 깨운다 `[가설·M3a]` |
| `Collider` | `src/sim/world/world.ts` | 원이나 상자. 반폭, 방향, 아래와 위의 높이, 문의 충돌체면 그 문의 id |
| `GeneratedWorld` | `src/sim/world/generate.ts`, `SimWorld`를 넓힌다 | 생성의 결과. `heights`, `blocked`(막힌 까닭의 비트. 문과 둑은 열린 것으로 본다), `clearance`, `region`, `structures`, `colliders`, `queryColliders`, `gateCells`(문이 닫히면 더 막히는 칸), `spawns`, `spawnsByChunk`, `heightAt`, `bankDepth`, `districtAt`. 만든 뒤 바뀌지 않는다 |

무리의 간격은 길 위 60~70 m, 길 밖 120~150 m, 안뜰 40~45 m, 가라앉은 거리는 30~40 m와 60~80 m다 `[가설·M2 실측]`(안뜰은 `[가설·M4]`). 지금 여섯 스테이지의 무리는 모두 `handPacks`이고 이 간격은 놓을 때의 기준이다.

**지금 선 스테이지.** sim은 `ctx.world.land.layout`에서 배치를 읽는다. render, ui, audio, app은 `stageHere()`와 `src/data/world/stages/here.ts`의 함수로 묻고, 스테이지마다 한 번 셈할 것은 `perStage(fn)`에 담는다. `enterStage(id)`는 app만 부른다. 좌표는 스테이지 안에서만 뜻이 있으므로 스테이지를 확인하지 않고 자리로 묻지 않는다.

`queryColliders`는 문의 충돌체도 돌려준다. 부르는 쪽이 문의 현재 상태를 보고 열린 문을 건너뛴다.

구역은 청크 단위이고 안뜰만 예외다. `districtAt(x, z)`는 먼저 (512, 512)에서 100 m 안인지 보고, 그렇다면 `null`을 돌려준다. 아니면 청크의 구역을 돌려준다.

### 8.4 규칙 값과 훅

규칙을 바꾸는 28개 항목(문양 10, 규칙형 접사 2, 방울 12, 정예 수식 4)은 두 가지 방식으로만 구현한다.

1. **규칙 값**: `RuleSet`의 숫자를 바꾼다. 장비·문양·방울이 바뀔 때 `resolveRules(build)`가 기본값에서 다시 계산한다. 매 틱 계산하지 않는다.
2. **훅**: 정해진 지점에서 부르는 이름 붙은 함수다. 장착한 항목만 부른다.

`hooks/` 폴더는 따로 두지 않았다. 방울의 훅은 `sim/combat/rattles.ts`, 정예 수식은 `sim/pond/echo.ts`와 `sim/combat`의 함수에 있고, 규칙 값은 `sim/player/build.ts`의 `rebuildRules`가 방울 → 문양 → 지속 효과의 차례로 다시 계산한다. 28개가 모두 듣는다. 규칙형 접사 둘은 못골 밖에서만 떨어지고 가장 큰 값 하나만 듣는다. 나중에 더한 이름쇠의 효과는 `sim/combat/uniques.ts`에 있다.

조건과 효과를 데이터로 조합하는 범용 해석기는 만들지 않는다. 항목이 28개로 고정돼 있고, 함수 하나가 읽고 고치기 쉽다.

```ts
// 초안. src/data/rules.ts. 기본값은 01의 규칙 값이다. 열기는 0.1 단위
interface RuleSet {
  decayGraceTicks: number      // 120
  decayFloor: number           // 0
  killHeat: number             // 80
  dodgeHeat: number            // 100
  heavyHeat: number            // 120
  quenchRange: number          // 3.3 m
  executeMul: number           // 1
  quenchHeatShare: number      // 1 (열기 전부)
  explosionMul: number         // 1
  explosionRadiusAdd: number   // 0 m
  temperTicks: number          // 1200
  temperSlots: number          // 2
  temperStageCap: number       // 3
  temperWear: 'time' | 'hits'  // 'time'
  boilTicks: number            // 360
  whiteFrom: HeatBand          // 'white' (백열 효과가 시작되는 열색)
  heatedFrom: number           // 500
  heatedCost: number           // 100
  mediumFieldMul: number       // 1 (매질 장판의 지속 시간)
  fixedCharge: boolean         // false (모으기가 공격 속도의 영향을 받지 않는가)
}
```

**훅 지점 12개**

| 훅 | 부르는 때 | 시스템 | 할 수 있는 일 |
|---|---|---|---|
| `classifySwing` | 휘두름이 시작될 때 | 6 | 약공격을 강공격으로 취급하게 한다 |
| `onCharge` | 강공격을 모으는 매 틱 | 6 | 주변 적에게 힘을 준다 |
| `onRollStart` | 구르기가 시작될 때 | 6 | 예고 중인 공격을 끊는다 |
| `onSwing` | 휘두름의 타격 프레임(적중과 무관) | 8 | 장판을 만든다 |
| `onSwingHit` | 휘두름이 하나 이상에 적중한 뒤 한 번 | 8 | 열기를 더 준다 |
| `beforeExplosion` | 처형·판 파쇄 판정 뒤, 폭발 피해 계산 전 | 9 | 폭발 배수를 곱한다 |
| `onExplosionHit` | 폭발에 맞은 적마다 | 9 | 상태 이상을 건다 |
| `afterQuench` | 담금 판정이 모두 끝난 뒤 | 9 | 주변에 효과를 준다 |
| `onPerfectDodge` | 완벽 회피가 성립했을 때 | 10 | 주변 피해 |
| `onPlayerHurt` | 플레이어의 피해를 계산할 때와 입은 뒤 | 10 | 받는 피해 보정, 뜨임의 닳기 |
| `resolveFizzle` | 끓음 창이 다 흘렀을 때 | 12 | 헛김을 다른 결과로 바꾼다 |
| `onEnemyDeath` | 처치 보상을 줄 때 | 13 | 장판이나 주인 없는 예고(6.2절)를 만든다 |

정예 수식은 여기에 `onSpawn`(깨어날 때), `heatDrainAt`(플레이어 위치의 식힘 효과를 물을 때), `extraAttack`(공격을 고를 때)을 더 쓴다. 모두 적 쪽 훅이다.

**항목 28개의 배치**

| # | 항목 | ID | 규칙 값 | 훅과 동작 |
|---|---|---|---|---|
| 1 | 잔열 | `engraving.afterglow` | `decayGraceTicks` 240 | — |
| 2 | 센불 | `engraving.strongFire` | `killHeat` 140 | — |
| 3 | 깊은 담금 | `engraving.deepQuench` | — | `beforeExplosion`: 처형했거나, 덩이쇠·보스의 판을 하나라도 깼으면 ×1.25 |
| 4 | 너른 담금 | `engraving.wideQuench` | `explosionRadiusAdd` 1.5 | — |
| 5 | 긴 뜨임 | `engraving.longTemper` | `temperTicks` 1800 | — |
| 6 | 겹뜨임 | `engraving.layeredTemper` | `temperSlots` 3 | — |
| 7 | 긴 끓음 | `engraving.longBoil` | `boilTicks` 540 | — |
| 8 | 고른 끓음 | `engraving.evenBoil` | — | `resolveFizzle`: 열기 750, 경직 없음 |
| 9 | 백열 숙련 | `engraving.whiteMastery` | `whiteFrom` `'yellow'` | — |
| 10 | 적열 숙련 | `engraving.redMastery` | `heatedFrom` 250, `heatedCost` 70 | — |
| 11 | 강공격 열기 | `affix.heavyHeat` | `heavyHeat` + 가장 큰 접사 값 하나 | — |
| 12 | 매질 장판 지속 | `affix.fieldDuration` | `mediumFieldMul` = 1 + 가장 큰 접사 값 하나 | — |
| 13 | 식지 않는 불씨쇠 | `rattle.emberIron` | `decayFloor` 250. 시간 감쇠에만 쓴다 | — |
| 14 | 맞울림 방울 | `rattle.counterRing` | `dodgeHeat` 250 | `onPerfectDodge`: 3 m 안의 적에게 울림 피해 |
| 15 | 센박 방울 | `rattle.downbeat` | — | `classifySwing`: 약공격 3타째를 강공격으로 취급한다. 열기, 불고랑, 히트스톱, 경직, 방패는 강공격 규칙이고, 피해는 그 계열 약공격 1타의 ×1.2, 도형과 주기는 약공격 3타의 것이다 |
| 16 | 첫울음 | `rattle.firstCry` | — | `afterQuench`: 완전 담금이면 12 m 안의 적 60틱 기절 |
| 17 | 두벌 담금쇠 | `rattle.twiceQuench` | `quenchHeatShare` 0.5, `explosionMul` 0.7 | — |
| 18 | 멀리 담금 사슬 | `rattle.farChain` | `quenchRange` 7, `executeMul` 0.8 | — |
| 19 | 옮겨붙는 뜨임 | `rattle.spreadingTemper` | — | `onEnemyDeath`: 뜨임이 하나라도 있으면(그 담금으로 방금 얻은 것도 친다) 그 적의 매질 장판(물은 젖은 자리 240틱). 같은 자리에 담금이 만든 같은 장판이 있으면 효과는 하나만 적용한다 |
| 20 | 거꾸로 담금 | `rattle.reverseQuench` | `temperStageCap` 1. 담금통과 완전 담금보다 우선 | `onExplosionHit`: 360틱 동안 물 젖음 +20% / 기름 불붙음 / 재 둔화 40% |
| 21 | 오랜 뜨임돌 | `rattle.oldTemperStone` | `temperWear` `'hits'` | `onPlayerHurt`: 피해를 입었으면 뜨임마다 남은 횟수 3에서 1을 뺀다. 이 방울로 남아 있는 질김의 회복은 안전 상태에서 멈춘다 |
| 22 | 재바람 주머니 | `rattle.ashWindPouch` | — | `onRollStart`: 열기 500 이상이고 4 m 안에 예고 중인 적이 있으면 100을 쓰고 공격을 끊는다. 끓음 중에는 무료. 보스와 덩이쇠 제외(`canBeCut`) |
| 23 | 끓는 솥귀 | `rattle.boilingLug` | — | `onSwing`: 끓음 중 약공격마다 불고랑. `resolveFizzle`: 열기 0, 경직 대신 주변 폭발 |
| 24 | 풀무 허파 | `rattle.bellowsLung` | `fixedCharge` true | `onSwingHit`: 모아 친 강공격이면 +100. `onCharge`: 2 m 안의 적을 끈다. `onPlayerHurt`: 모으는 중이면 받는 피해 +25% |
| 25 | 식힘 | `elite.chilling` | — | `heatDrainAt`: 8 m 안이면 초당 3 |
| 26 | 되울림 | `elite.echoing` | — | `onEnemyDeath`: `hazards`에 `owner: null`, `total: 54`인 원을 만든다 |
| 27 | 겹껍질 | `elite.plated` | — | `onSpawn`: 외피판 +1. 덩이쇠에만 |
| 28 | 끄는 | `elite.pulling` | — | `extraAttack`: 예고 있는 끌어당김 |

**겹칠 때의 순서**

| 상황 | 규칙 |
|---|---|
| 고른 끓음 + 끓는 솥귀 | `resolveFizzle`은 끓는 솥귀 → 고른 끓음 → 기본 순으로 물어 처음 답한 하나만 쓴다 |
| 센박 방울 + 풀무 허파 | 센박의 3타는 모으지 않았으므로 +100을 주지 않는다. 공격에 `charged` 표시를 둔다 |
| 센박 방울 + 끓는 솥귀 | 3타는 강공격으로 취급되어 강공격의 불고랑 하나만 남긴다. 둘을 겹쳐 만들지 않는다 |
| 거꾸로 담금 + 담금통·완전 담금 | 뜨임은 항상 1단계다. 깨지는 판 수는 담금 단계 그대로다 |
| 두벌 담금쇠 + 끓음 | 폭발과 단계는 담금 전 열기로 계산하고 열기는 500이 남으며 끓음은 끝난다. 절반이 나누어떨어지지 않으면 0.1 단위에서 버린다 |
| 식지 않는 불씨쇠 + 식힘 효과 | 열기 25 이하에서는 시간 감쇠가 0이 되고, 식힘 효과는 그대로 25 아래로 깎는다 |
| 긴 뜨임 + 오랜 뜨임돌 | 시간으로 닳지 않으므로 긴 뜨임은 효과가 없다. UI는 남은 횟수를 보여 준다 |

## 9. 월드

### 9.1 두 종류의 데이터

| | sim용 | render용 |
|---|---|---|
| 내용 | 높이, 보행 격자, 충돌체, 생성점, POI, 구역, 둑까지의 거리 | 지형·소품 메시, 구운 조명 |
| 만드는 때 | 시작할 때 월드 전체를 한 번에 | 플레이어 주변 청크를 필요할 때 |
| 만드는 곳 | 메인 스레드(로딩 화면 뒤), Node의 봇과 검증기 | Web Worker |
| 함수 | `src/sim/world/generate.ts` | `src/render/build/*`(엔진을 import하지 않는다) |
| 시간 | 1초 안팎 `[가설·M2 실측]`. 시험용 배치 1,024 m는 Node에서 중앙값 305 ms, 최대 342 ms였다. 다른 부하가 있을 때 쟀고, 실제 지형과 브라우저에서는 재지 않았다 `[실측·2026-12-25]` | 청크당 굽기 250 ms 이하 `[가설·M2]` |

두 쪽은 같은 `WorldDef`와 같은 `WORLD_SEED`에서 나온다. render 쪽은 높이를 다시 계산하지 않고 sim이 만든 배열의 사본을 받는다. 화면의 벽과 충돌하는 벽이 어긋나지 않게 충돌체 목록도 같은 것을 쓴다.

### 9.2 sim 월드를 만드는 단계

| # | 단계 | 결과 |
|---|---|---|
| 1 | 지역 판정 | 격자점마다 지역 번호. 경계는 `WorldDef`의 다각형 |
| 2 | 거시 높이 | 지역의 지형 함수 + 잡음. 가장자리 30 m와 네 모서리는 산비탈 |
| 3 | 길 | 폴리라인 둘레를 다듬어 평평하게 하고 보행 가능으로 고정한다 |
| 4 | POI 템플릿 | 앵커마다 바닥을 고르고 벽·기둥·문·상호작용물·적 자리를 놓는다 |
| 5 | 흩뿌리기 | 청크 스트림으로 소품을 놓는다. 길 폭과 POI 반경, 전투 공간은 비운다 |
| 6 | 보행 격자 | 1 m 칸마다 막힘 여부. 경사(한계 0.6 `[가설·M2]`), 충돌체, 물·기름 수렁, 가장자리로 판정한다 |
| 7 | 도달성 정리 | 시작 지점에서 닿지 않는 보행 칸을 막는다(모든 문과 둑을 연 상태 기준) |
| 8 | 여유 거리 | 칸마다 가장 가까운 막힘까지의 거리(칸, 최대 255). 외딴 자리의 여유가 남지 않도록 7 뒤에 잰다 |
| 9 | 생성점 | 길 위와 길 밖의 간격 목표로 무리를 놓고 구성·정예·매질을 정한다 |
| 10 | 색인 | 정적 충돌체의 공간 해시, 청크별 생성점, POI 색인 |

- 용량은 높이 1,025² × 4바이트 + 칸당 1바이트 격자 3장(막힘, 여유 거리, 지역)으로 약 7.3 MB다 `[계산: 4.20 + 3.15 MB]`.
- 잡음 함수는 `src/sim/world/noise.ts`에 직접 쓴다. 이 용도로 패키지를 추가하지 않는다.
- 무리의 구성과 매질은 생성 때 정해지고 레벨은 깨어날 때 정해진다. `minWedges`가 붙은 무리만 처음 깨어날 때와 재생성할 때 쐐기 수를 보고, 모자라면 `pack.mixed`로 바꾼다([02의 9.6절](02-world-and-content.md#96-무리-구성표)). 대신 깨울 섞인 무리의 매질도 생성 때 함께 정해 둔다.
- 손으로 놓은 무리의 번호는 스테이지 안에서 묶음(`HandPackDef.batch`, 없으면 0) → 청크의 차례로 매긴다. 무리를 더할 때 뒤 묶음을 주면 앞의 번호가 밀리지 않아 저장의 `deadElites`가 그대로 맞는다.

### 9.3 문, 둑, 막힘의 변화

보행 격자는 바뀌지 않는다. 열리고 닫히는 것은 위에 덮는 층으로 다룬다.

- **문**: 닫힌 문은 방향 박스 충돌체 하나와 막힌 칸 목록이다. 열리면 둘 다 빠지고 흐름장을 다시 만든다.
- **그을음 둑**: 둑마다 경계까지의 부호 거리를 구하는 함수 `bankDepth(id, x, z)`가 있다(안쪽이 양수). 닫힌 둑에서 플레이어의 속도 가운데 안쪽으로 향하는 성분에 `1 − clamp(depth / 6, 0, 1)`을 곱한다. 나오는 방향은 그대로다. 구르기와 강제 이동도 깊이 6 m에서 멈춘다. 깊이가 0보다 크면 식힘 효과 −20/초와 빛 반경 절반을 준다. 적의 길찾기는 깊이 0부터 막힌 것으로 본다. render의 둑 텍스처는 이 함수를 표본화해 만든다.
- **나가는 문**(1~5 스테이지): `cleared` 규칙이다. `clearStage`가 스테이지를 깬 것으로 적으며 연다. 쐐기를 박는 받침은 이 문에서 12 m 안에 있다.
- **쐐기문**(대주조당): 박은 쐐기가 셋이면 열린다. `GateDef`의 `sealed`는 타입에만 남아 있고 쓰지 않는다. 쐐기를 든 동안에는 아직 꺾지 않은 도편수 터의 문이 닫히고, 그 도편수의 몸도 서지 않는다.
- **걷힘**: `WorldDef.banks[].clearsAt`이 현재 그을음 단 이상이면 열린 둑이다. 그을음 단은 `3 − 박은 쐐기 수`다.

### 9.4 활성 청크와 재생성

- 활성 청크는 플레이어가 선 청크를 가운데로 한 3×3이다. sim이 플레이어 위치로만 계산한다.
- 구성원이 죽을 때마다 그 틱을 `diedAt`에 적는다. `respawnDue`가 매 틱 `tick − diedAt ≥ 10,800`(수복한 구역은 21,600)인 무리를 찾아 죽은 구성원을 되살린다. 미루는 조건은 [01의 14.9절](01-game-design.md#149-이동과-재생성)을 따른다. 살아남은 구성원은 재웠다가 함께 깨운다. 굴의 적은 `diedAt`을 적지 않는다.
- 무리의 청크가 비활성이 된 틱은 `inactiveSince`에 적는다. 10,800틱 넘게 비웠다 돌아온 무리는 죽은 적이 없어도 구성을 다시 정한다.
- 정예는 처치하면 생성점 번호를 저장하고, 다시 생길 때 같은 원형의 일반 적으로 바꾼다. 덩이쇠는 비틀쇠로 바꾼다.
- 지면의 드롭은 그 청크가 5×5 밖으로 나가면 지운다.

### 9.5 render 스트리밍 프로토콜

메인 스레드의 `ChunkStreamer`(render)와 `chunk.worker.ts` 사이의 메시지다. Worker 수는 2개로 시작한다 `[가설·M2]`.

```ts
// 초안
type ToWorker =
  | { t: 'init'; def: WorldDef; heights: Float32Array; colliders: Float32Array }     // 사본 1회. 충돌체 형식은 16절
  | { t: 'build'; job: number; chunk: number; priority: number }
  | { t: 'cancel'; job: number }
type FromWorker =
  | { t: 'ready' }
  | { t: 'built'; job: number; chunk: number; mesh: MeshBuffers; bake: Uint8Array; ms: number }  // Transferable
  | { t: 'failed'; job: number; chunk: number; message: string }
```

| 규칙 | 값 |
|---|---|
| 필요한 청크 | 활성 3×3. 진행 방향의 다음 줄은 청크 경계까지 16 m 남았을 때 미리 요청한다 `[가설·M2]` |
| 우선순위 | 플레이어에게 가까운 순, 같으면 진행 방향 쪽. 필요 없어진 요청은 취소한다 |
| 해제 | 5×5 밖. 엔진 자원을 버리고 CPU 쪽 결과는 LRU 캐시에 남긴다(상한 49청크 `[가설·M2]`) |
| 장면에 붙이기 | 프레임당 구이 업로드 1장. 메시도 한 프레임에 한 청크만 붙인다 |
| 시간 여유 | 새 줄은 64 m 밖에서 필요해지고 가장 먼 가시 지면은 23.7 m다. 가장 빠른 이동(빛길 +20%, 접사 +25%, 몰아치기 +25%로 11.6 m/s)으로 40.3 m를 지나는 3.5초 안에 최대 5청크를 끝내면 된다. Worker 하나로 5 × 0.25 = 1.25초다 `[계산]` |
| 늦었을 때 | 플레이어 30 m 안에 준비되지 않은 청크가 있으면 app이 sim을 멈추고 로딩 표시를 띄운다. 정상 진행에서는 일어나지 않아야 하므로 개발 빌드에서 결함으로 기록한다. 멈춤은 틱을 흘리지 않으므로 sim의 결과를 바꾸지 않는다 |
| 순간 이동 | sim의 위치는 바로 바뀌고, 도착지 3×3이 준비될 때까지 로딩 화면을 띄우고 `step`을 부르지 않는다 |
| 실패 | `failed`면 한 번 다시 요청한다. 또 실패하면 메인 스레드에서 같은 함수를 동기로 부른다 |

## 10. 충돌·길찾기·AI

### 10.1 충돌

- 셀 2 m의 균일 격자 공간 해시를 쓴다. 정적 충돌체의 색인은 월드 생성 때 한 번, 움직이는 개체의 색인은 매 틱 다시 만든다. 배열을 재사용한다.
- 질의는 `queryCircle`, `querySector`, `queryLane`, `castCircle` 네 가지다. 결과는 미리 만든 배열에 번호로 담고, 번호 순으로 정렬해 돌려준다.
- 이동 순서: 원하는 이동 → 정적 충돌체에서 밀어내기 최대 3회 → 둑 감속 → 개체끼리 밀어내기 1회. 벽에 비스듬히 닿으면 벽을 따라 미끄러진다.
- 플레이어의 걷기는 적에게 막히고 `[가설·M1]`, 구르기는 적의 몸을 지나간다. 구르기도 문과 벽은 지나지 못한다.
- 가장 빠른 플레이어 이동은 구르기 4.5 m ÷ 15틱 = 0.3 m/틱이고 플레이어 반경 0.4 m보다 작다 `[계산]`. 투사체와 탕도 갈고리는 이보다 빠를 수 있으므로 `castCircle`로 지나간 구간 전체를 검사한다.
- 높이 `y`는 이동이 끝난 뒤 높이 격자를 읽어 채운다. 판정에는 쓰지 않는다.

### 10.2 흐름장

- 플레이어가 선 칸을 가운데로 한 48×48칸(2,304칸) 창에서 플레이어까지의 비용을 다익스트라 방법으로 구한다. 직선 10, 대각선 14의 정수 비용을 쓰고, 모서리를 가로지르는 대각선은 막는다.
- 15틱마다 갱신한다. 갱신 사이에는 이전 결과를 쓴다. 다시 만드는 비용의 목표는 0.3 ms 이하다 `[가설·M1]`.
- 몸집은 두 묶음으로 나눈다. 반경 0.65 m 이하는 여유 거리 1칸 이상, 그보다 큰 적은 2칸 이상인 칸만 지난다. 큰 묶음의 흐름장은 그런 적이 깨어 있을 때만 만든다.
- 창 밖(플레이어에게서 24 m 초과)의 추적은 직선 이동과 장애물 회피로 한다. 감지 거리의 최대값이 18 m라 스스로 감지한 적은 항상 창 안에서 추적을 시작한다 `[계산]`. 무리의 다른 구성원은 창 밖에서 시작할 수 있다.
- 되울림 말뚝에 끌린 적은 흐름장 대신 말뚝을 향한 직선 이동을 쓴다.
- 귀환과 순찰도 직선 이동에 장애물 회피를 더한다. 90틱 동안 1 m를 못 움직이면 생성점으로 옮긴다. 단, 넓은 직사각형([10.5절](#105-사격-조건과-화면-밖)) 바깥일 때만 옮긴다 `[가설·M2]`.
- 분리 조향: 겹치려는 이웃에게서 밀려나는 힘을 목표 속도에 더한다. 이웃은 가까운 6체까지만 본다.

### 10.3 행동 상태 기계

모든 적은 같은 상태 틀을 쓰고, 원형마다 `brain` 함수가 공격 선택과 거리 유지를 정한다.

| 상태 | 들어가는 조건 | 하는 일 | 나가는 조건 |
|---|---|---|---|
| `idle` | 깨어남, 귀환 완료 | 생성점 둘레를 천천히 돈다 | 감지 거리 안 → `chase` |
| `chase` | 감지함 | 흐름장으로 다가간다. 원거리형은 거리를 지킨다 | 공격 조건과 토큰 → `windup`, 생성점에서 45 m 초과 → `return` |
| `circle` | 공격 거리지만 토큰이 없음 | 1.5~3 m를 두고 옆으로 돈다 `[가설·M1]` | 빈 토큰이 생김 → `chase`(고르는 거리까지 다가간다) |
| `windup` | 토큰을 얻음 | `hazards`에 예고를 만든다. 도형은 시작할 때의 위치와 방향으로 고정한다 | 예고 틱이 다 참 → `strike`, 끊김 → `recover` |
| `strike` | 예고가 끝남 | 첫 틱에 판정 1회(3연발은 간격마다) | 끝남 → `recover` |
| `recover` | 공격이 끝남 | 멈춰 있다 | 끝남 → 토큰을 돌려주고 `chase` |
| `disabled` | 경직·그로기·기절·강제 이동 | 동작을 멈춘다. 예고 중이었으면 취소한다 | 상태 이상이 끝남 → `chase` |
| `return` | 45 m를 넘음 | 생성점으로 돌아간다. 감지를 끊는다 | 맞음 → `chase`, 도착 → 생명을 가득 채우고 `idle` |

- 감지는 `10 + 0.08 × 열기` m 안에 들어왔을 때 성립하고 시야 막힘은 보지 않는다. 맞으면 거리와 무관하게 감지한다. 무리의 하나가 감지하면 무리 전체가 감지한다 `[가설·M1]`.
- 돌진도 예고가 다 찬 틱에 띠 전체를 한 번 판정한다. 12틱의 이동(`travel`)은 그림과 위치일 뿐 피해가 없다. 이동은 그 틱보다 7틱 먼저(`travel.leadTicks`) 시작한다 `[가설·M1]`. 다 찬 뒤에 뛰면 몸이 닿기 전에 맞은 것으로 보였다. 3 m 이상에서 몸이 닿는 때와 판정의 차이는 4틱 이하다. 빗나갔는지는 이 판정으로 정하고, 빗나갔으면 이동 뒤 60틱 동안 멈춘다.
- 보스는 막마다 다른 `brain` 함수를 쓴다. 터를 벗어나면 처음 상태로 돌아간다.
- 그을음나방 떼는 이 상태 기계를 쓰지 않는다. 떼의 중심이 플레이어를 좇고 개체는 중심 둘레를 돈다. 끌리는 세기는 열색에 비례한다.

### 10.4 공격 토큰

- 근접 토큰은 5개, 사격 토큰은 2개다. `windup`에 들어갈 때 얻고 `recover`가 끝나거나 상태가 끊기면 돌려준다.
- 매 세계 틱에 신청자를 모아 플레이어에게 가까운 순(같으면 번호 순)으로 준다. 정예가 신청하면 일반 적보다 먼저 받는다 `[가설·M1]`.
- 보스도 토큰을 쓴다. 보스가 깨어 있으면 근접 토큰 1개를 늘 비워 둔다.

### 10.5 사격 조건과 화면 밖

플레이어에서 적까지의 벡터를 `(dx, dz)`라 할 때 `right = (dx + dz) / √2`, `up = (dx − dz) / √2`다. `|right| ≤ 10`이고 `−6.5 ≤ up ≤ 11`이면 직사각형 안이다(`insideFrame`) `[확정·2026-12-28 사용자 요청]`. sim은 이 식만 쓰고 카메라를 보지 않는다. 옛 크기인 `|right| ≤ 13`, `−8 ≤ up ≤ 12`는 넓은 직사각형(`insideWideFrame`)으로 남겨 무리를 재우기, 막힌 적 옮기기, POI 발견에 쓴다 `[가설]`.

- 직사각형 밖의 적은 사격을 시작하지 않는다. 예고를 시작한 뒤에 밖으로 나가면 그대로 쏜다.
- 사격 준비가 시작되면 `shotReady`를 낸다. 실제 화면에 보이는지는 UI가 카메라로 판단해 가장자리에 표시한다.
- 화면 아래쪽 6.5 m에서는 멀리 뻗는 근접 공격 여섯(`lungerDash` `cartCharge` `wheeletDash` `kiteSwoop` `handGrab` `sweepDrop`)이 다 닿기 전에 시작하지 못하고 더 다가온다.

### 10.6 무리의 깨어남

1. 생성점이 플레이어 40 m 안에 들어오면 깨울 후보가 된다. 가까운 순으로 본다.
2. 빈 풀 칸이 무리의 수보다 적으면 그 무리는 기다린다. 무리를 쪼개서 깨우지 않는다.
3. 깨어날 때 적 레벨을 계산해 고정한다: 기준 = `max(3 + 2 × 꺾은 도편수 수, min(플레이어 레벨 − 2, 9))`. 못골과 안뜰은 지역의 고정 범위를 쓴다. 상세는 [01](01-game-design.md).
4. 생성점에서 60 m 넘게 떨어지고 감지 중이 아니면 잠든다. 남은 구성원 수만 기억하고, 다시 깨어날 때 생명은 가득 찬 상태다 `[가설·M2]`.
5. 파도 생성기(모루 제단, 굴, 종의 혀 2막)가 부르는 적은 후보보다 먼저 풀 칸을 받는다.

## 11. 전투 해석기

### 11.1 피해 파이프라인

```text
내가 주는 피해 = 기본 피해                             // 초안. W × 공격 계수. W에는 메머리의 아이템 레벨, 플레이어 레벨, 피해 접사가 들어 있다
              × 치명타 배수(났을 때만. 담금 폭발에는 없음)
              × (1 + 받는 피해 증감의 합)              // 젖음 +20%, 외피판의 감소 등
              × 이름 붙은 배수들                       // 완전 담금 1.5, 깊은 담금 1.25, 두벌 담금쇠 0.7

내가 받는 피해 = 적의 기본 피해 × 공격 계수
              × 방어 경감                              // 식은 03
              × (1 + 받는 피해 증감의 합)              // 굳셈 −10/15/20%, 보조 옵션 −30%, 풀무 허파 +25%
```

- 같은 수치의 보정은 더한 뒤 한 번 곱하고, 종류가 다르면 곱한다. 받는 피해의 증가와 감소는 같은 수치로 보고 더한다: 젖음 +20%와 외피판 −50%면 ×0.70이다 `[계산]`. 정본은 [01](01-game-design.md)의 공통 규약이다. 계수와 방어 식은 [03](03-balance.md)이 가진다.
- 백열 효과가 켜져 있으면(`whiteFrom`) 외피판의 감소를 합에서 빼고 뚜껑지기의 정면 방패도 없는 것으로 판정한다. 다른 감소는 그대로다.
- 담금 폭발은 방패와 외피판을 무시한다.
- 뚜껑지기의 정면 판정(방패가 남아 있고 백열 효과가 없을 때)에서는 피해와 열기가 모두 0이고 `hitBlocked`를 낸다. 정면의 강공격은 여기에 더해 방패를 깬다. 정면 밖의 직접 타격은 정상 판정이다. 방패는 정면에 막힌 약공격에 1, 정면 밖의 직접 타격에 2가 닳고 6이면 깨진다. 막힌 스킬은 닳게 하지 않는다. 백열의 타격과 담금 폭발은 방패를 무시하고 깨지 않는다. 방패가 깨지면 `shieldBroken`을 내고 60틱 경직되며 다시 생기지 않는다. 적 상태의 `shieldWear`(0~6)가 닳은 양이고 값은 `data/enemies.ts`의 `SHIELD`에 있다. 규칙의 정본은 [02의 9.3절](02-world-and-content.md#93-원형별-행동)이다.
- 받는 피해 증감의 합은 −90%보다 작아지지 않게 막는다 `[가설·M1]`.
- 플레이어가 예고 있는 공격에 경직되면 `steadyLeft`를 36으로 둔다. 18 이상이면 피해를 받지 않고, 0보다 크면 새 경직이 걸리지 않는다. 규칙은 [01의 8.6절](01-game-design.md#86-공정성-규칙)이 정본이다.
- 피해 결과를 반올림하지 않는다. 생명이 0 이하이면 그 틱부터 대상이 되지 않고 13단계에서 정리한다.

### 11.2 상태 이상

| ID | 걸리는 쪽 | 값과 시간의 출처 | 다시 걸릴 때 |
|---|---|---|---|
| `status.stagger` | 적, 플레이어 | 적은 맞은 적의 `staggerTicks`, 플레이어는 지면 예고가 있는 공격에 18틱 `[가설·M1]`, 헛김 60틱, 방패가 깨지면 60틱, 덩이쇠의 판이 다 깨지면 240틱 | 남은 시간이 긴 쪽 |
| `status.groggy` | 보스 | 300틱. 끝나면 외피판 3장이 돌아온다 | 겹치지 않는다 |
| `status.stun` | 적 | 첫울음 60틱 등 | 긴 쪽 |
| `status.slow` | 적 | 재구름 안에 있는 동안, 거꾸로 담금의 재 360틱. 40% | 긴 쪽 |
| `status.burning` | 적 | 달군 형 풀무 숨, 거꾸로 담금의 기름 360틱. 초당 피해는 [03](03-balance.md) | 긴 쪽 |
| `status.wet` | 적 | 젖은 자리 안에 있는 동안, 거꾸로 담금의 물 360틱. 받는 피해 +20% | 긴 쪽 |
| `status.displaced` | 적 | 끌림·넉백. 목표 속도를 덮어쓴다 | 새 힘으로 바꾼다 |
| `status.lured` | 적 | 되울림 말뚝이 있는 동안(360틱) | 겹치지 않는다 |

상태는 개체마다 고정 길이 배열(8칸)에 `남은 틱`과 `세기`로 둔다. 면역은 데이터의 `immune`으로 거른다: 보스와 덩이쇠는 끌림·넉백·기절·미끼에, 외피판이 남은 적은 경직에 면역이다. 규칙의 정의는 [01](01-game-design.md)이 정본이다.

### 11.3 열기 시스템

- 열기를 바꾸는 길은 `gainHeat(양, 까닭)`과 `loseHeat(양, 까닭)` 두 함수뿐이다. 까닭은 로그와 봇 지표에 쓴다.
- 곁종을 하나도 울리지 않았으면 상한은 990이다.
- `gainHeat`가 1,000에 닿게 하면 그 자리에서 끓음 창을 연다.

```text
updateHeat():                                          // 초안. 초당 값, 0.1 단위
  if 담금을 꽂기 전의 준비 구간:  return                // 열기를 멈춰 둔다. 얻지도 잃지도 않는다
  if 끓음 창이 흐르는 중:  return                       // 고정. 적과 지형의 감소를 무시한다
  decay = (tick − max(마지막 직접 적중 틱, held에 들어온 틱) > rules.decayGraceTicks) and heat > rules.decayFloor ? 60 : 0
  cool  = max(식힘 정예 30, 바람 구간 30, 찬바람 180, 둑 200)   // 해당하는 것 중 최댓값
  rate  = max(decay, cool)
  acc  += rate;  while acc >= 60:  acc -= 60;  heat -= 1
  heat는 0 아래로 내려가지 않는다. rate == decay이면 decayFloor 아래로도 내려가지 않는다
```

- 초당 −6은 정확히 틱당 0.1이고, −3은 0.05, −18은 0.3, −20은 0.333…이라 나머지를 `acc`에 남긴다 `[계산]`.
- 바닥(0 또는 `decayFloor`)에 닿아 쓰지 못한 나머지는 버린다. 다음 감소에 얹지 않는다.
- 바람 구간의 −3은 그 안에 있는 동안만이고, 식힘 정예, 찬바람, 둑과 겹치면 가장 큰 하나만 듣는다. 열기 획득의 접사와 상태 이상의 보정은 직접 적중과 스킬로 얻는 열기에만 곱한다.
- 큰풀무의 찬바람 안에서는 `gainHeat`가 0을 더한다.
- 담금 준비 구간에는 두 함수 모두 아무 일도 하지 않는다. 이때 숯어미의 재바람이 불면 표시만 남기고, 꽂은 뒤 남은 열기(또는 취소된 틱의 열기)에 적용한다.
- 감쇠 유예를 새로 세는 것은 약공격·강공격·스킬의 직접 적중뿐이다. 달굼 사물을 때린 것도 직접 적중이다.
- 빛 반경 `6 + 0.05 × 열기`와 감지 거리 `10 + 0.08 × 열기`는 저장하지 않고 필요할 때 계산한다.

### 11.4 담금 판정 순서

F를 누르면 6단계에서 조건을 검사하고 대상을 고정한다. 사거리는 이때만 본다. 이 순간의 열기를 **담근 열기** `h`로 적고, 끓음 창 안이면 완전 담금으로 정한다. 45틱 동작의 배분은 준비 16틱(열기가 멈춰 있고 끊을 수 없다), 꽂은 뒤 히트스톱 11틱, 회수 18틱(구르기로 끊을 수 있다)이다 `[가설·M1]`. 준비 중에 대상이 죽으면 동작을 취소하고 열기를 남기며, 끓음 창은 남은 시간부터 다시 흐른다. 꽂는 틱에 9단계가 아래를 차례로 처리한다.

| # | 단계 | 내용 |
|---|---|---|
| 1 | 대상 확인 | 이 틱에 대상이 죽었으면 취소한다. 꽂은 것으로 치지 않는다 |
| 2 | 값 읽기 | 접수 때 적은 `h`와 완전 담금 여부에서 담금 단계를 구하고 대상의 매질을 읽는다. 완전 담금의 단계는 3이다 |
| 3 | 처형 판정 | 외피판이 없고 보스가 아니며 남은 생명 비율이 `h × 0.06%`(0.1 단위 열기 기준. 정예는 `h × 0.03%`) × `executeMul` 이하면 즉사 |
| 4 | 판 파쇄 | 외피판이 있으면 담금 단계만큼 깬다. 다 깨지면 덩이쇠는 경직 240틱, 보스는 그로기 300틱. 이 담금으로는 처형하지 않는다 |
| 5 | 폭발 | 중심은 대상. 반경 `2 + 담근 열기/25 + explosionRadiusAdd` m, 피해 `W × (1 + 담근 열기/20)`(열기는 0~100 기준)에 배수를 곱한다. `beforeExplosion` → 맞은 적마다 피해와 `onExplosionHit` |
| 6 | 매질 효과 | 물은 넉백, 기름은 불웅덩이, 재는 재구름 |
| 7 | 뜨임 | 단계는 `min(담금 단계, temperStageCap)`. 같은 종류는 높은 단계를 남기고 시간을 새로 센다. 칸이 차면 가장 오래된 것을 뺀다 |
| 8 | 비용 | 열기를 `floor(h × (1 − quenchHeatShare))`로 바꾸고 끓음을 끝낸다 |
| 9 | 못물병 | 완전 담금이고 충전 잠금이 풀렸고 병이 비어 있는 칸이 있으면 1회분, 잠금 1,800틱. 가득이면 잠금도 시작하지 않는다 |
| 10 | 마무리 | `afterQuench`, 히트스톱 11틱, `quenched` 이벤트 하나 |

처형, 폭발, 훅은 모두 접수 때 적은 `h`만 읽고 현재 열기를 보지 않는다. 처형으로 죽은 대상도 폭발의 중심이다. 담금의 어떤 경로로 죽여도 처치 열기는 없다.

### 11.5 끓음 상태 기계

```mermaid
stateDiagram-v2
  [*] --> none
  none --> running: 열기 1000 도달(곁종 1개 이상), 12 m 안에 담글 수 있는 적이 있음
  none --> held: 열기 1000 도달(곁종 1개 이상), 12 m 안에 담글 수 있는 적이 없음
  running --> held: 12 m 안에 담글 수 있는 적이 없음
  held --> running: 12 m 안에 담글 수 있는 적이 있고 열기 1000
  held --> none: 열기 1000 미만(헛김 없음)
  running --> quenching: F 접수(창과 고정이 멈춘 채 이어짐)
  quenching --> running: 대상이 먼저 죽어 취소됨
  quenching --> none: 꽂음(완전 담금)
  running --> none: 못물병(750) · 재바람(0) · 남은 시간 0
  held --> none: 담금(완전 담금) · 못물병(750) · 재바람(0)
```

| 규칙 | 구현 |
|---|---|
| 창의 길이 | `rules.boilTicks`. `running`일 때만 1틱씩 준다 |
| `running`의 고정 | 열기 1,000을 유지한다 |
| `running`과 `held` | 달군 형과 재바람 주머니의 비용은 0이다 |
| `held`의 식음 | 고정이 풀리고, `held`에 들어온 뒤 120틱의 유예가 지나야 시간 감쇠가 시작된다. 식힘 효과는 바로 깎는다 |
| `held`에서 돌아옴 | 남은 시간을 이어서 센다. 새로 채우지 않는다 |
| 담글 수 있는 적 | `quenchable`이고 살아 있는 적. 나방과 달굼 사물은 아니다. 잠든 적은 풀에 없으므로 세지 않는다 |
| 남은 시간 0 | `resolveFizzle` 훅에 묻고, 답이 없으면 헛김: 열기 0, 플레이어 경직 60틱 |
| 담금 동작 | F가 접수되면 시간이 멈추고 고정은 이어진다. 취소되면 남은 시간부터 다시 흐른다 |
| 첫 끓음 힌트 | 힌트가 떠 있는 동안 `running`이어도 시간이 줄지 않는다. sim은 화면을 읽지 못하므로 힌트의 길이인 480틱(`BOIL.firstWaitTicks`)을 `boilWait`로 세고, 첫 창이 끝나면 0으로 만든다. 제목에서 시작한 놀이만 켠다(`guided`). `scenario=arena`와 봇은 0이다 |
| 전투 방의 판 사이 | `held`의 유예 120틱을 쉬는 동안 계속 새로 센다. 마지막 적을 죽이며 끓어도 다음 판에서 담글 수 있다 |
| 헛김의 경직 | 구르기 중이면 열기는 바로 0이 되고 경직은 구르기가 끝난 틱부터 센다. 굳셈의 경직 면역은 적의 공격에만 듣고 헛김에는 듣지 않는다 |
| 다시 열림 | 1,000 아래로 내려간 적이 있어야 다시 연다 |

경계 조건 36가지의 처리는 [01](01-game-design.md)의 경계 조건 표가 정본이다. 표의 줄마다 단위 테스트를 하나씩 두고 테스트 이름에 그 번호를 적는다.

### 11.6 외피판

- 적 상태에 `plates`(남은 장수)와 `platesMax`(덩이쇠 3, 겹껍질 4, 도편수와 종의 혀 1막 3)를 둔다.
- 판이 1장이라도 남아 있으면 받는 피해 감소(−50% `[가설·M1]`)를 더하고 경직 면역이며 처형 대상이 아니다.
- 깨지는 것은 담금 대상의 판뿐이다. 폭발에 휩쓸린 적의 판은 그대로다.
- 덩이쇠는 판이 다 깨지면 돌아오지 않는다. 보스는 그로기가 끝나는 틱에 `platesMax`로 되돌리고 `platesRestored`를 낸다.

### 11.7 플레이어 동작과 선입력

| 항목 | 구현 |
|---|---|
| 동작 | `idle` `run` `light1~3` `charge` `heavy` `roll` `quench` `skill` `flask` `stagger` `dead`. 각 동작은 준비·타격·회수 틱을 가진 데이터다 |
| 판정 틱 | 타격 구간의 마지막 틱에 한 번. 배분은 [04의 12.2절](04-art-direction.md#122-준비타격회수의-시간-배분)을 옮긴다(뾰족메 약공격은 12틱째). 처음의 스킬 6종의 틱은 [02의 11절](02-world-and-content.md#11-스킬-6종)에 있다. 모루 서기만 타격 구간 내내 받고, 받아치면 회수 없이 끝난다 `[가설·M3b]` |
| 주기 | 공격 속도를 반영한 정수 틱: `round(기본 틱 / (1 + 열색 % + 접사 %))`. 동작을 시작할 때 한 번 정하고, 약공격의 줄어든 틱은 회수부터 뺀다. 강공격은 모으기와 타격을 각각 같은 식으로 줄이고 주기의 나머지를 회수로 둔다(+45%면 21 · 4 · 12틱 `[계산]`). 타격은 4틱 아래로 줄이지 않는다. `fixedCharge`면 모으기만 30틱으로 고정한다 |
| 타수 | 약공격의 회수가 끝난 뒤 20틱 안에 잇지 않으면 1타로 돌아간다. 1타로 돌아가는 다른 경우는 [01의 7.1절](01-game-design.md#71-입력) |
| 선입력 | 가장 최근의 순간 입력 하나와 누른 틱을 기억한다. 지금 동작이 받아들일 수 있는 첫 틱에 꺼내고, 9틱이 지나면 버린다. 약·강공격과 스킬 동작 중에는 약공격이 아닌 입력을 늙히지 않는다. 기억한 것이 있으면 누르고 있는 버튼보다 먼저 꺼낸다 |
| 캔슬 | 약·강공격은 타격 프레임 뒤에 구르기·담금·못물병·스킬로, 담금은 회수 구간에서 구르기로 끊는다. 모으기는 이 넷을 언제든 받는다. 못물병이 약공격을 끊으면 타수는 20틱 동안 이어진다 |
| 자석 보정 | 조준 방향에서 15° 안, 2 m 안의 가장 가까운 적 쪽으로 휘두름의 방향을 돌린다 |
| 완벽 회피 | 10단계에서 공격이 구르기 무적 중인 플레이어에게 닿았고, 구르기를 시작한 지 9틱(보조 옵션 15틱) 안이면 성립한다. 구르기 1회에 한 번. 장판의 틱과 나방의 접촉은 피해만 피한다 |

## 12. 저장

### 12.1 저장하는 것 (12개 묶음)

| # | 저장하는 것 | 비고 |
|---|---|---|
| 1 | 스키마 버전, 회차 시드, 플레이 시간(틱) | 월드 시드는 빌드 상수라 저장하지 않는다 |
| 2 | 레벨, 경험치, 쇳조각 | |
| 3 | 장착 장비 3부위, 가방 24칸 | 옛 저장의 가방은 16칸이다. 16~24칸을 받아 24칸으로 늘린다. 넓힌 부위 다섯은 아래의 `growth`에 있다 |
| 4 | 스킬(보유, 장착 3칸), 문양 선택 5개(미선택 포함) | 넷째 칸은 `growth.slot3`이다 |
| 5 | 방울(보유, 장착) | 방울 고리 수는 박은 쐐기 수에서 계산한다: `min(1 + 박은 수, 3)` |
| 6 | 울린 곁종 집합, 마지막으로 닿은 곁종 | 구역 수복 상태는 울린 곁종에서 계산한다 |
| 7 | 꺾은 도편수 집합, 박은 쐐기 수 | 쐐기를 들었는지는 꺾은 수 − 박은 수(0 또는 1), 그을음 단은 3 − 박은 수로 계산한다 |
| 8 | POI 발견·완료(여섯 스테이지를 통틀어 104곳), 상자 개봉, 식은 쇠문, 지금 스테이지에서 처치한 정예 생성점 집합, 이미 보상을 준 파도·굴의 생성 자리 집합 | 자리의 표기는 `<파도 ID>:<단계>:<순번>` |
| 9 | 지금 스테이지의 지도 자취(8 m 격자 방문 비트). 다른 스테이지의 것은 `stage.away`에 있다 | 128×128비트 = 2,048바이트, base64로 2,732자 `[계산]` |
| 10 | 가르침 진행(본 힌트, 끓음 잠금 해제) | |
| 11 | 엔딩을 봤는지, 최고 등급 | |
| 12 | 전리품 난수 스트림의 상태 | |

나중에 더한 것은 모두 **선택 칸**이다. 없는 저장은 처음 값으로 읽고, 처음 값이면 적지 않는다. 그래서 버전은 1 그대로이고, 못골만 있던 때의 저장도 고치지 않고 이어진다(`tools/checks/pondSaveV1.ts`).

| 선택 칸 | 내용 |
|---|---|
| `tally` | 처치와 주운 장비의 수. 결과 화면만 쓴다 |
| `falls` | 회차에서 쓰러진 수(1~9,999). 화면에만 쓴다 |
| `yardFalls` · `otherFalls` | 한 터에서 이어 쓰러진 수. 앞은 숯어미, 뒤는 솥지기, 큰풀무, 종의 혀 1막. 지난 싸움의 상처를 정한다 |
| `wedgeFrom` | 손에 든 쐐기를 준 도편수 |
| `stage` | `{ now, cleared, away }`. 지금 선 스테이지, 깬 스테이지, 떠나온 스테이지마다의 `trail`과 `deadElites`. 읽는 것은 `src/sim/save/stageCodec.ts` |
| `job` | 직업. 담금장이면 적지 않는다. 모르는 값은 담금장이로 읽고 고친 항목으로 적는다 `[확정·2026-12-27 사용자 요청]` |
| `growth` | 능력치, 스킬의 단계와 갈래, 지속 효과, 끼운 다섯 부위, 보관함 48칸, 재료와 물건, 빠른 칸 4, 넷째 스킬 칸, 지도의 표식 24개, 줍자마자 분해하는 등급(`autoSalvage`. 끄면 적지 않는다) |
| `trade` | 마을 상점: 들임 번호, 들인 때의 레벨, 들인 뒤의 틱, 팔린 진열의 번호, 재료의 남은 수 |
| `echo` | 되울림: 지금 단계, 연 단계, 이번 단계에서 꺾은 이와 보상을 받은 제단·굴, 얻은 이름쇠(많아야 40), 틱, 처치. 시작한 적이 없으면 적지 않는다 `[확정·2026-12-27 사용자 요청]` |
| `growth.mastery` | 벼린 단: 단, 다음 단까지 모은 경험치, 네 갈래의 점수. 모은 것이 없으면 적지 않는다 |

`echo`와 `growth.mastery`는 `src/sim/save/echoCodec.ts`가 읽는다. `echo`는 엔딩을 보고 쐐기 셋을 박은 저장에만, `mastery`는 엔딩을 본 레벨 12의 저장에만 뜻이 있고 아니면 그 칸만 버린다. 장비의 레벨은 `echo.open`이 정하는 상한(`itemLevelMost`)까지 받는다. 되울림을 시작하면 `chests`, `deadElites`, `spentSpawns`를 비우고 그 단계의 것으로 다시 쓴다. `done`, `found`, `foremen`은 이야기의 것이라 그대로다.

`growth`는 `src/sim/save/growthCodec.ts`가 읽는다. 능력치의 합이 레벨이 준 점수를 넘으면 모두 0으로, 스킬 점수가 넘으면 단계·갈래·지속 효과와 점수로 배운 스킬을 거두고 점수를 돌려준다. `growth`가 통째로 깨졌으면 그것만 버리고 회차는 살린다. 다른 직업의 고유 스킬과 레벨이 모자란 고유 스킬은 버리고 고친 항목으로 적는다.

첫 고유 스킬은 읽을 때가 아니라 앱이 저장을 연 뒤 `withJobSkill`(`schema.ts`)로 준다. 새 회차는 `createNewSave(시드, 직업)`이 준다. 직업 없이 만든 저장(연습장, 시험)에는 주지 않아 옛 해시가 그대로다.

`trade`는 `src/sim/save/tradeCodec.ts`가 읽는다. 진열의 장비는 적지 않는다. 회차 시드와 들임 번호로 만든 따로 난수에서 늘 같게 나오므로 전투와 전리품의 스트림을 건드리지 않는다. 꾸러미만 전리품 스트림을 쓴다. 틀린 값은 범위 안으로 고치고, 칸이 통째로 깨졌으면 첫 들임으로 돌아간다. 되살 것은 저장하지 않는다.

**`stage`가 없는 저장**은 스테이지를 나누기 전의 것이다. 버전은 1 그대로이고 읽을 때 짐작한다.

| 정하는 것 | 규칙 |
|---|---|
| 깬 스테이지 | 꺾은 도편수의 땅(박지 않은 쐐기의 주인은 뺀다), 옛 종지기를 꺾었으면 거리, 쐐기 셋을 박고 엔딩을 봤으면 거리와 대주조당. 이 가운데 하나라도 있거나 쐐기문 종을 울렸으면 못골도 깼다 |
| 지금 스테이지 | 거리나 굴 안에서 멈췄으면 그 입구의 땅 → 든 쐐기의 받침이 있는 땅 → 마지막으로 닿은 옛 곁종의 땅(열려 있을 때) → 아직 깨지 않은 첫 땅 |
| 버리는 것 | 지도 자취와 처치한 정예. 옛 지도의 자리라 맞지 않는다 |

`stage`가 있는 저장은 `inspectStage`가 본다. 아직 열리지 않은 스테이지에 서 있으면 깨지 않은 첫 땅으로 고친다. 옛 지도에서 차례를 건너 꺾어 **든 쐐기의 받침이 있는 땅에 선 회차와 되울림의 회차는 고치지 않는다**. 건널 때는 `moveSave`(`src/sim/stage/stage.ts`)가 떠나는 땅의 자취와 정예를 `away`에 접고 가는 땅의 것을 편다. 엔딩을 적는 `withEnding`은 `cleared`를 여섯으로 채운다.

형식의 정본은 `src/sim/save/schema.ts`의 `SaveData`(버전 1)이다. 이름만으로 알 수 없는 뜻은 다음이다.

- `xp`는 지금 레벨에서 모은 만큼이다. 누적값이 아니다.
- `rattles.worn`은 늘 3칸이고, 아직 없는 고리의 칸은 null이다.
- `spentSpawns`의 단계와 순번은 0부터 센다.
- 다른 항목에서 따라 나오는 것은 불러올 때 채우고 고친 항목으로 적는다: 울린 곁종과 꺾은 도편수의 터는 `done`, `done`과 `chests`는 `found`, 곁종을 울렸으면 `boilUnlocked`, 마친 곳이나 연 상자가 있으면 `coldGateOpen`. 꺾지 않은 도편수의 터는 `done`에서 뺀다. `exportSave`도 이 관계를 지켜야 한다.

집합은 ID 순으로 정렬해 쓴다. 같은 상태는 같은 문자열이 된다.

**굴과 덤** `[확정·2026-12-27 사용자 요청]`: 선택 칸 둘을 더했다. 저장 버전은 1 그대로이고, 쓴 적이 없으면 칸도 없어 옛 저장의 글이 바뀌지 않는다. 검사는 `src/sim/save/delveCodec.ts`다.

- `delve?: { entered, won, at? }` — 들어간 횟수(카드의 시드), 깬 횟수, 굴 안에서 저장했으면 그 입구. `at`이 있으면 그 입구 앞에서 열고, 20 m 떠나면 지운다.
- `gifts?: 1~5` — 지킨 수레가 약속한 상점의 덤.
- `goals?: { counts?, done?, title?, glow?, records? }` — 공적의 셈, 이룬 단계, 단 칭호와 벼림빛, 기록판. 안의 칸도 처음 값이면 없다. 바닥 없는 거푸집의 판은 저장하지 않는다.
- `quests?: { next, cells, tickets, spent, finished, caught, favors }` — 의뢰판의 종이 넷과 다음 번호, 의뢰 표와 쓴 표, 마친 수, 잡은 현상범, 사람마다의 부탁(`done`과 하는 중이면 `have`). 손대지 않은 판이면 없다. 읽을 수 없는 종이는 버리고 새 종이로 채운다. 선 현상범과 바닥의 되찾을 물건은 저장하지 않는다.
- 굴의 방과 벌어진 사건은 저장하지 않는다.

**거리** `[확정·2026-12-27 사용자 요청]`: 선택 칸 `street?: { entered, rung?, read?, chests?, elites?, inside? }`. 버전은 1 그대로이고 들어간 적이 없으면 칸도 없다. `chests`는 0~7, `elites`는 거리의 생성점 번호다. `inside`면 거리에서 연다. `delve.at`이 있으면 `inside`를 버린다. 거리의 지점 ID는 `world.found`·`done`·`chests`, `bells`에 적지 않는다. 검사는 `src/sim/save/streetCodec.ts`다.

### 12.2 저장하지 않는 것과 이어 하기 상태

| 저장하지 않는 것 | 불러오면 |
|---|---|
| 플레이어 위치 | 항상 지금 스테이지에서 마지막으로 닿은 곁종. 없으면 그 스테이지의 어귀. (죽었을 때의 부활 위치는 [01](01-game-design.md)의 규칙을 따른다) |
| 못물병 회분, 열기, 뜨임 | 못물병 가득, 열기 0, 뜨임 없음 |
| 적의 위치, 무리별 비활성 시작 틱, 재생성 타이머 | 일반 적은 모두 다시 생긴다 |
| 담금통 타이머 | 모두 차 있다 |
| 지면의 전리품의 자리 | 가방의 빈칸에 넣은 것으로 적는다. 자리가 없으면 적지 않는다 |
| 받침에 끼운 쐐기, 쐐기의 열 | 쐐기는 다시 손에 있다 |
| 시렁의 제시안 | 다시 계산한다(5.1절) |
| 1회성 전투(굴, 제단, 도편수)의 중간 상태 | 처음부터. 종의 혀는 사망하면 막 단위다. 이어 하거나, 걸어서 터를 벗어나거나, 쓰러진 뒤 터 가운데에서 80 m 넘게 떠나면 1막부터. 굴과 제단에서 이미 보상을 준 자리는 8번에 남는다 |

**굴의 월드** `[확정·2026-12-27 사용자 요청]`: 굴은 다른 sim이 아니다. `run.delve`가 있으면 `ctx.world`(`src/sim/delve/world.ts`의 `liveWorld`)가 `run.delve`의 시드로 지은 굴을 돌려준다. 굴의 `land`는 null이고 좌표는 스테이지와 겹치므로, 땅의 자리를 보는 규칙은 `run.delve`를 먼저 본다. 습격받는 수레의 충돌체도 `liveWorld`가 덮는다. 상태에서 월드가 정해지므로 재생의 해시가 같다. 무리의 구성과 사건의 차례는 `hash`로 뽑고 전투의 난수를 쓰지 않는다.

**거리의 월드** `[확정·2026-12-27 사용자 요청]`: `run.street.inside`면 `liveWorld`가 `streetWorld()`(`src/sim/street/world.ts`)를 돌려준다. 지도가 하나라 한 번만 짓는다. 굴과 달리 `land`가 있어 무리, 지점, 보스의 터의 규칙이 골짜기와 같이 돈다. 무리의 상태는 `run.street.land`에 따로 있고 `state.land`는 늘 지금 스테이지의 것이다. 거리는 다섯째 스테이지의 계단으로만 드나든다. 지금 선 땅의 무리와 울린 종은 `landHere(state)`(`src/sim/world/land.ts`)로 읽는다. 진행(꺾은 도편수, 그을음, 문)은 `state.land`에서 읽는다. 좌표가 골짜기와 겹치므로 자리로 묻는 규칙은 `run.street?.inside`를 먼저 본다.

### 12.3 자동 저장

- 시점: 식은 쇠문이 열린 때 · 곁종에 닿을 때 · 못골 제단에서 스킬을 얻은 때 · 도편수 처치와 쐐기 의식 직후 · 레벨업, 선택(문양, 방울), 장비 변경, 분해 직후 · 안전 상태에서 60초(3,600틱)마다.
- 상자를 연 때(`chest`)와 쐐기를 끼우거나 박은 때(`wedge`)에도 저장한다. 바닥의 장비는 가방에 넣어 적으므로 줍기 전에 창을 닫아도 잃지 않는다. 상자를 열어도 저장하지 않던 앞의 규칙은 2026-12-26에 바꿨다.
- 비문을 읽은 때(`plate`), 종의 혀와의 싸움이 열리기 직전(`bossFight`), 능력치·스킬·재벼림·물건·이동의 명령 뒤에도 저장한다. 가방의 정리, 잠그기, 빠른 칸, 지도의 표식은 저장을 부르지 않고 다음 저장에 실린다.
- 주기 저장은 안전 상태에서만 한다. 되살아난 직후에도 한다.
- 스테이지를 깬 때와 건너기 직전에도 저장한다(`stage`). 건널 때는 app이 그 저장을 `moveSave`로 고쳐 쓰고 새 지도를 그 저장으로 연다. 여섯 스테이지가 같은 칸을 이어 쓴다.
- sim은 `saveRequested`만 낸다. app이 프레임 끝에 `exportSave()`를 한 번 불러 저장소에 쓴다. 한 프레임에 요청이 여럿이어도 쓰기는 한 번이다.
- **엔딩은 월드 플래그를 바꾸지 않는다.** 종의 혀와 싸우는 동안과 꺾은 뒤에는 저장 요청을 무시한다. 죽거나 터를 벗어나 싸움이 풀리면 다시 저장한다. 엔딩이 끝나면(`done`) `src/app/endingFlow.ts`가 저장된 문자열을 다시 읽어 11번만 한 번 고쳐 쓴다(`src/sim/save/ending.ts`의 `withEnding`). 저장된 회차가 다르면 건드리지 않고, 다른 탭 때문에 쓰지 못하면 화면에 알린다. 그래서 칸은 종의 혀 직전 상태로 남는다.

### 12.4 저장소와 실패 처리

| 키 | 내용 |
|---|---|
| `soedureum.save` | 현재 저장 |
| `soedureum.save.prev` | 직전 저장. 새로 쓰기 전에 현재 값을 옮긴다. 60초 주기 저장에서는 옮기지 않는다. 다만 올리거나 고쳐서 읽은 원본은 주기 저장에서도 옮기고, 옮기지 못하면 덮어쓰지 않는다 |
| `soedureum.save.broken` | 깨진 저장의 원문. 불러올 때와 덮어쓰기 전에 남긴다 |
| `soedureum.settings` | 설정(12.6절) |
| `soedureum.run` | 화면이 쓰는 회차의 메모: 본 새 안내(`hints`), 만난 적과 보스의 ID(`foes`). 도감의 차례와 묶음은 `src/ui/tidy/foes.tsx`, 이름과 글은 `src/ui/foeStrings.ko.ts`에 있다. 잃어도 지장이 없다(`src/app/runNotes.ts`) |
| `soedureum.loadout` | 연습장에서 고른 메머리와 방울. `{ version: 1, head, rattle }` |

| 상황 | 처리 |
|---|---|
| 쓰기 실패(용량, 권한) | 경고를 띄우고 게임은 계속한다. 다음 시점에 다시 쓴다. 제목 화면에도 "저장할 수 없음"을 표시한다 |
| JSON이 깨짐, 필수 항목이 없거나 종류가 다름 | 원문을 `soedureum.save.broken`에 남기고 `prev`로 불러온 뒤 그 사실을 알린다. 둘 다 안 되면 새로 시작만 연다. 깨진 저장은 `prev`로 옮기지 않는다 |
| 쓸 상태를 고쳐야만 쓸 수 있음 | 게임의 결함이다. 개발과 검증 빌드, 시험에서는 던진다. 배포 빌드는 직전 저장을 `prev`에 남기고 쓴 뒤 고친 경로를 `repairs`로 돌려준다 |
| 마지막으로 본 뒤 다른 탭이 저장을 바꿈 | 덮어쓰지 않고 `conflict`를 돌려준다. 다시 불러와야 쓸 수 있다 |
| 없는 ID, 범위를 벗어난 값 | 불러올 때 검사 함수가 항목마다 고친다. 없는 장비·방울은 버린다. 접사를 버리면 등급을 남은 수에 맞추고, 쓸 수 없는 장착 장비는 시작 장비로 바꾼다. 앞뒤가 안 맞는 진행(박은 쐐기 > 꺾은 도편수)은 저장이 깨진 것으로 본다 |
| 저장이나 `prev`의 버전이 코드보다 높음 | 불러오지 않고 덮어쓰지도 않는다. 새 판으로 열라고 안내한다 |
| 저장 공간 유지 | 첫 저장 때 `navigator.storage.persist()`를 요청한다. 거절돼도 계속한다 |

- 제목 화면은 이어 하기 / 새로 시작(덮어쓰기 2단계 확인) / 설정이다.
- **두 번째 탭**: 시작할 때 같은 출처의 잠금 하나를 잡는다(Web Locks API. 이름은 구현 시 `lib.dom.d.ts`로 확인). 잡지 못하면 경고하고 그 탭은 저장하지 않는다. 잠금 API가 없으면 `BroadcastChannel`로 먼저 연 탭이 있는지 묻는다. `src/app/autosave.ts`가 만들었다. 새로 고치면 앞 페이지가 잠금을 놓기까지 걸리므로 250 ms 간격으로 네 번 묻는다. `BroadcastChannel`은 만들지 않았다. 잠금 API가 없는 브라우저는 그냥 열고 위의 `conflict`로만 막으며, 두 탭이 같은 순간에 쓰는 것은 막지 못한다.

### 12.5 버전과 마이그레이션

- `migrations[n]`은 버전 n의 자료를 n+1로 바꾸는 순수 함수다. 불러올 때 현재 버전까지 차례로 적용하고, 원본은 `prev`에 남긴다.
- 버전을 올리는 때: 저장 형식이 바뀔 때, 저장에 들어가는 ID가 바뀔 때, 생성점 번호가 바뀔 때. 마지막 경우의 마이그레이션은 `deadElites`를 비운다.
- 버전마다 실제 저장 예시 파일을 하나씩 남겨 마이그레이션 테스트의 입력으로 쓴다. 버전 1의 예시는 `src/sim/save/examples.ts`에 있고, 실제 게임이 아니라 `randomSave.ts`가 만든 상태다. 버전이 1뿐이라 마이그레이션 단계는 아직 비어 있다.

### 12.6 설정

설정 항목과 기본값의 정본은 [01](01-game-design.md)이다. 형식은 다음과 같다.

```ts
// src/app/settings.ts
interface Settings {
  version: 2                      // 1에 저장된 거리 28은 새 기본 20으로 옮긴다
  display: { gamma: number; readable: boolean; quality: 'low' | 'medium' | 'high'; fullscreen: boolean; cameraDistance: 20 | 24 | 28 | 32
             colorAid: 'off' | 'redGreen' | 'blueYellow' }                                    // gamma 0.8~1.4
  motion: { shake: number; cursorLead: boolean; hitFlash: number; slowmoLook: boolean }      // 0~1
  controls: { bindings: Record<ActionId, string>; chargeToggle: boolean; assist: boolean }
  view: { uiScale: number; cursorSize: 1 | 2 | 3; cursorContrast: boolean; hudDetail: boolean  // uiScale 0.8~1.5
          miniMap: 'off' | 'small' | 'large'; guideLights: boolean }
  seen: { light: boolean; brightness: boolean }   // 처음 한 번만 보이는 화면. 기본값으로 되돌려도 남는다
  sound: Record<'master' | 'sfx' | 'ambience' | 'music' | 'ui', number> & { muted: boolean } // 0~1
}
```

읽기와 쓰기는 `src/app/settings.ts`가, 게임에 거는 일은 `src/app/options.ts`가 한다. 항목마다 따로 검사해 틀린 것만 기본값으로 바꾼다. 소리의 기본값은 전체 0.7, 나머지 갈래 1이다. M1의 소리 기록은 같은 키와 형식이라 그대로 읽힌다. M1의 메머리와 방울을 새 회차로 옮기는 함수(`src/app/m1Records.ts`)는 있지만 게임이 부르지 않는다. 쓸지 지울지는 정하지 않았다.

설정 가운데 sim이 아는 것은 `assist` 하나다(`setAssist` 명령). 모으기 토글은 input이 `heavy`의 누름과 뗌으로 바꿔 보낸다. 전체 화면은 사용자 동작 안에서만 켤 수 있어 제목 화면에서 시작을 누를 때 청한다. 회차를 새로 시작해도 설정은 남는다.

## 13. UI 구조

### 13.1 signals 브리지

UI가 아는 sim은 브리지 셋(`src/ui/bridge.ts` 전투, `pondBridge.ts` 회차, `growthBridge.ts` 성장)이 만든 시그널뿐이다. sim은 signals를 모른다.

| 규칙 | 이유 |
|---|---|
| `ui.publish`를 프레임당 한 번 부르고 그 안에서 `batch()` 하나로 쓴다 | 배치 밖의 쓰기는 의존하는 계산을 바로 돌린다 `[출처: signals 문서]` |
| 원시값만, 화면에 보이는 해상도로 양자화해 쓴다 | 같은 값은 갱신을 일으키지 않는다 `[출처: signals 문서]` |
| 매 프레임 새 객체나 배열을 넣지 않는다. 가방 같은 목록은 이벤트가 있을 때만 참조를 바꾼다 | 새 참조는 매번 다시 그리게 한다 |
| 재사용 대기 같은 연속 움직임은 시작할 때 한 번 값을 바꿔 CSS 애니메이션으로 돌린다. 일시 정지하면 `animation-play-state`로 멈춘다 | DOM 쓰기를 줄인다 |
| 모듈 수준의 `effect`는 해제 함수를 보관했다가 HMR에서 부른다 | 해제하지 않은 effect가 쌓인다 |

| 시그널 | 양자화 |
|---|---|
| `health`, `healthMax` | `ceil`한 정수 |
| `heat` | 0~100의 0.5 단위 |
| `heatBand` | 열색 이름 |
| `boilLeft` | 0.1초. 멈춤 여부는 따로 `boilHeld` |
| `flask` | 0~3 |
| `temper0~2` | `종류:단계:남은 초(정수)` 문자열 |
| `skill0~2` | 남은 초(0.1 단위), 달군 형이 될지 |
| `useState` | `none` `quench` `interact` `locked` `cold` |
| `boss` | 생명 0.5% 단위, 남은 판, 종의 열기 |
| `edgeHints` | 이벤트가 바뀔 때만. 화면 위치는 render가 준 투영 결과로 CSS 변수에 쓴다 |

표는 전투 브리지의 대표 값이다. 전체 목록의 정본은 코드다. 메뉴의 명령은 `src/app/tidy.ts`가 `applyPaused`로 보내고, 거절된 까닭은 그 다음 그리기에서 읽어 화면에 알린다. 능력치를 쓰기 전의 견줌(미리 보기)은 sim과 같은 함수 `sheetOf`로 계산한다.

적 머리 위의 표식과 피해 숫자처럼 매 프레임 위치가 바뀌는 DOM은 시그널을 거치지 않는다. 미리 만든 요소 풀에 `transform`만 쓴다. 화면 좌표는 app이 render에서 받아 넘긴다.

### 13.2 화면 10개

구성과 전환의 정본은 [01](01-game-design.md)이다. 아래 표는 처음의 설계이고, 지금의 구현은 표 뒤에 적는다.

| 화면 | ID | sim | 여는 길 | 보내는 명령 |
|---|---|---|---|---|
| 제목 | `screen.title` | 없음 | 시작, 일시 정지에서 나가기 | — |
| 밝기 보정 | `screen.brightness` | 정지 | 첫 실행, 설정 | — |
| 설정 | `screen.settings` | 정지 | 제목, 일시 정지 | `setAssist` |
| 일시 정지 | `screen.pause` | 정지 | Esc, P, 자동 일시 정지 | — |
| 가방과 장비 | `screen.inventory`(장비·스킬·방울·문양 탭) | 정지 | Tab | `equip` `salvage` `setSkill` `pickEngraving` |
| 지도 | `screen.map` | 정지 | M | `travel` |
| 곁종 정비 | `screen.bellService` | 정지 | 울린 곁종에서 F | `wearRattle` `reforge` `pickEngraving` `equip` `setSkill` |
| 선택 | `screen.choice`(문양 2택, 시렁 3택 공용) | 정지 | 시렁에서 F, 문양 고르기 | `takeRattle` `pickEngraving` |
| 결과 | `screen.result`(사망, 엔딩 등급) | 정지 | `playerDied`, 엔딩 끝 | `revive` |
| 라이선스 | `screen.licenses` | 정지 | 설정 | — |

**지금의 구현** `[2026-12-26]`. `Screen`(`src/ui/gameUi.tsx`)은 한 번에 하나이고, 설정 묶음만 그 위에 겹친다.

| `Screen` | 화면 |
|---|---|
| `title` `loading` `none` `waiting` `lost` | 제목, 불러오기, 놀이 중, 땅을 기다림, 그래픽 장치를 잃음 |
| `pause` | 일시 정지. 소리 조절과 조작표가 함께 있다 |
| `inventory` | 정비 화면. 탭: 장비 `gear`, 능력치 `attributes`, 스킬 `skills`, 문양 `engravings`, 지도 `map`, 기록 `records`, 공적, 엔딩 뒤 되울림. 곁종에서 F로 열어도, I·U·K·J·M·L로 열어도 같은 화면이다. 곁종에서만 되는 일은 단추가 까닭을 적고 막힌다 |
| `choice` | 시렁 3택 |
| `plate` | 비문 |
| `dead` · `clear` · `ending` | 쓰러짐 · 1~5 스테이지를 깬 뒤(`stageSummary`) · 엔딩과 결과 |
| `ritual` | 쐐기 의식의 도면 |
| 겹치는 층 | 설정, 밝기 보정, 처음 한 번의 빛 안내, 라이선스(`src/ui/settings/optionsLayer.tsx`) |

**제목에서 다시 여는 길.** "새로 시작", "연습장", 엔딩 결과의 "이어 하기"는 주소의 해시 `#new`, `#practice`, `#again`을 붙이고 페이지를 다시 연다. 읽은 즉시 지우므로 새로 고치면 제목으로 돌아간다. `#new`는 묻지 않고 바로 시작하고, 첫 저장 때 옛 저장을 `prev`에 남긴다. `#again`은 저장된 회차를 바로 열어 종의 혀와 싸우기 전으로 돌아간다.

- 안전 상태가 아니어도 화면은 열리고 읽을 수 있다. 바꾸는 버튼만 막고 까닭을 적는다.
- 정비 화면의 탭은 처음부터 모두 보인다. 아직 못 쓰는 것은 여는 때를 적는다. 여는 때는 진행 상태에서 계산한다(`src/ui/openTabs.ts`).
- 지도 탭의 왼쪽에 스테이지 길(`src/ui/map/stagePath.tsx`)이 있다. 고른 곳으로 0.6초 눌러 떠난다.
- 쐐기 의식과 엔딩의 도면은 지도 탭이 아니라 `src/ui/ending`의 도면이 그린다. 도는 동안 sim은 멈춰 있다. 엔딩의 두 입력은 도면을 열기 전에 `endingInput`으로 `step`에 들어간다. 그동안 틱은 흐르지만 적과 규칙의 타이머는 멈춘다.

### 13.3 포커스와 문자열

- HUD에는 `pointer-events: none`을 주고 포커스 가능한 요소를 두지 않는다.
- 화면을 열면 첫 항목에 포커스를 주고 화면 밖으로 새지 않게 가둔다. 이동은 방향키와 WASD, 결정은 Enter와 Space, 닫기는 Esc다. 닫으면 포커스를 캔버스로 돌린다.
- 가로로 놓인 묶음(`data-row`) 안에서는 좌우로, 묶음 사이는 위아래로 옮긴다. Tab은 모두 거친다.
- 화면 밖의 적 표식은 브리지가 플레이어에서 잰 거리와 화면비로 계산한다(거리는 설정의 값, 피치 46°, 시야각 30°의 근사. 상수는 `src/shared/camera.ts`). 카메라의 커서 선행은 넣지 않고, 그만큼 8%를 넘어간 적만 화면 밖으로 친다.
- 문자열은 `data/strings.ko.ts`와 UI의 `*Strings.ko.ts` 표에서만 가져온다. 컴포넌트에 한국어 문장을 직접 쓰지 않는다. 값이 들어가는 문장은 `{0}` 자리표시자를 쓰고, 키가 없으면 타입 오류가 나게 한다.
- 제목 서체로 표시하는 문자열은 표에서 `title: true`를 붙인다. 제목 서체 문자 검사(18.2절의 6번)가 이 표시를 본다.
- Preact 11에서는 `style={{ width: 100 }}`에 px가 붙지 않는다. 단위를 문자열로 적는다. `useRef()`에는 초깃값을 준다 `[출처: Preact 11 업그레이드 안내]`.

## 14. 입력

### 14.1 웹 입력 규칙 (T-35)

1. 키 판정은 `KeyboardEvent.code`로 하고 화면에는 물리 키 이름을 적는다. `key`가 `'Process'`로 오면 "한/영 키로 영문 전환" 안내를 띄운다. v1에 문자 입력 칸은 없다.
2. Ctrl·Alt·Meta가 눌린 입력은 게임이 무시한다. 이 세 키와 Shift는 기본 배정에 쓰지 않고, Ctrl·Alt·Meta는 재설정에서도 제외한다.
3. 마우스 버튼의 동작(약공격, 강공격)도 키로 재설정할 수 있다.
4. 캔버스에서 `contextmenu`, `wheel`, Space, Tab, 드래그 선택, 뒤로 가기 동작을 막는다. Pointer Events와 포인터 캡처를 쓴다. 포인터 락은 쓰지 않는다.
5. HUD는 포인터와 포커스를 받지 않는다. 메뉴 안의 이동은 방향키와 WASD로 하고, 메뉴를 닫으면 포커스를 캔버스로 돌린다.
6. 전체 화면 버튼을 둔다. 전체 화면에서 Esc는 브라우저가 전체 화면을 푸는 데 먼저 쓰므로 일시 정지는 Esc와 P 둘 다에 배정한다.

### 14.2 입력에서 명령까지

```text
DOM 이벤트 → 바인딩 표(code → ActionId) → 누름 상태와 순간 입력 큐 → 틱마다 Command[]
```

- 바인딩 표는 `ActionId → code` 하나씩이다. 마우스 버튼은 `Mouse0`, `Mouse2`처럼 적는다. 기본 배정은 [01](01-game-design.md)의 조작 표를 옮긴다.
- 넓힌 성장에서 더한 기본 키는 다음과 같다. 정본은 `src/input/bindings.ts`다.

| 키 | 동작 | 키 | 동작 |
|---|---|---|---|
| Q E R T | 스킬 1~4 | 1 2 3 4 | 빠른 칸 |
| Tab | 정비 화면(마지막에 본 탭) | I U K J | 장비, 능력치, 스킬, 문양 |
| G | 맡은 일. 판 앞이 아니어도 열린다 `[확정·2026-12-27 사용자 요청]` | O | 공적 `[확정·2026-12-27 사용자 요청]` |
| M · N | 지도 · 작은 지도의 크기 | L | 기록 |
| V | 바닥 장비 거르기(`setLootFilter` `next`) | B | 가방이 막혀 권할 때 `setAutoSalvage` `redCopper` |
| Q · E(화면 안) | 앞뒤 탭 | P, Esc | 일시 정지 |

- 화면 안에서만 듣는 두 동작은 놀이의 키와 겹쳐도 된다. 화면의 이동과 결정에 쓰는 키(방향키, WASD, Enter, Space 등)와 마우스 단추는 줄 수 없다.
- 재설정: 다음에 눌린 키를 받는다. 이미 쓰는 키면 두 동작의 키를 맞바꾸고 알린다. Esc는 재설정을 취소하는 키라 배정할 수 없고, 일시 정지의 Esc는 바꾸지 못한다(P는 바꿀 수 있다).
- 8방향은 W·A·S·D의 합으로 정하고, 반대 방향을 함께 누르면 0으로 친다. 화면 기준 방향을 월드로 바꾸는 일은 sim이 상수 회전으로 한다(W = 북동).
- 조준점은 app이 넣어 준 `pickGround(clientX, clientY)`로 얻는다. render가 흔들기 전 카메라로 플레이어 발 높이의 평면과 만나는 점을 계산한다. input은 결과를 1/32 m로 양자화한다.
- 포인터가 캔버스를 벗어나면 마지막 조준점을 유지한다. 포인터 캡처로 누른 채 나간 버튼의 뗌도 받는다.
- 선입력은 input이 아니라 sim에 있다(11.7절). input은 누른 사실만 보낸다.
- 창 전환이나 메뉴 열기에서는 누름 상태를 모두 지운다. 돌아왔을 때 키를 누르고 있어도 다시 눌러야 시작한다.

## 15. 오디오

### 15.1 구조

```mermaid
flowchart LR
  cueData[data/soundCues.ts<br/>큐의 매개변수] --> synth[audio/synth<br/>순수 함수 → Float32Array]
  synth -->|synth.worker| buf[AudioBuffer 보관함]
  ev[SimEvent] --> map[cueMap<br/>사건 → 큐와 변주]
  map --> voice[발음 풀] --> sfx & uiBus[ui]
  buf --> voice
  amb[soundscape<br/>바람·불·곁종의 웅웅거림] --> ambience & sfx
  view[SimView] --> director[music/director<br/>곡과 겹의 계획] --> player[music/player<br/>0.6초 앞을 예약]
  scores[music/scores<br/>악보 14곡] --> player
  buf --> player --> music
  sfx & ambience --> room[자리의 울림]
  sfx & uiBus & ambience & music & room --> master
```

- 짧은 효과음은 큐의 매개변수로 파형을 만드는 순수 함수다. `AudioContext`를 쓰지 않으므로 Node에서 검사할 수 있다. 시작 버튼을 누른 뒤 Worker에서 버퍼를 만들고 `AudioBuffer`로 재생한다. 오디오 파일은 없다.
- 이어지는 소리(바람, 불, 나방, 울리지 않은 곁종의 웅웅거림)는 미리 만든 버퍼를 `audio/soundscape.ts`가 이어 돌린다. 들리는 거리는 곁종 30 m, 불 14 m, 나방과 바람 12 m다. 보스전에서는 환경음을 0.6배로 하고, 큰풀무의 바람이 멎으면 환경음을 0.25배로 줄인다. 굴의 안(24 m)에서는 굴의 환경음으로 바뀐다.
- 버스는 발음 → sfx / ambience / music / ui → 큰 소리 뒤의 낮춤 → master의 차례이고 설정의 음량을 곱한다. ui는 낮춤을 지나지 않는다. master 끝에 리미터 역할의 압축기(문턱 −3 dB, 비율 20)를 두고 그 뒤에서 넘침을 막는다.
- **겹**: 때림의 큐는 때림, 몸통, 꼬리, 낮은 힘의 네 겹이다. 전투는 `synth/battleLayers.ts`, 자리와 보상은 `synth/placeLayers.ts`가 함께 쓰는 겹을 갖고, 환경음은 `synth/ambience.ts`가 만든다. 병렬 눌림으로 최고값을 크게 올리지 않고 몸통을 두껍게 한다.
- **벌**: 큐 표의 `takes`만큼 만들어 바로 앞과 다른 것을 울린다. 고르는 난수는 소리만의 것이라 sim과 섞이지 않는다. 모든 큐의 첫 벌을 먼저 만든다.
- **자리의 울림**: `synth/space.ts`가 지역 다섯, 굴, 음악의 방의 충격 응답을 만들고 `ConvolverNode`가 쓴다. 큐 표의 `wet`만큼 보낸다. 예고와 낮은 맥박은 0이다. 자리가 바뀌면 1.5초에 걸쳐 옮겨 간다.
- **음악**: 악보는 순수 데이터다. `notation.ts`가 적는 말, `placeTunes.ts`와 `fightTunes.ts`가 곡, `scores.ts`가 묶음이다. `director.ts`가 뷰를 읽어 곡과 겹을 정하고(시간은 틱으로만 센다), `player.ts`가 0.6초 앞까지 예약한다. 0.3초 넘게 늦은 음은 버리고 박자를 잇는다. 100 ms마다 이어 주므로 멈춘 화면에서도 곡이 흐른다. 함께 우는 음은 56까지다.
- **음악의 길**: 음악의 방(약 3.5초. 150 Hz 아래는 덜 보낸다) → 슬로모의 저역 거르개(1,200 Hz) → 낮은 힘의 비움 → 음악만의 낮춤 → 갈래.
- **악기**: `synth/instruments.ts`의 18종을 짧은 음 74개로 만들어 두고 3반음 안에서 옮겨 쓴다.
- Worker는 둘이다. 하나는 효과음, 하나는 음악의 방·악기·자리의 울림을 만들고 끝난다. 곡은 악기를 다 만든 뒤 시작한다.
- 출력은 48 kHz다. 짧고 밝은 것은 48 kHz, 약공격·담금·악기와 어두운 단발은 24 kHz, 환경음·곁종·먼동종과 어두운 악기는 12 kHz로 담는다. 12 kHz는 5 kHz 위가 없는 소리에만 쓴다.
- 메모리는 메머리 하나에 효과음 버퍼 397개 56.4 MB, 악기 74개 12.0 MB, 울림 7개 5.0 MB다 `[실측·2026-12-27]`. 상한은 60 · 12 · 5 MB다. 첫 조작 뒤 급한 큐(휘두름, 약공격, 예고, 피격, 강공격)의 첫 벌은 1.2초, 악기는 1.7초, 모든 큐의 첫 벌은 5.7초, 나머지 벌까지 7.1초에 끝났다(개발 장비의 Chrome에서 한 번).

| 소리 | 만드는 방법 |
|---|---|
| 무기 타격 | 떨어지는 낮은 힘, 짧은 잡음, 때린 막대와 판의 배음, 부스러기 |
| 종 | 비정수배 배음마다 감쇠 시간이 다른 사인파의 합 |
| 증기 | 대역이 내려가는 잡음 |
| 바람 | 갈색 잡음 + 저역 필터 + 느린 변조 |
| 줄·나팔·합창 | 한 음에 3~7명이 조금씩 어긋나 겹치고, 모음과 몸통의 공명으로 거른다. 이어 켜는 음은 가운데를 되풀이한다 |

### 15.2 사건에서 큐로

큐의 목록과 성격은 [02](02-world-and-content.md)가 정본이고 40개 이하다. `cueMap`은 이벤트 하나를 큐 ID와 변주 값으로 바꾸는 표다.

- 타격음은 D 단조 5음계(D F G A C)에서 한 음씩 오른다. 음은 audio가 세는 연속 적중 수로 정한다. 적중이 있는 휘두름마다 1 늘고, 마지막 적중 뒤 90틱이 지나면 0으로 돌아간다. 3연타의 번호와는 별개다.
- 같은 큐의 반복감은 `fx` 스트림으로 음높이 ±3%, 세기 ±10%를 흔들어 줄인다 `[가설·M1]`. 음계의 음은 흔들지 않는다.
- 38개 큐를 모두 만들었다. 적의 예고음은 음높이를 흔들지 않는다. 스킬, 장비, 방울, 문양의 소리는 7.2절의 이벤트가 낸다. **사람이 듣지 않았다.**
- 적의 예고는 슬로모 동안 재생 속도가 3분의 1이 된다.
- 위치가 있는 소리는 화면의 좌우로 좌우 균형을, 거리로 세기를 정한다. 듣는 위치는 카메라가 아니라 플레이어다.

### 15.3 동시 발음과 멈춤

| 규칙 | 값 |
|---|---|
| 큰 소리 뒤의 낮춤 | 담금 −10 dB 450 ms, 피격 −6 dB 150 ms, 강타격 −4 dB 120 ms `[가설·M1]` |
| 음악만의 낮춤 | 예고 −9 dB, 끓음 시작 −8, 끓는 동안 −4, 화면 밖 사격 −8, 완벽 회피와 피격 −6, 방패에 막힘 −4. 그 소리가 우는 동안이고 80 ms에 내려 400 ms에 올린다 `[가설·M5]` |
| 음악의 낮은 힘 비움 | 때림이 울리는 100~600 ms 동안 150 Hz 아래만 −5(약공격)~−12 dB(담금) `[가설·M5]` |
| 전체 동시 발음 | 24 `[가설·M1]`. 이어 도는 소리는 세지 않는다. 넘으면 우선순위가 낮고 오래된 것부터 30 ms에 걸쳐 끈다 |
| 같은 큐 | 큐 표의 `most`. 기본 3 `[가설·M1]`, 곁종 9(종은 28구이고 음은 아홉이다), 가로등 6. 같은 틱의 같은 큐는 하나로 합치고 세기만 조금 올린다 |
| 우선순위 | 플레이어의 위험(예고, 피격, 끓음의 시작과 끝) > 내 타격과 담금 > 적 > 환경 |
| 일시 정지 | `AudioContext`를 멈춘다. 멈춘 화면에서 음량을 바꾸면 들어 볼 수 있게 짧은 소리는 약 0.7초, 환경음은 약 1.6초, 음악은 약 2.6초 켠다. 정비 화면처럼 메뉴 소리가 필요한 화면에서는 컨텍스트를 두고 싸움의 소리만 얼리며, 효과음 0.8배, 환경음 0.6배, 음악 0.8배로 낮춘다. 제목 화면의 음악은 낮추지 않는다 |
| 자동 일시 정지 | 컨텍스트를 멈춘다 |

자동 검사는 모든 큐의 길이, 피크, 대역별 에너지가 02의 표가 적은 범위 안인지, 이어 도는 소리의 이음매와 안쪽에 끊김이 없는지, 값에 NaN이 없는지만 본다. 듣기 좋은지는 사람이 판정한다([07](07-roadmap.md)의 세션표).

## 16. sim → render 계약

render 내부는 [05](05-rendering-design.md)가 정한다. 이 절은 render가 읽을 수 있는 것과 읽는 방법만 정한다.

월드는 `createRenderer(canvas, world, settings)`로 한 번 받는다. M0의 `world`는 `SimWorldView`에 장면의 땅(`ground: { x, z, size }`), `districts`, `structures`, `colliders`를 더한 `RenderWorld`(`src/render/types.ts`)다. sim이 월드를 만드는 M2에서 `DeepReadonly<SimWorld>`(8.3절) 하나로 합친다. Worker로 보내는 충돌체 배열은 문을 뺀 충돌체마다 `kind`(원 0, 박스 1), `x`, `z`, `halfX`, `halfZ`, `facing`, `bottom`, `top`의 8칸이다.

### 16.1 읽기 전용 뷰

| 묶음 | 필드 | 설명 |
|---|---|---|
| 개체 공통 | `alive, gen, id, x, y, z, facing, px, py, pz, pfacing` | `p`가 붙은 것은 직전 값 |
| 동작 | `motion, motionTick, motionTicks, frozen` | 동작 이름과 진행. `frozen`이면 히트스톱 중 |
| 적 | `health01, medium, elite, plates, platesMax, shield, statusMask, executable` | `hidden?`은 숨은 몸, `aware?`는 감지했는가. `executable`은 지금 열기로 처형 가능한가. `statusMask`는 `1 << STATUS_IDS의 순번`을 더한 값. 동작 이름은 `공격 ID.windup`, `.strike`, `.recover` |
| 예고 | `alive, gen, attack, shape, x, z, facing, ground, elapsed, total` | 적의 필드가 아니라 `hazards` 풀(6.2절)을 읽는다. `ground`인 것만 그린다. 채움은 `elapsed / total`이고 히트스톱과 슬로모가 반영돼 있다 |
| 플레이어 | 동작은 13가지(`PlayerMotion`). `heat, band, boil: { state, left01 }, quenchTarget, quenchRadius, lightRadius, wedgeInHand, wornRattles, head` | `heat`는 0~1,000. `lightRadius`는 목표값. 화면에서 따라가는 속도는 05. 생명, 못물병, 뜨임, 스킬(3~4칸), 모으기의 비율 `charge01`, 무적도 뷰에 있다. `stake?`(되울림 말뚝), `drain?`(빼앗기는 열기의 까닭), `benched?`(내려 둔 스킬의 재사용)는 있을 때만 있다 |
| 장판 | `alive, gen, kind, owner, x, z, facing, shape, left01` | `owner`는 `player` 또는 `enemy` |
| 나방 | 개체 공통 | 묶음 이름은 `moths`. 한 마리가 한 칸이다 |
| 투사체·드롭 | 개체 공통, 투사체 `radius`, 드롭 `tier, full` | 투사체의 `id`는 쏜 공격의 ID. `full`은 가방이 가득 차 줍지 못하는 드롭 |
| 월드 | `sootStage, banks: 열림 여부, districts: 점등 틱, gates, windZones` | 점등 틱은 `bellRung`의 틱이고 울리지 않았으면 `null`. 불러왔을 때는 아주 오래전 값 |
| 회차 | `run`(`RunData`): `safe, threatened, level, xp01, scrap, equipped, bag, stats, skills, rattles, rings, bells, lastTouched, done, chests, coldGateOpen, rackTaken, rackOffer, use, altar, kills, itemsTaken` | 전투 방에서는 `null`이다. `threatened`는 감지한 적이 12 m 안에 있는가. `use`는 F가 닿는 것 하나이고 `use.locked`는 잠긴 까닭(`foe` 적이 가깝다, `calm` 3초가 지나지 않았다, `null` 쓸 수 있다). `altar`는 파도를 치르는 동안만 있다. 넓힌 성장은 `run.growth`(`GrowthData`)에 모았다. `falls`, `wedgeFrom`, `wedgesDriven`, `wedge`도 있다. `use.kind`에는 비문 `plate`, 쐐기 `wedge`, 마을 사람 `npc`(그때 `use.npc`가 있다)가 있다. `run.trade`(`TradeView`)는 상점 셋 가운데 하나의 곁에 있을 때만 있고 아니면 `null`이다. `growth.atBell`은 울린 곁종 곁, `atForge`는 대장장이 곁까지, `atStash`는 보관지기 곁까지다 |
| 시설 | `world.facilities`: `gateHeat, chestsOpen, rattlesLeft, vatsEmpty, wedges, anvils?, bellPlates?` | 그릴 상태만 담는다 |
| 보스 | `phase, health01, plates, groggy01, guard01, wind01, bellHeat01, bellows?, tongue?` | `guard01`은 다시 덮인 판이 버티는 남은 시간, `wind01`은 재바람. `bellows`는 큰풀무의 바람, `tongue`는 종의 혀의 막과 눕는 동작 |
| 엔딩 | `ending`: `step, step01, bells, best, bell` | 없으면 `null`이다. 엔딩 동안에도 뷰의 나머지는 멈춘 값을 준다 |
| 시간 | `tick, worldTickAge, worldTickSpan` | 16.2절 |
| 고정 장면의 연출 | `fx: { strike, quench, pointLights, particles }` | sim의 뷰에는 없다. `look`과 `load`만 채운다. `quench`는 `tick, x, y, z, heat, radius` |

- render는 뷰를 고치지 않는다. 타입은 `DeepReadonly`이고, 개발·검증용 빌드는 첫 프레임과 멈춘 프레임에서 `draw` 앞뒤의 `sim.hash()`가 같은지 본다(`src/app/drawGuard.ts`).
- 뷰는 매 프레임 새로 만들지 않는다. sim의 풀을 읽기 전용 타입으로 보여 줄 뿐이다.

### 16.2 보간

```text
플레이어:         위치 = lerp(직전, 현재, alpha)
적·투사체·장판:  위치 = lerp(직전, 현재, (worldTickAge + alpha) / worldTickSpan)
```

- 보통 때는 `worldTickAge = 0`, `worldTickSpan = 1`이라 두 식이 같다. 슬로모 중에는 `worldTickSpan = 3`이고 `worldTickAge`가 0, 1, 2로 오른다. 세계 틱이 아닌 틱에는 적의 직전·현재 값을 건드리지 않는다. 그래서 3틱에 한 번 움직이는 적도 매 프레임 이어져 보인다.
- 각도는 짧은 쪽으로 보간한다.
- 순간 이동, 부활, 깨어남처럼 이어지면 안 되는 이동에서는 sim이 직전 값을 현재 값으로 맞춘다.
- 히트스톱 중인 개체는 직전과 현재가 같아 저절로 멈춘다. render는 `frozen`이면 절차 애니메이션의 시계도 멈춘다.

### 16.3 빛 중심과 이벤트

- 빛 중심은 보간한 플레이어 발 위치에서 2.8 m 위다. 메머리의 위치가 아니다.
- 이벤트는 프레임마다 한 번, 발생한 순서대로 넘긴다. render는 이벤트로 연출을 시작하고 지속 상태는 뷰에서 읽는다. 이벤트를 놓쳐도 다음 프레임의 화면이 틀리지 않게 하기 위해서다.
- 섬광의 시계, 화면 밀림, 카메라의 커서 선행은 render 전용이다. sim은 "언제 맞았는가"만 알린다.
- 동작 이름과 틱 길이는 sim이 정하고, 포즈는 render가 정한다. 동작이 화면에서 더 길어 보여도 판정 시점은 바뀌지 않는다.

## 17. 디버그 API와 시나리오

### 17.1 `window.__game`

개발 빌드와 검증용 빌드(`--mode verify`)에만 있다. 배포 빌드에서는 코드째 빠진다. 검증용 빌드를 따로 두는 이유는 압축된 코드로 성능을 재면서 디버그 API도 써야 하기 때문이다.

```ts
// src/app/debugApi.ts
interface DebugApi {
  step(n: number): void                       // 멈춘 상태에서 n틱 진행하고 한 번 그린다. look은 다시 그리기만 한다
  snapshot(): DebugSnapshot                   // JSON으로 바꿀 수 있는 요약
  exec(cmd: Command | MenuCommand | DebugCommand): void
  teleport(x: number, z: number): Promise<void>        // 청크가 준비되면 끝난다
  spawn(id: EnemyId, x: number, z: number, opts?: { medium?: Medium; elite?: EliteId; level?: number }): void
  setQuality(q: 'low' | 'medium' | 'high'): void
  lookReport(): Promise<LookReport>           // 화면 휘도 통계. 항목은 05
  // 아래는 검사 도구가 쓰는 보조 함수
  ready(): Promise<void>                      // 셰이더와 청크 준비가 끝날 때. 그리거나 재기 전에 기다린다
  perf(): { frames: number[]; cpu: number[]; sim: number[] }   // 부를 때마다 앞 구간을 닫아 돌려주고 새 구간을 연다(ms)
  exportReplay(): string; playReplay(json: string): Promise<number>    // 끝난 뒤의 해시
}
```

`snapshot()`에는 틱, 해시, 주소의 매개변수와 변형 이름, 플레이어의 위치·동작·열기(0~100)·끓음·빛 반경, 살아 있는 적의 목록(ID, 거리, 동작, 생명 비율, 매질. 가까운 순), 예고와 장판의 수, 그을음 단과 구역, 성능 요약, render의 통계가 들어간다. 플레이어의 생명과 뜨임, 진행 상태는 그 시스템과 함께 더한다. 에이전트는 화면을 보기 전에 이것부터 읽는다.

- `window.__game`은 준비가 끝나기 전에 생긴다. 도구가 "아직 준비 중"과 "시작하지 못함"을 가르기 위해서다.
- 고정 장면(`look`, `load`)은 `exec`와 `exportReplay`를 받지 않고 오류를 낸다.

### 17.2 URL 매개변수

| 매개변수 | 값 | 뜻 |
|---|---|---|
| `scenario` | 17.3절의 이름 | 장면을 고른다. 없으면 제목 화면 |
| `seed` | 정수 | 회차 시드. 월드 시드는 바뀌지 않는다 |
| `paused` | `1` | 멈춘 채 시작한다. `step(n)`으로 진행한다 |
| `quality` | `low` `medium` `high` | 품질 프리셋 |
| `ui` | `0` | DOM HUD를 숨긴다 |
| `heat` | 0~100 | 열기 |
| `soot` | 0~3 | 그을음 단 |
| `restored` | `0` `1` | 구역 수복 |
| `foes` | 0~40 | 적의 수. `layout=ring`이면 8까지. `arena`에서는 그 크기의 무리만 되풀이한다 |
| `cam` | `20` `24` `28` `32` | 카메라 거리(m). 기본은 20, `look`은 28 |
| `moment` | `quench` | 담금 직후의 순간. `look`에서만. 열기 25 이상, 적 2 이상이어야 한다 |
| `layout` | `ring` `behindWall` | 적과 구조물의 배치. `look`에서만 |
| `readable` | `1` | 가독성 강화 모드 |
| `bank` | `1` | 그을음 둑을 넣는다. `look`에서만 |
| `stage` | 1~6 | `pond`에서 열 스테이지. 기본 1. 앞 스테이지를 모두 깨고 막 들어선 저장으로 연다. `at`이 있으면 그 자리의 스테이지가 먼저다 |
| `head` | `broad` `pick` `twin` | `arena`의 메머리 계열. 기본 `pick` |
| `rattle` | `none` `downbeat` `twiceQuench` `spreadingTemper` | `arena`에서 단 방울. 기본 `none` |

룩 변형 V1~V15가 이 매개변수를 어떻게 묶는지는 [04](04-art-direction.md)와 [05](05-rendering-design.md)가 정한다. 기본값은 `look`이 중간·열기 0·적 7, `load`가 높음·열기 100·적 40이다. 모르는 값, 모르는 이름, 두 번 적은 이름, 그 장면에서 쓰지 않는 이름이 오면 기본값으로 넘어가지 않고 오류를 띄운다. 배포 빌드는 매개변수를 읽지 않는다. 잘못된 주소로 엉뚱한 장면을 재는 일을 막는다.

### 17.3 시나리오

| 이름 | 내용 | 생기는 때 |
|---|---|---|
| `look` | 룩 타깃 장면 | M0 |
| `load` | S2 부하 장면. 성능 스모크의 표준 전투 시나리오 | M0 |
| `arena` | 회색 방의 표준 교전 세트. 아래 규칙대로 되풀이한다 | M1 |
| `flash` | 연속 타격 둘, 완전 담금 5번, 뒤엉킨 싸움. 아래의 네 구간. 다섯째 `pond`는 이 장면이 아니라 못골의 기록을 쓴다 | M1 |
| `horde` | 실제 sim의 적 40체와 싸운다. 성능 검사가 쓴다 | M1 |
| `pond` | 본 게임의 무대. `stage=1~6`으로 스테이지를(기본은 못골의 새 회차), `at`으로 자리를, `soot=0~3`과 `wedges=0~3`으로 진행을 고른다. `restored=1`(울린 곁종), `gate=cold\|warm\|hot\|bright\|open`, `used=1`(쓴 상자·통·시렁)로 시설의 모습을 고른다. `at`의 값은 표 아래에 있다 | M2 |
| `world` | 시험용 월드. 스트리밍과 지형을 본다. `wide=1` | M2 |
| `ritual` | 따로 만들지 않았다. `pond`의 `at`과 `soot`, `wedges`로 본다 | — |
| `boss` | 따로 만들지 않았다. `pond`의 `at=mouth`와 `at=yard`가 대신한다 | — |
| `ending` | 앞 다섯을 깨고 쐐기 셋을 박고 대주조당의 곁종 다섯을 울린 레벨 11의 회차. 첫 틱에 엔딩이 열린다. 공통 매개변수(`seed` `paused` `quality` `ui`)만 받고 저장하지 않는다 | M4 |

시나리오는 저장소를 읽지도 쓰지도 않는다.

| 스테이지 | `pond`의 `at` |
|---|---|
| 숯막 숲 | `way` `stoke` `kiln` `vat` `altar` `logs` `ash` `mouth` `yard` `bank` |
| 찌끼벌 | `slag` `stack` `ladle` `cinder` `pipe` `mire` `mireBell` `keeper` |
| 식은 능선 | `ridge` `step` `stairs` `buttress` `lee` `wind` `rib` `bellows` |
| 대주조당 | `wedge` `yardGate` `frames` `arcade` `bellBack` `vault` `bellVat` `bell` |

- **공통**: `look`·`load`·`arena`·`flash`는 곁종 하나를 울린 상태(열기 상한 1,000)로 시작하고 가르침 힌트를 모두 끝난 것으로 둔다. 교전 봇도 같은 상태로 시작한다. 그러지 않으면 끓음이 열리지 않는다.
- **제목 화면에서 시작한 전투 방**은 같은 방을 사람에게 맞춘 것이다 `[가설·M1]`: 판의 크기를 3~5 · 6~9 · 12~18체에서 고르고, 판 사이는 360틱, 나오는 거리는 11~18 m, 첫 끓음의 창은 480틱을 기다린다. 봇과 관문이 재는 `arena`는 아래 값 그대로다. 사람은 달릴 길이 없어 650틱이 빈 시간이었고, 같은 수가 되풀이되면 지루하기 때문이다.
- **`arena`** `[가설·M1]`: 레벨 1, 아이템 레벨 1의 흑철 장비(접사 없음), 울림쇠(Q)와 풀무 숨(E)으로 시작한다. 소 4체 → 중 8체 → 대 15체를 되풀이한다. 마지막 적이 죽은 뒤 650틱에 다음 무리가 플레이어에게서 15~20 m 떨어진 곳에 나온다. 생명, 못물병, 충전 잠금, 열기는 무리 사이에 이어진다. 죽으면 가운데에서 생명과 못물병 가득, 열기 0으로 부활하고 첫 무리부터 다시 한다.
- **`flash`** `[실측·2026-12-25]`: 네 구간이 60틱을 사이에 두고 이어진다. `chain`(3,600틱, 쌍메 연속 타격), `pick`(1,200틱, 뾰족메 연속 타격), `quench`(300틱, 60틱마다 완전 담금 다섯 번), `melee`(3,600틱, 열다섯 체와 뒤엉켜 약·강공격, 스킬, 완전 담금, 처치, 피격이 겹친다). 연속 타격은 열기를 940에 고정하고 90틱마다 표적을 새로 세우며 접사가 없다. 표는 `src/app/battle.ts`와 `tools/browser/flash.ts`에 있고 테스트가 견준다. 섬광 시계를 끄면 `melee`가 떨어진다. `chain`과 `pick`은 시계를 꺼도 지나가므로 시계를 지키는 것은 `melee`와 단위 시험이다.

## 18. 검증

### 18.1 명령

| 명령 | 구성 | 언제 | 목표 시간 |
|---|---|---|---|
| `pnpm verify` | `biome ci .` → `tsc -b` → `vitest run` → `vite build` → 라이선스 허용 목록 검사 → 제목 서체 문자 검사 → 배포 빌드에 디버그 코드가 없는지 검사 | 모든 작업 단위의 끝. 통과해야 끝난 것이다 | 3분 이하 `[가설·M2]` |
| `pnpm verify:browser` | 검증용 빌드 → 룩 검사 → 성능 스모크 → 섬광 검사 | 화면이나 성능을 건드린 작업, 마일스톤 끝 | 10분 이하 `[가설·M1]` |
| `pnpm verify:bot` | 전체 봇 | 마일스톤 끝에만 | 30분 이하 `[가설·M4]` |
| `pnpm verify:pond` | 못골 완주 봇. 손 셋 × 시드 30개. 같은 도구로 스테이지 하나를 고른다: `node tools/bots/pond.ts [시드 수] [손,손\|all] [스테이지] [json\|-] [직업\|-] [detour]`. 스테이지는 `pond` `charWood` `slagFlat` `coldRidge` `sunkenStreet` `greatFoundry`이고, 못골 밖은 막 들어선 저장에서 잇는다 | 그 스테이지의 규칙이나 배치를 바꾼 작업, 마일스톤 끝 | 넓힌 지도에서는 재지 않았다 |
| `node tools/bots/ending.ts [시드] [손] [직업\|-] [저장을 남길 json\|-] [이을 저장 json\|-] [되울림의 단계]` | 못골에서 엔딩까지 스테이지 여섯을 차례로 가는 완주 봇. 단계를 주면 되울림 한 단계를 돈다. package.json의 스크립트로는 두지 않았다 | 진행이나 저장을 크게 바꾼 작업, 마일스톤 끝 | 넓힌 지도에서는 재지 않았다 |
| `pnpm verify:forest` | 숯막 숲의 봇. 손 셋 × 시드 30개. `verify:pond`에 `charWood`를 붙인 같은 도구다. 숯어미전만은 `node tools/bots/yard.ts`가 잰다 | 숲이나 숯어미의 규칙과 배치를 바꾼 작업, 마일스톤 끝 | 넓힌 지도에서는 재지 않았다 |

`verify:browser`는 `melee`를 다섯 시드로 재면서 섬광에만 약 24분이 걸려 목표 시간을 넘는다. 다른 일이 함께 돌면 더 걸린다 `[실측·2026-12-26]`. 모두 비대화형이고 스스로 끝난다. 실패하면 0이 아닌 종료 코드와 함께 어떤 검사의 어떤 값이 기준을 얼마나 벗어났는지 한 줄씩 적는다.

`verify:browser`는 이미 설치된 Chrome을 창이 보이는 채로, 소리를 끄고(`--mute-audio`) 구동한다. 자동화 라이브러리는 `playwright-core`(Apache-2.0, 브라우저 바이너리를 받지 않는다)다. M0에서 룩과 성능 검사를 끝까지 자동으로 돌렸다 `[실측·2026-12-25]`.

| 종료 코드 | 뜻 |
|---|---|
| 0 | 모든 검사 합격 |
| 1 | 기준에 못 미친 값이 있다 |
| 2 | 재지 못했거나 값을 믿을 수 없다 |

`node tools/browser/run.ts look`, `… flash`, `… perf`로 하나만 돌릴 수 있다. 옵션은 `--variants --phases --seeds --seconds --runs --quality --scene=load|horde --readable --dist --out`이고 결과와 캡처는 `artifacts/`에 남는다.

창을 숨기면 rAF가 제한돼 측정값이 틀어질 수 있다. 그런데 이 방법으로 띄운 Chrome 159(macOS)에서는 창을 가리거나 최소화해도 `visibilityState`가 바뀌지 않고 rAF도 느려지지 않았다. 그래서 도구는 창의 최소화 여부와 rAF 간격의 중앙값(20 ms 이하)으로 판단한다. 다른 창에 가려지기만 하고 rAF가 멀쩡한 창은 가려내지 못한다. 같은 까닭으로 자동 일시 정지는 playwright 없이 원격 디버깅으로 붙은 Chrome에서 확인한다.

### 18.2 검증기 9종

| # | 검증기 | 실행 | 대상과 방법 | 합격선 |
|---|---|---|---|---|
| 1 | sim 단위·속성 테스트 | `verify` | 규칙 함수의 단위 테스트, 무작위 명령열로 불변식 확인, 명령 기록 재생 | 전부 통과. 불변식은 18.3절. 재생 해시가 모든 600틱 구간에서 같다 |
| 2 | 전투 봇 | `verify`(축소 표본), `verify:bot`(전체) | 18.4절 | 지표와 합격선은 [03](03-balance.md) |
| 3 | 월드 검증기 | `verify` | 18.5절 | 모든 항목 통과 |
| 4 | 저장 왕복 | `verify` | 진행 상태 15가지와 무작위 상태를 저장 → 불러오기 → 비교. 옛 버전 예시 파일의 마이그레이션. 깨진 JSON, 없는 ID, 높은 버전. 지금은 만들어 낸 상태로만 본다. 실제 게임 상태의 왕복은 완주 봇의 저장으로 본다(`tools/bots/pondRun.test.ts`) | 12.1절의 12개 묶음이 같다. 깨진 입력에서 예외가 새지 않는다 |
| 5 | 라이선스 검사 | `verify` | 설치된 의존성 전체의 라이선스를 읽어 R-04([07](07-roadmap.md))의 허용 목록과 대조한다. 런타임과 개발 도구의 목록이 다르다 | 목록 밖 0건, 라이선스를 알 수 없는 패키지 0건 |
| 6 | 제목 서체 문자 검사 | `verify` | 문자열 표에서 `title: true`인 모든 음절을 KS X 1001의 2,350자와 대조한다. 글자 집합은 EUC-KR의 0xB0A1~0xC8FE를 `TextDecoder('euc-kr')`로 풀어 만든다(Node 24.22.2에서 2,350자가 나오는 것을 확인했다) | 밖의 음절 0개 |
| 7 | 룩 검사 | `verify:browser` | `scenario=look`의 변형마다 `ready()` → `step(1)` → `lookReport()` | [04](04-art-direction.md)의 수치 합격 기준 |
| 8 | 성능 스모크 | `verify:browser` | `scenario=load`를 60초 돌린다. M2부터 고정 카메라 경로를 더한다. M5에는 2시간 구동 | T-03의 두 기준. M5: 강제 GC 뒤 힙이 10분 시점보다 10% 넘게 늘지 않는다 `[가설·M5]` |
| 9 | 섬광 검사 | `verify:browser` | 18.6절 | 어느 60틱 구간에서도 섬광 3회 이하 |

데이터 수량 검사와 소리 큐의 길이·피크·대역 검사는 1번 묶음의 테스트로 둔다. `tools/checks/dataCounts.ts`가 적은 완성 수량은 적 37, 보스 7, 스킬 6, 문양 10, 방울 12, 접사 10, 정예 수식 4, 둑 4, 소리 큐 39다. 이 파일의 POI 40과 구역 9는 스테이지를 나누기 전의 수다. 지금은 104와 28이다.

콘텐츠는 마일스톤마다 나눠 들어오므로 수량은 범위로 본다. 위로는 완성 수량을 넘지 않고, 아래로는 마지막으로 끝낸 마일스톤까지의 [07의 2.2절](07-roadmap.md#22-콘텐츠를-만드는-순서) 누적 수량보다 적지 않아야 한다. 그 마일스톤은 `tools/checks/dataCounts.test.ts`의 상수 `MILESTONE`이고, 마일스톤의 마지막 작업에서 올린다. M4를 끝내면 두 경계가 같아져 완성 수량과의 일치를 보게 된다(소리 큐는 M5). 07의 표에 줄이 없는 접사·둑·구역의 아래쪽 경계도 M4부터 본다.

**지금의 상태** `[2026-12-26]`. `MILESTONE`은 아직 `M1`이다. 끝낸 마일스톤이 없어 올리지 않았다. 그래서 콘텐츠는 모두 있지만 이 검사는 완성 수량과의 일치를 보지 않는다. POI, 문양, 접사, 정예 수식, 둑, 구역은 실제 수를 0으로 두고 있어 세지 않는다. 스킬은 처음의 표에 든 것만 센다. 나중에 더한 스킬 6종, 능력치, 지속 효과, 이름쇠, 물건도 세지 않는다. POI와 구역은 18.5절의 스테이지 검증기가 따로 본다.

### 18.3 불변식

무작위 명령 10,000틱을 시드 여러 개로 돌리며 매 틱 확인한다. 불변식은 `src/sim/invariants.ts`에 있고 sim의 `trace`로 상태를 받는다.

- 열기는 0~1,000의 정수다. 첫 곁종 전에는 990을 넘지 않는다.
- 담금 뒤 열기는 0(두벌 담금쇠면 절반)이다. 열기가 줄었다면 까닭이 01의 목록 안에 있다.
- 틱이 끝났을 때 끓음 창이 `running`이면 열기는 1,000이고, 담금 준비 구간이 아니면 12 m 안에 담글 수 있는 적이 있다.
- 깨어난 적 ≤ 240, 근접 토큰 사용 ≤ 5, 사격 토큰 사용 ≤ 2. 토큰의 주인은 모두 살아 있다.
- 사격을 시작한 적은 그 틱에 직사각형 안에 있다.
- 강한 공격의 판정 틱 − 시작 틱 + 1 ≥ 36. 시작한 틱을 1로 센다.
- 뜨임의 수 ≤ `temperSlots`, 같은 종류는 하나.
- 박은 쐐기 ≤ 꺾은 도편수 ≤ 박은 쐐기 + 1.
- 플레이어는 막힌 칸, 닫힌 문 너머, 닫힌 둑의 깊이 6 m 너머에 없다.
- 위치와 생명에 NaN이나 무한대가 없다.
- 능력치와 스킬에 쓴 점수가 레벨이 준 점수를 넘지 않는다. 문양과 이름쇠의 짝이 맞고 장비의 접사 수가 등급과 같다.
- 스킬 칸은 셋이고 쐐기를 하나라도 박았으면 넷이다. 같은 스킬이 두 칸에 없다.
- 가방 24칸, 보관함 48칸, 빠른 칸 4칸. 같은 상태 이상이 둘 걸리지 않고 겹은 1 이상이다.
- 상점의 들인 틱은 36,000 미만, 팔린 번호는 0~5에서 겹치지 않고, 재료는 0~5, 되살 것은 8 이하다.
- 쐐기를 든 채 보스와 싸우지 않는다. 큰풀무의 순환, 종의 혀의 종판과 파도가 정한 범위 안에 있다.
- 엔딩이 도는 동안 아무도 움직이지 않는다.
- 되울림은 엔딩을 보고 쐐기 셋을 박은 회차에만 있고, 1 ≤ 지금 단계 ≤ 연 단계 ≤ 10이며 땅의 단계와 같다. 도편수 셋을 꺾지 않고 종의 혀를 꺾은 단계는 없다.
- 벼린 단에 나눈 점수는 얻은 것과 갈래의 상한을 넘지 않는다. 장비의 레벨은 연 단계의 상한을 넘지 않는다.

### 18.4 봇

봇은 `(view, memory) → Command[]` 함수다. sim의 뷰만 읽고, 사람보다 유리하지 않게 제약을 둔다: 반응 지연 12틱, 조준 오차 표준편차 3° `[가설·M1]`. 봇의 난수는 sim 밖의 따로 된 스트림을 쓴다.

| 봇 | 하는 일 | 생기는 때 |
|---|---|---|
| 교전 봇 | 표준 교전 세트를 정책 6종(끓음에서만 / 마무리 / **혼합** / 곧바로 담금 / 백열까지 / 담그지 않음)으로 치른다. 관문은 혼합 정책으로만 판정하고 나머지는 기록만 한다. 교전 12판을 650틱 간격으로 잇고 생명·못물병·충전 잠금·열기를 넘긴다([03](03-balance.md)) | M1 |
| 진행 봇 | 탕도와 샛길의 경유점을 따라가며 길 위의 POI를 처리하고 단계별 소요 틱을 적는다. 스테이지마다의 진행은 `tools/bots/pondRun.ts`와 `storyRun.ts`이고, 숯어미와는 `yardBot.ts`가 싸운다. 경유점과 A* 대신 목적지에서 번져 온 보행 격자의 걸음 수를 따라 걷고, 사람이 낼 수 있는 명령만 쓴다 | M2 못골, M3a 숲(도편수전 포함), M3b 지역별 |
| 보스 봇 | 보스마다 한 싸움을 되풀이한다: `yard.ts` 숯어미, `keeper.ts` 솥지기, `bellows.ts` 큰풀무, `tongue.ts` 종의 혀 | M3a~M4 |
| 완주 봇 | `storyRun.ts`의 `runStage`가 스테이지 하나를, `runStory`가 여섯을 차례로 간다. 실행은 `ending.ts`다. 레벨과 스킬 점수, 장비도 사람이 낼 수 있는 명령으로 쓴다. 작은 시험은 `storyRun.test.ts`다 | M4 |
| 되울림 봇 | `ending.ts`에 이을 저장과 단계를 주면 한 단계를 시작해 종의 혀를 꺾을 때까지 가고 스테이지마다 걸린 때, 죽음, 막힘을 적는다 `[확정·2026-12-27 사용자 요청]` | M5 |
| 완성판 | 빌드 3종 편차, 도편수 3 × 도전 시점 3, 스테이지 여섯의 완주. **아직 돌리지 않았다** | M4 |

- 손은 셋이다: 표준(`standard`), 처음 하는 사람(`novice`), 뚜껑 앞에서 약공격만 치는 사람(`stubborn`). 뒤의 둘은 첫 두 판만 치르고 기록만 한다.
- 시드는 이름으로 고른다. 조정에는 `tune`을 쓰고 판정에는 `final2`를 한 번 쓴다. 판정 뒤에 규칙을 바꾸면 이름을 새로 정한다(`final`은 방패 규칙이 바뀌어 버렸다).
- `worker_threads`로 나눠 돌리고 종료 코드는 0 합격, 1 기준 미달, 2 재지 못함이다. 전체 표본은 M4 Pro에서 45초다 `[실측·2026-12-25]`.
- `verify`의 축소 표본은 사슬 5개이고 예외, 불변식, 재생만 본다. 분포의 합격은 `verify:bot`의 전체 표본(메머리 계열마다 사슬 100개, [03의 12절](03-balance.md#12-봇-검증-계획))으로만 가른다 `[가설·M1]`.
- 결과는 JSON 한 파일로 남긴다: 처치 시간, 담금 시점의 열기 분포, 완전 담금 비율, 처형 비율, 열기를 잃은 까닭별 합, 사망 수, 단계별 소요.
- 진행 봇이 60초(3,600틱) 동안 새 땅을 밟지도, 죽이지도, 줍지도, 할 일을 끝내지도 못하면 그 자리를 적고 실패로 끝낸다.

**굴** `[2026-12-27]`: `node tools/bots/delve.ts depth=0 seed=1 job=job.quencher hand=standard hard=… help=… end=… gate=… level=… save=… count=…`가 한 판(또는 시드를 이은 여러 판)을 돌고 방마다의 때, 맞은 공격, 얻은 것, 재생과 불변식을 적는다. 조건은 그 카드가 나오는 들어간 횟수를 찾아 맞춘다. 작은 시험은 `tools/checks/delveRules.test.ts`와 `tools/checks/fieldEvents.test.ts`다. 디버그 명령 `delve`와 `fieldEvent`는 굴과 사건을 바로 연다.

### 18.5 월드 검증기

검증기는 둘이다.

| 검증기 | 대상 | 시험 |
|---|---|---|
| `tools/checks/stageRules.ts`의 `checkStage` | 게임에 넣는 여섯 지도. `createStageWorld(id)`(`stageWorld.ts`)로 게임과 같은 땅을 지어 본다 | `stages.test.ts`. 하나만 볼 때는 `pnpm exec vitest run tools/checks/stages.test.ts -t stage.pond` |
| `tools/checks/worldRules.ts`의 `checkWorld` | 시험용 배치(`worldFixture.ts`). 규칙마다 일부러 망가뜨린 월드로 잡히는지 시험한다 | `world.test.ts` |

**`checkStage`가 보는 것** `[확정]`

| 항목 | 내용 |
|---|---|
| 지역과 구역 | 지역은 하나. 걷는 청크마다 구역 하나 |
| 지점 | 저장 목록에 있는 ID, 깨기 전에 닿음, 서로 40 m 이상. 주 진행의 마지막은 끝 보스의 터(가라앉은 거리는 계단) |
| 끝 보스 | 어귀에서 300 m 넘게 떨어져 있다 |
| 나가는 문 | 깨기 전에는 닿지 않고 깬 뒤에는 닿는다. 마지막 스테이지에만 없다 |
| 쐐기의 받침 | 쐐기가 있는 스테이지에만 하나, 닿음 |
| F로 쓰는 것 | 상자, 통, 시렁, 비문, 의뢰판, 사람에게 모두 닿는다 |
| 마을 | 종, 네 역할과 보따리장수, 의뢰판이 마을 안에 있다 |
| 무리 | 마을의 둘레에서 25 m, 어귀에서 15 m 밖. 31마리 이하, 정예 하나 이하, 설 수 있는 자리 |
| 길과 의뢰의 자리 | 길이 막히지 않고, 현상범의 자리와 굴의 입구에 닿는다 |

스테이지마다의 다른 시험은 다음과 같다.

| 시험 | 보는 것 |
|---|---|
| `stageGround.test.ts` | 생성의 결정성, 무리의 번호, 막힌 자리, 싸울 자리, 나무, 어귀에서 끝 보스까지 걷기 |
| `stageRun.test.ts` | 여섯을 차례로 깨고 건너간다. 떠난 땅의 자취와 정예가 이어지는지 |
| `journeyRules.test.ts` · `goalWay.test.ts` | 할 일의 차례와 화살표의 길 |
| `outerPlaces.test.ts` · `courtyard.test.ts` · `streetRules.test.ts` | 샛길의 제단과 굴, 안뜰, 계단 아래의 거리 |
| `sunkenStreetBaked.test.ts` | `tools/bakeSunkenStreet.ts`가 적어 둔 자리가 지금의 지형과 맞는지 |

**`checkWorld`가 보는 것.** 시험용 배치에 대한 규칙이다.

| 항목 | 방법 |
|---|---|
| 참조 | ID의 중복과 없는 참조, 월드 밖이거나 수가 아닌 자리, 점이 모자란 길, 없는 청크, 비중의 합이 0인 무리 표, 템플릿과 POI 가운데 한쪽에만 있는 정예. 여기서 걸리면 월드를 만들지 않는다 |
| 생성 결정성 | 월드를 두 번 만들어 배열 전체의 해시를 비교한다 |
| 도달성(열림) | 진행 상태마다 문과 둑을 맞추고 시작 지점에서 보행 격자를 채운다. POI의 서는 자리에서 2 m(01의 상호작용 거리) 안의 칸에 닿고, 그 칸과 서는 자리 사이를 벽이나 절벽이 막지 않아야 한다 |
| 도달성(닫힘) | 같은 채우기에서 닫혀 있어야 할 POI에 닿지 않는지 본다. 둑 뒤의 POI는 깊이 6 m 너머에 있어야 한다 |
| 도달성(수) | 상태마다 열린 POI의 수를 아래 표와 견준다. 표는 손으로 센 값이라 문과 둑의 자료가 틀린 것도 잡는다. 표를 넘기지 않으면 검사할 수 없다 |
| 도달성(틈) | 닫힌 문 둘레의 막힌 칸을 0.1 m 간격으로 다시 채워 반경 0.2 m가 지나는 틈을 찾는다. 1 m 격자는 1 m가 안 되는 틈을 막힌 것으로 보기 때문이다. 플레이어의 반경은 0.4 m지만 벽에 밀리며 제 폭보다 좁은 틈도 지난다. `moveBody`로 재니 나란한 벽 사이는 0.6 m, 20도 기운 벽 사이는 0.5 m까지 지났다 `[실측·2026-12-25]` |
| 문 | 식은 쇠문 하나, 안뜰이 있으면 쐐기문 하나, 도편수 터마다 문 하나 |
| 식은 쇠문 | 닫으면 못골 앞부분 밖으로 나가지 못한다. 틈도 같은 방법으로 본다 |
| 적 레벨 | 상태와 플레이어 레벨의 모든 조합에서 일반 3~10, 정예 4~10, 도편수 5~11. 못골과 안뜰은 고정 범위 |
| 열기 관문 | 쐐기문 12 m 안에 달굼 사물이 있고, 종판을 뺀 달굼 사물이 둑 가장자리에서 6 m 밖에 있다. 쐐기 받침은 쐐기를 든 상태 7가지 모두에서, 나머지는 모두 연 상태에서 가장 짧은 휘두름의 거리 안에 설 수 있다 |
| 못골의 출구 | 못골 경계를 가로지르는 보행 연결이 하나다 |
| 배치 규칙 | 시험용 배치에서 POI 사이 60 m 이상, 길에서의 거리. 게임에 넣는 지도의 규칙은 위의 `checkStage`다 |
| 땅과 길 | 높이가 수인지, 지역의 빈틈과 겹침, 가장자리, 길의 보행과 경사, 길 폭과 양옆 2 m의 충돌체(겉까지의 거리로 잰다. 문설주는 뺀다), 둑, 바람 구간, 구역 |
| 생성점 | 지역마다 떠도는 무리가 하나 이상, 길 위에서 무리를 놓을 수 있는데 빈 길이가 간격의 상한 이하, POI마다 무리와 정예의 수가 템플릿과 같다 |
| 길잡이 | 닫힌 둑 뒤의 POI와 잠긴 도편수 터가 길잡이 목록에 없다. 길잡이 빛의 단위 시험(`src/ui/guideLights.test.ts`)이 규칙을 보고, 월드 검증기는 **아직 검사하지 않는다** |

이 검증은 보행 격자의 것이다. 몸은 충돌체와 월드 가장자리에 더해, 물·절벽·급경사로 막힌 칸의 경계(`src/sim/world/shore.ts`)에서도 멈춘다.

`checkWorld`의 진행 상태는 15가지다. 꺾은 도편수의 부분집합 8 × 쐐기를 들었는지 2에서, 아무도 꺾지 않고 든 상태 1을 뺀다. 이야기의 차례는 하나지만, 차례가 정해지기 전의 저장이 있어 규칙은 모든 상태에서 돌아야 한다. 상태마다 닿는 POI의 수를 손으로 센 표와 견주는 검사는 시험용 배치에만 있다.

### 18.6 섬광 검사

규칙의 정본은 [01](01-game-design.md)의 섬광 규칙이고, 화면에서 지키는 방법은 [05](05-rendering-design.md)가 정한다. **지금의 상태: 확인 전, 사용자 요청으로 미룸** `[2026-12-26]`. 사용자가 번쩍임의 측정과 조정은 따로 요청할 때까지 미루라고 했다. 찌끼벌, 식은 능선, 대주조당, 솥지기, 큰풀무, 종의 혀, 엔딩, 새 스킬과 상태의 연출은 한 번도 재지 않았다. 아래의 실측은 그것들을 넣기 전의 값이다.

검사는 다음과 같다. 세는 방식 2~4는 M1에서 에이전트가 정했고 **사용자의 확인을 받지 않았다** `[가설·M1]`.

1. `scenario=flash&paused=1`을 1920×1080 버퍼로 연다. `step(1)`을 구간의 틱만큼 부르며 매 틱 화면을 480×270으로 줄여 읽는다. `melee`는 HUD까지 합친 창을 읽는다. rAF에 기대지 않으므로 프레임이 빠지지 않는다.
2. 칸마다 둘레 9×9칸(36 px, 시야 약 1°)을 고른 출력 휘도(0~1)의 최근 극값을 기억하고, 극값에서 0.10 이상 밝아졌으며 어두운 쪽이 0.8 미만이면 그 틱에 "밝아짐"으로 표시한다. 어두워짐도 따로 센다.
3. 6틱(0.1초) 안에 같은 방향으로 바뀐 서로 다른 칸이 1,364개(= 21,824 ÷ 16 `[계산]`) 이상이면 섬광 1회다. 끊기지 않고 이어지는 동안 새 칸이 마저 바뀌는 것은 같은 섬광이고, 이미 바뀐 칸이 다시 바뀌면 다음 섬광의 몫이다.
4. 모든 60틱 창에서 섬광 수의 최댓값을 구해 3을 넘으면 실패다.
5. 경고로 적고 사람이 보는 것: 0.05 이상 0.10 미만의 반복 변화가 300틱 넘게 이어짐, 한자리에서 60틱에 네 번 이상 밝아지는 덩이가 1,364칸 이상, 고르지 않은 휘도로 세면 3회를 넘음, 짙은 빨강의 변화.

**세는 방식을 바꾼 까닭.** 처음에는 한 틱에 바뀐 칸만 고르지 않은 채로 셌다. 두 쪽으로 틀렸다. 번지거나 가장자리가 흐린 빛은 칸마다 문턱을 넘는 틱이 달라 놓쳤고, 몸과 줄눈의 움직임은 틱마다 섬광으로 셌다. 빛 효과를 모두 끈 빌드도 고르지 않고 6틱으로 묶으면 60틱에 3~5회(밝아짐)였다. 합격선(3회, 0.10, 0.8, 1,364칸)은 바꾸지 않았다.

| 구간 | 밝아짐 · 어두워짐(판정) | 고르지 않고 세면 | 옛 방식 |
|---|---|---|---|
| `chain` | 0 · 0 | 5 | 0 · 0 |
| `pick` | 0 · 0 | 3 | 0 · 0 |
| `quench` | 1 · 1 | 3 | 1 · 0 |
| `melee` 시드 1 | 1 · 1 | 6 | 8 · 11 |
| `melee` 시드 2 | 1 · 1 | 5 | 5 · 8 |
| `melee` 시드 3 | 1 · 1 | 5 | 3 · 5 |
| `melee` 시드 4 | 1 · 1 | 5 | 1 · 4 |
| `melee` 시드 5 | 1 · 2 | 5 | 14 · 15 |

`[실측·2026-12-26]` 모두 합격선 3 이하다. 고르지 않고 세면 3회를 넘는다는 경고가 `chain`과 `melee`의 다섯 시드에 남아 **사람이 보아야 한다.**

`[실측·2026-12-25]` 화면 가운데에 옅은 깜박임(반경 약 160 px)을 심은 빌드는 5 Hz에서 5 · 6회, 3.3 Hz에서 4 · 5회로 떨어진다. 심어 본 것은 타격의 빛을 줄이기 전의 빌드다.

**시드.** `verify:browser`는 `melee`를 시드 1~5로 재고 하나라도 넘으면 떨어진다(`--seeds`로 바꾼다). 2026-12-25까지는 시드 1만 재었고, 시드 4가 4 · 2회로 넘치는 것을 정식 검사가 놓쳤다. 지금은 화면을 고쳐 시드 4도 1 · 1회다. 이 검사는 의학적 안전을 보증하지 않는다.

**실제 판** `[실측·2026-12-26]`. 봇의 기록을 실제 게임 화면에 넣고 계기까지 합친 창으로 모든 틱을 세었다. 화면의 판이 기록과 갈리면 그 조각은 무효다. 아래는 갈린 조각 없이 잰 값이다.

| 기록 | 틱 | 밝아짐 · 어두워짐(가장 큰 값) | 고르지 않고 세면 |
|---|---|---|---|
| 못골 한 판, 시드 1 | 14,356 | 2 · 2 | 5 |
| 못골 한 판, 시드 2 | 13,905 | 3 · 2 | 6 |
| 못골 한 판, 시드 3 | 14,145 | 3 · 2 | 5 |
| 숲의 싸움이 몰리는 자리 8곳, 시드 1 | 1,680 | 2 · 2 | 4 |
| 숲의 싸움이 몰리는 자리 8곳, 시드 2 | 1,680 | 3 · 3 | 5 |
| 숯어미전 통째, 시드 1 | 9,326 | 3 · 2 | 6 |
| 숯어미전 통째, 시드 2 | 6,967 | 3 · 3 | 7 |
| 숯어미전 통째, 시드 3 | 7,754 | 3 · 2 | 6 |
| 숯어미전 통째, 시드 4 | 7,328 | 3 · 2 | 8 |
| 쐐기 의식, 시드 1 · 2 | 785 · 780 | 0 · 0 | 2 |

이 표의 판은 합격선 안이지만 **못골은 시드를 늘리면 넘는다.** 숲을 얹기 전의 못골 빌드로 다른 시드 스물일곱(다섯은 한 판 통째, 나머지는 뽑힌 조각)을 재니 셋이 넘쳤다: 통째로 다시 재니 시드 22가 4 · 3회(11034틱부터), 시드 23이 5 · 4회(12601틱과 13042틱부터), 시드 26이 4 · 2회(9127틱부터). 같은 화면 코드가 지금 게임에 들어 있으므로 **못골은 미달로 둔다.** 숲과 숯어미도 시드 몇 개만 재어 다른 판에서 넘지 않는다고 말할 수 없다. 고르지 않고 세면 4~8회라 경고가 남고, 촘촘한 무늬의 움직임인지 번쩍임인지는 사람이 보아야 한다. 숲을 걷는 길 전체는 재지 않았다.

- 못골 시드 3은 한때 4 · 2회로 떨어졌다. 끓음의 담금 고리, 안내 글판, 밝아지는 바닥이 겹친 자리이고 화면을 고쳐 없앴다.
- 숯어미전은 처음에 4~5회였다. 달군 울림쇠의 고리 셋이 흰 재 위에서 매번 넓게 밝아졌다. 뒤의 두 고리를 옅게 해 없앴다([05의 15절](05-rendering-design.md#15-섬광-규칙의-구현-g-12)). 시드 3은 예고의 원 다섯이 함께 차오르며 4회였고 채움을 옅게 해 없앴다. 시드 5는 재지 못했다.
- `flash`의 다섯째 구간 `pond`가 못골 기록의 뽑힌 조각을 잰다. 기본으로 켜져 있어 `verify:browser`에 들어 있다. 한 판을 통째로 재려면 `--whole`을 붙인다. 숲, 숯어미, 의식은 임시 도구로 쟀으므로 `verify:browser`에 들어 있지 않다.
- 창 위에서 마우스를 움직이면 조준이 바뀌어 판이 기록과 갈린다. 재는 동안 창을 건드리지 않는다.

## 19. 툴체인과 설정

M0에서 아래 버전으로 설치했다. 설정의 정본은 저장소의 파일이고, 조각은 까닭을 적으려고 옮긴 것이다.

### 19.1 버전

| 묶음 | 패키지 | 버전 |
|---|---|---|
| 실행 환경 | Node / pnpm | 24.22.2 / 10.33.2 |
| 런타임 | `three` | 0.188.0(T-04) |
| 런타임 | `preact` / `@preact/signals` | 11.3.0 / 2.12.0 |
| 런타임(글꼴) | `@fontsource/gowun-batang` / `@fontsource/song-myung` | 5.3.1 / 5.3.2 |
| 런타임(글꼴) | `@fontsource/cinzel` | 5.3.1 |
| 개발 | `vite` / `@preact/preset-vite` | 8.4.5 / 2.10.6 |
| 개발 | `typescript` | 7.1.2 |
| 개발 | `vitest` / `@vitest/coverage-v8` | 5.1.2 / 5.1.2(정확히 같아야 한다) |
| 개발 | `@biomejs/biome` | 2.6.12 |
| 개발 | `@types/three` / `@types/node` | 0.188.0 / 24.19.5 |
| 개발 | `playwright-core` | 1.66.1 |

### 19.2 설정 파일

`package.json`의 스크립트. Node 24.12부터 타입만 지우면 되는 `.ts` 파일을 바로 실행할 수 있어 도구 스크립트에 따로 실행기를 두지 않는다 `[출처: Node 문서]`.

```json
{
  "private": true,
  "type": "module",
  "packageManager": "pnpm@10.33.2",
  "engines": { "node": ">=24.12.0" },
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "format": "biome check --write .",
    "verify": "biome ci . && tsc -b && vitest run && vite build && node tools/checks/licenses.ts && node tools/checks/titleGlyphs.ts && node tools/checks/release.ts",
    "verify:browser": "vite build --mode verify --outDir dist-verify && node tools/browser/run.ts",
    "verify:bot": "node tools/bots/run.ts --seeds final2",
    "verify:pond": "node tools/bots/pond.ts 30 all",
    "verify:forest": "node tools/bots/pond.ts 30 all charWood"
  }
}
```

`"verify:bot"`은 `node tools/bots/run.ts --seeds final2`다. 판정용 시드의 이름을 여기에 박아 둔다(18.4절).

`pnpm-workspace.yaml`

```yaml
strictDepBuilds: true
strictPeerDependencies: true
```

tsconfig는 공통 하나와 검사 셋으로 나눈다. 셋 다 `tsconfig.base.json`을 잇는다.

| 파일 | 포함 | `lib` | `types` | 그 밖 |
|---|---|---|---|---|
| `tsconfig.json` | 없음(`files: []`) | — | — | `references`로 아래 셋을 묶는다 |
| `tsconfig.base.json` | — | — | — | `target es2023`, `module esnext`, `moduleResolution bundler`, `strict`, `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `allowImportingTsExtensions`, `noEmit`, `skipLibCheck`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch` |
| `tsconfig.app.json` | `src`(테스트 제외) | `ES2023`, `DOM` | `vite/client` | `jsx react-jsx`, `jsxImportSource preact` |
| `tsconfig.sim.json` | `src/shared`, `src/data`, `src/sim`(테스트 제외) | `ES2023` | 빈 배열 | DOM 타입 없이 다시 검사한다 |
| `tsconfig.node.json` | 설정 파일, `tools`, `src/**/*.test.ts` | `ES2023`, `DOM` | `node`, `vite/client` | render·input의 테스트와 브라우저 안에서 도는 도구 코드가 DOM 타입을 쓴다. sim의 순수성은 `tsconfig.sim.json`이 지킨다 |

`vite.config.ts`와 `vitest.config.ts`

```ts
// vite.config.ts
export default defineConfig({
  base: './',
  plugins: [preact()],
  worker: { format: 'es' },
  build: {
    license: true,
    // 작은 글꼴 조각이 CSS에 박히지 않게 한다. 나머지는 기본값
    assetsInlineLimit: (path) => (/\.woff2?$/.test(path) ? false : undefined),
  },
})
// vitest.config.ts. 이 파일이 있으면 Vitest는 vite.config.ts를 읽지 않는다
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tools/**/*.test.ts'],
    // 완주를 통째로 돌리는 시험이 있다
    testTimeout: 60_000,
    coverage: { provider: 'v8', include: ['src/sim/**/*.ts'] },
  },
})
```

`biome.json`은 `rules.preset: "recommended"`, `domains.react: "recommended"`를 쓰고, `overrides`로 `src/shared/**`, `src/data/**`, `src/sim/**`에 `noRestrictedImports`(`three`, `three/**`, `preact`, `preact/**`, `@preact/**`)를 오류로 건다. 제외는 `files.includes`에 `!!**/dist`, `!!**/dist-verify`, `!!**/coverage`, `!!**/artifacts`, `!!**/docs`를 적는다.

### 19.3 실행 전 주의

| 주의 | 까닭 |
|---|---|
| `create-vite`를 쓰지 않고 설정 파일을 직접 쓴다 | 폴더에 문서가 이미 있다. `--overwrite`는 `.git`만 남기고 폴더를 비운다. 취소돼도 종료 코드가 0이라 실패를 알아채기 어렵다 |
| `worker.format`을 `'es'`로 둔다 | 기본값 `iife`는 모듈 Worker와 어긋난다 |
| Worker는 `new Worker(new URL('./chunk.worker.ts', import.meta.url), { type: 'module' })` 꼴로만 만든다 | 번들러가 이 형태를 보고 Worker를 묶는다 |
| 셰이더는 `?raw`로 가져온다 | GLSL 플러그인은 esbuild를 함께 끌어온다 |
| tsconfig에 `types`를 적고 `baseUrl`을 쓰지 않는다. 상대 import에 `.ts`를 적는다 | TypeScript 7은 `types` 기본값이 빈 배열이고 `baseUrl`이 오류다 |
| 테스트는 `vitest run`으로 부르고 커버리지 패키지를 미리 설치한다 | 없으면 설치할지 묻는 프롬프트에서 멈춘다 |
| 설치가 빌드 스크립트 때문에 실패하면 그 패키지를 `pnpm-workspace.yaml`의 `allowBuilds`에 적는다 | `strictDepBuilds`가 승인되지 않은 스크립트를 실패로 바꾼다 |
| `@babel/core`를 직접 추가하지 않는다 | 프리셋은 7.x를 요구하는데 최신은 8.x다 |
| 새 런타임 의존성은 추가하지 않는다. 필요하면 변경 제안으로 올린다 | 잡음 함수나 난수처럼 작은 것은 직접 쓴다 |
| `dev`와 `preview`는 끝나지 않으므로 백그라운드로 띄운다 | 에이전트의 셸이 멈춘다 |

M0에서 이 설정으로 `pnpm verify`가 통과한다 `[실측·2026-12-25]`. `include`가 겹치는 프로젝트를 `tsc -b`가 처리하고, `build.license`가 `dist/.vite/license.md`를 만든다. 아직 가려내지 못한 것은 하나다: Biome의 `react` 도메인이 Preact 코드에서 오탐을 내는가. 지금은 Preact 화면이 거의 없어 M1의 UI에서 본다.

### 19.4 후퇴 경로

| 막힌 곳 | 바꾸는 것 | 영향 |
|---|---|---|
| TypeScript 7.1 | `typescript@6.0.3` | 타입 검사만 한다. 빌드 산출물은 같다 |
| Preact 11 | `preact@10.29.8` | signals 2.12.0은 둘 다 받는다. 타입 차이만 고친다 |
| Three.js 0.188.0 | 0.187.0으로 내려 같은 장면을 견준다. 엔진을 바꾸는 일은 T-04를 다시 여는 것이라 사용자가 정한다 | 버전만 내리면 거의 없다. 엔진을 바꾸면 `src/render`를 다시 쓴다 |
| `playwright-core` | 사용자가 연 브라우저에서 `window.__game`을 부르는 수동 절차로 바꾼다 | 룩·성능·섬광 검사가 반자동이 된다 |

버전 올리기는 마일스톤 사이에만 하고, 올린 뒤 세 검증 명령을 모두 돌린다.

## 20. 성능 전략

### 20.1 프레임 예산

CPU 프레임 작업 시간의 목표는 p95 10 ms다(T-03). 나눈 몫은 다음과 같다 `[가설·M1]`. M0의 부하 장면(높음)에서 전체 p95는 1.50 · 0.90 · 1.70 ms, 인스턴스 속성 갱신은 0.16~0.17 ms였다 `[실측·2026-12-25, Apple M4 Pro, Chrome 159]`. 그때는 적의 sim, UI, 소리가 없었다. 모두 넣은 지금의 몫은 재지 않았다.

| 몫 | ms | 비고 |
|---|---|---|
| sim 스텝 1회 | 2.0 | T-25. AI와 흐름장 0.9, 충돌 0.5, 나머지 0.6 |
| 절차 애니메이션과 인스턴스 속성 갱신 | 3.0 | 적 40체 |
| 드로우콜 제출 | 3.0 | |
| UI 브리지와 DOM 쓰기 | 0.7 | |
| 소리 | 0.3 | |
| 여유 | 1.0 | |

60 Hz 화면에서는 한 프레임에 보통 1스텝이다. 누적기가 밀려 5스텝이 돌면 sim만 10 ms를 쓰므로, 스텝 하나가 2 ms를 넘는 구간은 끊김으로 이어진다.

### 20.2 할당 규칙

- 매 틱·매 프레임 도는 코드는 객체, 배열, 클로저를 만들지 않는다. 벡터 연산은 결과를 받을 객체를 인자로 받는다.
- 이벤트와 질의 결과는 재사용하는 배열에 담고 길이만 0으로 되돌린다.
- 풀의 객체는 처음부터 모든 필드를 가진다. 나중에 필드를 더하지 않는다.
- 문자열 만들기는 UI 브리지에서 값이 바뀌었을 때만 한다.
- 이 규칙은 자주 도는 코드에만 쓴다. 메뉴 명령, 저장, 월드 생성은 읽기 쉽게 쓴다.

### 20.3 프로파일 절차

1. `scenario=load&quality=high`를 검증용 빌드로 열고 창이 보이는지 확인한다. 동적 해상도는 이 시나리오에서 꺼져 있다.
2. `ready()` 뒤 5초를 버리고 60초를 잰다. `perf()`로 rAF 간격, CPU 시간, sim 시간을 얻는다.
3. 기준을 넘으면 몫별 시간을 보고 가장 크게 넘은 몫 하나만 고친다.
4. 같은 장비에서 세 번 재서 중앙값을 적는다. 고치기 전후를 같은 표에 남긴다.
5. sim만 의심되면 Node에서 `tools/bots/run.ts --profile`로 다시 재서 화면과 떼어 본다.

측정값은 장비, 브라우저 버전, 창 상태와 함께 적는다. 숨은 창, 배터리 절약 모드, 개발 서버에서 잰 값은 쓰지 않는다.

## 21. 오류 처리와 복구, 빌드와 배포

### 21.1 오류

| 상황 | 처리 |
|---|---|
| 잡지 못한 예외(`error`, `unhandledrejection`) | sim을 멈추고 오류 화면을 띄운다: 짧은 설명, 다시 불러오기, 명령 기록 내보내기. 저장은 마지막 자동 저장 그대로 둔다. 오류가 난 상태를 저장하지 않는다 |
| sim의 불변식 위반 | 개발 빌드는 바로 멈춘다. 배포 빌드는 NaN 같은 값만 되돌리고(직전 위치로) 계속한다 |
| WebGL2를 쓸 수 없음 | 시작 전에 확인해 지원 브라우저를 안내한다 |
| WebGL 컨텍스트 손실 | sim을 멈추고 안내한다. 복원 이벤트가 오면 자원을 다시 만들고 일시 정지 화면으로 돌아온다. 10초 안에 오지 않으면 다시 불러오기를 권한다 `[가설·M0]` |
| Worker를 만들 수 없음, 두 번 죽음 | 메인 스레드에서 만든다. 끊김이 생길 수 있다고 알린다 |
| `AudioContext` 재개 실패 | 소리 없이 계속하고 다음 사용자 동작에서 다시 시도한다 |
| 저장 실패 | 12.4절 |
| 표시 영역이 CSS 1280×720보다 작음 | 전체 화면을 권하는 안내문을 띄운다. 닫으면 계속할 수 있다 |
| 글꼴을 못 읽음 | 시스템 글꼴로 보여 준다. 게임을 막지 않는다 |

### 21.2 빌드와 배포

- 산출물은 `dist/` 폴더의 정적 파일뿐이다. `base: './'`라 하위 경로에 올려도 열린다. 서버 기능은 필요 없다.
- 런타임 외부 요청은 0이다(T-33). `index.html`의 콘텐츠 보안 정책으로 같은 출처 밖의 연결을 막아 실수로 들어간 요청이 바로 드러나게 한다.
- 문자열·콘텐츠·셰이더는 모두 번들에 들어간다. 글꼴은 `unicode-range` 조각이 필요할 때 같은 출처에서 온다. 제목 화면에 쓰는 글자는 첫 화면 전에 불러온다.
- 첫 로딩 용량의 목표는 글꼴을 뺀 압축 1 MB 이하다 `[가설·M2]`.
- 버전 표시는 `package.json`의 버전과 빌드 시각을 제목 화면 구석에 적는다. 명령 기록의 `build` 값도 같은 것을 쓴다.

**제3자 고지** (R-04, [07](07-roadmap.md))

1. Vite의 `build.license`로 번들에 든 패키지의 고지 파일을 만든다(기본은 꺼짐 `[출처: Vite 공식 문서]`). `dist/.vite/license.md`로 나온다.
2. 배포물에 싣는 모든 서체의 LICENSE(저작권 줄 + OFL 전문)를 `public/licenses/`에 함께 둔다. 직접 서브셋한 파일도 같다.
3. 밖에서 들인 그림과 모형은 `assets/ASSETS.json`에 적고 `public/licenses/art-kits.txt`로 함께 싣는다 `[확정·2026-12-27 사용자 요청]`.
   - opengame.io의 캐릭터 모형은 다르다 `[확정·2026-12-29 사용자 요청]`. 완성된 게임에 넣는 것은 되지만 파일을 그대로든 고쳐서든 따로 나누는 것은 안 된다. 그래서 `public/skins/`는 커밋하지 않는다. 처음 한 번 `node tools/models/build.ts`로 만들고(크롬이 있어야 한다), 배포 작업은 스스로 만들어 캐시에 둔다. 표기 의무는 없다.
4. 설정 화면의 "라이선스"가 이 세 가지를 보여 주는 화면을 연다.
5. `pnpm verify`의 라이선스 검사가 고지 파일이 있는지도 본다.

배포 위치와 공개 범위는 사용자가 정한다. 정해지기 전에는 비공개 링크가 기본이다([07](07-roadmap.md)).

## 열린 질문

| # | 질문 | 누가 · 언제 · 무엇으로 |
|---|---|---|
| 1 | (닫힘) 렌더 엔진을 확정하는가 | 사용자가 Three.js로 확정했다. 2026-12-25. T-04 |
| 2 | 월드 전체를 시작할 때 만드는 시간이 1초 안팎인가 | 에이전트, M2, 개발 장비 실측. 3초를 넘으면 단계마다 로딩 표시를 갱신하도록 나누고 결과는 같게 유지한다 |
| 3 | (닫힘) 보이는 창의 Chrome을 `playwright-core`로 구동해 안정된 수치를 얻을 수 있는가 | 얻는다. M0에서 60초 측정 세 번이 끝까지 돌았다. CPU p95는 회차마다 0.9~1.7 ms로 흔들리므로 세 번의 중앙값을 쓴다 |
| 4 | 중간 프리셋이 내장 GPU 노트북에서 60 fps를 내는가 | 측정할 장비가 생길 때 사용자. 그 전에는 가설로 둔다 |
| 5 | 1 m 보행 격자가 굴과 문 앞에서 큰 적(반경 0.8 m 이상)의 길을 막지 않는가 | 에이전트, M3b, 월드 검증기에 큰 몸집의 도달성을 더해 확인 |
| 6 | 잠든 무리의 생명을 가득 채우는 것이 치고 빠지기를 지나치게 벌하는가 | 에이전트가 M2 봇 기록으로 보고, 사용자가 M2 세션에서 판정 |
| 7 | 플레이어의 생명, 못물병, 뜨임을 뷰의 어디에 둘 것인가 | **M1에서 답함.** `view.player`에 둔다(16.1절) |
