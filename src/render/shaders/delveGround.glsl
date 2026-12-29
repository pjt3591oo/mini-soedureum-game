// 굴 "깊은 거푸집"의 바닥(04의 9.5절). 방마다 재질이 다르다: 주철판, 주물 모래, 내화벽돌, 둥글게 깐 쇠.
// 알베도 0.068~0.135를 지킨다. 자료의 짝은 build/delveFloor.ts다.
#if defined(DELVE) || defined(SUNKEN)
// 휘도가 1인 색
const vec3 PLATE_TONE = vec3(0.98, 1.0, 1.06);
const vec3 SAND_TONE = vec3(1.12, 0.98, 0.82);
const vec3 BRICK_TONE = vec3(1.14, 0.97, 0.87);
const vec3 RING_TONE = vec3(1.06, 0.99, 0.94);

// 한 칸의 끝까지의 거리와 가까운 변의 바깥 방향
float cellEdge(vec2 at, vec2 size, out vec2 side) {
  vec2 half_ = size * 0.5;
  vec2 from = at - half_;
  vec2 away = half_ - abs(from);
  side = away.x < away.y ? vec2(sign(from.x), 0.0) : vec2(0.0, sign(from.y));
  return min(away.x, away.y);
}

struct Cast {
  float tone;
  float cavity;
  vec2 slope;
  float wet;
};

// 큰 주철판. 모서리마다 대갈못이 박히고, 셋에 하나는 미끄럼을 막는 돋을무늬, 여섯에 하나는 창살이다
Cast plateFloor(vec2 p, vec4 fine, vec4 broad, float px) {
  const vec2 SIZE = vec2(2.4, 2.4);
  vec2 q = p;
  float row = floor(q.y / SIZE.y);
  q.x += 1.2 * mod(row, 2.0);
  ivec2 id = ivec2(floor(q / SIZE)) + 2048;
  vec2 at = mod(q, SIZE);
  vec2 side;
  float d = cellEdge(at, SIZE, side);
  float soft = max(px, 0.012);
  float open_ = 1.0 - smoothstep(0.02, 0.02 + soft, d);
  float bevel = (1.0 - smoothstep(0.02, 0.09, d)) * (1.0 - open_);
  Cast c;
  c.tone = 0.3 * (hash01(id, 301u) - 0.5) + 0.34 * fine.b + 0.24 * broad.a + 0.16 * bevel - 0.06;
  c.slope = (vec2(hash01(id, 302u), hash01(id, 303u)) - 0.5) * 0.16 + 0.26 * fine.rg - side * bevel * 0.5;
  c.cavity = 1.0 - 0.66 * open_;
  // 대갈못
  vec2 corner = min(at, SIZE - at) - 0.2;
  float bolt = length(corner);
  float head = 1.0 - smoothstep(0.055, 0.055 + soft, bolt);
  c.tone += 0.4 * head;
  c.slope += head * corner / 0.06 * 0.5 * sign(SIZE * 0.5 - at);
  c.cavity *= 1.0 - 0.35 * (1.0 - smoothstep(0.06, 0.12, bolt)) * (1.0 - head);
  float kind = hash01(id, 304u);
  float inner = smoothstep(0.28, 0.32, d);
  float seen = 1.0 - smoothstep(0.03, 0.09, px);
  if (kind < 0.34) {
    // 엇갈려 누운 돋을무늬
    vec2 k = at / 0.24;
    ivec2 cell = ivec2(floor(k));
    vec2 f = fract(k) - 0.5;
    f = ((cell.x + cell.y) & 1) == 0 ? vec2(f.x + f.y, f.y - f.x) : vec2(f.x - f.y, f.y + f.x);
    float bar = (1.0 - smoothstep(0.38, 0.46, abs(f.x))) * (1.0 - smoothstep(0.08, 0.14, abs(f.y)));
    c.tone += 0.3 * bar * inner * seen;
    c.cavity *= 1.0 - 0.12 * (1.0 - bar) * inner * seen;
  } else if (kind > 0.86) {
    float slot = abs(fract(at.x / 0.3) - 0.5);
    float hole = smoothstep(0.17, 0.2 + soft, slot) * inner;
    c.cavity *= 1.0 - 0.6 * hole;
    c.tone += 0.16 * (1.0 - hole) * inner;
  }
  // 닳은 길과 기름때
  float oil = smoothstep(0.12, 0.3, blotch(p + 23.0, 9.0) - 0.08 * fine.b);
  c.wet = 0.55 * oil;
  c.tone -= 0.14 * oil;
  return c;
}

