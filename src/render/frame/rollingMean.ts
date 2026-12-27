/** 최근 `size`번의 평균. 브라우저 시계의 눈금(0.1 ms)보다 짧은 일을 재는 데 쓴다(05의 17.4절) */
export interface RollingMean {
  add(value: number): void
  /** 한 번도 재지 않았으면 null */
  value(): number | null
}

export function createRollingMean(size: number): RollingMean {
  const values = new Float64Array(size)
  let count = 0
  return {
    add(value) {
      values[count % size] = value
      count += 1
    },
    value() {
      const used = Math.min(count, size)
      return used === 0
        ? null
        : values.subarray(0, used).reduce((sum, each) => sum + each, 0) / used
    },
  }
}
