out vec3 vWorld;
out vec3 vNormal;
// 화소의 가운데가 가는 면의 밖이면 값이 크게 벗어나 한 틱 희게 터진다. 덮인 표본의 자리에서 보간한다
centroid out vec4 vAlbedo;
centroid out vec4 vBaked;
centroid out float vGlow;
flat out vec4 vState;
// 주물의 결은 몸을 따라다녀야 하므로 파트의 지역 좌표로 읽는다
out vec3 vLocal;
out vec3 vLocalNormal;
// 발이 놓인 땅에서 잰 높이. 땅이 0이 아니어도 허리와 발치의 어둠이 몸을 따라간다
#ifndef SHATTER
in float iFoot;
#endif
out float vAbove;
#ifdef SKIN
in vec2 aUv;
centroid out vec2 vUv;
// 부위에 덧입힌 색과 덮는 몫. 끼운 장비와 굳은 왼팔이다
out vec4 vCoat;
vec4 coatAt(float bone) {
  return texelFetch(tBones, ivec2(int(bone + 0.5) * 4 + 3, int(instanceMatrix[3].x + 0.5)), 0);
}
#endif

const float TINT_RANGE = 1.25;

void main() {
  vec4 world = actorWorld();
  vWorld = world.xyz;
#ifdef SHATTER
  // 정점 자료는 16칸이 한도라 발의 높이를 따로 두지 않는다
  vAbove = world.y - iOrigin.z;
#else
  vAbove = world.y - iFoot;
#endif
  vLocal = position + iState.w * vec3(3.7, 1.9, 5.3);
  vLocalNormal = aNormal.xyz;
  vNormal = actorNormal(aNormal.xyz);
  // 어두운 값의 단계를 늘리려고 제곱근으로 담았다
#ifdef SKIN
  vUv = aUv;
  vCoat = coatAt(aJoints.x) * aWeights.x + coatAt(aJoints.y) * aWeights.y;
  vCoat /= max(aWeights.x + aWeights.y, 1e-3);
  vAlbedo = vec4(iColor.rgb * iColor.rgb, 0.0);
#else
  vec3 own = aColor.rgb * aColor.rgb;
  vec3 tint = iColor.rgb * iColor.rgb;
  float amount = aNormal.w;
  vAlbedo.rgb = amount > 0.99 ? own * TINT_RANGE * tint : mix(own, tint, amount);
  vAlbedo.a = mix(aColor.a, iColor.a, amount);
#endif
  vBaked = iBaked;
  vGlow = aSmooth.w;
  vState = iState;
#ifdef SHATTER
  // 흰 섬광은 깨지면서 꺼지고, 갈라진 틈은 끝까지 열려 있다가 식는다
  vState.y *= 1.0 - smoothstep(0.0, 0.08, uBell.z - iDeath.z);
  // 진흙, 얼음, 천, 연장은 속이 달아 있지 않다. 화소가 불씨를 0.4 + 0.6z로 읽으므로 이 값이 0이 된다
  if (isWay(MUD) || isWay(ICE) || isWay(CLOTH) || isWay(WHOLE)) vState.z = -2.0 / 3.0;
  // 껍데기와 틀은 틈만 어둡게 달아 있다. 큰 면이 통째로 붉으면 색종이로 보인다
  if (isWay(SHELL) || isWay(FRAME)) vState.z = 0.5 * vState.z - 0.45;
#endif
  gl_Position = projectionMatrix * viewMatrix * world;
#ifdef SHATTER
  if (vAge >= 1.0) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
#endif
}
