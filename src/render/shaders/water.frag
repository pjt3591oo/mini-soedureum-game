// 검은 물. 몸색은 거의 없고 종메의 빛과 달이 비친 줄로 읽힌다. 스스로 빛나지 않는다.
uniform vec3 uWater;
uniform vec3 uOil;
in vec3 vWorld;
flat in float vOil;
layout(location = 0) out vec4 outColor;

void main() {
  vec2 xz = vWorld.xz;
  vec2 p = xz - uBellPos.xz;
  float r = length(p);
  // 얕은 곳은 바닥이 비친다. 물가의 선은 물결만큼 드나든다
  float depth = vWorld.y - terrainY(xz);
  // 물결은 두 겹이 엇갈려 흐른다. 기름은 느리고 완만하다
  float speed = mix(0.05, 0.016, vOil);
  vec2 a = xz / mix(2.3, 4.6, vOil) + vec2(uBell.z * speed, uBell.z * speed * 0.6);
  vec2 b = xz.yx / mix(3.7, 6.1, vOil) - vec2(uBell.z * speed * 0.7, uBell.z * speed);
  vec2 slope = grainAt(a, dFdx(a), dFdy(a)).rg + grainAt(b, dFdx(b), dFdy(b)).gr;
  slope *= mix(0.05, 0.028, vOil);
  vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 v = normalize(cameraPosition - vWorld);
  // 정면으로 볼수록 속이 보이고 비스듬할수록 하늘이 비친다
  float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);

  float f = bellFalloff(r);
  vec3 warm = bellColor(r) * uBell.y;
  float shadow = bellShadowGround(p, r, vWorld.y - uBellPos.w).x;
  vec3 body = mix(uWater, uOil, vOil) * 0.35;
  vec3 color = body * (uAmbient + uMoon * 0.5 + warm * f * (1.0 - shadow));
  color += body * pointLight(xz);

  // 물결에 부서진 불빛의 줄. 물결은 보는 쪽으로 길게 눕고 옆으로는 좁게 흔들린다
  vec3 toBell = vec3(uBellPos.x, uBellPos.w + LIGHT_HEIGHT, uBellPos.z) - vWorld;
  vec3 halfway = normalize(normalize(toBell) + v);
  vec2 tilt = halfway.xz / halfway.y + slope * 1.5;
  vec2 toEye = normalize(v.xz);
  float along = dot(tilt, toEye);
  float across = dot(tilt, vec2(-toEye.y, toEye.x));
  float crest = 0.35 + 0.65 * smoothstep(-0.02, 0.03, slope.x + slope.y);
  float glint = exp(-along * along / 0.16 - across * across / mix(0.006, 0.012, vOil)) * crest;
  color += warm * bellEdge(r) * glint * 0.55 * (1.0 - shadow);
  // 하늘빛은 달 쪽으로 기운 물결의 등에만 얹힌다
  float back = smoothstep(0.01, 0.07, dot(slope, MOON_DIR.xz));
  color += (uMoon * 0.05 + uAmbient * 0.04) * back + uAmbient * fresnel;

  // 어둠 속에서는 뭍과 물이 같은 검은색이다. 화면과 나란히 누운 달빛의 잔줄이 수면을, 물가의 가는 띠가 걸을 수 있는 끝을 알린다
  float water = 1.0 - vOil;
  vec2 lie = vec2(xz.x + xz.y, xz.x - xz.y) * 0.7071 + slope * 2.5;
  float drift = uBell.z * 0.12;
  float line = valueNoise(vec2(lie.x / 2.6 + drift, lie.y / 0.22), 71u);
  float patches = valueNoise(vec2(lie.x / 11.0 - drift * 0.3, lie.y / 5.0), 72u);
  color += uMoon * 0.24 * water * smoothstep(0.7, 0.95, line) * smoothstep(0.35, 0.75, patches) *
    smoothstep(0.08, 0.3, depth);
  // 띠는 군데군데 끊기고 천천히 드나든다. 이어진 선이면 분필로 그은 테두리로 보인다
  float sway = valueNoise(xz / 1.7 + vec2(drift, -drift), 73u);
  float lap = depth + 0.05 * (sway - 0.5) + 0.01 * sin(uBell.z * 0.9 + lie.x * 0.8);
  float rim = water * smoothstep(0.0, 0.035, lap) * (1.0 - smoothstep(0.03, 0.11, lap));
  rim *= smoothstep(0.2, 0.75, valueNoise(xz / 3.3, 74u)) * (0.6 + 0.4 * smoothstep(0.35, 0.7, line));
  color += (uMoon * 0.17 + uAmbient * 0.25 + warm * f * 0.05 * (1.0 - shadow)) * rim;

  // 기름에는 물가의 띠가 없다. 겉에 뜬 막이 호박색으로 길게 눕고 천천히 민다
  vec2 calm = vec2(xz.x + xz.y, xz.x - xz.y) * 0.7071;
  float stir = 1.5 * valueNoise(xz / 3.1, 75u);
  float film = 0.75 * valueNoise(vec2(calm.x / 6.5 - drift * 0.25, calm.y) + stir, 76u) +
    0.25 * valueNoise(vec2(calm.x / 2.4 - drift * 0.25, calm.y / 0.45) + stir, 77u);
  float skin = smoothstep(0.5, 0.82, film) * smoothstep(0.1, 0.4, depth);
  vec3 amber = vec3(0.323, 0.198, 0.084);
  color += vOil * skin * amber * (dot(uMoon + uAmbient, LUMA) * 0.52 + warm * f * 0.16 * (1.0 - shadow) + 0.3 * pointLight(xz));

  color = groundCap(color);
  color = mix(color, uFogColor, fogAmount(r, f));
  float alpha = smoothstep(0.0, mix(0.3, 0.12, vOil), depth) * mix(0.9, 0.97, vOil);
  outColor = vec4(color, max(alpha, 0.6 * rim));
}
