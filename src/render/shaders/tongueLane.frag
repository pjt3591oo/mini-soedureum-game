// 예고와 같은 색. 선이 밝고 바탕은 어둡다
uniform vec3 uTeleLine;
// 남은 구간의 처음과 끝(매단 자리에서 잰 길이), 띠의 반폭, 보이는 정도
uniform vec4 uLeft;
in vec2 vAt;
layout(location = 0) out vec4 outColor;

void main() {
  float along = abs(vAt.x);
  float side = uLeft.z - abs(vAt.y);
  if (side < 0.0) discard;
  float px = fwidth(vAt.y);
  float left = smoothstep(uLeft.x - 0.6, uLeft.x + 0.6, along) * (1.0 - smoothstep(uLeft.y - 0.6, uLeft.y + 0.6, along));
  float edge = 1.0 - smoothstep(0.05, 0.05 + 1.5 * px, side);
  // 안쪽은 가장자리에서 옅게 번지기만 한다. 가운데는 비워 바닥과 몸이 보인다
  float haze = 0.05 * (1.0 - smoothstep(0.0, 1.0, side));
  float a = uLeft.w * left * (0.6 * edge + haze);
  if (a < 0.004) discard;
  outColor = vec4(uTeleLine * a, 0.8 * a);
}
