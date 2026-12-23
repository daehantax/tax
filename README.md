# tax
## 공통 디자인 (2026.12)

- `css/site.css` — 모든 페이지가 불러오는 공통 색·글꼴·메뉴 꾸밈 (남색 한 가지 + 회색 단계)
- `js/site-menu.js` — **메뉴 목록 한 곳 관리**. 도구를 추가할 때 여기 한 줄만 넣으면 홈 카드와 메뉴에 같이 나옵니다.
- `js/site-nav.js` — 모든 페이지에 메뉴를 그립니다 (PC는 왼쪽 세로, 좁은 화면은 위쪽 「메뉴」 버튼).
- 새 페이지를 만들 때: `</head>` 앞에 `<link rel="stylesheet" href="(상대경로)css/site.css">`, `<body>` 바로 뒤에 `site-menu.js`, `site-nav.js` 두 줄을 넣습니다.


## 법인설립 의뢰서 (`corp/`)

- `corp/index.html` — 고객이 작성하는 화면. 상단 메뉴가 없고, 입력값은 고객 기기에만 저장됩니다(서버 전송 없음).
- `corp/review.html` — 직원용. 고객 링크 복사 → 받은 PDF 불러오기 → 자동 점검 → 법무사 안내 문구·검토본 PDF.
- `corp/check.js` — 과점주주·과밀억제권역·등록면허세 등 **점검 기준**. 법이 바뀌면 이 파일만 고칩니다.
- `corp/corp.js` / `corp/corp.css` — 두 화면이 함께 쓰는 동작과 꾸밈.
- `corp/vendor/` — PDF 제작 라이브러리 jsPDF, html2canvas (MIT).
- PDF 파일의 '키워드' 속성에 입력값이 들어 있어 검토 화면에서 다시 불러올 수 있습니다. 다른 프로그램으로 다시 저장한 PDF는 불러오지 못할 수 있습니다.
