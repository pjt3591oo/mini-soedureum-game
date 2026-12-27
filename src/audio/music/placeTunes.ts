// 제목, 다섯 지역, 굴, 엔딩의 곡(06의 15.1절). 줄 합주와 나팔 무리, 큰 합창, 북 무리가 차례로 쌓여 꼭대기에 닿는다.
// 도막은 A, A′, B, A″ 넷이고 되풀이마다 부르는 무리와 화음이 바뀐다. 주제 "울음"은 5도를 솟았다가 두 번 처진다.
// 가락은 여성 합창의 높이로 적는다. 무리의 글자는 notation.ts의 SINGERS다.
import { sheet, type Voice } from './notation.ts'
import type { Score } from './types.ts'

/** 주제 "울음" 여덟 마디. 다른 곡들이 이 머리꼴을 나눠 갖는다 */
export const CRY = `D4:1 A4:2 G4:.5 F4:.5 | G4:1.5 F4:.5 D4:2 | F4:1 C5:2 A4:.5 G4:.5 | A4:3 r:1
  | D4:1 A4:1.5 C5:.5 D5:1 | C5:1 A4:1 G4:2 | F4:1 G4:1 C4:1.5 r:.5 | D4:4`
export const CRY_CHORDS = 'D Bb F A D F+C Bb+C D'
/** 같은 주제 아래에서 베이스가 다른 길로 걷는다 */
export const CRY_LIFT = 'Bb C F/A D Bb F/C+C Bb+C D'

type Tone = Partial<Voice>
/** 옥타브로 겹친 낮은 줄 */
export const deep = (gain: number, tone: Tone = {}): Voice => ({
  ...{ instrument: 'strings', layer: 'base', gain, attack: 0.3, release: 0.7, wet: 0.25 },
  ...tone,
})
/** 바탕에 까는 줄 */
export const bed = (gain: number, tone: Tone = {}): Voice => ({
  ...{ instrument: 'strings', layer: 'base', gain, attack: 0.6, release: 0.9 },
  ...tone,
})
/** 말없이 까는 합창 */
export const men = (gain: number, tone: Tone = {}): Voice => ({
  ...{ instrument: 'choirLow', layer: 'base', gain, attack: 0.6, release: 0.9, pan: -0.1 },
  ...tone,
})
export const women = (gain: number, tone: Tone = {}): Voice => ({
  ...{ instrument: 'choirHigh', layer: 'base', gain, attack: 0.6, release: 0.9, pan: 0.1 },
  ...tone,
})
/** 자리 */
export const MEN = { count: 2, low: 45, high: 57 }
export const WOMEN = { count: 2, low: 57, high: 69 }
/** 싸움의 겹: 큰북, 가죽북 무리, 나팔의 찌름. 달리는 줄은 악보의 `gallop`이다 */
export const boom = (gain = 0.8): Voice => ({ instrument: 'bigDrum', layer: 'battle', gain })
export const war = (gain = 0.85): Voice => ({ instrument: 'warDrum', layer: 'battle', gain })
/** 지역의 전투에서 달리는 줄의 크기. 지역마다 다른 앞선 악기에 자리를 내준다 */
const UNDER = 0.63
export const stab = (gain = 0.95): Voice => ({
  ...{ instrument: 'brass', layer: 'battle', gain, pan: 0.15, attack: 0.012, release: 0.14 },
})

/** 텅 빈 골짜기에 첫 불씨가 붙는다. 다섯째 마디(18초)에 모두가 함께 터진다 */
const title = (): Score =>
  sheet('title', {
    ...{ bpm: 54, beatsPerBar: 4, trim: 0.29 },
    harmony: [CRY_CHORDS, CRY_LIFT, 'F C/E D Bb F/A G+A Bb C', CRY_CHORDS],
    arc: [
      ...([
        [0, 0.5],
        [3, 0.72],
        [4, 1],
        [8, 0.95],
        [8, 0.55],
        [12, 0.72],
        [16, 0.8],
      ] as const),
      ...([
        [16, 0.6],
        [20, 0.75],
        [24, 1],
        [31, 1],
        [32, 0.6],
      ] as const),
    ],
  })
    .ground(deep(0.8))
    .pad(bed(0.42), {
      on: [
        [2, 8],
        [10, 32],
      ],
    })
    .pad(men(0.45), {
      ...MEN,
      on: [
        [2, 8],
        [12, 16],
        [20, 32],
      ],
    })
    .pad(women(0.4), {
      ...WOMEN,
      on: [
        [4, 8],
        [14, 16],
        [22, 32],
      ],
    })
    .theme(
      [
        CRY,
        CRY,
        `A4:2 C5:2 | G4:3 A4:1 | F4:1 A4:1 D5:2 | D5:1 C5:1 F4:2 | C5:2 A4:1 F4:1 | G4:2 A4:2
          | F4:1 G4:1 D4:2 | G4:4`,
        CRY,
      ],
      'hS hbtswm mS hSw wsS wmshb hbtswml hbtswml',
    )
    // 되풀이에서는 낮은 나팔이 마주 걷는다
    .theme(
      [
        null,
        `D4:4 | C4:2 G4:2 | F4:4 | D4:2 F4:2 | F4:4 | C4:2 C4:2 | D4:2 C4:2 | A4:4`,
        `F4:4 | C4:4 | D4:2 F4:2 | D4:4 | F4:2 A4:2 | D4:2 C4:2 | D4:2 F4:2 | C4:4`,
        `F4:4 | F4:2 D4:2 | A4:2 F4:2 | A4:2 C4:2 | F4:4 | F4:2 D4:2 | D4:2 G4:2 | A4:4`,
      ],
      '- - r hr hr h h h',
      { gain: 0.5 },
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.9, pan: 0.3 },
      [null, '4 . 5 . 6 . 5 . | 4 . 5 . 6 . 4 .', '4 . 5 . 6 . 5 4', null],
      12,
    )
    .riff({ instrument: 'spiccato', layer: 'pulse', gain: 0.4 }, [
      null,
      null,
      null,
      '0 2 4 2 5 4 2 4',
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.35 }, [
      'x....... | x....... | x....... | x...x... | X..xX..x | X..x..x. | X..xX..x | X..x....',
      'x....... | ........ | x....... | ........ | x....... | ....x... | x...x... | x..xx.xx',
      'x....... | ........ | x....... | ....x... | x...x... | x...x... | X..xX... | X.x.X.xx',
      'X..xX..x | X..x..x. | X..xX..x | X..x..xx | X..xX..x | X..x..x. | X..xX..x | X.......',
    ])
    .roll({ instrument: 'warDrum', layer: 'pulse', gain: 0.98 }, [
      [3, 4],
      [15, 16],
      [23, 24],
      [27.5, 28],
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.83 }, [
      '........ | ........ | ........ | ........ | x...x..o | ..x.x... | x...x..o | ..x.x...',
      null,
      null,
      'x..ox..o | ..x.x..o | x..ox..o | ..x.x.xx | x..ox..o | ..x.x..o | x..ox.xx | x.......',
    ])
    .burst('pulse', [4, 16, 24, 28])
    .done()

