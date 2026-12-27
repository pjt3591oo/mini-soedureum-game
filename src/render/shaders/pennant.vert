// 바람 깃대(04의 9.2절 37번). 기둥은 서 있고 쇠사슬 천만 바람에 눕는다
// 천의 자리: 기둥에서 끝까지 0~1, 위에서 아래로 0~1. 기둥의 정점은 x가 음수다
in vec2 aCloth;
// 자리와 난수
in vec3 iAt;
uniform vec4 uBell;
uniform vec2 uWay;
out vec3 vWorld;
out vec2 vCloth;
flat out float vSeed;

void main() {
  vCloth = aCloth;
  vSeed = iAt.z;
  vec3 base = vec3(iAt.x, terrainY(iAt.xy), iAt.y);
  vWorld = base + position;
  if (aCloth.x >= 0.0) {
    float t = uBell.z * 6.2831853;
    float u = aCloth.x;
    float phase = iAt.z * 6.28;
    // 세게 불 때 곧게 눕고 잦아들 때 조금 처진다. 끝으로 갈수록 크게 떤다
    float gust = 0.5 + 0.3 * sin(t * 0.13 + phase) + 0.2 * sin(t * 0.31 + 1.7 * phase);
    float swing = u * (0.12 * sin(t * 1.5 - 5.0 * u + phase) + 0.05 * sin(t * 3.1 - 9.0 * u + 2.0 * phase));
    float drop = u * u * mix(0.5, 0.16, gust) + 0.07 * u * sin(t * 1.9 - 6.0 * u + 1.5 * aCloth.y + phase);
    float len = 1.75 * (0.9 + 0.2 * iAt.z);
    vWorld = base + vec3(0.0, 2.86 - 1.1 * aCloth.y * (1.0 - 0.35 * u) - drop * len, 0.0);
    vWorld.xz += uWay * (0.05 + u * len * (1.0 - 0.12 * drop)) + vec2(-uWay.y, uWay.x) * swing * len;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
