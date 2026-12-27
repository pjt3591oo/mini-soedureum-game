// 종의 혀를 매단 사슬. 고리마다 자리와 뻗는 쪽을 받는다
in vec4 iAt;
// 뻗는 쪽(길이 1)과 옅어진 정도 0~1
in vec4 iWay;
out vec3 vWorld;
flat out float vFade;

void main() {
  vec3 up = iWay.xyz;
  vec3 side = normalize(cross(up, vec3(0.31, 0.12, 0.94)));
  vec3 front = cross(side, up);
  // 이웃한 고리는 서로 직각으로 물린다
  float c = cos(iAt.w);
  float s = sin(iAt.w);
  vec2 turned = vec2(c * position.x - s * position.z, s * position.x + c * position.z);
  vWorld = iAt.xyz + side * turned.x + up * position.y + front * turned.y;
  vFade = iWay.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