/** 못마을. 물레가 도는 장중하고 따뜻한 세 박 */
const pond = (): Score =>
  sheet('pond', {
    ...{ bpm: 72, beatsPerBar: 3, trim: 0.26, battle: 2.0 },
    harmony: [
      'F F/A Bb C D F/A C F',
      'F F/A Bb C/E G F/A C C',
      'D Bb F/A C F D G C',
      'F F/A G C D Bb C F',
    ],
    arc: [
      ...([
        [0, 0.55],
        [8, 0.7],
        [15, 0.85],
        [16, 0.6],
        [22, 0.85],
        [24, 1],
        [29, 1],
      ] as const),
      ...([
        [31, 0.6],
        [32, 0.55],
      ] as const),
    ],
  })
    .ground(deep(0.75))
    .pad(bed(0.4), { low: 53, high: 67 })
    .pad(men(0.36), {
      ...MEN,
      on: [
        [8, 16],
        [20, 32],
      ],
    })
    .theme(
      [
        `F4:1 C5:2 | A4:1.5 G4:.5 F4:1 | G4:2 D4:1 | C4:3 | D4:1 F4:1 A4:1 | C5:2 A4:1
          | G4:1 A4:.5 G4:.5 D4:1 | F4:3`,
        `F4:.5 G4:.5 C5:2 | A4:1 C5:.5 A4:.5 G4:1 | F4:1 G4:1 D4:1 | C4:2 D4:.5 F4:.5
          | G4:1 F4:1 D4:1 | A4:1.5 C5:.5 A4:1 | G4:1 F4:.5 G4:.5 A4:1 | G4:3`,
        `A4:2 G4:1 | F4:1 D4:2 | A4:1 G4:1 F4:1 | G4:3 | C5:1.5 A4:.5 G4:1 | F4:1 A4:2
          | D4:1.5 F4:.5 G4:1 | C5:3`,
        `F4:1 C5:2 | A4:1.5 G4:.5 F4:1 | G4:1 A4:1 D4:1 | C4:2 r:1 | D4:.5 F4:.5 A4:1 C5:1
          | A4:1 F4:2 | G4:1 A4:.5 G4:.5 C4:1 | F4:3`,
      ],
      'Sr hS hSr hsS mw wmS hswm hS',
    )
    .theme(
      [
        null,
        `C4:3 | C4:1 F4:2 | D4:3 | G4:3 | D4:3 | F4:3 | C4:2 D4:1 | C4:3`,
        `F4:3 | D4:3 | C4:3 | C4:2 D4:1 | F4:3 | D4:3 | D4:3 | C4:3`,
        `A4:3 | F4:3 | D4:3 | G4:2 D4:1 | F4:3 | D4:3 | C4:2 D4:1 | A4:3`,
      ],
      '- - m m h h h r',
      { gain: 0.45 },
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.9, pan: 0.3 },
      [
        '. 4 6 | . 6 5',
        '. . 4 . 6 5 | . . 5 6 4 .',
        '3 . 5 . 6 5 | . . 4 . 6 .',
        '. 4 6 5 6 4 | . . 6 . 5 .',
      ],
      12,
    )
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 0.98 }, [
      'o.. | ...',
      'x.. | ..o',
      'o.. | ... | x.. | ... | x.. | ..x | x.. | x.x',
      'X.. | x.x | X.. | x.. | X.. | x.x | x.. | o..',
    ])
    .burst('pulse', [24], 0.6)
    // 전투: 세 박을 여섯으로 갈라 물레가 빨라진다
    .gallop(
      [
        '0 . 0 2 . 0 | 0 . 0 1 2 1',
        '0 0 . 2 0 . | 0 . 0 1 2 1',
        '0 . 2 0 1 2 | 0 0 . 2 1 .',
        '0 . 0 2 . 0 | 0 1 2 4 2 1',
      ],
      UNDER,
    )
    .hit(boom(), ['X..x.. | X...x.', 'X..x.. | X...x.', 'X...x. | X..x.x', 'X..x.. | X.x.x.'])
    .hit(war(0.6), ['..x.ox | ..x.x.', '..x.ox | .ox.xo', '.x..x. | ..x.xo', '..x.ox | .ox.xx'])
    .riff(stab(), [
      null,
      '. . . . . . | . . . 2+4 . .',
      '2+4 . . . . . | . . . . . .',
      '. . . . . . | 2+4 . . 2+4 . .',
    ])
    // 앞선 악기: 물레처럼 도는 쇠줄
    .riff(
      { instrument: 'wire', layer: 'battle', gain: 2.4, pan: 0.2 },
      ['4 5 6 5 4 2 | 4 5 6 4 5 2', '4 6 5 4 6 5 | 4 5 6 5 4 5', '6 5 4 6 5 4 | 4 5 6 5 4 2', null],
      12,
    )
    .riff({ instrument: 'reed', layer: 'battle', gain: 1.1, pan: -0.25, attack: 0.03 }, [
      ...[null, null, null],
      '4 - 5 6 - 5 | 4 - 5 4 - -',
    ])
    .swell({ instrument: 'horn', gain: 0.7, attack: 0.12 }, '4 - . | . 3 -')
    .swell({ instrument: 'choirLow', gain: 0.6 }, '4 - - | 5 - -')
    .wedges(4)
    .done()

