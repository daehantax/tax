/* ===========================================================
   계산과 자동 점검 (화면과 무관한 순수 계산만 모음)
   법령 기준이 바뀌면 이 파일만 고치면 됩니다. 기준: 2026.12
   =========================================================== */
(function (g) {
  var KIN = ['본인', '배우자', '부모', '자녀', '형제자매', '기타 친족'];
  // 과밀억제권역(수도권정비계획법 시행령 별표 1) 중 경기도 시 이름
  var GG_ALL = /(의정부|구리|하남|고양|수원|성남|안양|부천|광명|과천|의왕|군포)/;
  var GG_PART = /(남양주|시흥)/; // 일부 지역만 해당

  function num(v) { return Number(String(v == null ? '' : v).replace(/[^\d]/g, '')) || 0; }
  function shares(d) { var p = num(d.par), c = num(d.capital); return p && c ? c / p : 0; }
  function pct(n, total) { return total ? Math.round(n / total * 10000) / 100 : 0; }
  function won(n) { return n.toLocaleString('ko-KR') + '원'; }

  // 'yes' 해당 / 'maybe' 일부 해당 / 'no' 아님
  function zone(d) {
    var a = (d.addr || '').trim(), city = a.split(/\s+/)[0] || '';
    if (d.sido === '서울') return 'yes';
    if (d.sido === '인천') return /^(강화|옹진)/.test(city) ? 'no' : 'maybe';
    if (d.sido === '경기') return GG_ALL.test(city) ? 'yes' : GG_PART.test(city) || !city ? 'maybe' : 'no';
    return 'no';
  }
  // 설립등기 등록면허세(자본금 0.4%, 최저 112,500원) + 지방교육세 20%, 중과는 3배
  function regTax(cap, heavy) {
    var t = Math.max(Math.floor(cap * 0.004), 112500) * (heavy ? 3 : 1);
    return t + Math.floor(t * 0.2);
  }
  function review(d) {
    var out = [], add = function (ok, t, m) { out.push({ ok: ok, t: t, m: m }); };
    var cap = num(d.capital), total = shares(d), hs = d.holders.filter(function (h) { return h.name; });
    var sum = hs.reduce(function (s, h) { return s + num(h.qty); }, 0);
    var of = d.officers.filter(function (o) { return o.name; });
    var dirs = of.filter(function (o) { return o.role !== '감사'; }).length, aud = of.length - dirs;

    add(total > 0 && total % 1 === 0 && sum === total, '주식수 합계',
      total % 1 ? '자본금이 1주 금액으로 나누어떨어지지 않습니다.' : '총 ' + total.toLocaleString() + '주 중 ' + sum.toLocaleString() + '주가 배정되었습니다.');

    var kin = hs.filter(function (h) { return KIN.indexOf(h.rel) >= 0; }).reduce(function (s, h) { return s + num(h.qty); }, 0);
    var top = hs.reduce(function (m, h) { return Math.max(m, num(h.qty)); }, 0), over = Math.max(kin, top);
    add(!(total && over * 2 > total), '과점주주', total && over * 2 > total
      ? '본인·친족 합계 또는 1인 지분이 ' + pct(over, total) + '%로 50%를 넘습니다. 제2차 납세의무 대상이 될 수 있고, 설립 후 지분이 늘면 간주취득세를 확인해야 합니다.'
      : '본인·친족 합계 ' + pct(kin, total) + '%로 50% 이하입니다.');

    add(d.fund === '예', '주식 대금과 명의', d.fund === '예' ? '모든 주주가 본인 돈으로 낸다고 답했습니다.'
      : '답변: ' + (d.fund || '없음') + '. 명의신탁 증여의제, 자금 증여 여부를 확인하세요.');
    if (hs.some(function (h) { return h.rel === '자녀'; }) || d.minor === '있음') add(false, '자녀·미성년·외국인 주주',
      '자녀 주주는 자금출처와 증여세 신고, 미성년자는 법정대리인 서류, 외국인은 외국인투자 신고를 확인하세요.');

    var names = hs.map(function (h) { return h.name.replace(/\s/g, ''); });
    var free = of.filter(function (o) { return names.indexOf(o.name.replace(/\s/g, '')) < 0; });
    add(free.length > 0, '설립 조사보고자', free.length ? '주식이 없는 임원: ' + free.map(function (o) { return o.name + '(' + o.role + ')'; }).join(', ')
      : '임원이 모두 주주입니다. 주식 없는 이사나 감사를 1명 두지 않으면 공증인 조사보고가 필요합니다.');

    if (cap >= 1e9) add(dirs >= 3 && aud >= 1, '자본금 10억원 이상',
      '이사 3명 이상과 감사가 필요합니다(현재 이사 ' + dirs + '명, 감사 ' + aud + '명). 정관 공증과 주금납입보관증명서도 필요합니다.');
    else add(dirs >= 1, '임원 수', '이사 ' + dirs + '명, 감사 ' + aud + '명입니다. 자본금 10억원 미만은 이사 1~2명도 되고 감사는 없어도 됩니다.');

    var z = zone(d), a = won(regTax(cap, false)), b = won(regTax(cap, true));
    add(z === 'no' && !!d.sido, '본점 위치와 등록면허세', !d.sido ? '본점 시·도가 비어 있습니다.' : z === 'no'
      ? '과밀억제권역이 아닌 것으로 보입니다. 예상 세금 ' + a + ' (지방교육세 포함)'
      : (z === 'yes' ? '과밀억제권역입니다. ' : '과밀억제권역에 해당하는지 주소를 확인하세요. ') + '3배 중과 시 ' + b + ', 중과 제외 업종이나 산업단지면 ' + a + ' (지방교육세 포함)');

    add(d.permit === '필요 없음', '인허가', d.permit === '필요 없음' ? '필요 없다고 답했습니다. 업종을 보고 한 번 더 확인하세요.'
      : '답변: ' + (d.permit || '없음') + '. 최소 자본금과 목적사업 문구를 확인하세요.');
    add(d.lease === '본인 소유' || d.leaseName === '법인 명의로 할 예정', '사업장 계약',
      '사업장: ' + (d.lease || '미입력') + ', 계약 명의: ' + (d.leaseName || '미입력') + '. 사업자등록 때 법인 명의 계약서가 필요합니다. 본인 소유면 법인과의 임대차나 무상사용을 정리하세요.');
    if (d.convert === '예') add(false, '개인사업자 전환', '포괄양수도, 이월과세, 영업권 평가 등 전환 방법을 등기 전에 정하세요.');
    add(!!(d.agree1 && d.agree2), '개인정보 동의', d.agree1 && d.agree2 ? '수집·이용과 법무사 제공에 모두 동의했습니다.' : '동의가 확인되지 않았습니다. 법무사에게 보내기 전에 동의를 받으세요.');
    add(false, '상호 중복', '인터넷등기소에서 같은 시·군의 동일 상호를 검색하세요: ' + ([d.name1, d.name2, d.name3].filter(Boolean).join(', ') || '미입력'));
    return out;
  }
  var api = { num: num, shares: shares, pct: pct, won: won, zone: zone, regTax: regTax, review: review, KIN: KIN };
  if (typeof module !== 'undefined') module.exports = api; else g.CORP = api;
})(this);
