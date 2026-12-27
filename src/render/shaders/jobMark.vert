// 직업의 고유 스킬과 이름쇠가 바닥에 남기는 자국. 종류 20~29는 앞으로 뻗는 띠이고 나머지는 둘레로 퍼진다
in vec4 iPlace;
in vec4 iLook;
in vec4 iSize;
out vec2 vQ;
flat out vec4 vLook;
flat out vec4 vSize;
flat out float vKind;

void main() {
  // 되벼림(22의 갈래 1)의 갈고리는 띠의 끝 밖으로 나간다
  float more = iPlace.w == 22.0 && iSize.w == 1.0 ? 1.6 : 0.0;
  vQ = iPlace.w > 19.5 && iPlace.w < 29.5
    ? vec2((position.x * 0.5 + 0.5) * (iSize.x + 1.4 + more) - 0.7, position.z * (iSize.y + 0.6 + more))
    : position.xz * (iSize.x + 0.6);
  vLook = iLook;
  vSize = iSize;
  vKind = iPlace.w;
  vec2 way = vec2(cos(iPlace.z), sin(iPlace.z));
  vec2 xz = iPlace.xy + way * vQ.x + vec2(-way.y, way.x) * vQ.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(xz.x, terrainY(xz) + 0.03, xz.y, 1.0);
}
