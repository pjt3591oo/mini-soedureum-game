// 스킬과 상태의 바닥 자국. 띠(종류 0·1·10·17)는 앞으로 뻗고 나머지는 둘레로 퍼진다
in vec4 iPlace;
in vec4 iLook;
in vec4 iSize;
out vec2 vQ;
flat out vec4 vLook;
flat out vec4 vSize;
flat out float vKind;

void main() {
  bool isLane = iPlace.w < 1.5 || abs(iPlace.w - 10.0) < 0.5 || iPlace.w > 16.5;
  // 옮는 불씨의 꼬리는 둘레 밖으로 나간다
  vec2 room = iSize.xy + (abs(iPlace.w - 6.0) < 0.5 ? 0.9 : 0.4);
  vQ = isLane
    ? vec2((position.x * 0.5 + 0.5) * (iSize.x + 0.8) - 0.4, position.z * room.y)
    : position.xz * room;
  vLook = iLook;
  vSize = iSize;
  vKind = iPlace.w;
  vec2 way = vec2(cos(iPlace.z), sin(iPlace.z));
  vec2 xz = iPlace.xy + way * vQ.x + vec2(-way.y, way.x) * vQ.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.032, xz.y, 1.0);
}
