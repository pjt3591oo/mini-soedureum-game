// 찌끼벌과 식은 능선의 땅과 돌(02의 4.3절·4.4절, 04의 9.3절). 두 땅 모두 알베도 0.068~0.135를 지킨다.
// 벌은 굳다 갈라진 찌끼 껍질이라 사선의 금이 지고, 능선은 바람에 깎인 수평의 돌 층이다.
// 휘도가 1인 색. 벌은 쇳빛에 기름의 갈색이 배었고 능선은 서리가 앉아 조금 차다
const vec3 SLAG_TONE = vec3(1.17, 0.97, 0.79);
const vec3 RIDGE_TONE = vec3(0.98, 1.0, 1.04);
const vec3 SNOW_TONE = vec3(0.91, 1.0, 1.13);

// 가장 가까운 두 씨앗까지의 거리의 차와 그 칸의 난수. 금은 차가 0인 곳이다
vec2 crustCells(vec2 q, uint seed) {
  ivec2 home = ivec2(floor(q));
  vec2 f = q - vec2(home);
  float first = 9.0;
  float second = 9.0;
  float own = 0.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      ivec2 cell = home + ivec2(i, j);
      // 난수 하나를 셋으로 나누어 쓴다. 화소마다 아홉 칸을 보므로 섞는 일을 아낀다
      uint h = mixBits(uint(cell.x) * 0x9e3779b9u + mixBits(uint(cell.y) * 0x85ebca6bu + seed));
      vec2 at = vec2(i, j) + 0.12 + 0.76 * vec2(h & 2047u, (h >> 11) & 2047u) / 2048.0 - f;
      float d = dot(at, at);
      if (d < first) {
        second = first;
        first = d;
        own = float(h >> 22) / 1024.0;
      } else if (d < second) second = d;
    }
  }
  return vec2(sqrt(second) - sqrt(first), own);
}

#ifdef WILD
const float YARD_REACH = 32.0;

