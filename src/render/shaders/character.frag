// 인물(05의 5.1절). 빛을 등진 면도 55%를 받고, 정반사와 달빛색 테두리 빛이 있다.
// HOT_TOOL은 메머리다. 발광 마스크의 뜻이 다르다: 1 모서리, 0.66 앞면, 0.33 몸통.
uniform vec3 uRim;
uniform vec3 uCrack;
uniform vec3 uSignal;
// 다리에 앉는 재
uniform vec3 uAshDust;
// 가독성 강화면 1
uniform float uReadable;
// 메머리의 열색과 열기 0~100
uniform vec4 uHeat;
// 내부 화소 하나가 차지하는 출력 px는 z다
uniform vec4 uOutput;
// 흑열과 황열. 적열과 백열은 uCrack과 uSignal이다
uniform vec3 uScale[2];
in vec3 vWorld;
in vec3 vNormal;
centroid in vec4 vAlbedo;
centroid in vec4 vBaked;
centroid in float vGlow;
flat in vec4 vState;
in vec3 vLocal;
in vec3 vLocalNormal;
in float vAbove;
#ifdef SKIN
centroid in vec2 vUv;
in vec4 vCoat;
uniform sampler2D tSkin;
uniform sampler2D tDetail;
// 칠의 밝기, 밝은 주황이 스스로 타는 세기
uniform vec4 uSkin;
#endif
#ifdef SHATTER
flat in float vAge;
flat in float vSince;
#endif
layout(location = 0) out vec4 outColor;

// 종메 빛이 없는 곳에서 더 받는 하늘빛
const float SKY_LIFT = 0.8;
// 쇠가 비추는 하늘의 세기
const float SHEEN = 3.6;
// 종메 빛을 비춘 쇠의 색. 옷과 돌보다 차갑다
const vec3 STEEL = vec3(0.88, 1.02, 1.17);

#ifdef SHATTER
const bool folk = false;
#else
// 마을 사람(04의 10.6절). 번호가 160부터다(rigs/folk.ts)
#define folk (vState.w > 0.61)
#endif

float shine(vec3 n, vec3 l, vec3 v, float rough) {
  float power = mix(60.0, 4.0, sqrt(rough));
  float spec = pow(max(dot(n, normalize(l + v)), 0.0), power);
  // 천과 가죽은 거의 되비치지 않고 매끈한 쇠일수록 세다
  return spec * (power + 8.0) / 8.0 * 0.25 * pow(1.0 - rough, 2.0) * max(dot(n, l), 0.0);
}

// 수평의 단위 벡터. 바로 아래나 위에서는 길이가 0이라 그대로 나누면 NaN이 되고 블룸이 번진다
vec3 flatDirection(vec2 d) {
  return vec3(d.x, 0.0, d.y) / max(length(d), 1e-4);
}

// 겉의 결. 세 방향에서 읽어 섞는다. 옆면에서는 위아래로 늘여 흘러내린 자국이 된다
vec4 castGrain() {
  vec3 w = pow(abs(vLocalNormal), vec3(4.0));
  w /= w.x + w.y + w.z;
  vec3 p = vLocal / 0.8;
  return (texture(tGrain, p.zy * vec2(1.0, 0.45)) * w.x + texture(tGrain, p.xz) * w.y +
    texture(tGrain, p.xy * vec2(1.0, 0.45)) * w.z) * 2.0 - 1.0;
}
// 높이 `h`만큼 울퉁불퉁한 면의 법선. 인물은 접선이 없어 화면 미분을 쓴다
vec3 roughen(vec3 n, float h) {
  vec3 dx = dFdx(vWorld);
  vec3 dy = dFdy(vWorld);
  vec3 a = cross(dy, n);
  vec3 b = cross(n, dx);
  float det = dot(dx, a);
  // 옆으로 선 면에서는 화면 미분이 한 줄로 눕는다. 나누면 법선이 깨진다
  if (abs(det) < 1e-12) return n;
  return normalize(abs(det) * n - sign(det) * (dFdx(h) * a + dFdy(h) * b));
}

