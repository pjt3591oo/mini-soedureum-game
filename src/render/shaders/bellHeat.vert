in vec3 aLocal;
// 0~5는 종판, 6은 먼동종
in float aPart;
out vec3 vLocal;
flat out float vPart;

void main() {
  vLocal = aLocal;
  vPart = aPart;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}
