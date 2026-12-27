// 종의 금을 메우는 쇳물(04의 15.1절). 아래에서 위로 차오르고 뒤따라 식는다
uniform vec3 uHot[4];
// x는 차오른 높이 0~1, y는 남은 열 0~1
uniform vec2 uFill;
in vec3 vLocal;
in float vHigh;
layout(location = 0) out vec4 outColor;

void main() {
  float behind = uFill.x - vHigh + (valueNoise(vLocal.xy * 5.0, 91u) - 0.5) * 0.05;
  if (behind < 0.0) discard;
  float temper = clamp(3.0 - behind * 5.0, 0.0, 3.0) * uFill.y;
  int low = int(min(temper, 2.99));
  vec3 hot = max(mix(uHot[low], uHot[low + 1], fract(min(temper, 2.99))), 0.0);
  // 다 식은 금은 메운 자국으로 남는다
  float skin = 0.7 + 0.6 * valueNoise(vLocal.xy * 9.0 + vLocal.z * 5.0, 92u);
  vec3 cold = vec3(0.13, 0.12, 0.11) * skin * (uAmbient + 0.5 * uMoon);
  outColor = vec4(mix(cold, hot, smoothstep(0.0, 0.5, temper)), 1.0);
}
