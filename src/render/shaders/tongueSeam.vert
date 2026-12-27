// 추에 두른 쇠테의 달아오른 틈. 추의 행렬을 그대로 따른다
uniform mat4 uBall;
out vec3 vLocal;

void main() {
  vLocal = position;
  gl_Position = projectionMatrix * viewMatrix * uBall * vec4(position, 1.0);
}