/** 숯막 숲. 재 속에서 낮은 합창이 부르는 어두운 성가 */
const wood = (): Score =>
  sheet('wood', {
    ...{ bpm: 60, beatsPerBar: 4, trim: 0.26, battle: 2.0 },
    harmony: [
      'D D C D Bb D C D',
      'D F C A Bb D C D',
      'F Bb G G D F F/C+A D',
      'D Bb G+C F Bb D C D',
    ],
    arc: [
      ...([
        [0, 0.6],
        [7, 0.75],
        [8, 0.6],
        [14, 0.85],
        [16, 0.7],
        [21, 1],
        [24, 1],
      ] as const),
      ...([
        [27, 0.9],
        [28, 0.65],
        [32, 0.6],
      ] as const),
    ],
  })
    .ground(deep(0.85, { attack: 0.8, release: 1 }))
    .pad(bed(0.34, { attack: 1 }), { low: 50, high: 62, on: [[4, 32]] })
    .pad(men(0.4), { ...MEN, on: [[8, 32]] })
    .theme(
      [
        `D4:3 F4:1 | A4:2 r:2 | G4:1.5 F4:.5 C4:2 | D4:4 | r:4 | F4:1 A4:2 G4:1 | C4:3 r:1 | D4:4`,
        `r:2 D4:1 F4:1 | A4:3 r:1 | C5:1.5 A4:.5 G4:2 | A4:4 | r:4 | D4:1 A4:1.5 G4:.5 F4:1
          | C4:2 G4:2 | D4:4`,
        `A4:2 C5:2 | D5:1 F4:3 | r:2 G4:2 | G4:2 D4:2 | D4:2 A4:2 | F4:1 A4:3 | C5:2 A4:2 | D4:3 r:1`,
        `D4:1 A4:2 G4:.5 F4:.5 | F4:2 r:2 | G4:1 D5:1 C5:2 | A4:4 | r:4 | F4:1 A4:2 G4:1 | G4:1 C4:3
          | D4:4`,
      ],
      'm mS mS mhS wmS wmhS hmwS mS',
    )
    .theme(
      [
        null,
        `A4:4 | F4:4 | G4:2 C4:2 | C4:4 | F4:4 | F4:2 D4:2 | G4:4 | A4:4`,
        null,
        `F4:4 | D4:4 | D4:2 G4:2 | F4:2 C4:2 | D4:4 | D4:4 | C4:2 G4:2 | A4:4`,
      ],
      '- - h h - - b h',
      { gain: 0.4 },
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.8, pan: 0.38 },
      [
        '. . . . . 6 . . | . . . . . . . . | . . . 5 . . . . | . . . . . . . 6',
        '. . . 6 . . . . | . . . . . . 5 . | . . . . . . . . | . 6 . . . . 5 .',
        null,
        '. . . . . 6 . . | . . 5 . . . . . | . . . . . . . 6 | . . . 4 . . . .',
      ],
      12,
    )
    .hit({ instrument: 'scrap', layer: 'pulse', gain: 0.4, pan: -0.55, wet: 0.8 }, [
      '........ | .....o.. | ........ | ..o.....',
      '......o. | ........ | ........ | ...o....',
      '........ | .o...... | .......o | ........',
      '...o.... | ........ | .....o.. | ........',
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.05 }, [
      'x....... | ........ | o....... | ........',
      'x....... | ........ | x....... | ......o.',
      'x....... | x...x... | x....... | x...x... | X...x... | X...x... | X..xx... | X.......',
      'X...x... | X...x... | X..xx... | X....... | x....... | ........ | o....... | ........',
    ])
    .burst('pulse', [21], 0.55)
    // 전투: 두 배 빠른 결. 숯이 튀듯 엇박으로 친다
    .gallop(
      [
        '0 . . 0 . . 2 . 0 . . 0 . 1 . . | 0 . . 0 . . 2 . 0 . 3 . 2 . 1 .',
        '0 . . 0 . . 2 . 0 . . 0 . 1 . . | 0 . 0 . . 2 . . 3 . . 2 . 1 . .',
        '0 . 2 . . 0 . . 1 . . 0 . . 2 . | 0 . . 0 . . 2 . 0 . 1 . 2 . . .',
        '0 . . 0 . . 2 . 0 . . 0 . 1 . . | 0 . . 0 . 2 . 3 . 2 . 1 . 0 . .',
      ],
      UNDER,
    )
    .hit(boom(), [
      'X.....x...x..... | X.....x...x...x.',
      'X.....x...x..... | X..x......x...x.',
      'X...x.....X..... | X.....x...x.....',
      'X.....x...x..... | X..x..x...x.x.x.',
    ])
    .hit(war(0.6), [
      '....x..o....x.o. | ....x..o..o.x...',
      '....x..o....x.oo | ....x..o..o.x...',
      '..o.x...o...x... | ....x.oo....x.o.',
      '....x..o....x.oo | ....x..o..o.xoxx',
    ])
    .riff(stab(), [
      null,
      '. . . . . . . . . . . . . . . . | . . . . . . . . . . 2+4 . . . . .',
      '2+4 . . . . . . . . . . . . . . . | . . . . . . 2+4 . . . . . . . . .',
      '. . . . . . . . . . . . . . . . | 2+4 . . . . . 2+4 . . . . . . . . .',
    ])
    // 앞선 악기: 낮은 합창의 찌름과 튀는 부스러기
    .riff({ instrument: 'choirLow', layer: 'battle', gain: 0.9, attack: 0.03, release: 0.22 }, [
      '4+6 - . . . . 4+6 - . . . . . . . . | 4+6 - . . . . 4+6 - . . 5+6 - . . . .',
      '4+6 - . . . . 4+6 - . . 5+6 - . . . . | 4+6 - . . . . 4+6 - . . . . . . . .',
      '. . . . 4+6 - . . . . 4+6 - . . . . | 5+6 - . . . . 4+6 - . . . . 4+6 - . .',
      '4+6 - . . . . 4+6 - . . 5+6 - . . . . | 4+6 - . . . . 4+6 - . . 5+6 - 4+6 - . .',
    ])
    .hit(
      { instrument: 'scrap', layer: 'battle', gain: 1.2, pan: -0.5 },
      Array(4).fill('...o......x..o.. | .....o.x......o.'),
    )
    .swell({ instrument: 'choirLow', gain: 0.8 }, '4 - 3 - | 2 - - -')
    .swell({ instrument: 'horn', gain: 0.6 }, '0 - . . | . 0 . .', 12)
    .wedges(4)
    .done()

