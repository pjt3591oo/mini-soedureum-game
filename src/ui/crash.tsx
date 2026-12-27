import { STRINGS_KO } from '../data/strings.ko.ts'
import { Menu } from './menu.tsx'
import './ui.css'

/** 잡지 못한 예외 뒤의 화면(06의 21.1절). 게임으로 돌아가는 길은 없다 */
export function CrashScreen({
  detail,
  saved,
  onReload,
  onExport,
}: {
  detail: string
  /** 저장하던 회차라 이어 할 수 있다 */
  saved: boolean
  onReload(): void
  onExport(): void
}) {
  return (
    <main class="screen solid">
      <h2>{STRINGS_KO['error.crash'].text}</h2>
      <p>{STRINGS_KO[saved ? 'error.crashHelpSaved' : 'error.crashHelp'].text}</p>
      <Menu
        items={[
          { label: STRINGS_KO['error.reload'].text, onSelect: onReload },
          { label: STRINGS_KO['error.export'].text, onSelect: onExport },
        ]}
      />
      <p class="small">{detail}</p>
    </main>
  )
}
