// 정적 소품. 인스턴스마다 구운 빛(달빛 가시도, 가로등, 고정 불, AO)을 받는다
in vec4 aNormal;
in vec4 aColor;
in vec4 iBaked;
// 돌의 가운데. w가 0이면 돌로 나뉘지 않는다
in vec4 aAnchor;
out vec3 vWorld;
out vec3 vNormal;
// 화소의 가운데가 가는 면의 밖이면 값이 크게 벗어나 한 틱 희게 터진다. 덮인 표본의 자리에서 보간한다
centroid out vec4 vColor;
out vec4 vBaked;
// 1이면 돌로 나뉘지 않아 화소마다 정한다
flat out float vPixelwise;
// 스스로 내는 빛. 음수는 구역에 불이 들어와야 켜진다(build/pondKit.ts)
flat out float vGlow;
void main() {
  vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
  // 늘인 물체의 법선은 늘인 만큼 되돌린다
  mat3 m = mat3(instanceMatrix);
  vec3 stretch = vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
  vNormal = m * (aNormal.xyz / stretch);
  vColor = aColor;
  vBaked = iBaked;
  vPixelwise = 1.0 - aAnchor.w;
  vGlow = aNormal.w;
  if (aAnchor.w > 0.5) {
    // 돌 한 덩이의 모든 정점이 같은 자리에서 판정한다. 벽돌은 줄눈을 따라 통째로 빠진다
    vec3 stone = (modelMatrix * instanceMatrix * vec4(aAnchor.xyz, 1.0)).xyz;
    vec4 clip = projectionMatrix * viewMatrix * vec4(stone, 1.0);
    vec2 at = (clip.xy / clip.w * 0.5 + 0.5) * uOutput.xy;
    float left = standing(stone, at, clip.w, hash01(ivec2(round(stone.xz * 50.0)), uint(int(round(stone.y * 50.0)) + 4096)));
    // 빠지는 돌은 켜의 바닥으로 내려앉다 사라진다. 점점이 비우면 방충망으로 보인다
    float bed = stone.y - 0.23;
    world.y = left > 0.0 ? mix(min(bed, world.y), world.y, left) : bed;
    if (left <= 0.0) world.xz = stone.xz;
  }
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
