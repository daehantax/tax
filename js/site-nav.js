/* ===========================================================
   모든 페이지 공통 메뉴 (PC: 왼쪽 세로 / 좁은 화면: 위쪽 「메뉴」 버튼)
   - 각 페이지에서 <script src="(상대경로)/js/site-menu.js"> 다음에
     <script src="(상대경로)/js/site-nav.js"> 를 넣으면 메뉴가 생깁니다.
   - 분야(회계와세무·경영…)를 세로로 늘어놓고, 지금 분야 아래에 도구 목록을 펼칩니다.
   - 잠긴 분야(대한세무법인·내부결재문서)는 홈 화면에서 비밀번호를 확인합니다.
   =========================================================== */
(function () {
  var MENU = window.DH_MENU || [];
  var script = document.currentScript;
  // 사이트 맨 위 폴더 주소 (이 파일은 js/ 안에 있으므로 한 단계 위)
  var ROOT = new URL('..', script.src).href;
  var here = decodeURIComponent(location.href.split('#')[0].split('?')[0]);
  var rootDec = decodeURIComponent(ROOT);
  var rel = here.indexOf(rootDec) === 0 ? here.slice(rootDec.length) : '';
  var isHome = rel === '' || rel === 'index.html';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function isExt(h) { return /^https?:/.test(h); }
  function url(h) { return isExt(h) ? h : ROOT + h.split('/').map(encodeURIComponent).join('/'); }

  // 지금 페이지가 속한 분야: 메뉴에 등록된 주소 → 없으면 폴더 이름으로 판단
  var current = null;
  MENU.forEach(function (g) {
    if (g.items.some(function (it) { return it.href === rel; })) current = g;
  });
  if (!current) MENU.forEach(function (g) { if (rel.indexOf(g.folder + '/') === 0) current = g; });

  function groupKeyFromHash() {
    var k = location.hash.replace('#', '');
    return MENU.some(function (g) { return g.key === k; }) ? k : '';
  }

  var nav = document.createElement('div');   // 페이지의 nav{} 꾸밈과 섞이지 않도록 div 사용
  nav.className = 'dhn';
  nav.setAttribute('role', 'navigation'); nav.setAttribute('aria-label', '사이트 메뉴');

  function render() {
    var activeKey = isHome ? groupKeyFromHash() : (current ? current.key : '');
    var active = MENU.filter(function (g) { return g.key === activeKey; })[0];
    // 잠긴 분야의 도구 목록은 그 분야 안에 들어와 있을 때만 보여 줌
    var showTools = active && (!active.locked || !isHome || window.DH_UNLOCKED && window.DH_UNLOCKED[active.key]);
    var h = '<div class="dhn-top"><a class="dhn-brand" href="' + ROOT + 'index.html">대한세무법인 <small>세무 도구</small></a>' +
      '<button type="button" class="dhn-toggle" aria-expanded="false">메뉴</button></div>';
    var tools = !showTools ? '' : '<div class="dhn-tools">' + active.items.map(function (it) {
      var ext = isExt(it.href);
      return '<a class="dhn-tool' + (it.href === rel ? ' active' : '') + '" href="' + url(it.href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(it.t) + (ext ? ' ↗' : '') + '</a>';
    }).join('') + '</div>';
    h += '<div class="dhn-groups">' + MENU.map(function (g) {
      var on = g.key === activeKey;
      return '<a class="dhn-group' + (on ? ' on' : '') + '" href="' + ROOT + 'index.html#' + g.key + '">' + esc(g.name) + (g.locked ? '<i aria-label="직원 전용"></i>' : '') + '</a>' + (on ? tools : '');
    }).join('');
    if (window.DH_EXTERNAL) h += '<a class="dhn-group dhn-ext" href="' + window.DH_EXTERNAL.href + '" target="_blank" rel="noopener">' + esc(window.DH_EXTERNAL.name) + ' ↗</a>';
    h += '</div>';
    nav.innerHTML = h;
    nav.querySelector('.dhn-toggle').addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
      place();
    });
  }
  render();

  // PC에서는 css/site.css 가 왼쪽에 고정합니다.
  // 좁은 화면에서는 페이지 맨 위에 띄워서 놓고, 그 높이만큼 페이지 전체를 아래로 밉니다.
  var wide = window.matchMedia('(min-width: 1160px)');
  function place() {
    if (wide.matches) { nav.removeAttribute('style'); return; }
    nav.style.width = document.documentElement.clientWidth + 'px';
    nav.style.top = '0px'; nav.style.left = '0px';
    var r = nav.getBoundingClientRect();
    nav.style.top = (-(r.top + window.scrollY)) + 'px';
    nav.style.left = (-(r.left + window.scrollX)) + 'px';
    document.documentElement.style.setProperty('--dhn-h', nav.offsetHeight + 'px');
  }
  function mount() {
    document.body.insertBefore(nav, document.body.firstChild);
    document.documentElement.classList.add('dh-has-nav');
    place();
  }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  window.addEventListener('resize', place);
  window.addEventListener('load', place);
  document.addEventListener('DOMContentLoaded', place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  if (isHome) window.addEventListener('hashchange', function () { render(); place(); });

  window.DH_NAV = { root: ROOT, url: url, isExt: isExt, render: function () { render(); place(); } };
})();
