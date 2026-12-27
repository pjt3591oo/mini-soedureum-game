uniform vec3 uTrail;
// x는 새것일수록 1, y는 자루 쪽 0에서 머리 끝 1
// 띠를 가로지르는 삼각형은 한 화소보다 가늘 수 있다. 화소의 가운데에서 보간하면 삼각형 밖의 값이 나와
// 한 틱 희게 터진다. 덮인 표본의 자리에서 보간한다
centroid in vec2 vFade;
layout(location = 0) out vec4 outColor;
void main() {
  vec2 at = clamp(vFade, 0.0, 1.0);
  float across = smoothstep(0.0, 0.7, at.y) * (1.0 - smoothstep(0.9, 1.0, at.y));
  float edge = smoothstep(0.78, 0.9, at.y) * (1.0 - smoothstep(0.92, 0.99, at.y));
  // 호가 넓어진 만큼 막을 옅게 하고 심을 가늘게 했다. 밝아지는 넓이가 그대로다
  // 앞날의 가는 심이 밝고 안쪽은 옅은 빛의 막이다. 막이 밝으면 헛손질마다 화면이 번쩍인다
  // 쇠가 바람을 가른 결. 앞날에서 자루 쪽으로 갈수록 성기다
  float streak = 0.65 + 0.35 * sin(at.y * 38.0 + 2.0 * sin(at.y * 11.0));
  float young = at.x * at.x;
  outColor = vec4(uTrail * (0.2 * across * streak + 1.25 * edge) * young * mix(0.75, 1.5, young), 0.0);
}