// 거푸집을 묻는 고운 모래. 고무래로 민 결과 네모난 틀 자국이 남았다
Cast sandFloor(vec2 p, vec4 fine, vec4 broad, float px) {
  Cast c;
  float bend = 0.9 * valueNoise(p / 3.1, 311u) + 0.25 * valueNoise(p / 0.9, 312u);
  float seen = 1.0 - smoothstep(0.03, 0.08, px);
  // 밭처럼 나뉜 구획마다 민 방향이 다르다
  const vec2 BED = vec2(6.0, 4.0);
  ivec2 lot = ivec2(floor(p / BED)) + 1024;
  vec2 in_ = mod(p, BED);
  bool across = hash01(lot, 313u) < 0.5;
  float line = (across ? p.x : p.y) + 0.22 * bend;
  float wave = sin(line * 26.0);
  float kept = smoothstep(0.25, 0.6, valueNoise(p / 1.4, 319u)) * seen;
  c.tone = 0.07 * wave * kept + 0.5 * fine.b + 0.34 * broad.a + 0.12 * (hash01(lot, 314u) - 0.5) + 0.02;
  c.slope = (across ? vec2(1.0, 0.0) : vec2(0.0, 1.0)) * cos(line * 26.0) * 0.2 * kept + 0.4 * fine.rg + 0.4 * broad.rg;
  c.cavity = 1.0;
  c.wet = 0.0;
  // 뽑아 낸 틀의 자국
  if (hash01(lot, 315u) < 0.55) {
    vec2 size = vec2(mix(1.6, 2.8, hash01(lot, 316u)), mix(0.8, 1.5, hash01(lot, 317u)));
    vec2 from = abs(in_ - BED * 0.5) - size;
    float out_ = max(from.x, from.y) + 0.1 * (valueNoise(p / 0.35, 318u) - 0.5);
    float pressed = 1.0 - smoothstep(-0.05, 0.02, out_);
    float rim = 1.0 - smoothstep(0.0, 0.16, abs(out_ - 0.05));
    c.tone = mix(c.tone, 0.3 * fine.b + 0.2 * broad.a - 0.16, pressed) + 0.18 * rim;
    c.slope = mix(c.slope, 0.3 * fine.rg, pressed);
    c.cavity *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.3, -out_)) * pressed;
  }
  return c;
}

