// 되울림의 불씨. 상태가 없다. 시각에서 자리를 구하고, 플레이어 둘레의 상자를 벗어나면 반대쪽에서 다시 든다.
// 재(air.vert)는 내리고 불씨는 오른다. 오르는 것이 많을수록 단계가 깊다
in vec4 iSeed;
uniform vec2 uEcho;
out vec2 vQ;
flat out float vHeat;
flat out float vShow;

const vec3 BOX = vec3(34.0, 8.0, 34.0);

void main() {
  float t = uBell.z;
  float own = iSeed.w;
  float pick = fract(own * 17.31);
  vec3 at = iSeed.xyz * BOX;
  float speed = 0.5 + 0.9 * own;
  at.y += t * speed;
  at.xz += t * (0.3 + 0.3 * pick) * vec2(0.9, 0.35);
  at.xz += 0.45 * vec2(sin(t * 1.1 + own * 40.0), cos(t * 0.8 + own * 23.0));
  at.xz = uBellPos.xz + mod(at.xz - uBellPos.xz, BOX.xz) - 0.5 * BOX.xz;
  at.y = mod(at.y, BOX.y);
  // 단계만큼만 켠다. 여는 순간에는 모두 잠깐 켜진다
  float on = clamp(uEcho.x + uEcho.y - pick, 0.0, 0.12) / 0.12;
  float ends = smoothstep(0.0, 0.7, at.y) * (1.0 - smoothstep(0.55 * BOX.y, BOX.y, at.y));
  vec3 world = vec3(at.x, uBellPos.w + at.y, at.z);
  // 숨 쉬듯 여려졌다 밝아진다. 한 알의 밝기가 0.3초보다 천천히 바뀐다
  float breath = 0.6 + 0.4 * sin(t * (1.6 + 1.5 * pick) + own * 50.0);
  // 예고 표시와 내 몸의 둘레에서는 비킨다
  vShow = on * ends * breath * (1.0 - markCover(world));
  vHeat = 1.0 - at.y / BOX.y;
  vQ = position.xy;
  float size = 0.04 + 0.05 * own * own;
  // 오르는 쪽으로 조금 길다
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = normalize(vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) + 0.35 * sin(t + own * 9.0) * right);
  world += right * position.x * size + up * position.y * size * (1.5 + speed);
  gl_Position = vShow < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(world, 1.0);
}
