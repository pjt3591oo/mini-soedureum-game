// 바람 구간을 한 방향으로 흐르는 재(01의 5.4절). 떠난 자리는 구간 안에 고정되어 있고 시계가 옮긴다
in vec2 iFrom;
in vec3 aSeed;
uniform vec4 uBell;
uniform vec4 uBellPos;
// 흐르는 방향, 한 번에 가는 거리(m), 보이는 거리(m)
uniform vec4 uWind;
out vec2 vQ;
out vec3 vWorld;
flat out float vAlpha;

void main() {
  vQ = position.xy;
  vAlpha = 0.0;
  gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
  float near = 1.0 - smoothstep(uWind.w - 7.0, uWind.w, distance(iFrom, uBellPos.xz));
  if (near <= 0.0) return;
  float t = fract(uBell.z * (0.75 + 0.5 * aSeed.x) + aSeed.y);
  vec2 xz = iFrom + uWind.xy * uWind.z * t;
  // 바람은 고르게 불지 않는다. 짙은 물결이 구간을 가로질러 지나간다
  float gust = valueNoise(vec2(dot(xz, uWind.xy) * 0.16 - uBell.z * 1.15, dot(xz, vec2(-uWind.y, uWind.x)) * 0.09), 61u);
  vAlpha = near * (0.22 + 0.6 * smoothstep(0.3, 0.75, gust)) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.7, 1.0, t));
  float high = 0.1 + 1.5 * aSeed.z * aSeed.z + 0.12 * sin(6.0 * t + 40.0 * aSeed.x);
  vec3 at = vec3(xz.x, terrainY(xz) + high, xz.y);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 dir = vec3(uWind.x, 0.0, uWind.y);
  vec2 axis = normalize(vec2(dot(dir, right), dot(dir, up)) + 1e-4);
  vec2 p = vQ * vec2(0.3 + 0.6 * aSeed.x, 0.04 + 0.04 * aSeed.z);
  vWorld = at + right * (axis.x * p.x - axis.y * p.y) + up * (axis.y * p.x + axis.x * p.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