#ifdef HOT_TOOL
// 그 자리의 열기에 맞는 색. actors.ts의 heatColor와 같은 네 색을 잇는다
vec3 heatRamp(float q) {
  float t = clamp((q - 12.0) / 25.0, 0.0, 3.0);
  vec3 c = mix(uScale[0], uCrack, min(t, 1.0));
  c = mix(c, uScale[1], clamp(t - 1.0, 0.0, 1.0));
  return mix(c, uSignal, clamp(t - 2.0, 0.0, 1.0));
}
// 때리는 면에서 멀수록, 자루에 가까울수록 식어 있다. 산화한 껍질은 그 위에 검게 앉는다
float coolness(vec4 grain) {
  float back = 0.38 - vLocal.x;
  float c = 24.0 * smoothstep(0.02, 0.2, back) + 26.0 * smoothstep(0.2, 0.62, back);
  // 자루가 물린 밑동은 검은 쇠로 남는다
  float grip = length(vec2(vLocal.x * 0.8, vLocal.y - 0.6));
  c += 60.0 * (1.0 - smoothstep(0.08, 0.4, grip));
  // 가장 뜨거운 곳은 때리는 면의 가운데와 닳은 모서리다. 그 사이는 황열과 주황으로 식어, 온통 흰 판으로 보이지 않는다
  vec2 onFace = vec2(vLocal.y - 0.84, vLocal.z);
  float ring = length(onFace) + 0.05 * grain.a;
  float struck = smoothstep(0.34, 0.37, vLocal.x);
  // 망치 자국. 얕게 파인 자리마다 조금씩 식었다
  float dent = smoothstep(0.4, 0.7, valueNoise(onFace * 17.0 + 40.0, 77u));
  c += struck * (30.0 * smoothstep(0.03, 0.11, ring) * (1.0 - smoothstep(0.175, 0.2, ring)) + 20.0 * dent);
  if (vGlow > 0.9) c *= 0.4;
  float flake = grain.a + 0.45 * grain.b;
  return c + 34.0 * smoothstep(0.02, 0.3, flake) + 10.0 * smoothstep(-0.3, 0.1, flake) + 34.0 * smoothstep(0.2, 0.42, flake);
}
#endif
// 주름. 몸을 도는 각으로 읽어 위아래로 길게 처진다. 두 번째는 굵은 접힘이다
vec2 clothFold() {
  float turn = atan(vLocal.z, vLocal.x) / 6.2831853;
  float fine = textureLod(tGrain, vec2(turn, vLocal.y * 0.45 + 0.21), 2.0).b * 2.0 - 1.0;
  float wide = textureLod(tGrain, vec2(turn * 2.0 + 0.3, vLocal.y * 0.7), 3.0).a * 2.0 - 1.0;
  return vec2(fine, wide);
}

