# AI 자료 등록·할일 배정

## 합의한 작업 방식

2026-10-04 요구사항 인터뷰에서 정한 목표는 부모의 제목 입력, QR 링크 복사,
날짜별 배정 작업을 줄이는 것이다. 우선 앱에 새 기능을 개발하지 않고,
Codex가 사진을 해석해 연결된 Supabase의 기존 자료·배정 테이블에 저장한다.
이 문서는 세션 초기화 후에도 유지할 작업 기준이다.

- 부모가 아동·용도(읽기, 정따, 그림책)별 책과 순서를 정한다.
- 표지·QR 사진을 책 순서대로 제공한다. 제목이나 일별 횟수를 다시 적게 하지 않는다.
- 부모가 시작 일요일과 1주 또는 2주를 지정한다. 일~금에 배정하고 토요일은 쉰다.
- 전체 묶음을 함께 처리하거나 특정 아동·용도 묶음만 처리할 수 있다.
- 사진 인식, 자료 등록, 루틴에 따른 배정을 이어서 처리한다.
- 확실한 정보는 요청 범위 안에서 처리하고, 불확실한 정보만 질문한다.
- 먼저 분석·검토를 요청하면 사진과 기존 데이터 조회로 등록안을 제시하고 DB에 저장하지 않는다.
  후속 실행 요청에서는 검토한 구성에 새로 지정한 날짜·링크·순서를 반영한다.
- 기존 배정과 겹치면 부모가 유지·교체를 선택한다. 완료 기록은 임의로 지우지 않는다.
- 루틴 변경은 새 배정부터 적용한다. 과거·기존 배정은 자동 변경하지 않는다.
- 현재 두 아동은 다른 책을 쓰지만 같은 책을 공유할 수 있다. 책은 부모 계정에 한 번
  등록하고 아동별 배정에서 참조한다. 기존 책 검색을 부모의 추가 작업으로 만들지 않는다.

폴더를 입력 수단으로 사용하는 방안은 가능하지만 구체적인 폴더 형식은 아직 확정하지
않았다. 폴더를 사용해도 사진과 아동·용도·책 순서를 전달하는 데 활용하고,
부모에게 책 제목·날짜·횟수를 매번 수동으로 작성하도록 요구하지 않는다.
폴더 감시, 상시 자동 실행, 앱 UI 개발은 현재 범위에 포함하지 않는다.

## 개선 과제 완료와 반복 운영

2026-11-01 부모 확인으로 스킬·루틴·배정 생성기 개선 과제를 완료했다.
이후 매주 자료 등록·할일 배정은 이 문서와 저장된 스킬·루틴을 사용하는 반복 운영이다.
완료 계획과 과거 배치 결과는 [archive](../plans/archive/ai-registration-assignment/plan.md)에
보존한다. 과거 배치의 앱 확인 미기록과 미실행 시험은 당시 이력이며, 개선 과제를
활성 상태로 유지하는 조건이 아니다.

## 현재 루틴

실행에 사용하는 규칙은
[routines.json](../.agents/skills/ewd-register-assign/references/routines.json)에 보관한다.
루틴을 변경할 때 이 설명과 규칙을 함께 수정한다. 아동 이름·ID는 첫 실제 배정에서
부모의 지정과 Supabase 조회를 통해 확인한다. 생성 순서만으로 첫째·둘째를 추정하지 않는다.

2026-10-04 책 검토에서 부모가 지정한 김지율은 앱 이름 `골든스피노`,
아동 ID `111e5fcd-be35-480f-8192-8eee41f03ef0`로 확인했다.
첫째·둘째 역할은 이 이름 연결만으로 확정하지 않는다.
이후 부모가 검토안에 이어 10월 11일 신규 배정을 요청하고 그림책 링크와 읽기 순서를
지정했다. 해당 배정에는 검토안의 둘째 1주 루틴을 적용했다.
다음 요청에서는 이 이름 연결과 합의했던 루틴을 복원하고 현재 부모 소유를 재확인한다.
이미 합의한 요청 범위는 반복해서 묻지 않는다. 적용했던 루틴과 가족 내 출생 순서는
구분하며, 책 수만으로 용도·역할·기간을 확정하지 않는다.

2026-10-04 김지온 후속 배정에서 앱 이름 `김지온 킹`, 아동 ID
`919b1219-6b55-479a-96cd-d00f362df9cb`의 부모 소유를 재확인하고 첫째 루틴을 적용했다.
부모가 읽기는 `The Minotaur` → `The Monster Gang` → `The Sorcerer's Apprentice`,
정따는 `The Maple Harvest` → `Henry and Mudge and Annie's Good Move` 순서로 지정했다.
부모의 최종 정정: 이번 두 정따 책에는 읽기 오디오가 없으므로 읽기를 제외한다.
정따 링크는 정따 필드에만 저장하며 정따·스스로 읽기 각 1회와 문제풀이를 유지한다.
이 규칙을 첫째 정따 루틴에 반영하고, 명시적으로 요청한 10월 11~16일의 정따 배정
6행에서 읽기를 제거했다. 두 책에 중복 저장했던 읽기 링크도 비웠다.

