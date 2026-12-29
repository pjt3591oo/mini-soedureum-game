in vec3 vWorld;
in vec2 vQ;
flat in vec2 vPuff;
layout(location = 0) out vec4 outColor;
void main() {
  float r = distance(vWorld.xz, uBellPos.xz);
  float alpha = 0.34 * vPuff.x * puffMask(vQ, vPuff.y);
  // 사람의 둘레와 표식 위에서는 비켜 준다. 먼 것은 안개에 묻힌다
  alpha *= mix(0.25, 1.0, smoothstep(1.5, 5.0, r)) * (1.0 - smoothstep(19.0, 24.0, r));
  alpha *= 1.0 - markCover(vWorld);
  if (alpha < 0.004) discard;
  vec3 light = softLight(vWorld.xz, vec3(0.6, 0.0, 0.0));
  vec3 color = BANK_SOOT + capLuminance(0.1 * light, 0.035);
  outColor = vec4(color * alpha, alpha);
}
