// 도편수 셋, 옛 종지기, 종의 혀의 두 막, 쐐기 의식의 곡(06의 15.1절). 달리는 줄, 큰북 무리, 나팔의 찌름 위에서
// 나팔과 합창이 옥타브로 부르고, peril(뒤 막)에서 여성 합창과 쇠판까지 모두 붙는다.
// 싸움의 곡은 모든 겹이 켜져 있다. 큰풀무가 멎으면 pulse만 남으므로 그 겹이 홀로 서도 되게 짠다.
import { sheet, type Voice } from './notation.ts'
import {
  bed,
  boom,
  CRY,
  CRY_CHORDS,
  CRY_LIFT,
  deep,
  MEN,
  men,
  stab,
  WOMEN,
  war,
  women,
} from './placeTunes.ts'
import type { Score } from './types.ts'

/** 바탕에서 달리는 줄 */
const drive = (gain = 1): Voice => ({ instrument: 'spiccato', layer: 'base', gain })
/** 뒤 막에서 붙는 큰 합창과 쇠판 */
const chant = (gain: number): Voice => women(gain, { layer: 'peril', attack: 0.2, release: 0.5 })

/** 숯어미. 재의 치마를 쓸며 도는 거친 세 박의 춤 */
const charMother = (): Score =>
  sheet('charMother', {
    ...{ bpm: 138, beatsPerBar: 3, trim: 0.325 },
    harmony: [
      'D D F C D F Bb A',
      'D D F C Bb F/C C D',
      'Bb C F/A D F C Bb A',
      'D D F C D F Bb A',
      'D Bb F/C D F/A F C A',
      'D D F C Bb C D D',
    ],
    arc: [
      ...([
        [0, 0.8],
        [8, 0.9],
        [16, 1],
        [24, 0.95],
        [32, 0.6],
        [36, 0.7],
        [40, 1],
        [48, 1],
      ] as const),
    ],
  })
    .riff(drive(), [
      '0 2 4 3 2 1',
      '0 2 4 3 2 1 | 0 2 4 5 4 2',
      '0 . 2 4 . 2 | 0 . 2 3 2 1',
      '0 2 4 3 2 1 | 0 4 2 5 4 2',
      '0 . . . 2 . | 0 . . . . .',
      '0 2 4 3 2 1 | 0 2 4 5 4 3',
    ])
    .ground(deep(0.7, { attack: 0.06, release: 0.3 }))
    .pad(bed(0.4, { attack: 0.2, release: 0.4 }), { low: 50, high: 64 })
    .pad(men(0.5, { attack: 0.2, release: 0.4 }), {
      ...MEN,
      on: [
        [16, 24],
        [32, 48],
      ],
    })
    .theme(
      [
        `D4:1 A4:2 | G4:1 F4:2 | C5:1 A4:1 F4:1 | G4:3 | D4:1 A4:2 | C5:1 A4:2 | F4:1 G4:1 F4:1 | A4:3`,
        `D4:1 A4:1 C5:1 | A4:1 G4:.5 F4:1.5 | F4:1 C5:2 | G4:3 | A4:1 D5:2 | C5:1 A4:2 | G4:1 F4:1 C4:1
          | D4:3`,
        `D5:1.5 C5:.5 F4:1 | G4:2 D4:1 | F4:1.5 G4:.5 A4:1 | D5:3 | A4:1 C5:2 | G4:1 A4:1 G4:1
          | D4:1 F4:1 G4:1 | A4:3`,
        `D4:1 A4:2 | G4:.5 F4:.5 D4:2 | A4:1 C5:2 | D5:2 C5:1 | A4:1 D5:2 | C5:1 A4:1 G4:1
          | F4:1 A4:1 D5:1 | C5:1 A4:2`,
        `D4:3 | F4:3 | A4:3 | F4:3 | C5:3 | A4:3 | G4:3 | A4:3`,
        `D4:1 A4:2 | G4:1 F4:2 | C5:1 A4:1 F4:1 | G4:3 | D5:1 A4:2 | C5:1 G4:2 | F4:1 G4:1 F4:1 | D4:3`,
      ],
      'hS hS hbS hbS mwh mwh hbS hbS mwS mwS hbtmw hbtmw',
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.9, pan: 0.4 },
      ['. . 5 . 6 .', '. . 5 . 6 5', '4 . 5 . 6 .', '. 4 5 . 6 5', '4 . . 5 . 6', '. 4 5 6 5 4'],
      12,
    )
    .hit(boom(1.02), [
      'X..... | X...x.',
      'X...x. | X..x..',
      'X..x.. | X...x.',
      'X...x. | X.x.x.',
      'X..... | ......',
      'X...x. | X.x.x.',
    ])
    .hit(war(0.86), [
      '..x.x. | ..x.xo',
      '..x.xo | ..xox.',
      '..xo.x | ..x.xo',
      '..x.xo | .oxoxx',
      '..o... | ..o.oo',
      '..x.xo | .oxoxx',
    ])
    .roll({ ...war(0.74) }, [[38, 40]], 2)
    .riff(stab(), [
      '. . . . . . | . . . . 2+4 .',
      '2+4 . . . . . | . . . . 2+4 .',
      '2+4 . . 2+4 . . | . . . . . .',
      '2+4 . . . . . | . . 2+4 . 2+4 .',
      null,
      '2+4 . . . . . | . . 2+4 . 2+4 .',
    ])
    .hit({ instrument: 'chain', layer: 'battle', gain: 0.45, pan: -0.5 }, [
      null,
      '...... | ....x.',
      '..x... | ......',
      '...... | ....x.',
      'x..... | ......',
      '..x... | ....x.',
    ])
    .pad(chant(0.6), {
      ...WOMEN,
      on: [
        [0, 16],
        [24, 32],
        [40, 48],
      ],
    })
    .swell({ instrument: 'horn', gain: 0.75 }, '0 - - | . 2 - | 0 - - | 3 - 2', 12)
    .burst('peril', [0, 16, 24, 40])
    .done()

