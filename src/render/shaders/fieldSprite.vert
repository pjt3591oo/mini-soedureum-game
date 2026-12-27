// 장판에 선 낮은 불꽃과 재구름의 연기. iSprite = (xz, 크기, 씨앗), iLook = (세기, 연기면 1)
in vec4 iSprite;
in vec2 iLook;
in vec3 iBaked;
out vec2 vQ;
out vec3 vWorld;
out vec4 vFog;
flat out vec3 vLight;
flat out vec3 vLook;
void main() {
  vec2 xz = iSprite.xy;
  float seed = iSprite.w;
  vQ = position.xy;
  vLook = vec3(iLook, seed);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float half_ = iSprite.z * 0.5;
  if (iLook.y > 0.5) {
    float a = uBell.z * 0.4 + seed * 6.2831853;
    xz += 0.25 * vec2(cos(a), sin(a));
    // 화면을 보는 판의 아래쪽이 지면에 잠기지 않을 만큼 띄운다
    vWorld = vec3(xz.x, terrainY(xz) + up.y * half_, xz.y) + (right * vQ.x + up * vQ.y) * half_;
  } else {
    float tall = iSprite.z * (0.35 + 0.65 * iLook.x);
    vWorld = vec3(xz.x, terrainY(xz) + tall * (vQ.y * 0.5 + 0.5), xz.y) + right * vQ.x * half_ * 0.75;
  }
  float r = distance(xz, uBellPos.xz);
  vFog = vec4(uFogColor, fogAmount(r, bellFalloff(r)));
  vLight = iLook.y > 0.5 ? softLight(xz, iBaked) : vec3(0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
