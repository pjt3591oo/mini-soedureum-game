// 플레이어와 예고 앞을 가리는 소품을 뚫는다(05의 11.8절)
uniform vec4 uCutout[5];
uniform vec4 uOutput;

// 돌이 줄어들기 시작해서 사라질 때까지의 폭
const float CUT_FADE = 0.07;

// 구멍의 가운데 0, 바깥 1. 28 m에서 80~120 px(1080p 기준)에 걸쳐 닫히고, 카메라가 다가가면 몸과 함께 커진다. `at`은 출력 px다.
// 구멍보다 위는 끝까지 함께 비운다. 아래가 사라진 돌이 허공에 남지 않는다
float holeEdge(vec4 hole, vec2 at) {
  vec2 d = at - hole.xy;
  d.y = min(d.y, 0.0);
  return smoothstep(80.0, 120.0, length(d) * (1080.0 / uOutput.y) * (hole.z / 28.0));
}

// 벽에 붙은 결 0~1. 돌로 나뉘지 않는 기둥과 종은 이 결을 따라 부서진다
float crumble(vec3 world) {
  vec2 p = vec2(world.x + 0.73 * world.z, world.y + 0.31 * (world.x - world.z));
  float n = 0.75 * valueNoise(p * 3.1, 91u) + 0.25 * valueNoise(p * 9.0, 92u);
  return smoothstep(0.15, 0.85, n);
}

// 남은 정도. 1이면 그대로이고 0이면 없다. `grain`은 자리마다의 난수 0~1이다
float standing(vec3 world, vec2 at, float depth, float grain) {
  float kept = 1.0;
  for (int i = 0; i < 5; i++) {
    vec4 hole = uCutout[i];
    if (depth >= hole.z - 0.5) continue;
    // 허리 아래의 벽은 남긴다. 한 높이에서 자르지 않고 0.7 m에 걸쳐 옅어진다
    float low = 1.0 - smoothstep(0.8, 1.5, world.y - hole.w);
    kept = min(kept, max(holeEdge(hole, at), low) - mix(0.3, 0.7, grain));
  }
  return smoothstep(-CUT_FADE, CUT_FADE, kept);
}
