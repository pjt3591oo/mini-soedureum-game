// 켜진 숯가마에서 새어 땅에 낮게 깔리는 연기. iPuff = (아궁이의 자리, 씨앗). 상태 없이 시각에서 구한다.
// 덩이는 땅과 나란히 누워 있어 구조물의 발치만 덮는다
in vec4 iPuff;
out vec3 vWorld;
out vec2 vQ;
flat out vec2 vPuff;
void main() {
  float seed = iPuff.w;
  float life = mix(11.0, 17.0, fract(seed * 7.3));
  float turn = uBell.z / life + seed;
  float age = fract(turn);
  float again = floor(turn);
  float a = hash01(ivec2(int(again), int(seed * 4096.0)), 141u);
  float b = hash01(ivec2(int(again), int(seed * 4096.0)), 142u);
  float angle = 6.2832 * a;
  vec2 drift = vec2(cos(angle), sin(angle)) * mix(1.5, 6.0, b) + vec2(3.2, 1.2);
  vec2 xz = iPuff.xz + drift * age;
  float size = mix(1.5, 4.2, sqrt(age)) * mix(0.8, 1.2, b);
  // 위에서 보이는 쪽이 앞면이 되게 뒤집는다
  vQ = vec2(position.x, -position.y);
  vWorld = vec3(xz.x + vQ.x * size, iPuff.y + mix(0.35, 1.0, age) + 0.25 * a, xz.y + vQ.y * size);
  float shown = smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(0.45, 1.0, age));
  vPuff = vec2(shown, seed + 0.13 * mod(again, 7.0));
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
