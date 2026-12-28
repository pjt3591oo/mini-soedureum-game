// 불티. CPU가 자리와 빠르기를 쓰고, 지나온 쪽으로 늘어난 네모를 만든다.
in vec4 iPlace;
in vec4 iMove;
out vec2 vUv;
out float vHeat;
void main() {
  vUv = position.xy * 2.0;
  vHeat = iMove.w;
  vec4 at = viewMatrix * vec4(iPlace.xyz, 1.0);
  vec2 go = (viewMatrix * vec4(iMove.xyz, 0.0)).xy;
  float speed = length(go);
  vec2 along = speed > 1e-3 ? go / speed : vec2(0.0, 1.0);
  vec2 across = vec2(-along.y, along.x);
  float size = iPlace.w;
  at.xy += (along * position.y * (1.0 + min(speed * 1.6, 9.0)) + across * position.x) * size;
  gl_Position = projectionMatrix * at;
}