// 찌끼벌. `shore`는 수렁에 가까운 정도, `yard`는 솥지기 터의 가운데까지의 거리(m)다
void slagGround(inout Ground g, vec2 p, float px, float border, float edge, float share, float shore, float yard) {
  vec2 lean = vec2(0.94 * p.x + 0.34 * p.y, 0.94 * p.y - 0.34 * p.x);
  vec2 dx = dFdx(lean);
  vec2 dy = dFdy(lean);
  vec4 fine = grainAt(lean / 1.6, dx / 1.6, dy / 1.6);
  vec4 broad = grainAt(lean / vec2(9.0, 3.6), dx / vec2(9.0, 3.6), dy / vec2(9.0, 3.6));
  if (share <= 0.0) return;
  float drift = 0.65 * valueNoise(p / 2.9, 131u) + 0.35 * valueNoise(p / 0.8, 132u);
  // 이 식과 아래의 road를 바꾸면 terrain.frag에서 돌판을 건너뛰는 조건(0.87, 1.3 m)도 맞춘다. 능선도 같다
  float cover = smoothstep(0.42, 0.6, share + 0.5 * (drift - 0.5));
  // 길의 돌판은 찌끼가 흘러 덮다 만 만큼 드러난다
  float road = 1.0 - smoothstep(-1.1, 0.5, border + 1.5 * (drift - 0.5));
  float bare = road > 0.0 ? road * smoothstep(0.36, 0.56, valueNoise(p / 3.1 + 3.0, 133u)) : 0.0;

  vec2 bent = lean + 0.55 * (vec2(valueNoise(p / 1.4, 134u), valueNoise(p / 1.4, 135u)) - 0.5);
  vec2 big = crustCells(bent / vec2(3.9, 1.9), 136u);
  float soft = max(px * 0.6, 0.012);
  // 금은 벌어진 데와 아문 데가 있다. 아문 데서는 흘러내리다 굳은 주름이 대신 진다
  float torn = smoothstep(0.38, 0.66, 0.7 * valueNoise(p / 6.5, 148u) + 0.3 * valueNoise(p / 1.9, 149u));
  float wide = mix(-0.03, 0.055, torn);
  float gape = 1.0 - smoothstep(wide * 0.6, wide + soft, big.x);
  float ropes = (1.0 - smoothstep(0.25, 0.75, torn)) * (1.0 - smoothstep(0.03, 0.09, px));
  float flow = 0.0;
  float rope = 0.0;
  if (ropes > 0.0) {
    ropes *= smoothstep(0.35, 0.6, valueNoise(p / vec2(5.2, 3.1) + 21.0, 151u));
    flow = lean.y + 0.9 * valueNoise(p / 2.6, 150u) + 0.5 * big.y;
    rope = sin(flow * 17.0 + 2.0 * lean.x * valueNoise(p / 7.0, 152u));
  }
  // 잔금은 군데군데만 간다
  float often = smoothstep(0.45, 0.7, valueNoise(p / 4.3, 144u));
  vec2 small = often > 0.0 ? crustCells(bent / vec2(1.35, 0.8) + 7.0, 140u) : vec2(1.0, 0.5);
  float hair = often * (1.0 - smoothstep(0.02, 0.05 + 1.6 * soft, small.x)) * (1.0 - smoothstep(0.03, 0.08, px));
  // 식으며 말려 올라간 판의 가장자리는 닳아서 밝다
  float curl = torn * (1.0 - smoothstep(0.06, 0.24, big.x)) * (1.0 - gape);

  float tone = 0.42 * (big.y - 0.5) + 0.14 * (small.y - 0.5) * often + 0.42 * fine.b + 0.3 * broad.a + 0.24 * curl + 0.07 * ropes * rope;
  float y = clamp(0.1 * (1.0 + tone), 0.068, 0.135);
  vec2 slope = 0.4 * fine.rg + 0.55 * broad.rg + (vec2(big.y, fract(big.y * 7.3)) - 0.5) * 0.4 * torn;
  // 더 세우면 백열 아래에서 골판지처럼 줄이 선다
  slope += 0.2 * ropes * cos(flow * 17.0) * vec2(-0.34, 0.94);
  float cavity = 1.0 - 0.6 * gape - 0.36 * hair;

  // 솥지기의 터: 쇳물이 둥글게 번지다 굳은 테. 가운데에서 바깥으로 잦아진다
  float inYard = 1.0 - smoothstep(20.5, 23.5, yard);
  if (inYard > 0.0) {
    float wave = yard + 0.5 * (valueNoise(p / 2.2, 145u) - 0.5);
    float ring = abs(fract(wave / 5.2 + 0.18) - 0.5) * 5.2;
    float groove = inYard * (1.0 - smoothstep(0.1, 0.2 + soft, ring)) * smoothstep(2.0, 4.0, yard);
    y = clamp(y * (1.0 + 0.3 * inYard * (1.0 - smoothstep(0.2, 0.75, ring))), 0.068, 0.135);
    cavity *= 1.0 - 0.34 * groove;
  }

  // 막힌 땅은 어둡게 가라앉는다
  float outer = smoothstep(-0.2, 1.6, edge + 1.2 * (drift - 0.5));
  y = mix(y, 0.05 * (1.0 + 0.6 * fine.b + 0.5 * broad.b), outer);
  // 수렁의 굳은 테두리. 걷는 땅의 끝에서 밝은 딱지가 솟고, 넘어가면 젖은 검은 속이다
  float lip = 0.0;
  float slick = 0.0;
  if (shore > 0.01) {
    vec2 scab = crustCells(p / vec2(0.85, 0.62), 146u);
    float knob = scab.y;
    float seam = 1.0 - smoothstep(0.05, 0.12 + 1.2 * soft, scab.x);
    lip = smoothstep(0.2, 0.5, shore + 0.3 * (knob - 0.5)) * (1.0 - smoothstep(0.55, 1.25, edge + 0.7 * (knob - 0.5)));
    y = mix(y, 0.098 + 0.04 * knob + 0.04 * fine.b, 0.9 * lip);
    slope = mix(slope, 0.9 * (vec2(knob, fract(knob * 7.3)) - 0.5) + 0.5 * fine.rg, lip);
    cavity = mix(cavity, 1.0 - 0.6 * seam, lip);
    slick = smoothstep(0.85, 1.7, edge + 0.7 * (knob - 0.5)) * smoothstep(0.6, 0.95, shore);
    y *= 1.0 - 0.45 * slick;
  }

  float keep = cover * (1.0 - 0.8 * bare);
  g.albedo = mix(g.albedo, SLAG_TONE * y, keep);
  // 덮이지 않은 돌판에도 기름때가 뱄다
  g.albedo = mix(g.albedo, SLAG_TONE * dot(g.albedo, LUMA), 0.6 * cover * (1.0 - keep));
  g.cavity = mix(g.cavity, cavity, keep);
  g.slope = mix(g.slope, slope, keep);
  // 껍질의 등은 유리처럼 엷게 번들거린다. 기름 자리만큼 젖어 보이지 않게 낮춘다
  float glaze = 0.3 * smoothstep(0.35, 0.7, big.y + 0.6 * broad.a) * (1.0 - gape) * (1.0 - outer);
  g.wet = mix(g.wet, max(glaze * (1.0 - lip), 0.9 * slick), keep);
}

