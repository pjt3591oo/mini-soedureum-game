// 셋째 갈래 c 스물넷(02의 11절). 싸우는 꼴을 바꾼다. 틱, m, W의 배수다. 값은 모두 `[가설]`이다.
// 이름쇠와 겹쳐도 끝없이 돌지 않게, 잇따르는 것마다 상한(`most`)이 있다.
export const BRANCH_C = {
  // ── 함께 쓰는 열둘 ──
  /** 앞으로 달려가는 물결. 한 적은 한 번만 맞는다. 달구면 넓고 세다 */
  ringIron: {
    length: 12,
    width: 5,
    ticks: 36,
    power: 2.4,
    push: 1.5,
    heated: { width: 7, power: 3.2 },
  },
  /** 앞의 적을 `stop`까지 빨아들이고 잠시 공격하지 못하게 한다 */
  bellowsBreath: { radius: 8, degrees: 100, stop: 2, pullTicks: 12, holdTicks: 30 },
  /** 내 둘레를 도는 것. 한 적은 `gap`틱에 한 번만 맞는다. `turn`은 한 바퀴의 틱이다 */
  sparkCast: { count: 5, ticks: 240, radius: 3, size: 0.6, turn: 60, gap: 20, power: 0.5 },
  /** 부르고, 버티고, 막은 수만큼 세게 터뜨린다 */
  anvilStance: {
    ...{ strike: 96, call: 8, stop: 1.1, pullTicks: 12 },
    ...{ radius: 5, heatedRadius: 7, power: 1.6, each: 1, most: 6 },
  },
  /** 첫 적에게 날아가 둘레를 내려친다. 적이 없으면 `empty`만큼 난다 */
  runnerHook: {
    flyTicks: 10,
    empty: 6,
    stop: 0.9,
    radius: 3,
    power: 1.9,
    heated: { radius: 3.8, power: 2.5 },
  },
  /** 두 말뚝을 잇는 줄. 이보다 멀면 이어지지 않는다 */
  echoStake: { most: 14, width: 1.4, everyTicks: 15, power: 0.35 },
  /** 밀고 가는 길이와 부딪힘. 민 수마다 세진다 */
  hammerRush: {
    ...{ length: 8, width: 3, power: 0.7, ahead: 1.2 },
    ...{ radius: 3, crash: 1.6, each: 0.15, most: 10, staggerTicks: 40 },
  },
  /** 박은 못이 터지고, 가까운 금 간 적으로 옮아 간다. `most`는 옮는 수다 */
  pinNail: {
    ...{ power: 1.4, firstTicks: 45, nextTicks: 18, radius: 2.5, blast: 0.8, cracks: 1 },
    ...{ reach: 6, most: 4, heatedMost: 6 },
  },
  /** 세 번 튄다. 처음 떨어지는 거리의 상한은 `first`, 그 뒤로는 `hop`씩이다 */
  slagThrow: {
    ...{ first: 5, hop: 3.2, hopTicks: 14, count: 3, power: 1, radius: 2.6, heatedRadius: 3.4 },
    pool: { ticks: 120, power: 0.25 },
  },
  /** 언 땅. 위에서 죽은 적이 조각으로 터진다. 한 마당에서 `most`번까지다 */
  quenchSplash: {
    ...{ ticks: 300, heatedTicks: 420, radius: 5, slow: 0.4 },
    shard: { delay: 6, radius: 2.2, power: 0.9, most: 12 },
  },
  /** 끝날 때 터진다. 쓰러뜨린 수를 `most`까지 센다 */
  emberCloak: { radius: 3, wider: 0.2, power: 1, each: 0.35, most: 12 },
  /** 뜨임 하나마다 한 번. 뜨임의 단계만큼 세다 */
  addedTemper: { firstTicks: 1, everyTicks: 10, radius: 4, power: 0.9, each: 0.6 },
  // ── 고유 스킬 열둘 ──
  /** 잇따라 누르는 것. `shares`는 차례마다의 몫이고 `ticks` 안에 다시 눌러야 한다 */
  leapSlam: { shares: [0.5, 0.5, 1.2], ticks: 60 },
  /** 따라다니는 김 */
  steamBurst: {
    ticks: 240,
    everyTicks: 20,
    radius: 4,
    power: 0.3,
    slow: { ticks: 30, power: 0.4 },
  },
  /** 처치마다 늘어난다. 꺼지지 않는 앞치마와 함께 `most`까지다. `kills`마다 둘레로 불길이 뻗는다 */
  fullForge: { ticks: 24, most: 600, kills: 8, flare: { radius: 5, power: 1.2 } },
  /** 갈라지는 숯주머니와 함께면 `more`만 더 갈라진다 */
  fireball: { count: 4, more: 2, power: 0.5, reach: 4.2, radius: 2 },
  /** m/s. 닿은 적을 `push`만큼 함께 민다. 걷는 불담과 함께면 `fast`다 */
  fireWall: { ticks: 240, speed: 3.5, fast: 5, everyTicks: 15, push: 1.1, power: 1.2 },
  /** 커서로 가서 돈다. 맴도는 사슬띠가 늘리는 몫은 그 이름쇠의 상한을 따른다 */
  chainWhirl: { strike: 4, reach: 9, flyTicks: 18, ticks: 150, radius: 4, everyTicks: 12 },
  /** 뒤로 던진다. 떨어진 자리에서 부딪힌다 */
  weightPull: { away: 5, throwTicks: 18, radius: 3.2, power: 1.7, staggerTicks: 36 },
  /** 가장 크게 다친 하나의 몫을 나머지가 받는다. 한 틱에 `most`W까지다 */
  ironBind: { share: 0.35, most: 2 },
  edgeDash: { shares: [0.75, 0.75, 1.3], ticks: 60 },
  bladeFan: { count: 6, ticks: 300, radius: 3.4, size: 0.7, turn: 48, gap: 15, power: 0.4 },
  /** 죽일 때마다 한 번 더. 마지막 벼림쇠가 줄이는 재사용은 온 길이의 `coolMost`까지다 */
  edgeFlurry: { most: 12, coolMost: 0.5 },
} as const