2026-10-18 신규 배정에서 같은 아동 ID와 부모 소유를 재확인했으며, 현재 앱 표시 이름은
`앤더 드래곤`이다. 이름 변경과 무관하게 확인된 동일 ID에 첫째 루틴을 적용했다.
2026-11-01 부모가 확인한 지온이의 퀴즈 규칙은 읽기책과 정따책에 문제풀이를
포함하고 그림책에는 포함하지 않는 것이다. 이는 첫째 루틴의 기존 설정과 같다.

| 용도 | 첫째 | 둘째 |
|---|---|---|
| 읽기 | 1권씩 2일. 1주 3권·2주 6권. 매일 읽기 1회 + 문제풀이 | 2권씩 3일. 1주 4권·2주 8권. 매일 각 책 읽기 1회 |
| 정따 | 1권씩 3일. 1주 2권·2주 4권. 기본: 매일 정따·스스로 읽기 각 1회 + 문제풀이 | 1권씩 6일. 1주 1권·2주 2권. 매일 읽기·정따·스스로 읽기 각 1회 |
| 그림책 | 2권씩 6일. 1주 2권·2주 4권. 매일 각 책 오디오 읽기 1회 | 첫째와 동일 |

2026-10-05 확인한 첫째 정따의 기본은 정따 링크 하나이며, 별도 읽기는 배정하지 않는다.
현재 ORT에만 별도 읽기 링크가 있는 예외가 있다. 이 조건은 나중에 바뀔 수 있으므로
시리즈명만으로 읽기를 자동 추가하지 않고, 해당 책의 링크와 합의된 배정 활동을 확인한다.
`routines.json`은 기본 루틴이며 책별 예외는 이 운영 문서와 부모의 최신 지정에 따라 적용한다.
링크 개수나 오디오 내용만으로 배정 활동을 늘리지 않는다.

둘째 정따는 2026-10-04 후속 대화에서 수정한 규칙이다. 이전의 2일 단위 단계별
횟수 규칙은 사용하지 않는다. 문제풀이는 첫째 읽기·정따를 배정하는 매일 포함한다.

용도와 앱의 활동 구분은 다음처럼 연결한다. `listen`의 화면 이름은 ‘읽기’이며
인터뷰에서 말한 오디오 듣기에 해당한다.

| 용도 | 활동 구분 | 과제 |
|---|---|---|
| 읽기 | `focusListen` (집중듣기) | `listen` |
| 정따 | `readAloud` (소리내어 읽기) | 첫째 기본: `shadow`, `self`; 둘째: `listen`, `shadow`, `self` |
| 그림책 | `englishPicture` (영어 그림책) | `listen` |

## 사진과 링크

- 대부분의 책에 있는 표지·QR 번호로 사진을 연결한다. 앞자리 0을 제외한
  `06873`과 `6873`은 같은 번호로 볼 수 있다. 번호는 배정 순서를 결정하지 않는다.
- `English w. M 29`는 모든 책에 붙은 공통 스티커라 책별 시리즈 판단에 쓰지 않는다.
- 시리즈 입력값과 배정 용도는 별개다. 사진에서 시리즈를 확인하지 못하면 부모가
  지정한 묶음 이름을 사용한다. 이번 Leo의 시리즈 입력값은 ‘그림책’이다.
- 일부 책만 QR이 두 개 있다. QR 옆 문구와 부모의 용도 지정으로 읽기·정따를 구분한다.
- QR은 우선 무료 디코더로 처리한다. 실제 Leo 사진은 원본에서 jsQR·ZXing 모두
  실패했지만 전체 사진을 가로·세로 각각 1/4로 줄이면 두 디코더 모두 성공했다.
- QR 원문에 `URL:`이 있으면 실제 HTTP(S) 주소를 추출한다. 디코더 간 결과가 다르면
  확정하지 않는다. 실패하면 인식한 정보는 유지하고 실패한 링크만 부모에게 받는다.
- 부모가 직접 준 HTTP(S) 읽기·정따 링크도 사용한다. YouTube 링크와 쿼리 매개변수를
  그대로 보존하며 QR 사진을 추가 요구하지 않는다. 주소 인식과 실제 재생 확인은 구분한다.
- 김지율 사진에서는 전체 사진 처리로 QR 3개, 영역 자르기·축소·이진화로 나머지
  3개를 추출했다. 재사용 도구와 입력·재시도 방법은
  [사진 처리 참조](../.agents/skills/ewd-register-assign/references/photo-processing.md)에 보관한다.
- 표지는 스킬의 로컬 Sharp 도구로 최대 변 960px, JPEG 품질 72로 압축하고
  기존 방식대로 `books.cover`에 data URL을 저장한다. 앱의 압축 코드는 변경하지 않는다.
  [단일 배치 준비](../.agents/skills/ewd-register-assign/references/batch-preparation.md)에
  명세·실행·해시 검증·결과 기록 절차를 둔다. 압축에 브라우저 자동화는 사용하지 않는다.
