uniform vec4 uOutput;
in vec3 vWorld;
flat in vec4 vColor;
flat in float vEntity;
#ifdef VEIL
in vec3 vNormal;
#endif
layout(location = 0) out vec4 outColor;

void main() {
#ifdef OUTLINE
  outColor = vec4(vColor.rgb, 1.0);
#elif defined(VEIL)
  // 밑그림에서 이 화소의 맨 앞에 선 것이 다른 몸일 때만 비친다. 1은 플레이어 자신이고 0은 벽이나 땅이다
  ivec2 last = textureSize(tContour, 0) - 1;
  if (last.x < 1) discard;
  if (texelFetch(tContour, clamp(ivec2(gl_FragCoord.xy), ivec2(0), last), 0).x < 1.5) discard;
  // 옆으로 돌아선 면만 남겨 가는 윤곽으로 읽힌다. 속은 아주 옅다
  float turned = 1.0 - abs(dot(normalize(vNormal), normalize(cameraPosition - vWorld)));
  float alpha = max(0.75 * smoothstep(0.62, 0.92, turned), 0.05);
  outColor = vec4(vColor.rgb * alpha, alpha);
#else
  // 땅에 닿은 발끝이 지형 너머로 비치지 않게 한다
  if (vWorld.y < terrainY(vWorld.xz) + 0.1) discard;
  float line = 0.0;
  float body = 1.0;
  // 가독성 강화에서는 밑그림이 없다. 그때는 한 색으로 채운다
  if (textureSize(tContour, 0).x > 1) {
    // 안은 어둡게 비치고 가장자리만 선다. 밝은 판으로 칠하면 벽 앞에 뜬 종이로 보인다
    line = contourOf(vEntity * 255.0 + 1.0, uOutput.z).line;
    body = 0.0;
  }
  float alpha = mix(mix(0.3, vColor.a, body), 0.8, line);
  outColor = vec4(vColor.rgb * mix(mix(0.22, 1.0, body), 0.75, line) * alpha, alpha);
#endif
#ifdef LOOK_ALONE
  discard;
#endif
#ifdef LOOK_MASK
  outColor = lookId(9.0, vEntity);
#endif
}
