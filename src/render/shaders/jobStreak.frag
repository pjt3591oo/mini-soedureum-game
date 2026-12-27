// 불덩이, 불꽃, 불줄기, 사슬, 베기, 날(vfx/jobStreaks.ts). 청록은 쓰지 않는다. 흰빛은 불의 핵과 날의 끝에만 있다.
uniform vec3 uHot[3];
uniform vec3 uCore;
uniform vec3 uPale;
// 휘두름의 자국이 쓰는 빛. 흑열, 적열, 황열, 식은 날. 벼림빛을 입으면 바뀐다(vfx/glowEdge.ts)
uniform vec3 uEdge[4];
uniform vec3 uRust;
// x는 뒤 0에서 앞 1, y는 옆 -1~1
in vec2 vQ;
in vec3 vWorld;
// 흐른 비율, 씨앗, 달군 정도, 켜진 정도
flat in vec4 vLook;
flat in vec3 vShape;
layout(location = 0) out vec4 outColor;

float bell(float x, float w) {
  float t = clamp(1.0 - abs(x) / w, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
vec3 fire(float h) {
  vec3 color = mix(max(uHot[0], 0.0), max(uHot[1], 0.0), smoothstep(0.03, 0.3, h));
  color = mix(color, max(uHot[2], 0.0), smoothstep(0.3, 0.68, h));
  return mix(color, uCore, smoothstep(0.78, 1.0, h));
}

void main() {
  float age = vLook.x;
  float seed = vLook.y;
  float heat = vLook.z;
  float now = uBell.z;
  float L = vShape.x;
  float W = vShape.y;
  int kind = int(vShape.z + 0.5);
  float x = clamp(vQ.x, 0.0, 1.0);
  float y = vQ.y;
  vec3 color = vec3(0.0);
  float alpha = 0.0;

  if (kind == 0) {
    // 불덩이. 앞이 둥글고 뒤로 찢기며 식는다
    vec2 p = vec2((x - 1.0) * L + W, y * W) / W;
    float back = max(-p.x, 0.0) * W / max(L - W, 0.1);
    float lick = valueNoise(vec2(p.x * 1.5 + 9.0 * now, y * 2.6 + seed * 40.0), 61u);
    float torn = valueNoise(vec2(p.x * 3.3 + 15.0 * now, y * 5.0 + seed * 17.0), 62u);
    float wide = 0.78 * pow(1.0 - min(back, 1.0), 0.7) + 0.1 * (lick - 0.5);
    float d = p.x > 0.0 ? length(p) : abs(y + 0.35 * back * (lick - 0.5));
    float in_ = 1.0 - d / max(wide, 0.01) - 1.1 * back * smoothstep(0.3, 0.8, torn);
    float h = in_ * (1.0 - 0.75 * back) + 0.12 * (lick - 0.5) + 0.15 * heat;
    color = fire(h);
    alpha = smoothstep(0.0, 0.3, in_) * (1.0 - 0.5 * back);
  } else if (kind == 1) {
    // 떨어지는 불비. 앞의 쇳물과 위로 남는 가는 줄
    float head = bell((x - 1.0) * L + 0.28, 0.34) * bell(y, 0.9);
    float tail = pow(x, 2.0) * bell(y, 0.15 + 0.4 * x);
    float h = max(head, 0.62 * tail * (1.0 - age));
    color = fire(h + 0.15 * heat);
    alpha = max(head * (1.0 - smoothstep(0.35, 0.6, age)), 0.8 * tail * (1.0 - age));
  } else if (kind == 2) {
    // 선 불꽃. 밑이 굵고 위에서 갈라진다
    vec2 rise = vec2(x * 2.0 - now * 2.1, seed * 57.0);
    float sway = 0.65 * valueNoise(rise, 63u) + 0.35 * valueNoise(rise * 2.3, 64u) - 0.5;
    float d = abs(y + sway * 0.9 * x * x);
    float wide = 0.95 * sqrt(smoothstep(-0.04, 0.28, x)) * pow(1.0 - x, 1.05);
    float in_ = 1.0 - d / max(wide, 1e-3);
    float torn = valueNoise(vec2(y * 2.8 + seed * 31.0, x * 4.0 - now * 3.2), 65u);
    in_ -= 1.4 * x * smoothstep(0.35, 0.8, torn);
    float h = in_ * (1.0 - 0.75 * x) * (0.8 + 0.25 * heat);
    color = fire(h);
    alpha = 0.85 * smoothstep(0.0, 0.42, in_) * smoothstep(0.0, 0.14, x);
  } else if (kind == 3) {
    // 사슬. 누운 고리와 선 고리가 번갈아 꿰였다
    float link = x * L / 0.3;
    float id = floor(link);
    vec2 p = vec2((fract(link) - 0.5) * 0.3, y * W);
    float flat_ = mod(id, 2.0);
    float ring = abs(length(vec2(max(abs(p.x) - 0.08, 0.0), p.y)) - 0.075) - 0.03;
    float bar = max(abs(p.x) - 0.17, abs(p.y) - 0.036);
    float d = flat_ > 0.5 ? ring : bar;
    float body = 1.0 - smoothstep(0.0, 0.016, d);
    float dark = 1.0 - smoothstep(0.02, 0.055, d);
    float lit = 0.5 + 0.7 * smoothstep(-0.05, 0.07, p.y);
    vec3 iron = mix(uPale * 0.9, uRust * 1.8, 0.35 * hash01(ivec2(int(id), int(seed * 99.0)), 66u));
    color = mix(vec3(0.006), mix(iron, max(uHot[1], 0.0) * 1.3, 0.75 * heat) * lit, body);
    alpha = max(body, 0.8 * dark) * (1.0 - smoothstep(0.7, 1.0, age));
  } else if (kind == 4) {
    // 베기. 휜 칼금 하나가 앞에서 뒤로 사라진다
    float bow = 0.62 * (1.0 - 4.0 * (x - 0.5) * (x - 0.5)) - 0.3;
    float slim = sin(3.14159 * x);
    float shown = smoothstep(0.0, 0.12, age * 5.0 - x) * (1.0 - smoothstep(0.0, 0.5, age * 2.2 - 0.7 - 0.5 * x));
    float edge = bell(y - bow, 0.03 + 0.13 * slim);
    float wake = smoothstep(bow - 0.62 * slim, bow, y) * step(y, bow) * slim;
    float grain = 0.45 + 0.55 * valueNoise(vec2(x * 5.0, y * 16.0 + seed * 9.0), 67u);
    vec3 steel = mix(uEdge[3] * 2.4, max(uEdge[2], 0.0) * 1.2, heat);
    color = mix(mix(uEdge[3] * 0.8, max(uEdge[1], 0.0), heat), steel, edge);
    alpha = max(0.95 * edge, 0.42 * wake * grain) * shown;
  } else if (kind == 5) {
    // 불줄기. 좁은 주둥이에서 나와 판정의 폭까지 벌어진다. 앞이 먼저 닿고 뒤가 끊긴다
    float open_ = mix(0.2, 1.0, pow(smoothstep(0.0, 0.55, x), 0.8));
    float front = smoothstep(0.0, 0.12, age * 5.5 - x);
    float rear = 1.0 - smoothstep(0.0, 0.3, (age - 0.42) * 2.4 - x);
    float m = x * L;
    float flow = valueNoise(vec2(m * 0.9 - 22.0 * now, y * 2.2 + seed * 23.0), 68u);
    float lick = valueNoise(vec2(m * 2.1 - 34.0 * now, y * 5.0 + seed * 71.0), 69u);
    float in_ = 1.0 - abs(y + 0.25 * x * (flow - 0.5)) / open_;
    in_ -= (0.25 + 0.75 * x) * smoothstep(0.35, 0.85, lick) * 0.75;
    in_ *= 1.0 - smoothstep(0.86, 1.0, x + 0.12 * (flow - 0.5));
    float h = in_ * (1.05 - 0.55 * x) + 0.18 * (flow - 0.5) + 0.22 * heat - 0.35 * smoothstep(0.35, 0.9, age);
    color = fire(h);
    alpha = 0.88 * smoothstep(0.0, 0.35, in_) * front * rear;
  } else if (kind == 6) {
    // 날아가는 끌날. 앞의 0.5 m가 쇠이고 뒤가 바람이다
    float m = (x - 1.0) * L + 0.52;
    float t = m / 0.52;
    float wide = t > 0.62 ? mix(0.62, 0.05, (t - 0.62) / 0.38) : t > 0.3 ? 0.62 : 0.3;
    float blade = step(0.0, m) * (1.0 - smoothstep(wide - 0.12, wide, abs(y)));
    float tail = step(m, 0.05) * pow(clamp(x * L / max(L - 0.5, 0.1), 0.0, 1.0), 1.8) * bell(y, 0.42);
    float shine = smoothstep(-0.1, 0.35, y) * 0.8 + 0.35;
    vec3 steel = mix(uPale * 2.2, max(uHot[2], 0.0) * 1.1, 0.85 * heat) * shine;
    color = mix(mix(uPale, max(uHot[1], 0.0) * 1.2, heat), steel, blade);
    alpha = max(blade, 0.5 * tail);
  } else if (kind == 7) {
    // 바람. 먼지 섞인 옅은 띠가 도는 쪽으로 끌린다
    float bow = 0.55 * (1.0 - 4.0 * (x - 0.5) * (x - 0.5)) - 0.28;
    float strand = valueNoise(vec2(x * 3.0 + seed * 7.0, y * 11.0), 70u);
    float body = bell(y - bow, 0.42) * smoothstep(0.3, 0.75, strand) * pow(x, 1.3) * (1.0 - smoothstep(0.9, 1.0, x));
    color = mix(uPale * 1.1, max(uHot[1], 0.0), heat);
    alpha = 0.6 * body * smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.6, 1.0, age));
  } else if (kind == 9) {
    // 이어 담그는 장갑의 쇳물 실. 꿈틀대는 가닥이 앞 끝의 방울을 따라 뻗고 뒤에서부터 끊긴다
    float head = smoothstep(0.0, 0.4, age);
    float wave = 0.45 * sin(3.14159 * x) * sin(9.0 * x + 14.0 * now + seed * 20.0);
    float shown = (1.0 - smoothstep(head - 0.02, head, x)) * smoothstep(0.0, 0.25, x - 1.3 * (age - 0.45));
    float line = bell(y - wave, 0.3) * shown;
    float drop = bell((x - head) * L, 0.34) * bell(y - wave, 0.75) * (1.0 - smoothstep(0.45, 0.7, age));
    float h = max(line, drop);
    color = fire(0.25 + 0.75 * h + 0.1 * heat);
    alpha = max(0.95 * smoothstep(0.0, 0.5, line), drop);
  } else if (kind == 10) {
    // 거울 끌날의 그림자 날. 속은 검고 양 가장자리만 옅게 선다
    float bow = 0.6 * (1.0 - 4.0 * (x - 0.5) * (x - 0.5)) - 0.3;
    float slim = sin(3.14159 * x);
    float shown = smoothstep(0.0, 0.14, age * 4.5 - x) * (1.0 - smoothstep(0.0, 0.5, age * 2.0 - 0.7 - 0.5 * x));
    float half_ = 0.04 + 0.34 * slim;
    float d = abs(y - bow + 0.18 * slim);
    float body = 1.0 - smoothstep(half_ - 0.06, half_, d);
    float edge = bell(d - half_, 0.09) * slim;
    color = mix(vec3(0.004, 0.005, 0.009), mix(uPale * 1.9, max(uHot[2], 0.0), 0.5 * heat), edge);
    alpha = max(0.82 * body, 0.95 * edge) * shown;
  } else if (kind == 11) {
    // 빨려 드는 쇳조각이나 불씨. 다섯 알이 차례로 뒤에서 앞으로 난다
    float m = 0.0;
    float hot = 0.0;
    for (int i = 0; i < 5; i++) {
      float own = clamp(age * 1.45 - 0.1 * float(i), 0.0, 1.0);
      float at = own * own;
      float side = 0.75 * sin(3.14159 * at) * (hash01(ivec2(i, int(seed * 99.0)), 71u) * 2.0 - 1.0);
      vec2 p = vec2((x - at) * L, (y - side) * W);
      float a = 9.0 * age + 2.0 * float(i);
      p = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
      float chip = 1.0 - smoothstep(0.6, 1.0, max(abs(p.x) / 0.15, abs(p.y) / (0.07 + 0.05 * heat)));
      float on = step(0.001, own) * (1.0 - step(0.999, own));
      float tail = bell((y - side) * W, 0.06) * step(x, at) * smoothstep(at - 0.9 / L, at, x);
      m = max(m, chip * on);
      hot = max(hot, 0.55 * tail * on);
    }
    vec3 iron = mix(uPale * 1.7, uRust * 2.0, 0.35);
    color = mix(iron, fire(0.4 + 0.25 * max(m, hot)), heat);
    alpha = max(m, hot);
  } else if (kind == 12) {
    // 뻗는 울림이 밀어 올린 돌. 모난 쐐기 하나이고 윗날만 옅게 빛난다
    float wide = mix(0.95, 0.12, pow(x, 1.4)) * (0.8 + 0.4 * hash01(ivec2(int(x * 5.0), int(seed * 99.0)), 97u));
    float body = 1.0 - smoothstep(wide - 0.1, wide, abs(y));
    float face = step(0.15 * sin(9.0 * x + 20.0 * seed), y);
    vec3 stone = mix(vec3(0.022, 0.02, 0.018), vec3(0.085, 0.078, 0.068), face) * (0.7 + 0.6 * valueNoise(vec2(x * 7.0, y * 4.0 + seed * 31.0), 98u));
    float rim = bell(abs(y) - wide + 0.12, 0.14) * smoothstep(0.35, 0.9, x);
    color = mix(stone, mix(uPale * 1.2, fire(0.6), heat), 0.75 * rim);
    color = mix(color, fire(0.45), 0.7 * heat * (1.0 - smoothstep(0.0, 0.4, x)));
    alpha = body * smoothstep(0.0, 0.08, x);
  } else if (kind == 13) {
    // 박힌 말뚝과 못. 밑이 가늘고 위에 넓적한 머리가 있다. 달아오르면 밑에서부터 붉다
    float wide = x > 0.88 ? 0.95 : mix(0.3, 0.58, x);
    float body = 1.0 - smoothstep(wide - 0.12, wide, abs(y));
    float lit = 0.35 + 0.75 * smoothstep(-0.5, 0.5, y);
    color = mix(uPale * 1.1 * lit, fire(0.45 + 0.4 * (1.0 - x)), heat * (0.35 + 0.65 * (1.0 - x)));
    color = mix(vec3(0.006), color, 1.0 - smoothstep(wide - 0.3, wide - 0.08, abs(y)));
    alpha = body;
  } else if (kind == 14) {
    // 혼자 도는 추. 사슬 끝의 둥근 쇳덩이와 둘린 테
    vec2 p = vec2((x - 0.5) * L / W, y);
    float d = length(p);
    float body = 1.0 - smoothstep(0.82, 0.9, d);
    float lit = 0.25 + 0.9 * smoothstep(-0.7, 0.8, y + 0.3 * p.x);
    float band = bell(p.x, 0.18);
    vec3 iron = mix(uPale * 0.75, uRust * 1.7, 0.45) * lit;
    color = mix(mix(iron, uPale * 1.5 * lit, band), fire(0.6), 0.7 * heat * (0.5 + 0.5 * band));
    color = mix(color, vec3(0.005), smoothstep(0.66, 0.82, d));
    alpha = body;
  } else {
    // 곧은 베임. 몸이 지나간 금이 끝에서 끝까지 한 번에 선다
    float slim = pow(max(sin(3.14159 * x), 0.0), 0.6);
    float shown = smoothstep(0.0, 0.15, age * 6.0 - x) * pow(1.0 - age, 1.6);
    float line = bell(y, 0.05 + 0.2 * slim * (1.0 - age));
    float haze = bell(y, 0.95 * slim + 0.01) * (0.3 + 0.7 * valueNoise(vec2(x * 4.0, y * 14.0 + seed * 9.0), 96u));
    color = mix(mix(uEdge[3], max(uEdge[1], 0.0), heat), mix(uEdge[3] * 2.6, max(uEdge[2], 0.0) * 1.4, heat), line);
    alpha = max(line, 0.4 * haze) * shown;
  }
  alpha = clamp(alpha * vLook.w, 0.0, 1.0);
  if (alpha < 0.006) discard;
  outColor = vec4(max(color, 0.0) * alpha, alpha);
}