- 표지 외곽 맞춤은 부모가 맡는다. 스킬은 제공된 표지 파일 전체를 비율 유지·EXIF 방향
  반영·크기 축소·JPEG 인코딩으로 압축하고 입력 파일을 보존한다. 표지 배경 자르기·
  원근 보정·별도 보정본 생성과 검토는 수행하지 않는다. 사용자가 맞춘 파일도 단일
  `sourceCover`로 입력한다. 저장 후 `books.cover`의 길이와 해시를 압축 후보와 비교한다.
- 정따용 QR에 읽기와 정따 오디오가 모두 포함되는 사례를 확인했다. 같은 URL을 두
  필드에 넣는 것은 읽기·정따가 모두 합의된 배정 활동이고 해당 책의 공용 링크임이
  확인된 경우에만 한다. 현재 앱은 읽기·정따
  링크를 각 필드에서 가져오며 빈 읽기 링크를 정따 링크로 자동 대체하지 않는다.

## 처리·검증 기준

### Supabase 인증

이 Linux 작업 환경의 관리용 PAT는 `~/.config/supabase/access-token`에 있다.
2026-11-22 이 토큰으로 공식 Management API의 프로젝트 조회와 DB 조회가
성공했으며, 대상은 `english-with-dad` (`yocdammswepuwyvzydra`)로 확인했다.
직접 DB 작업에서는 이 파일을 먼저 확인하고, 토큰을 프로세스 내부에서 읽어
`https://api.supabase.com/v1/` 요청의 `Authorization: Bearer` 헤더에만 넣는다.
CLI를 쓸 때는 해당 프로세스의 `SUPABASE_ACCESS_TOKEN` 환경변수로 전달한다.
토큰 값은 출력, 명령 인수, 저장소, 앱의 `.env.local`에 복사하지 않는다.

먼저 `GET /v1/projects`로 인증과 대상 프로젝트를 확인한 뒤,
`POST /v1/projects/{ref}/database/query`에 `query`와 `read_only: true`를 보내
필요한 데이터와 `owner_user_id`를 조회한다. 쓰기는 사용자가 요청한 범위에서만
수행하고 결과를 다시 조회한다. PAT의 관리 권한이 가족별 데이터 범위를 대신하지 않는다.
401/403이면 상태와 원인을 확인하고 중단하며, MCP OAuth 저장소를 뒤져 다른 경로에
재사용하거나 차단된 요청을 반복하지 않는다. 샌드박스 DNS/네트워크 제한은 인증 실패와
구분하고, 필요한 네트워크 권한만 요청한다.