/** 솥지기. 솥을 끄는 무거운 발. 모루가 뒷박을 때린다 */
const cauldronKeeper = (): Score =>
  sheet('cauldronKeeper', {
    ...{ bpm: 88, beatsPerBar: 4, trim: 0.305 },
    harmony: ['G G F D G G F D', 'G G F D C F/A C D', 'Bb F/A C G Bb F/C C D', 'G G F D C Bb G G'],
    arc: [
      [0, 0.85],
      [8, 0.95],
      [16, 0.8],
      [23, 1],
      [32, 1],
    ],
  })
    .riff(drive(1.1), [
      '0 . 0 0 2 . 0 . | 0 . 0 1 2 . 2 .',
      '0 . 0 0 2 . 0 . | 0 . 2 1 2 . 4 .',
      '0 . 0 . 2 . 1 . | 0 . 0 0 3 . 2 .',
      '0 . 0 0 2 . 0 . | 0 . 0 1 2 . 4 .',
    ])
    .ground(deep(0.85, { attack: 0.05, release: 0.3 }))
    .pad(bed(0.38, { attack: 0.2, release: 0.4 }), { low: 50, high: 64 })
    .pad(men(0.5, { attack: 0.2, release: 0.4 }), { ...MEN, on: [[8, 32]] })
    .theme(
      [
        `G4:1 D5:1.5 C5:.5 A4:1 | G4:4 | F4:1 C5:1.5 A4:.5 G4:1 | D4:3 r:1
          | G4:1 D5:1.5 C5:.5 D5:1 | D5:2 C5:2 | A4:1 F4:1 C5:2 | D5:3 r:1`,
        `G4:1 D5:1.5 C5:.5 A4:1 | G4:2 D4:2 | F4:.5 G4:.5 A4:2 C5:1 | A4:3 r:1
          | C5:1 G4:2 D5:1 | C5:1 A4:1 F4:2 | G4:1 A4:1 C5:1 G4:1 | D4:4`,
        `D4:1.5 F4:.5 D4:2 | C4:1 A4:1 F4:2 | G4:1.5 D4:.5 C4:2 | D4:4 | F4:1 D5:2 F4:1 | C5:1 F4:1 A4:2
          | G4:1.5 C5:.5 G4:2 | A4:4`,
        `G4:1 D5:1.5 C5:.5 A4:1 | G4:3 A4:1 | C5:1 A4:1.5 G4:.5 F4:1 | D4:2 F4:2
          | G4:1 C5:1.5 D5:.5 C5:1 | D5:1 F4:1 D4:2 | G4:1 D5:1.5 C5:.5 A4:1 | G4:4`,
      ],
      'htS hS hbS hbtS wmS wmhS hbtmw hbtmw',
    )
    .theme(
      [
        null,
        `D4:4 | G4:4 | F4:4 | D4:4 | G4:4 | F4:4 | C4:4 | A4:4`,
        `F4:4 | F4:4 | C4:4 | G4:4 | D4:4 | C4:4 | C4:4 | D4:4`,
        `D4:4 | G4:4 | F4:4 | A4:4 | G4:4 | F4:4 | D4:4 | D4:4`,
      ],
      '- - r mr h h m m',
      { gain: 0.45 },
    )
    .hit({ instrument: 'chain', layer: 'pulse', gain: 0.65, pan: -0.45 }, [
      '....x..o | ....x...',
      '....x..o | ..o.x...',
      'x...x... | ....x..o',
      '....x..o | ..o.x.o.',
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.52 }, ['..o...o. | ..o..oo.'])
    .hit(boom(1.11), [
      'X.x...x. | X.x...x.',
      'X.x...x. | X.x..ox.',
      'X.x...x. | X..xx.x.',
      'X.x...x. | X.x.x.xx',
    ])
    .hit({ instrument: 'anvil', layer: 'battle', gain: 0.85, pan: 0.35 }, [
      '...x...x | ...x....',
      '...x...x | ...x.x..',
      '....x... | ...x...x',
      '...x...x | .x.x...x',
    ])
    .hit(war(0.82), [
      '....x..o | ....x.oo',
      '....x.oo | ....x.ox',
      '..o.x..o | ....x.oo',
      '....x.oo | ..o.xoxx',
    ])
    .riff(stab(0.85), [
      '. . . . . . . . | . . . . . . 2+4 .',
      '2+4 . . . . . . . | . . . . 2+4 . 2+4 .',
      '. . . . . . . . | 2+4 . . . . . . .',
      '2+4 . . . . . . . | . . . . 2+4 . 2+4 .',
    ])
    .pad(chant(0.62), WOMEN)
    .swell({ instrument: 'horn', gain: 0.75, pan: 0.15 }, '0 - - - . . 2 - | 3 - - - 2 - - -', 12)
    .burst('peril', [0, 8, 16, 24])
    .done()

