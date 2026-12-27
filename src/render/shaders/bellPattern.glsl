// 종 무늬, 문양선, 파문(05의 6.3절). 지면 재질만 쓴다.
uniform vec4 uRipple[2];

// 가장자리가 흐린 띠 0~1. 1 px보다 가늘면 넓히고 그만큼 옅게 한다
float band(float d, float halfW, float px) {
  float h = max(halfW, px);
  return (1.0 - smoothstep(0.0, h, abs(d))) * min(1.0, halfW / px);
}

// x = 종메 빛에 곱할 배수, y = 더할 밝기(E0 단위). p는 빛 중심에서의 수평 벡터다.
// px는 r의 화소당 변화다. 분기 안의 미분은 정해지지 않으므로 부르는 쪽이 분기 밖에서 구한다
vec2 bellPattern(vec2 p, float r, float px) {
  float mul = 1.0;
  float add = 0.0;
  if (r > 1.6) {
    float k = floor((r - 2.25) / 1.25 + 0.5);
    float d = r - (2.25 + 1.25 * max(k, 0.0));
    // 밝은 띠 하나에 어두운 띠 둘이라 절반씩 빼야 평균 밝기가 그대로다
    mul += 0.14 * (band(d, 0.125, px) - 0.5 * band(abs(d) - 0.25, 0.125, px));
  }
  if (abs(r - 5.375) < 0.5) {
    float seg = 6.2831853 / 36.0;
    float a = (fract(atan(p.y, p.x) / seg) - 0.5) * seg;
    float d = length(vec2(r * cos(a) - 5.375, r * sin(a)));
    mul += 0.32 * (1.0 - smoothstep(0.13, 0.18, d)) - 0.26 * band(d - 0.24, 0.06, px);
  }
  for (int i = 0; i < 3; i++) {
    float c = 7.25 + 1.25 * float(i);
    float h = max(0.03, 1.5 * px);
    add += 0.42 * (1.0 - smoothstep(h - px, h, abs(r - c))) * smoothstep(c, c + 0.25, uBell.x);
  }
  for (int i = 0; i < 2; i++) {
    float t = uBell.z - uRipple[i].y;
    if (t >= 0.0 && t < 0.5) {
      float d = r - uRipple[i].x - 12.0 * t;
      add += uRipple[i].z * band(d, 0.12, px) * (1.0 - smoothstep(0.35, 0.5, t));
    }
  }
  return vec2(mul, add);
}
