// 직업의 고유 스킬과 새 약공격의 바닥 자국(vfx/jobMarks.ts). 채운 면, 각진 테두리, 청록은 적의 예고라 쓰지 않는다.
uniform vec3 uHot[3];
uniform vec3 uSheen;
uniform vec3 uPale;
// 휘두름의 자국이 쓰는 빛. 흑열, 적열, 황열, 식은 날. 벼림빛을 입으면 바뀐다(vfx/glowEdge.ts)
uniform vec3 uEdge[4];
uniform vec3 uRust;
in vec2 vQ;
// 흐른 비율 0~1(남아 도는 것은 산 시간의 비율), 켜진 정도, 달군 정도, 지금(초)
flat in vec4 vLook;
// 반경이나 길이, 반각이나 반폭, 씨앗, 갈래
flat in vec4 vSize;
flat in float vKind;
layout(location = 0) out vec4 outColor;

const vec3 SOOT = vec3(0.007, 0.006, 0.006);
const vec3 DUST = vec3(0.05, 0.047, 0.042);
const float TAU = 6.2831853;

void lay(inout vec4 c, vec3 color, float alpha) {
  alpha = clamp(alpha, 0.0, 1.0);
  c = vec4(max(color, 0.0) * alpha, alpha) + c * (1.0 - alpha);
}
float bell(float x, float w) {
  float t = clamp(1.0 - abs(x) / w, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
float within(float turn, float half_) {
  return max(1.0 - smoothstep(half_ - 0.2, half_ + 0.02, abs(turn)), step(3.1, half_));
}
// 꺾이며 가늘어지는 금 여럿. 끝으로 갈수록 드물다
float cracks(vec2 p, float reach, float seed, float count) {
  float r = length(p);
  float a = atan(p.y, p.x) / TAU + 0.5;
  a += 0.16 * (valueNoise(p * (2.6 / max(reach, 1.0)) + seed, 91u) - 0.5);
  float cell = a * count;
  float id = floor(cell);
  float far = reach * (0.5 + 0.5 * hash01(ivec2(int(id), int(seed)), 92u));
  float off = 0.3 * (hash01(ivec2(int(id), int(seed)), 93u) - 0.5);
  float arc = abs(fract(cell) - 0.5 - off) * TAU * r / count;
  float wide = 0.02 + 0.13 * (1.0 - r / far);
  return (1.0 - smoothstep(0.4 * wide, wide + 0.03, arc)) * (1.0 - smoothstep(0.75 * far, far, r));
}
vec3 fire(float h) {
  return mix(mix(uHot[0], uHot[1], smoothstep(0.0, 0.4, h)), uHot[2], smoothstep(0.45, 1.0, h));
}

void main() {
  float age = vLook.x;
  float show = vLook.y;
  float heat = vLook.z;
  float now = vLook.w;
  float R = vSize.x;
  float seed = vSize.z;
  int branch = int(vSize.w + 0.5);
  int kind = int(vKind + 0.5);
  float r = length(vQ);
  float turn = atan(vQ.y, vQ.x);
  float rough = valueNoise(vQ * 2.7 + seed, 71u);
  float fine = valueNoise(vQ * 8.0 + seed, 72u);
  float live = smoothstep(0.0, 0.1, age) * (1.0 - smoothstep(0.45, 1.0, age));
  vec4 c = vec4(0.0);

  if (kind == 0) {
    // 뛰어 내리치기. 우묵하게 꺼진 가운데와 솟은 둘레, 멀리 뻗은 금
    float out_ = 1.0 - pow(1.0 - min(age * 4.0, 1.0), 3.0);
    float rim = 0.48 * R;
    if (branch == 3) {
      // 다시 울림의 둘째. 땅은 이미 갈라졌다. 고른 고리 셋만 번진다
      float waves = 0.0;
      for (int i = 0; i < 3; i++) waves += bell(r - R * (1.0 - pow(1.0 - min(age * 1.7, 1.0), 2.0)) + 0.62 * float(i), 0.24) * (1.0 - 0.25 * float(i));
      lay(c, DUST, 0.6 * waves * live * rough);
      lay(c, uPale * 0.9, 0.75 * waves * live * (0.5 + 0.5 * fine));
      lay(c, uHot[1], heat * 0.5 * waves * live * fine);
    } else {
      lay(c, SOOT, 0.72 * (1.0 - smoothstep(0.5 * rim, 1.25 * rim, r + 0.7 * (rough - 0.5))) * live);
      lay(c, DUST * 1.5, 0.85 * bell(r - rim + 0.5 * (rough - 0.5), 0.55) * live * (0.4 + 0.6 * fine));
      float split = cracks(vQ, R * out_, seed, branch == 1 ? 17.0 : 11.0);
      lay(c, SOOT, 0.95 * split * live);
      lay(c, fire(0.75 - r / R), heat * 0.9 * cracks(vQ, 0.8 * R * out_, seed, branch == 1 ? 17.0 : 11.0) * live * smoothstep(0.25, 0.7, fine));
      float edge = bell(r - R * out_, 0.32) * (1.0 - smoothstep(0.2, 0.6, age));
      lay(c, mix(uPale * 0.85, fire(0.7), 0.75 * heat), 0.7 * edge * (0.4 + 0.6 * fine));
      if (branch == 1) {
        // 넓은 자리. 바깥에 솟은 흙이 한 겹 더 있다
        float outer = bell(r - 0.8 * R + 0.5 * (rough - 0.5), 0.4);
        lay(c, DUST * 1.3, 0.8 * outer * live * (0.4 + 0.6 * fine));
        lay(c, uPale * 0.4, 0.4 * bell(r - 0.86 * R + 0.5 * (rough - 0.5), 0.13) * live * fine);
      }
    }
  } else if (kind == 1) {
    // 김 터뜨리기. 땅의 물기가 밀려 나간 자리
    float at = R * (1.0 - pow(1.0 - min(age * 2.4, 1.0), 2.4));
    float bed = 1.0 - smoothstep(at - 1.0, at, r + 0.5 * (rough - 0.5));
    float streak = smoothstep(0.45, 0.9, valueNoise(vec2(turn * 11.0, 0.7 * r - 5.0 * age) + seed, 74u));
    lay(c, SOOT * 1.3, 0.4 * bed * live * rough);
    lay(c, uPale * 0.75, 0.45 * streak * bed * smoothstep(0.6, 2.0, r) * live);
    float lip = bell(r - at, 0.5) * (1.0 - smoothstep(0.3, 0.6, age));
    lay(c, uPale, 0.65 * lip * (0.4 + 0.6 * fine));
    lay(c, fire(0.62), heat * 0.75 * (bell(r - at + 0.6 * rough, 0.4) * (0.15 + 0.85 * fine) * (1.0 - smoothstep(0.3, 0.6, age)) + 0.6 * streak * bed * live * smoothstep(0.35 * R, 0.9 * R, r)));
    if (branch == 1) {
      // 더운 김. 안쪽으로 온기가 되돌아온다
      float back = bell(r - R * mix(0.8, 0.12, smoothstep(0.1, 0.8, age)), 0.45) + 0.7 * bell(r - R * mix(1.0, 0.3, smoothstep(0.1, 0.9, age)), 0.3);
      lay(c, uHot[1] * 0.8 + uHot[2] * 0.1, 0.7 * back * live * (0.35 + 0.65 * fine));
    } else if (branch == 2) {
      // 젖은 김. 젖은 땅이 번들거리고 금이 앉는다
      float pool = smoothstep(0.5, 0.62, valueNoise(vQ * 1.1 + seed, 75u)) * bed;
      lay(c, SOOT, 0.75 * pool * live);
      // 웅덩이의 가장자리와 비스듬한 결만 번들거린다
      float wave = valueNoise(vec2(1.5 * vQ.x + 1.5 * vQ.y, 0.5 * (vQ.x - vQ.y)) + seed, 96u);
      float glint = bell(pool - 0.45, 0.3) + 0.8 * bell(wave - 0.55, 0.09) * pool;
      lay(c, uSheen * 0.42, 0.6 * glint * bed * live);
      lay(c, SOOT, 0.9 * cracks(vQ, 0.75 * R, seed, 9.0) * live);
      lay(c, uSheen * 0.5, 0.45 * bell(r - at + 0.5 * rough, 0.35) * live * smoothstep(0.3, 0.7, rough));
    }
  } else if (kind == 2) {
    // 온 불 벼림. 발밑에 노의 바닥이 열린다. 둘레의 결이 안으로 빨려 든다
    float beat = 0.8 + 0.2 * cos(now * 7.0);
    float coal = smoothstep(0.42, 0.75, valueNoise(vQ * 3.4 + vec2(0.0, 0.1 * now) + seed, 76u));
    float bed = 1.0 - smoothstep(0.55 * R, 0.95 * R, r + 0.5 * (rough - 0.5));
    lay(c, SOOT, 0.66 * bed);
    lay(c, fire(0.35 + 0.4 * coal * beat), 0.75 * coal * bed * smoothstep(0.2, 0.6, r));
    float draw = smoothstep(0.55, 0.9, valueNoise(vec2(turn * 8.0, 1.6 * r + 3.0 * now), 77u));
    lay(c, uHot[1] * 0.9, 0.7 * draw * bell(r - 0.86 * R, 0.5));
    if (branch == 1) {
      // 긴 불. 바깥에 천천히 도는 불씨의 테가 한 겹 더 있다
      float bead = bell(fract(turn / TAU * 14.0 + 0.25 * now) - 0.5, 0.3);
      lay(c, fire(0.7), 0.85 * bead * bell(r - 0.97 * R, 0.16));
    } else if (branch == 2) {
      // 울리는 메. 쇠의 떨림이 고리로 되풀이해 나간다
      float go = fract(now * 0.9);
      lay(c, uPale, 0.7 * bell(r - R * mix(0.35, 1.05, go), 0.13) * (1.0 - go) * (0.5 + 0.5 * fine));
      go = fract(go + 0.5);
      lay(c, uPale, 0.7 * bell(r - R * mix(0.35, 1.05, go), 0.13) * (1.0 - go) * (0.5 + 0.5 * fine));
    }
  } else if (kind == 3 || kind == 21) {
    // 불담의 밑. 숯이 된 띠와 그 틈의 불. 두르는 담은 고리다
    float across = kind == 3 ? r - R : vQ.y;
    float along = kind == 3 ? 1.0 : smoothstep(-0.35, 0.3, vQ.x) * (1.0 - smoothstep(R - 0.3, R + 0.35, vQ.x));
    float wide = kind == 3 ? 0.8 : vSize.y;
    float bent = across + 0.45 * (rough - 0.5);
    float bed = (1.0 - smoothstep(0.75 * wide, 1.15 * wide, abs(bent))) * along;
    lay(c, uHot[0] * 0.6, 0.45 * bell(across, 1.9 * wide) * along);
    lay(c, SOOT, 0.85 * bed);
    float seam = abs(valueNoise(vQ * 2.6 + seed, 78u) - 0.5) + 0.4 * abs(valueNoise(vQ * 6.0 + seed, 79u) - 0.5);
    float glow = (1.0 - smoothstep(0.05, 0.2, seam)) * bed * (0.7 + 0.3 * sin(now * 5.0 + 9.0 * rough));
    lay(c, fire(0.45 + 0.4 * heat), 0.9 * glow);
  } else if (kind == 4) {
    // 불비가 떨어지는 자리. 테두리 없이 재가 앉고 불티의 그림자가 떠다닌다. 청록의 예고와 달리 가장자리가 흩어진다
    float inside = 1.0 - smoothstep(0.72 * R, 1.04 * R, r + 0.9 * (rough - 0.5));
    lay(c, SOOT, 0.5 * inside * (0.5 + 0.5 * rough));
    float speck = smoothstep(0.74, 0.88, valueNoise(vQ * 4.2 + vec2(0.5 * now, -0.8 * now) + seed, 80u));
    lay(c, fire(0.5), 0.85 * speck * inside);
    float spin = turn + (branch == 2 ? 1.5 * r - 2.6 * now : 0.5 * now);
    float tail = smoothstep(0.5, 0.85, valueNoise(vec2(spin * 3.5, 0.9 * r), 81u));
    lay(c, uHot[1] * 0.75, (branch == 2 ? 0.75 : 0.5) * tail * bell(r - 0.86 * R, branch == 2 ? 1.2 : 0.6));
    if (branch == 1) {
      // 긴 비. 재의 결이 한 겹 더 겹쳐 앉는다
      float drift = smoothstep(0.35, 0.95, valueNoise(vQ * vec2(0.9, 2.2) + vec2(0.7 * now, 0.0), 82u));
      lay(c, uPale * 0.3, 0.32 * drift * inside);
    }
  } else if (kind == 5) {
    // 불비 하나, 불덩이의 터짐. 바깥으로 뿌린 그을음과 식는 쇳물
    float arm = 0.62 + 0.42 * valueNoise(vec2(turn * 2.8, seed), 83u);
    float reach = R * arm * (1.0 - pow(1.0 - min(age * 6.0, 1.0), 2.0));
    float splat = 1.0 - smoothstep(0.6 * reach, reach, r);
    lay(c, SOOT, 0.8 * splat * live * (0.6 + 0.4 * fine));
    float cool = 1.0 - smoothstep(0.05, 0.75, age);
    float ray = smoothstep(0.35, 0.85, valueNoise(vec2(turn * 7.0, 0.9 * r - 6.0 * age) + seed, 84u));
    lay(c, fire(0.2 + 0.75 * cool), 0.85 * ray * splat * smoothstep(0.1, 0.5, r / R) * smoothstep(0.0, 0.08, age) * cool);
    float front = R * (1.0 - pow(1.0 - min(age * 4.5, 1.0), 2.5));
    lay(c, fire(0.55 + 0.3 * heat), 0.8 * bell(r - front + 0.3 * (rough - 0.5), 0.3) * (1.0 - smoothstep(0.12, 0.42, age)));
    if (branch == 2) lay(c, fire(0.9), 0.9 * cracks(vQ, 0.9 * R, seed, 7.0) * live * cool);
  } else if (kind == 6) {
    // 사슬 돌리기. 추가 도는 자리가 패고 고리마다 긁은 결이 돈다
    float inside = 1.0 - smoothstep(R - 0.35, R + 0.05, r);
    float spin = turn + 9.5 * now;
    float comb = valueNoise(vec2(spin * 2.2, r * 7.0), 85u);
    lay(c, SOOT, 0.38 * inside * smoothstep(0.9, 2.0, r) * rough);
    lay(c, DUST * 1.2, 0.5 * smoothstep(0.5, 0.85, comb) * inside * smoothstep(1.0, 2.6, r));
    float rut = bell(r - 0.92 * R + 0.12 * (rough - 0.5), 0.3);
    lay(c, SOOT, 0.8 * rut);
    // 추의 뒤로 끌리는 밝은 긁힘
    // 몸이 돌리는 추(actors/rigs/chainer.ts)와 같은 빠르기다. 15틱에 한 바퀴이고 각이 줄어드는 쪽으로 돈다
    float lag = fract(1.0 - turn / TAU - 4.0 * now);
    float trail = pow(lag, 2.5);
    lay(c, mix(uPale, uHot[1] * 1.2, heat), 0.85 * trail * bell(r - 0.92 * R, 0.17) * (0.5 + 0.5 * fine));
    if (branch == 1) {
      // 오래 돌리기. 안쪽 고리에도 긁힘이 맞은편에서 돈다
      float other = pow(fract(lag + 0.5), 2.5);
      lay(c, mix(uPale, uHot[1] * 1.2, heat) * 0.8, 0.8 * other * bell(r - 0.64 * R, 0.15) * (0.5 + 0.5 * fine));
    } else if (branch == 2) {
      // 감아 돌리기. 나선의 결이 안으로 감긴다
      float arm = bell(fract(3.0 * turn / TAU + 0.42 * r + 1.6 * now) - 0.5, 0.2);
      lay(c, uPale * 0.75, 0.7 * arm * inside * smoothstep(0.8, 1.6, r) * (0.4 + 0.6 * fine));
    }
  } else if (kind == 7) {
    // 쇠그물. 마름모의 코가 땅에 붙고 둘레에 추가 박힌다
    float drop = 1.0 - pow(1.0 - clamp(age * 12.0, 0.0, 1.0), 3.0);
    float at = R * drop;
    float inside = 1.0 - smoothstep(at - 0.12, at + 0.05, r);
    float sag = 0.16 * (valueNoise(vQ * 0.9 + seed, 86u) - 0.5);
    vec2 g = vec2(vQ.x + vQ.y, vQ.x - vQ.y) * 0.72 + sag * 3.0;
    vec2 cell = abs(fract(g) - 0.5);
    float line = 0.5 - max(cell.x, cell.y);
    float wide = branch == 1 ? 0.085 : 0.052;
    float cord = 1.0 - smoothstep(wide, wide + 0.035, line);
    float twist = 0.6 + 0.4 * sin((g.x + g.y) * 34.0);
    lay(c, SOOT, 0.4 * inside);
    lay(c, SOOT, 0.9 * (1.0 - smoothstep(wide + 0.02, wide + 0.12, line)) * inside);
    lay(c, mix(uPale * 0.75, uRust * 1.6, 0.4 * rough) * twist, 0.95 * cord * inside);
    if (branch == 1) lay(c, uPale * 1.1, 0.9 * bell(line - 0.04, 0.03) * inside);
    float knot = length(0.5 - cell);
    float hot = heat;
    if (branch == 2) {
      // 터지는 그물. 끝이 다가올수록 코의 매듭이 달아오른다
      hot = max(heat, 0.25 + 0.75 * age);
      lay(c, fire(0.3 + 0.7 * age), hot * (1.0 - smoothstep(0.05, 0.1 + 0.14 * age, knot)) * inside);
    } else lay(c, uHot[1], hot * 0.8 * (1.0 - smoothstep(0.05, 0.13, knot)) * inside);
    float peg = turn / TAU * 14.0;
    float weight = length(vec2((fract(peg) - 0.5) * TAU * R / 14.0, r - at));
    lay(c, SOOT, 0.95 * (1.0 - smoothstep(0.2, 0.28, weight)));
    lay(c, uPale * 0.8, 0.9 * (1.0 - smoothstep(0.07, 0.17, weight - 0.02)));
    lay(c, SOOT, 0.8 * bell(r - at, 0.1));
  } else if (kind == 8) {
    // 추 끌기. 땅을 긁은 골이 바깥에서 안으로 온다
    float sweep = within(turn, vSize.y);
    float shown = smoothstep(R * (1.0 - 2.4 * age) - 1.0, R * (1.0 - 2.4 * age) + 0.4, r);
    float bed = smoothstep(1.4, 2.6, r) * (1.0 - smoothstep(0.86 * R, R, r + 0.6 * rough));
    float count = 26.0;
    float lane = abs(fract(turn / TAU * count) - 0.5) * TAU * r / count;
    float keep = step(0.35, hash01(ivec2(int(floor(turn / TAU * count)), int(seed)), 87u));
    float groove = bell(lane, 0.2) * keep;
    lay(c, SOOT, 0.8 * groove * sweep * shown * bed * live);
    lay(c, DUST * 1.5, 0.7 * bell(lane - 0.27, 0.15) * keep * sweep * shown * bed * live);
    lay(c, mix(uPale * 0.7, uHot[1], heat), 0.7 * bell(lane, 0.06) * keep * sweep * shown * bed * live * fine);
    // 끌려온 것이 멎는 자리
    lay(c, DUST * 1.4, 0.8 * bell(r - 2.5 + 0.4 * (rough - 0.5), 0.5) * sweep * live * smoothstep(0.1, 0.3, age));
  } else if (kind == 9) {
    // 추가 땅을 친 자리. 우묵한 구멍과 짧은 금, 밀려난 흙의 테
    float pit = 1.0 - smoothstep(0.24 * R, 0.4 * R, r);
    float out_ = R * (1.0 - pow(1.0 - min(age * 4.0, 1.0), 3.0));
    lay(c, DUST * 1.6, 0.85 * bell(r - 0.5 * R + 0.2 * (rough - 0.5), 0.24 * R) * live * (0.4 + 0.6 * fine));
    lay(c, SOOT, 0.95 * cracks(vQ, R, seed, 8.0) * live);
    lay(c, SOOT, 0.92 * pit * live);
    lay(c, uPale * 0.85, 0.7 * bell(r - out_, 0.16) * (1.0 - smoothstep(0.2, 0.6, age)) * (0.4 + 0.6 * fine));
    lay(c, fire(0.6), heat * 0.9 * (1.0 - smoothstep(0.05 * R, 0.28 * R, r)) * live * fine);
  } else if (kind == 10) {
    // 사슬이 휩쓴 호. 고리마다 튄 긁힘이 두 겹으로 끊어져 있다
    float half_ = vSize.y;
    float sweep = within(turn, half_);
    float way = branch == 2 ? 1.0 : -1.0;
    float order = 0.5 + 0.5 * way * turn / max(half_, 0.1);
    float shown = smoothstep(0.0, 0.25, age * 2.2 - order);
    float fall = 1.0 - smoothstep(0.45, 1.0, age);
    float link = bell(fract(turn * R * 0.36) - 0.5, 0.36);
    float rut = bell(r - 0.94 * R + 0.1 * (rough - 0.5), 0.3);
    lay(c, SOOT, 0.32 * smoothstep(0.4 * R, 0.9 * R, r) * (1.0 - smoothstep(0.92 * R, R, r)) * sweep * shown * fall * rough);
    lay(c, SOOT, 0.8 * rut * sweep * shown * fall);
    lay(c, DUST * 1.6, 0.8 * bell(r - 1.0 * R, 0.24) * sweep * shown * fall * rough);
    lay(c, mix(uEdge[3], uEdge[1] * 1.2, heat), 0.75 * link * bell(r - 0.94 * R, 0.1) * sweep * shown * fall);
    lay(c, uEdge[3] * 0.6, 0.4 * link * bell(r - 0.72 * R, 0.07) * sweep * shown * fall);
  } else if (kind == 11) {
    // 끌날 약공격. 가는 칼금 둘이 엇갈려 지난다
    float half_ = vSize.y;
    float way = branch == 2 ? 1.0 : -1.0;
    float order = 0.5 + 0.5 * way * turn / max(half_, 0.1);
    float shown = smoothstep(0.0, 0.2, age * 2.6 - order);
    float fall = 1.0 - smoothstep(0.35, 1.0, age);
    float sweep = within(turn, half_) * shown * fall;
    float first = bell(r - R * (0.93 - 0.14 * order), 0.075);
    float second = bell(r - R * (0.62 + 0.2 * order), 0.06);
    lay(c, SOOT, 0.7 * max(bell(r - R * (0.93 - 0.14 * order), 0.2), bell(r - R * (0.62 + 0.2 * order), 0.17)) * sweep);
    lay(c, mix(uEdge[3] * 1.2, uEdge[2], heat), 0.9 * max(first, 0.85 * second) * sweep);
  } else if (kind == 12) {
    // 끌날 뿌리기. 날마다 땅을 스친 가는 줄
    float half_ = vSize.y;
    bool ring = half_ > 3.1;
    float count = 12.0;
    float spoke = ring ? turn / TAU * count : (turn / (2.0 * half_) + 0.5) * (count - 1.0) + 0.5;
    float lane = abs(fract(ring ? spoke + 0.5 : spoke) - 0.5) * (ring ? TAU / count : 2.0 * half_ / (count - 1.0)) * r;
    float sweep = ring ? 1.0 : step(abs(turn), half_ + 0.04);
    float at = R * min(age * 3.0, 1.0);
    float along = smoothstep(0.9, 1.6, r) * (1.0 - smoothstep(at - 0.6, at, r));
    lay(c, SOOT, 0.75 * bell(lane, 0.14) * along * sweep * live);
    lay(c, mix(uPale, uHot[2], heat), 0.75 * bell(lane, 0.05) * along * sweep * live * (0.4 + 0.6 * fine));
    if (branch == 2) {
      // 돌아오는 날. 끝에서 휘어 감긴 고리가 되돌아온다
      float back = R * (1.0 - smoothstep(0.35, 0.95, age));
      lay(c, uPale * 0.95, 0.75 * bell(r - back, 0.16) * smoothstep(0.3, 0.4, age) * (1.0 - smoothstep(0.85, 1.0, age)) * bell(lane, 0.5));
    }
  } else if (kind == 13) {
    // 열두 번 벼림의 자리. 가는 칼금이 서로 다른 쪽으로 엇갈려 쌓인다
    float inside = 1.0 - smoothstep(0.8 * R, R, r);
    float cut = 0.0;
    int most = branch == 1 ? 11 : 7;
    for (int i = 0; i < most; i++) {
      float a = TAU * hash01(ivec2(i, int(seed)), 88u);
      float off = R * 1.3 * (hash01(ivec2(i, int(seed)), 89u) - 0.5);
      float d = vQ.x * cos(a) + vQ.y * sin(a) - off;
      float s = -vQ.x * sin(a) + vQ.y * cos(a);
      cut = max(cut, bell(d, 0.055) * bell(s - 0.25 * off, 0.75 * R) * step(float(i) / float(most), age * 1.15));
    }
    lay(c, SOOT, 0.25 * inside * rough);
    lay(c, mix(uPale * 0.9, uHot[2] * 0.9, heat), 0.75 * cut * inside);
  } else if (kind == 14) {
    // 마지막 벼림. 한 점에서 열두 쪽으로 벌어진 칼금
    float out_ = 1.0 - pow(1.0 - min(age * 5.0, 1.0), 3.0);
    float cell = turn / TAU * 12.0;
    float id = floor(cell);
    float far = R * out_ * (0.7 + 0.3 * hash01(ivec2(int(id), int(seed)), 90u));
    float arc = abs(fract(cell) - 0.5) * TAU * r / 12.0;
    float blade = 1.0 - smoothstep(0.0, 0.03 + 0.24 * (r / R) * (1.0 - r / max(far, 0.1)), arc);
    blade *= 1.0 - smoothstep(0.9 * far, far, r);
    lay(c, SOOT, 0.7 * (1.0 - smoothstep(0.5 * R, 0.95 * R, r + rough)) * live);
    lay(c, mix(uPale * 1.35, uHot[2], heat), 0.95 * blade * live);
    lay(c, uPale, 0.7 * bell(r - R * out_, 0.2) * (1.0 - smoothstep(0.2, 0.5, age)) * fine);
  } else if (kind == 15) {
    // 사슬꾼의 강공격과 터지는 그물. 무거운 고리가 두 번 밀려 나간다
    float at = R * (1.0 - pow(1.0 - min(age * 2.6, 1.0), 2.4));
    float wobble = 0.25 * (rough - 0.5);
    lay(c, SOOT, 0.7 * (1.0 - smoothstep(0.3 * R, 0.7 * R, r + rough)) * live);
    lay(c, SOOT, 0.95 * cracks(vQ, 0.85 * R, seed, 12.0) * live);
    lay(c, DUST * 1.5, 0.8 * bell(r - at + wobble, 0.6) * live * rough);
    lay(c, mix(uPale * 0.95, fire(0.7), 0.75 * heat), 0.8 * (bell(r - at + wobble, 0.24) + 0.6 * bell(r - 0.66 * at + wobble, 0.18)) * live * (0.45 + 0.55 * fine));
    lay(c, fire(0.75), heat * 0.9 * cracks(vQ, 0.7 * R, seed, 12.0) * live);
  } else if (kind == 16) {
    // 울리는 메의 충격. 앞으로 겹겹이 나가는 활
    float half_ = vSize.y;
    float sweep = within(turn, half_);
    float at = R * (1.0 - pow(1.0 - min(age * 2.2, 1.0), 1.8));
    float bow = bell(r - at, 0.3) + 0.7 * bell(r - at + 0.8, 0.22) + 0.45 * bell(r - at + 1.5, 0.18);
    lay(c, SOOT, 0.5 * sweep * smoothstep(0.5, 1.2, r) * (1.0 - smoothstep(at - 0.3, at, r)) * live * rough);
    lay(c, mix(uPale, uHot[2], 0.45), 0.85 * bow * sweep * live * (0.45 + 0.55 * fine));
  } else if (kind == 20) {
    // 불줄기가 훑은 띠. 데워진 바닥이 앞에서부터 식는다
    float t = vQ.x / R;
    float along = smoothstep(0.5, 1.5, vQ.x) * (1.0 - smoothstep(R - 0.5, R + 0.1, vQ.x + 0.5 * (rough - 0.5)));
    float wide = vSize.y * mix(0.45, 1.0, smoothstep(0.0, 0.35, t));
    float band = 1.0 - smoothstep(0.7 * wide, wide, abs(vQ.y) + 0.25 * (rough - 0.5));
    float shown = smoothstep(0.0, 0.25, age * 3.5 - 0.6 * t);
    lay(c, SOOT, 0.55 * band * along * shown * (1.0 - smoothstep(0.4, 1.0, age)));
    float streak = smoothstep(0.45, 0.85, valueNoise(vec2(vQ.x * 0.9 - 7.0 * age, vQ.y * 5.0) + seed, 94u));
    float cool = 1.0 - smoothstep(0.1, 0.6, age);
    lay(c, fire(0.25 + 0.5 * heat), 0.75 * streak * band * along * shown * cool);
  } else if (kind == 22) {
    // 베어 지난 자국. 곧은 금 하나와 양옆으로 갈린 먼지
    float t = clamp(vQ.x / R, 0.0, 1.0);
    float along = smoothstep(-0.2, 0.6, vQ.x) * (1.0 - smoothstep(R - 0.5, R + 0.4, vQ.x));
    float shown = smoothstep(0.0, 0.1, age * 5.0 - 0.5 * t);
    float slim = sin(3.14159 * clamp(t, 0.02, 0.98));
    float stay = branch == 2 ? smoothstep(0.0, 0.06, age) * (1.0 - smoothstep(0.8, 1.0, age)) : live;
    lay(c, SOOT, 0.75 * bell(vQ.y, 0.5 * vSize.y) * along * shown * stay);
    lay(c, DUST * 1.6, 0.7 * bell(abs(vQ.y) - 0.6 * vSize.y - 0.5 * age, 0.35) * along * shown * live * rough);
    lay(c, mix(uPale * 1.3, uHot[2], heat), 0.95 * bell(vQ.y, 0.04 + 0.1 * slim) * along * shown * stay);
    if (branch == 1) {
      // 되벼림. 끝에서 날을 되돌려 두 겹으로 감긴 갈고리
      vec2 tip = vQ - vec2(R - 0.4, 0.0);
      float away = length(tip);
      float at = atan(tip.y, tip.x);
      float open_ = 1.0 - smoothstep(1.6, 2.5, abs(at));
      float curl = bell(away - 1.35 + 0.18 * at, 0.13) + 0.6 * bell(away - 1.75 + 0.18 * at, 0.09);
      lay(c, SOOT, 0.6 * bell(away - 1.5 + 0.18 * at, 0.5) * open_ * stay);
      lay(c, mix(uPale * 1.35, uHot[2], heat), 0.95 * curl * open_ * stay * smoothstep(0.02, 0.14, age));
    } else if (branch == 2) {
      // 남은 날. 띠의 양 끝선이 떨며 다음 베임을 기다린다
      float wait = bell(abs(vQ.y) - 0.85 * vSize.y, 0.07) * smoothstep(0.3, 0.7, valueNoise(vec2(vQ.x * 5.0 - 9.0 * now, 3.0), 95u));
      lay(c, mix(uPale, uHot[1], 0.4 + 0.6 * age), 0.85 * wait * along * stay * smoothstep(0.1, 0.35, age));
    }
  } else if (kind == 23) {
    // 띠로 나가는 충격. 울리는 메가 앞으로 민다
    float at = R * (1.0 - pow(1.0 - min(age * 2.2, 1.0), 1.8));
    float x = vQ.x + 0.45 * vQ.y * vQ.y / max(vSize.y, 0.4);
    float side = 1.0 - smoothstep(0.75 * vSize.y, vSize.y, abs(vQ.y));
    float bow = bell(x - at, 0.34) + 0.7 * bell(x - at + 0.85, 0.24) + 0.45 * bell(x - at + 1.6, 0.2);
    lay(c, SOOT, 0.55 * side * smoothstep(0.3, 1.0, vQ.x) * (1.0 - smoothstep(at - 0.3, at, x)) * live * rough);
    lay(c, mix(uPale, uHot[2], 0.45), 0.9 * bow * side * live * (0.45 + 0.55 * fine) * step(0.2, vQ.x));
  } else if (kind == 24) {
    // 날벼림이의 강공격. 나란히 찌른 두 줄이 끝에서 만난다
    float t = clamp(vQ.x / R, 0.0, 1.0);
    float along = smoothstep(0.4, 1.2, vQ.x) * (1.0 - smoothstep(R - 0.3, R + 0.1, vQ.x));
    float gap = 0.36 * vSize.y * (1.0 - t * t);
    float line = max(bell(vQ.y - gap, 0.1), bell(vQ.y + gap, 0.1));
    lay(c, SOOT, 0.65 * bell(vQ.y, 0.9 * vSize.y) * along * live * (0.5 + 0.5 * fine));
    lay(c, mix(uEdge[3] * 1.3, uEdge[2], heat), 0.95 * line * along * live);
    lay(c, SOOT, 0.9 * cracks(vQ - vec2(R - 0.4, 0.0), 0.9, seed, 7.0) * live);
  } else if (kind == 25) {
    // 모루 인장. 앞으로 갈라지며 들린 판과 그 틈의 달군 쇠. 무거운 활이 앞을 민다
    float at = R * (1.0 - pow(1.0 - min(age * 3.2, 1.0), 2.2));
    float bend = 0.55 * (valueNoise(vec2(vQ.x * 1.1, seed), 101u) - 0.5) + 0.22 * (valueNoise(vec2(vQ.x * 3.4, seed), 102u) - 0.5);
    float t = clamp(vQ.x / R, 0.0, 1.0);
    float along = smoothstep(0.2, 0.9, vQ.x) * (1.0 - smoothstep(at - 0.4, at, vQ.x));
    float side = 1.0 - smoothstep(0.7 * vSize.y, vSize.y, abs(vQ.y) + 0.3 * (rough - 0.5));
    float rift = abs(vQ.y - bend);
    float wide = 0.09 + 0.2 * (1.0 - t);
    float slab = step(0.5, fract(vQ.x * 0.85 + 0.35 * sign(vQ.y - bend) + 0.3 * rough));
    lay(c, SOOT, 0.6 * side * along * live * (0.5 + 0.5 * rough));
    lay(c, DUST * mix(1.1, 1.9, slab), 0.8 * bell(rift - 0.52, 0.42) * along * live * (0.45 + 0.55 * fine));
    lay(c, SOOT, 0.95 * (1.0 - smoothstep(wide, wide + 0.12, rift)) * along * live);
    lay(c, fire(0.95 - 0.55 * t - 0.5 * age), 0.95 * (1.0 - smoothstep(0.4 * wide, wide, rift)) * along * live * (0.6 + 0.4 * fine));
    float x = vQ.x + 0.35 * vQ.y * vQ.y / max(vSize.y, 0.4);
    float bow = bell(x - at, 0.42) + 0.6 * bell(x - at + 0.8, 0.26);
    lay(c, mix(uPale * 1.1, uHot[2], 0.35), 0.9 * bow * side * step(0.2, vQ.x) * (1.0 - smoothstep(0.3, 0.6, age)) * (0.5 + 0.5 * fine));
  } else if (kind == 26) {
    // 걷는 불담이 지나온 자리. 숯이 된 띠가 식는다
    float along = smoothstep(-0.4, 0.4, vQ.x) * (1.0 - smoothstep(R - 0.4, R + 0.4, vQ.x));
    float bed = (1.0 - smoothstep(0.5 * vSize.y, vSize.y, abs(vQ.y) + 0.5 * (rough - 0.5))) * along * (1.0 - smoothstep(0.3, 1.0, age));
    lay(c, SOOT, 0.7 * bed);
    float seam = abs(valueNoise(vQ * 2.8 + seed, 78u) - 0.5) + 0.4 * abs(valueNoise(vQ * 6.0 + seed, 79u) - 0.5);
    lay(c, fire(0.55 - 0.5 * age), 0.85 * (1.0 - smoothstep(0.04, 0.18, seam)) * bed * (1.0 - smoothstep(0.1, 0.75, age)));
  } else if (kind == 27) {
    // 이어 담그는 장갑. 땅을 타고 옮겨 간 쇳물의 실금
    float t = clamp(vQ.x / R, 0.0, 1.0);
    float bend = 0.5 * sin(3.14159 * t) * (valueNoise(vec2(vQ.x * 1.4, seed), 103u) - 0.5);
    float shown = smoothstep(0.0, 0.1, age * 5.0 - t) * smoothstep(-0.1, 0.2, vQ.x) * (1.0 - smoothstep(R - 0.1, R + 0.2, vQ.x));
    float d = abs(vQ.y - bend);
    lay(c, SOOT, 0.8 * (1.0 - smoothstep(0.1, 0.34, d)) * shown * live);
    lay(c, fire(1.0 - 0.9 * age), 0.95 * (1.0 - smoothstep(0.03, 0.13, d)) * shown * live * (0.6 + 0.4 * fine));
  } else if (kind == 30) {
    // 가시지 않는 김. 고리 안의 땅이 젖고 테를 따라 김이 감겨 돈다. 반 초마다 한 번 부푼다
    float beat = 0.5 + 0.5 * cos(TAU * 2.0 * now);
    float inside = 1.0 - smoothstep(0.8 * R, R, r + 0.4 * (rough - 0.5));
    lay(c, SOOT * 1.2, 0.42 * inside * (0.5 + 0.5 * rough));
    float curl = valueNoise(vec2(turn * 5.0 - 1.4 * now, 1.7 * r + 0.8 * now), 104u);
    float body = bell(r - 0.88 * R + 0.5 * (curl - 0.5), 0.75 + 0.15 * beat);
    lay(c, uPale * 0.95, 0.75 * body * smoothstep(0.3, 0.8, curl));
    lay(c, mix(uPale, uSheen, 0.5) * 0.8, 0.6 * bell(r - 0.94 * R + 0.2 * (rough - 0.5), 0.13) * (0.5 + 0.5 * fine));
    float wisp = smoothstep(0.62, 0.86, valueNoise(vec2(turn * 3.0 + 0.9 * r - 0.9 * now, 0.8 * r), 105u));
    lay(c, uPale * 0.6, 0.45 * wisp * inside * smoothstep(0.5, 1.4, r));
    lay(c, uHot[1], heat * 0.6 * bell(r - 0.9 * R + 0.4 * (curl - 0.5), 0.3) * fine);
  } else if (kind == 31) {
    // 깊은 허파. 둘레의 불이 숨처럼 빨려 들었다가 발밑에서 되뿜는다
    float in_ = smoothstep(0.0, 0.45, age);
    float at = R * mix(1.0, 0.22, in_ * in_);
    float draw = smoothstep(0.45, 0.85, valueNoise(vec2(turn * 9.0, 1.3 * r + 12.0 * age) + seed, 106u));
    float inhale = 1.0 - smoothstep(0.42, 0.6, age);
    lay(c, SOOT, 0.6 * (1.0 - smoothstep(0.5 * R, 0.95 * R, r + 0.4 * rough)) * live);
    lay(c, fire(0.75), 0.85 * draw * smoothstep(at - 0.2, at + 0.3, r) * (1.0 - smoothstep(0.7 * R, R, r)) * inhale * smoothstep(0.0, 0.12, age));
    lay(c, fire(0.6), 0.85 * bell(r - at, 0.28) * inhale * smoothstep(0.0, 0.12, age) * (0.4 + 0.6 * fine));
    float out_ = R * 1.0 * smoothstep(0.45, 0.8, age);
    lay(c, fire(0.9 - 0.4 * age), 0.9 * bell(r - out_ + 0.35 * (rough - 0.5), 0.45) * smoothstep(0.42, 0.55, age) * (1.0 - smoothstep(0.65, 1.0, age)));
  } else if (kind == 32) {
    // 모아 치는 장갑. 모인 힘만큼 발 둘레에 쇠추가 놓여 돈다. 열이 다 차면 달아오른다
    float count = 10.0;
    float spin = turn / TAU * count + 0.35 * now;
    float id = mod(floor(spin), count);
    float has = step(id + 0.5, vSize.w);
    vec2 p = vec2((fract(spin) - 0.5) * TAU * R / count, r - R);
    // 위가 좁은 추의 꼴
    float body = max(abs(p.x) - 0.2 + 0.28 * (p.y + 0.18), abs(p.y) - 0.2);
    float full = step(9.5, vSize.w);
    lay(c, SOOT, 0.45 * bell(r - R, 0.5));
    lay(c, SOOT, 0.95 * (1.0 - smoothstep(0.03, 0.09, body)) * has);
    lay(c, mix(uPale * 1.15, uHot[2], 0.8 * full), 0.95 * (1.0 - smoothstep(-0.02, 0.02, body)) * has * (0.55 + 0.45 * smoothstep(-0.2, 0.2, p.y)));
    lay(c, SOOT, 0.7 * (1.0 - has) * (1.0 - smoothstep(0.02, 0.07, abs(body + 0.03))));
    lay(c, mix(uRust * 1.8, fire(0.7), full), 0.7 * bell(r - R + 0.42, 0.07) * step(0.5, vSize.w));
  } else if (kind == 33) {
    // 못 박은 그물옷. 그물의 코마다 박힌 못이 반 초에 한 번 땅을 물어뜯는다
    float inside = 1.0 - smoothstep(R - 0.5, R - 0.2, r);
    vec2 g = vQ * 0.95;
    vec2 cell = floor(g);
    vec2 off = 0.5 * vec2(hash01(ivec2(cell), 107u), hash01(ivec2(cell), 108u)) - 0.25;
    vec2 p = (fract(g) - 0.5 - off) / 0.95;
    float d = length(p);
    float bite = pow(0.5 + 0.5 * cos(TAU * (2.0 * now + 0.15 * hash01(ivec2(cell), 109u))), 5.0);
    lay(c, SOOT, 0.9 * (1.0 - smoothstep(0.12, 0.26, d)) * inside);
    float star = abs(sin(3.0 * atan(p.y, p.x) + 6.0 * hash01(ivec2(cell), 110u)));
    lay(c, fire(0.7), 0.95 * bite * (1.0 - smoothstep(0.0, 0.1 + 0.3 * star * star, d)) * inside);
    lay(c, uPale * 1.5, 0.95 * (1.0 - smoothstep(0.05, 0.1, d)) * inside);
  } else if (kind == 34) {
    // 실금이 터진다. 유리처럼 갈라진 옅은 쇳빛 조각이 바깥으로 튄다
    float out_ = 1.0 - pow(1.0 - min(age * 4.0, 1.0), 3.0);
    float cell = turn / TAU * 9.0 + 0.37 * seed;
    float id = mod(floor(cell), 9.0);
    float far = R * (0.55 + 0.45 * hash01(ivec2(int(id), int(seed)), 111u));
    float arc = abs(fract(cell) - 0.5) * TAU * r / 9.0;
    float at = far * out_;
    float shard = (1.0 - smoothstep(0.0, 0.03 + 0.13 * clamp((at - r) / R, 0.0, 1.0), arc)) * smoothstep(at - 0.75 * R, at - 0.3 * R, r) * (1.0 - smoothstep(at - 0.06, at, r));
    lay(c, SOOT, 0.55 * (1.0 - smoothstep(0.3 * R, 0.8 * R, r + 0.4 * rough)) * live);
    lay(c, mix(uPale * 1.5, uHot[2], heat), 0.95 * shard * live);
    lay(c, uPale, 0.7 * bell(r - R * out_, 0.14) * (1.0 - smoothstep(0.15, 0.45, age)) * fine);
  } else if (kind == 35) {
    // 밤을 디딘 밑창. 발밑에 밤빛 웅덩이가 고이고 초승달 하나가 돈다. 남은 시간만큼 테가 이어진다
    float pool = 1.0 - smoothstep(0.35 * R, 0.95 * R, r + 0.35 * (rough - 0.5));
    lay(c, vec3(0.004, 0.006, 0.013), 0.75 * pool);
    float left = 1.0 - age;
    float gate = 1.0 - smoothstep(left - 0.02, left + 0.02, fract(turn / TAU + 0.5));
    lay(c, uSheen * 0.55, 0.8 * bell(r - 0.92 * R, 0.09) * gate);
    float moon = abs(mod(turn - 2.4 * now + 3.14159, TAU) - 3.14159);
    float horn = bell(moon, 0.95);
    lay(c, uSheen * 1.15, 0.95 * horn * bell(r - 0.7 * R, 0.03 + 0.17 * horn));
  } else if (kind == 36) {
    // 종을 인 두건. 종의 입술 같은 두 겹 테가 종유를 두르고 밀려 나간다
    float at = R * (1.0 - pow(1.0 - min(age * 2.0, 1.0), 2.2));
    float fade = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.4, 0.95, age));
    vec3 bronze = mix(uHot[2] * vec3(0.52, 0.8, 1.0), uPale, 0.4) + vec3(0.0, 0.02, 0.03);
    float nub = length(vec2((fract(turn / TAU * 36.0) - 0.5) * TAU * max(at - 0.62, 0.1) / 36.0, r - at + 0.62));
    lay(c, SOOT, 0.5 * smoothstep(0.35 * at, at, r) * (1.0 - smoothstep(at - 0.2, at + 0.1, r)) * fade * (0.5 + 0.5 * rough));
    lay(c, DUST * 1.6, 0.8 * bell(r - at - 0.18, 0.4) * fade * rough);
    lay(c, bronze, 0.95 * bell(r - at, 0.24) * fade * (0.55 + 0.45 * fine));
    lay(c, bronze * 0.8, 0.85 * bell(r - at + 0.95, 0.12) * fade);
    lay(c, bronze * 1.15, 0.9 * (1.0 - smoothstep(0.09, 0.17, nub)) * fade * step(0.7, at));
    // 뒤따르는 맥놀이
    float later = R * (1.0 - pow(1.0 - clamp(age * 2.0 - 0.45, 0.0, 1.0), 2.0));
    lay(c, bronze * 0.7, 0.6 * bell(r - later, 0.3) * fade * step(0.05, later) * (0.4 + 0.6 * rough));
    lay(c, SOOT, 0.7 * cracks(vQ, 0.5 * R, seed, 9.0) * fade);
  } else if (kind == 37) {
    // 옛 이름패. 획이 새겨진 패 여덟이 발 둘레를 천천히 돈다
    float count = 8.0;
    float spin = turn / TAU * count - 0.45 * now;
    int id = int(mod(floor(spin), count));
    vec2 p = vec2((fract(spin) - 0.5) * TAU * R / count, r - R);
    float plate = max(abs(p.x) - 0.17, abs(p.y) - 0.27);
    lay(c, SOOT, 0.4 * bell(r - R, 0.7));
    lay(c, SOOT, 0.95 * (1.0 - smoothstep(0.03, 0.09, plate)));
    lay(c, uRust * 2.1, 0.92 * (1.0 - smoothstep(-0.02, 0.02, plate)) * (0.6 + 0.4 * fine));
    float stroke = 1.0;
    for (int i = 0; i < 4; i++) {
      float at = 0.18 - 0.12 * float(i);
      float long_ = 0.05 + 0.07 * hash01(ivec2(id, i), 112u);
      stroke = min(stroke, max(abs(p.y - at) - 0.018, abs(p.x) - long_));
    }
    stroke = min(stroke, max(abs(p.x - 0.03 * (hash01(ivec2(id, 9), 113u) - 0.5)) - 0.015, abs(p.y) - 0.17));
    lay(c, fire(0.85), 0.95 * (1.0 - smoothstep(0.0, 0.03, stroke)) * (0.8 + 0.2 * sin(3.0 * now + float(id))));
    lay(c, fire(0.55), 0.55 * bell(r - 0.72 * R, 0.05));
  } else if (kind == 38) {
    // 넷째 울림. 네 겹의 고리가 한 겹씩 뒤따르고 마지막 것이 굵다
    for (int i = 0; i < 4; i++) {
      float own = clamp(age * 1.9 - 0.16 * float(i), 0.0, 1.0);
      float at = R * (1.0 - 0.17 * float(i)) * (1.0 - pow(1.0 - own, 2.4));
      float fade = smoothstep(0.0, 0.12, own) * (1.0 - smoothstep(0.55, 1.0, own));
      float wide = i == 3 ? 0.26 : 0.13;
      lay(c, SOOT, 0.55 * bell(r - at, 2.0 * wide) * fade);
      lay(c, i == 3 ? fire(0.85) : uPale * 1.15, 0.95 * bell(r - at, wide) * fade * (0.55 + 0.45 * fine));
    }
  } else if (kind == 39) {
    // 마지막 벼림쇠. 열두 눈금 가운데 하나가 지워지며 돈다
    float cell = turn / TAU * 12.0;
    float tick_ = max(abs(fract(cell) - 0.5) * TAU * r / 12.0 - 0.035, abs(r - 0.82 * R) - 0.2);
    float sweep = smoothstep(0.0, 0.08, age * 1.5 - fract(turn / TAU + 0.25));
    lay(c, SOOT, 0.75 * (1.0 - smoothstep(0.03, 0.12, tick_)) * live);
    lay(c, mix(uPale * 1.5, uHot[2], heat), 0.95 * (1.0 - smoothstep(-0.01, 0.03, tick_)) * live * (1.0 - 0.75 * sweep));
    lay(c, uPale, 0.7 * bell(r - 0.55 * R, 0.05) * live);
  } else if (kind == 40) {
    // 뻗는 울림. 앞으로 달리는 물마루 하나와 뒤로 갈라져 남은 땅. x가 나아가는 쪽이다
    float crest = vQ.x + 0.5 * vQ.y * vQ.y / max(R, 1.0) * 0.5;
    float side = 1.0 - smoothstep(0.8 * R, R, abs(vQ.y) + 0.4 * (rough - 0.5));
    float wake = smoothstep(-0.95 * R, -0.2, crest) * (1.0 - smoothstep(-0.1, 0.3, crest));
    lay(c, SOOT, 0.65 * wake * side * (0.4 + 0.6 * rough));
    float rib = bell(fract(crest * 0.75 + 0.2 * rough) - 0.5, 0.28);
    lay(c, DUST * 1.7, 0.75 * rib * wake * side * (0.4 + 0.6 * fine));
    lay(c, mix(uPale, fire(0.7), 0.8 * heat), 0.9 * bell(crest - 0.12, 0.26) * side * (0.5 + 0.5 * fine));
    lay(c, SOOT, 0.7 * bell(crest + 0.35, 0.3) * side);
  } else if (kind == 41) {
    // 도는 불똥과 맴도는 날의 궤도. 낱개마다 뒤로 끌린 자국이 하나씩 있다. 씨앗은 수, age는 도는 쪽이다
    float cell = fract((age > 0.5 ? -turn : turn) / TAU * seed);
    float trail = pow(1.0 - cell, 2.4);
    vec3 tint = branch == 1 ? fire(0.35 + 0.5 * trail) : mix(uPale * 1.1, uHot[1], heat);
    lay(c, SOOT, 0.5 * bell(r - R, 0.42) * (0.4 + 0.6 * rough));
    lay(c, tint, (branch == 1 ? 0.8 : 0.6) * trail * bell(r - R + 0.12 * (rough - 0.5), branch == 1 ? 0.24 : 0.1) * (0.5 + 0.5 * fine));
  } else if (kind == 42) {
    // 버티고 부르기. 끊어진 두 겹 고리가 바깥에서 발밑으로 몰려든다
    for (int i = 0; i < 3; i++) {
      float own = clamp(age * 1.5 - 0.16 * float(i), 0.0, 1.0);
      float at = R * mix(1.0, 0.12, own * own * (3.0 - 2.0 * own));
      float fade = smoothstep(0.0, 0.12, own) * (1.0 - smoothstep(0.8, 1.0, own));
      float gap = smoothstep(0.3, 0.6, valueNoise(vec2(turn * 4.0 + 7.0 * float(i), 1.0) + seed, 114u));
      lay(c, SOOT, 0.6 * bell(r - at, 0.5) * fade * gap);
      lay(c, mix(uPale * 1.05, fire(0.75), heat), 0.9 * bell(r - at, 0.17) * fade * gap * (0.5 + 0.5 * fine));
    }
    float drag = bell(abs(fract(turn / TAU * 30.0) - 0.5) * TAU * r / 30.0, 0.09);
    lay(c, DUST * 1.6, 0.6 * drag * live * smoothstep(1.0, 2.0, r) * (1.0 - smoothstep(0.8 * R, R, r + rough)));
  } else if (kind == 43) {
    // 터지는 못. 불씨 셋이 못으로 죄어든다. 다 죄면 터진다
    float at = R * mix(1.0, 0.25, age);
    float arms = bell(fract(turn / TAU * 3.0 + 0.8 * now) - 0.5, 0.32);
    lay(c, SOOT, 0.55 * (1.0 - smoothstep(0.4 * R, R, r + 0.3 * rough)));
    lay(c, fire(0.45 + 0.5 * age), 0.95 * arms * bell(r - at, 0.14));
    lay(c, fire(0.9), 0.8 * age * cracks(vQ, 0.9 * R, seed, 6.0));
  } else if (kind == 44) {
    // 얼음 마당. 옅은 서리판이 금으로 나뉘고 가장자리로 바늘이 뻗는다
    float grow = 1.0 - pow(1.0 - clamp(age * 14.0, 0.0, 1.0), 2.5);
    float spike = 0.8 * pow(valueNoise(vec2(turn * 9.0, 2.0) + seed, 115u), 1.5);
    float edge = R * grow * (0.86 + 0.18 * spike);
    float inside = 1.0 - smoothstep(edge - 0.25, edge, r);
    vec2 g = vQ * 0.85 + 0.5 * vec2(valueNoise(vQ * 0.8, 116u), valueNoise(vQ * 0.8 + 9.0, 117u));
    float near_ = 9.0;
    float next_ = 9.0;
    for (int i = 0; i < 9; i++) {
      ivec2 id = ivec2(floor(g)) + ivec2(i % 3 - 1, i / 3 - 1);
      vec2 p = vec2(id) + vec2(hash01(id, 118u), hash01(id, 119u)) - g;
      float d = dot(p, p);
      if (d < near_) { next_ = near_; near_ = d; } else next_ = min(next_, d);
    }
    float seam = sqrt(next_) - sqrt(near_);
    vec3 frost = mix(uPale, uSheen, 0.35);
    lay(c, vec3(0.012, 0.015, 0.021), 0.62 * inside);
    lay(c, frost * 0.5, 0.42 * inside * smoothstep(0.1, 0.5, seam) * (0.35 + 0.65 * fine));
    lay(c, frost * 1.15, 0.8 * inside * (1.0 - smoothstep(0.02, 0.07, seam)));
    lay(c, frost, 0.75 * bell(r - edge + 0.12, 0.2) * (0.4 + 0.6 * fine));
    float spark_ = smoothstep(0.86, 0.95, valueNoise(vQ * 6.5 + seed, 120u));
    lay(c, frost * 1.8, spark_ * inside * (0.5 + 0.5 * sin(2.5 * now + 20.0 * rough)));
  } else if (kind == 45) {
    // 익는 불씨. 닿을 둘레를 따라 쓰러뜨린 수만큼 불씨가 켜지고, 익을수록 둘레의 안쪽이 달아오른다
    float count = 12.0;
    float spin = turn / TAU * count + 0.12 * now;
    float has = step(mod(floor(spin), count) + 0.5, vSize.w);
    float ripe = clamp(vSize.w / count, 0.0, 1.0);
    vec2 p = vec2((fract(spin) - 0.5) * TAU * R / count, r - R + 0.2);
    float ember_ = 1.0 - smoothstep(0.1, 0.24 + 0.05 * sin(5.0 * now + 3.0 * floor(spin)), length(p));
    lay(c, SOOT, 0.4 * bell(r - R + 0.2, 0.5) * (0.5 + 0.5 * rough));
    lay(c, SOOT, 0.7 * (1.0 - has) * (1.0 - smoothstep(0.08, 0.16, length(p))));
    lay(c, fire(0.6 + 0.35 * ripe), 0.95 * ember_ * has);
    float vein = 1.0 - smoothstep(0.03, 0.12, abs(valueNoise(vQ * 1.9 + vec2(0.0, 0.2 * now), 121u) - 0.5));
    // 몸 가까이는 비워 둔다. 예고와 적의 발밑이 보여야 한다
    lay(c, fire(0.3 + 0.2 * ripe), 0.55 * ripe * vein * smoothstep(0.5 * R, 0.8 * R, r) * (1.0 - smoothstep(0.85 * R, 0.98 * R, r)));
  }
  c *= show;
  if (c.a < 0.004) discard;
  outColor = c;
}