// 구운 벽돌을 갈지자로 깐 바닥. 불에 그은 자리와 유리처럼 녹은 자리가 있다
Cast brickFloor(vec2 p, vec4 fine, vec4 broad, float px) {
  const float WIDE = 0.42;
  vec2 q = p / WIDE;
  // 1×2 벽돌의 갈지자. 네 칸마다 되풀이된다
  vec2 cell = floor(q);
  float turn = mod(cell.x - cell.y, 4.0);
  vec2 f = fract(q);
  vec2 at;
  vec2 size;
  ivec2 id;
  if (turn < 2.0) {
    at = vec2(f.x + turn, f.y);
    size = vec2(2.0, 1.0);
    id = ivec2(cell) - ivec2(int(turn), 0);
  } else {
    at = vec2(f.x, f.y + 3.0 - turn);
    size = vec2(1.0, 2.0);
    id = ivec2(cell) - ivec2(0, int(3.0 - turn));
  }
  id += 8192;
  vec2 side;
  float d = cellEdge(at, size, side) * WIDE + 0.03 * min(fine.b + 0.1, 0.0);
  float soft = max(px, 0.01);
  float far = smoothstep(0.05, 0.12, px);
  float open_ = (1.0 - smoothstep(0.014, 0.014 + soft, d)) * mix(1.0, 0.5, far);
  float bevel = (1.0 - smoothstep(0.014, 0.06, d)) * (1.0 - open_);
  Cast c;
  float burnt = smoothstep(0.0, 0.34, blotch(p + 77.0, 11.0));
  c.tone = 0.5 * (hash01(id, 321u) - 0.5) + 0.34 * fine.b + 0.2 * broad.a + 0.1 * bevel - 0.24 * burnt + 0.08;
  c.slope = (vec2(hash01(id, 322u), hash01(id, 323u)) - 0.5) * 0.4 + 0.3 * fine.rg - side * bevel * 0.4;
  c.cavity = 1.0 - 0.52 * open_;
  // 빠진 벽돌
  if (hash01(id, 324u) < 0.03) {
    c.tone = 0.5 * fine.b - 0.2;
    c.cavity = 0.62 + 0.2 * smoothstep(0.0, 0.16, d);
  }
  c.wet = 0.3 * burnt * smoothstep(0.55, 0.75, valueNoise(p / 1.9, 325u));
  return c;
}

// 가운데를 두른 쇠판. 줄마다 갈라진 데가 어긋나고 넷째 줄마다 굵은 테가 돈다
Cast ringFloor(vec2 p, vec2 spot, vec4 fine, vec4 broad, float px) {
  const float COURSE = 1.8;
  float away = max(length(spot), 1e-3);
  vec2 out_ = spot / away;
  vec2 along = vec2(-out_.y, out_.x);
  float row = floor(away / COURSE);
  float turn = atan(spot.y, spot.x) / 6.2831853 + 0.5;
  float count = 8.0 * max(floor((row + 1.0) * 0.5), 1.0);
  float a = min(turn, 0.999999) * count + 0.5 * mod(row, 2.0);
  ivec2 id = ivec2(int(mod(floor(a), count)), int(row)) + 512;
  vec2 size = vec2(6.2831853 * away / count, COURSE);
  vec2 at = vec2(fract(a) * size.x, away - row * COURSE);
  vec2 side;
  float d = cellEdge(at, size, side);
  float soft = max(px, 0.012);
  float open_ = 1.0 - smoothstep(0.022, 0.022 + soft, d);
  float bevel = (1.0 - smoothstep(0.022, 0.11, d)) * (1.0 - open_);
  vec2 lean = along * side.x + out_ * side.y;
  Cast c;
  c.tone = 0.3 * (hash01(id, 331u) - 0.5) + 0.36 * fine.b + 0.24 * broad.a + 0.16 * bevel - 0.02;
  c.slope = (vec2(hash01(id, 332u), hash01(id, 333u)) - 0.5) * 0.24 + 0.3 * fine.rg - lean * bevel * 0.5;
  c.cavity = 1.0 - 0.64 * open_;
  // 넷째 줄은 홈을 판 굵은 테다
  if (mod(row, 4.0) == 2.0) {
    float groove = abs(at.y - 0.5 * COURSE);
    float cut = 1.0 - smoothstep(0.09, 0.09 + soft, abs(groove - 0.4));
    c.cavity *= 1.0 - 0.5 * cut;
    float tooth = step(0.5, fract(a * 4.0)) * (1.0 - smoothstep(0.24, 0.26 + soft, groove));
    c.tone += 0.24 * tooth - 0.06;
  }
  float oil = smoothstep(0.14, 0.32, blotch(p + 51.0, 8.0));
  c.wet = 0.5 * oil;
  c.tone -= 0.12 * oil;
  return c;
}

