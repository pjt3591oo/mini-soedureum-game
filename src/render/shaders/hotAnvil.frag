uniform vec3 uHot[4];
in vec3 vLocal;
flat in float vHeat;
layout(location = 0) out vec4 outColor;

void main() {
  int low = int(min(vHeat, 2.99));
  vec3 color = mix(uHot[low], uHot[low + 1], fract(min(vHeat, 2.99)));
  // 두드린 윗면이 가장 달고 받침으로 갈수록 식는다. 겉의 비늘은 검게 남는다
  float top = smoothstep(0.42, 0.98, vLocal.y);
  float scale_ = valueNoise(vLocal.xz * 9.0 + vLocal.y * 7.0, 71u) * 0.6 + valueNoise(vLocal.xz * 23.0, 72u) * 0.4;
  float glow = min(vHeat, 1.0) * mix(0.12, 1.0, top) * mix(0.2, 0.85, smoothstep(0.32, 0.7, scale_));
  outColor = vec4(max(color, 0.0) * glow, min(1.15 * glow, 0.95));
}
