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

// 둑의 그을음은 안개보다 검다. 어느 지역의 안개와도 섞이는 숯빛이다
const vec3 BANK_SOOT = vec3(0.0186, 0.0186, 0.0192);
// 거리 안개와 그을음 둑을 차례로 덮는다
vec3 veil(vec3 color, float fog, vec2 worldXZ) {
  return mix(mix(color, uFogColor, fog), BANK_SOOT, sootBank(worldXZ));
}
