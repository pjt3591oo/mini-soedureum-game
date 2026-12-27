// 상수와 공용 함수. 모든 재질의 정점·조각 셰이더 앞에 붙는다.
const float E0 = 0.025;
const float CHUNK = 64.0;
const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

uniform sampler2D tHeight;
uniform vec2 uHeightOrigin;

float heightTexel(ivec2 i) {
  return texelFetch(tHeight, clamp(i, ivec2(0), ivec2(192)), 0).r;
}

// 지형 메시와 같은 삼각형 위의 높이. CPU의 짝은 build/terrainMesh.ts의 terrainY다
float terrainY(vec2 worldXZ) {
  vec2 p = worldXZ - uHeightOrigin;
  ivec2 i = ivec2(floor(p));
  vec2 f = p - vec2(i);
  float a = heightTexel(i);
  float d = heightTexel(i + ivec2(1, 1));
  if (f.x >= f.y) {
    float b = heightTexel(i + ivec2(1, 0));
    return a + (b - a) * f.x + (d - b) * f.y;
  }
  float c = heightTexel(i + ivec2(0, 1));
  return a + (c - a) * f.y + (d - c) * f.x;
}

// 섞는 식은 MurmurHash3의 마무리 함수(Austin Appleby, 퍼블릭 도메인)다
uint mixBits(uint h) {
  h ^= h >> 16;
  h *= 0x85ebca6bu;
  h ^= h >> 13;
  h *= 0xc2b2ae35u;
  return h ^ (h >> 16);
}
float hash01(ivec2 p, uint seed) {
  uint h = mixBits(uint(p.x) * 0x9e3779b9u + mixBits(uint(p.y) * 0x85ebca6bu + seed));
  return float(h >> 8) / 16777216.0;
}

// 격자점의 난수를 매끈하게 이은 잡음 0~1
float valueNoise(vec2 p, uint seed) {
  ivec2 i = ivec2(floor(p));
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash01(i, seed), hash01(i + ivec2(1, 0), seed), f.x),
    mix(hash01(i + ivec2(0, 1), seed), hash01(i + ivec2(1, 1), seed), f.x),
    f.y
  );
}
