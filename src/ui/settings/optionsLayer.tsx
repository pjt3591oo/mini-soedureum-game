// 설정에 딸린 화면을 고른다. 떠 있는 동안 아래의 화면은 그리지 않는다. 둘이 함께 키를 듣지 않게 한다.
import type { KeyLabels } from '../text.tsx'
import { BrightnessScreen, LightScreen } from './firstScreens.tsx'
import { LicensesScreen } from './licensesScreen.tsx'
import { SettingsScreen } from './settingsScreen.tsx'
import type { OptionsUi } from './settingsTypes.ts'

export function OptionsLayer({ options, labels }: { options: OptionsUi; labels: KeyLabels }) {
  switch (options.panel.value) {
    case 'light':
      return <LightScreen options={options} />
    case 'settings':
      return <SettingsScreen options={options} labels={labels} />
    case 'brightness':
      return <BrightnessScreen options={options} />
    case 'licenses':
      return <LicensesScreen options={options} />
    default:
      return null
  }
}
