// 표식의 선(05의 13.2절)과 해로운 자리의 3단 테두리. 예고와 해로운 장판이 함께 쓴다.
uniform vec3 uTeleLine;
uniform vec3 uTeleDark;

// 룩 검사의 분류. 가장 위에 그린 것이 남는다
float markClass = 0.0;

float pixelOf(float d) {
  return length(vec2(dFdx(d), dFdy(d)));
}
// d는 선의 중심까지의 거리, w는 굵기(m). 가늘어도 3화소는 남긴다
float lineOf(float d, float w, float px) {
  float h = max(w * 0.5, 1.5 * px);
  return 1.0 - smoothstep(h - px, h, abs(d));
}
void over(inout vec4 c, vec3 color, float alpha, float class_) {
  c = vec4(color * alpha, alpha) + c * (1.0 - alpha);
  if (alpha >= 0.5 || (class_ == 7.0 && alpha > 0.1)) markClass = class_;
}
// t는 도형의 경계에서 안으로 들어간 거리(m)
void teleBorder(inout vec4 c, float t, float px) {
  over(c, uTeleDark, 0.85 * step(0.0, t) * (1.0 - smoothstep(0.17, 0.19, t)), 7.0);
  over(c, uTeleLine, lineOf(t - 0.095, 0.07, px), 6.0);
}
