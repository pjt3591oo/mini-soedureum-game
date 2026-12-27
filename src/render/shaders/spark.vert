// 숯가마의 아궁이에서 떠오르는 불티. iSpark = (아궁이의 자리, 씨앗). 상태 없이 시각에서 구한다
in vec4 iSpark;
uniform vec3 uSpark;
out vec2 vQ;
flat out vec4 vColor;
void main() {
  float seed = iSpark.w;
  float life = mix(2.6, 4.4, fract(seed * 7.3));
  float turn = uBell.z / life + seed;
  float age = fract(turn);
  // 떠오를 때마다 다른 자리에서 시작한다
  float again = floor(turn);
  float a = hash01(ivec2(int(again), int(seed * 4096.0)), 131u);
  float b = hash01(ivec2(int(again), int(seed * 4096.0)), 132u);
  vec3 at = iSpark.xyz;
  at.xz += (vec2(a, b) - 0.5) * 0.8;
  at.y += 0.25 + 2.7 * age * (0.6 + 0.4 * b);
  at.xz += age * (vec2(0.55, 0.2) + 0.3 * vec2(sin(uBell.z * 1.7 + seed * 40.0), cos(uBell.z * 1.3 + seed * 31.0)));
  float r = distance(at.xz, uBellPos.xz);
  float shown = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.5, 1.0, age));
  float fog = fogAmount(r, bellFalloff(r));
  vColor = vec4(uSpark * mix(1.1, 0.35, age) * (1.0 - fog), shown * (1.0 - 0.7 * fog));
  vQ = position.xy;
  float size = mix(0.032, 0.05, a) * (1.0 - 0.45 * age);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  gl_Position = projectionMatrix * viewMatrix * vec4(at + (right * vQ.x + up * vQ.y) * size, 1.0);
}
