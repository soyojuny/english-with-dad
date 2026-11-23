# 검토 기준

정상: 불 성체의 번호순 서기 반복, 배경이 실루엣 안팎에서 비침, 발 접지 유지.
경계: 17일은 아기, 18/30일은 불 성체, 다른 속성은 기존 표시 유지. 첫↔마지막 연결, 일시정지·재생, 움직임 줄이기.
잘못된 입력: 준비 스크립트는 누락·다른 크기 원본을 거부한다. 앱에는 새 외부 입력이나 저장 계약이 없다.

## 검증 결과

- `node tests/harness/dragon-adult-standing-assets.test.mjs`: 2개 통과. 28개 칸의 네 변 투명 여백·꼬리 안쪽 틈·날개·몸체 보존과 PNG/WebP 해상도·알파·보이는 RGB 일치.
- `npm run test:component -- tests/components/dragon-adult-standing.test.tsx`: 5개 통과. 불 18/30일 재생·정지와 17일·얼음·알의 표시 경계.
- `npm run test:browser:client -- dragon-world.spec.mjs --grep '불 성체 서기'`: 2개 통과. 390/1280px의 행 전환·마지막↔처음 프레임 위치, 장면 내부 배치, 가로 넘침 없음, 움직임 줄이기의 첫 자세.
- 첫 브라우저 검사에서 장면 위로 캔버스가 1~5px 나가는 것을 확인해 성체 표시 너비를 68%→67%로 조정했다. 재검사 통과.
- `npm run test:browser -- --project=next-pwa --grep '불 성체 서기 시트'`: 실제 Next worker의 새 시트 캐시·오프라인 바이트 일치 1개 통과.
- `npm run verify`: contracts·SW·PWA·unit·typecheck·production build 통과. 공유 작업공간의 번개 성체 연결과 캐시 v34 변경을 보존했다.
- 실제 Next 개발 쇼케이스에서도 성체/불 선택 후 3200px 시트 디코딩·일시정지를 확인하고, 용암 배경 합성 장면을 이미지 파일 저장 없이 메모리에서 시각 검토했다.
- 원본 배경 알파의 비가역성, 발밑 미세한 밝은 경계·희미한 불씨 손실 가능성, 디코딩 RGBA 약 54.7MiB와 배포 파일 약 10.1MiB는 에셋 문서에 기록했다. 제공 원본과 기존 정지 에셋은 보존했다. 공개 배포·Git 게시 없음.

브라우저 실행은 기본 샌드박스의 Chromium 실행 제한으로 실패한 뒤 승인된 로컬 실행에서 검증했다. 검사 결과 화면 이미지를 정식 산출물로 추가하지 않았다.
