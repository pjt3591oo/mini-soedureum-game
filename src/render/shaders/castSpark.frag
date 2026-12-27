// 불똥 뿌리기의 불똥(02의 11절). 앞이 뾰족한 노란 쇳불과 붉게 식는 꼬리다. 굵기는 조각마다 다르다
uniform vec3 uCore;
uniform vec3 uCool;
in vec2 vQ;
in vec3 vWorld;
flat in float vTail;
layout(location = 0) out vec4 outColor;

void main() {
  // 꼬리가 짧은 부스러기는 머리도 짧다
  float size = clamp(0.35 + 0.5 * vTail, 0.4, 1.0);
  // 코(0.5 m)에서 뒤로 갈수록 두꺼워졌다가 꼬리로 가늘어진다
  float nose = 0.2 + 0.3 * size;
  float t = (nose - vQ.x) / (0.62 * size);
  float wide = t < 0.0 ? 0.0 : min(sqrt(t) * 1.25, 1.0) * mix(1.0, 0.5, clamp(t - 0.6, 0.0, 1.0));
  float core = (1.0 - smoothstep(0.35 * wide, wide + 0.001, abs(vQ.y))) * (1.0 - smoothstep(0.55, 1.25, t));
  float back = clamp((0.15 - vQ.x) / (vTail + 0.15), 0.0, 1.0);
  float width = mix(0.6, 0.1, back);
  // 꼬리는 끊어지며 흩어진다
  float broken = 0.55 + 0.45 * sin(vQ.x * 21.0 + vWorld.x * 3.0) * smoothstep(0.1, 0.7, back);
  float tail = (1.0 - smoothstep(0.2, 1.0, abs(vQ.y) / width)) * pow(1.0 - back, 1.6) * step(vQ.x, 0.2) * broken;
  vec3 light = max(uCore, 0.0) * core + max(uCool, 0.0) * 1.3 * tail * (1.0 - core);
  float alpha = max(core, 0.6 * tail);
  if (alpha < 0.01) discard;
  outColor = vec4(light, alpha);
}
