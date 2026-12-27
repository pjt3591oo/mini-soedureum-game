import { LockGlyph } from '../pondIcons.tsx'
import { say } from '../pondStrings.ko.ts'

/** 적이 가깝거나 도편수와 싸우는 중이라 지금은 바꾸지 못한다는 줄 */
export const FoeNear = ({ boss = false }: { boss?: boolean }) => (
  <p class="foe-near">
    <LockGlyph />
    {say(boss ? 'ui.lockedBoss' : 'ui.locked')}
  </p>
)
