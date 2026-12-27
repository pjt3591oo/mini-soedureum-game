// 바람이 부는 자리의 테두리(05의 13절). 띠는 도형의 자리에서 만들고 높이만 지형에서 읽는다
// 앞의 둘은 도형 안의 자리, 셋째는 경계에서 안으로 들어간 거리(m)
in float aAlong;
// 도형을 놓는 자리와 방향
uniform vec3 uPlace;
uniform float uReach;
uniform vec4 uBellPos;
out float vIn;
out float vAlong;
out float vNear;

void main() {
  vec2 way = vec2(cos(uPlace.z), sin(uPlace.z));
  vec2 xz = uPlace.xy + way * position.x + vec2(-way.y, way.x) * position.y;
  vIn = position.z;
  vAlong = aAlong;
  // 지형 텍스처의 끝까지 긋지 않는다
  vNear = 1.0 - smoothstep(uReach - 8.0, uReach, distance(xz, uBellPos.xz));
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.035, xz.y, 1.0);
}
