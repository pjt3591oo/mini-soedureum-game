// 떠다니는 재. 상태가 없다. 시각에서 자리를 구하고, 플레이어 둘레의 상자를 벗어나면 반대쪽에서 다시 든다
in vec4 iSeed;
uniform vec3 uTint;
uniform float uSize;
// 숲에서는 재가 눈처럼 크고 곧게 내린다(vfx/forest.ts)
uniform float uWood;
// 안뜰에서는 천장에서 떨어진 검은 그을음이다(vfx/farAir.ts)
uniform float uYard;
out vec2 vQ;
flat out vec4 vColor;
flat out float vSeed;

const vec3 BOX = vec3(32.0, 6.0, 32.0);

void main() {
  float t = uBell.z;
  float own = iSeed.w;
  vec3 at = iSeed.xyz * BOX;
  // 달빛이 드는 쪽에서 흘러와 천천히 내린다
  at.xz += t * (0.35 + 0.35 * own) * vec2(0.9, 0.35);
  at.y -= t * (0.22 + 0.2 * own);
  at.xz += 0.35 * vec2(sin(t * 0.9 + own * 40.0), cos(t * 0.7 + own * 23.0));
  at.xz = uBellPos.xz + mod(at.xz - uBellPos.xz, BOX.xz) - 0.5 * BOX.xz;
  at.y = mod(at.y, BOX.y);
  // 셋에 하나는 풀에서 떠오르는 홀씨다. 재보다 작고 옅게 빛나며 오르내린다. 숲과 안뜰에는 드물다
  float spore = step(own, 0.34 * (1.0 - 0.7 * max(uWood, uYard)));
  at.y = mix(at.y, 0.35 + 1.5 * iSeed.y + 0.3 * sin(t * 0.5 + own * 90.0), spore);
  float r = distance(at.xz, uBellPos.xz);
  float f = bellFalloff(r);
  vec3 light = softLight(at.xz, vec3(1.0, 0.0, 0.0));
  // 명도 60을 넘지 않는다(04의 13.6절)
  vec3 color = capLuminance(uTint * mix(1.0, 0.45, uYard) * light, 0.062);
  color = mix(color, 0.18 * uAmbient / max(dot(uAmbient, LUMA), 1e-4), spore);
  float fog = fogAmount(r, f) * (1.0 - 0.7 * spore);
  float ends = smoothstep(0.0, 0.5, at.y) * (1.0 - smoothstep(BOX.y - 1.0, BOX.y, at.y));
  vColor = vec4(mix(color, uFogColor, fog), 0.85 * ends * (1.0 - markCover(vec3(at.x, uBellPos.w + at.y, at.z))));
  vSeed = own;
  vQ = position.xy;
  float turn = own * 6.2831853 + t * (1.5 * own - 0.6);
  // 얇은 조각이 뒤집히며 폭이 바뀐다
  vec2 p = position.xy * uSize * mix(1.0, 0.85, spore) * (1.0 + 0.55 * uWood + 0.8 * uYard) * (0.6 + 0.9 * own) * vec2(1.0, 0.35 + 0.65 * abs(sin(t * 1.3 + own * 17.0)));
  p = vec2(p.x * cos(turn) - p.y * sin(turn), p.x * sin(turn) + p.y * cos(turn));
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 world = vec3(at.x, uBellPos.w + at.y, at.z) + right * p.x + up * p.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
