/* ===========================================================
   노무 도구 공통 화면 기능
   - 공통 설정(적용 연도, 5인 이상/미만) 저장·불러오기
   - ? 버튼 도움말 창
   - 숫자 표시(천 단위 쉼표), 입력값 저장(localStorage)
   =========================================================== */
(function () {
  var STORE_KEY = 'daehan-labor-v1';

  // ---------- 저장소 (브라우저가 막아도 오류 없이 동작) ----------
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) { return {}; }
  }
  function saveAll(obj) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(obj)); } catch (e) { /* 무시 */ }
  }
  function load(key, def) { var a = loadAll(); return a[key] != null ? a[key] : def; }
  function save(key, val) { var a = loadAll(); a[key] = val; saveAll(a); }

  // ---------- 숫자 ----------
  function won(n) { return Math.round(Number(n) || 0).toLocaleString('ko-KR'); }
  function n2(n) { var x = Math.round((Number(n) || 0) * 100) / 100; return x.toLocaleString('ko-KR', { maximumFractionDigits: 2 }); }
  function parseNum(v) { var n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, '')); return isFinite(n) ? n : 0; }
  // input.money 에 쉼표 자동 표시
  function bindMoney(root) {
    (root || document).querySelectorAll('input.money').forEach(function (el) {
      if (el.dataset.bound) return; el.dataset.bound = '1';
      el.addEventListener('input', function () {
        var pos = el.value.length - el.selectionStart;
        var raw = el.value.replace(/[^0-9]/g, '');
        el.value = raw ? Number(raw).toLocaleString('ko-KR') : '';
        try { el.setSelectionRange(el.value.length - pos, el.value.length - pos); } catch (e) { }
      });
    });
  }

  // ---------- 공통 설정 ----------
  var settings = {
    year: load('year', new Date() >= new Date('2027-01-01') ? '2027' : '2026'),
    size: load('size', 'large') // large = 5인 이상, small = 5인 미만
  };
  var listeners = [];
  function onSettings(fn) { listeners.push(fn); }
  function setSetting(k, v) {
    settings[k] = v; save(k, v);
    renderSettingsBar();
    listeners.forEach(function (fn) { fn(settings); });
  }
  function renderSettingsBar() {
    document.querySelectorAll('[data-setting]').forEach(function (seg) {
      var k = seg.dataset.setting;
      seg.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.value === String(settings[k])); });
    });
  }
  function bindSettingsBar() {
    document.querySelectorAll('[data-setting]').forEach(function (seg) {
      seg.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () { setSetting(seg.dataset.setting, b.dataset.value); });
      });
    });
    renderSettingsBar();
  }

  // ---------- ? 도움말 ----------
  var pop, backdrop;
  function ensurePop() {
    if (pop) return;
    backdrop = document.createElement('div'); backdrop.className = 'lb-pop-backdrop';
    pop = document.createElement('div'); pop.className = 'lb-pop'; pop.setAttribute('role', 'dialog');
    pop.innerHTML = '<button class="close" aria-label="닫기">×</button><h3></h3><div class="body"></div>';
    document.body.appendChild(backdrop); document.body.appendChild(pop);
    backdrop.addEventListener('click', closeHelp);
    pop.querySelector('.close').addEventListener('click', closeHelp);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeHelp(); });
  }
  function openHelp(key) {
    var h = (window.LABOR_HELP || {})[key];
    if (!h) return;
    ensurePop();
    pop.querySelector('h3').textContent = h.title;
    pop.querySelector('.body').innerHTML = h.html;
    pop.classList.add('open'); backdrop.classList.add('open');
  }
  function closeHelp() { if (pop) { pop.classList.remove('open'); backdrop.classList.remove('open'); } }
  // data-help="키" 가 붙은 곳 뒤에 ? 버튼을 자동으로 붙임
  function helpBtn(key) { return '<button type="button" class="lb-help" data-help-open="' + key + '" aria-label="설명 보기">?</button>'; }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-help-open]');
    if (t) { e.preventDefault(); openHelp(t.getAttribute('data-help-open')); }
  });
  function decorateHelp(root) {
    (root || document).querySelectorAll('[data-help]').forEach(function (el) {
      if (el.dataset.helpDone) return; el.dataset.helpDone = '1';
      el.insertAdjacentHTML('beforeend', helpBtn(el.dataset.help));
    });
  }

  // ---------- 탭 ----------
  function bindTabs(tabsEl, onChange) {
    var btns = tabsEl.querySelectorAll('button[data-tab]');
    function show(id) {
      btns.forEach(function (b) { b.classList.toggle('on', b.dataset.tab === id); });
      document.querySelectorAll('.lb-panel').forEach(function (p) { p.classList.toggle('on', p.id === id); });
      save('tab:' + location.pathname, id);
      if (onChange) onChange(id);
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
    var hash = location.hash.replace('#', '');
    var first = (hash && document.getElementById(hash)) ? hash : load('tab:' + location.pathname, btns[0] && btns[0].dataset.tab);
    if (!document.getElementById(first)) first = btns[0].dataset.tab;
    show(first);
    return show;
  }

  // ---------- 면책 문구 ----------
  function fillDisclaimer() {
    document.querySelectorAll('.lb-disclaimer').forEach(function (el) { el.textContent = window.LABOR_RULES.disclaimer; });
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  document.addEventListener('DOMContentLoaded', function () {
    bindSettingsBar(); decorateHelp(); bindMoney(); fillDisclaimer();
  });

  window.LaborUI = {
    load: load, save: save, won: won, n2: n2, parseNum: parseNum, bindMoney: bindMoney,
    settings: settings, onSettings: onSettings, setSetting: setSetting,
    openHelp: openHelp, helpBtn: helpBtn, decorateHelp: decorateHelp, bindTabs: bindTabs,
    esc: esc, today: today
  };
})();
