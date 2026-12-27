/**
 * render가 뷰를 고치지 않는지 본다(06의 16.1절). 타입의 readonly는 쓰기 가능한 타입에 넣으면 사라지므로
 * 그리기 앞뒤의 상태 해시를 견준다. 개발 빌드와 검증용 빌드에서만 부른다.
 */
export function drawChecked(hash: () => number, draw: () => void): void {
  const before = hash()
  draw()
  const after = hash()
  if (after !== before) {
    throw new Error(`render의 draw가 sim 상태를 고쳤다(해시 ${before} → ${after})`)
  }
}