/** 쇳물 벌. 절뚝이는 다섯 박의 무거운 행진 */
const slag = (): Score =>
  sheet('slag', {
    ...{ bpm: 80, beatsPerBar: 5, trim: 0.25, battle: 2.0 },
    harmony: [
      'G Bb G F C D F Bb+G',
      'G F C G F/A C F D',
      'Bb F/A F G Bb F/C C D',
      'G Bb G D F/A Bb F G',
    ],
    arc: [
      ...([
        [0, 0.6],
        [8, 0.75],
        [14, 0.9],
        [16, 0.65],
        [22, 0.95],
        [24, 1],
        [28, 1],
      ] as const),
      ...([
        [30, 0.7],
        [32, 0.6],
      ] as const),
    ],
  })
    .riff(deep(0.95, { attack: 0.08, release: 0.4 }), [
      '0 - - 2 0',
      '0 - - 2 0 | 0 - 2 - -',
      '0 - - - 2 | 0 - - 2 0',
      '0 - - 2 0',
    ])
    .pad(bed(0.36, { attack: 0.3 }), { low: 50, high: 64 })
    .pad(men(0.4, { attack: 0.3 }), {
      ...MEN,
      on: [
        [8, 16],
        [20, 32],
      ],
    })
    .theme(
      [
        `G4:2 C5:1 A4:2 | F4:3 D4:2 | G4:2 D5:1 C5:2 | A4:5 | G4:2 C5:1 A4:2 | F4:3 D4:2
          | C5:1 D5:2 A4:2 | F4:2 G4:3`,
        `G4:1 D5:2 C5:1 A4:1 | A4:3 F4:2 | G4:1 C5:2 G4:2 | G4:5 | F4:2 G4:1 A4:2 | C5:3 D5:2
          | C5:2 A4:1 F4:2 | D4:5`,
        `D5:3 C5:2 | A4:2 C5:1 G4:2 | F4:2 A4:1 C5:2 | D5:5 | F4:2 D5:1 C5:2 | A4:3 G4:2
          | C5:2 D5:1 G4:2 | A4:5`,
        `G4:2 C5:1 A4:2 | F4:1 G4:2 D4:2 | G4:2 D5:1 C5:2 | D5:3 A4:2 | A4:2 C5:1 G4:2 | F4:3 D4:2
          | C4:2 D4:1 F4:2 | G4:5`,
      ],
      'S Sh h hbS wmS wmSh hbSwm hSm',
    )
    .theme(
      [
        null,
        `D4:5 | C4:5 | C4:3 D4:2 | D4:5 | C4:5 | G4:5 | F4:3 C4:2 | A4:5`,
        `F4:5 | F4:5 | C4:3 F4:2 | D4:5 | D4:5 | C4:5 | G4:5 | F4:3 D4:2`,
        `D4:5 | D4:5 | D4:3 G4:2 | F4:3 D4:2 | F4:5 | D4:5 | A4:3 C4:2 | D4:5`,
      ],
      '- - m m h h m m',
      { gain: 0.42 },
    )
    .sing({ instrument: 'ironBell', layer: 'pulse', gain: 0.85, pan: 0.45 }, [
      `D3:5 | r:5 | r:5 | r:5 | r:5 | D3:5 | r:5 | r:3 G3:2`,
      `D3:5 | r:5 | r:5 | G3:5 | r:5 | r:5 | r:5 | r:3 D3:2`,
      `r:3 D3:2 | r:5 | r:5 | G3:5 | r:3 D3:2 | r:5 | r:5 | D3:5`,
      `D3:5 | r:5 | r:5 | r:3 D3:2 | r:5 | D3:5 | r:5 | G3:5`,
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.05 }, [
      'x..o. | x....',
      'x..x. | x..o.',
      'x..o. | X..x.',
      'X..x. | X..xo',
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.52 }, [
      null,
      '...x. | ....o',
      '...x. | ..o.x',
      '..ox. | ...xx',
    ])
    .hit({ instrument: 'chain', layer: 'pulse', gain: 0.4, pan: -0.5 }, [
      '..... | ....o',
      '...o. | .....',
      '..... | ..o..',
      '....o | ...o.',
    ])
    .burst('pulse', [24], 0.6)
    // 전투: 3+2로 절며 달린다
    .gallop(
      [
        '0 . 0 0 . 0 2 . 2 1 | 0 . 0 0 . 0 4 . 3 2',
        '0 . 0 2 . 0 3 . 2 . | 0 . 0 0 . 0 4 . 3 2',
        '0 0 . 2 . 0 0 . 2 1 | 0 . 0 0 . 3 2 . 1 .',
        '0 . 0 0 . 0 2 . 2 1 | 0 . 0 2 0 . 4 3 2 1',
      ],
      UNDER,
    )
    .hit(boom(), Array(4).fill('X....xX... | X....xX.x.'))
    .hit(war(0.6), [
      '..xo....xo | ..x.o...xx',
      '..xo....xo | ..x.o..oxx',
      '...x..o.x. | ..x.o...xo',
      '..xo....xo | ..xoo..oxx',
    ])
    .riff(stab(), [
      null,
      '. . . . . . 2+4 . . . | . . . . . . . . . .',
      '2+4 . . . . . . . . . | . . . . . . 2+4 . . .',
      '2+4 . . . . . 2+4 . . . | . . . . . . . . . .',
    ])
    // 앞선 악기: 끌리는 사슬과 모루
    .hit(
      { instrument: 'chain', layer: 'battle', gain: 1.9, pan: -0.45 },
      Array(4).fill('o...x...o. | o...x..o.x'),
    )
    .hit({ instrument: 'anvil', layer: 'battle', gain: 1.6, pan: 0.35 }, [
      '..x.....x. | ..x.......',
      '..x.....x. | ..x....x..',
      '...x..x... | ..x.....x.',
      '..x.....x. | ..x..x.xx.',
    ])
    .swell({ instrument: 'horn', gain: 0.7 }, '4 - - . . | . . . 2 -')
    .swell({ instrument: 'choirLow', gain: 0.6 }, '4 - - 5 - | 4 - - - -')
    .wedges(4)
    .done()

/** 한 음을 한 박에 여덟 번 켜는 떨림 */
const SHIVER = {
  low: `${Array(16).fill('4').join(' ')} ${Array(16).fill('5').join(' ')}`,
  high: `${Array(16).fill('6').join(' ')} ${Array(8).fill('5').join(' ')} ${Array(8).fill('4').join(' ')}`,
}

