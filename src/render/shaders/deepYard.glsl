#ifdef WILD
// 새 보스가 서는 들판의 터 둘(04의 9.5절). 제 땅의 색은 그대로 두고 눌린 자국과 금만 얹는다.
// 터의 가운데(x, z), 무늬(0이면 없음, 1 모루등, 2 굴림바퀴), 반경(m)
uniform vec4 uDeepYard[2];

const float TURN = 6.2832;

// 자국 하나가 땅에 남기는 것. 값은 모두 0~1이고 `lean`은 높이의 기울기다
struct Print {
  float press;
  float crack;
  float lip;
  float tone;
  vec2 lean;
};

float strokeOf(float d, float wide, float soft) {
  return 1.0 - smoothstep(wide - soft, wide + soft, d);
}

vec2 turnBy(vec2 q, float angle) {
  float c = cos(angle);
  float s = sin(angle);
  return vec2(c * q.x + s * q.y, c * q.y - s * q.x);
}

// 모루가 떨어진 자리: 둥글게 꺼진 바닥, 방사로 뻗은 금, 두 겹으로 끊어진 테, 한가운데의 모루 자국
void crushPrint(inout Print o, vec2 q, float size, float facing, uint seed, float px) {
  float r = length(q);
  if (r > size * 1.35) return;
  vec2 out_ = q / max(r, 1e-3);
  float soft = max(px, 0.012);
  float wander = valueNoise(q / 0.85, seed) - 0.5;
  float sector = atan(q.y, q.x) / TURN * 11.0 + 0.95 * wander + 0.3 * (valueNoise(q / 0.24, seed + 1u) - 0.5);
  float own = hash01(ivec2(int(mod(floor(sector), 11.0)), 0), seed + 2u);
  float reach = size * (0.72 + 0.6 * own);
  float along = clamp(r / reach, 0.0, 1.0);
  float off = abs(fract(sector) - 0.5) / 11.0 * TURN * r;
  float wide = 0.13 * (1.0 - along) + 0.012;
  float arm = strokeOf(off, wide, soft + 0.01) * (1.0 - smoothstep(0.88, 1.0, along));
  float bright = strokeOf(off, wide + 0.12, 0.08) * (1.0 - along) * (1.0 - arm);

  // 테는 금과 금 사이에서 한 조각씩 어긋난다
  float plate = hash01(ivec2(int(mod(floor(sector + 0.5), 11.0)), 1), seed + 3u);
  float at = (r + 0.5 * wander) / size + 0.12 * (plate - 0.5);
  float inner = at - 0.48;
  float outer = at - 0.92;
  float rings = max(strokeOf(abs(inner) * size, 0.05, soft + 0.01), step(0.35, plate) * strokeOf(abs(outer) * size, 0.07, soft + 0.01));
  float bowl = 1.0 - smoothstep(0.3, 1.0, at);
  // 조각마다 안쪽으로 기울어 꺼졌다. 바깥 테를 넘으면 흙이 밀려 올라왔다
  float inside = 1.0 - smoothstep(0.86, 0.98, at);
  float heave = smoothstep(0.9, 0.98, at) * (1.0 - smoothstep(1.0, 1.28, at));
  o.crack = max(o.crack, max(arm, rings));
  o.press = max(o.press, bowl);
  o.lip = max(o.lip, max(heave * (0.4 + 0.6 * plate), 0.7 * bright));
  o.tone += inside * 0.5 * (plate - 0.5);
  o.lean += out_ * (0.75 * inside * (0.3 + plate) - 0.9 * heave) + 0.35 * inside * (vec2(own, plate) - 0.5);

  // 모루의 바닥이 찍힌 자국. 한쪽으로 뿔이 뾰족하다
  vec2 a = turnBy(q, facing);
  float body = max(abs(a.x) - 0.72, abs(a.y) - 0.4);
  float horn = max(abs(a.y) - 0.34 * clamp((1.75 - a.x) / 1.1, 0.0, 1.0), 0.6 - a.x);
  float stamp = min(body, horn);
  float hole = strokeOf(stamp, 0.0, soft + 0.015);
  o.press = max(o.press, hole);
  o.crack = max(o.crack * (1.0 - hole), strokeOf(abs(stamp), 0.045, soft + 0.01));
  o.lip = max(o.lip * (1.0 - hole), strokeOf(abs(stamp - 0.13), 0.07, 0.05));
  o.lean *= 1.0 - hole;
}