/** 큰풀무. 들이쉬고 내쉬는 큰 폐. 숨이 두 마디에 걸쳐 부풀었다 꺼진다 */
const greatBellows = (): Score =>
  sheet('greatBellows', {
    ...{ bpm: 120, beatsPerBar: 4, trim: 0.325 },
    harmony: ['A G F C A D F/C D', 'A G F C Bb F/A C A', 'D D F/A F/A C C G A', 'A G F C A Bb C A'],
    arc: [
      [0, 0.85],
      [8, 0.95],
      [15, 1],
      [16, 0.7],
      [23, 1],
      [32, 1],
    ],
  })
    .riff(drive(1.05), [
      '0 0 4 0 3 2 1 2',
      '0 0 4 0 3 2 1 2 | 0 0 2 0 4 3 2 1',
      '0 . 2 0 . 2 1 0 | 0 . 2 0 3 2 1 0',
      '0 0 4 0 3 2 1 2 | 0 4 3 2 4 3 2 1',
    ])
    .ground(deep(0.8, { attack: 0.05, release: 0.3 }))
    .pad(bed(0.38, { attack: 0.25, release: 0.4 }), { low: 52, high: 65 })
    .pad(men(0.5, { attack: 0.25, release: 0.4 }), { ...MEN, on: [[8, 32]] })
    .theme(
      [
        `A4:2 D5:1 C5:1 | G4:3 A4:1 | C5:2 A4:1 F4:1 | G4:4 | A4:2 C5:1 G4:1 | F4:2 D4:1 A4:1
          | F4:1 A4:1 C5:2 | D5:4`,
        `A4:1 D5:2 C5:1 | G4:2 D4:2 | C4:1 F4:2 C5:1 | G4:4 | F4:1.5 D4:.5 D5:2 | C5:1 F4:1 A4:2
          | G4:1 C5:1 G4:2 | A4:4`,
        `D4:1 A4:2 G4:.5 F4:.5 | D4:4 | F4:1 C5:2 A4:.5 G4:.5 | F4:4 | G4:1 C5:2 D5:1 | C5:1 G4:3
          | G4:1 D5:2 C5:1 | A4:4`,
        `A4:2 D5:1 C5:1 | G4:3 A4:1 | C5:1 A4:2 F4:1 | G4:3 r:1 | A4:2 C5:1 A4:1 | F4:2 D5:2
          | C5:1 D5:1 G4:2 | A4:4`,
      ],
      'hSr hSr hbS hbtS wm wmhS hbtmw hbtmw',
    )
    // 숨. 들이쉬는 마디에 부풀고 내쉬는 마디에 꺼진다. 멎었을 때는 이것만 남는다
    .riff({ instrument: 'reed', layer: 'pulse', gain: 0.6, pan: 0.3, attack: 2.2, release: 1.4 }, [
      ...Array(4).fill('5 | .'),
    ])
    .riff(
      { instrument: 'choirLow', layer: 'pulse', gain: 0.5, pan: -0.2, attack: 2.2, release: 1.4 },
      [...Array(4).fill('4 | .')],
    )
    .hit(boom(1.07), [
      'X..x.... | X..x..x.',
      'X..x..x. | X..x..x.',
      'X.....x. | X..x....',
      'X..x..x. | X.xx..xx',
    ])
    .hit(war(0.86), [
      '..x.o.x. | ..x.o.xo',
      '..x.o.xo | ..x.oxx.',
      '..x...x. | .ox.o.x.',
      '..x.o.xo | ..xoxoxx',
    ])
    .riff(stab(0.8), [
      '. . . . . . . . | . . . . . . 2+4 .',
      '2+4 . . 2+4 . . . . | . . . . . . 2+4 .',
      '2+4 . . . . . . . | . . . . . . . .',
      '2+4 . . 2+4 . . . . | . . . . 2+4 . 2+4 .',
    ])
    .hit(
      { instrument: 'scrap', layer: 'battle', gain: 0.6, pan: -0.45 },
      Array(4).fill('....x... | ......x.'),
    )
    .pad(chant(0.62), WOMEN)
    .swell({ instrument: 'horn', gain: 0.72 }, '4 - - 3 | 4 - . .')
    .burst('peril', [0, 8, 16, 24])
    .done()