/** 식은 능선. 높은 줄이 넓게 펼쳐지고 먼 나팔이 벼랑 너머에서 답한다 */
const ridge = (): Score =>
  sheet('ridge', {
    ...{ bpm: 50, beatsPerBar: 4, trim: 0.26, battle: 2.0 },
    harmony: [
      'A D F C F C Bb A',
      'F Bb F D F/A G Bb+C D',
      'D Bb C F D F/A C A',
      'A Bb F C F/A G Bb+C A',
    ],
    arc: [
      ...([
        [0, 0.6],
        [6, 0.8],
        [8, 0.65],
        [14, 0.95],
        [16, 0.7],
        [18, 0.6],
        [23, 0.95],
      ] as const),
      ...([
        [24, 1],
        [29, 0.95],
        [31, 0.65],
        [32, 0.6],
      ] as const),
    ],
  })
    .ground(deep(0.7, { attack: 1, release: 1.3 }))
    .pad(bed(0.5, { attack: 1.1, release: 1.4 }), { low: 57, high: 72 })
    .pad(men(0.4), {
      ...MEN,
      on: [
        [8, 16],
        [22, 30],
      ],
    })
    .pad(women(0.32), {
      ...WOMEN,
      on: [
        [12, 16],
        [24, 30],
      ],
    })
    .theme(
      [
        `A4:3 G4:1 | D4:4 | C4:2 D4:1 F4:1 | G4:4 | A4:2 C5:2 | A4:1 G4:3 | D4:2 F4:2 | A4:4`,
        `A4:2 G4:1 F4:1 | F4:2 D4:2 | C4:1 F4:1 A4:2 | A4:4 | C5:3 A4:1 | G4:2 D4:2 | F4:1 G4:1 C5:2
          | D5:4`,
        `D4:1 A4:2 G4:.5 F4:.5 | F4:2 D4:2 | C4:1 G4:3 | A4:2 r:2 | D4:1 C5:1 A4:2 | A4:1 G4:1 F4:2
          | G4:2 C5:2 | A4:4`,
        `A4:3 G4:1 | D4:3 r:1 | C4:2 D4:1 F4:1 | G4:3 A4:1 | C5:2 A4:2 | G4:2 D4:2 | F4:1 D4:1 C4:2
          | A4:4`,
      ],
      's sw hs hswS h hmw hbswm hs',
    )
    // 먼 나팔이 떨어져 답한다
    .sing({ instrument: 'horn', layer: 'melody', gain: 0.5, pan: 0.5, wet: 1 }, [
      `r:4 | r:1 A3:2 D4:1 | r:4 | r:1 G3:1 C4:2 | r:4 | r:2 G3:2 | r:4 | r:1 C4:1 A3:2`,
      `r:4 | r:2 F3:2 | r:4 | r:1 D3:1 A3:2 | r:4 | r:2 Bb3:2 | r:4 | r:1 A3:2 D4:1`,
      `r:4 | r:4 | r:4 | r:2 F3:1 C4:1 | r:4 | r:4 | r:4 | r:1 C4:1 A3:2`,
      `r:4 | r:3 F3:1 | r:4 | r:4 | r:4 | r:4 | r:4 | r:1 C4:1 A3:2`,
    ])
    .sing({ instrument: 'smallBell', layer: 'pulse', gain: 0.6, pan: 0.55, wet: 0.9 }, [
      `r:3 A4:1 | r:2 D4:1 r:1 | r:4 | r:2 G4:2 | r:3 C5:1 | r:4 | r:3 F4:1 | r:2 A4:2`,
      `r:3 A4:1 | r:4 | r:3 C5:1 | r:2 A4:2 | r:4 | r:3 G4:1 | r:4 | r:2 D4:2`,
      `r:2 A4:2 | r:4 | r:2 G4:2 | r:3 A4:1 | r:4 | r:2 C5:2 | r:4 | r:3 A4:1`,
      `r:3 A4:1 | r:2 D4:2 | r:4 | r:2 G4:2 | r:3 C5:1 | r:3 G4:1 | r:4 | r:2 A4:2`,
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.05 }, [
      'x....... | ........ | o....... | ........',
      'x....... | ........ | x....... | x....... | x...x... | x....... | x...x... | X.......',
      'o....... | ........ | o....... | ........ | x....... | x...x... | x...x... | x..xx.xx',
      'X....... | x...x... | X....... | x...x... | X....... | x....... | x....... | ........',
    ])
    .roll({ instrument: 'warDrum', layer: 'pulse', gain: 0.68 }, [[23, 24]])
    .burst('pulse', [12, 24], 0.6)
    // 전투: 느린 노래 아래에서 두 배 빠른 발이 벼랑을 탄다
    .gallop(
      [
        '0 . 0 0 2 . 0 . 0 . 0 0 1 . 2 . | 0 . 0 0 2 . 0 . 3 . 2 . 1 . 2 .',
        '0 . 0 0 2 . 0 . 0 . 0 0 1 . 2 . | 0 0 . 2 0 0 . 1 0 0 . 2 3 . 2 .',
        '0 . 2 . 0 0 2 . 0 . 1 . 0 0 2 . | 0 . 0 0 2 . 0 . 3 . 2 . 1 . 2 .',
        '0 . 0 0 2 . 0 . 0 . 0 0 1 . 2 . | 0 . 2 0 1 . 2 0 3 . 2 3 2 1 . 0',
      ],
      UNDER,
    )
    .hit(boom(), Array(4).fill('X.......x.x..... | X.....x.x.......'))
    .hit(war(0.6), [
      '....x..o....x.oo | ....x..o..o.x...',
      '....x..o....x.oo | ....x.o...o.x.x.',
      '....x.o.....x..o | ....x..o..o.x...',
      '....x..o....x.oo | ....x.o.x.o.xoxx',
    ])
    .riff(stab(), [
      null,
      '2+4 . . . . . . . . . . . . . . . | . . . . . . . . 2+4 . . . . . . .',
      '. . . . . . . . . . . . . . . . | 2+4 . . 2+4 . . . . . . . . . . . .',
      '2+4 . . . . . . . . . . . . . . . | . . . . . . . . 2+4 . . . . . . .',
    ])
    .hit(
      { instrument: 'anvil', layer: 'battle', gain: 0.35, pan: 0.4, wet: 0.6 },
      Array(4).fill('......x......... | ..............x.'),
    )
    // 앞선 악기: 벼랑 위에서 떠는 높은 줄과 작은 종
    .riff(
      {
        instrument: 'strings',
        layer: 'battle',
        gain: 0.72,
        pan: -0.2,
        attack: 0.02,
        release: 0.09,
      },
      [SHIVER.low, SHIVER.high, SHIVER.low, SHIVER.high],
      12,
    )
    .sing({ instrument: 'smallBell', layer: 'battle', gain: 0.9, pan: 0.5 }, [
      `A4:1 C5:2 A4:1 | D4:1 A4:1 F4:2 | F4:1 A4:2 C5:1 | C5:1 G4:3 | A4:1 F4:1 C5:2 | G4:1 C5:3
        | F4:1 D4:3 | A4:2 C5:2`,
      `C5:1 A4:3 | F4:1 D4:1 F4:2 | A4:1 C5:3 | A4:1 F4:1 D4:2 | C5:1 A4:1 F4:2 | G4:1 D4:3
        | F4:1 D4:1 G4:1 C5:1 | D5:2 A4:2`,
      null,
      `C5:1 A4:1 C5:2 | D4:1 F4:3 | A4:1 C5:1 A4:2 | G4:1 C5:3 | C5:1 A4:1 F4:2 | D4:1 G4:3
        | F4:1 D4:1 G4:1 C5:1 | A4:4`,
    ])
    .swell({ instrument: 'horn', gain: 0.7 }, '4 - . 3 | - . . .')
    .swell({ instrument: 'choirLow', gain: 0.6 }, '4 - - - | 5 - - -')
    .wedges(4)
    .done()

