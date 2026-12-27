uniform vec3 uCrack;
uniform float uHot;
in vec3 vLocal;
layout(location = 0) out vec4 outColor;

void main() {
  float around = atan(vLocal.z, vLocal.x);
  vec2 q = vec2(cos(around), sin(around)) * 5.0;
  float vein = valueNoise(q + vLocal.y * 11.0, 61u) * 0.65 + valueNoise(q * 2.7 - vLocal.y * 17.0, 62u) * 0.35;
  float open = 1.0 - smoothstep(0.04, 0.16, abs(vein - 0.5));
  // 테의 위아래 끝은 식어 있다
  float mid = 1.0 - smoothstep(0.05, 0.12, abs(vLocal.y + 0.04));
  float glow = uHot * mid * (0.12 + 0.88 * open);
  if (glow < 0.01) discard;
  outColor = vec4(max(uCrack, 0.0) * 1.1 * glow, min(0.9 * glow, 0.9));
}
