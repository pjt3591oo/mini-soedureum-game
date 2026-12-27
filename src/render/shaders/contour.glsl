// 인물의 바깥 윤곽(05의 11.8절). actors/contourPass.ts가 그려 둔 번호와 거리를 읽는다
uniform sampler2D tContour;
// 출력 높이를 1080으로 나눈 값. 4K에서도 화면에서 차지하는 폭이 같다
uniform float uContourScale;

// 테두리 안쪽이 검게 꺾이는 깊이(출력 px)
const float BAND_PX = 6.0;
// 바깥으로 이만큼 나가도 비어 있어야 몸의 윤곽이다. 부챗살 셋으로 봐서 다리 사이처럼 둘러싸인 틈을 거른다
const float GAP_PX = 17.0;
// 뒤에 선 다른 적과 이만큼 떨어졌으면 그 사이에도 윤곽이 선다(m)
const float BEHIND = 0.35;

struct Contour {
  // 화면에서 바깥을 보는 단위 벡터
  vec2 outward;
  // 윤곽에 선 1~2 px의 심과, 그 안쪽의 넓은 띠. 0~1
  float line;
  float band;
  // 바깥이 트인 정도. 둘러싸인 틈은 0이다
  float free;
  // 탕구와 가시처럼 양쪽 윤곽이 붙는 가는 부품이면 1
  float thin;
};

// 그 칸이 제 몸의 바깥이고 제 몸보다 뒤인가
float openAt(vec2 offset, float entity, float depth) {
  ivec2 last = textureSize(tContour, 0) - 1;
  vec2 there = texelFetch(tContour, clamp(ivec2(gl_FragCoord.xy + offset), ivec2(0), last), 0).xy;
  if (there.x < 0.5) return 1.0;
  if (abs(there.x - entity) < 0.5) return 0.0;
  return step(depth + BEHIND, there.y);
}
// xy는 열린 쪽의 합, z는 열린 칸의 수 0~8
vec3 openRing(float radius, float entity, float depth) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.78539816 + 0.2;
    vec2 d = vec2(cos(a), sin(a));
    sum += openAt(d * radius, entity, depth) * vec3(d, 1.0);
  }
  return sum;
}

// 둘레 5×5칸에서 열린 몫. z는 0~1이고 바깥이면 1이다. 한 칸씩 끊어 읽으면 줄이 계단과 점선으로 부서진다
vec3 openAround(float stride, float entity, float depth) {
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int y = -2; y <= 2; y++) {
    for (int x = -2; x <= 2; x++) {
      vec2 d = vec2(x, y);
      float w = exp(-0.3 * dot(d, d));
      sum += w * openAt(d * stride, entity, depth) * vec3(d, 1.0);
      total += w;
    }
  }
  return sum / total;
}

vec2 turnBy(vec2 v, float c, float s) {
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}

// `px`는 내부 화소 하나가 차지하는 출력 px다
Contour contourOf(float entity, float px) {
  float depth = 1.0 / gl_FragCoord.w;
  float unit = uContourScale / px;
  vec3 wide = openRing(BAND_PX * unit, entity, depth);
  // 몸의 안쪽 화소는 대부분 여기서 끝난다
  if (wide.z < 0.5) return Contour(vec2(1.0, 0.0), 0.0, 0.0, 0.0, 0.0);
  vec3 near = openAround(max(unit, 1.0), entity, depth);
  vec2 outward = normalize(wide.xy + 6.0 * near.xy + vec2(1e-4, 0.0));
  vec2 far = outward * GAP_PX * unit;
  float open = openAt(far, entity, depth) + openAt(turnBy(far, 0.6, 0.8), entity, depth) +
    openAt(turnBy(far, 0.6, -0.8), entity, depth);
  return Contour(
    outward,
    // 밑그림은 몸보다 성기다. 그보다 튀어나온 자리는 통째로 바깥으로 세어지므로 비운다
    smoothstep(0.02, 0.24, near.z) * (1.0 - smoothstep(0.5, 0.85, near.z)),
    smoothstep(0.0, 3.4, wide.z),
    smoothstep(0.8, 2.6, open),
    smoothstep(4.8, 7.0, wide.z)
  );
}

// 연기 바로 뒤에 선 몸은 덜 가린다. 얇은 판 한 장이 다리를 통째로 지우면 비쳐 보인다
float wrapBody() {
  float body = texelFetch(tContour, clamp(ivec2(gl_FragCoord.xy), ivec2(0), textureSize(tContour, 0) - 1), 0).y;
  if (body <= 0.0) return 1.0;
  float behind = body - 1.0 / gl_FragCoord.w;
  return mix(0.18, 1.0, smoothstep(1.2, 4.0, behind));
}
