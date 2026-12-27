// 스킬과 상태의 바닥 자국(vfx/skillMarks.ts). 채운 원이나 각진 테두리를 쓰지 않는다. 그것은 적의 예고다.
uniform vec3 uHot[3];
uniform vec3 uSheen;
uniform vec3 uOil;
uniform vec3 uPale;
// 휘두름의 자국이 쓰는 빛. 흑열, 적열, 황열, 식은 날. 벼림빛을 입으면 바뀐다(vfx/glowEdge.ts)
uniform vec3 uEdge[4];
in vec2 vQ;
// 흐른 비율 0~1, 켜진 정도, 달군 정도(또는 남은 양), 지금(초)
flat in vec4 vLook;
// 길이나 반경, 반폭, 씨앗, 갈래(0 없음, 1 가, 2 나)
flat in vec4 vSize;
flat in float vKind;
layout(location = 0) out vec4 outColor;

const vec3 SOOT = vec3(0.007, 0.006, 0.006);
const vec3 DUST = vec3(0.05, 0.047, 0.042);

void lay(inout vec4 c, vec3 color, float alpha) {
  c = vec4(color * alpha, alpha) + c * (1.0 - alpha);
}
float bell(float x, float w) {
  float t = clamp(1.0 - abs(x) / w, 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

// 앞(+x)에서 벌어진 각의 안쪽. 끝이 부드럽다
float within(float turn, float half_) {
  return 1.0 - smoothstep(half_ - 0.22, half_ + 0.02, abs(turn));
}
// 한 점에서 갈라진 금
float cracks(vec2 p, float reach, float jag) {
  float a = atan(p.y, p.x);
  float spoke = bell(abs(fract(a * 1.114 + 0.3 * jag) - 0.5) - 0.5, 0.16);
  return spoke * (1.0 - smoothstep(0.25 * reach, reach, length(p)));
}

void main() {
  float age = vLook.x;
  float seed = vSize.z;
  float r = length(vQ);
  float turn = atan(vQ.y, vQ.x);
  float rough = valueNoise(vQ * 3.1 + seed, 71u);
  float fine = valueNoise(vQ * 9.0 + seed, 72u);
  // 여섯 틱에 켜지고 뒤의 6할 동안 사라진다
  float live = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.4, 1.0, age));
  vec4 c = vec4(0.0);
  int kind = int(vKind + 0.5);
  int branch = int(vSize.w + 0.5);

  if (kind == 0) {
    // 되짚기는 끝의 소용돌이를 오래 남긴다. 줄은 다른 갈래와 같은 때에 사라진다
    if (branch == 2) live = smoothstep(0.0, 0.07, age) * (1.0 - smoothstep(0.2, 0.5, age));
    // 메가 지나간 줄. 가운데가 쓸려 검고 양옆으로 먼지가 밀렸다
    float along = smoothstep(-0.3, 0.5, vQ.x) * (1.0 - smoothstep(vSize.x - 0.6, vSize.x + 0.3, vQ.x));
    float bend = vQ.y + 0.18 * (rough - 0.5);
    float groove = bell(bend, 0.75 * vSize.y) * along;
    lay(c, SOOT, 0.62 * groove * live * (0.6 + 0.4 * fine));
    float ridge = bell(abs(bend) - 0.85 * vSize.y, 0.3) * along;
    lay(c, DUST, 0.5 * ridge * live * rough);
    // 쇠가 돌을 긁은 결
    float scratch = smoothstep(0.62, 0.8, valueNoise(vec2(vQ.x * 0.8, vQ.y * 14.0) + seed, 73u));
    lay(c, uPale * 0.55, 0.5 * scratch * groove * live);
    lay(c, max(uHot[1], 0.0) * 0.9, vLook.z * 0.7 * scratch * groove * live);
    if (branch == 1) {
      // 긴 걸음. 디딘 자리마다 흙이 좌우로 번갈아 패어 밀렸다
      float stride = vSize.x / 5.0;
      float n = floor(vQ.x / stride);
      vec2 foot = vec2(vQ.x - (n + 0.5) * stride, vQ.y - 0.5 * vSize.y * (mod(n, 2.0) * 2.0 - 1.0));
      foot.x += 0.5 * abs(foot.y);
      float heel = bell(foot.x, 0.34) * bell(foot.y, 0.36) * along;
      lay(c, SOOT, 0.85 * heel * live);
      lay(c, uPale * 0.6, 0.6 * bell(foot.x + 0.3, 0.14) * bell(foot.y, 0.4) * along * live);
    } else if (branch == 2) {
      // 되짚기. 멎은 자리에서 흙이 뒤로 감겨 돈다. 되돌아 달릴 수 있는 동안 남는다
      vec2 tip = vQ - vec2(vSize.x - 0.35, 0.0);
      float away = length(tip);
      float curl = fract(atan(tip.y, tip.x) / 6.28319 + 1.1 * away + 1.2 * age);
      float arm = bell(curl - 0.5, 0.28) * smoothstep(0.12, 0.3, away) * (1.0 - smoothstep(0.55, 0.82, away));
      float waits = smoothstep(0.08, 0.2, age) * (1.0 - smoothstep(0.82, 1.0, age));
      lay(c, SOOT, 0.7 * (1.0 - smoothstep(0.3, 0.85, away)) * waits);
      lay(c, uPale * 0.75, 0.8 * arm * waits * (0.6 + 0.4 * fine));
    }
  } else if (kind == 1) {
    // 못박기. 앞으로 갈수록 가늘어지는 쇳불 한 줄과 끝에서 갈라진 금
    float t = clamp(vQ.x / vSize.x, 0.0, 1.0);
    float line = bell(vQ.y, mix(0.17, 0.05, t) * (0.7 + 0.5 * fine)) * smoothstep(0.15, 0.7, t) * step(vQ.x, vSize.x);
    lay(c, SOOT, 0.6 * bell(vQ.y, 0.5) * smoothstep(0.1, 0.5, t) * (1.0 - smoothstep(0.92, 1.05, t)) * live);
    vec3 hot = mix(max(uHot[1], 0.0) * 0.8, max(uHot[2], 0.0) * 0.8, vLook.z);
    lay(c, hot, 0.85 * line * live);
    vec2 tip = vQ - vec2(vSize.x * 0.9, 0.0);
    if (branch == 2) {
      // 줄못. 줄을 따라 셋이 나란히 박혔다
      for (int i = 0; i < 3; i++) {
        vec2 hole = vQ - vec2(vSize.x * (0.36 + 0.27 * float(i)), 0.0);
        lay(c, SOOT, 0.85 * cracks(hole, 0.62, rough) * live);
        lay(c, SOOT, 0.9 * (1.0 - smoothstep(0.1, 0.2, length(hole))) * live);
        lay(c, hot, 0.75 * (1.0 - smoothstep(0.02, 0.17, length(hole))) * live * (0.5 + 0.5 * fine));
      }
    } else if (branch == 1) {
      // 깊은 못. 구멍 하나가 깊이 패고 금이 멀리 가며, 속의 쇳불이 늦게 식는다
      float hole = length(tip);
      lay(c, SOOT, 0.9 * cracks(tip, 1.15, rough) * live);
      lay(c, DUST, 0.7 * bell(hole - 0.46, 0.18) * live * rough);
      lay(c, SOOT, 0.95 * (1.0 - smoothstep(0.24, 0.36, hole)) * live);
      lay(c, hot, 0.85 * (1.0 - smoothstep(0.06, 0.24, hole)) * live * (0.5 + 0.5 * fine));
    } else {
      lay(c, SOOT, 0.8 * cracks(tip, 0.75, rough) * live);
    }
  } else if (kind == 2) {
    // 끼얹은 물. 앞날이 번지고 젖은 바닥이 한동안 남는다
    float front = vSize.x * (1.0 - pow(1.0 - min(age * 2.6, 1.0), 2.5));
    float edge = front * (0.9 + 0.14 * rough);
    float wet = 1.0 - smoothstep(edge - 0.8, edge, r);
    lay(c, SOOT * 1.4, 0.5 * wet * live * (0.45 + 0.55 * rough));
    float lip = bell(r - edge + 0.25, 0.38) * (1.0 - smoothstep(0.3, 0.55, age));
    if (branch == 1) {
      // 찬물. 번진 끝에 서리가 바늘처럼 자라 둔한 동안 남는다
      // 결을 따라 물러서는 옅은 깃 두 겹이다. 끝이 흐려 이빨처럼 보이지 않는다
      float into = edge - r;
      float feather = valueNoise(vec2(turn * 15.0 + 0.8 * fine, 0.5 * r + seed), 80u);
      float frost = smoothstep(-0.1, 0.35, into) * (1.0 - smoothstep(0.3, 1.5, into + 0.9 * (1.0 - feather)));
      frost *= smoothstep(0.25, 0.8, 0.6 * feather + 0.4 * fine + 0.2 * rough);
      float stay = smoothstep(0.08, 0.3, age) * (1.0 - smoothstep(0.65, 1.0, age));
      lay(c, mix(uPale, uSheen, 0.35) * 0.72, 0.8 * frost * stay);
      float grit = smoothstep(0.5, 0.95, fine) * smoothstep(0.4, 0.75, rough);
      lay(c, uPale * 0.6, 0.5 * grit * wet * stay);
    } else if (branch == 2) {
      // 맑은 물. 고른 물결 셋이 번지고 발밑이 맑게 남는다
      float waves = 0.0;
      for (int i = 0; i < 3; i++) waves += bell(r - front * (1.0 - 0.24 * float(i)), 0.16) * (1.0 - 0.25 * float(i));
      float glide = smoothstep(0.0, 0.14, age) * (1.0 - smoothstep(0.4, 0.8, age));
      lay(c, uPale * 0.6, 0.5 * waves * glide * (0.5 + 0.5 * fine));
      lay(c, uSheen * 0.3, 0.42 * (1.0 - smoothstep(0.7, 1.9, r)) * smoothstep(0.7, 1.0, r) * live);
    } else {
      lay(c, uSheen * 0.3, 0.5 * lip * smoothstep(0.0, 0.14, age) * smoothstep(0.1, 0.8, fine));
    }
    float shine = smoothstep(0.6, 0.95, valueNoise(vQ * 2.3 + seed, 74u)) * smoothstep(0.35, 0.8, fine) * wet;
    lay(c, uSheen * 0.16, 0.6 * shine * live);
  } else if (kind == 3) {
    // 튄 쇳물. 방울이 밖으로 뻗은 자국이다. 가운데의 불은 장판이 그린다
    float arm = 0.55 + 0.5 * valueNoise(vec2(turn * 3.2, seed), 75u);
    float reach = vSize.x * arm * min(age * 6.0 + 0.3, 1.0);
    float splat = 1.0 - smoothstep(reach * 0.75, reach, r);
    lay(c, SOOT, 0.55 * splat * live);
    float drops = smoothstep(0.7, 0.86, fine) * splat * smoothstep(0.35, 0.8, r / vSize.x);
    lay(c, max(uHot[1], 0.0), 0.8 * drops * live);
    if (branch == 1) {
      // 넓은 웅덩이. 묽은 쇳물이 물결을 지으며 끝까지 퍼진다
      float at = vSize.x * 1.0 * (1.0 - pow(1.0 - min(age * 1.6, 1.0), 2.0));
      float wave = bell(r - at + 0.5 * rough, 0.5) + 0.6 * bell(r - 0.62 * at + 0.5 * rough, 0.42);
      lay(c, max(uHot[1], 0.0) * 0.6, 0.5 * wave * live * smoothstep(0.15, 0.75, fine));
    } else if (branch == 2) {
      // 짙은 쇳물. 식은 딱지가 떠 있고 그 틈이 달아 있다. 웅덩이와 함께 남는다
      vec2 q = vQ * 1.5 + 0.12 * vec2(sin(0.6 * vLook.w), cos(0.5 * vLook.w));
      float seam = abs(valueNoise(q + seed, 81u) - 0.5) + 0.35 * abs(valueNoise(q * 2.3 + seed, 82u) - 0.5);
      float body = 1.0 - smoothstep(0.72 * vSize.x, 0.86 * vSize.x, r + 0.3 * (rough - 0.5));
      float stay = smoothstep(0.03, 0.14, age) * (1.0 - smoothstep(0.88, 1.0, age));
      lay(c, SOOT * 1.6, 0.9 * body * stay);
      lay(c, max(mix(uHot[1], uHot[2], 0.3), 0.0) * 0.85, 0.9 * (1.0 - smoothstep(0.03, 0.12, seam)) * body * stay);
    }
  } else if (kind == 4 || kind == 5) {
    // 번지는 울림과 모이는 결. 가는 고리 하나와 그 뒤의 먼지다
    float t = 1.0 - pow(1.0 - age, 2.2);
    float at = kind == 4 ? vSize.x * mix(0.15, 1.0, t) : vSize.x * mix(1.0, 0.18, t);
    float wobble = 0.12 * (rough - 0.5);
    float ring = bell(r - at + wobble, 0.2);
    if (kind == 4 && branch == 1) {
      // 큰 울림. 굵은 고리 하나가 땅을 깊이 민다
      ring = bell(r - at + wobble, 0.42);
      lay(c, SOOT, 0.6 * bell(r - at + 0.55, 0.5) * (1.0 - smoothstep(0.45, 1.0, age)));
    } else if (kind == 4 && branch == 2) {
      // 겹울림과 촘촘한 울림. 가는 고리가 뒤를 잇는다
      ring = bell(r - at + wobble, 0.13) + bell(r - at + 0.42 + wobble, 0.13) + 0.7 * bell(r - at + 0.84 + wobble, 0.13);
    } else if (kind == 5 && branch == 1) {
      // 오래. 두 겹이 느리게 따라 모인다
      ring += bell(r - at - 0.45 + wobble, 0.2);
    } else if (kind == 5 && branch == 2) {
      // 고루. 네 쪽이 같은 폭으로 갈라져 모인다
      ring = bell(r - at + wobble, 0.3) * smoothstep(0.16, 0.3, abs(fract(turn * 0.63662 + 0.5) - 0.5));
    }
    float glow = smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(0.45, 1.0, age));
    float behind = kind == 4 ? at - r : r - at;
    lay(c, DUST, 0.45 * smoothstep(-0.05, 0.1, behind) * (1.0 - smoothstep(0.1, 1.0, behind)) * glow * rough);
    lay(c, uPale * (kind == 5 ? 1.0 : 0.62), (kind == 5 ? 0.95 : 0.6) * min(ring, 1.0) * glow * (0.55 + 0.45 * fine));
    if (kind == 5) lay(c, max(uHot[1], 0.0) * 0.8, vLook.z * 0.6 * min(ring, 1.0) * glow * fine);
  } else if (kind == 6) {
    // 두른 불씨. 안은 비우고 둘레에서 불티가 돈다. 30틱마다 한 번 숨 쉬듯 짙어진다
    float spin = turn + 0.5 * vLook.w;
    float flake = valueNoise(vec2(spin * 11.0, r * 4.5 - 1.2 * vLook.w), 76u);
    flake = 0.65 * flake + 0.35 * valueNoise(vec2(spin * 4.0, 1.0), 79u);
    float band = bell(r - 0.88 * vSize.x, 0.42);
    float beat = 0.75 + 0.25 * cos(vLook.w * 12.566);
    lay(c, SOOT, 0.45 * bell(r - 0.8 * vSize.x, 0.7));
    if (branch == 1) {
      // 두꺼운 두름. 안쪽에 식은 비늘이 한 겹 더 돈다
      float scale = abs(fract((turn - 0.22 * vLook.w) * 1.90986) - 0.5) * 2.0;
      float hide = bell(r - 0.66 * vSize.x - 0.1 * scale, 0.26);
      lay(c, SOOT * 1.8, 0.92 * hide);
      lay(c, uPale * 0.5, 0.75 * bell(r - 0.74 * vSize.x - 0.1 * scale, 0.07) * (1.0 - smoothstep(0.7, 0.95, scale)));
    } else if (branch == 2) {
      // 옮는 불씨. 둘레에서 불꼬리가 밖으로 흩어진다
      float cell = (turn + 0.3 * vLook.w) * 1.75070;
      float tail = bell(fract(cell + 0.9 * (r - vSize.x)) - 0.5, 0.2);
      float far = 0.45 + 0.35 * valueNoise(vec2(floor(cell), floor(vLook.w * 2.0)), 83u);
      float out_ = smoothstep(-0.35, 0.0, r - vSize.x) * (1.0 - smoothstep(0.3 * far, far, r - vSize.x + 0.05));
      lay(c, max(mix(uHot[1], uHot[2], 0.25), 0.0) * 0.8, 0.85 * tail * out_ * beat);
    }
    lay(c, max(mix(uHot[0], uHot[1], flake), 0.0), 0.75 * band * smoothstep(0.46, 0.82, flake) * beat);
    c *= smoothstep(0.0, 1.0, vLook.y);
  } else if (kind == 7) {
    // 말뚝이 울리는 둘레. 흙이 안쪽으로 떨려 모인 결이고 가장자리가 흐리다
    float ripple = 0.5 + 0.5 * cos((r - 0.12 * vLook.w) * (branch == 2 ? 20.0 : 12.0));
    float inside = 1.0 - smoothstep(vSize.x - 0.35, vSize.x, r);
    float band = bell(r - vSize.x + 0.22, 0.3);
    lay(c, SOOT, 0.32 * inside * smoothstep(0.3, 1.2, r) * ripple * rough);
    lay(c, uPale * 0.55, 0.5 * band * (0.55 + 0.45 * fine));
    if (branch == 2) {
      // 촘촘한 울림. 안쪽에 옅은 테가 둘 더 있다
      float inner = bell(r - 0.7 * vSize.x, 0.16) + 0.8 * bell(r - 0.4 * vSize.x, 0.14);
      lay(c, uPale * 0.5, 0.36 * inner * (0.55 + 0.45 * fine));
    } else if (branch == 1) {
      // 깊이 박기. 말뚝 둘레의 땅이 솟아 갈라졌다
      lay(c, DUST, 0.75 * bell(r - 0.62, 0.34) * rough);
      lay(c, SOOT, 0.9 * cracks(vQ, 1.5, rough) * smoothstep(0.1, 0.3, r));
    }
    float foot = 1.0 - smoothstep(0.12, 0.5, r);
    lay(c, max(uHot[1], 0.0) * 0.7, foot * mix(0.15, 0.6, vLook.z) * (0.4 + 0.6 * fine));
    c *= smoothstep(0.0, 1.0, vLook.y);
  } else if (kind == 8) {
    // 방벽. 발밑에 두른 쇠테 여덟 조각이고 남은 양만큼만 남는다
    float share = fract(turn / 6.28319 + 0.25);
    float cell = abs(fract(share * 8.0) - 0.5);
    float left = 1.0 - smoothstep(vLook.z - 0.02, vLook.z + 0.02, share);
    float band = 1.0 - smoothstep(0.025, 0.05, abs(r - 0.92 * vSize.x));
    lay(c, SOOT, 0.7 * bell(r - 0.92 * vSize.x, 0.16));
    lay(c, uPale * 0.95, 0.8 * band * left * (1.0 - smoothstep(0.38, 0.44, cell)));
    c *= smoothstep(0.0, 1.0, vLook.y);
  } else if (kind == 9) {
    // 기름범벅. 발밑에 번들거리는 얼룩이 따라온다
    float edge = vSize.x * (0.62 + 0.4 * valueNoise(vec2(turn * 1.6, 4.0), 77u));
    float blot = 1.0 - smoothstep(edge - 0.18, edge, r);
    lay(c, SOOT, 0.75 * blot);
    lay(c, uOil * 0.9, 0.6 * blot * smoothstep(0.55, 0.75, valueNoise(vQ * 4.0 + vLook.w * 0.3, 78u)));
    c *= smoothstep(0.0, 1.0, vLook.y);
  } else if (kind == 11) {
    // 맞울림. 비켜 간 힘이 돌아와 안팎의 고리가 맞지른다. 만난 자리가 잠깐 짙다
    float t = 1.0 - pow(1.0 - age, 1.8);
    float wobble = 0.1 * (rough - 0.5);
    float glow = smoothstep(0.0, 0.18, age) * (1.0 - smoothstep(0.5, 1.0, age));
    float outer = bell(r - vSize.x * mix(0.2, 1.0, t) + wobble, 0.17);
    float inner = bell(r - vSize.x * mix(1.0, 0.25, t) + wobble, 0.17);
    lay(c, SOOT, 0.4 * (1.0 - smoothstep(0.75 * vSize.x, vSize.x, r)) * glow * rough);
    lay(c, uPale * 0.7, 0.7 * max(outer, inner) * glow * (0.6 + 0.4 * fine));
    float meet = bell(r - 0.61 * vSize.x, 0.4) * bell(age - 0.3, 0.2);
    // 바큇살처럼 고르지 않게 결로 끊는다
    lay(c, uPale * 0.85, 0.6 * meet * smoothstep(0.4, 0.85, 0.6 * rough + 0.4 * fine));
  } else if (kind == 12) {
    // 쌍메아리. 셋째 타의 자리를 초승달 둘이 다시 쓸고 간다
    float t = 1.0 - pow(1.0 - age, 2.0);
    float glow = smoothstep(0.0, 0.2, age) * (1.0 - smoothstep(0.45, 1.0, age));
    float sweep = within(turn, vLook.z);
    float thick = 0.2 * sweep;
    float first = bell(r - vSize.x * mix(0.62, 1.0, t), 0.03 + thick);
    float second = bell(r - vSize.x * mix(0.36, 0.72, t), 0.03 + thick);
    lay(c, SOOT, 0.5 * sweep * smoothstep(0.3, 0.8, r) * (1.0 - smoothstep(0.8 * vSize.x, vSize.x, r)) * glow * rough);
    lay(c, uPale * 0.95, 0.9 * min(first + 0.8 * second, 1.0) * sweep * glow * (0.7 + 0.3 * fine));
  } else if (kind == 13) {
    // 부채로 쓸린 자리. 가는 먼지가 결을 따라 밀리고, 나 갈래는 결이 달아 있다
    float sweep = within(turn, vLook.z);
    float front = vSize.x * (1.0 - pow(1.0 - min(age * 2.4, 1.0), 2.0));
    float inside = smoothstep(0.4, 1.1, r) * (1.0 - smoothstep(front - 0.7, front, r));
    float streak = 0.65 * valueNoise(vec2(turn * 24.0, r * 0.8 - 2.0 * age) + seed, 84u);
    streak = smoothstep(0.42, 0.95, streak + 0.35 * valueNoise(vec2(turn * 9.0, r * 1.6 - 3.0 * age) + seed, 85u) + 0.12 * (fine - 0.5));
    streak *= 1.0 - 0.55 * smoothstep(1.2, vSize.x, r);
    lay(c, SOOT, 0.42 * sweep * inside * live * rough);
    if (branch == 2) lay(c, max(uHot[1], 0.0) * 0.75, 0.6 * streak * sweep * inside * live);
    else lay(c, uPale * 0.55, 0.55 * streak * sweep * inside * live);
  } else if (kind == 14) {
    // 모루 서기. 등판이 버티는 쪽에 선 활. 가 갈래는 넓게 두 겹, 나 갈래는 좁고 달아 있다
    float hold = smoothstep(0.05, 0.25, age) * (1.0 - smoothstep(0.7, 1.0, age));
    float sweep = within(turn, vLook.z);
    float bow = bell(r - 0.86 * vSize.x, 0.17);
    lay(c, SOOT, 0.6 * bell(r - 0.8 * vSize.x, 0.5) * sweep * hold);
    if (branch == 1) bow += 0.8 * bell(r - 0.62 * vSize.x, 0.13);
    vec3 iron = branch == 2 ? max(mix(uHot[1], uHot[2], 0.3), 0.0) * 0.8 : uPale * 0.65;
    lay(c, iron, 0.75 * bow * sweep * hold * (0.6 + 0.4 * fine));
  } else if (kind == 15) {
    // 쇳울림. 무거운 고리가 먼지를 밀며 나가고, 느린 고리 둘이 뒤를 잇는다. 여섯 틱 넘게 걸려 켜진다
    float t = 1.0 - pow(1.0 - age, 1.9);
    float glow = smoothstep(0.0, 0.16, age) * (1.0 - smoothstep(0.4, 1.0, age));
    float wobble = 0.22 * (rough - 0.5);
    float at = vSize.x * mix(0.1, 1.0, t);
    float lead = bell(r - at + wobble, 0.42);
    float after = bell(r - 0.74 * at + wobble, 0.22) + 0.7 * bell(r - 0.5 * at + wobble, 0.18);
    // 고리의 앞에서 흙이 밀려 솟고 지나간 자리가 검게 쓸린다
    lay(c, SOOT, 0.5 * smoothstep(0.0, 1.6, at - r) * (1.0 - smoothstep(1.6, 4.2, at - r)) * glow * rough);
    lay(c, DUST, 0.6 * bell(r - at - 0.3 + wobble, 0.65) * glow * rough);
    lay(c, uPale * 0.95, min(0.85 * lead + 0.42 * after, 0.9) * glow * (0.55 + 0.45 * fine));
  } else if (kind == 16) {
    // 약공격이 쓸고 간 호. 먼지가 도는 쪽을 따라 밀리고 호의 끝이 가늘게 긁힌다. 사거리와 호가 판정과 같다
    float full = step(3.1, vLook.z);
    float sweep = max(within(turn, vLook.z), full);
    float way = branch == 2 ? 1.0 : -1.0;
    // 휘두른 쪽부터 드러난다
    float order = 0.5 + 0.5 * way * turn / max(vLook.z, 0.1);
    float shown = smoothstep(0.0, 0.3, age * 2.6 - order);
    float fall = 1.0 - smoothstep(0.45, 1.0, age);
    float comb = valueNoise(vec2(turn * 5.0 - way * 1.2 * age, r * 9.0) + seed, 86u);
    float rim = bell(r - 0.93 * vSize.x + 0.1 * (rough - 0.5), 0.2);
    float bed = smoothstep(0.35 * vSize.x, 0.85 * vSize.x, r) * (1.0 - smoothstep(0.9 * vSize.x, vSize.x, r));
    lay(c, SOOT, 0.3 * bed * sweep * shown * fall * rough);
    lay(c, DUST, 0.5 * bed * smoothstep(0.45, 0.9, comb) * sweep * shown * fall);
    lay(c, uEdge[3] * 0.42, 0.42 * rim * (0.35 + 0.65 * comb) * sweep * shown * fall);
  } else if (kind == 17) {
    // 강공격이 내려친 띠. 흙이 양옆으로 밀리고 끝에서 금이 갈라진다
    float along = smoothstep(0.5, 1.5, vQ.x) * (1.0 - smoothstep(vSize.x - 0.7, vSize.x, vQ.x + 0.5 * (rough - 0.5)));
    float bend = vQ.y + 0.3 * (rough - 0.5);
    lay(c, SOOT, 0.55 * bell(bend, 0.8 * vSize.y) * along * live * (0.5 + 0.5 * fine));
    lay(c, DUST, 0.6 * bell(abs(bend) - 0.78 * vSize.y, 0.36) * along * live * rough);
    vec2 blow = vQ - vec2(0.62 * vSize.x, 0.0);
    lay(c, SOOT, 0.8 * cracks(blow, 1.05 * vSize.y, rough) * live);
    float scar = smoothstep(0.6, 0.85, valueNoise(vec2(vQ.x * 1.1, vQ.y * 9.0) + seed, 87u));
    lay(c, uEdge[3] * 0.45, 0.35 * scar * bell(bend, 0.8 * vSize.y) * along * live);
  } else {
    // 사슬이 끌린 가는 줄. 당겨 치기는 갈고리가 두 줄로 긁는다
    float rut = branch == 2 ? abs(vQ.y) - 0.2 : vQ.y;
    float line = bell(rut + 0.1 * (rough - 0.5), 0.16);
    float along = smoothstep(0.6, 1.4, vQ.x) * (1.0 - smoothstep(vSize.x - 0.8, vSize.x, vQ.x));
    lay(c, SOOT, 0.55 * line * along * live);
    lay(c, DUST, 0.5 * bell(abs(vQ.y) - (branch == 2 ? 0.42 : 0.2), 0.16) * along * live * fine);
    if (branch == 2) lay(c, uPale * 0.5, 0.5 * bell(rut, 0.05) * along * live * fine);
  }
  if (c.a < 0.004) discard;
  outColor = c;
}