공식 근거: [Management API 인증](https://supabase.com/docs/reference/api/introduction),
[Personal Access Tokens](https://supabase.com/docs/guides/platform/personal-access-tokens).

### 저장 전후 확인

한 번에 약 20권, 월 약 40권을 기준으로 한다. QR 20개 중 15~17개 이상 자동 처리하고,
실패한 3~5개 링크는 수동 보완하는 수준을 목표로 한다. 사진 제공 후 인식·배정에
2~5분 정도 기다릴 수 있다. 한 장의 성공으로 전체 인식률을 검증했다고 보고하지 않는다.

앱 구현을 다시 검토할 때는 Google 무료 티어를 우선 비교하되 개발·유지 부담이 커지면
소액 GPT API 비용을 허용한다. 현재 직접 처리 방식에서는 별도 API 선택·구매를 진행하지 않는다.

저장 전에 대상 프로젝트·부모 계정·아동 소유·자료 소유와 활성 상태·필요한 오디오를
확인한다. 자료 중복 및 아동·활동 구분·기간의 기존 배정을 다시 조회한다.
배정 스크립트는 날짜별 행만 생성하며 DB에 접속하거나 저장하지 않는다.

저장 후에는 행을 재조회해 소유·날짜·자료·활동·횟수·퀴즈와 행 수를 비교한다.
앱에서 아동 할일 표시와 오디오 실행도 확인한다. 로그인 세션이 없으면 저장 데이터
검증과 로컬 화면 확인을 실제 로그인 검증과 구분해 보고하고 부모의 화면 확인을 받는다.
부분 실패나 저장 응답 불명확 시 먼저 재조회하고 확인된 누락만 재시도한다.
표지 포함 데이터가 도구 출력 한도를 넘으면 분할 전달 후 길이·해시와 JSON 완전성을
확인한다. 상세 절차는 위 사진 처리 참조를 따른다.

## 진행 상태

- 완료: 부모 요청에 따라 지온의 2026-12-06~12-11 및 2026-12-13~12-18 그림책
  배정을 각 주의 3권을 매일 읽기 1회씩으로 조정했다. 기존 그림책 배정 12건을
  유지하고 빠진 24건을 추가했다. 재조회로 12일 모두 하루 3권과 문제풀이 비활성을
  확인했다.

- 완료: 지율의 2026-12-13~18 학습에 읽기·정따 책 4권을 신규 등록하고
  33건을 배정했다. 읽기는 일~화 마지막 I Can Read 두 권
  `Pete the Cat: Rocking Field Day`·`Pete the Cat’s Family Road Trip`을
  각 1회씩, 수~금 `The Great Big Turnip`을 매일 1회씩 배정했다.
  부모가 I Can Read 종료 후에는 한 권을 사흘 동안 읽는다고 지정했다.
  정따 `The Barbecue`는 일~금 읽기·정따·스스로 읽기 각 1회다.
  그림책 `Goodnight, Mr Panda`·`We Love You, Mr Panda`·`Thank You, Mr Panda`는
  세 권 모두 일~금 매일 각 1회다. 첫 책은 기존 오디오를, 뒤 두 책은 부모가
  제공한 YouTube 주소를 사용했다. 퀴즈와 토요일 배정은 없다.

- 완료: 지온의 2026-12-13~12-18 학습에 신규 책 8권과 배정 18건을 저장했다.
  읽기는 표지 18→20번 순서로 `Horrid Henry’s Christmas Presents`,
  `Moody Margaret’s Makeover`, `Horrid Henry and the Bogey Babysitter`를
  권당 이틀씩 배정했다. 정따는 표지 16→17번 순서로
  `Henry and Mudge in the Family Trees`, `Henry and Mudge: The First Book`을
  권당 사흘씩 배정했다. 그림책은 `I Can Explain`, `The Word Collector`,
  `Pass It On`을 권당 이틀씩 배정하고 부모가 제공한 YouTube 주소를 순서대로 연결했다.
  매일 읽기와 정따에 문제풀이를 포함했고, 정따는 스스로 읽기 1회를 포함했다.
  저장 후 책 정보와 표지 해시, 링크 8개, 배정 18건 전체를 재조회해 확인했다.
  로그인한 앱의 표시와 실제 재생은 미확인이다.

- 완료: 지율의 2026-12-06~12-11 학습에 신규 배정 24건을 저장했다.
  읽기는 일~화 `Pete the Cat and the Cool Caterpillar`와
  `Pete the Cat’s Groovy Bake Sale`, 수~금 `Pete the Cat and the Wright Brothers`와
  `Pete the Cat Goes Camping`을 매일 각 1회 배정했다. 정따 `Kipper the Clown`은
  일~금 읽기·정따·스스로 읽기 각 1회다. 그림책은 처음에
  `Please Mr Panda`·`I’ll Wait, Mr Panda`·`Ketchup on Your Cornflakes?`를
  하루 한 권씩 이틀간 배정했다. 부모 요청으로 그림책 할 일 12건을 추가해
  세 권 모두 일~금 매일 각 1회가 됐다. 기존 24건을 포함해 이 주 배정은
  총 36건이다. 두 주의 최종 배정 69건과 새로 등록한 책 4권을 재조회로
  검증했다. 퀴즈와 토요일 배정은 없다.

  2026-12-06 지율의 학습 스캔에서 읽기책 4권, 정따
  `Kipper the Clown`, 그림책 `I’ll Wait, Mr Panda`를 신규 등록했다.
  기존 `Please Mr Panda`에는 부모가 제공한 읽기 링크를 추가했고,
  `Ketchup on Your Cornflakes?`는 기존 자료와 오디오를 재사용한다.
  `Pete the Cat and the Wright Brothers`는 QR의 제목과 오디오로 등록한 뒤
  부모가 보내준 03553번 표지 사진을 추가했다. 8권의 자료·오디오·표지 정보를
  재조회로 확인했다. 로그인 앱 표시와 실제 재생은 미확인이다.

- 완료: 지온의 2026-12-06~12-11 학습에 신규 책 8권과 배정 18건을 저장했다.
  읽기는 표지 15→17번 순서로 `Horrid Henry Meets the Queen`,
  `Horrid Henry’s Sports Day`, `Moody Margaret Casts a Spell`을 권당 이틀씩 배정했다.
  정따는 표지 14→15번 순서로 `Henry and Mudge and the Bedtime Thumps`,
  `Henry and Mudge and the Best Day of All`을 권당 사흘씩 배정했다.
  그림책은 촬영 순서로 `Almost Anything`, `Sleepy Bears`, `That’s Not Fair`를
  권당 이틀씩 배정하고 읽기 링크 필드에 임시 텍스트 `blank`를 저장했다.
  이후 부모가 제공한 YouTube 주소로 그림책 3권의 읽기 링크를 교체하고 재조회로 확인했다.
  매일 읽기와 정따에 문제풀이를 포함하고 정따에는 스스로 읽기를 추가했다.
  읽기·정따·스스로 읽기·그림책은 각 1회이며 그림책에는 문제풀이가 없다.
  등록 직전 지온과 부모 소유, 중복 자료, 배정 기간 충돌을 확인했다. 저장 후 책 정보,
  표지 길이·SHA-256, 배정 18건 전체 필드를 재조회해 일치함을 확인했다.
  로그인한 앱의 표시와 실제 재생은 미확인이다.

- 완료: 부모의 `books/지율` 다음 주 학습 등록 요청으로 지율(아동 ID
  `111e5fcd-be35-480f-8192-8eee41f03ef0`, 앱 이름 `골든투슬리스`)의 신규 책 5권,
  기존 그림책 2권 재사용 및 2026-11-29~12-04 배정 30행을 저장했다.
  읽기는 표지 15→18번 순서로 일~화 `Pete the Cat: Snow Daze`·
  `Pete the Cat Saves Up`, 수~금 `Pete the Cat: Scaredy Cat!`·
  `Pete the Cat: Super Pete`를 매일 각 1회 배정했다. 정따 `On the Sand`는
  매일 읽기·정따·스스로 읽기 각 1회, 그림책 `Max's Birthday`·`Max's Bedtime`은
  매일 읽기 각 1회다. 퀴즈는 모두 비활성이며 토요일 배정은 없다.
  그림책은 기존 표지·자료 번호 06168·06161로 동일 자료임을 확인해 기존 링크와
  표지를 유지했다. QR 6개를 모두 인식했고 저장 직전 프로젝트·부모·아동 소유,
  책 중복과 주간 배정 충돌을 확인했다. 신규 표지 전체를 최대 변 960px·JPEG 품질
  72로 압축했다(639~831×960px, 각 137,434~187,048B). 저장 후 책 메타데이터,
  신규 표지 길이·SHA-256 및 배정 30행 전체 요청 필드가 후보와 일치함을
  재조회로 검증했다. 실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-11-29.json).

- 완료: 부모 요청과 날짜·구성 확인에 따라 지온(아동 ID
  `919b1219-6b55-479a-96cd-d00f362df9cb`)의 신규 책 5권 등록, 기존 `Moon!` 1권
  재사용 및 2026-11-29~12-04 배정 24행을 저장했다. 읽기는 표지 번호 12→13→14
  순서로 일~월 `Moody Margaret’s School`, 화~수 `Horrid Henry’s Rainy Day`,
  목~금 `Horrid Henry’s Author Visit`를 매일 읽기 1회와 문제풀이로 배정했다.
  정따 `Henry and Mudge and the Snowman Plan`은 이번 배치의 명시적 예외로 일~금
  6일간 정따·스스로 읽기 각 1회와 문제풀이를 배정했다. 영구 기본 루틴은 유지한다.
  그림책 `Moon!`·`Mars! Earthlings Welcome`은 매일 읽기 각 1회이며 문제풀이는 없다.
  토요일 배정은 없다. QR 6개를 모두 인식했고 기존 Moon의 링크 일치를 확인했다.
  저장 직전 프로젝트·부모 소유·아동·책 중복·기간 충돌을 확인했다. 신규 표지 전체를
  최대 변 960px·JPEG 품질 72로 압축했다(650~960px 폭, 각 143,008~180,657B).
  저장 후 책 메타데이터·신규 표지 길이·SHA-256 및 배정 24행 전체 필드가 후보와
  일치함을 독립 재조회로 검증했다. 실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jion-registration-result-2026-11-29.json).

