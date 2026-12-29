// 넷째 성분은 보행 경계까지의 거리다(build/terrainMesh.ts). three가 앞에 붙이는 normal(실수 3)과 이름이 겹치지 않게 한다
in vec4 aNormal;
out vec3 vWorld;
out vec4 vNormal;
#ifdef WILD
// 길의 가장자리까지의 거리, 물가에 가까운 정도, 쌓인 재, 불에 덴 정도(build/chunkBuilder.ts)
in vec4 aGround;
out vec4 vGround;
// 찌끼벌, 식은 능선, 보스의 터까지의 거리(build/farLands.ts). 가라앉은 거리에서는 build/sunkenFloor.ts의 값이다
in vec4 aLand;
out vec4 vLand;
#endif
#ifdef DELVE
// 모래, 벽돌, 둥근 쇠, 쇳물 못인 정도와 방의 가운데에서 잰 자리(build/delveFloor.ts)
in vec4 aDelve;
in vec2 aSpot;
out vec4 vDelve;
out vec2 vSpot;
#endif
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = aNormal;
#ifdef WILD
  vGround = aGround;
  vLand = aLand;
#endif
#ifdef DELVE
  vDelve = aDelve;
  vSpot = aSpot;
#endif
  gl_Position = projectionMatrix * viewMatrix * world;
}
