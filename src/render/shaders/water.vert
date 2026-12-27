// 수면. 넷째 성분은 액체의 종류다(build/terrainMap.ts의 LIQUID)
in vec4 aPool;
out vec3 vWorld;
flat out float vOil;
void main() {
  vec4 world = modelMatrix * vec4(aPool.xyz, 1.0);
  vWorld = world.xyz;
  vOil = aPool.w - 1.0;
  gl_Position = projectionMatrix * viewMatrix * world;
}