/**
 * 옛 종지기. 종루가 통째로 우는 싸움. 큰 종 둘이 마디의 머리를 번갈아 때리고 그 사이를 줄과 북이 달린다.
 * 셋째 도막에서 숨을 죽였다가 마지막 도막에 합창과 나팔이 함께 무너져 내린다
 */
const oldRinger = (): Score =>
  sheet('oldRinger', {
    ...{ bpm: 112, beatsPerBar: 4, trim: 0.315 },
    harmony: ['D D C C F F C D', 'D F C G D F/A C D', 'G G D D F C F/A C', 'D F C G F C G D'],
    arc: [
      [0, 0.9],
      [8, 1],
      [16, 0.75],
      [23, 1],
      [32, 1],
    ],
  })
    .sing({ instrument: 'ironBell', layer: 'base', gain: 1.6, pan: -0.6 }, [
      `D3:4 | r:4 | G3:4 | r:4 | F3:4 | r:4 | G3:4 | r:4`,
      `D3:4 | r:4 | G3:4 | r:4 | D3:4 | r:4 | G3:4 | r:4`,
      `G3:4 | r:4 | D3:4 | r:4 | F3:4 | r:4 | F3:4 | r:4`,
      `D3:4 | r:4 | G3:4 | r:4 | F3:4 | r:4 | G3:4 | D3:4`,
    ])
    .sing({ instrument: 'ironBell', layer: 'base', gain: 1.6, pan: 0.6 }, [
      `r:4 | A2:4 | r:4 | G3:4 | r:4 | A2:4 | r:4 | A2:4`,
      `r:4 | A2:4 | r:4 | D3:4 | r:4 | A2:4 | r:4 | A2:2 D3:2`,
      `r:4 | D3:4 | r:4 | A2:4 | r:4 | G3:4 | r:4 | G3:2 G3:2`,
      `r:4 | A2:4 | r:4 | D3:4 | r:4 | G3:4 | r:4 | A2:2 A2:2`,
    ])
    .riff(drive(1.05), [
      '0 . 0 0 2 . 0 2 | 0 . 0 0 3 2 1 2',
      '0 0 2 0 3 . 2 1 | 0 0 2 0 4 3 2 1',
      '0 . . 0 . . 2 . | 0 . . 2 . . 1 .',
      '0 0 2 0 3 2 4 2 | 0 2 4 2 5 4 2 1',
    ])
    .ground(deep(0.85, { attack: 0.05, release: 0.3 }))
    .pad(bed(0.4, { attack: 0.2, release: 0.4 }), { low: 50, high: 65 })
    .pad(men(0.55, { attack: 0.2, release: 0.4 }), MEN)
    .theme(
      [
        `D4:3 A4:1 | A4:2 F4:2 | G4:3 C5:1 | G4:4 | A4:2 C5:1 A4:1 | F4:3 A4:1 | G4:2 C5:1 G4:1 | D4:4`,
        `D4:1 A4:2 D5:1 | C5:2 A4:2 | G4:1 C5:2 G4:1 | D5:4 | A4:1 D5:2 A4:1 | C5:2 F4:2
          | G4:1 C5:1 G4:2 | D5:4`,
        `G4:4 | D4:2 G4:2 | A4:4 | F4:2 D4:2 | C5:4 | G4:2 C5:2 | A4:2 F4:2 | G4:1 C5:3`,
        `D5:2 A4:1 D5:1 | C5:2 F4:1 A4:1 | G4:1 C5:2 G4:1 | D5:3 G4:1 | C5:2 A4:1 F4:1
          | G4:1 C5:3 | D5:2 G4:2 | A4:4`,
      ],
      'htS htS hbS hbtS mw mwhS hbtmw hbtmw',
    )
    .theme(
      [
        null,
        `F4:4 | F4:4 | C4:4 | G4:4 | F4:4 | A4:4 | C4:4 | D4:4`,
        `D4:4 | G4:4 | F4:4 | A4:4 | F4:4 | C4:4 | C4:4 | C4:4`,
        `F4:4 | A4:4 | C4:4 | G4:4 | F4:4 | C4:4 | D4:4 | F4:4`,
      ],
      '- - r hr m m hr hr',
      { gain: 0.5 },
    )
    .riff({ instrument: 'spiccato', layer: 'pulse', gain: 0.85, pan: 0.2 }, [
      '. 4 . 5 . 4 . 2',
      '. 4 5 4 . 4 2 4',
      '4 . . 5 . . 4 .',
      '4 5 4 2 4 5 6 5',
    ])
    .hit({ instrument: 'chain', layer: 'pulse', gain: 0.5, pan: -0.45 }, [
      '....x... | ....x..o',
      '....x..o | ..o.x...',
      'x....... | ....x...',
      '....x..o | ..o.x.o.',
    ])
    .hit(boom(1.08), [
      'X..x..x. | X..x....',
      'X..x..x. | X..xx.x.',
      'X....... | X.....xx',
      'X..x..x. | X.xx..xx',
    ])
    .hit(war(0.86), [
      '..x.o.x. | ..x.o.xo',
      '..x.o.xo | ..x.oxxo',
      '....o... | ..o.o.oo',
      '..x.oxxo | ..xoxoxx',
    ])
    .roll({ ...war(0.74) }, [[22, 24]], 2)
    .riff(stab(0.82), [
      '2+4 . . . . . . . | . . . . . . . .',
      '2+4 . . 2+4 . . . . | . . . . . . 2+4 .',
      null,
      '2+4 . . 2+4 . . . . | . . . . 2+4 . 2+4 .',
    ])
    .hit({ instrument: 'anvil', layer: 'battle', gain: 0.7, pan: 0.35 }, [
      '....x... | ....x...',
      '....x... | ....x..x',
      '........ | ....x...',
      '....x..x | ....x.x.',
    ])
    .pad(chant(0.62), WOMEN)
    .swell({ instrument: 'horn', gain: 0.75 }, '0 - - . | 2 - 0 -', 12)
    .burst('peril', [0, 8, 16, 24])
    .done()

