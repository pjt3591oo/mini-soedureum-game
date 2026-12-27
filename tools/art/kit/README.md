# 화면 틀의 원본

- 출처: itch.io의 "Classic Dark Fantasy RPG UI Kit"(만든 이 amompharetus). 2026-12-27에 사용자가 골라 받았다.
- 라이선스: CC0 1.0(퍼블릭 도메인). 출처 표시는 의무가 아니다. <https://creativecommons.org/publicdomain/zero/1.0/>
- 묶음에서 쓰는 svg 20개와 png 6개만 두었다. png는 묶음에 svg가 없는 것이다. 함께 든 글꼴(OFL)은 쓰지 않는다.
- svg에는 `<title>`(파일 이름)만 더했다. 그림은 원본 그대로다.
- 굽기: `node tools/art/kit.ts`. 원본의 두 배로 구워 주철의 결을 얹고 색을 맞춰 `src/ui/art/`에 둔다. 등급의 색, 달군 줄, 고친 자리는 `tools/art/kit.ts`에 있다.
- 아홉 칸의 여백은 묶음의 `metadata/nine_slice_margins.json` 값이고, 두 배로 `src/ui/frame.css`의 `--cut-*`에 적었다. 작은 지도의 틀은 그 값이 없어 같은 모양의 철판(40)을 따른다.
