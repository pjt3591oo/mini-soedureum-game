// 돌 표면의 잔결과 얼룩(build/grain.ts). 네 채널 모두 −1~1이고 평균이 0, 표준편차가 0.25다.
uniform sampler2D tGrain;

// 미분을 부르는 쪽이 준다. 돌마다 다른 자리를 읽어도 경계에서 밉이 튀지 않는다
vec4 grainAt(vec2 uv, vec2 dx, vec2 dy) {
  return textureGrad(tGrain, uv, dx, dy) * 2.0 - 1.0;
}
// 넓은 얼룩. 눕힌 두 겹을 섞어 반복이 보이지 않게 한다. 표준편차는 0.2쯤이다
float blotch(vec2 p, float size) {
  vec2 q = vec2(0.8 * p.x + 0.6 * p.y, 0.8 * p.y - 0.6 * p.x) / size;
  return 0.65 * (texture(tGrain, q).a * 2.0 - 1.0) +
    0.45 * (texture(tGrain, q.yx * 2.7 + 0.37).a * 2.0 - 1.0);
}
