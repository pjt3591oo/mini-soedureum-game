uniform vec3 uSignal;
in vec2 vQ;
in vec3 vWorld;
flat in float vTail;
layout(location = 0) out vec4 outColor;

void main() {
  float body = step(0.0, vQ.x);
  // 침은 앞뒤가 뾰족하고, 꼬리는 가늘어지며 사라진다
  float t = vQ.x / 0.5;
  float width = body > 0.5 ? min(1.0, 2.6 * (1.0 - t)) * smoothstep(-0.05, 0.12, t) * 0.8 + 0.2 * (1.0 - t)
                           : 0.42 * (1.0 + vQ.x / max(vTail, 0.01));
  float across = abs(vQ.y) / max(width, 0.001);
  float edge = 1.0 - smoothstep(0.7, 1.0, across);
  float fade = body > 0.5 ? 1.0 : 0.5 * pow(max(1.0 + vQ.x / max(vTail, 0.01), 0.0), 1.6);
  float alpha = edge * fade;
  if (alpha < 0.01) discard;
  // 가운데 줄은 밝고 가장자리는 어두운 청록이라 밝은 바닥에서도 테가 남는다
  vec3 color = mix(vec3(0.007, 0.033, 0.028), uSignal, 1.0 - 0.75 * smoothstep(0.35, 0.85, across));
  float r = distance(vWorld.xz, uBellPos.xz);
  color = mix(color, uFogColor, 0.5 * fogAmount(r, bellFalloff(r)));
  outColor = vec4(color * alpha, alpha);
}
