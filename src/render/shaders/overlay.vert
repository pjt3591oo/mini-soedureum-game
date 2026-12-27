// 외곽선(OUTLINE), 가려진 실루엣, 적의 몸에 가려진 윤곽(VEIL). iColor에 칠할 색과 두께(px)가 온다
uniform vec4 uOutput;
out vec3 vWorld;
flat out vec4 vColor;
flat out float vEntity;
#ifdef VEIL
out vec3 vNormal;
#endif

void main() {
  vec4 world = actorWorld();
  vWorld = world.xyz;
  vColor = iColor;
  vEntity = iState.w;
#ifdef VEIL
  vNormal = actorNormal(aSmooth.xyz);
#endif
  gl_Position = projectionMatrix * viewMatrix * world;
#ifdef OUTLINE
  // 화면에서 잰 두께가 거리와 배율에 상관없이 같다
  vec4 push = projectionMatrix * viewMatrix * vec4(actorNormal(aSmooth.xyz), 0.0);
  vec2 n = push.xy * uOutput.xy;
  n /= max(length(n), 1e-6);
  gl_Position.xy += n * iColor.a * 2.0 / uOutput.xy * gl_Position.w;
  // 깊이를 쓰므로 뒤에 선 적이 덮지 못한다. 제 몸 앞의 팔이 몸 위에 선을 긋지 않게 몸 두께만큼 뒤로 민다.
  // 발은 땅에 잠기지 않게 높이만큼만 민다
  float back = clamp(world.y - terrainY(world.xz) - 0.05, 0.0, 0.5);
  vec4 pushed = viewMatrix * world;
  pushed.z -= back;
  pushed = projectionMatrix * pushed;
  gl_Position.z = pushed.z / pushed.w * gl_Position.w;
#endif
}