// 바깥 윤곽에 서는 가는 빛(04의 11.4절). 달 쪽은 차갑고 종메 쪽은 따뜻하다. `n`은 거친 겉의 법선이다.
// 세기는 둘레의 지면이 받는 빛을 따라가되, 주인공의 옷보다 밝아지지 않게 누른다
vec3 contourLight(vec3 color, vec3 n, vec3 moon, vec3 sky, vec3 bell, float f, vec3 toBell, float scab) {
  Contour c = contourOf(vState.w * 255.0 + 1.0, uOutput.z);
  if (c.band <= 0.0) return color;
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 outward = right * c.outward.x + up * c.outward.y;
  vec3 bellSide = flatDirection(toBell.xz);
  float lit = smoothstep(0.0, 0.3, f);
  // 빛의 끝자락에서도 종메 쪽은 바로 선다. lit으로 함께 줄이면 경계에 선 적만 테두리가 꺼진다
  float near = smoothstep(0.0, 0.1, f);
  float moonward = smoothstep(0.0, 0.4, dot(outward, MOON_DIR));
  // 머리와 어깨와 팔에 선다. 무릎 아래에서는 달을 마주한 쪽만 남아 스러진다
  float high = mix(0.5 * moonward, 1.0, smoothstep(0.05, 0.4, vAbove));
  // 겉이 바깥으로 꺾인 자리에서 세다. 굽이와 턱, 녹을 따라 밝아지고 끊긴다
  float turned = mix(0.55, 1.15, smoothstep(-0.2, 0.7, dot(n, outward))) * mix(1.1, 0.7, scab);
  // 가는 부품은 빛을 바로 마주한 한 면에만 선다. 양쪽에 서면 통째로 칠해진다
  float edge = mix(-0.3, 0.25, c.thin);
  float toMoon = smoothstep(edge, edge + 0.45, dot(outward, MOON_DIR));
  float toFire = smoothstep(max(edge, -0.1), edge + 0.75, dot(outward, bellSide)) * near;
  // 종메를 등진 쪽은 제 그림자를 마주한다. 거기서도 하늘빛이 선다
  float toShade = smoothstep(max(edge, 0.0), edge + 0.8, -dot(outward, bellSide)) * near;
  float base = min(0.055 + 0.16 * dot(sky + moon + 0.7 * bell, LUMA), 0.09);
  // 밝은 줄은 톤매핑에서 희게 바랜다. 휘도는 두고 색만 벌려 두 빛이 갈리게 한다
  vec3 moonHue = uMoon * vec3(0.93, 1.0, 1.08);
  vec3 fireHue = bell * vec3(1.2, 0.9, 0.45);
  moonHue /= max(dot(moonHue, LUMA), 1e-5);
  fireHue /= max(dot(fireHue, LUMA), 1e-5);
  // 달을 등진 쪽은 하늘빛만 받아 조금 어둡게 이어진다. 새벽의 지면(명도 50)보다는 밝아야 몸이 갈린다
  float grazing = mix(0.6, 0.75, smoothstep(-0.8, -0.2, dot(outward, MOON_DIR))) * (1.0 - 0.8 * c.thin);
  // 밝은 바닥 앞에서는 어중간한 줄이 검은 몸을 흐린다. 빛 안에서는 비우고 검은 띠에 맡긴다
  grazing *= 1.0 - smoothstep(0.15, 0.5, f);
  // 따뜻한 빛은 발광으로 읽히기 쉬워 허리 위의 트인 윤곽에만 선다
  float warm = toFire * smoothstep(0.35, 0.75, vAbove) * c.free;
  float cold = max(max(toMoon, toShade), grazing) * (1.0 - 0.8 * warm);
  // 줄의 안쪽은 바로 검게 꺾인다. 이 검은 띠가 종메 빛 안에서도, 새벽빛을 받은 바깥에서도 바닥에서 몸을 떼어 놓는다
  // 빛 밖에서는 달을 마주한 쪽이 안으로 넓게 풀려, 선이 아니라 둥근 몸에 닿은 빛으로 읽힌다
  float wrap = (1.0 - lit) * toMoon * high * smoothstep(-0.1, 0.8, dot(n, outward));
  color *= 1.0 - mix(0.9 * (1.0 - wrap), 0.95, lit) * c.band;
  color += moonHue * base * 0.9 * wrap * c.band * mix(1.0, 0.55, scab);
  // 둘러싸인 틈에서는 달을 마주한 쪽만 선다. 양쪽에 서면 틈이 고리나 눈으로 읽힌다
  float line = c.line * turned * high * mix(moonward, 1.0, c.free);
  return color + line * base * (4.0 * cold * moonHue + 3.4 * warm * fireHue);
}