- 완료: 부모 요청으로 지율(아동 ID `111e5fcd-be35-480f-8192-8eee41f03ef0`, 현재 앱 이름
  `골든투슬리스`)의 지난주 11월 15~20일 배정 30행·과제 42회 모두 완료를 확인하고,
  신규 책 5권 등록·기존 그림책 2권 재사용 및 2026-11-22~27 배정 30행을 저장했다.
  읽기는 사진의 11~14번 순서로 일~화 `Pete the Cat's Trip to the Supermarket`·
  `Pete the Cat: Scuba-Cat`, 수~금 `Pete the Cat's Train Trip`·
  `Pete the Cat: Sir Pete the Brave`를 매일 각 1회 배정했다. 정따 `The Duck Race`는
  매일 읽기·정따·스스로 읽기 각 1회, 그림책 `Max's Toys`·`Max's Breakfast`는
  매일 읽기 각 1회다. 퀴즈는 모두 비활성이며 토요일 배정은 없다.
  기존 `Max's Blackfast`는 표지와 자료 번호 `06164`로 `Max's Breakfast`와 같은 책임을
  확인해 제목·링크를 수정하지 않고 재사용했다. 두 그림책 모두 기존 표지·오디오를 유지했다.
  배정에 필요한 QR 6개를 인식했고, 저장 직전 프로젝트·부모 소유·중복·기간 충돌을
  확인했다. 신규 표지 전체를 최대 변 960px·JPEG 품질 72로 압축했다
  (640~834×960px, 각 140,934~181,172B). 저장 후 책 메타데이터·표지 길이·SHA-256과
  배정 30행 전체 요청 필드가 후보와 일치함을 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-11-22.json).