Ground delveGround(vec2 p, vec2 spot, float px, float edge, vec4 look, float shelter) {
  vec2 dx = dFdx(p);
  vec2 dy = dFdy(p);
  vec4 fine = grainAt(p / 1.6, dx / 1.6, dy / 1.6);
  vec4 broad = grainAt(p.yx / 6.7, dx.yx / 6.7, dy.yx / 6.7);
  // 재질의 경계는 문지방에서 들쭉날쭉하게 갈린다
  float torn = 0.3 * (valueNoise(p / 0.6, 341u) - 0.5);
  Cast c;
  vec3 stone;
  if (look.x + torn > 0.5) {
    c = sandFloor(p, fine, broad, px);
    stone = SAND_TONE;
  } else if (look.y + torn > 0.5) {
    c = brickFloor(p, fine, broad, px);
    stone = BRICK_TONE;
  } else if (look.z + torn > 0.5) {
    c = ringFloor(p, spot, fine, broad, px);
    stone = RING_TONE;
  } else {
    c = plateFloor(p, fine, broad, px);
    stone = PLATE_TONE;
  }
  // 튀어 굳은 쇳물 방울과, 벽 밑에 쌓인 그을음
  float spill = smoothstep(0.7, 0.78, valueNoise(p / 1.1, 342u) * 0.7 + valueNoise(p / 0.32, 343u) * 0.36);
  c.tone = mix(c.tone, -0.22 + 0.4 * fine.b, 0.75 * spill) - 0.26 * shelter;
  c.slope = mix(c.slope, 0.8 * fine.rg, spill);
  float y = clamp(0.108 * (1.0 + c.tone), 0.068, 0.135);
  // 벽 너머는 캄캄한 땅속이다
  float outer = smoothstep(0.1, 1.3, edge);
  y = mix(y, 0.012 * (1.0 + fine.b), outer);
  Ground g;
  g.albedo = mix(stone, RING_TONE, 0.6 * spill) * y;
  g.cavity = c.cavity;
  g.slope = c.slope;
  g.wet = c.wet * (1.0 - outer);
  return g;
}

// 다리 밑의 쇳물 못. 식은 딱지가 천천히 떠다니고 뜨거운 자리의 금만 속이 비친다. 깜박이지 않는다
vec3 delvePit(vec2 p, float y, float px, float share) {
  if (share <= 0.0) return vec3(0.0);
  float t = uBell.z;
  vec2 q = p + vec2(0.14 * t, -0.05 * t);
  vec2 bend = vec2(valueNoise(q / 1.3, 351u), valueNoise(q / 1.3, 352u)) - 0.5;
  vec2 crust = crustCells((q + 1.1 * bend) / vec2(2.7, 2.1), 353u);
  vec2 small = crustCells((q - 0.6 * bend) / vec2(0.9, 0.7), 356u);
  float soft = max(px * 0.5, 0.02);
  // 넓게 뜨겁고 식은 데가 있다. 식은 데의 금은 거의 닫혔다
  float hot = smoothstep(0.3, 0.85, 0.7 * valueNoise(p / 6.0 - 0.015 * t, 354u) + 0.4 * valueNoise(p / 2.1 + 0.02 * t, 357u));
  float wide = 0.015 + 0.13 * hot * hot;
  float crack = 1.0 - smoothstep(wide, wide + 0.16 + soft, crust.x);
  float hair = (1.0 - smoothstep(0.02, 0.1 + soft, small.x)) * hot * 0.6;
  float heat = max(crack * (0.35 + 0.65 * hot), hair * 0.7);
  // 금의 둘레는 달아서 검붉다
  float halo = (1.0 - smoothstep(0.0, 0.55, crust.x)) * hot;
  vec3 skin = vec3(0.03, 0.0055, 0.0015) * (0.25 + small.y) + vec3(0.11, 0.013, 0.002) * halo;
  vec3 core = mix(vec3(0.2, 0.024, 0.003), vec3(0.62, 0.15, 0.018), heat * heat);
  // 벼랑에는 못의 빛이 아래에서만 비친다
  float deep = smoothstep(-2.6, -3.45, y);
  vec3 wall = vec3(0.07, 0.011, 0.002) * smoothstep(-0.4, -3.4, y);
  return mix(wall, mix(skin, core, heat), deep);
}
#endif