// 바퀴가 구른 자국. `d`는 자국의 가운데 선에서 벗어난 거리, `along`은 선을 따라간 거리, `side`는 벗어난 쪽이다
void rutPrint(inout Print o, float d, float along, vec2 side, float keep, uint seed, float px) {
  float away = abs(d);
  if (away > 0.95 || keep <= 0.0) return;
  float soft = max(px, 0.012);
  float worn = valueNoise(vec2(along / 1.7, d / 0.6), seed);
  float bed = strokeOf(away, 0.44 + 0.05 * (worn - 0.5), soft + 0.02) * keep;
  // 테의 두 모서리가 깊이 베고, 물받이 판이 반 걸음마다 가로로 찍혔다
  float edges = strokeOf(abs(away - 0.4), 0.05, soft + 0.012);
  float bar = strokeOf(abs(fract(along / 0.62) - 0.5) * 0.62, 0.05, soft + 0.03) * strokeOf(away, 0.3, 0.06) * smoothstep(0.35, 0.75, worn);
  float lip = strokeOf(abs(away - 0.6), 0.1 + 0.07 * (worn - 0.5), 0.07) * keep;
  // 나중 자국이 먼저 자국을 뭉갠다
  o.crack = mix(o.crack, max(edges * (0.55 + 0.45 * worn), 0.6 * bar), bed);
  o.press = mix(o.press, 0.85, bed);
  o.tone = mix(o.tone, 0.3 * (worn - 0.5), bed);
  o.lip = max(o.lip * (1.0 - bed), lip);
  float wall = smoothstep(0.24, 0.42, away) * bed - smoothstep(0.58, 0.8, away) * lip * 1.4;
  o.lean = mix(o.lean, vec2(0.0), bed) + side * sign(d) * 1.1 * wall;
}

// 둥근 길. `span`은 가운데 각과 반각(바퀴의 몫, 0.5면 한 바퀴)이다
void roundRut(inout Print o, vec2 q, vec2 center, float radius, vec2 span, uint seed, float px) {
  vec2 from = q - center;
  float r = length(from);
  if (abs(r - radius) > 0.95) return;
  float turn = atan(from.y, from.x) / TURN;
  float off = abs(fract(turn - span.x + 0.5) - 0.5);
  float keep = span.y >= 0.5 ? 1.0 : 1.0 - smoothstep(span.y - 1.6 / radius / TURN, span.y, off);
  // 갈수록 비틀거린다
  float sway = 0.22 * sin(turn * TURN * 5.0 + float(seed));
  rutPrint(o, r - radius - sway, turn * TURN * radius, from / max(r, 1e-3), keep, seed, px);
}

