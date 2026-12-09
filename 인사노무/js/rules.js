/* ===========================================================
   노무 도구 공통 법령 기준값 (2026-12-10 기준)
   - 매년 최저임금이 바뀌면 이 파일만 고치면 됩니다.
   - 브라우저에서는 window.LABOR_RULES, Node 테스트에서는 require()로 씁니다.
   =========================================================== */
(function (root) {
  var LABOR_RULES = {
    asOf: '2026-12-10',

    // 최저임금 시간급 (고용노동부 고시)
    minimumWage: { 2026: 10320, 2027: 10700 },

    dailyLegalHours: 8,        // 근로기준법 §50②
    weeklyLegalHours: 40,      // 근로기준법 §50①
    weeklyOvertimeLimit: 12,   // 근로기준법 §53

    // 가산율 (근로기준법 §56) — "통상임금에 더 얹는 비율"
    premiumRate: { overtime: 0.5, night: 0.5, holidayWithin8: 0.5, holidayOver8: 1.0 },
    nightStart: 22, nightEnd: 6, // 22:00 ~ 06:00

    weeklyHolidayMinHours: 15, // 근로기준법 §18③, 시행령 §30

    annualLeave: { firstYearMonthlyMax: 11, base: 15, max: 25, attendanceRate: 0.8 },

    // 반올림: 통상시급 표시는 원 미만 절사, 최종 지급액은 원 미만 올림(근로자에게 불리하지 않게)
    rounding: { hourlyWageMode: 'floor', payMode: 'ceil' },

    // 수습 최저임금 감액 (1년 이상 계약, 단순노무 제외, 수습 3개월 이내)
    probationRate: 0.9,

    // 시행일이 남은 개정 사항
    futureRules: [
      { key: 'hourlyAnnualLeave', effective: '2027-06-10', note: '시간 단위 연차 — 시행령 확정 후 반영' }
    ],

    disclaimer: '본 도구는 2026년 12월 기준 근로기준법·최저임금법을 바탕으로 만든 참고용 계산·서식입니다. ' +
      '개별 사업장의 단체협약, 취업규칙, 근로계약 내용에 따라 결과가 달라질 수 있으며, 법적 판단이 필요한 경우 ' +
      '공인노무사 또는 관할 고용노동관서에 확인하시기 바랍니다. — 대한세무법인'
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LABOR_RULES;
  else root.LABOR_RULES = LABOR_RULES;
})(this);