- 완료: 부모 요청으로 지온(아동 ID `919b1219-6b55-479a-96cd-d00f362df9cb`)의
  신규 책 5권, 기존 `Pluto!` 1권 재사용 및 2026-11-22~27 배정 24행을 저장했다.
  이번 배치의 읽기는 1권씩 이틀로 지정해 일~월 `Horrid Henry's Nits`, 화~수
  `Horrid Henry and Moody Margaret`, 목~금 `Horrid Henry's Thank You Letter`를
  매일 읽기 1회와 문제풀이로 배정했다. 정따는 부모가 이번 1권을 일주일간 하도록
  지정해 `Henry and Mudge and the Forever Sea`를 일~금 매일 정따·스스로 읽기
  각 1회와 문제풀이로 배정했다. 이는 이번 배치의 예외이며 영구 기본 루틴은 유지한다.
  그림책 `Pluto!`·`Our Planet! There's No Place Like Earth`는 매일 읽기 각 1회,
  문제풀이 없이 배정했다. 토요일 배정은 없다. QR 6개를 인식했고 기존 Pluto의 링크가
  일치함을 확인했다. PAT로 프로젝트·소유·중복·기간 충돌을 저장 직전 재확인했다.
  제공된 전체 표지를 최대 변 960px·JPEG 품질 72로 압축했고, 저장 후 책 메타데이터·
  표지 길이·SHA-256 및 배정 24행 전체 요청 필드가 후보와 일치함을 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jion-registration-result-2026-11-22.json).

- 완료: 부모가 2026-11-08 검토안을 승인한 지온(`앤더 드래곤`)의 신규 책 10권과
  2026-11-15~20 배정 24행을 저장했다. 읽기는 이번 배치에도 하루 1권씩
  `Horrid Henry's Holiday` → `Horrid Henry's Underpants` → `Horrid Henry Gets Rich Quick`
  → `Horrid Henry and the Football Fiend` → `Horrid Henry's Car Journey` →
  `Horrid Henry Reads a Book` 순서로 매일 읽기 1회와 문제풀이를 배정했다.
  정따는 일~화 `Henry and Mudge and the Sneaky Crackers`, 수~금
  `Henry and Mudge in Puddle Trouble`을 매일 정따·스스로 읽기 각 1회와 문제풀이로
  배정했다. 그림책 `Mr Tick the Teacher`·`Mr Creep the Crook`은 매일 읽기 각 1회,
  문제풀이 없이 배정했다. 토요일 배정은 없다. QR 10개를 모두 인식했고 저장 직전
  소유·중복·배정 충돌을 재확인했다. 제공된 표지 전체를 최대 변 960px·JPEG 품질
  72로 압축했다(631~723×960px, 각 118,748~184,913B). 저장 후 책 메타데이터·
  표지 길이와 SHA-256·배정 전체 필드가 후보와 일치함을 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jion-registration-result-2026-11-15.json).
- 완료: 부모가 2026-11-08 검토안을 승인한 지율(`골든스피노`)의 신규 책 7권과
  2026-11-15~20 배정 30행을 저장했다. 읽기는 일~화
  `Pete the Cat and the Tip-Top Tree House`·`Pete the Cat: A Pet for Pete`,
  수~금 `Pete the Cat and the Bad Banana`·`Pete the Cat's Not So Groovy Day`를
  매일 각 1회 배정했다. 정따 `Got a Job?`은 매일 읽기·정따·스스로 읽기 각 1회,
  그림책 `Scary Party`·`Dear Zoo`는 매일 읽기 각 1회다. 퀴즈는 모두 비활성이며
  토요일 배정은 없다. 원본 사진 복원 후 제공된 표지 전체를 최대 변 960px·JPEG
  품질 72로 압축했다(645~931×960px, 각 115,810~189,436B). 저장 직전 소유·중복·
  배정 충돌을 확인했고, 저장 후 책 메타데이터·표지 길이와 SHA-256·배정 전체 필드를
  재조회해 후보와 일치함을 확인했다. 실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-11-15.json).
- 완료: 김지온(`앤더 드래곤`)의 신규 책 10권과 2026-11-08~13 배정 24행을 저장했다.
  부모가 검토안을 승인해 이번 배치의 읽기는 지난주처럼 하루 1권씩 적용했다.
  일~금 순서는 `Nate the Great and the Phony Clue` → `Nate the Great and the Missing Key`
  → `Nate the Great and the Snowy Trail` → `Nate the Great and the Lost List`
  → `Don't Be Horrid, Henry!` → `Horrid Henry's Birthday Party`이며 매일 읽기 1회와
  문제풀이를 포함한다. 이는 이번 배치의 합의이며 첫째 읽기의 영구 기본 루틴 변경은 아니다.
  정따는 일~화 `Henry and Mudge and the Tumbling Trip`, 수~금
  `Henry and Mudge Take the Big Test`를 매일 정따·스스로 읽기 각 1회와 문제풀이로 배정했다.
  그림책 `Mrs Wobble the Waitress`·`Mrs Lather's Laundry`는 매일 읽기 각 1회,
  문제풀이 없이 배정했다. 토요일 배정은 없다. QR 10개를 모두 인식했고 저장 직전
  소유·중복·주간 배정 충돌을 확인했다. 표지 전체를 최대 변 960px·JPEG 품질 72로
  압축했으며(640~722×960px, 각 122,008~179,724B), 저장한 책 메타데이터·표지
  길이·SHA-256과 배정 전체 필드가 후보와 일치함을 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jion-registration-result-2026-11-08.json).
