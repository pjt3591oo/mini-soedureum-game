# 들여온 3D 소품

마을과 가게에 놓는 소품의 원본과 굽는 도구다.

- 출처: Fantasy Props MegaKit [Standard], Quaternius, <https://quaternius.itch.io/fantasy-props-megakit>
- 라이선스: CC0 1.0(`source/License.txt`). 받은 날과 해시는 `assets/ASSETS.json`에 있다.
- `source/`: 고른 모형의 glTF와 색 질감 넷. 질감은 512 px로 줄였다. 법선과 거칠기 질감은 쓰지 않아 뺐다.
- `picks.ts`: 고른 모형, 줄일 삼각형 수, 색에서 재료로 옮기는 표.
- `node tools/props/bake.ts`: `src/render/build/bakedProps.ts`를 다시 만든다. 원본은 배포본에 들어가지 않는다.

놓는 법은 `src/render/build/dressing.ts`, 생김새의 규칙은 `docs/04-art-direction.md`의 9.4절에 있다.
