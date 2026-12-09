# 인사노무도우미 (노무 도구)

| 파일 | 역할 |
| --- | --- |
| `index.html` | 도구 선택 첫 화면 |
| `calculator.html` + `js/calculator.js` | 임금·수당 계산기 화면 (5개 탭) |
| `contract.html` + `js/contract.js` | 근로계약서 생성기 |
| `rules.html` + `js/rules-doc.js` | 간이 취업규칙 + 부속 서식 생성기 |
| `js/rules.js` | **법령 기준값** — 최저임금이 바뀌면 이 파일만 고치면 됨 |
| `js/calc.js` | 통상임금·가산수당·주휴·최저임금 계산 함수 (화면과 분리) |
| `js/leave.js` | 연차 발생·미사용수당·사용촉진 일정 계산 |
| `js/help.js` | ? 버튼 설명 문구 |
| `js/common.js` | 공통 설정(연도·5인 여부), ? 창, 입력값 저장 |
| `js/docmodel.js` | 문서 블록 → 화면 미리보기 / DOCX 변환 |
| `vendor/docx-9.16.2.iife.js` | DOCX 생성 라이브러리 (MIT) |
| `tests/calc.test.js` | 검증 케이스 — `node 인사노무/tests/calc.test.js` 또는 `tests/test.html` 열기 |

기준일: 2026-12-10. 작업지시서: 「노무 계산기·근로계약서·취업규칙 제작 작업지시서」
