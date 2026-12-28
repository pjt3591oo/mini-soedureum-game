// 그을음 둑에 뜬 연기. 둑의 바깥 자락에서 옅게 시작해 안쪽을 메운다
in vec3 vWorld;
flat in vec3 vLayer;
layout(location = 0) out vec4 outColor;

void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float inside = sootBank(vWorld.xz);
  if (inside < 0.01) discard;
  float t = uBell.z;
  vec2 q = vWorld.xz + vLayer.z * 40.0;
  float broad = texture(tGrain, q / 19.0 + vec2(0.004, -0.007) * t).a;
  float fine = texture(tGrain, q.yx / 7.0 + vec2(-0.011, 0.006) * t).a;
  float puff = smoothstep(0.32, 0.68, 0.6 * broad + 0.4 * fine);
  float alpha = vLayer.y * inside * mix(puff, 1.0, 0.55 * inside);
  alpha *= (1.0 - smoothstep(19.0, 23.0, r)) * (1.0 - markCover(vWorld)) * wrapBody();
  if (alpha < 0.004) discard;
  // 검은 덩이의 윗자락만 하늘빛을 조금 받는다
  vec3 light = softLight(vWorld.xz, vec3(0.6, 0.0, 0.0));
  vec3 color = BANK_SOOT * 0.8 + capLuminance(0.05 * light * puff, 0.02);
  outColor = vec4(color * alpha, alpha);
}