// 식은 능선. `gradient`는 땅이 오르는 기울기다
void ridgeGround(
  inout Ground g, vec3 world, vec2 gradient, float px, float border, float edge, float share, float yard
) {
  vec2 p = world.xz;
  // 바람은 화면의 오른쪽으로 분다. 층의 금도 그쪽으로 눕는다
  vec2 q = vec2(p.x + p.y, p.y - p.x) * 0.7071;
  vec2 dx = dFdx(q);
  vec2 dy = dFdy(q);
  vec4 fine = grainAt(q / 1.9, dx / 1.9, dy / 1.9);
  vec4 swept = grainAt(q / vec2(11.0, 2.2), dx / vec2(11.0, 2.2), dy / vec2(11.0, 2.2));
  float climb = abs(dFdx(world.y)) + abs(dFdy(world.y));
  if (share <= 0.0) return;
  float drift = 0.65 * valueNoise(p / 2.9, 151u) + 0.35 * valueNoise(p / 0.8, 152u);
  float cover = smoothstep(0.42, 0.6, share + 0.5 * (drift - 0.5));
  float road = 1.0 - smoothstep(-0.6, 0.3, border + 0.9 * (drift - 0.5));

  // 바람에 깎여 드러난 돌의 층. 등고선처럼 휘며 눕고, 턱은 군데군데 닳아 없어졌다. 턱 밑에는 그늘이 넓게 진다
  float bend = 2.1 * valueNoise(q / vec2(13.0, 7.0), 153u) + 0.5 * valueNoise(q / vec2(3.9, 2.4), 154u) +
    0.07 * valueNoise(q / vec2(0.7, 0.5), 156u);
  float at = q.y / 2.3 + bend;
  int layer = int(floor(at));
  float in_ = fract(at);
  float soft = max(px, 0.012) / 2.3;
  float whole = smoothstep(0.34, 0.6, valueNoise(vec2(q.x / 4.6 + 3.1 * float(layer & 7), float(layer) * 3.7), 155u));
  float ledge = whole * (1.0 - smoothstep(0.012, 0.03 + soft, in_));
  float under = whole * (1.0 - smoothstep(0.0, 0.2, in_)) * (1.0 - ledge);
  float worn = whole * smoothstep(0.86, 0.97, in_);
  // 층 안의 얇은 켜는 색으로만 갈린다
  float thin = hash01(ivec2(int(floor(at * 4.0 + 0.5 * valueNoise(q / vec2(2.2, 1.4), 157u))), 1), 158u) - 0.5;

  float tone = 0.3 * (hash01(ivec2(layer, 0), 158u) - 0.5) + 0.16 * thin + 0.26 * fine.b + 0.22 * swept.b + 0.3 * worn - 0.2 * under + 0.04;
  // 턱 밑에 밀려든 마른 먼지
  float dust = whole * smoothstep(0.5, 0.1, in_) * smoothstep(0.45, 0.7, valueNoise(q / vec2(5.0, 1.5), 159u));
  float y = clamp(0.112 * (1.0 + tone) + 0.02 * dust, 0.072, 0.135);
  float cavity = 1.0 - 0.62 * ledge - 0.22 * under;
  // 턱은 화면 위쪽(북동)에서 내려온다
  vec2 slope = 0.3 * fine.rg * (1.0 - 0.5 * dust) + 0.2 * swept.rg + 0.7 * (worn - 0.6 * ledge) * vec2(-0.7071, 0.7071);

  // 큰풀무의 터: 주둥이에서 남쪽으로 내뿜은 바람이 판 곧은 골
  float inYard = 1.0 - smoothstep(20.5, 23.5, yard);
  if (inYard > 0.0) {
    float flute = abs(fract((p.x + 0.7 * (valueNoise(vec2(p.x / 3.0, p.y / 9.0), 160u) - 0.5)) / 2.3) - 0.5) * 2.3;
    float groove = (1.0 - smoothstep(0.05, 0.14 + px, flute)) * smoothstep(0.35, 0.55, valueNoise(vec2(p.x, p.y / 6.0), 161u));
    cavity = mix(cavity, 1.0 - 0.42 * groove, inYard);
    y = mix(y, clamp(0.112 * (1.0 + 0.3 * fine.b + 0.3 * swept.b + 0.22 * (1.0 - smoothstep(0.14, 0.4, flute))), 0.074, 0.135), inYard);
    slope = mix(slope, 0.35 * fine.rg + 0.3 * swept.rg, inYard);
  }

  // 벼랑은 높이를 따라 눕는 얇은 켜다. 켜마다 윗선이 밝고 밑이 검다
  float steep = smoothstep(0.42, 0.72, length(gradient));
  if (steep > 0.0) {
    float rise = world.y / 0.42 + 0.7 * valueNoise(p / 3.4, 162u);
    float bed = fract(rise);
    float blur = max(climb, 0.01) / 0.42;
    float neck = 1.0 - smoothstep(0.12, 0.2 + blur, bed);
    float top = smoothstep(0.74, 0.92, bed);
    float shade = 0.62 + 0.4 * hash01(ivec2(int(floor(rise)), 3), 163u) + 0.4 * top + 0.4 * fine.b;
    y = mix(y, 0.078 * shade, steep);
    cavity = mix(cavity, 1.0 - 0.5 * neck, steep);
    slope = mix(slope, 0.5 * fine.rg, steep);
  }
  // 단을 오르는 비탈(기울기 0.14)에 새긴 돌계단. 표식이 땅에 붙어 그려지므로 소품을 얹지 않고 무늬로만 새긴다
  float tilt = length(gradient);
  float stair = smoothstep(0.122, 0.136, tilt) * (1.0 - smoothstep(0.17, 0.22, tilt)) * (1.0 - smoothstep(-2.0, -1.2, edge));
  if (stair > 0.0) {
    float tread = world.y / 0.13 + 0.12 * (valueNoise(p / 0.7, 164u) - 0.5);
    float into = fract(tread);
    float blur = max(climb, 0.004) / 0.13;
    float foot = smoothstep(0.8 - blur, 0.88, into);
    float nose = 1.0 - smoothstep(0.1, 0.2 + blur, into);
    float each = hash01(ivec2(int(floor(tread)), 5), 165u) - 0.5;
    y = mix(y, clamp(0.104 * (1.0 + 0.3 * each + 0.42 * nose + 0.3 * fine.b), 0.072, 0.135), stair);
    cavity = mix(cavity, 1.0 - 0.66 * foot, stair);
    slope = mix(slope, 0.4 * fine.rg - 0.6 * nose * gradient / max(tilt, 1e-3), stair);
  }
  float outer = smoothstep(0.0, 2.2, edge + 1.2 * (drift - 0.5)) * (1.0 - steep);
  y = mix(max(0.9 * y, 0.068), 0.066 * (1.0 + 0.5 * fine.b + 0.6 * swept.b), outer);

  // 바람에 쓸려 길게 누운 눈. 걷는 땅의 끝에 두껍게 몰리고, 길과 비탈과 큰풀무의 터에서는 밟히고 날려 얇다
  float heap = 0.62 * valueNoise(q / vec2(9.0, 2.6), 166u) + 0.38 * valueNoise(q / vec2(2.3, 1.0), 167u);
  float bank = smoothstep(-3.0, -0.5, edge) * (1.0 - smoothstep(0.6, 3.2, edge));
  float depth = heap + 0.17 * bank;
  float snow = smoothstep(0.53, 0.63, depth) * (1.0 - steep) * (1.0 - 0.75 * stair) * (1.0 - 0.75 * inYard);
  float crest = snow * (1.0 - smoothstep(0.63, 0.72, depth));
  float fresh = mix(clamp(0.127 * (1.0 + 0.1 * swept.b + 0.1 * crest), 0.11, 0.135), 0.088 * (1.0 + 0.3 * swept.b), outer);
  y = mix(y, fresh, snow);
  cavity = mix(cavity, 1.0, 0.85 * snow);
  slope = mix(slope, 0.16 * swept.rg + 0.3 * crest * vec2(-0.7071, 0.7071), 0.85 * snow);

  float keep = cover * (1.0 - 0.85 * road * (1.0 - max(steep, stair)));
  g.albedo = mix(g.albedo, mix(RIDGE_TONE, SNOW_TONE, snow) * y, keep);
  g.albedo = mix(g.albedo, RIDGE_TONE * dot(g.albedo, LUMA), 0.85 * cover * (1.0 - keep));
  g.cavity = mix(g.cavity, cavity, keep);
  g.slope = mix(g.slope, slope, keep);
  g.wet *= 1.0 - cover;
}
#endif