// 바퀴가 옆으로 누운 자국. 테와 살 여덟과 통이 그대로 찍혔다
void wheelPrint(inout Print o, vec2 q, float facing, float px) {
  float r = length(q);
  if (r > 2.6) return;
  float soft = max(px, 0.012);
  vec2 out_ = q / max(r, 1e-3);
  float rim = r - 1.7;
  float turn = atan(q.y, q.x) / TURN * 8.0 + facing;
  float spoke = abs(fract(turn) - 0.5) / 8.0 * TURN * r;
  float bed = max(strokeOf(abs(rim), 0.3, soft + 0.02), max(strokeOf(spoke, 0.13, soft + 0.02) * step(r, 1.7), strokeOf(r, 0.42, soft + 0.02)));
  float line = max(strokeOf(abs(abs(rim) - 0.3), 0.045, soft + 0.01), strokeOf(abs(r - 0.42), 0.04, soft + 0.01));
  line = max(line, strokeOf(abs(spoke - 0.13), 0.03, soft + 0.01) * step(0.42, r) * step(r, 1.4));
  o.press = max(o.press * smoothstep(1.9, 2.1, r), 0.9 * bed);
  o.crack = max(o.crack * smoothstep(1.9, 2.1, r), line);
  o.lip = max(o.lip * smoothstep(1.9, 2.1, r), strokeOf(abs(rim - 0.45), 0.12, 0.09));
  o.lean = mix(o.lean, out_ * (sign(rim) * smoothstep(0.1, 0.28, abs(rim)) * bed), 1.0 - smoothstep(1.95, 2.3, r));
}

void deepYardGround(inout Ground g, vec2 xz, float px, float edge) {
  for (int i = 0; i < 2; i++) {
    vec4 yard = uDeepYard[i];
    vec2 q = xz - yard.xy;
    float r = length(q);
    if (yard.z < 0.5 || r > yard.w) continue;
    Print o = Print(0.0, 0.0, 0.0, 0.0, vec2(0.0));
    if (yard.z < 1.5) {
      crushPrint(o, q, 4.6, 0.7, 251u, px);
      crushPrint(o, q - vec2(-7.4, 4.6), 3.1, 2.3, 256u, px);
      crushPrint(o, q - vec2(6.6, 5.2), 2.6, 4.4, 261u, px);
      crushPrint(o, q - vec2(3.6, -8.0), 3.3, 5.5, 266u, px);
      crushPrint(o, q - vec2(-6.6, -5.4), 2.3, 0.2, 271u, px);
      crushPrint(o, q - vec2(-1.2, 10.6), 2.5, 3.4, 276u, px);
    } else {
      roundRut(o, q, vec2(-9.0, 13.0), 15.5, vec2(-0.13, 0.15), 281u, px);
      roundRut(o, q, vec2(12.0, 8.0), 11.0, vec2(0.52, 0.17), 282u, px);
      roundRut(o, q, vec2(-1.5, -1.0), 6.4, vec2(0.0, 0.5), 283u, px);
      roundRut(o, q, vec2(3.0, -14.5), 10.5, vec2(0.27, 0.13), 284u, px);
      roundRut(o, q, vec2(1.6, 2.2), 3.6, vec2(0.4, 0.33), 285u, px);
      wheelPrint(o, q - vec2(-7.6, 6.6), 0.2, px);
      wheelPrint(o, q - vec2(6.6, -4.4), 0.65, px);
    }
    float grit = valueNoise(xz / 0.16, 290u) - 0.5;
    float keep = 1.0 - smoothstep(yard.w - 3.5, yard.w, r + 2.0 * (valueNoise(xz / 1.8, 291u) - 0.5));
    // 막힌 땅은 어둡게 가라앉은 채로 둔다
    keep *= 1.0 - smoothstep(-0.6, 0.4, edge);
    float crumb = 1.0 + 0.3 * grit;
    float y = dot(g.albedo, LUMA);
    float want = y * (1.0 + o.tone - 0.26 * o.press + 0.5 * o.lip * crumb) * (1.0 + 0.3 * grit * max(o.press, o.lip));
    want = clamp(want, 0.068, 0.135);
    g.albedo *= mix(1.0, want / max(y, 1e-3), keep);
    g.cavity *= 1.0 - keep * clamp(0.62 * o.crack + 0.16 * o.press * (1.0 - o.crack), 0.0, 0.66);
    g.slope = mix(g.slope, g.slope * (1.0 - 0.4 * o.press) + o.lean, keep);
    g.wet *= 1.0 - 0.6 * keep * o.lip;
  }
}
#endif
