/* ===========================================================
   연차유급휴가 계산 (근로기준법 §60, §61)
   - 연차는 "1년(또는 1개월) 일한 대가로 생기는 묶음"입니다.
   - 묶음마다 발생일·사용기한·미사용수당을 따로 계산합니다.
   - 브라우저: window.LaborLeave / Node: require('./leave.js')
   =========================================================== */
(function (root) {
  var R = (typeof module !== 'undefined' && module.exports) ? require('./rules.js') : root.LABOR_RULES;

  // ---------- 날짜 도우미 (UTC로 계산해 시차 문제를 없앰) ----------
  function parse(s) {
    if (!s) return null;
    var p = String(s).split('-').map(Number);
    return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  }
  function fmt(d) {
    if (!d) return '';
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
  }
  function addDays(d, n) { return new Date(d.getTime() + n * 86400000); }
  // n개월 뒤 같은 날 (그 달에 그 날짜가 없으면 말일)
  function addMonths(d, n) {
    var y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate();
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(day, last)));
  }
  function addYears(d, n) { return addMonths(d, n * 12); }
  function diffDays(a, b) { return Math.round((b - a) / 86400000); }

  // n년 근속을 마친 뒤 생기는 연차 일수: 15 + (n−1)÷2 (버림), 최대 25
  function annualDays(n) {
    return Math.min(R.annualLeave.max, R.annualLeave.base + Math.floor((n - 1) / 2));
  }

  /*
   opts = {
     hireDate: 'YYYY-MM-DD',
     asOf: 'YYYY-MM-DD',            // 계산 기준일
     lastWorkDate: 'YYYY-MM-DD'|'', // 마지막 근무일 (퇴사 시)
     mode: 'hire' | 'fiscal',
     weeklyHours: 40, dailyHours: 8,
     hourly: 통상시급(원),
     absentMonths: [3, 7],          // 1년차 중 개근하지 못한 달(입사 후 몇 번째 달)
     lowAttendance: { 2: 6 },       // 출근율 80% 미만인 근속연도 → 그 해 개근한 달 수
     used: { 'M1': 1, 'Y1': 10 },   // 묶음별 사용 일수
     promoted: { 'Y1': true },      // 묶음별 사용촉진 완료 여부
     paid: { 'M1': true }           // 기한 만료 때 수당을 이미 지급한 묶음
   }
  */
  function calcLeave(opts) {
    var hire = parse(opts.hireDate);
    var asOf = parse(opts.asOf) || new Date();
    var last = parse(opts.lastWorkDate);
    if (!hire) return { error: '입사일을 입력하세요.' };
    var end = last || asOf;            // 이 날까지 재직
    var retired = !!last;
    var weeklyHours = Number(opts.weeklyHours) || 40;
    var dailyHours = Number(opts.dailyHours) || 8;
    // 연차 1일 = 몇 시간인가 (단시간 근로자는 소정근로시간 비례)
    var hoursPerDay = weeklyHours < 40 ? (weeklyHours / 40) * 8 : dailyHours;
    var hourly = Number(opts.hourly) || 0;
    var absent = opts.absentMonths || [];
    var low = opts.lowAttendance || {};
    var used = opts.used || {};
    var promoted = opts.promoted || {};
    var paidMap = opts.paid || {};
    var bundles = [];
    var firstYearEnd = addDays(addYears(hire, 1), -1);

    // ① 1년차 월 단위 연차 (1개월 개근마다 1일, 최대 11일)
    for (var m = 1; m <= R.annualLeave.firstYearMonthlyMax; m++) {
      var arise = addMonths(hire, m);
      if (arise > end) break;
      if (absent.indexOf(m) >= 0) continue;
      bundles.push({
        key: 'M' + m, kind: 'monthly',
        label: '1년차 ' + m + '개월째',
        basis: '입사 후 ' + m + '번째 달 개근',
        arise: arise, expiry: firstYearEnd, days: 1
      });
    }

    // ② 1년 이상: n주년 당일에 재직해야 발생
    if (opts.mode !== 'fiscal') {
      for (var n = 1; n <= 60; n++) {
        var ad = addYears(hire, n);
        if (ad > end) break;
        var days = (low[n] != null) ? Math.min(11, Number(low[n]) || 0) : annualDays(n);
        bundles.push({
          key: 'Y' + n, kind: 'annual',
          label: n + '년 근속분',
          basis: n + '년차 근로(' + fmt(addYears(hire, n - 1)) + '~' + fmt(addDays(ad, -1)) + ')' + (low[n] != null ? ' · 출근율 80% 미만' : ''),
          arise: ad, expiry: addDays(addYears(ad, 1), -1), days: days
        });
      }
    } else {
      // 회계연도(1.1) 기준: 입사 다음 해 1.1에 비례분, 이후 매년 1.1
      var hy = hire.getUTCFullYear();
      var hireYearDays = diffDays(hire, new Date(Date.UTC(hy + 1, 0, 1)));
      var daysInYear = diffDays(new Date(Date.UTC(hy, 0, 1)), new Date(Date.UTC(hy + 1, 0, 1)));
      for (var y = hy + 1; y <= hy + 60; y++) {
        var jan1 = new Date(Date.UTC(y, 0, 1));
        if (jan1 > end) break;
        var d2, basis;
        if (y === hy + 1) {
          d2 = Math.ceil(R.annualLeave.base * hireYearDays / daysInYear - 1e-9);
          basis = hy + '년 재직 ' + hireYearDays + '일 비례 (15 × ' + hireYearDays + '/' + daysInYear + ', 올림)';
        } else {
          var k = y - hy; // 입사 연도를 1년으로 셈
          d2 = annualDays(k);
          basis = (y - 1) + '년 근로 (회계연도 근속 ' + k + '년)';
        }
        bundles.push({
          key: 'F' + y, kind: 'annual', label: y + '년도분', basis: basis,
          arise: jan1, expiry: new Date(Date.UTC(y, 11, 31)), days: d2
        });
      }
    }

    // ③ 묶음별 사용·잔여·수당·촉진 일정
    var totalPay = 0, totalUnused = 0, totalDays = 0, exitPay = 0, pastDuePay = 0;
    bundles.forEach(function (b) {
      b.used = Math.min(b.days, Number(used[b.key]) || 0);
      b.remain = b.days - b.used;
      b.hours = b.days * hoursPerDay;
      var expired = b.expiry < end || (!retired && b.expiry < asOf);
      var endedByExit = retired && b.expiry >= end;
      b.status = endedByExit ? '퇴직 정산' : (expired ? '기한 만료' : '사용 기간 중');
      b.promoted = !!promoted[b.key];
      b.paid = !!paidMap[b.key];
      var payable = (expired && !b.promoted && !b.paid) || endedByExit;
      b.payableDays = payable ? b.remain : 0;
      b.pay = payable ? Math.ceil(hourly * hoursPerDay * b.remain - 1e-9) : 0;
      b.payWhen = endedByExit ? 'exit' : (payable ? 'expired' : '');
      if (b.status === '사용 기간 중') b.note = '아직 사용할 수 있습니다';
      else if (expired && b.promoted) b.note = '사용촉진 완료 → 수당 없음 (서면 증빙 필요)';
      else if (expired && b.paid) b.note = '만료 때 수당 지급 완료';
      else if (expired && b.remain > 0) b.note = '만료 때 지급했어야 할 수당';
      else b.note = '';
      // 사용촉진 일정 (§61)
      if (b.kind === 'annual') {
        var notice = addMonths(addDays(b.expiry, 1), -6);
        b.promotion = {
          noticeFrom: fmt(notice), noticeTo: fmt(addDays(notice, 9)),
          designateBy: fmt(addMonths(addDays(b.expiry, 1), -2))
        };
      } else {
        var yEnd = addDays(b.expiry, 1);
        var threeBefore = addMonths(yEnd, -3);
        if (b.arise < threeBefore) {
          b.promotion = { noticeFrom: fmt(threeBefore), noticeTo: fmt(addDays(threeBefore, 9)), designateBy: fmt(addMonths(yEnd, -1)) };
        } else {
          var oneBefore = addMonths(yEnd, -1);
          b.promotion = { noticeFrom: fmt(oneBefore), noticeTo: fmt(addDays(oneBefore, 4)), designateBy: fmt(addDays(yEnd, -10)) };
        }
      }
      totalPay += b.pay; totalUnused += b.payableDays; totalDays += b.days;
      if (b.payWhen === 'exit') exitPay += b.pay; else if (b.payWhen === 'expired') pastDuePay += b.pay;
      b.ariseStr = fmt(b.arise); b.expiryStr = fmt(b.expiry);
    });

    // ④ 퇴직 경고: 입사기념일 전날 퇴사하면 그 해 연차가 생기지 않음
    var exitWarning = null;
    if (retired) {
      for (var k2 = 1; k2 <= 61; k2++) {
        var ann = addYears(hire, k2);
        if (ann > last) {
          if (diffDays(last, ann) === 1) {
            exitWarning = {
              anniversary: fmt(ann), days: annualDays(k2),
              message: '마지막 근무일이 입사 ' + k2 + '주년(' + fmt(ann) + ') 전날입니다. ' +
                '하루 더(' + fmt(ann) + '까지) 재직하면 ' + annualDays(k2) + '일이 추가로 생깁니다.'
            };
          }
          break;
        }
      }
    }

    // ⑤ 회계연도 기준이면 입사일 기준과 비교(퇴직 시 유리한 쪽으로 정산)
    var compare = null;
    if (opts.mode === 'fiscal') {
      var o2 = Object.assign({}, opts, { mode: 'hire', used: {}, promoted: {} });
      var hireBased = calcLeave(o2);
      compare = { hireBasedDays: hireBased.totalDays, fiscalDays: totalDays, diff: Math.max(0, hireBased.totalDays - totalDays) };
    }

    var serviceDays = diffDays(hire, addDays(end, 1));
    return {
      bundles: bundles, totalDays: totalDays, totalUnusedDays: totalUnused, totalPay: totalPay,
      exitPay: exitPay, pastDuePay: pastDuePay,
      hoursPerDay: hoursPerDay, retired: retired, exitWarning: exitWarning, compare: compare,
      serviceDays: serviceDays, serviceYears: Math.floor(serviceDays / 365.25)
    };
  }

  var LaborLeave = { calcLeave: calcLeave, annualDays: annualDays, parse: parse, fmt: fmt, addMonths: addMonths, addYears: addYears, addDays: addDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = LaborLeave;
  else root.LaborLeave = LaborLeave;
})(this);