// 소품에 밴 지역의 때. `land`는 worldProps.ts가 준 값에서 1을 뺀 것이다: 1~2가 벌, 2~3이 능선이다.
// 벌의 돌은 기름때가 아래부터 배고, 능선의 돌은 바랬고 높이를 따라 켜가 진다
vec3 farStain(vec3 albedo, vec3 world, vec3 n, float above, float land) {
  float y = dot(albedo, LUMA);
  float blot = valueNoise(world.xz / 0.7 + world.y * 0.9, 171u);
  if (land < 2.0) {
    float much = clamp(land - 1.0, 0.0, 1.0);
    float soak = 1.0 - smoothstep(0.1, 1.5, above + 1.1 * (blot - 0.5));
    vec3 stained = SLAG_TONE * y * mix(0.94, 0.6, soak);
    return mix(albedo, stained, 0.8 * much);
  }
  float much = clamp(land - 2.0, 0.0, 1.0);
  float bed = fract(world.y / 0.34 + 0.5 * valueNoise(world.xz / 1.9, 172u));
  float lines = (1.0 - smoothstep(0.6, 0.85, abs(n.y))) * (1.0 - smoothstep(0.08, 0.2, bed));
  vec3 bleached = mix(vec3(y), RIDGE_TONE * y, 0.6) * (1.1 + 0.25 * (blot - 0.5)) * (1.0 - 0.3 * lines);
  // 위를 보는 면에 앉은 눈. 발치의 낮은 것에는 앉지 않는다
  float dusted = smoothstep(0.72, 0.92, n.y) * smoothstep(0.35, 0.8, above) * smoothstep(0.3, 0.55, blot);
  bleached = mix(bleached, SNOW_TONE * 0.2, 0.6 * dusted);
  return mix(albedo, bleached, 0.9 * much);
}
