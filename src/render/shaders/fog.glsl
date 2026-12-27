// 거리 안개(05의 9.3절). r은 플레이어에게서 잰 수평 거리, f는 종메 빛의 감쇠다.
uniform vec4 uFog;
uniform vec3 uFogColor;

float fogAmount(float r, float f) {
  return uFog.y * clamp((r - uFog.x) / (uFog.z - uFog.x), 0.0, 1.0) * (1.0 - uFog.w * f);
}