void main() {
#ifdef SHATTER
  // 마지막 18틱에 화소를 솎아 지운다
  if (hash01(ivec2(gl_FragCoord.xy), 911u) < smoothstep(0.625, 1.0, vAge)) discard;
  if (!gl_FrontFacing) {
#ifdef SKIN
    // 모형의 얇은 자락은 속면이 겉으로 비친다. 갈라진 뒤에만 속이 보인다
    if (vSince <= 0.0) discard;
#endif
    // 깨진 속. 아직 붉게 달아 있다가 검게 식는다
    float vein = smoothstep(0.42, 0.85, valueNoise(vLocal.xy * 17.0 + vLocal.z * 11.0, 31u));
    // 섬광 시계가 허락하지 않은 처치는 속이 어둡게만 탄다
    float ember = exp(-vSince * SHATTER_COOL) * (0.1 + 0.9 * vein) * mix(0.4, 1.0, vState.z);
#ifdef SKIN
    vec3 inner = vec3(0.12, 0.11, 0.1);
#else
    vec3 inner = vAlbedo.rgb;
#endif
    vec3 cold = inner * (0.10 * dot(vBaked.xyz, vec3(1.0)) + 0.05);
    // 터지는 순간에는 속이 황열로 비쳤다가 적열로 내려앉는다
    float burst = SHATTER_COOL > 2.5 ? exp(-vSince * 11.0) : 0.0;
    outColor = vec4(cold + mix(uCrack, uScale[1], 0.7 * burst) * (1.7 + 1.2 * burst) * ember, 1.0);
    return;
  }
#endif
  vec3 n = normalize(vNormal);
  vec3 v = normalize(cameraPosition - vWorld);
  vec2 p = vWorld.xz - uBellPos.xz;
  float r = length(p);
  float f = bellFalloff(r);
  float above = vWorld.y - uBellPos.w;
  vec3 body = n;
  vec3 toBell = normalize(uBellPos.xyz - vWorld);

  // 거칠기가 천(0.8~)과 쇠(~0.62)를 가른다
  vec4 paint = vAlbedo;
  float torn = vGlow;
  vec4 grain = castGrain();
  vec3 own = vec3(0.0);
#ifdef SKIN
  paint.rgb = texture(tSkin, vUv).rgb;
  vec3 detail = texture(tDetail, vUv).xyz;
  n = bumped(n, detail.xy * 2.0 - 1.0, vWorld, vUv);
  float steel = 1.0 - smoothstep(0.44, 0.52, detail.z);
  // 용암과 등불. 밝고 붉은 칠만 스스로 탄다
  own = paint.rgb * uSkin.y * smoothstep(0.12, 0.45, paint.r - 1.6 * paint.b) * smoothstep(0.2, 0.55, paint.r);
  paint.rgb *= uSkin.x * vAlbedo.rgb;
  float level = dot(paint.rgb, LUMA);
  paint.rgb = mix(paint.rgb, vCoat.rgb * (0.35 + 5.0 * level), vCoat.a);
  steel = max(steel, vCoat.a * 0.9);
  paint.a = mix(0.72 + 0.28 * clamp((detail.z - 0.55) / 0.45, 0.0, 1.0), 0.5 + 0.12 * clamp(detail.z / 0.4, 0.0, 1.0), steel);
  // 다친 금. 결의 골을 따라 가늘게 열린다
  // 금이 화소보다 가늘면 옅어질 뿐 번지지 않는다
  float vein = abs(grain.a + 0.35 * grain.b);
  float open_ = max(vState.x, vBaked.w > 0.5 ? 0.85 : 0.0);
  float width = 0.012 + 0.035 * open_ * open_;
  float soft = max(fwidth(vein), 0.01);
  float line = (1.0 - smoothstep(width, width + soft, vein)) * min(width / soft, 1.0);
  float patch_ = smoothstep(0.62 - 0.5 * open_, 0.95 - 0.35 * open_, 0.5 + 0.5 * grain.r);
  torn = vState.w > 0.001 && vState.w < 0.61 && open_ > 0.02 ? line * patch_ : 0.0;
#endif
  float rough = paint.a;
  float metal = 1.0 - smoothstep(0.64, 0.76, rough);
#ifdef SKIN
  metal *= 0.62;
#endif
  // 주물의 겉은 거칠고, 산화한 껍질과 녹이 옅게 얼룩져 앉았다
  float scab = smoothstep(-0.05, 0.4, grain.a) * metal;
#ifdef SKIN
  // 얼룩과 녹은 칠에 이미 있다
  scab = 0.0;
  grain *= 0.25;
#endif
  vec3 worn = vec3(max(1.0 + mix(0.35, 1.0, metal) * grain.b, 0.2)) * mix(vec3(1.0), vec3(0.6, 0.5, 0.42), scab);
  vec3 albedo = paint.rgb * worn;
  // 재 매질의 다리. 무릎 아래와 위를 본 면에만 재가 얼룩져 앉는다
  float dust = max(0.8 * (1.0 - smoothstep(0.2, 0.62, vAbove)), smoothstep(0.55, 0.95, n.y) * (1.0 - smoothstep(0.7, 1.0, vAbove)));
#ifdef SHATTER
  dust = 0.0;
#endif
  dust *= vState.z * smoothstep(0.05, 0.4, grain.a + 0.4 * grain.b);
  albedo = mix(albedo, uAshDust * 0.13, 0.75 * dust);
  metal *= 1.0 - 0.55 * dust;
  // 담금장이의 옷. 골은 어둡고, 그을음과 때가 얼룩지며, 아랫단과 겨드랑이가 검다
  float cloth = vState.w < 0.001 ? smoothstep(0.88, 0.915, vAlbedo.a) : 0.0;
  if (folk) cloth = 0.6 * smoothstep(0.88, 0.915, vAlbedo.a);
#ifdef SKIN
  cloth = 0.0;
#endif
  if (cloth > 0.0) {
    vec2 fold = clothFold();
    float valley = smoothstep(-0.42, 0.12, fold.x + 0.5 * fold.y);
    float soot = smoothstep(0.02, 0.42, grain.a + 0.5 * fold.y);
    vec3 dirt = mix(vec3(0.4, 0.33, 0.28), vec3(1.06), valley) * mix(vec3(1.0), vec3(0.5, 0.43, 0.38), soot);
    dirt *= mix(0.42, 1.0, smoothstep(-0.55, 0.2, n.y));
    albedo *= mix(vec3(1.0), dirt, cloth);
    n = roughen(n, cloth * (0.016 * fold.x + 0.012 * fold.y));
  }
  rough = mix(rough, 0.72, 0.6 * scab);
  // 흐르다 식으며 접힌 주름. 골은 검고 등은 둥글다
  // 벼린 쇠(종메와 왼팔, 거칠기 0.42)에는 없다
  float unforged = smoothstep(0.43, 0.49, vAlbedo.a);
#ifdef SKIN
  unforged = 0.0;
#endif
  float crease = abs(grain.a + 0.1 * grain.b);
  // 멀리서는 골이 화소보다 가늘어 자글거린다. 화소의 폭만큼 풀어 준다
  float fold = mix(1.0, smoothstep(0.0, 0.14 + 1.0 * fwidth(crease), crease + 0.3 * fwidth(crease)), metal * unforged);
  // 적의 거친 주물. 벼린 쇠와 갈라 그린다
  float slag = folk ? 0.0 : metal * unforged;
  n = roughen(n, metal * 0.0015 * grain.b + slag * 0.003 * fold);

  // 벽 뒤에서도 상체가 읽히게 그림자는 절반만 받는다
  float shadow = 0.5 * bellShadow(p, max(r - 0.15, 0.01), above);
  vec3 bell = bellColor(r) * uBell.y * f * (1.0 - shadow);
  vec3 moon = uMoon * vBaked.x;
  // 어둠 속의 몸은 하늘빛을 더 받아 지면에 묻히지 않는다. 종메 빛 안에서는 그 빛에 맡긴다
  vec3 sky = uAmbient * (1.0 + SKY_LIFT * (1.0 - f));

  // 발치로 갈수록 하늘이 덜 보인다
  float open = mix(0.6, 1.0, smoothstep(0.0, 1.0, vAbove));
  // 허리 아래와 겨드랑이처럼 아래를 보는 면은 그을음에 묻힌다
  float grime = mix(0.3, 1.0, smoothstep(0.45, 1.15, vAbove)) * smoothstep(-0.75, 0.25, body.y);
  vec3 light = sky * (0.7 + 0.3 * n.y) * open;
  light += moon * (0.55 + 0.45 * max(dot(n, MOON_DIR), 0.0));
  light += bell * (0.55 + 0.45 * max(dot(n, toBell), 0.0));
  light += uLampColor * (vBaked.y * lampOn(vWorld.xz) + vBaked.z) * (1.0 - 0.7 * f);
  light += floorBounce(bell, n, vAbove);
  // 멀리서도 사람인 줄 알게 하늘빛과 등불을 조금 더 받는다
  if (folk) light += 0.7 * sky + 0.5 * uLampColor * (vBaked.y * lampOn(vWorld.xz) + vBaked.z);
  light += pointLightOn(vWorld, n, 0.55);
#ifndef HOT_TOOL
  // 성한 몸에는 균열이 없다. 다칠수록 결을 따라 번져 열린다
#ifndef SKIN
  if (vGlow > 0.9 && vState.x < 0.35 + 0.35 * grain.a) discard;
#endif
  albedo *= 1.0 - 0.5 * torn;
#endif
  // 적의 쇠는 거친 겉이 받은 빛을 조금 흩는다. 빛이 온 쪽이 이것으로 읽힌다
  vec3 color = albedo * light * mix(1.0 - 0.9 * metal, 0.09 * grime * (0.4 + 0.6 * fold), slag * (1.0 - uReadable));

  // 보간한 법선의 내적은 1을 조금 넘을 수 있다
  float facing = clamp(dot(n, v), 0.0, 1.0);
  vec3 o = reflect(-v, n);
  // 잔결이 화소보다 잘면 턱이 점점이 부서진다. 바뀌는 폭만큼 경계를 푼다
  float blur = min(fwidth(o.y), 0.6);
  float up = smoothstep(-0.4 - blur, -0.1 + blur, o.y);
  float brim = up * (1.0 - smoothstep(-0.1 - blur, 0.25 + blur, o.y));
  float gray = dot(albedo, LUMA);
  if (slag > 0.0 && uReadable < 0.5) {
    // 적은 빛 안에서도 밖에서도 같은 검은 쇠다. 밝은 것은 큰 굽이뿐이다: 달을 등진 어깨 위의 테와 종메를 마주한 면
    float rimmed = pow(1.0 - clamp(dot(body, v), 0.0, 1.0), 2.0);
    float toMoon = smoothstep(-0.1, 0.75, dot(body, MOON_DIR));
    // 빛 안에서는 종메를 등진 쪽에 테가 끊기지 않고 이어져 몸이 제 그림자에서 떨어진다
    vec3 away = normalize(vec3(-toBell.x, 0.35, -toBell.z));
    float toBack = smoothstep(-0.15, 0.6, dot(body, away)) * smoothstep(0.02, 0.2, f);
    vec3 edge = (sky + 1.5 * uMoon) * 4.0 * rimmed * max(toMoon, 0.6 * toBack);
    // 위를 본 넓은 면에는 하늘이 아주 옅게 앉는다
    edge += (sky + uMoon) * 0.35 * smoothstep(0.3, 0.95, n.y);
    vec3 glow = mix(bell, vec3(dot(bell, LUMA)), 0.35) * 2.6 * pow(max(dot(n, normalize(toBell + v)), 0.0), 24.0);
    vec3 cold = gray * (edge + glow) * grime * mix(0.25, 1.0, fold) * (1.0 - 0.45 * scab);
    color += slag * cold / (1.0 + dot(cold, LUMA) / 0.3);
    // 종메를 마주한 가슴, 팔, 정강이의 큰 면이 불빛을 넓게 되비춘다. 등과 골은 검게 남는다
    float broad = smoothstep(0.15, 0.95, dot(normalize(n + body), toBell));
    // 쇠는 불빛의 색을 다 띠지 않는다. 그대로 두면 놋쇠로 보인다
    vec3 warm = mix(bell, vec3(dot(bell, LUMA)), 0.35) * mix(albedo, vec3(gray), 0.85) * 0.17 * broad * mix(0.35, 1.0, fold) * mix(0.25, 1.0, grime);
    color += slag * warm;
    // 어둠 속의 몸에도 큰 면이 셋으로 갈린다. 위와 달 쪽은 푸른 잿빛, 옆은 어둡고, 아래는 검다
    float skyward = smoothstep(-0.1, 1.0, dot(normalize(n + body), MOON_DIR));
    color += slag * (1.0 - smoothstep(0.0, 0.25, f)) * (0.5 * sky + uMoon * vBaked.x) * mix(albedo, vec3(gray), 0.5) *
      1.5 * skyward * skyward * mix(0.35, 1.0, fold) * grime;
  }
  // 벼린 쇠(종메와 왼팔)는 하늘을 비춘다. 가독성 강화에서는 적도 넓은 면까지 밝혀 지면에서 떼어 놓는다
  float inside = smoothstep(0.05, 0.3, f) * (1.0 - uReadable);
  vec3 mirror = (sky + uMoon) * SHEEN * (up * mix(0.7 + 0.35 * uReadable, 0.05, inside) +
    brim * mix(0.8 + 0.2 * uReadable, 0.6, inside));
  mirror += dot(bell, LUMA) * STEEL * (mix(0.8, 3.8, uReadable) * up + 3.0 * brim * (1.0 - uReadable));
#ifdef HOT_TOOL
  // 식은 메머리. 위를 본 면은 매끈해 적의 쇠보다 한 단 밝다
  mirror += (sky + dot(bell, LUMA) * STEEL) * 0.7 * smoothstep(0.35, 0.9, body.y);
#endif
  // 비춘 빛에는 제 색이 옅게만 밴다
  mirror *= mix(albedo, vec3(gray), 0.6) * open * mix(0.05, 1.0, fold);
  // 종메를 마주한 면에는 불빛이 맺힌다
  mirror += bell * albedo * 4.0 * pow(max(dot(o, toBell), 0.0), 20.0) * fold;
  // 눌러 담아 모서리가 희게 타지 않게 한다
  float cap = mix(0.3, 0.09 + 0.7 * dot(light, LUMA), uReadable);
  color += metal * mix(1.0, uReadable, slag) * mirror / (1.0 + dot(mirror, LUMA) / cap);

  vec3 spec = moon * shine(n, MOON_DIR, v, rough) + bell * shine(n, toBell, v, rough);
  color += capLuminance(spec, 0.5) * mix(1.0, 0.2 * grime, slag);
  // 담금장이의 어두운 바지가 바닥에 묻히지 않게 다리의 테만 조금 세운다
  float legs = vState.w < 0.001 ? 1.5 * (1.0 - smoothstep(0.5, 1.0, vAbove)) : 0.0;
  color += uRim * pow(1.0 - facing, 3.0) * mix(1.0 + legs, 1.6 * (1.0 - 0.7 * f), metal) * open *
    mix(1.0, grime, slag);

#if !defined(HOT_TOOL) && !defined(SHATTER)
  if (vState.w > 0.001 && !folk && uReadable < 0.5) color = contourLight(color, n, moon, sky, bell, f, toBell, scab);
#endif
#ifdef HOT_TOOL
  // 흑열은 모서리만, 적열부터 앞면, 백열에서 전체가 단다
  // 식은 메에도 모서리와 갈라진 틈에 불씨가 드문드문 남는다
  float ember = vGlow > 0.9 ? smoothstep(-0.05, 0.3, grain.a) : 0.0;
  ember *= 1.0 - smoothstep(10.0, 30.0, uHeat.w);
  float cool = coolness(grain);
  float hot = vGlow > 0.9 ? smoothstep(0.0, 12.0, uHeat.w)
    : vGlow > 0.5 ? smoothstep(25.0, 40.0, uHeat.w)
    : vGlow > 0.2 ? smoothstep(72.0, 88.0, uHeat.w) : 0.0;
  if (uReadable < 0.5) {
    // 식은 메의 윤곽. 안쪽이 검게 꺾이고 벼린 모서리에 제 불빛이 서 T자가 적의 몸과 갈린다
    Contour edge = contourOf(1.0, uOutput.z);
    float quiet = 1.0 - smoothstep(20.0, 45.0, uHeat.w);
    color *= 1.0 - 0.45 * edge.band * quiet;
    vec3 steel = mix(vec3(1.0), uBellColor / max(dot(uBellColor, LUMA), 1e-5), 0.55);
    color += steel * quiet * edge.line * (0.05 + 0.2 * dot(light, LUMA));
  }
  // 더하지 않고 바꾼다. 조명과 합쳐지면 백열이 블룸 임계를 넘어 번진다
  // 옆으로 돌아선 면은 어둡게 남겨 흰 적 앞에서도 네모난 덩어리가 읽힌다
  // 흑열은 어두워서 바꾸면 쇠의 반사가 죽는다. 그때는 더한다
  // 자리마다 온도가 다르다. 때리는 면과 모서리는 제 열색이고 몸통은 두 단까지 식었다
  float local = uHeat.w - cool * smoothstep(12.0, 50.0, uHeat.w);
  hot *= smoothstep(4.0, 22.0, local + 12.0 * step(uHeat.w, 25.0));
  vec3 glow = heatRamp(local) * mix(0.42, 1.0, smoothstep(-0.2, 0.9, n.y)) * hot;
  // 달군 메의 식은 자리는 산화한 껍질에 덮여 검다
  color *= mix(1.0, 0.4, smoothstep(30.0, 70.0, uHeat.w));
  color = color * (1.0 - hot * smoothstep(12.0, 32.0, local)) + glow + uCrack * 0.6 * ember;
#else
  // 섬광은 맞은 쪽(플레이어 쪽)의 면에만 터진다. 등진 쪽은 검은 쇠로 남아 형태가 산다
  vec3 blow = flatDirection(-p);
  float struck = smoothstep(0.35, 0.95, dot(n, blow)) * mix(0.3, 1.0, fold);
#ifdef SHATTER
  color = mix(color, vec3(0.9), vState.y * mix(1.0, struck, metal));
#else
  // 담금장이가 맞으면 몸 전체가 붉다. 내가 때린 흰 섬광과 색으로 갈린다
  bool isPlayer = vState.w < 0.001;
  color = mix(color, isPlayer ? vec3(1.1, 0.09, 0.04) * mix(0.25, 1.15, facing * facing) : vec3(0.9), vState.y * (isPlayer ? 1.0 : mix(1.0, struck, metal)));
#endif
  // 갈라진 틈의 불은 섬광 위에서도 보인다
  bool ready = vBaked.w > 0.5;
  float pulse = vState.y > 0.0 ? 1.0 : uBell.w;
  color += own;
  if (folk) color += torn * 1.5 * uLampColor / max(dot(uLampColor, LUMA), 1e-4) * mix(0.45, 0.75, facing);
  else color += torn * (ready ? uSignal * pulse : uCrack * vState.x);
#ifdef SHATTER
  // 방패는 네 쪽으로 갈라진다. 갈라진 가장자리가 1.5초에 걸쳐 식는다
  if (SHATTER_COOL < 2.5) {
    float turn = fract((atan(vLocal.z, vLocal.y) + 3.14159265) / 6.2831853 * 4.0);
    float seam = min(turn, 1.0 - turn) * 1.5707963 * length(vLocal.yz);
    // 통째로 떨어진 외피판은 뜯긴 테두리가 달아 있다
    // vLocal에는 개체마다 다른 결의 어긋남이 더해져 있다
    vec2 plate = (vLocal.yz - vState.w * vec2(1.9, 5.3)) / vec2(0.4, 0.31);
    if (vState.z < 0.9) seam = 0.02 + 0.4 * max(0.95 - length(plate), 0.0);
    color += uCrack * 1.4 * (1.0 - smoothstep(0.02, 0.09, seam)) * (1.0 - smoothstep(0.3, 1.5, vSince));
  }
#endif
#endif

  outColor = vec4(mix(color, uFogColor, min(fogAmount(r, f), 0.5)), 1.0);
#ifdef LOOK_ALONE
  if (vState.w > 0.001) discard;
#endif
#ifdef LOOK_MASK
  outColor = lookId(vState.w > 0.001 ? 5.0 : 4.0, vState.w);
#endif
#ifdef LOOK_DATA
  outColor = lookData(vWorld, 2.0 * shadow, vBaked.x);
#endif
}