/** 대주조당. 무너진 지붕 아래로 가는 장송 행진. 합창과 종이 이끈다 */
const yard = (): Score =>
  sheet('yard', {
    ...{ bpm: 76, beatsPerBar: 4, trim: 0.22, battle: 2.0 },
    harmony: [CRY_CHORDS, CRY_LIFT, 'Bb F/A C C F D Bb A', CRY_CHORDS],
    arc: [
      ...([
        [0, 0.6],
        [8, 0.75],
        [12, 0.95],
        [15, 0.95],
        [16, 0.6],
        [23, 0.9],
        [24, 1],
      ] as const),
      ...([
        [30, 1],
        [32, 0.6],
      ] as const),
    ],
  })
    .ground(deep(0.8))
    .pad(bed(0.38), { low: 50, high: 65 })
    .pad(men(0.5), MEN)
    .pad(women(0.36), {
      ...WOMEN,
      on: [
        [12, 16],
        [20, 32],
      ],
    })
    .hit({ instrument: 'bigDrum', layer: 'base', gain: 1.2 }, [
      'x....o..',
      'X....x.. | x....o..',
      'x....o.. | x....o.o',
      'X..x.x.. | X....xx.',
    ])
    .theme(
      [
        CRY,
        CRY,
        `D5:3 C5:1 | A4:2 F4:2 | G4:1 C5:2 A4:1 | G4:4 | F4:1 C5:2 A4:.5 G4:.5 | A4:1 F4:1 D4:2
          | C4:1 D4:1 F4:2 | A4:4`,
        CRY,
      ],
      'mS mhS hmS hbmwS wS wmhS hbtmws hbtmws',
    )
    .theme(
      [
        null,
        `D4:2 F4:2 | G4:2 C4:2 | F4:2 A4:2 | A4:2 D4:2 | F4:4 | F4:2 C4:2 | D4:2 G4:2 | F4:4`,
        `F4:4 | F4:2 C4:2 | C4:4 | C4:4 | A4:4 | F4:4 | D4:4 | C4:4`,
        `F4:2 D4:2 | F4:4 | A4:2 F4:2 | A4:2 C4:2 | A4:2 F4:2 | F4:2 C4:2 | D4:2 G4:2 | A4:4`,
      ],
      '- - r r h h r hr',
      { gain: 0.5 },
    )
    .sing({ instrument: 'ironBell', layer: 'pulse', gain: 1.2, pan: -0.4 }, [
      `D3:4 | r:4 | r:4 | A2:4 | D3:4 | r:4 | r:4 | D3:4`,
      `D3:4 | r:4 | r:4 | D3:4 | r:4 | r:4 | r:4 | D3:2 A2:2`,
      `D3:4 | r:4 | G3:4 | r:4 | r:4 | D3:4 | r:4 | A2:4`,
      `D3:4 | D3:4 | r:4 | A2:4 | D3:4 | r:4 | r:4 | D3:4`,
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.6 }, [
      null,
      '....x... | ..o.x...',
      '....x... | ......oo',
      'x...x..o | ..x.x.xx',
    ])
    .burst('pulse', [12, 24], 0.7)
    // 전투: 행진이 두 배의 발로 뛴다
    .gallop(
      [
        '0 . 0 0 2 . 0 1 | 0 . 0 0 3 2 1 .',
        '0 . 0 0 2 . 0 1 | 0 0 . 2 0 0 2 1',
        '0 0 2 0 0 2 0 1 | 0 . 0 0 3 2 1 .',
        '0 . 0 0 2 . 0 1 | 0 2 0 3 0 2 1 0',
      ],
      UNDER,
    )
    .hit(boom(), Array(4).fill('X..x.... | X..x..x.'))
    .hit(war(0.6), [
      '..x.o.x. | ..x.o.xo',
      '..x.o.x. | ..x.o.xx',
      '..xo..x. | ..x.o.xo',
      '..x.o.x. | ..xoo.xx',
    ])
    .riff(stab(), [
      null,
      '2+4 . . . . . . . | . . . . . . 2+4 .',
      '. . . 2+4 . . . . | . . . . . . . .',
      '2+4 . . 2+4 . . . . | . . . . . . 2+4 .',
    ])
    .hit(
      { instrument: 'anvil', layer: 'battle', gain: 0.4, pan: 0.4 },
      Array(4).fill('......x. | ........'),
    )
    // 앞선 악기: 큰 쇠종과 나팔의 부름
    .riff(
      { instrument: 'ironBell', layer: 'battle', gain: 2.3, pan: -0.3 },
      [
        '0 . . . . . . . | . . . . 0 . . .',
        '0 . . . 0 . . . | 0 . . . . . . .',
        '0 . . . . . 0 . | . . . . 0 . . .',
        '0 . . . 0 . . . | 0 . . . 0 . . .',
      ],
      12,
    )
    .riff({ instrument: 'brass', layer: 'battle', gain: 1.5, attack: 0.03, release: 0.2 }, [
      '. . . . . . . . | 2+4 - . 4 2+5 - - .',
      '. . . 4 2+4 - . . | . . . 4 2+5 - . .',
      '4 - . 4 2+4 - - . | . . . . . . . .',
      '. . . . . . 4 5 | 2+4 - . 4 2+5 - . .',
    ])
    .swell({ instrument: 'brass', gain: 0.6 }, '0 - . 0 | 2 - - .', 12)
    .swell({ instrument: 'choirHigh', gain: 0.6, pan: 0.2 }, '4 - - - | 5 - - -', 12)
    .wedges(4)
    .done()

/** 굴. 막힌 방의 낮은 숨. 가락은 부스러기로만 남고, 합창이 돌벽 뒤에서 한 번 크게 다가온다 */
const pit = (): Score =>
  sheet('pit', {
    ...{ bpm: 46, beatsPerBar: 4, trim: 0.27, battle: 2.0 },
    harmony: ['D D D C D D D D', 'D D Bb Bb D D C D', 'C C D D Bb Bb A A', 'D D D C D D C D'],
    arc: [
      ...([
        [0, 0.65],
        [8, 0.75],
        [15, 0.7],
        [16, 0.8],
        [20, 1],
        [23, 1],
        [24, 0.75],
      ] as const),
      ...([[32, 0.65]] as const),
    ],
  })
    .ground(deep(1, { attack: 1.3, release: 1.5 }))
    .pad(bed(0.3, { attack: 1.6, release: 1.8 }), { low: 48, high: 60, on: [[8, 32]] })
    .pad(men(0.55, { attack: 1.4, release: 1.6 }), {
      ...MEN,
      on: [
        [4, 8],
        [12, 24],
        [28, 32],
      ],
    })
    .sing({ instrument: 'ironBell', layer: 'melody', gain: 1.5, pan: 0.1, wet: 0.7 }, [
      `F3:.5 G3:.5 A3:2 D3:1 | r:4 | r:4 | C3:2 D3:2 | r:4 | r:4 | A3:.5 G3:.5 D3:3 | r:4`,
      `r:4 | A3:.5 G3:.5 F3:1 D3:2 | r:4 | r:4 | F3:.5 G3:.5 A3:2 D3:1 | r:4 | C3:2 G3:2 | D3:4`,
      `G3:1 C3:3 | r:4 | r:2 F3:.5 G3:.5 A3:1 | D3:4 | r:4 | D3:1 F3:1 D3:2 | r:4 | A2:4`,
      `F3:.5 G3:.5 A3:2 D3:1 | r:4 | D3:.5 A3:1.5 G3:1 F3:1 | C3:4 | r:4 | F3:.5 G3:.5 D3:3
        | r:2 C3:2 | D3:4`,
    ])
    .theme(
      [
        null,
        `r:4 | r:4 | r:2 D4:2 | F4:4 | r:4 | r:4 | C4:2 G4:2 | D4:4`,
        `C4:1 G4:3 | r:4 | D4:1 A4:2 G4:.5 F4:.5 | A4:4 | D4:1 A4:1 F4:2 | F4:2 D4:2 | C4:2 A4:2 | A4:4`,
        `r:4 | r:2 D4:2 | A4:4 | r:4 | r:4 | F4:4 | G4:2 C4:2 | D4:4`,
      ],
      '- - m m mhS mhS m m',
      { gain: 0.8 },
    )
    .hit({ instrument: 'scrap', layer: 'pulse', gain: 0.5, pan: 0.5, wet: 0.8 }, [
      '........ | ......o. | ...o.... | ........',
      '.....o.. | ........ | ........ | ..o....o',
      '........ | ...o.... | .......o | ........',
      '.o...... | ........ | .....o.. | ......o.',
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.12 }, [
      'x....... | ........',
      'x....... | ........',
      'x....... | ....x... | X....... | x...x... | X....... | x...x... | X....... | ........',
      'x....... | ........',
    ])
    // 전투: 벽을 두드리는 듯한 겹박
    .gallop(
      [
        '0 . 0 . 0 . 2 . 0 . 0 1 . 2 . . | 0 . 0 . 0 . 2 . 3 . 2 . 1 . 0 .',
        '0 . 0 . 0 . 2 . 0 . 0 1 . 2 . . | 0 0 . 2 0 0 . 1 0 0 . 2 3 2 1 0',
        '0 . . 2 . 0 0 . 1 . . 2 . 0 0 . | 0 . 0 . 0 . 2 . 3 . 2 . 1 . 0 .',
        '0 . 0 . 0 . 2 . 0 . 0 1 . 2 . . | 0 2 0 . 1 2 0 . 3 2 . 1 2 . 1 0',
      ],
      UNDER,
    )
    .hit(boom(), Array(4).fill('X...x...X.....x. | X...x...X..x....'))
    .hit(war(0.6), [
      '..o...x...o...x. | ..o...x.o.o...xx',
      '..o...x...o...x. | ..o.o.x...o.x.xo',
      '..o...x..o....x. | ..o...x.o.o...xx',
      '..o...x...o...xo | ..o.o.x.o.o.xoxx',
    ])
    .riff(stab(), [
      null,
      '. . . . . . . . . . . . . . . . | . . . . . . . . 2+4 . . . . . . .',
      '2+4 . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .',
      '. . . . . . . . . . . . . . . . | 2+4 . . . . . . . 2+4 . . . . . . .',
    ])
    .hit(
      { instrument: 'scrap', layer: 'battle', gain: 0.9, pan: 0.45 },
      Array(4).fill('...o........x... | ....x......o....'),
    )
    // 앞선 악기: 막힌 방에서 되울리는 쇠종
    .riff(
      { instrument: 'ironBell', layer: 'battle', gain: 1.5, pan: -0.25, wet: 0.7 },
      [
        '0 . . . . . . . 2 . . . . . . . | . . . . 1 . . . 0 . . . . . . .',
        '0 . . . . . 2 . . . . . 1 . . . | 0 . . . . . . . 2 . . . . . . .',
        '2 . . . . . . . 0 . . . . . . . | 1 . . . . . 0 . . . . . 2 . . .',
        '0 . . . . . 2 . . . . . 1 . . . | 0 . . . 2 . . . 1 . . . 0 . . .',
      ],
      12,
    )
    .swell({ instrument: 'horn', gain: 0.7 }, '0 - - . | . . 0 -', 12)
    .swell({ instrument: 'choirLow', gain: 0.7, pan: -0.2 }, '5 - 4 - | 2 - 4 -')
    .wedges(4)
    .done()

