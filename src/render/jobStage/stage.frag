// 무대와 인물의 빛: 뒤의 화덕, 앞을 가로지르는 쇳물, 비스듬한 등불(그림자), 높은 데서 드는 찬 테두리빛.
// 게임의 인물 재질과 달리 가까이서 보므로 쇠와 천을 따로 셈하고 빛마다 그림자를 드리운다.
in vec3 vWorld;
in vec3 vNormal;
in vec3 vLocal;
in vec3 vLocalNormal;
centroid in vec4 vAlbedo;
centroid in float vGlow;
centroid in float vHot;
layout(location = 0) out vec4 outColor;

uniform sampler2D tKeyShadow;
uniform sampler2D tFireShadow;
uniform mat4 uKeyView;
uniform mat4 uFireView;
// 앞 등불의 자리와 세기
uniform vec4 uKey;
// 앞 등불이 겨눈 자리와 반경
uniform vec4 uAim;
// 달군 무기의 자리와 세기
uniform vec4 uTool;
#ifdef FIGURE
// 고른 정도, 가리킨 정도, 무기의 열 0~1
uniform vec3 uLit;
#endif

const vec3 KEY = vec3(1.0, 0.66, 0.38);

float spread(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float shadowOf(sampler2D map, mat4 view, vec3 at, vec3 n, vec3 toLight, float soft) {
  float slope = 1.0 - max(dot(n, toLight), 0.0);
  vec4 p = view * vec4(at + n * (0.012 + 0.03 * slope), 1.0);
  vec3 c = p.xyz / p.w * 0.5 + 0.5;
  if (p.w <= 0.0 || any(lessThan(c.xy, vec2(0.0))) || any(greaterThan(c.xy, vec2(1.0)))) return 1.0;
  float turn = 6.2831853 * spread(gl_FragCoord.xy);
  float lit = 0.0;
  for (int i = 0; i < 14; i++) {
    float r = sqrt((float(i) + 0.5) / 14.0) * soft;
    float a = turn + float(i) * 2.3999632;
    float d = texture(map, c.xy + r * vec2(cos(a), sin(a))).r;
    lit += step(c.z - 0.00035, d);
  }
  return lit / 14.0;
}

vec4 grainAt(float size) {
  vec3 w = pow(abs(vLocalNormal), vec3(4.0));
  w /= max(w.x + w.y + w.z, 1e-4);
  vec3 p = vLocal / size;
  return (texture(tGrain, p.zy) * w.x + texture(tGrain, p.xz) * w.y + texture(tGrain, p.xy) * w.z) * 2.0 - 1.0;
}
vec3 roughen(vec3 n, float h) {
  vec3 dx = dFdx(vWorld);
  vec3 dy = dFdy(vWorld);
  vec3 a = cross(dy, n);
  vec3 b = cross(n, dx);
  float det = dot(dx, a);
  if (abs(det) < 1e-12) return n;
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b));
}

float ggx(vec3 n, vec3 l, vec3 v, float rough) {
  vec3 h = normalize(l + v);
  float a = rough * rough;
  float d = dot(n, h);
  d = d * d * (a * a - 1.0) + 1.0;
  float nl = max(dot(n, l), 0.0);
  float nv = max(dot(n, v), 0.05);
  float k = a * 0.5 + 0.05;
  return a * a / (3.14159 * d * d) * nl / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k)) ;
}

// 열 0~1의 색. 검붉음, 적열, 황열, 백열
vec3 heatRamp(float t) {
  vec3 c = mix(vec3(0.0), vec3(0.32, 0.03, 0.006), smoothstep(0.05, 0.3, t));
  c = mix(c, vec3(1.35, 0.2, 0.025), smoothstep(0.28, 0.55, t));
  c = mix(c, vec3(2.3, 0.72, 0.12), smoothstep(0.55, 0.8, t));
  return mix(c, vec3(3.1, 1.9, 0.85), smoothstep(0.82, 1.0, t));
}

