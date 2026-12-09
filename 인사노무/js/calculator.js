/* ===========================================================
   임금·수당 계산기 화면 코드
   - 계산은 calc.js / leave.js 함수가 하고, 여기서는 입력을 읽고 결과를 그립니다.
   =========================================================== */
(function () {
  var C = window.LaborCalc, L = window.LaborLeave, R = window.LABOR_RULES, U = window.LaborUI;
  var $ = function (id) { return document.getElementById(id); };
  var won = U.won, n2 = U.n2, P = U.parseNum, esc = U.esc;
  var isSmall = function () { return U.settings.size === 'small'; };
  var minWage = function () { return R.minimumWage[U.settings.year] || R.minimumWage[2026]; };
  var smallBanner = '<div class="lb-banner">5인 미만 사업장은 연장·야간·휴일 가산수당과 연차휴가가 적용되지 않습니다(근로기준법 §11, 시행령 별표1). ' + '<span data-help-open="headcount" class="lb-help" role="button">?</span></div>';

  // 화면이 바뀔 때마다 ? 버튼을 붙이고, 입력값을 저장
  function after(root) { U.decorateHelp(root); }
  function persist(ids) {
    ids.forEach(function (id) {
      var el = $(id); if (!el) return;
      var v = U.load('f:' + id, null);
      if (v != null) { if (el.type === 'checkbox') el.checked = !!v; else el.value = v; }
      el.addEventListener('input', function () { U.save('f:' + id, el.type === 'checkbox' ? el.checked : el.value); });
      el.addEventListener('change', function () { U.save('f:' + id, el.type === 'checkbox' ? el.checked : el.value); });
    });
  }

  // =========================================================
  // ① 통상임금·통상시급
  // =========================================================
  var PRESETS = [
    ['기본급', true], ['직책수당', true], ['자격수당', true], ['식대(고정)', true], ['정기상여', true],
    ['차량유지비(고정)', true], ['고정연장수당', false], ['연장·야간·휴일수당', false], ['출장비(실비)', false], ['성과급(변동)', false], ['기타', true]
  ];
  var wageItems = U.load('wageItems', [
    { name: '기본급', amount: 2500000, period: '월', included: true },
    { name: '직책수당', amount: 200000, period: '월', included: true },
    { name: '식대(고정)', amount: 200000, period: '월', included: true }
  ]);
  var sharedHourly = 0;

  function renderItems() {
    var tb = $('w-items').querySelector('tbody');
    tb.innerHTML = wageItems.map(function (it, i) {
      return '<tr data-i="' + i + '">' +
        '<td><input data-k="name" value="' + esc(it.name) + '"></td>' +
        '<td><input data-k="amount" class="money num" inputmode="numeric" value="' + (it.amount ? Number(it.amount).toLocaleString('ko-KR') : '') + '"></td>' +
        '<td><select data-k="period">' + ['월', '분기', '반기', '연'].map(function (p) { return '<option' + (p === it.period ? ' selected' : '') + '>' + p + '</option>'; }).join('') + '</select></td>' +
        '<td style="text-align:center"><input type="checkbox" data-k="included"' + (it.included ? ' checked' : '') + '></td>' +
        '<td><button class="lb-x" type="button" data-del="' + i + '" aria-label="삭제">×</button></td></tr>';
    }).join('');
    U.bindMoney(tb);
  }
  function readItems() {
    $('w-items').querySelectorAll('tbody tr').forEach(function (tr) {
      var it = wageItems[Number(tr.dataset.i)];
      tr.querySelectorAll('[data-k]').forEach(function (el) {
        var k = el.dataset.k;
        it[k] = k === 'amount' ? P(el.value) : (k === 'included' ? el.checked : el.value);
      });
    });
    U.save('wageItems', wageItems);
  }

  function calcWage() {
    readItems();
    var days = P($('w-days').value) || 5, hrs = P($('w-hours').value), extra = P($('w-extra').value);
    var weekly = Math.min(40, days * hrs);
    var mb = C.monthlyBaseHours({ weeklyHours: weekly, extraPaidHours: extra });
    var mo = C.monthlyOrdinaryWage(wageItems);
    var hw = C.hourlyWage(mo.total, mb.hours);
    sharedHourly = hw.raw; U.save('sharedHourly', sharedHourly);
    $('r-hours').innerHTML = mb.hours + '<small> 시간</small>';
    $('r-ord').innerHTML = won(mo.total) + '<small> 원</small>';
    $('r-hourly').innerHTML = won(hw.display) + '<small> 원</small>';
    $('r-daily').innerHTML = won(C.floorWon(hw.raw * hrs)) + '<small> 원</small>';
    var inc = mo.lines.filter(function (l) { return l.included; });
    var exc = mo.lines.filter(function (l) { return !l.included; });
    var s = '';
    s += '① 주 소정근로시간 = ' + days + '일 × ' + n2(hrs) + '시간 = ' + n2(weekly) + '시간' + (days * hrs > 40 ? ' (법정 40시간 한도 적용)' : '') + '\n';
    s += '② 주휴시간 = ' + (weekly >= 15 ? '(' + n2(weekly) + ' ÷ 40) × 8 = ' + n2(mb.weeklyHolidayHours) + '시간' : '주 15시간 미만 → 0시간') + '\n';
    if (extra) s += '③ 약정 유급시간 = ' + n2(extra) + '시간\n';
    s += '④ 주 유급시간 = ' + n2(mb.weeklyPaidHours) + '시간\n';
    s += '⑤ 월 기준시간 = ' + n2(mb.weeklyPaidHours) + ' × 365 ÷ 7 ÷ 12 = ' + n2(mb.raw) + ' → ' + mb.hours + '시간\n';
    s += '⑥ 월 통상임금 = ' + (inc.length ? inc.map(function (l) { return l.name + ' ' + won(l.monthly) + (l.period !== '월' ? '(' + l.period + ' ' + won(l.amount) + '÷' + C.PERIOD_MONTHS[l.period] + ')' : ''); }).join(' + ') : '0') + ' = ' + won(mo.total) + '원\n';
    if (exc.length) s += '   (제외: ' + exc.map(function (l) { return l.name; }).join(', ') + ')\n';
    s += '⑦ 통상시급 = ' + won(mo.total) + ' ÷ ' + mb.hours + ' = ' + n2(hw.raw) + ' → ' + won(hw.display) + '원';
    $('r-steps').textContent = s;
    $('r-items-print').innerHTML = '<table class="lb-table"><thead><tr><th>항목</th><th class="r">금액</th><th>주기</th><th>통상임금</th></tr></thead><tbody>' +
      mo.lines.map(function (l) { return '<tr><td>' + esc(l.name) + '</td><td class="r">' + won(l.amount) + '</td><td>' + l.period + '</td><td>' + (l.included ? '포함' : '제외') + '</td></tr>'; }).join('') + '</tbody></table>';
    // 다른 탭의 "통상시급" 칸 자동 채우기 (직접 고치지 않은 칸만)
    document.querySelectorAll('.linked-hourly').forEach(function (el) {
      if (!el.dataset.touched) el.value = Math.round(hw.raw) ? won(C.floorWon(hw.raw)) : '';
    });
    calcPremium(); calcLeaveUI();
  }

  function initWage() {
    persist(['w-days', 'w-hours', 'w-extra']);
    var sel = $('w-preset');
    PRESETS.forEach(function (p) { sel.insertAdjacentHTML('beforeend', '<option value="' + p[0] + '">' + p[0] + (p[1] ? '' : ' (통상임금 제외)') + '</option>'); });
    sel.addEventListener('change', function () {
      var p = PRESETS.filter(function (x) { return x[0] === sel.value; })[0];
      if (p) { readItems(); wageItems.push({ name: p[0], amount: 0, period: p[0] === '정기상여' ? '분기' : '월', included: p[1] }); renderItems(); calcWage(); }
      sel.value = '';
    });
    $('w-items').addEventListener('input', calcWage);
    $('w-items').addEventListener('change', calcWage);
    $('w-items').addEventListener('click', function (e) {
      var d = e.target.closest('[data-del]'); if (!d) return;
      readItems(); wageItems.splice(Number(d.dataset.del), 1); renderItems(); calcWage();
    });
    ['w-days', 'w-hours', 'w-extra'].forEach(function (id) { $(id).addEventListener('input', calcWage); });
    renderItems();
  }

  // =========================================================
  // ② 월급↔시급 · 최저임금
  // =========================================================
  function calcMin() {
    var mb = C.monthlyBaseHours({ weeklyHours: P($('m-week').value), extraPaidHours: P($('m-extra').value) });
    $('m-r-hours').innerHTML = mb.hours + '<small> 시간</small>';
    var h = P($('m-hourly').value), m = P($('m-monthly').value);
    $('m-r-monthly').innerHTML = h ? won(C.hourlyToMonthly(h, mb.hours)) + '<small> 원</small>' : '-';
    $('m-r-hourly').innerHTML = m ? won(C.floorWon(C.monthlyToHourly(m, mb.hours))) + '<small> 원</small>' : '-';
    var s = '월 기준시간 = (' + n2(mb.weeklyHours) + ' + 주휴 ' + n2(mb.weeklyHolidayHours) + (mb.extraPaidHours ? ' + 약정 ' + n2(mb.extraPaidHours) : '') + ') × 365 ÷ 7 ÷ 12 = ' + n2(mb.raw) + ' → ' + mb.hours + '시간';
    if (h) s += '\n시급 → 월급 = ' + won(h) + ' × ' + mb.hours + ' = ' + won(C.hourlyToMonthly(h, mb.hours)) + '원';
    if (m) s += '\n월급 → 시급 = ' + won(m) + ' ÷ ' + mb.hours + ' = ' + n2(C.monthlyToHourly(m, mb.hours)) + '원';
    $('m-steps').textContent = s;

    var included = P($('mw-base').value) + P($('mw-fixed').value) + P($('mw-bonus').value) + P($('mw-welfare').value);
    var out = '';
    if (included) {
      var r = C.minWageCheck({ included: included, baseHours: mb.hours, year: U.settings.year, probation: $('mw-prob').checked });
      out += '<div class="lb-big"><div class="item"><div class="k">산입임금 시간당</div><div class="v">' + won(C.floorWon(r.hourlyEquivalent)) + '<small> 원</small></div></div>' +
        '<div class="item"><div class="k">' + U.settings.year + '년 최저시급' + ($('mw-prob').checked ? '(90%)' : '') + '</div><div class="v">' + won(r.minHourly) + '<small> 원</small></div></div></div>';
      out += r.ok ? '<div class="lb-ok">✅ 최저임금 이상입니다. (월 최저 ' + won(r.minMonthly) + '원)</div>'
        : '<div class="lb-warn">⚠️ 최저임금에 못 미칩니다. 월 ' + won(r.shortfall) + '원이 부족합니다. (월 최저 ' + won(r.minMonthly) + '원)</div>';
      out += '<div class="lb-steps">산입임금 ' + won(included) + ' ÷ ' + mb.hours + '시간 = ' + n2(r.hourlyEquivalent) + '원 ' + (r.ok ? '≥' : '<') + ' ' + won(r.minHourly) + '원</div>';
    } else {
      out = '<p class="lb-sub">왼쪽에 매월 주는 금액을 넣으면 판정합니다.</p>';
    }
    $('mw-result').innerHTML = out; after($('mw-result'));
  }
  function initMin() {
    persist(['m-week', 'm-extra', 'm-hourly', 'm-monthly', 'mw-base', 'mw-fixed', 'mw-bonus', 'mw-welfare', 'mw-prob']);
    ['m-week', 'm-extra', 'm-hourly', 'm-monthly', 'mw-base', 'mw-fixed', 'mw-bonus', 'mw-welfare', 'mw-prob'].forEach(function (id) { $(id).addEventListener('input', calcMin); $(id).addEventListener('change', calcMin); });
    $('m-fillmin').addEventListener('click', function () { $('m-hourly').value = won(minWage()); U.save('f:m-hourly', $('m-hourly').value); calcMin(); });
  }

  // =========================================================
  // ③ 연장·야간·휴일
  // =========================================================
  var prMode = U.load('prMode', 'simple');
  var DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  var timetable = U.load('timetable', DAYS.map(function (d, i) {
    return { name: d, type: i < 5 ? 'work' : (i === 5 ? 'off' : 'holiday'), start: i < 5 ? '09:00' : '', end: i < 5 ? '18:00' : '', breakMin: i < 5 ? 60 : 0, nightBreakMin: 0, substituted: false };
  }));
  function renderTT() {
    $('tt').querySelector('tbody').innerHTML = timetable.map(function (d, i) {
      return '<tr data-i="' + i + '"><td><b>' + d.name + '</b></td>' +
        '<td><select data-k="type"><option value="work"' + (d.type === 'work' ? ' selected' : '') + '>근무일</option><option value="off"' + (d.type === 'off' ? ' selected' : '') + '>휴무일</option><option value="holiday"' + (d.type === 'holiday' ? ' selected' : '') + '>유급휴일</option></select></td>' +
        '<td><input type="time" data-k="start" value="' + esc(d.start) + '"></td><td><input type="time" data-k="end" value="' + esc(d.end) + '"></td>' +
        '<td><input type="number" min="0" step="10" data-k="breakMin" value="' + (d.breakMin || 0) + '"></td>' +
        '<td><input type="number" min="0" step="10" data-k="nightBreakMin" value="' + (d.nightBreakMin || 0) + '"></td>' +
        '<td style="text-align:center"><input type="checkbox" data-k="substituted"' + (d.substituted ? ' checked' : '') + (d.type !== 'holiday' ? ' disabled' : '') + '></td></tr>';
    }).join('');
  }
  function readTT() {
    $('tt').querySelectorAll('tbody tr').forEach(function (tr) {
      var d = timetable[Number(tr.dataset.i)];
      tr.querySelectorAll('[data-k]').forEach(function (el) {
        var k = el.dataset.k;
        d[k] = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? P(el.value) : el.value);
      });
    });
    U.save('timetable', timetable);
  }
  function rowsTable(pay, hourly) {
    return '<table class="lb-table"><thead><tr><th>구분</th><th class="r">시간</th><th class="r">배율</th><th class="r">금액(원)</th></tr></thead><tbody>' +
      pay.rows.filter(function (r) { return r.hours; }).map(function (r) {
        return '<tr><td>' + r.label + '</td><td class="r">' + n2(r.hours) + '</td><td class="r">×' + n2(r.rate) + '</td><td class="r">' + won(r.amount) + '</td></tr>';
      }).join('') +
      '</tbody><tfoot><tr><td>합계</td><td class="r" colspan="2">' + n2(pay.totalUnits) + '시간분</td><td class="r">' + won(pay.total) + '</td></tr></tfoot></table>';
  }
  function calcPremium() {
    var hourly = P($('pr-hourly').value);
    $('pr-banner').innerHTML = isSmall() ? smallBanner : '';
    var out = '', pay, steps = '';
    if (prMode === 'simple') {
      pay = C.premiumSimple({ hourly: hourly, overtime: P($('pr-ot').value), night: P($('pr-night').value), holidayWithin8: P($('pr-h8').value), holidayOver8: P($('pr-hover').value), small: isSmall() });
    } else {
      readTT();
      var t = C.premiumTimetable(timetable, { hourly: hourly, small: isSmall() });
      pay = t.pay;
      out += '<table class="lb-table"><thead><tr><th>요일</th><th class="r">실근로</th><th class="r">연장(1일 8h 초과)</th><th class="r">야간</th><th class="r">휴일</th></tr></thead><tbody>' +
        t.days.map(function (d) { return '<tr><td>' + d.name + '</td><td class="r">' + n2(d.worked) + '</td><td class="r">' + n2(d.overtime) + '</td><td class="r">' + n2(d.night) + '</td><td class="r">' + n2(d.holidayWithin8 + d.holidayOver8) + '</td></tr>'; }).join('') +
        '</tbody></table>';
      steps += '1일 8시간 이내 근로 합계 ' + n2(t.regularSum) + '시간 → 주 40시간 초과분 ' + n2(t.weeklyExtraOT) + '시간\n';
      steps += '연장 = 1일 초과 ' + n2(t.dailyOT) + ' + 주 초과 ' + n2(t.weeklyExtraOT) + ' = ' + n2(t.overtime) + '시간\n';
      steps += '야간 ' + n2(t.night) + '시간 · 휴일 8h 이내 ' + n2(t.holidayWithin8) + ' · 8h 초과 ' + n2(t.holidayOver8) + '\n';
      t.warnings.forEach(function (w) { out += '<div class="lb-warn">⚠️ ' + w + '</div>'; });
    }
    var comp = $('pr-comp').checked;
    out = '<div class="lb-big"><div class="item hl"><div class="k">' + (comp ? '보상휴가' : '가산수당 합계') + ' <span data-help="' + (comp ? 'substitution' : 'premium') + '"></span></div><div class="v">' +
      (comp ? n2(pay.totalUnits) + '<small> 시간</small>' : won(pay.total) + '<small> 원</small>') + '</div></div>' +
      '<div class="item"><div class="k">통상시급</div><div class="v">' + won(hourly) + '<small> 원</small></div></div></div>' + rowsTable(pay, hourly) + out;
    steps += '금액 = 통상시급 ' + won(hourly) + ' × (' + pay.rows.filter(function (r) { return r.hours; }).map(function (r) { return n2(r.hours) + '×' + n2(r.rate); }).join(' + ') + ') = ' + won(pay.total) + '원';
    if (isSmall()) steps += '\n5인 미만: 가산 없이 실제 일한 시간만큼(100%) 지급';
    out += '<div class="lb-steps">' + esc(steps) + '</div>';
    if (comp) out += '<p class="lb-law">보상휴가제는 근로자대표와 서면합의가 필요합니다(근로기준법 §57).</p>';
    out += '<p class="lb-law">근거: 근로기준법 §56(연장·야간·휴일 가산), §53(연장 한도)</p>';
    $('pr-result').innerHTML = out; after($('pr-result'));
  }
  function initPremium() {
    persist(['pr-ot', 'pr-night', 'pr-h8', 'pr-hover', 'pr-comp']);
    renderTT();
    function setMode(m) {
      prMode = m; U.save('prMode', m);
      $('pr-mode').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === m); });
      $('pr-simple').style.display = m === 'simple' ? '' : 'none';
      $('pr-table').style.display = m === 'table' ? '' : 'none';
      calcPremium();
    }
    $('pr-mode').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.m); }); });
    ['pr-hourly', 'pr-ot', 'pr-night', 'pr-h8', 'pr-hover', 'pr-comp'].forEach(function (id) { $(id).addEventListener('input', calcPremium); $(id).addEventListener('change', calcPremium); });
    $('tt').addEventListener('input', calcPremium);
    $('tt').addEventListener('change', function () { readTT(); renderTT(); calcPremium(); });
    setMode(prMode);
  }

  // =========================================================
  // ④ 주휴수당
  // =========================================================
  function calcWeekly() {
    var type = $('wk-type').value;
    var r = C.weeklyHolidayPay({ hourly: P($('wk-hourly').value), weeklyHours: P($('wk-hours').value), perfectAttendance: $('wk-perfect').checked, employedNextWeek: $('wk-next').checked, payType: type });
    var out = '';
    if (type === 'monthly') {
      out += '<div class="lb-ok">월급제는 월급에 주휴수당이 이미 들어 있습니다. 월 기준시간 209시간 안에 주휴 약 35시간이 포함됩니다. <span data-help="weeklyHolidayMonthly"></span></div>';
    }
    if (!r.eligible) {
      out += '<div class="lb-warn">주휴수당이 생기지 않습니다.<br>' + r.reasons.join('<br>') + '</div>';
    } else {
      out += '<div class="lb-big"><div class="item hl"><div class="k">1주 주휴수당</div><div class="v">' + won(r.weekly) + '<small> 원</small></div></div>' +
        '<div class="item"><div class="k">주휴시간</div><div class="v">' + n2(r.hours) + '<small> 시간</small></div></div>' +
        '<div class="item"><div class="k">한 달 환산(평균)</div><div class="v">' + won(r.monthlyEstimate) + '<small> 원</small></div></div></div>';
      out += '<div class="lb-steps">주휴시간 = (' + n2(P($('wk-hours').value)) + ' ÷ 40) × 8 = ' + n2(r.hours) + '시간 (최대 8)\n주휴수당 = ' + n2(r.hours) + ' × ' + won(P($('wk-hourly').value)) + ' = ' + won(r.weekly) + '원\n한 달 환산 = 주휴수당 × 365 ÷ 7 ÷ 12</div>';
    }
    out += '<p class="lb-law">근거: 근로기준법 §55①, 시행령 §30①, §18③ · 5인 미만 사업장도 적용</p>';
    $('wk-result').innerHTML = out; after($('wk-result'));
  }
  function initWeekly() {
    persist(['wk-type', 'wk-hourly', 'wk-hours', 'wk-perfect', 'wk-next']);
    ['wk-type', 'wk-hourly', 'wk-hours', 'wk-perfect', 'wk-next'].forEach(function (id) { $(id).addEventListener('input', calcWeekly); $(id).addEventListener('change', calcWeekly); });
    $('wk-fillmin').addEventListener('click', function () { $('wk-hourly').value = won(minWage()); U.save('f:wk-hourly', $('wk-hourly').value); calcWeekly(); });
  }

  // =========================================================
  // ⑤ 연차
  // =========================================================
  var leaveUsed = U.load('leaveUsed', {}), leavePromoted = U.load('leavePromoted', {}), leavePaid = U.load('leavePaid', {});
  function parseList(s) { return String(s || '').split(/[,\s]+/).map(Number).filter(function (n) { return n > 0; }); }
  function parseLow(s) {
    var o = {};
    String(s || '').split(/[,\s]+/).forEach(function (p) { var a = p.split(':'); if (a.length === 2 && Number(a[0]) > 0) o[Number(a[0])] = Number(a[1]) || 0; });
    return o;
  }
  function calcLeaveUI() {
    if (!$('lv-hire')) return;
    $('lv-banner').innerHTML = isSmall() ? smallBanner : '';
    if (!$('lv-hire').value) { $('lv-result').innerHTML = '<p class="lb-sub">입사일을 넣으면 계산합니다.</p>'; $('lv-table').innerHTML = ''; return; }
    var r = L.calcLeave({
      hireDate: $('lv-hire').value, asOf: $('lv-asof').value || U.today(), lastWorkDate: $('lv-last').value,
      mode: $('lv-mode').value, weeklyHours: P($('lv-week').value), dailyHours: P($('lv-day').value), hourly: P($('lv-hourly').value),
      absentMonths: parseList($('lv-absent').value), lowAttendance: parseLow($('lv-low').value), used: leaveUsed, promoted: leavePromoted, paid: leavePaid
    });
    var out = '';
    if (r.error) { $('lv-result').innerHTML = '<div class="lb-warn">' + r.error + '</div>'; return; }
    out += '<div class="lb-big">' +
      '<div class="item"><div class="k">근속</div><div class="v">' + r.serviceYears + '<small> 년 (' + won(r.serviceDays) + '일)</small></div></div>' +
      '<div class="item"><div class="k">발생 연차 합계</div><div class="v">' + r.totalDays + '<small> 일</small></div></div>' +
      (r.retired ? '<div class="item hl"><div class="k">퇴직 시 정산할 연차수당 <span data-help="leaveOnExit"></span></div><div class="v">' + won(r.exitPay) + '<small> 원</small></div></div>' : '') +
      '<div class="item' + (r.retired ? '' : ' hl') + '"><div class="k">만료 묶음 미지급 수당 <span data-help="unusedLeavePay"></span></div><div class="v">' + won(r.pastDuePay) + '<small> 원</small></div></div></div>';
    if (r.pastDuePay > 0) out += '<p class="lb-hint">사용기한이 끝난 묶음의 수당은 그때 지급했어야 하는 돈입니다. 이미 지급했다면 아래 표의 「지급완료」에 체크하세요.</p>';
    if (r.exitWarning) out += '<div class="lb-warn">⚠️ ' + r.exitWarning.message + ' <span data-help="oneYearExit"></span></div>';
    if (r.compare && r.compare.diff > 0) out += '<div class="lb-warn">회계연도 기준(' + r.compare.fiscalDays + '일)이 입사일 기준(' + r.compare.hireBasedDays + '일)보다 ' + r.compare.diff + '일 적습니다. 퇴직 시 차이만큼 추가로 정산하세요.</div>';
    if (isSmall()) out += '<div class="lb-warn">5인 미만 사업장은 연차휴가 의무가 없습니다. 회사가 약정한 경우에만 참고하세요.</div>';
    out += '<div class="lb-steps">연차 1일 = ' + n2(r.hoursPerDay) + '시간' + (P($('lv-week').value) < 40 ? ' (단시간: 15일 × 주 ' + n2(P($('lv-week').value)) + '시간 ÷ 40 × 8 방식)' : '') +
      '\n미사용수당 = 통상시급 ' + won(P($('lv-hourly').value)) + ' × ' + n2(r.hoursPerDay) + '시간 × 남은 일수</div>';
    out += '<p class="lb-law">근거: 근로기준법 §60(연차), §61(사용촉진), 대법원 2021.10.14 판결(1년 근로 후 다음 날 재직 시 발생)</p>';
    $('lv-result').innerHTML = out; after($('lv-result'));

    var t = '<table class="lb-table"><thead><tr><th>묶음</th><th>무엇에 대한 대가</th><th>발생일</th><th>사용기한</th><th class="r">일수</th><th class="r">사용</th><th class="r">남음</th><th>상태</th><th>촉진</th><th>지급완료</th><th class="r">미사용수당</th></tr></thead><tbody>';
    t += r.bundles.map(function (b) {
      return '<tr><td><b>' + esc(b.label) + '</b></td><td class="muted" style="font-size:.8rem">' + esc(b.basis) + '</td><td>' + b.ariseStr + '</td><td>' + b.expiryStr + '</td>' +
        '<td class="r">' + b.days + '</td>' +
        '<td class="r"><input type="number" min="0" max="' + b.days + '" step="0.5" data-used="' + b.key + '" value="' + (b.used || '') + '" style="width:64px"></td>' +
        '<td class="r">' + b.remain + '</td><td>' + b.status + (b.note ? '<div class="muted" style="font-size:.78rem">' + b.note + '</div>' : '') + '</td>' +
        '<td style="text-align:center"><input type="checkbox" data-promo="' + b.key + '"' + (b.promoted ? ' checked' : '') + ' title="서면 촉구 ' + b.promotion.noticeFrom + '~' + b.promotion.noticeTo + ', 지정 ' + b.promotion.designateBy + '까지"></td>' +
        '<td style="text-align:center"><input type="checkbox" data-paid="' + b.key + '"' + (b.paid ? ' checked' : '') + (b.status === '기한 만료' ? '' : ' disabled') + '></td>' +
        '<td class="r">' + won(b.pay) + '</td></tr>';
    }).join('');
    t += '</tbody><tfoot><tr><td colspan="4">합계</td><td class="r">' + r.totalDays + '</td><td></td><td class="r">' + r.totalUnusedDays + '</td><td colspan="3"></td><td class="r">' + won(r.totalPay) + '</td></tr></tfoot></table>';
    var open = r.bundles.filter(function (b) { return b.status === '사용 기간 중'; });
    if (open.length) {
      t += '<h3 class="lb-card-title" style="font-size:.98rem;margin-top:14px">사용촉진 일정 (사용 기간 중인 묶음)</h3><table class="lb-table"><thead><tr><th>묶음</th><th>① 서면 촉구 기간</th><th>② 사용자 지정 기한</th></tr></thead><tbody>' +
        open.map(function (b) { return '<tr><td>' + esc(b.label) + '</td><td>' + b.promotion.noticeFrom + ' ~ ' + b.promotion.noticeTo + '</td><td>' + b.promotion.designateBy + '까지</td></tr>'; }).join('') + '</tbody></table>';
    }
    $('lv-table').innerHTML = t;
  }
  function initLeave() {
    var ids = ['lv-hire', 'lv-asof', 'lv-last', 'lv-mode', 'lv-week', 'lv-day', 'lv-absent', 'lv-low'];
    persist(ids);
    if (!$('lv-asof').value) $('lv-asof').value = U.today();
    ids.concat(['lv-hourly']).forEach(function (id) { $(id).addEventListener('input', calcLeaveUI); $(id).addEventListener('change', calcLeaveUI); });
    $('lv-table').addEventListener('change', function (e) {
      var u = e.target.dataset.used, p = e.target.dataset.promo;
      if (u) { leaveUsed[u] = P(e.target.value); U.save('leaveUsed', leaveUsed); }
      if (p) { leavePromoted[p] = e.target.checked; U.save('leavePromoted', leavePromoted); }
      var pd = e.target.dataset.paid;
      if (pd) { leavePaid[pd] = e.target.checked; U.save('leavePaid', leavePaid); }
      calcLeaveUI();
    });
  }

  // =========================================================
  document.addEventListener('DOMContentLoaded', function () {
    U.bindTabs($('tabs'));
    // 통상시급 칸을 직접 고치면 자동 채우기 중단
    document.querySelectorAll('.linked-hourly').forEach(function (el) {
      var saved = U.load('f:' + el.id, null);
      if (saved) { el.value = saved; el.dataset.touched = '1'; }
      el.addEventListener('input', function () { el.dataset.touched = '1'; U.save('f:' + el.id, el.value); });
    });
    initWage(); initMin(); initPremium(); initWeekly(); initLeave();
    calcWage(); calcMin(); calcWeekly();
    U.onSettings(function () { calcMin(); calcPremium(); calcLeaveUI(); });
    U.bindMoney();
    U.decorateHelp();
  });
})();
