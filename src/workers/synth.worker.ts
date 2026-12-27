// 소리의 파형을 만든다(06의 15.1절). 하나가 될 때마다 보내므로 먼저 필요한 것부터 울릴 수 있다.
import { renderCue } from '../audio/synth/cues.ts'
import type { Clip } from '../audio/synth/dsp.ts'
import { type NoteRequest, noteKey, renderNote } from '../audio/synth/instruments.ts'
import { renderSpace, type SpaceId } from '../audio/synth/space.ts'
import { type CueVariant, takeKey } from '../data/soundCues.ts'

/** 효과음의 벌 하나 / 악기의 음 하나 / 공간의 울림 하나 */
export type SynthRequest =
  | { kind: 'cue'; variant: CueVariant; take: number }
  | { kind: 'note'; note: NoteRequest }
  | { kind: 'space'; space: SpaceId }

/** `key`는 갈래마다 `takeKey`, `noteKey`, `SpaceId`다 */
export interface SynthReply {
  kind: SynthRequest['kind']
  key: string
  clip: Clip
}

function render(request: SynthRequest): Omit<SynthReply, 'kind'> {
  switch (request.kind) {
    case 'cue': {
      const { variant, take } = request
      return { key: takeKey(variant, take), clip: renderCue(variant, take) }
    }
    case 'note':
      return { key: noteKey(request.note), clip: renderNote(request.note) }
    case 'space':
      return { key: request.space, clip: renderSpace(request.space) }
  }
}

self.onmessage = ({ data }: MessageEvent<readonly SynthRequest[]>) => {
  for (const request of data) {
    const reply: SynthReply = { kind: request.kind, ...render(request) }
    self.postMessage(reply, { transfer: reply.clip.channels.map(({ buffer }) => buffer) })
  }
}