#ifdef SKIN
in vec2 vUv;
uniform sampler2D tSkin;
uniform sampler2D tDetail;
#endif
//:bump
void main() {
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  float rough = vAlbedo.a;
  float metal = 1.0 - smoothstep(0.62, 0.72, rough);
  float cloth = smoothstep(0.87, 0.91, rough);
  vec4 wide = grainAt(0.9);
  vec4 fine = grainAt(0.21);
  vec3 albedo = vAlbedo.rgb;
#ifdef SKIN
  // 어두운 옷감이 많아 물러선 사람이 검은 그림자로만 남는다
  albedo = min(texture(tSkin, vUv).rgb * 1.5, vec3(0.8));
  vec3 detail = texture(tDetail, vUv).xyz;
  n = bumped(n, detail.xy * 2.0 - 1.0, vWorld, vUv);
  metal = 1.0 - smoothstep(0.44, 0.52, detail.z);
  rough = mix(clamp((detail.z - 0.55) / 0.45, 0.45, 1.0), clamp(detail.z / 0.4, 0.3, 1.0), metal);
  cloth = 0.0;
#endif
  float gray = dot(albedo, LUMA);
#ifdef SKIN
  // 접힘과 때는 칠에 이미 있다
#elif defined(FIGURE)
  // 가까이서 본 천: 굵은 접힘, 올, 때. 쇠와 가죽: 긁힌 자국과 얼룩
  float turn = atan(vLocal.z, vLocal.x) / 6.2831853;
  float fold = textureLod(tGrain, vec2(turn * 2.0, vLocal.y * 0.35 + 0.2), 2.5).b * 2.0 - 1.0;
  float weave = sin(vLocal.y * 520.0) * sin((vLocal.x + vLocal.z) * 520.0);
  // 멀어지면 올이 화소보다 잘다
  weave *= 1.0 - smoothstep(0.3, 1.1, fwidth(vLocal.y * 520.0));
  float valley = smoothstep(-0.4, 0.25, fold);
  albedo *= mix(1.0, mix(0.5, 1.08, valley) * (0.86 + 0.3 * smoothstep(-0.4, 0.3, wide.a)) * (1.0 + 0.1 * weave), cloth);
  albedo *= mix(vec3(1.0 + 0.45 * fine.a + 0.3 * wide.b), vec3(1.0), cloth);
  n = roughen(n, cloth * (0.02 * fold + 0.004 * fine.b + 0.0005 * weave) + (1.0 - cloth) * (0.0018 * fine.b + 0.003 * wide.b));
  rough = clamp(rough + mix(0.16 * fine.a, 0.0, cloth), 0.2, 1.0);
#else
  albedo *= clamp(1.0 + 0.55 * wide.b + 0.4 * wide.a, 0.25, 1.8);
  // 부은 쇠는 매끈하고 돌은 거칠다
  n = roughen(n, (0.013 * wide.b + 0.0035 * fine.b) * mix(0.16, 1.0, smoothstep(0.4, 0.75, rough)));
  rough = clamp(rough + 0.22 * wide.a, 0.18, 1.0);
  // 바닥의 젖은 얼룩. 낮은 카메라에서 화덕과 쇳물이 길게 비친다
  float ground = smoothstep(0.06, 0.0, vWorld.y) * smoothstep(0.8, 0.98, vNormal.y);
  float wet = ground * smoothstep(-0.12, 0.3, textureLod(tGrain, vWorld.xz * 0.16 + 0.37, 1.0).a * 2.0 - 1.0);
  rough = mix(rough, 0.3, wet);
  albedo *= 1.0 - 0.45 * wet;
  metal = max(metal, 0.0);
#endif

  // ── 빛 ──
  vec3 toFire = uFire.xyz - vWorld;
  float fireFar = length(toFire);
  toFire /= fireFar;
  vec3 toKey = uKey.xyz - vWorld;
  float keyFar = length(toKey);
  toKey /= keyFar;
  float fireShade = shadowOf(tFireShadow, uFireView, vWorld, normalize(vNormal), toFire, 0.012);
  float keyShade = shadowOf(tKeyShadow, uKeyView, vWorld, normalize(vNormal), toKey, 0.0065);

  float cone = 1.0 - smoothstep(0.55, 1.25, length(vWorld.xz - uAim.xz) / uAim.w);
  float flicker = uFire.w;
  vec3 fire = FIRE * flicker * 15.0 / (1.0 + fireFar * fireFar) * fireShade;
  // 넓은 아가리라 등진 면까지 조금 감싼다
  float fireWrap = max((dot(n, toFire) + 0.25) / 1.25, 0.0);
  vec3 key = KEY * uKey.w / (1.0 + 0.12 * keyFar * keyFar) * keyShade;
  float keyWrap = max((dot(n, toKey) + 0.12 * cloth) / (1.0 + 0.12 * cloth), 0.0);
#ifdef FIGURE
  key *= uLit.x * uLit.x + 0.1 * uLit.y * (1.0 - uLit.x);
#else
  key *= cone * 0.55;
#endif

  // 쇳물의 줄. 가장 가까운 점과 고른 사람 앞의 밝은 점 둘로 어림한다
  vec3 meltAt = vec3(clamp(vWorld.x, -7.0, 7.0), 0.0, uRun.x);
  vec3 toMelt = meltAt - vWorld;
  float meltFar = length(toMelt);
  toMelt /= max(meltFar, 1e-3);
  float near = exp(-pow((vWorld.x - uRun.y) / 1.0, 2.0)) * uRun.w;
  float melt = uRun.z * (0.35 + 1.5 * near) / (0.12 + meltFar * meltFar);
  float meltWrap = max((dot(n, toMelt) + 0.3) / 1.3, 0.0);
#ifdef FIGURE
  melt *= 0.35 + 0.65 * uLit.x;
#endif

  // 높은 창에서 드는 찬 빛. 왼쪽 뒤 위다
  vec3 toCold = normalize(vec3(-0.62, 0.62, -0.48));
  float side = max(dot(n, toCold), 0.0);
  float sheer = pow(1.0 - max(dot(n, v), 0.0), 3.0);

  vec3 toTool = uTool.xyz - vWorld;
  float toolFar = dot(toTool, toTool);
  float tool = uTool.w / (0.1 + toolFar) * max((dot(n, toTool / sqrt(toolFar + 1e-4)) + 0.2) / 1.2, 0.0);

  // ── 겉 ──
  float under = 0.45 + 0.55 * smoothstep(-0.8, 0.6, n.y);
  vec3 light = COLD * 0.03 * under;
  light += fire * fireWrap;
  light += key * keyWrap;
  light += MELT * melt * meltWrap;
  light += MELT * tool;
  light += COLD * 0.34 * side;
  vec3 color = albedo * light * (1.0 - 0.75 * metal);

  // 되비침. 쇠는 제 색, 나머지는 4%
  vec3 f0 = mix(vec3(0.035), albedo * 3.2 + 0.05, metal);
  float gloss = max(rough, 0.24);
  vec3 spec = fire * ggx(n, toFire, v, gloss) + key * ggx(n, toKey, v, gloss) * 1.15;
  spec += MELT * melt * ggx(n, toMelt, v, max(gloss, 0.45)) * 0.8;
  spec += COLD * 1.1 * ggx(n, toCold, v, gloss);
  spec += MELT * tool * 0.35 * metal;
  color += f0 * spec * (1.0 - 0.6 * cloth);

  // 테두리빛. 어둠에 물러난 사람도 윤곽은 남는다
#ifdef FIGURE
  float dim = 1.0 - 0.45 * uLit.x;
  color += COLD * sheer * smoothstep(-0.25, 0.6, dot(n, toCold)) * 0.5 * dim * (0.35 + gray * 3.0);
  color += FIRE * sheer * smoothstep(-0.2, 0.7, dot(n, toFire)) * flicker * 0.62 * fireShade * (0.3 + gray * 3.0);
  // 가리키면 앞이 살짝 밝다
  color += albedo * vec3(0.5, 0.42, 0.34) * uLit.y * (1.0 - uLit.x) * 0.55 * max(dot(n, v), 0.0);
#else
  if (wet > 0.0) {
    // 물기에 비친 화덕과 쇳물. 결이 있어 위아래로 풀린다
    vec3 o = reflect(-v, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.35)));
    float t = (uFire.z - vWorld.z) / min(o.z, -1e-3);
    vec2 hit = vWorld.xy + o.xy * t - uFire.xy;
    float mouth = exp(-dot(hit * vec2(0.75, 0.5), hit * vec2(0.75, 0.5)));
    float grazing = 0.05 + 0.75 * pow(1.0 - max(dot(v, vec3(0.0, 1.0, 0.0)), 0.0), 4.0);
    color += wet * FIRE * mouth * flicker * grazing * 0.85 * fireShade;
  }
#endif

  // ── 달군 것 ──
#ifdef FIGURE
  if (vHot > 0.5) {
    float place = vGlow > 0.9 ? 1.0 : vGlow > 0.5 ? 0.9 : 0.66;
    float flake = smoothstep(0.08, 0.42, fine.a + 0.5 * wide.a);
    float heat = uLit.z * place - 0.3 * flake * uLit.z - 0.1 * (0.5 + 0.5 * wide.b);
    vec3 hot = heatRamp(heat);
    color = color * (1.0 - 0.7 * smoothstep(0.2, 0.6, heat)) + hot * (0.62 + 0.38 * max(dot(n, v), 0.0));
  }
#else
  if (vGlow > 0.01) {
    float breathing = 0.85 + 0.15 * sin(uClock * 0.9 + vLocal.x * 7.0 + vLocal.z * 5.0);
    float heat = vGlow * breathing * (0.62 + 0.38 * smoothstep(-0.25, 0.25, wide.b + fine.b)) * mix(0.75, 1.0, smoothstep(-0.2, 0.8, n.y));
    color += heatRamp(heat) * 0.8;
  }
#endif
  outColor = vec4(throughAir(color, vWorld), 1.0);
}
