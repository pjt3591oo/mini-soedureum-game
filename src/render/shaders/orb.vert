// 생명 방울(vfx/orbs.ts). TAIL이면 끌려온 쪽으로 늘어진 꼬리이고 카메라 쪽으로 몸을 돌린다
// 자리, 자란 정도
in vec4 iAt;
// 가는 쪽(x, z), 꼬리의 길이, 씨앗
in vec4 iWay;
out vec3 vShape;
out vec3 vFacing;
out vec3 vEye;
void main() {
  float grown = smoothstep(0.0, 1.0, iAt.w);
#ifdef TAIL
  vec3 back = vec3(-iWay.x, -0.12, -iWay.y);
  vec3 eye = normalize(cameraPosition - iAt.xyz);
  vec3 side = normalize(cross(back, eye) + vec3(1e-4, 0.0, 0.0));
  vShape = vec3(position.x, position.y, iWay.z);
  vec3 world = iAt.xyz + back * position.x * iWay.z + side * position.y * 0.17 * grown;
  vFacing = eye;
  vEye = eye;
#else
  // 끌려오면 진행하는 쪽으로 눕는다
  float lean = min(iWay.z * 0.8, 1.2);
  vec3 up = normalize(vec3(-iWay.x * lean, 1.0, -iWay.y * lean));
  vec3 right = normalize(cross(up, vec3(0.31, 0.0, 0.95)));
  vec3 forth = cross(right, up);
  float size = grown * 1.15;
  vec3 world = iAt.xyz + (right * position.x + up * position.y + forth * position.z) * size;
  vFacing = right * normal.x + up * normal.y + forth * normal.z;
  vEye = cameraPosition - world;
  vShape = position;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
