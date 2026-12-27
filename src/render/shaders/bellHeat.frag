// 두드려 달군 종판과 먼동종의 열(02의 10.4절, 04의 15.1절). 놓인 청동에 덧입힌다
uniform vec3 uHot[4];
// 종판 여섯과 먼동종의 열기 0~1
uniform float uHeats[7];
// 백열로 다 채워진 정도 0~1. 굳은 종판과 엔딩의 종이다
uniform float uFull[7];
in vec3 vLocal;
flat in float vPart;
layout(location = 0) out vec4 outColor;

void main() {
  int part = int(vPart + 0.5);
  float heat = uHeats[part];
  if (heat <= 0.004) discard;
  float full = uFull[part];
  bool isBell = part == 6;
  float grain = valueNoise(vLocal.xz * 2.3 + vLocal.y * 1.7, 241u) * 0.6 + valueNoise(vLocal.xy * 6.5 + vLocal.z, 242u) * 0.4;
  // 종판은 가운데의 금부터 번지고, 종은 아가리에서 위로 오른다
  float from = isBell ? vLocal.y / 7.6 : length(vec2(vLocal.x, 0.7 * (vLocal.y - 0.9))) / 1.35;
  float reach = 1.25 * heat - 0.25 * (1.0 - full) - from + 0.45 * (grain - 0.5);
  float here = mix(smoothstep(-0.3, 0.35, reach), 1.0, full);
  float hot = 3.0 * clamp(heat * (0.55 + 0.45 * here) + 0.2 * (grain - 0.5), 0.0, 0.999);
  // 백열에서도 겉이 먼저 식은 자리는 누렇다
  hot = min(hot, mix(2.999, 2.25, full * smoothstep(0.62, 0.36, grain)));
  vec3 color = max(mix(uHot[int(hot)], uHot[int(hot) + 1], fract(hot)), 0.0);
  // 겉의 비늘은 검게 남아 넓은 면이 한 덩이로 빛나지 않는다. 다 달면 비늘도 옅어진다
  float scale_ = mix(0.25, 0.8, smoothstep(0.34, 0.68, grain)) + 0.1 * full;
  // 종은 화면을 덮는 크기라 눌러 둔다. 발광은 화면의 3% 이하다
  float glow = here * scale_ * smoothstep(0.0, 0.12, heat) * (isBell ? mix(0.4, 0.8, full) : 0.85);
  outColor = vec4(color * glow, min(1.1 * glow, 0.94));
}
