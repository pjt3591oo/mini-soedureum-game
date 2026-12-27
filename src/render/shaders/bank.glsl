// 그을음 둑(05의 9.4절). 땅과 소품을 안개색으로 덮는다. 유니폼은 vfx/forest.ts가 쓴다
uniform vec4 uBank[2];

float sootBank(vec2 worldXZ) {
  float most = 0.0;
  for (int i = 0; i < 2; i++) {
    vec4 bank = uBank[i];
    if (bank.w <= 0.0) continue;
    float deep = bank.z - distance(worldXZ, bank.xy);
    if (deep <= -1.5) continue;
    // 가장자리가 자로 그은 원으로 보이지 않게 흔든다
    deep += 1.5 * (valueNoise(worldXZ / 3.1, 121u) - 0.5) + 0.8 * (valueNoise(worldXZ / 1.1, 122u) - 0.5);
    most = max(most, 0.97 * bank.w * smoothstep(0.0, 6.0, deep));
  }
  return most;
}
