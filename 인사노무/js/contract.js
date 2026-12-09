/* ===========================================================
   근로계약서 생성기
   - 입력값 → 문서 블록(docmodel.js) → 미리보기 / 인쇄 / DOCX
   - 고용노동부 표준근로계약서의 순서·문구를 따름
   =========================================================== */
(function () {
  var U = window.LaborUI, C = window.LaborCalc, R = window.LABOR_RULES, D = window.LaborDoc;
  var $ = function (id) { return document.getElementById(id); };
  var P = U.parseNum, won = U.won;
  var FIELDS = ['c-company', 'c-ceo', 'c-addr', 'c-phone', 'c-name', 'c-birth', 'c-eaddr', 'c-ephone', 'c-start', 'c-end', 'c-place', 'c-job',
    'c-prob', 'c-prob90', 'c-st', 'c-et', 'c-bs', 'c-be', 'c-wd', 'c-wdn', 'c-holiday', 'c-sat', 'c-sathours', 'c-paytype', 'c-pay', 'c-allow',
    'c-fixedot', 'c-fixedoth', 'c-fixedota', 'c-bonus', 'c-payday', 'c-paymethod', 'c-ins1', 'c-ins2', 'c-ins3', 'c-ins4', 'c-etc', 'c-date'];
  var type = U.load('c-type', 'regular');
  var DAYS = ['월', '화', '수', '목', '금', '토', '일'];
  var pt = U.load('c-pt', DAYS.map(function (d, i) { return { d: d, s: i < 5 ? '09:00' : '', e: i < 5 ? '13:00' : '', b: 0 }; }));

  function v(id) { var el = $(id); return el.type === 'checkbox' ? el.checked : el.value.trim(); }
  function blank(s, w) { return s || '_'.repeat(w || 10); }
  function dateK(s) { if (!s) return '20  년   월   일'; var p = s.split('-'); return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일'; }
  function mins(t) { if (!t) return null; var p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function hhmm(t) { if (!t) return '__:__'; var p = t.split(':'); return Number(p[0]) + '시 ' + p[1] + '분'; }

  // ---------- 근로시간 계산(경고용) ----------
  function dailyHours() {
    if (type === 'part') return null;
    var s = mins(v('c-st')), e = mins(v('c-et')), bs = mins(v('c-bs')), be = mins(v('c-be'));
    if (s == null || e == null) return null;
    if (e <= s) e += 1440;
    var br = (bs != null && be != null) ? Math.max(0, be - bs) : 0;
    return { work: (e - s - br) / 60, brk: br };
  }
  function weeklyHours() {
    if (type === 'part') {
      return pt.reduce(function (a, r) { var s = mins(r.s), e = mins(r.e); if (s == null || e == null) return a; if (e <= s) e += 1440; return a + Math.max(0, e - s - (Number(r.b) || 0)) / 60; }, 0);
    }
    var d = dailyHours(); if (!d) return 0;
    var n = P(v('c-wdn')) || 5;
    return d.work * n + (v('c-sat') === 'work' ? 0 : 0);
  }

  // ---------- 문서 만들기 ----------
  function build() {
    var small = U.settings.size === 'small';
    var b = [];
    var title = type === 'fixed' ? '기간제 근로계약서' : (type === 'part' ? '단시간 근로자 표준근로계약서' : '표준근로계약서');
    b.push({ t: 'title', text: title });
    b.push({ t: 'p', text: blank(v('c-company'), 14) + ' (이하 "사업주"라 함)과(와) ' + blank(v('c-name'), 8) + ' (이하 "근로자"라 함)은 다음과 같이 근로계약을 체결한다.' });

    var no = 0; function item(t, lines) { no++; b.push({ t: 'p', text: '**' + no + '. ' + t + '** ' + (lines[0] || '') }); lines.slice(1).forEach(function (l) { b.push({ t: 'p', text: l, indent: true }); }); }

    // 1. 근로계약기간
    if (type === 'fixed') item('근로계약기간 :', [dateK(v('c-start')) + '부터 ' + dateK(v('c-end')) + '까지']);
    else item('근로개시일 :', [dateK(v('c-start')) + '부터 (기간의 정함이 없음)']);
    if (P(v('c-prob')) > 0) b.push({ t: 'p', indent: true, text: '※ 근로개시일부터 ' + v('c-prob') + '개월은 수습기간으로 한다.' + (v('c-prob90') ? ' 수습기간 중 임금은 최저임금의 100분의 90 이상으로 할 수 있다(최저임금법 §5②).' : '') });

    item('근무장소 :', [blank(v('c-place'), 20)]);
    item('업무의 내용 :', [blank(v('c-job'), 20)]);

    // 4. 근로시간
    if (type === 'part') {
      item('근로일 및 근로일별 근로시간 :', ['아래 표와 같다.']);
      b.push({ t: 'table', head: ['요일'].concat(DAYS), rows: [
        ['시업'].concat(pt.map(function (r) { return r.s || '-'; })),
        ['종업'].concat(pt.map(function (r) { return r.e || '-'; })),
        ['휴게(분)'].concat(pt.map(function (r) { return r.s ? String(r.b || 0) : '-'; })),
        ['근로시간'].concat(pt.map(function (r) { var s = mins(r.s), e = mins(r.e); if (s == null || e == null) return '-'; if (e <= s) e += 1440; return U.n2((e - s - (Number(r.b) || 0)) / 60); }))
      ] });
    } else {
      item('소정근로시간 :', [hhmm(v('c-st')) + '부터 ' + hhmm(v('c-et')) + '까지 (휴게시간 : ' + hhmm(v('c-bs')) + ' ~ ' + hhmm(v('c-be')) + ')']);
    }

    // 5. 근무일/휴일
    var sat = v('c-sat');
    var satText = sat === 'off' ? '토요일은 무급휴무일로 한다.' : (sat === 'paid' ? '토요일은 휴무일로 하되 ' + v('c-sathours') + '시간을 유급으로 한다.' : '');
    var holi = ['주휴일 : 매주 ' + v('c-holiday')];
    if (type !== 'part') holi.unshift('근무일 : 매주 ' + (P(v('c-wdn')) || 5) + '일(' + blank(v('c-wd'), 8) + ') 근무');
    if (satText) holi.push(satText);
    if (!small) holi.push('「관공서의 공휴일에 관한 규정」에 따른 공휴일 및 대체공휴일, 노동절은 유급휴일로 한다.');
    if (type === 'part' && weeklyHours() < 15) holi.push('※ 1주 소정근로시간이 15시간 미만이므로 주휴일·연차유급휴가는 적용하지 않는다(근로기준법 §18③).');
    item('근무일/휴일 :', holi);

    // 6. 임금
    var payType = v('c-paytype');
    var wage = [payType + ' : ' + (v('c-pay') ? v('c-pay') + '원' : '__________원')];
    var allow = v('c-allow').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    wage.push('기타급여(제수당 등) : ' + (allow.length ? '있음 — ' + allow.join(', ') : '없음'));
    if (v('c-fixedot')) wage.push('고정연장근로수당 : 월 ' + v('c-fixedoth') + '시간분 ' + (v('c-fixedota') || '______') + '원을 포함하며, 이를 초과한 근로에 대하여는 별도로 지급한다.');
    wage.push('상여금 : ' + (v('c-bonus') ? '있음 — ' + v('c-bonus') : '없음'));
    if (small) wage.push('연장·야간·휴일근로에 대하여는 실제 근로한 시간에 대한 임금을 지급한다.');
    else wage.push('연장·야간·휴일근로에 대하여는 근로기준법에 따라 통상임금의 100분의 50 이상을 가산하여 지급한다.');
    wage.push('임금지급일 : 매월 ' + v('c-payday') + '일 (휴일의 경우는 전일 지급)');
    wage.push('지급방법 : ' + (v('c-paymethod') === 'bank' ? '근로자 명의 예금통장에 입금' : '근로자에게 직접 지급'));
    item('임 금', wage);

    // 7. 연차
    if (!small) item('연차유급휴가 :', ['연차유급휴가는 근로기준법에서 정하는 바에 따라 부여한다.']);

    // 8. 사회보험
    var ins = [['c-ins1', '고용보험'], ['c-ins2', '산재보험'], ['c-ins3', '국민연금'], ['c-ins4', '건강보험']].map(function (x) { return (v(x[0]) ? '☑' : '☐') + ' ' + x[1]; }).join('  ');
    item('사회보험 적용여부 :', [ins]);

    item('근로계약서 교부 :', ['사업주는 근로계약을 체결함과 동시에 본 계약서를 사본하여 근로자의 교부요구와 관계없이 근로자에게 교부한다(근로기준법 §17 이행).']);
    item('근로계약, 취업규칙 등의 성실한 이행의무 :', ['사업주와 근로자는 각자가 근로계약, 취업규칙, 단체협약을 지키고 성실하게 이행하여야 한다.']);
    if (v('c-etc')) item('기타 약정 :', v('c-etc').split('\n'));
    item('기 타 :', ['이 계약에 정함이 없는 사항은 근로기준법령에 의한다.']);

    b.push({ t: 'sign', date: dateK(v('c-date')), parties: [
      { label: '(사업주)', lines: ['사업체명 : ' + blank(v('c-company'), 12), '주 소 : ' + blank(v('c-addr'), 16), '전 화 : ' + blank(v('c-phone'), 12), '대 표 자 : ' + blank(v('c-ceo'), 8) + '  (서명)'] },
      { label: '(근로자)', lines: ['주 소 : ' + blank(v('c-eaddr'), 16), '연 락 처 : ' + blank(v('c-ephone'), 12), '생년월일 : ' + (v('c-birth') ? dateK(v('c-birth')) : '__________'), '성 명 : ' + blank(v('c-name'), 8) + '  (서명)'] }
    ] });
    b.push({ t: 'note', text: '※ 본 계약서는 2부를 작성하여 사업주와 근로자가 각각 1부씩 보관한다.\n근로계약서 수령 확인 : 근로자 ____________ (서명)' });
    return b;
  }

  // ---------- 경고 ----------
  function warnings() {
    var w = [], small = U.settings.size === 'small';
    var d = dailyHours();
    if (d) {
      if (d.work > 8 + 1e-9) w.push('1일 소정근로시간이 ' + U.n2(d.work) + '시간입니다. 법정 1일 8시간을 넘습니다(근로기준법 §50).');
      var need = d.work >= 8 ? 60 : (d.work >= 4 ? 30 : 0);
      if (d.brk < need) w.push('휴게시간이 부족합니다. ' + U.n2(d.work) + '시간 근로에는 ' + need + '분 이상이 필요합니다(근로기준법 §54).');
    }
    var wh = weeklyHours();
    if (wh > 40 + 1e-9) w.push('1주 소정근로시간이 ' + U.n2(wh) + '시간입니다. 법정 1주 40시간을 넘습니다.');
    if (type === 'part') pt.forEach(function (r) {
      var s = mins(r.s), e = mins(r.e); if (s == null || e == null) return; if (e <= s) e += 1440;
      var h = (e - s - (Number(r.b) || 0)) / 60, need = h >= 8 ? 60 : (h >= 4 ? 30 : 0);
      if ((Number(r.b) || 0) < need && !(h === 4 && need === 30)) w.push(r.d + '요일 휴게시간이 부족합니다(' + U.n2(h) + '시간 근로 → ' + need + '분 이상).');
    });
    // 최저임금
    var pay = P(v('c-pay')); var allowSum = v('c-allow').split('\n').reduce(function (a, l) { var m = l.match(/([\d,]+)\s*원?\s*$/); return a + (m ? P(m[1]) : 0); }, 0);
    if (pay) {
      var minH = R.minimumWage[U.settings.year] * (v('c-prob90') && P(v('c-prob')) > 0 ? R.probationRate : 1);
      var pt2 = v('c-paytype');
      if (pt2 === '시급' && pay < minH) w.push('시급 ' + won(pay) + '원이 ' + U.settings.year + '년 최저시급 ' + won(minH) + '원보다 적습니다.');
      if (pt2 === '월급') {
        var mb = C.monthlyBaseHours({ weeklyHours: Math.min(40, wh || 40), extraPaidHours: v('c-sat') === 'paid' ? P(v('c-sathours')) : 0 });
        var hEq = (pay + allowSum) / mb.hours;
        if (hEq + 1e-9 < minH) w.push('월급(기본급+제수당) ' + won(pay + allowSum) + '원 ÷ ' + mb.hours + '시간 = 시간당 ' + won(Math.floor(hEq)) + '원으로 ' + U.settings.year + '년 최저시급 ' + won(minH) + '원보다 적습니다. 월 ' + won(Math.ceil(minH * mb.hours)) + '원 이상이어야 합니다.');
      }
    }
    if (/위약금|배상|손해/.test(v('c-etc') + v('c-allow'))) w.push('위약금이나 손해배상액을 미리 정하는 약정은 할 수 없습니다(근로기준법 §20 위약 예정의 금지).');
    if (type === 'fixed' && v('c-start') && v('c-end') && v('c-end') <= v('c-start')) w.push('계약 종료일이 개시일보다 빠릅니다.');
    return w;
  }

  // ---------- 화면 ----------
  function renderPT() {
    $('pt-table').querySelector('tbody').innerHTML = pt.map(function (r, i) {
      return '<tr data-i="' + i + '"><td><b>' + r.d + '</b></td><td><input type="time" data-k="s" value="' + r.s + '"></td><td><input type="time" data-k="e" value="' + r.e + '"></td><td><input type="number" min="0" step="10" data-k="b" value="' + (r.b || 0) + '"></td></tr>';
    }).join('');
  }
  function refresh() {
    $('row-end').style.display = type === 'fixed' ? '' : 'none';
    $('ft-time').style.display = type === 'part' ? 'none' : '';
    $('pt-time').style.display = type === 'part' ? '' : 'none';
    $('row-sathours').style.display = v('c-sat') === 'paid' ? '' : 'none';
    $('row-fixedot').style.display = v('c-fixedot') ? '' : 'none';
    $('row-prob90').style.display = P(v('c-prob')) > 0 ? '' : 'none';
    $('c-type').querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === type); });
    $('paper').innerHTML = D.toHTML(build());
    var w = warnings();
    $('c-warn').innerHTML = w.map(function (x) { return '<div class="lb-warn">⚠️ ' + U.esc(x) + '</div>'; }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    FIELDS.forEach(function (id) {
      var el = $(id), s = U.load('f:' + id, null);
      if (s != null) { if (el.type === 'checkbox') el.checked = !!s; else el.value = s; }
      var h = function () { U.save('f:' + id, el.type === 'checkbox' ? el.checked : el.value); refresh(); };
      el.addEventListener('input', h); el.addEventListener('change', h);
    });
    if (!$('c-date').value) $('c-date').value = U.today();
    renderPT();
    $('pt-table').addEventListener('input', function (e) {
      var tr = e.target.closest('tr'); if (!tr) return;
      pt[Number(tr.dataset.i)][e.target.dataset.k] = e.target.value; U.save('c-pt', pt); refresh();
    });
    $('c-type').querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { type = b.dataset.v; U.save('c-type', type); refresh(); }); });
    $('c-loadcalc').addEventListener('click', function () {
      var items = U.load('wageItems', null);
      if (!items || !items.length) { alert('계산기 ① 탭에 임금 항목을 먼저 입력하세요.'); return; }
      var base = items.filter(function (x) { return x.name === '기본급'; })[0];
      if (base) $('c-pay').value = won(base.amount);
      $('c-allow').value = items.filter(function (x) { return x.name !== '기본급' && x.amount; }).map(function (x) { return x.name + ' ' + won(x.amount) + (x.period !== '월' ? ' (' + x.period + ')' : ''); }).join('\n');
      ['c-pay', 'c-allow'].forEach(function (id) { U.save('f:' + id, $(id).value); });
      refresh();
    });
    $('c-docx').addEventListener('click', function () {
      var name = '근로계약서_' + (v('c-name') || '근로자') + '_' + (v('c-date') || U.today()).replace(/-/g, '') + '.docx';
      D.downloadDocx(build(), name);
    });
    $('c-reset').addEventListener('click', function () {
      if (!confirm('입력한 내용을 모두 지울까요?')) return;
      FIELDS.forEach(function (id) { U.save('f:' + id, null); });
      location.reload();
    });
    U.onSettings(refresh);
    U.bindMoney();
    refresh();
  });
})();
