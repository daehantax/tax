# tax
## 공통 디자인 (2026.12)

- `css/site.css` — 모든 페이지가 불러오는 공통 색·글꼴·상단 메뉴 꾸밈 (남색 한 가지 + 회색 단계)
- `js/site-menu.js` — **메뉴 목록 한 곳 관리**. 도구를 추가할 때 여기 한 줄만 넣으면 홈 카드와 상단 메뉴에 같이 나옵니다.
- `js/site-nav.js` — 모든 페이지 맨 위에 상단 메뉴를 그립니다.
- 새 페이지를 만들 때: `</head>` 앞에 `<link rel="stylesheet" href="(상대경로)css/site.css">`, `<body>` 바로 뒤에 `site-menu.js`, `site-nav.js` 두 줄을 넣습니다.