- 완료: 김지율(`골든스피노`)의 신규 책 7권과 2026-11-08~13 배정 30행을 저장했다.
  읽기는 일~화 `Pete the Cat: Pete at the Beach`·`Pete the Cat and the Lost Tooth`,
  수~금 `Pete the Cat and the Surprise Teacher`·`Pete the Cat: Too Cool for School`을
  매일 각 1회씩 배정했다. 정따 `The Odd Egg`는 매일 읽기·정따·스스로 읽기 각 1회,
  그림책 `Hello, Goodbye`·`Dinosaur Roar!`는 매일 읽기 각 1회다. 퀴즈는 모두 비활성이며
  토요일 배정은 없다. 부모가 검토안을 승인한 후 소유·책 중복·주간 배정 충돌을 확인했고,
  QR 8개를 모두 인식했다. 제공된 표지 전체를 압축했으며, 저장한 책 메타데이터·표지
  길이·SHA-256과 배정 전체 필드가 후보와 일치함을 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생은 미확인이다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-11-08.json).
- 완료: 2026-10-21 부모 요청으로 김지온·김지율의 10월 21~23일 배정 27행을
  각각 하루 뒤인 10월 22~24일로 이동했다(지온 12행·지율 15행). 수정 전 완료·오디오
  실행 기록과 토요일 기존 배정은 0건이었다. 기존 ID·책·활동·과제·횟수·퀴즈를 유지하고
  날짜만 수정했으며, 재조회로 모든 필드와 범위 밖 배정의 해시 불변을 검증했다.
  실제 로그인 앱 표시는 미확인이다.
  [날짜 이동 결과와 ID](../plans/archive/ai-registration-assignment/assignment-reschedule-result-2026-10-21.json).
- 완료: 김지온(현재 앱 이름 `앤더 드래곤`)과 김지율(`골든스피노`)의 2026-10-25
  시작 신규 배치 12권과 배정 42행을 저장했다. 표지 외곽을 원근 보정한 뒤 앱 압축
  규격을 적용했고, 신규 책 중복·10월 25~30일 배정 충돌이 없음을 확인했다. 부모가
  `Henry and Mudge and the Starry Night`의 정따 링크와 `A Very Mercy Christmas`의
  읽기 링크를 정정한 뒤 책 메타데이터·표지 길이·해시와 배정 전체 필드를 재조회해
  후보와 일치함을 확인했다. 부모의 최종 순서 정정에 따라 지온 읽기는 일~월
  `Stories of Wizards`, 화~수 `Nate the Great`, 목~금
  `Nate the Great and Me: The Case of the Fleeing Fang`으로 변경했다. 수정 전 진행
  기록 0건을 확인했고 수정 후 6행 전체 필드를 재검증했다. 지온 24행·지율 18행이며
  토요일 배정은 없다.
  [등록·배정 결과와 ID](../plans/archive/ai-registration-assignment/combined-registration-result-2026-10-25.json).
- 완료: 김지온(현재 앱 이름 `앤더 드래곤`)의 신규 책 6권 등록, 기존
  `Diary of a Spider` 1권 재사용 및 2026-10-18~23 신규 배정 24행 저장. 정따는
  일~화 `Henry and Mudge and the Tall Tree House`, 수~금
  `Henry and Mudge and the Wild Wind`를 매일 정따·스스로 읽기 각 1회와 문제풀이로
  배정했다. 읽기는 일~월 `The Story of Chocolate`, 화~수
  `The Story of Toilets, Telephones & Other Useful Inventions`, 목~금
  `The Twelve Dancing Princesses`를 매일 1회와 문제풀이로 배정했다. 그림책
  `Diary of a Spider`와 `Diary of a Fly`는 매일 읽기 각 1회, 문제풀이 없이 배정했다.
  토요일 배정은 없다. QR 7개를 모두 인식했고 주간 배정 충돌은 0건이었다. 기존
  `Diary of a Spider`의 YouTube 읽기 링크는 부모 요청에 따라 새 QR의 Naver 링크로
  교체했다. 이 책의 과거 배정 3행은 유지했고 완료·오디오 실행 기록은 0건이었다.
  표지·책 메타데이터와 배정 전체 필드를 재조회로 검증했다. 실제 로그인 앱 표시·오디오
  재생의 부모 확인은 남아 있다.
  [저장 결과와 ID](../plans/archive/ai-registration-assignment/jion-assignment-result-2026-10-18.json).
