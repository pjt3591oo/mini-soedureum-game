// 비문을 읽는 화면(02의 16.1절). 줄마다 한 문장이고, 못으로 긁은 글씨는 따로 아래에 기운다.
import type { PoiId } from '../shared/ids.ts'
import { Menu } from './menu.tsx'
import './plateScreen.css'
import { say, sayIfAny } from './pondStrings.ko.ts'

export interface PlateScreenProps {
  plate: PoiId
  backCodes: readonly string[]
  onClose(): void
}

const LINES = ['1', '2', '3', '4'] as const

export function PlateScreen({ plate, backCodes, onClose }: PlateScreenProps) {
  const key = plate.replace('poi.', 'plate.')
  const scratch = sayIfAny(`${key}.scratch`)
  return (
    <main class="screen inscribed">
      <h2>{sayIfAny(plate)}</h2>
      <p class="small">{sayIfAny(`${key}.kind`)}</p>
      <div class="plate-text">
        {LINES.map((line) => {
          const text = sayIfAny(`${key}.${line}`)
          return text && <p key={line}>{text}</p>
        })}
        {scratch && <p class="scratch">{scratch}</p>}
      </div>
      <Menu
        items={[{ label: say('plate.close'), onSelect: onClose }]}
        onBack={onClose}
        backCodes={backCodes}
      />
    </main>
  )
}
