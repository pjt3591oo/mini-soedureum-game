in vec2 vQ;
in vec3 vWorld;
flat in vec4 vColor;
flat in vec3 vKind;
layout(location = 0) out vec4 outColor;

#ifdef ADDITIVE
uniform vec3 uEdge;

// 때린 쪽(+x)으로 긴 빛살이 뻗는 핵
float strikeCore(vec2 q, float seed, out float middle) {
  float r = length(q);
  float a = atan(q.y, q.x) / 6.2831853 + 0.5;
  middle = 1.0 - smoothstep(0.08, 0.6, r);
  float cell = a * 15.0;
  float id = floor(cell);
  float long_ = 0.45 + 0.55 * hash01(ivec2(int(id), int(seed * 255.0)), 71u);
  long_ *= 0.55 + 0.45 * max(cos((a - 0.5) * 6.2831853), 0.0);
  float ray = 1.0 - smoothstep(0.0, 0.5 * (1.0 - r / long_) + 0.02, abs(fract(cell) - 0.5));
  return max(middle * middle, ray * step(r, long_) * sqrt(max(1.0 - r / long_, 0.0)));
}

void main() {
  vec3 color;
  if (vKind.x == 1.0) {
    float middle;
    float glow = strikeCore(vQ, vKind.y, middle);
    // 가운데는 희고 빛살의 끝은 황열이다
    color = mix(uEdge, vColor.rgb, 0.25 + 0.75 * middle) * glow;
  } else if (vKind.x == 0.0) {
    // 앞(+x)이 굵고 뒤로 가늘어지는 불똥
    float along = vQ.x * 0.5 + 0.5;
    float in_ = 1.0 - abs(vQ.y) / max(along, 0.05);
    color = vColor.rgb * max(in_, 0.0) * along * (1.0 - smoothstep(0.85, 1.0, along));
  } else {
    color = vColor.rgb * pow(max(1.0 - length(vQ), 0.0), 1.5);
  }
  outColor = vec4(color, 0.0);
#ifdef LOOK_MASK
  if (dot(color, LUMA) < 0.1) discard;
  outColor = lookId(8.0, 0.0);
#endif
}
#else
void main() {
  float alpha = vColor.a;
  vec3 color = vColor.rgb;
  if (vKind.x == 3.0) {
    // 모서리가 셋에서 다섯인 얇은 조각
    float sides = 3.0 + floor(vKind.y * 2.99);
    float a = atan(vQ.y, vQ.x) + vKind.y * 5.0;
    float turn = 6.2831853 / sides;
    float d = cos(floor(0.5 + a / turn) * turn - a) * length(vQ);
    if (d > 0.62) discard;
    color *= 0.75 + 0.5 * step(0.0, vQ.y - vQ.x * 0.4);
  } else {
    alpha *= puffMask(vQ, vKind.y) * (1.0 - markCover(vWorld)) * wrapBody();
    // 윗면은 달빛을 받고 아랫면은 그늘이라 덩이로 읽힌다
    color *= mix(0.45, 1.12, smoothstep(-0.7, 0.6, vQ.y));
  }
  if (alpha < 0.003) discard;
  outColor = vec4(color * alpha, alpha);
}
#endif
