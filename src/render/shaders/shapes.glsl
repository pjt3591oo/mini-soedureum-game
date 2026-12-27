// 예고 도형의 부호 거리(05의 13.3절). 안쪽이 음수다. CPU의 짝은 light/shapes.ts다.
uniform vec4 uTeleA[16];
uniform vec4 uTeleB[16];
uniform int uTeleCount;

float teleSd(int i, vec2 worldXZ) {
  vec4 a = uTeleA[i];
  vec4 b = uTeleB[i];
  vec2 d = worldXZ - a.xy;
  vec2 dir = vec2(cos(b.z), sin(b.z));
  vec2 q = vec2(dot(d, dir), abs(d.y * dir.x - d.x * dir.y));
  // 안쪽 반경 b.w가 있으면 고리다
  if (a.z < 0.5) return b.w > 0.0 ? max(length(d) - b.x, b.w - length(d)) : length(d) - b.x;
  if (a.z < 1.5) return max(length(d) - b.x, q.y * cos(b.y) - q.x * sin(b.y));
  return max(abs(q.x - b.x * 0.5) - b.x * 0.5, q.y - b.y);
}

float telegraphSd(vec2 worldXZ) {
  float sd = 1e4;
  for (int i = 0; i < 16; i++) {
    if (i >= uTeleCount) break;
    sd = min(sd, teleSd(i, worldXZ));
  }
  return sd;
}
