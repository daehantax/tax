/* ===========================================================
   노무 계산 함수 모음 (화면 코드와 분리된 "순수 함수")
   - 입력을 받아 결과 객체만 돌려줍니다. 화면(DOM)은 건드리지 않습니다.
   - 브라우저: window.LaborCalc / Node: require('./calc.js')
   =========================================================== */
(function (root) {
  var R = (typeof module !== 'undefined' && module.exports)
    ? require('./rules.js')
    : root.LABOR_RULES;

  // ---------- 작은 도우미 ----------
  var EPS = 1e-9;
  function ceilWon(x) { return Math.ceil(x - EPS); }
  function floorWon(x) { return Math.floor(x + EPS); }
  function payRound(x) { return R.rounding.payMode === 'floor' ? floorWon(x) : ceilWon(x); }
  function num(v) { var n = Number(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(n) ? n : 0; }
  function round2(x) { return Math.round(x * 100) / 100; }

  // ---------- 1. 주휴시간 ----------
  // 1주 소정근로시간 15시간 이상이면 (주 소정근로시간 ÷ 40) × 8, 최대 8시간
  function weeklyHolidayHours(weeklyHours) {
    weeklyHours = num(weeklyHours);
    if (weeklyHours < R.weeklyHolidayMinHours) return 0;
    return Math.min(8, weeklyHours / R.weeklyLegalHours * 8);
  }

  // ---------- 2. 월 기준시간 (209시간의 정체) ----------
  // 주 기준시간 = 주 소정근로시간 + 주휴시간 + 약정 유급시간
  // 월 기준시간 = 주 기준시간 × 365 ÷ 7 ÷ 12  → 소수점 올림
  function monthlyBaseHours(opts) {
    var weeklyHours = num(opts.weeklyHours);
    var extra = num(opts.extraPaidHours);
    var holiday = weeklyHolidayHours(weeklyHours);
    var weekly = weeklyHours + holiday + extra;
    var weeksPerYear = 365 / 7;
    var raw = weekly * weeksPerYear / 12;
    return {
      weeklyHours: weeklyHours,
      weeklyHolidayHours: holiday,
      extraPaidHours: extra,
      weeklyPaidHours: weekly,
      weeksPerYear: weeksPerYear,
      raw: raw,
      hours: Math.ceil(raw - 1e-6)
    };
  }

  // ---------- 3. 월 환산 통상임금 ----------
  var PERIOD_MONTHS = { '월': 1, '분기': 3, '반기': 6, '연': 12 };
  function monthlyOrdinaryWage(items) {
    var total = 0, lines = [];
    (items || []).forEach(function (it) {
      var months = PERIOD_MONTHS[it.period] || 1;
      var monthly = num(it.amount) / months;
      lines.push({ name: it.name, amount: num(it.amount), period: it.period || '월', monthly: monthly, included: !!it.included });
      if (it.included) total += monthly;
    });
    return { total: total, lines: lines };
  }

  // ---------- 4. 통상시급 ----------
  function hourlyWage(monthlyOrdinary, baseHours) {
    var raw = baseHours > 0 ? num(monthlyOrdinary) / baseHours : 0;
    return { raw: raw, display: floorWon(raw) };
  }

  // ---------- 5. 월급 ↔ 시급 ----------
  function hourlyToMonthly(hourly, baseHours) { return payRound(num(hourly) * baseHours); }
  function monthlyToHourly(monthly, baseHours) { return baseHours > 0 ? num(monthly) / baseHours : 0; }

  // ---------- 6. 가산수당 (간편 입력) ----------
  // opts: { hourly, overtime, night, holidayWithin8, holidayOver8, small(5인 미만 여부) }
  function premiumSimple(opts) {
    var h = num(opts.hourly);
    var small = !!opts.small;
    var rows = [
      { key: 'overtime', label: '연장근로', hours: num(opts.overtime), rate: small ? 1.0 : 1 + R.premiumRate.overtime },
      { key: 'night', label: '야간근로 가산분', hours: num(opts.night), rate: small ? 0 : R.premiumRate.night },
      { key: 'holidayWithin8', label: '휴일근로(8시간 이내)', hours: num(opts.holidayWithin8), rate: small ? 1.0 : 1 + R.premiumRate.holidayWithin8 },
      { key: 'holidayOver8', label: '휴일근로(8시간 초과)', hours: num(opts.holidayOver8), rate: small ? 1.0 : 1 + R.premiumRate.holidayOver8 }
    ];
    var units = 0;
    rows.forEach(function (r) { r.units = r.hours * r.rate; r.amount = payRound(h * r.units); units += r.units; });
    return { rows: rows, totalUnits: units, total: payRound(h * units), small: small };
  }

  // ---------- 7. 가산수당 (주간 근무표) ----------
  function toMin(t) {
    if (!t) return null;
    var p = String(t).split(':');
    return num(p[0]) * 60 + num(p[1] || 0);
  }
  // [start, end) 구간(분, 0~2880)과 야간(22~06)의 겹치는 분
  function nightOverlap(s, e) {
    var spans = [[0, 360], [1320, 1800], [2760, 2880]]; // 0~6시, 22~다음날6시, 다음날 22~24시
    var m = 0;
    spans.forEach(function (sp) { m += Math.max(0, Math.min(e, sp[1]) - Math.max(s, sp[0])); });
    return m;
  }
  // days: [{ name, type: 'work'|'off'|'holiday', start:'09:00', end:'18:00', breakMin:60, nightBreakMin:0, substituted:false }]
  function premiumTimetable(days, opts) {
    opts = opts || {};
    var small = !!opts.small;
    var out = [], regularSum = 0, dailyOT = 0, night = 0, hol8 = 0, holOver = 0, totalWorked = 0;
    (days || []).forEach(function (d) {
      var s = toMin(d.start), e = toMin(d.end);
      var row = { name: d.name, type: d.type, worked: 0, night: 0, overtime: 0, holidayWithin8: 0, holidayOver8: 0 };
      if (s == null || e == null || (s === e)) { out.push(row); return; }
      if (e <= s) e += 1440; // 자정을 넘기는 근무
      var worked = Math.max(0, (e - s) - num(d.breakMin)) / 60;
      var nightH = Math.max(0, nightOverlap(s, e) - num(d.nightBreakMin)) / 60;
      row.worked = worked; row.night = nightH;
      totalWorked += worked; night += nightH;
      var isHoliday = d.type === 'holiday' && !d.substituted;
      if (isHoliday) {
        row.holidayWithin8 = Math.min(8, worked);
        row.holidayOver8 = Math.max(0, worked - 8);
        hol8 += row.holidayWithin8; holOver += row.holidayOver8;
      } else {
        row.overtime = Math.max(0, worked - 8);
        dailyOT += row.overtime;
        regularSum += Math.min(8, worked);
      }
      out.push(row);
    });
    var weeklyExtraOT = Math.max(0, regularSum - R.weeklyLegalHours);
    var overtime = dailyOT + weeklyExtraOT;
    var pay = premiumSimple({ hourly: opts.hourly, overtime: overtime, night: night, holidayWithin8: hol8, holidayOver8: holOver, small: small });
    var warnings = [];
    if (overtime + hol8 + holOver > R.weeklyOvertimeLimit + 1e-9 && !small) {
      warnings.push('연장근로(휴일근로 포함)가 주 12시간을 넘습니다. 근로기준법 §53 위반 소지가 있습니다.');
    }
    if (totalWorked > 52 + 1e-9 && !small) warnings.push('1주 총 근로시간이 52시간을 넘습니다.');
    return {
      days: out, regularSum: regularSum, dailyOT: dailyOT, weeklyExtraOT: weeklyExtraOT,
      overtime: overtime, night: night, holidayWithin8: hol8, holidayOver8: holOver,
      totalWorked: totalWorked, pay: pay, warnings: warnings
    };
  }

  // ---------- 8. 주휴수당 ----------
  // opts: { hourly, weeklyHours, perfectAttendance, employedNextWeek, payType: 'hourly'|'monthly' }
  function weeklyHolidayPay(opts) {
    var wh = num(opts.weeklyHours);
    var reasons = [];
    if (wh < R.weeklyHolidayMinHours) reasons.push('1주 소정근로시간이 15시간 미만입니다.');
    if (opts.perfectAttendance === false) reasons.push('그 주 소정근로일에 결근이 있습니다.');
    if (opts.employedNextWeek === false) reasons.push('마지막 주 근무 후 퇴사하여 다음 주 근로관계가 없습니다.');
    var hours = weeklyHolidayHours(wh);
    var eligible = reasons.length === 0;
    var weekly = eligible ? payRound(num(opts.hourly) * hours) : 0;
    return {
      eligible: eligible, reasons: reasons, hours: hours, weekly: weekly,
      monthlyEstimate: eligible ? payRound(num(opts.hourly) * hours * 365 / 7 / 12) : 0,
      includedInMonthly: opts.payType === 'monthly'
    };
  }

  // ---------- 9. 최저임금 체크 ----------
  // opts: { included (월 산입임금), baseHours, year, probation }
  function minWageCheck(opts) {
    var minHourly = R.minimumWage[opts.year] || R.minimumWage[2026];
    if (opts.probation) minHourly = minHourly * R.probationRate;
    var hourlyEq = opts.baseHours > 0 ? num(opts.included) / opts.baseHours : 0;
    var minMonthly = ceilWon(minHourly * opts.baseHours);
    var ok = hourlyEq + 1e-9 >= minHourly;
    return {
      minHourly: minHourly, hourlyEquivalent: hourlyEq, minMonthly: minMonthly, ok: ok,
      shortfall: ok ? 0 : ceilWon(minMonthly - num(opts.included))
    };
  }

  var LaborCalc = {
    num: num, round2: round2, payRound: payRound, floorWon: floorWon, ceilWon: ceilWon,
    weeklyHolidayHours: weeklyHolidayHours, monthlyBaseHours: monthlyBaseHours,
    monthlyOrdinaryWage: monthlyOrdinaryWage, hourlyWage: hourlyWage,
    hourlyToMonthly: hourlyToMonthly, monthlyToHourly: monthlyToHourly,
    premiumSimple: premiumSimple, premiumTimetable: premiumTimetable,
    weeklyHolidayPay: weeklyHolidayPay, minWageCheck: minWageCheck,
    PERIOD_MONTHS: PERIOD_MONTHS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = LaborCalc;
  else root.LaborCalc = LaborCalc;
})(this);
