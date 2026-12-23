/* ===========================================================
   법인설립 의뢰서 화면 동작
   - data-mode="client" : 고객용 (이 기기에 자동 저장)
   - data-mode="review" : 직원용 (저장하지 않음, 받은 PDF 불러오기)
   서버로 보내는 코드는 없습니다. PDF 파일 속 '키워드' 칸에 입력값을
   함께 넣어 두고, 검토 화면이 그 값을 다시 읽습니다.
   =========================================================== */
(function () {
  var C = window.CORP, $ = function (id) { return document.getElementById(id); };
  var REVIEW = document.body.dataset.mode === 'review', KEY = 'dh_corp_form_v1';
  var SIDO = ['서울', '경기', '인천', '부산', '대구', '광주', '대전', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
  var REL = C.KIN.concat(['친족 아님', '법인 주주']), ROLE = ['대표이사', '사내이사', '기타비상무이사', '사외이사', '감사'];
  var FIELDS = ['who', 'tel', 'email', 'name1', 'name2', 'name3', 'eng', 'purpose', 'permit', 'convert', 'sido', 'addr', 'lease', 'leaseName',
    'hope', 'fiscal', 'capital', 'par', 'memo'];
  var TEL = 'type="tel" inputmode="tel" data-tel', MAIL = 'type="email" inputmode="email" lang="en" autocapitalize="none" autocorrect="off" spellcheck="false"';
  var AGREE = ['agree1', 'agree2', 'agree3'];
  var form = $('form'), pdfUrl = '', pdfFile = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function opts(a, first) { return (first == null ? '' : '<option value="">' + first + '</option>') + a.map(function (x) { return '<option>' + x + '</option>'; }).join(''); }
  function f(label, inner, o) { o = o || {}; return '<label class="f' + (o.wide ? ' wide' : '') + '"><span>' + label + (o.req ? ' <b>*</b>' : '') + '</span>' + inner + (o.help ? '<small class="help">' + o.help + '</small>' : '') + '</label>'; }
  // 칸에 name 속성을 쓰지 않습니다. name1 같은 이름이 있으면 브라우저가 사람 이름을 상호 칸에 멋대로 채웁니다.
  // autocomplete 에 브라우저가 모르는 값을 넣어 자동완성도 막습니다. 예시 글자(placeholder)도 넣지 않습니다.
  function inp(n, extra) { return '<input' + (n ? ' data-f="' + n + '"' : '') + ' maxlength="100" autocomplete="dh-off" ' + (extra || '') + '>'; }
  function F(n) { return form.querySelector('[data-f="' + n + '"]'); }
  function sel(n, a, first) { return '<select data-f="' + n + '" autocomplete="dh-off">' + opts(a, first) + '</select>'; }

  form.innerHTML =
    '<section class="card"><h2>신청하시는 분</h2><div class="grid">' +
      f('이름', inp('who'), { req: 1 }) + f('연락처', inp('tel', TEL), { req: 1 }) + f('이메일', inp('email', MAIL), { wide: 1 }) +
    '</div></section>' +
    '<section class="card"><h2>회사</h2><div class="grid">' +
      f('상호 1순위', inp('name1'), { req: 1, wide: 1, help: '같은 시·군에 같은 이름의 회사가 있으면 쓸 수 없습니다. 2·3순위도 적어 주시면 빨라집니다.' }) +
      f('상호 2순위', inp('name2')) + f('상호 3순위', inp('name3')) + f('영문 상호', inp('eng'), { wide: 1, help: '필요한 경우만 적어 주세요.' }) +
      f('목적사업', '<textarea data-f="purpose" rows="5" maxlength="1500"></textarea>', { req: 1, wide: 1, help: '한 줄에 하나씩 적어 주세요(예: 전자상거래업). 앞으로 할 사업도 함께 적으면 나중에 변경 비용을 아낄 수 있습니다.' }) +
      f('허가·등록이 필요한 업종인가요?', sel('permit', ['필요 없음', '필요함', '잘 모름'], '선택')) +
      f('지금 하는 개인사업을 법인으로 바꾸나요?', sel('convert', ['아니요', '예'], '선택')) +
      f('본점 시·도', sel('sido', SIDO, '선택'), { req: 1 }) + f('나머지 주소', inp('addr'), { req: 1, help: '아직 정하지 않았으면 시·군·구까지만 적어 주세요.' }) +
      f('사업장', sel('lease', ['임대 계약 완료', '임대 예정', '본인 소유', '아직 못 정함'], '선택')) +
      f('임대차계약 명의 (반드시 법인 명의로 해야 함)', sel('leaseName', ['법인 명의로 할 예정', '개인 명의로 계약함', '해당 없음', '잘 모름'], '선택')) +
      f('설립 희망일', '<input data-f="hope" type="date">') + f('결산월', '<input data-f="fiscal" value="12월" readonly>') +
    '</div></section>' +
    '<section class="card"><h2>자본금과 주주</h2><div class="grid">' +
      f('자본금 (원)', inp('capital', 'inputmode="numeric" data-num'), { req: 1 }) +
      f('1주 금액', sel('par', ['100원', '500원', '1,000원', '5,000원', '10,000원']), { req: 1, help: '잘 모르시면 그대로 두세요.' }) +
      '</div><p class="help" id="total"></p><div id="holders"></div><button type="button" class="btn" data-add="holders">주주 추가</button><p class="help" style="margin-top:10px"><b>미성년자나 외국인 주주가 있으면 세무사님과 상의하세요.</b></p><p class="sum" id="sum"></p>' +
    '</section>' +
    '<section class="card"><h2>임원</h2><p class="help">대표이사 1명은 꼭 필요합니다. 주식이 없는 이사나 감사가 1명 있으면 설립 절차가 간단해집니다.</p>' +
      '<div id="officers"></div><button type="button" class="btn" data-add="officers">임원 추가</button></section>' +
    '<section class="card"><h2>그 밖에 전할 말</h2>' + f('메모', '<textarea data-f="memo" rows="3" maxlength="1000"></textarea>', { help: '주민등록번호는 적지 마세요. 필요한 서류는 법무사가 따로 안내합니다.' }) + '</section>' +
    '<section class="card"><h2>개인정보 동의</h2>' +
      '<div class="terms"><b>수집·이용</b><br>목적: 법인설립 상담과 서류 준비 / 항목: 이름, 연락처, 이메일, 주소, 주주·임원 및 지분 내용 / 보유기간: 법인설립 업무가 끝날 때까지(법령에 보관 의무가 있으면 그 기간)</div>' +
      '<label class="agree"><input type="checkbox" data-f="agree1"><span>개인정보 수집·이용에 동의합니다. (필수)</span></label>' +
      '<div class="terms"><b>제3자 제공</b><br>받는 자: 대한세무법인이 설립등기를 의뢰하는 법무사 / 목적: 법인설립 등기 / 항목: 이 의뢰서에 적은 내용 / 보유기간: 등기 업무가 끝날 때까지(법령에 보관 의무가 있으면 그 기간)</div>' +
      '<label class="agree"><input type="checkbox" data-f="agree2"><span>법무사에게 제공하는 것에 동의합니다. (필수)</span></label>' +
      '<label class="agree"><input type="checkbox" data-f="agree3"><span>주주·임원 본인에게 알리고 동의를 받았습니다. (필수)</span></label>' +
      '<p class="help">동의하지 않을 수 있으며, 이 경우 법인설립 업무를 진행하기 어렵습니다.</p></section>';

  function addPerson(kind, v) {
    v = v || {}; var H = kind === 'holders', el = document.createElement('div');
    el.className = 'person';
    el.innerHTML = '<div class="top"><b>' + (H ? '주주' : '임원') + ' <i style="font-style:normal"></i></b><button type="button" class="link" data-del>삭제</button></div><div class="grid">' +
      (H ? f('이름', inp('', 'data-k="name"')) + f('신청인과의 관계', '<select autocomplete="dh-off" data-k="rel">' + opts(REL, '선택') + '</select>') +
           f('연락처', inp('', 'data-k="tel" ' + TEL)) + f('이메일', inp('', 'data-k="email" ' + MAIL)) +
           f('주식수', inp('', 'data-k="qty" inputmode="numeric" data-num'), { wide: 1 }) + '</div><p class="calc"></p>'
         : f('직책', '<select autocomplete="dh-off" data-k="role">' + opts(ROLE) + '</select>') + f('이름', inp('', 'data-k="name"')) +
           f('연락처', inp('', 'data-k="tel" ' + TEL)) + f('이메일', inp('', 'data-k="email" ' + MAIL)) + '</div>');
    el.querySelectorAll('[data-k]').forEach(function (x) { if (v[x.dataset.k]) x.value = v[x.dataset.k]; });
    $(kind).appendChild(el);
  }
  function people(kind) {
    return [].map.call($(kind).children, function (el) {
      var o = {}; el.querySelectorAll('[data-k]').forEach(function (x) { o[x.dataset.k] = x.value.trim(); }); return o;
    });
  }
  function collect() {
    var d = {}; FIELDS.forEach(function (n) { d[n] = F(n).value.trim(); });
    AGREE.forEach(function (n) { d[n] = F(n).checked; });
    d.holders = people('holders'); d.officers = people('officers');
    if (REVIEW) d.staffNote = $('staffNote').value.trim();
    return d;
  }
  function str(v) { return typeof v === 'string' ? v.slice(0, 1500) : ''; }
  function list(v, keys) { return (Array.isArray(v) ? v : []).slice(0, 30).map(function (o) { var r = {}; keys.forEach(function (k) { r[k] = str(o && o[k]).slice(0, 100); }); return r; }); }
  function fill(d) {
    d = d && typeof d === 'object' ? d : {};
    FIELDS.forEach(function (n) { var e = F(n); e.value = str(d[n]); if (e.tagName === 'SELECT' && e.selectedIndex < 0) e.selectedIndex = 0; });
    F('fiscal').value = '12월'; // 결산월은 12월로 고정
    if (!d.par) F('par').value = '5,000원';
    AGREE.forEach(function (n) { F(n).checked = d[n] === true; });
    $('holders').innerHTML = ''; $('officers').innerHTML = '';
    var h = list(d.holders, ['name', 'rel', 'tel', 'email', 'qty']), o = list(d.officers, ['role', 'name', 'tel', 'email']);
    (h.length ? h : [{ rel: '본인' }]).forEach(function (x) { addPerson('holders', x); });
    (o.length ? o : [{ role: '대표이사' }]).forEach(function (x) { addPerson('officers', x); });
    if (REVIEW) $('staffNote').value = str(d.staffNote);
    prev = applicant();
    if (!REVIEW) linked().forEach(function (el) { // 신청인과 같은 사람이면 빈칸을 채움
      var n = cell(el, 'name'); if (n.value && n.value !== prev.name) return;
      ['name', 'tel', 'email'].forEach(function (k) { var c = cell(el, k); if (!c.value) c.value = prev[k]; });
    });
    refresh();
  }

  /* ---------- 신청인 → 주주(본인)·대표이사 자동 채움 ----------
     아직 신청인과 같은 값인 칸만 따라 바뀝니다. 고객이 직접 고친 칸은 그대로 둡니다. */
  var prev = { name: '', tel: '', email: '' };
  function applicant() { return { name: F('who').value, tel: F('tel').value, email: F('email').value }; }
  function cell(el, k) { return el.querySelector('[data-k="' + k + '"]'); }
  function linked() {
    var find = function (kind, k, v) { return [].filter.call($(kind).children, function (el) { return cell(el, k).value === v; })[0]; };
    return [find('holders', 'rel', '본인'), find('officers', 'role', '대표이사')].filter(Boolean);
  }
  function follow() {
    var now = applicant();
    linked().forEach(function (el) {
      if (cell(el, 'name').value !== prev.name) return; // 다른 사람으로 바꾼 줄
      ['name', 'tel', 'email'].forEach(function (k) { var c = cell(el, k); if (c.value === prev[k]) c.value = now[k]; });
    });
    prev = now;
  }
  function phone(v) {
    var n = v.replace(/\D/g, '').slice(0, 12);
    if (/^1\d{3}/.test(n)) return n.replace(/^(\d{4})(\d+)/, '$1-$2');
    var a = /^02/.test(n) ? 2 : /^050/.test(n) ? 4 : 3;
    if (n.length <= a) return n;
    var rest = n.slice(a), mid = rest.length > 7 ? rest.length - 4 : 3;
    return n.slice(0, a) + '-' + rest.slice(0, mid) + (rest.length > mid ? '-' + rest.slice(mid) : '');
  }

  function refresh() {
    var d = collect(), total = C.shares(d), whole = total % 1 === 0, sum = 0;
    ['holders', 'officers'].forEach(function (k) { [].forEach.call($(k).children, function (el, i) { el.querySelector('i').textContent = i + 1; }); });
    [].forEach.call($('holders').children, function (el, i) {
      var q = C.num(d.holders[i].qty); sum += q;
      el.querySelector('.calc').textContent = q ? '지분율 ' + C.pct(q, total) + '% · ' + C.won(q * C.num(d.par)) : '';
    });
    $('total').textContent = !total ? '자본금을 넣으면 총 주식수가 계산됩니다.' : whole ? '총 주식수 ' + total.toLocaleString() + '주' : '자본금이 1주 금액으로 나누어떨어지지 않습니다.';
    var s = $('sum'), left = total - sum; s.hidden = !total || !whole;
    s.classList.toggle('bad', left !== 0);
    s.textContent = left === 0 ? '주식 ' + total.toLocaleString() + '주가 모두 배정되었습니다.' : left > 0 ? '아직 ' + left.toLocaleString() + '주가 남았습니다.' : (-left).toLocaleString() + '주가 초과되었습니다.';
    if (REVIEW) {
      $('checks').innerHTML = C.review(d).map(function (c) { return '<li class="' + (c.ok ? 'yes' : 'no') + '"><em>' + (c.ok ? '이상 없음' : '확인') + '</em><div><b>' + esc(c.t) + '</b><span>' + esc(c.m) + '</span></div></li>'; }).join('');
      $('msg').value = message(d);
    }
    return d;
  }
  function message(d) {
    var hs = d.holders.filter(function (h) { return h.name; }), total = C.shares(d);
    return ['[법인설립 등기 의뢰] 대한세무법인', '', '안녕하세요. 아래 고객의 법인설립 등기를 부탁드립니다. 자세한 내용은 첨부한 PDF를 봐 주세요.', '',
      '고객: ' + (d.who || '-') + ' / ' + (d.tel || '-'),
      '상호: ' + ([d.name1, d.name2, d.name3].filter(Boolean).join(' → ') || '-'),
      '본점: ' + ([d.sido, d.addr].filter(Boolean).join(' ') || '-'),
      '자본금: ' + (d.capital ? d.capital + '원 (1주 ' + d.par + ', 총 ' + total.toLocaleString() + '주)' : '-'),
      '주주: ' + (hs.map(function (h) { return h.name + ' ' + C.pct(C.num(h.qty), total) + '%'; }).join(', ') || '-'),
      '임원: ' + (d.officers.filter(function (o) { return o.name; }).map(function (o) { return o.role + ' ' + o.name; }).join(', ') || '-')]
      .concat(d.hope ? ['설립 희망일: ' + d.hope] : [], d.staffNote ? ['', '전달사항: ' + d.staffNote] : [], ['', '필요한 서류와 신분 확인은 고객에게 직접 연락 부탁드립니다.']).join('\n');
  }

  function problems(d) {
    var e = [], total = C.shares(d);
    [['who', '신청인 이름'], ['tel', '신청인 연락처'], ['name1', '상호 1순위'], ['purpose', '목적사업'], ['sido', '본점 시·도'], ['addr', '본점 주소'], ['capital', '자본금']]
      .forEach(function (x) { if (!d[x[0]]) e.push(x[1] + ' 칸을 채워 주세요.'); });
    if (d.capital && (!total || total % 1)) e.push('자본금이 1주 금액으로 나누어떨어지게 적어 주세요.');
    if (d.holders.some(function (h) { return !!h.name !== !!C.num(h.qty); })) e.push('주주마다 이름과 주식수를 모두 적어 주세요.');
    else if (total && total % 1 === 0 && d.holders.reduce(function (s, h) { return s + C.num(h.qty); }, 0) !== total) e.push('주주들의 주식수 합계를 총 주식수와 맞춰 주세요.');
    if (!d.officers.some(function (o) { return o.role === '대표이사' && o.name; })) e.push('대표이사 이름을 적어 주세요.');
    if (!REVIEW && !(d.agree1 && d.agree2 && d.agree3)) e.push('개인정보 동의 3가지를 확인해 주세요.');
    return e;
  }
  // 주민등록번호 모양(앞 6자리는 날짜)이 있으면 PDF를 만들지 않음
  function hasRRN(d) { return /(^|\D)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\s*-?\s*[1-8]\d{6}(?!\d)/.test(Object.keys(d).map(function (k) { return typeof d[k] === 'object' ? d[k].map(function (o) { return Object.values(o).join('\n'); }).join('\n') : d[k]; }).join('\n')); }

  /* ---------- A4 종이 만들기: 한 줄씩 넣다가 넘치면 다음 장 ---------- */
  function today() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  function rows(d) {
    var R = [], total = C.shares(d), dash = function (v) { return esc(v) || '-'; };
    var sec = function (t) { R.push({ h: '<div class="sec">' + t + '</div>', keep: 1 }); };
    var kv = function (a) { R.push({ h: '<div class="r">' + a.map(function (x) { return '<div class="k">' + x[0] + '</div><div>' + dash(x[1]) + '</div>'; }).join('') + '</div>' }); };
    var tr = function (a, hd) { R.push({ h: '<div class="r' + (hd ? ' hd' : '') + '">' + a.map(function (x) { return '<div' + (/^[\d,.]+(주|%|원)$/.test(x) ? ' class="num"' : '') + '>' + dash(x) + '</div>'; }).join('') + '</div>', keep: hd }); };
    var lines = function (label, v) { var L = v.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean); (L.length ? L : ['']).forEach(function (s, i) { kv([[i ? '' : label, s]]); }); };
    R.push({ h: '<div class="title">법인설립 의뢰서</div><div class="meta">작성일 ' + today() + (REVIEW ? ' · 대한세무법인 검토본' : '') + '</div>' });
    sec('신청인'); kv([['이름', d.who], ['연락처', d.tel]]); kv([['이메일', d.email]]);
    sec('회사'); kv([['상호 1순위', d.name1]]); kv([['상호 2순위', d.name2], ['상호 3순위', d.name3]]); kv([['영문 상호', d.eng]]); lines('목적사업', d.purpose);
    kv([['본점 주소', [d.sido, d.addr].filter(Boolean).join(' ')]]); kv([['사업장', d.lease], ['계약 명의', d.leaseName]]);
    kv([['인허가', d.permit], ['개인사업 전환', d.convert]]); kv([['설립 희망일', d.hope], ['결산월', d.fiscal]]);
    sec('자본금과 주주'); kv([['자본금', d.capital ? d.capital + '원' : ''], ['1주 금액', d.par]]); kv([['총 주식수', total ? total.toLocaleString() + '주' : '']]);
    tr(['주주 이름', '신청인과의 관계', '주식수', '지분율', '금액'], 1);
    d.holders.filter(function (h) { return h.name; }).forEach(function (h) { var q = C.num(h.qty); tr([h.name, h.rel, q.toLocaleString() + '주', C.pct(q, total) + '%', C.won(q * C.num(d.par))]); });
    tr(['주주 이름', '연락처', '이메일'], 1);
    d.holders.filter(function (h) { return h.name; }).forEach(function (h) { tr([h.name, h.tel, h.email]); });
    sec('임원'); tr(['직책', '이름', '연락처', '이메일'], 1);
    d.officers.filter(function (o) { return o.name; }).forEach(function (o) { tr([o.role, o.name, o.tel, o.email]); });
    if (d.memo) { sec('메모'); lines('메모', d.memo); }
    if (d.staffNote) { sec('세무법인 전달사항'); lines('전달사항', d.staffNote); }
    var y = function (v) { return v ? '동의함' : '확인 안 됨'; };
    sec('개인정보 동의'); kv([['수집·이용', y(d.agree1)], ['법무사 제공', y(d.agree2)]]); kv([['주주·임원 동의', d.agree3 ? '받았음' : '확인 안 됨']]);
    return R;
  }
  function layout(d) {
    var box = document.createElement('div'); box.id = 'paper'; document.body.appendChild(box);
    var page, body, R = rows(d), LIMIT = 1123 - 52 - 60;
    var open = function () { page = document.createElement('div'); page.className = 'a4'; page.innerHTML = '<div class="b"></div>'; box.appendChild(page); body = page.firstChild; };
    open();
    for (var i = 0; i < R.length;) {
      var n = i, h = ''; do { h += R[n].h; } while (R[n++].keep && n < R.length); // 제목은 다음 줄과 같은 장에
      var t = document.createElement('div'); t.innerHTML = h; body.appendChild(t);
      if (body.offsetHeight > LIMIT && body.children.length > 1) { body.removeChild(t); open(); body.appendChild(t); }
      i = n;
    }
    [].forEach.call(box.children, function (p, i) { p.insertAdjacentHTML('beforeend', '<div class="pg">' + (i + 1) + ' / ' + box.children.length + '</div>'); });
    return box;
  }
  function b64(s) { var u = new TextEncoder().encode(s), o = ''; u.forEach(function (c) { o += String.fromCharCode(c); }); return btoa(o); }
  function unb64(s) { return new TextDecoder().decode(Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); })); }

  async function make() {
    var d = refresh(), e = problems(d), box = $('errors');
    if (hasRRN(d)) e.push('주민등록번호로 보이는 숫자가 있습니다. 지워 주세요.');
    $('result').hidden = true; box.hidden = !e.length;
    if (e.length) { box.innerHTML = '<p><b>아래 내용을 확인해 주세요.</b></p><ul>' + e.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; box.scrollIntoView({ block: 'center' }); return; }
    var btn = $('make'), label = btn.textContent, paper; btn.disabled = true; btn.textContent = '만드는 중…';
    try {
      if (document.fonts) await document.fonts.ready;
      paper = layout(d);
      var pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), pv = $('preview'); pv.innerHTML = '';
      for (var i = 0; i < paper.children.length; i++) {
        var cv = await window.html2canvas(paper.children[i], { scale: 2, backgroundColor: '#fff', logging: false });
        var img = cv.toDataURL('image/jpeg', 0.9);
        if (i) pdf.addPage(); pdf.addImage(img, 'JPEG', 0, 0, 210, 297);
        var im = new Image(); im.src = img; im.alt = '의뢰서 ' + (i + 1) + '쪽 미리보기'; pv.appendChild(im);
      }
      pdf.setProperties({ title: 'Corporation setup request', keywords: 'DHCORP1:' + b64(JSON.stringify(d)) + ':END' });
      var name = '법인설립의뢰서_' + (d.name1.replace(/[\\/:*?"<>|\s]+/g, '') || '회사') + (REVIEW ? '_검토본' : '') + '_' + today().replace(/-/g, '') + '.pdf';
      pdfFile = new File([pdf.output('blob')], name, { type: 'application/pdf' });
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
      pdfUrl = URL.createObjectURL(pdfFile); $('save').href = pdfUrl; $('save').download = name;
      var can = !!(navigator.canShare && navigator.canShare({ files: [pdfFile] }));
      $('share').hidden = !can; $('save').classList.toggle('main', !can);
      $('shareHelp').textContent = can ? '보내기를 누른 뒤 카카오톡과 받는 사람을 고르세요.' : 'PDF를 저장한 뒤 카카오톡 대화창에 파일로 첨부해 보내세요.';
      $('result').hidden = false; $('result').scrollIntoView({ block: 'start' });
    } catch (err) {
      console.error(err); box.hidden = false; box.textContent = 'PDF를 만들지 못했습니다. 다른 인터넷 앱(크롬, 사파리)에서 다시 시도해 주세요.';
    } finally { if (paper) paper.remove(); btn.disabled = false; btn.textContent = label; }
  }
  async function copy(text, btn) {
    var old = btn.dataset.label || (btn.dataset.label = btn.textContent), ok = true;
    try { await navigator.clipboard.writeText(text); } catch (e) { ok = false; }
    btn.textContent = ok ? '복사했습니다' : '복사 실패: 직접 선택해 복사하세요'; setTimeout(function () { btn.textContent = old; }, 2000);
  }

  function changed() {
    $('result').hidden = true; // 내용이 바뀌면 예전 PDF를 보내지 않도록 숨김
    var d = refresh(); if (!REVIEW) try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('input', function (e) {
    if ('num' in e.target.dataset) { var n = C.num(e.target.value); e.target.value = n ? n.toLocaleString('ko-KR') : ''; }
    if ('tel' in e.target.dataset && e.target.selectionStart === e.target.value.length) e.target.value = phone(e.target.value);
    if (['who', 'tel', 'email'].indexOf(e.target.dataset.f) >= 0) follow();
    changed();
  });
  form.addEventListener('change', function (e) { // 다른 사람 이름으로 바꾸면 신청인의 연락처·이메일은 비움
    var el = e.target.closest('.person'), now = applicant();
    if (!el || e.target.dataset.k !== 'name' || e.target.value.trim() === now.name.trim()) return;
    ['tel', 'email'].forEach(function (k) { var c = cell(el, k); if (c.value === now[k]) c.value = ''; });
    changed();
  });
  form.addEventListener('click', function (e) {
    var a = e.target.dataset.add;
    if (a) { if ($(a).children.length < 30) addPerson(a, a === 'officers' ? { role: '사내이사' } : {}); changed(); }
    if ('del' in e.target.dataset) { e.target.closest('.person').remove(); changed(); }
  });
  $('make').addEventListener('click', make);
  $('share').addEventListener('click', function () {
    navigator.share({ files: [pdfFile] }).catch(function (e) { if (e.name !== 'AbortError') $('shareHelp').textContent = '보내기가 되지 않습니다. PDF를 저장한 뒤 카카오톡에 첨부해 주세요.'; });
  });

  if (REVIEW) {
    fill({});
    var link = new URL('./', location.href).href; $('link').value = link;
    $('copyLink').addEventListener('click', function () { copy('[대한세무법인] 법인설립 의뢰서입니다.\n시간 나실 때 작성하시고, 마지막에 PDF를 만들어 이 대화방으로 보내 주세요.\n' + link, this); });
    $('copyMsg').addEventListener('click', function () { copy($('msg').value, this); });
    $('staffNote').addEventListener('input', changed);
    $('load').addEventListener('change', async function () {
      var file = this.files[0], m = $('loadMsg'); if (!file) return;
      try {
        var hit = new TextDecoder('latin1').decode(await file.arrayBuffer()).match(/DHCORP1:([A-Za-z0-9+/=]+):END/);
        if (!hit) throw 0;
        fill(JSON.parse(unb64(hit[1]))); $('result').hidden = true; $('errors').hidden = true; m.textContent = '불러왔습니다: ' + file.name;
      } catch (e) { fill({}); $('result').hidden = true; m.textContent = '이 파일에서 입력값을 찾지 못했습니다. 의뢰서 페이지에서 만든 PDF 원본인지 확인하거나, 아래에 직접 입력하세요.'; }
      this.value = '';
    });
  } else {
    var saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    fill({}); // 처음에는 항상 빈 양식. 쓰던 내용은 고객이 고를 때만 불러옴
    if (saved && (saved.who || saved.tel || saved.email || saved.name1 || saved.purpose || saved.capital)) $('draft').hidden = false;
    $('draftLoad').addEventListener('click', function () { fill(saved); changed(); $('draft').hidden = true; });
    $('draftDrop').addEventListener('click', function () { try { localStorage.removeItem(KEY); } catch (e) {} fill({}); $('draft').hidden = true; });
    $('clear').addEventListener('click', function () {
      if (!confirm('작성한 내용을 모두 지울까요? 되돌릴 수 없습니다.')) return;
      try { localStorage.removeItem(KEY); } catch (e) {} fill({}); $('draft').hidden = true; $('result').hidden = true; window.scrollTo(0, 0);
    });
    if (/KAKAOTALK/i.test(navigator.userAgent)) { $('kakao').hidden = false; $('kakaoOpen').href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href); }
  }
})();
