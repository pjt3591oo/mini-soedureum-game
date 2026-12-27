// 떨어진 장비의 빛기둥(04의 8.5절). 세로로 서서 카메라 쪽으로 몸을 돌린 판이다. 고리의 수가 10이면 땅에 누운 후광이다
in vec3 iAt;
// 자란 비율, 고리의 수, 밝기
in vec3 iLook;
// 색, 높이의 배율
in vec4 iTint;
// 판 위의 자리(m)와 다 자란 높이에 견준 비율
out vec3 vAt;
flat out vec3 vLook;
flat out vec4 vTint;
void main() {
  vLook = iLook;
  vTint = iTint;
  float grown = smoothstep(0.0, 1.0, iLook.x);
  if (iLook.y > 9.5) {
    vec2 q = vec2(position.x, 2.0 * position.y - 1.0) * iTint.w;
    vAt = vec3(q, 0.0);
    // z를 뒤집어야 판의 앞면이 위를 본다
    vec2 xz = iAt.xz + vec2(q.x, -q.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.05, xz.y, 1.0);
    return;
  }
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  // 드문 것은 기둥도 굵다. 이름쇠는 둘레를 감아 오르는 결의 자리까지 넓다
  float wide = 0.36 + 0.1 * max(iTint.w - 1.0, 0.0) + (iLook.y > 3.5 ? 0.35 : 0.0);
  vAt = vec3(position.x * wide, position.y * 2.2 * iTint.w, position.y);
  vec3 world = iAt + right * vAt.x + vec3(0.0, vAt.y * grown, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
