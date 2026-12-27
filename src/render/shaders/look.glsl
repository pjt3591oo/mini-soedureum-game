// 룩 검사의 버퍼(05의 17.1절). 개발 빌드와 검증용 빌드가 같은 재질을 이 상수로 다시 컴파일한다.
// 그래서 컷아웃, 디더, 표식의 모양이 화면과 늘 같다.
#ifdef LOOK_MASK
uniform float uLookPart;
// 분류 번호, 개체 번호(플레이어 0, 적은 칸 + 1), 부위(1 = 상체)
vec4 lookId(float class_, float entity) {
  return vec4(class_ / 255.0, entity, uLookPart / 255.0, 1.0);
}
#endif
#ifdef LOOK_DATA
// 플레이어 기준 xz, 그 재질이 화면에 그린 종메 빛의 그림자, 달빛 가시도
vec4 lookData(vec3 world, float shadow, float moonVis) {
  return vec4(world.xz - uBellPos.xz, shadow, moonVis);
}
#endif
