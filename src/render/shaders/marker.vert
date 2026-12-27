// 표식 판(05의 13.1절). 판은 0.5 m 눈금에 붙고 돌지 않는다. 높이는 지형과 같은 삼각형 위에서 읽는다
in vec4 iPlace;
in vec4 iShape;
in vec4 iLook;
out vec2 vXZ;
flat out vec4 vPlace;
flat out vec4 vShape;
flat out vec4 vLook;
#ifdef FIELD
in vec4 iBaked;
flat out vec4 vBaked;
#endif
void main() {
  vXZ = position.xz + iLook.zw;
  vPlace = iPlace;
  vShape = iShape;
  vLook = iLook;
#ifdef FIELD
  vBaked = iBaked;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vXZ.x, terrainY(vXZ) + 0.03, vXZ.y, 1.0);
}