/** 종의 혀 1막. 흔들리는 추. 좌우의 종이 번갈아 울고 주제가 두 배로 늘어져 나온다 */
const tongueOne = (): Score =>
  sheet('tongueOne', {
    ...{ bpm: 100, beatsPerBar: 4, trim: 0.325 },
    harmony: [
      'D D F/C F/C Bb Bb A A',
      'D D F/C F/C Bb C D D',
      'F F C C D D Bb C',
      'D D F/C F/C Bb C D D',
    ],
    arc: [
      [0, 0.8],
      [8, 0.95],
      [16, 0.8],
      [23, 1],
      [32, 1],
    ],
  })
    .sing({ instrument: 'ironBell', layer: 'base', gain: 1.5, pan: -0.7 }, [
      `D3:4 | r:4 | F3:4 | r:4 | D3:4 | r:4 | A3:4 | r:4`,
      `D3:4 | r:4 | F3:4 | r:4 | D3:4 | r:4 | D3:4 | r:4`,
      `F3:4 | r:4 | G3:4 | r:4 | D3:4 | r:4 | D3:4 | r:4`,
      `D3:4 | r:4 | F3:4 | r:4 | D3:4 | r:4 | D3:4 | r:4`,
    ])
    .sing({ instrument: 'ironBell', layer: 'base', gain: 1.5, pan: 0.7 }, [
      `r:4 | A2:4 | r:4 | A2:4 | r:4 | F3:4 | r:4 | A2:4`,
      `r:4 | A2:4 | r:4 | A2:4 | r:4 | G3:4 | r:4 | A2:4`,
      `r:4 | A2:4 | r:4 | G3:4 | r:4 | A2:4 | r:4 | G3:4`,
      `r:4 | A2:4 | r:4 | A2:4 | r:4 | G3:4 | r:4 | A2:4`,
    ])
    .ground(deep(0.9, { attack: 0.12, release: 0.5 }))
    .pad(bed(0.4, { attack: 0.3, release: 0.5 }), { low: 50, high: 65 })
    .pad(men(0.5, { attack: 0.4, release: 0.6 }), MEN)
    .theme(
      [
        `D4:2 A4:2 | A4:2 G4:1 F4:1 | A4:3 F4:1 | C4:4 | F4:2 D5:2 | D5:2 F4:1 G4:1 | A4:4 | A4:2 r:2`,
        `D4:2 A4:2 | A4:1 C5:1 D5:2 | C5:2 A4:2 | F4:4 | F4:2 D4:2 | G4:2 C5:2 | D5:4 | A4:2 r:2`,
        `F4:1 C5:2 A4:.5 G4:.5 | F4:3 A4:1 | G4:2 D4:2 | C4:3 D4:1 | F4:1 A4:2 G4:.5 F4:.5 | D4:4
          | F4:1 G4:1 D5:2 | C5:4`,
        `D4:2 A4:2 | A4:2 G4:1 F4:1 | A4:2 C5:2 | A4:4 | D5:2 F4:2 | G4:2 C5:2 | D5:4 | D5:2 r:2`,
      ],
      'hS hS hbS hbtS wm wmhS hbtmwS hbtmwS',
    )
    .riff({ instrument: 'spiccato', layer: 'pulse', gain: 0.9, pan: 0.15 }, [
      '0 4 . 2 . 4 . 2',
      '0 4 . 2 0 4 5 4',
      '4 . 2 4 0 2 5 4',
      '0 4 2 4 0 4 5 4',
    ])
    .hit(boom(1.11), [
      'X.....x. | X..x....',
      'X..x..x. | X..x....',
      'X..x..x. | X...x.x.',
      'X..x..x. | X..xx.xx',
    ])
    .hit(war(0.86), [
      '....x..o | ....x.o.',
      '..o.x..o | ....x.oo',
      '..o.x.o. | ..o.x.oo',
      '..o.x..o | ..o.xoxx',
    ])
    .riff(stab(0.8), [
      null,
      '. . . . . . . . | 2+4 . . 2+4 . . . .',
      '2+4 . . . . . . . | . . . . . . . .',
      '. . . . . . 2+4 . | 2+4 . . 2+4 . . . .',
    ])
    .pad(chant(0.6), WOMEN)
    .swell({ instrument: 'horn', gain: 0.75 }, '0 - - . | 2 - 0 -', 12)
    .burst('peril', [0, 16, 24])
    .done()