/**
 * 가라앉은 거리. 쇳물에 묻힌 도시의 장송곡. 아래에서 큰 종이 느리게 울고, 낮은 합창이 걸어 올라와
 * 셋째 도막에서 모두가 함께 터진다. 전투에서는 쇠종과 나팔이 골목을 메운다
 */
const street = (): Score =>
  sheet('street', {
    ...{ bpm: 62, beatsPerBar: 4, trim: 0.24, battle: 2.0 },
    harmony: ['D D C D F C D D', 'D F C G D F/A C D', 'F C D F/A G C F D', 'D C F D G F/C C D'],
    arc: [
      ...([
        [0, 0.6],
        [8, 0.75],
        [15, 0.95],
        [16, 1],
        [23, 1],
        [24, 0.7],
      ] as const),
      ...([
        [30, 0.85],
        [32, 0.6],
      ] as const),
    ],
  })
    .ground(deep(0.95, { attack: 0.8, release: 1.2 }))
    .pad(bed(0.36, { attack: 1.2, release: 1.4 }), { low: 50, high: 64 })
    .pad(men(0.55, { attack: 1, release: 1.2 }), MEN)
    .pad(women(0.34, { attack: 1, release: 1.2 }), {
      ...WOMEN,
      on: [
        [12, 24],
        [28, 32],
      ],
    })
    // 묻힌 종루의 종. 마당에서 싸우는 이의 종과 같은 쇠다
    .sing({ instrument: 'ironBell', layer: 'base', gain: 1.35, pan: -0.25, wet: 0.7 }, [
      `D3:4 | r:4 | r:4 | D3:4 | r:4 | r:4 | A2:4 | r:4`,
      `D3:4 | r:4 | r:4 | G3:4 | r:4 | r:4 | r:4 | D3:2 A2:2`,
      `F3:4 | r:4 | D3:4 | r:4 | G3:4 | r:4 | F3:4 | D3:4`,
      `D3:4 | r:4 | r:4 | A2:4 | r:4 | r:4 | r:4 | D3:4`,
    ])
    .theme(
      [
        `D4:3 F4:1 | A4:4 | G4:2 C4:2 | D4:4 | F4:1 A4:2 F4:1 | G4:3 C4:1 | D4:1 F4:1 A4:2 | D4:4`,
        `D4:1 A4:3 | C5:2 A4:1 F4:1 | G4:3 C4:1 | D4:2 G4:2 | A4:1 D5:2 A4:1 | C5:2 F4:2
          | G4:1 C5:1 G4:2 | A4:4`,
        `C5:2 A4:1 F4:1 | G4:2 C5:2 | D5:3 A4:1 | C5:4 | D5:2 G4:1 D4:1 | C5:2 G4:2
          | A4:1 C5:1 F4:2 | A4:4`,
        `D4:3 A4:1 | G4:4 | F4:2 A4:2 | D4:4 | G4:2 D4:2 | F4:2 C4:2 | G4:1 C5:1 G4:2 | D4:4`,
      ],
      'm mS mhS hmS hbtwmS hbtwms mS mhS',
    )
    .theme(
      [
        null,
        `F4:4 | A4:4 | C4:4 | G4:4 | F4:4 | A4:2 C4:2 | C4:4 | D4:4`,
        `F4:4 | C4:4 | F4:2 D4:2 | A4:4 | G4:2 D4:2 | C4:4 | F4:4 | D4:4`,
        `A4:4 | C4:4 | F4:4 | F4:4 | D4:4 | C4:4 | C4:4 | A4:4`,
      ],
      '- - r r hr hr r r',
      { gain: 0.5 },
    )
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.2 }, [
      'x....... | ........ | x....... | ....x...',
      'x....... | ....x... | x....... | x...x...',
      'X..x.... | x...x...',
      'x....... | ........ | x....... | ....x.xx',
    ])
    .hit({ instrument: 'chain', layer: 'pulse', gain: 0.4, pan: 0.5, wet: 0.7 }, [
      '........ | ....o... | ........ | ..o.....',
      '......o. | ........ | ...o.... | ........',
      '....x... | ........ | ....x... | ......o.',
      '........ | ..o..... | ........ | ....o...',
    ])
    .burst('pulse', [16], 0.7)
    // 전투: 좁은 골목을 달리는 겹박
    .gallop(
      [
        '0 . 0 0 2 . 0 . 1 . 0 0 2 . 3 . | 0 . 0 0 2 . 0 . 3 . 2 . 1 0 0 .',
        '0 . 0 0 2 . 0 . 1 . 0 0 2 . 3 . | 0 0 2 . 0 0 1 . 3 . 2 0 1 2 0 .',
        '0 0 2 0 0 . 3 . 2 . 0 0 1 . 2 . | 0 . 0 0 2 . 0 . 3 2 1 2 0 0 2 .',
        '0 . 0 0 2 . 0 . 1 . 0 0 2 . 3 . | 0 2 0 0 3 . 2 . 0 0 1 . 2 1 0 0',
      ],
      UNDER,
    )
    .hit(boom(), Array(4).fill('X.....x.X...x... | X.....x.X..x..x.'))
    .hit(war(0.6), [
      '....x..o....x... | ....x..o..o.x.xo',
      '....x..o....x.o. | ..o.x..o..o.x.xx',
      '..o.x...o...x..o | ....x.oo..o.x.xo',
      '....x..o....x.o. | ..o.x..oo.o.x.xx',
    ])
    .riff(stab(), [
      '. . . . . . . . . . . . . . . . | 2+4 . . . . . . . . . . . . . . .',
      '2+4 . . . . . . . . . . . . . . . | . . . . . . . . 2+4 . . . . . . .',
      '2+4 . . . . . 2+4 . . . . . . . . . | . . . . . . . . 2+4 . . . . . . .',
      '. . . . . . . . 2+4 . . . . . . . | 2+4 . . . . . 2+4 . . . . . . . . .',
    ])
    .hit(
      { instrument: 'anvil', layer: 'battle', gain: 0.4, pan: 0.4 },
      Array(4).fill('....x........... | ....x.......x...'),
    )
    .riff(
      { instrument: 'ironBell', layer: 'battle', gain: 1.8, pan: 0.3, wet: 0.6 },
      [
        '0 . . . . . . . . . . . . . . . | . . . . . . . . 1 . . . . . . .',
        '0 . . . . . . . 1 . . . . . . . | . . . . . . . . 1 . . . . . . .',
        '1 . . . . . . . 0 . . . . . . . | 1 . . . . . . . 0 . . . . . . .',
        '0 . . . . . . . . . . . 1 . . . | 0 . . . . . . . 1 . . . . . . .',
      ],
      12,
    )
    .swell({ instrument: 'brass', gain: 0.6 }, '0 - . . | 2 - - .', 12)
    .swell({ instrument: 'choirHigh', gain: 0.6, pan: 0.2 }, '4 - - - | 5 - 4 -', 12)
    .wedges(4)
    .done()

