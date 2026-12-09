/* 검증 케이스 T1~T16 (작업지시서 3-7)
   실행: node 인사노무/tests/calc.test.js
   브라우저: 인사노무/tests/test.html 을 열면 같은 결과가 표로 나옵니다. */
(function (root) {
  var isNode = typeof module !== 'undefined' && module.exports;
  var C = isNode ? require('../js/calc.js') : root.LaborCalc;
  var L = isNode ? require('../js/leave.js') : root.LaborLeave;
  var R = isNode ? require('../js/rules.js') : root.LABOR_RULES;

  var hourly290 = C.hourlyWage(2900000, 209).raw;
  var leaveBase = { asOf: '2026-12-10', mode: 'hire', weeklyHours: 40, dailyHours: 8, hourly: 10000 };
  function leave(o) { return L.calcLeave(Object.assign({}, leaveBase, o)); }

  var cases = [
    ['T1', '주 40시간 → 월 기준시간 209', function () { return C.monthlyBaseHours({ weeklyHours: 40 }).hours; }, 209],
    ['T2', '월 290만원 → 통상시급 13,875원', function () { return C.hourlyWage(2900000, 209).display; }, 13875],
    ['T3', '연장 2시간', function () { return C.premiumSimple({ hourly: hourly290, overtime: 2 }).total; }, 41627],
    ['T4', '연장 겸 야간 2시간', function () { return C.premiumSimple({ hourly: hourly290, overtime: 2, night: 2 }).total; }, 55503],
    ['T5', '휴일 10시간', function () { return C.premiumSimple({ hourly: hourly290, holidayWithin8: 8, holidayOver8: 2 }).total; }, 222010],
    ['T6', '2026 최저 월급', function () { return C.hourlyToMonthly(R.minimumWage[2026], 209); }, 2156880],
    ['T7', '2027 최저 월급', function () { return C.hourlyToMonthly(R.minimumWage[2027], 209); }, 2236300],
    ['T8', '시급 10,320원 주 20시간 주휴수당', function () { return C.weeklyHolidayPay({ hourly: 10320, weeklyHours: 20 }).weekly; }, 41280],
    ['T9', '주 14시간 → 주휴 미발생', function () { return C.weeklyHolidayPay({ hourly: 10320, weeklyHours: 14 }).eligible; }, false],
    ['T10', '주 20시간 → 월 기준시간 105', function () { return C.monthlyBaseHours({ weeklyHours: 20 }).hours; }, 105],
    ['T11', '정확히 1년 근무 후 퇴사 → 11일', function () { return leave({ hireDate: '2025-01-02', lastWorkDate: '2026-01-01' }).totalDays; }, 11],
    ['T11b', '  └ 퇴직 경고 카드', function () { return !!leave({ hireDate: '2025-01-02', lastWorkDate: '2026-01-01' }).exitWarning; }, true],
    ['T12', '1년 + 1일 재직 → 26일', function () { return leave({ hireDate: '2025-01-02', lastWorkDate: '2026-01-02' }).totalDays; }, 26],
    ['T13', '3년 근속분 16일 발생', function () { var r = leave({ hireDate: '2023-01-02', lastWorkDate: '2026-01-02' }); return r.bundles.filter(function (b) { return b.key === 'Y3'; })[0].days; }, 16],
    ['T14', '근속 21년 → 25일', function () { return L.annualDays(21); }, 25],
    ['T15', '5인 미만 연장 10시간 → 가산 없이 100%', function () { return C.premiumSimple({ hourly: 10000, overtime: 10, small: true }).total; }, 100000],
    ['T16', '주 20시간 근로자 15일 → 60시간', function () { var r = leave({ hireDate: '2024-01-02', asOf: '2025-01-02', weeklyHours: 20 }); return r.bundles.filter(function (b) { return b.key === 'Y1'; })[0].hours; }, 60],
    // 추가 확인
    ['X1', '토요일 4시간 유급 약정 → 226', function () { return C.monthlyBaseHours({ weeklyHours: 40, extraPaidHours: 4 }).hours; }, 226],
    ['X2', '근무표: 화 09~21(휴게1) → 연장 3', function () {
      var w = ['월', '화', '수', '목', '금'].map(function (n) { return { name: n, type: 'work', start: '09:00', end: n === '화' ? '21:00' : '18:00', breakMin: 60 }; });
      return C.premiumTimetable(w, { hourly: 10000 }).overtime;
    }, 3],
    ['X3', '근무표: 평일 40 + 토 4 → 연장 4', function () {
      var w = ['월', '화', '수', '목', '금'].map(function (n) { return { name: n, type: 'work', start: '09:00', end: '18:00', breakMin: 60 }; });
      w.push({ name: '토', type: 'off', start: '09:00', end: '13:00', breakMin: 0 });
      return C.premiumTimetable(w, { hourly: 10000 }).overtime;
    }, 4],
    ['X4', '근무표: 22~02시 → 야간 4', function () { return C.premiumTimetable([{ name: '월', type: 'work', start: '22:00', end: '02:00', breakMin: 0 }], { hourly: 10000 }).night; }, 4],
    ['X5', '최저임금 체크 2,156,880원 적합', function () { return C.minWageCheck({ included: 2156880, baseHours: 209, year: 2026 }).ok; }, true],
    ['X6', '회계연도 7.1 입사 → 다음해 1.1 비례 8일', function () { var r = leave({ hireDate: '2025-07-01', asOf: '2026-01-05', mode: 'fiscal' }); return r.bundles.filter(function (b) { return b.key === 'F2026'; })[0].days; }, 8]
  ];

  var results = cases.map(function (c) {
    var got; try { got = c[2](); } catch (e) { got = 'ERROR: ' + e.message; }
    return { id: c[0], name: c[1], expected: c[3], got: got, pass: got === c[3] };
  });

  if (isNode) {
    var fail = 0;
    results.forEach(function (r) {
      if (!r.pass) fail++;
      console.log((r.pass ? '✅' : '❌') + ' ' + r.id + ' ' + r.name + ' → ' + r.got + (r.pass ? '' : ' (기대값 ' + r.expected + ')'));
    });
    console.log('\n' + (results.length - fail) + ' / ' + results.length + ' 통과');
    process.exitCode = fail ? 1 : 0;
  } else {
    root.LABOR_TEST_RESULTS = results;
  }
})(this);