/** 종의 혀 2막. 주제가 온전히 돌아온다. 모두가 함께 부른다 */
const tongueTwo = (): Score =>
  sheet('tongueTwo', {
    ...{ bpm: 132, beatsPerBar: 4, trim: 0.325 },
    harmony: [CRY_CHORDS, CRY_LIFT, 'Bb F/A C D Bb F/C G A', CRY_CHORDS],
    arc: [
      [0, 0.9],
      [8, 1],
      [16, 0.75],
      [23, 1],
      [32, 1],
    ],
  })
    .riff(drive(1.1), [
      '0 0 2 0 3 2 1 2',
      '0 0 2 0 3 2 1 2 | 0 0 2 0 4 3 2 1',
      '0 2 0 3 0 2 4 2 | 0 0 2 0 4 3 2 1',
      '0 0 2 0 3 2 1 2 | 0 2 4 2 5 4 2 1',
    ])
    .ground(deep(0.8, { attack: 0.05, release: 0.3 }))
    .pad(bed(0.42, { attack: 0.15, release: 0.35 }), { low: 50, high: 65 })
    .pad(men(0.5, { attack: 0.15, release: 0.35 }), MEN)
    .theme(
      [
        CRY,
        CRY,
        `D4:1 F4:2 G4:1 | A4:2 F4:2 | G4:1 C5:2 G4:1 | A4:4 | F4:1 D5:2 G4:.5 F4:.5 | A4:1 F4:1 C5:2
          | D5:1 G4:2 F4:1 | A4:4`,
        CRY,
      ],
      'hbwmS hbwmS hbtwmS hbtwmS wmS wmhS hbtwms hbtwms',
    )
    .theme(
      [
        null,
        `F4:4 | G4:4 | F4:4 | F4:4 | F4:4 | F4:2 C4:2 | D4:2 G4:2 | F4:4`,
        `F4:4 | C4:4 | C4:4 | D4:4 | D4:4 | C4:4 | D4:4 | C4:4`,
        `F4:4 | D4:2 F4:2 | A4:2 F4:2 | C4:4 | F4:4 | A4:2 C4:2 | D4:2 G4:2 | A4:4`,
      ],
      '- - r hr h h hr hr',
      { gain: 0.5 },
    )
    .riff(
      { instrument: 'wire', layer: 'pulse', gain: 0.9, pan: 0.4 },
      ['. . 5 . 4 . 6 .', '. 4 5 . 4 . 6 5', '4 . 5 6 . 5 4 .', '. 4 5 6 4 5 6 5'],
      12,
    )
    .hit(boom(1.02), [
      'X..x..x. | X..x..x.',
      'X..x..x. | X..xx.x.',
      'X...x... | X..x..x.',
      'X..x..x. | X.xx.xxx',
    ])
    .hit(war(0.86), [
      '..x.o.x. | ..x.o.xo',
      '..x.oxx. | ..x.o.xx',
      '..x...xo | ..x.o.xo',
      '..xoo.xo | ..xoxoxx',
    ])
    .riff(stab(0.78), [
      '2+4 . . . . . . . | . . . . . . . .',
      '2+4 . . 2+4 . . . . | . . . . . . 2+4 .',
      '2+4 . . . . . . . | . . . . . . . .',
      '2+4 . . 2+4 . . . . | . . . . 2+4 . 2+4 .',
    ])
    .hit({ instrument: 'anvil', layer: 'battle', gain: 0.75, pan: -0.35 }, [
      '....x... | ....x...',
      '....x... | ....x..x',
      '....x... | ....x...',
      '....x..x | ....x.x.',
    ])
    .pad(chant(0.55), WOMEN)
    .swell({ instrument: 'horn', gain: 0.65, pan: 0.2 }, '0 - - . | 0 - 2 .', 12)
    .burst('peril', [0, 8, 16, 24, 28])
    .done()