/** 주제의 머리꼴을 F로 옮긴 가락과, 반쯤 열린 채 끝나는 두 번째 꼴 */
const DAWN = `F4:1 C5:2 A4:.5 G4:.5 | A4:1.5 G4:.5 F4:2 | A4:1 D5:2 C5:1 | C5:4 | F4:1 C5:1.5 D5:.5 C5:1
  | D5:1 C5:1 F4:2 | G4:1 A4:1 G4:1.5 r:.5 | F4:4`
const DAWN_TURN = `F4:1 C5:2 A4:.5 G4:.5 | A4:1.5 G4:.5 F4:2 | D4:1 A4:2 G4:1 | A4:4 | F4:1 D5:2 C5:1
  | A4:1 C5:1 F4:2 | G4:1 A4:1 D4:1 F4:1 | G4:3 r:1`

/**
 * 엔딩. 주제가 F에서 풀린다. 곁종의 화답(2~10초)이 끝난 뒤에야 시작하고, 돌아갈 때는 빈 마디를 건너뛴다.
 * 어느 곡보다 크고 밝다
 */
const ending = (): Score =>
  sheet('ending', {
    ...{ bpm: 66, beatsPerBar: 4, trim: 0.29, lead: 4, loopTo: 4 },
    // 둘째 마디는 가락이 F에 앉을 때 베이스도 E에서 F로 풀린다
    harmony: [
      'F C/E+F D F/A F Bb C F',
      'F C/E+F D F/A Bb F/A G C',
      'D F/A Bb F C D G C',
      'F C/E+F D F/A F Bb C F',
    ],
    arc: [
      ...([
        [0, 0.6],
        [4, 0.75],
        [8, 1],
        [15, 1],
        [16, 0.7],
        [20, 0.8],
        [24, 1],
      ] as const),
      ...([
        [31, 1],
        [32, 0.65],
      ] as const),
    ],
  })
    .ground(deep(0.8))
    .pad(bed(0.46), { low: 53, high: 69 })
    .pad(men(0.45), { ...MEN, on: [[4, 32]] })
    .pad(women(0.42), {
      ...WOMEN,
      on: [
        [8, 16],
        [20, 32],
      ],
    })
    .theme(
      [
        DAWN,
        DAWN_TURN,
        `D4:1 A4:2 G4:.5 F4:.5 | A4:1 C5:1 A4:2 | F4:1 D4:1 F4:1 A4:1 | A4:3 r:1
          | G4:1.5 A4:.5 C5:2 | A4:1 F4:1 D4:2 | G4:1 D4:1 F4:1 G4:1 | G4:4`,
        DAWN,
      ],
      'hsl hsSm hbtswm hbtswml wmS wmhS hbtswml hbtswml',
    )
    .theme(
      [
        `r:4 | r:4 | r:4 | r:4 | F4:4 | F4:2 D4:2 | C4:4 | A4:4`,
        `A4:4 | G4:4 | F4:2 D4:2 | F4:2 C4:2 | F4:4 | F4:2 C4:2 | D4:4 | C4:4`,
        `F4:4 | F4:2 C4:2 | D4:4 | C4:2 F4:2 | C4:4 | F4:4 | D4:4 | C4:4`,
        `A4:2 F4:2 | G4:2 C4:2 | D4:2 F4:2 | C4:4 | A4:2 F4:2 | F4:2 D4:2 | C4:2 G4:2 | A4:4`,
      ],
      '- r h h h h h h',
      { gain: 0.5 },
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.8, pan: 0.35 },
      ['4 . 5 . 6 . 5 .', '4 5 6 . 5 4 6 .', '4 . 5 6 5 . 4 5', '4 5 6 5 6 5 4 6'],
      12,
    )
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.27 }, [
      'x....... | ........ | x....... | ........ | x....... | x...x... | x...x... | X..xX.xx',
      'X...x..x | X...x...',
      'x....... | x....... | x...x... | x....... | x...x... | x...x... | X..xx... | X.xxX.xx',
      'X..xX..x | X...x..x',
    ])
    .roll({ instrument: 'warDrum', layer: 'pulse', gain: 0.83 }, [
      [7, 8],
      [23, 24],
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.68 }, [
      null,
      '..x.x... | ..x.x..o',
      null,
      '..x.x..o | x.x.x.xx',
    ])
    .sing({ instrument: 'ironBell', layer: 'pulse', gain: 1.1, pan: -0.4 }, [
      null,
      `F3:4 | r:4 | r:4 | F3:4 | r:4 | F3:4 | r:4 | G3:4`,
      null,
      `F3:4 | r:4 | D3:4 | r:4 | F3:4 | r:4 | G3:4 | F3:4`,
    ])
    .burst('pulse', [8, 24, 28])
    .done()

export const PLACE_TUNES = {
  ...{ title: title(), pond: pond(), wood: wood(), slag: slag(), ridge: ridge(), yard: yard() },
  ...{ pit: pit(), street: street(), ending: ending() },
}