- 완료: 김지율(골든스피노)의 5권 신규 등록 및 2026-10-18~23 신규 배정 18행 저장.
  정따 `The Toys' Party`는 매일 읽기·정따·스스로 읽기 각 1회, 읽기는 일~화
  `Monkey See, Monkey Do`·`Teddy Bear for Sale`, 수~금 `We Love the Dirt`·
  `Busy Bunnies' Five Senses`를 각 1회씩 배정했다. 퀴즈는 모두 비활성이고
  토요일 배정은 없다. QR 6개를 모두 인식했으며 신규 책 중복·주간 배정 충돌은 0건이었다.
  표지·책 메타데이터와 배정 전체 필드를 후보와 재조회 결과로 대조해 일치함을 확인했다.
  후속 요청으로 그림책 `You and Me`와 `Five Little Pumpkins` 2권을 추가 등록하고
  같은 기간 매일 읽기 각 1회, 문제풀이 없이 12행을 추가 배정했다. 원본 표지의 주변
  배경을 제거하도록 원근 보정한 뒤 앱 규격으로 압축했으며, 두 책과 12행 전체 필드 및
  표지 길이·해시가 후보와 일치했다. 해당 주차 합계는 신규 책 7권·배정 30행이다.
  실제 로그인 앱 표시·오디오 재생의 부모 확인은 남아 있다.
  [읽기·정따 저장 결과](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-10-18.json),
  [그림책 저장 결과](../plans/archive/ai-registration-assignment/jiyul-picture-assignment-result-2026-10-18.json).
- 완료: 김지온(김지온 킹)의 신규 책 6권 등록, 기존 `Leo a ghost story` 1권 재사용 및
  2026-10-11~16 신규 배정 24행 저장. 읽기는 일~월 `The Minotaur`, 화~수
  `The Monster Gang`, 목~금 `The Sorcerer's Apprentice`를 매일 1회와 문제풀이로 배정했다.
  정따는 일~화 `The Maple Harvest`, 수~금 `Henry and Mudge and Annie's Good Move`를
  매일 정따·스스로 읽기 각 1회와 문제풀이로 배정했다. 그림책 `Leo a ghost story`와
  `The Dot`은 매일 읽기 각 1회, 문제풀이 없이 배정했다. 토요일 배정은 없다.
  QR 7개를 모두 인식했으며 신규 책 중복·주간 배정 충돌은 0건이었다.
  표지·책 메타데이터와 배정 전체 필드를 재조회로 검증했다. 기존 Leo는 수정하지 않았다.
  부모의 최종 정정에 따라 정따 6행에서 읽기를 제외하고 두 책의 잘못된 읽기 링크를
  비웠다. 수정 전 완료·오디오 실행 기록은 0건이었고 수정 후 배정 24행·책 7권을 재검증했다.
  실제 로그인 앱 표시·오디오 재생의 부모 확인은 남아 있다.
  [저장 결과와 ID](../plans/archive/ai-registration-assignment/jion-assignment-result-2026-10-11.json).
- 완료: 김지율(골든스피노)의 7권 신규 등록 및 2026-10-11~16 신규 배정 30행 저장.
  읽기는 일~화 `My Dog Talks`·`My Tooth Is About to Fall Out`, 수~금
  `Willie's Wonderful Pet`·`Monster Money`를 각 1회씩 배정했다.
  정따 `What Is It?`는 매일 읽기·정따·스스로 읽기 각 1회, 그림책
  `Hondo & Fabian`·`Spot Goes to School`은 제공된 YouTube 링크로 매일 읽기 각 1회다.
  퀴즈는 모두 비활성이고 토요일 배정은 없다. 해당 기간 기존 배정은 0행이었다.
  표지·책 메타데이터·배정 30행의 모든 요청 필드를 재조회로 검증했다.
  실제 로그인 앱 표시·오디오 재생의 부모 확인은 남아 있다.
  [저장 결과와 ID](../plans/archive/ai-registration-assignment/jiyul-assignment-result-2026-10-11.json).
- 완료: 김지율(골든스피노)의 `books/` 사진 12장 검토. 7권의 표지와 QR 6개를
  인식했고 기존 자료와 제목·링크 일치가 없음을 확인했다. 그림책 2권의 QR·링크는
  미제공이다. 실제 등록·배정은 하지 않았다.
  [등록 검토](../plans/archive/ai-registration-assignment/jiyul-books-review-2026-10-04.md).
- 완료: Supabase `english-with-dad` 연결 및 부모 계정의 기존 자료 확인.
- 완료: Leo a ghost story 사진 매칭·QR 주소 추출.
- 완료: Leo 등록, 표지와 저장 정보 재조회, 부모가 앱에서 등록 결과 확인.
  책 ID: `dc479861-5201-4d28-bb03-c5092f8e4373`.
- 과거 미실행 시험: 김지온(앱 이름 김지온 킹)의 Leo 그림책 한 권을 2026-10-04~09 매일 읽기
  1회씩 배정하는 시험. 후보 6행을 검증했으며 기존 Chester·Pumpkin soup의
  그림책 배정 12행과 겹쳐 부모의 처리 선택을 기다린다. 아직 배정은 저장하지 않았다.
- 완료: 재사용 스킬과 배정 생성기 작성, 배정 테스트 19개·스킬 형식·문서 참조 검증,
  프로젝트 전체 `npm run verify` 통과.

## 사용

[$ewd-register-assign](../.agents/skills/ewd-register-assign/SKILL.md)에 등록·배정 절차가 있다.
예: ‘둘째 정따 사진을 순서대로 줬어. 10월 11일부터 1주 등록하고 배정해 줘.’
아동·용도·시리즈·순서·기간이 이미 명확하면 반복해서 묻지 않는다.