/** 쐐기 의식. 박마다 망치가 떨어지고, 쐐기가 달아오를수록 북, 나팔, 합창이 차례로 붙는다 */
const wedge = (): Score =>
  sheet('wedge', {
    ...{ bpm: 63, beatsPerBar: 4, trim: 0.25 },
    harmony: ['D D D D D F Bb C', 'D F Bb A D Bb Bb+C D'],
    arc: [
      [0, 0.75],
      [7, 1],
      [8, 0.8],
      [14, 1],
      [16, 0.8],
    ],
  })
    .hit({ instrument: 'anvil', layer: 'base', gain: 1.1, pan: 0.12, wet: 0.6 }, [
      'xoxo | xoxo | xoxo | xoxx',
      'xoxo | xoxo | xoxo | xoxx',
    ])
    .ground(deep(0.95, { attack: 0.6 }))
    .pad(men(0.5), MEN)
    .riff({ instrument: 'spiccato', layer: 'pulse', gain: 1, pan: -0.1 }, [
      '0 . 0 2 . 0 1 . | 0 . 0 2 . 0 3 2',
      '0 . 0 2 . 0 1 . | 0 . 0 2 4 3 2 1',
    ])
    .hit({ instrument: 'bigDrum', layer: 'pulse', gain: 1.27 }, [
      'X....x.. | X....x.x',
      'X..x.x.. | X..x.x.x',
    ])
    .hit({ instrument: 'warDrum', layer: 'pulse', gain: 0.75 }, [
      '..o...x. | ..o..ox.',
      '..x...x. | ..x.ooxx',
    ])
    .theme(
      [
        `D4:1 A4:1.5 C5:.5 D5:1 | A4:1 F4:1 D4:2 | F4:1 G4:1 D4:1.5 r:.5 | D4:4
          | D4:1 A4:1.5 C5:.5 D5:1 | C5:1 A4:3 | F4:1 G4:1 D5:2 | C5:4`,
        `D4:1 A4:2 G4:.5 F4:.5 | A4:4 | F4:1 G4:1 D5:1.5 r:.5 | A4:4 | D4:1 A4:1.5 C5:.5 D5:1
          | D5:1 F4:1 D4:2 | G4:1 F4:1 C5:2 | D5:4`,
      ],
      'hS hbS hbS hbtS',
    )
    .pad(women(0.7, { layer: 'peril', attack: 0.4 }), WOMEN)
    .swell({ instrument: 'choirLow', gain: 0.8, pan: 0.1 }, '4 - 5 - | 6 - 5 -')
    .burst('peril', [0, 8, 14], 0.8)
    .done()

export const FIGHT_TUNES = {
  ...{ charMother: charMother(), cauldronKeeper: cauldronKeeper(), greatBellows: greatBellows() },
  ...{ oldRinger: oldRinger() },
  ...{ tongueOne: tongueOne(), tongueTwo: tongueTwo(), wedge: wedge() },
}
