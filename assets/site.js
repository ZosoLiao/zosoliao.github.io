/* 全站主题切换（明/暗）、单页 hash 标签切换与列表搜索筛选 */
(function () {
  'use strict';

  var MOON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
  var SUN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';

  var TAB_ALIASES = {
    '': 'home',
    home: 'home',
    fiction: 'fiction',
    novel: 'fiction',
    notes: 'notes',
    note: 'notes',
    miscellany: 'miscellany',
    zaji: 'miscellany',
    links: 'links',
    link: 'links'
  };

  var TAB_TITLES = {
    home: 'KojikaLiao',
    fiction: '小说 — KojikaLiao',
    notes: '笔记 — KojikaLiao',
    miscellany: '杂记 — KojikaLiao',
    links: '其余人类 — KojikaLiao'
  };

  function getTheme() {
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (e) {}
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    var btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.innerHTML = theme === 'dark' ? SUN_ICON : MOON_ICON;
      btn.setAttribute('aria-label', theme === 'dark' ? '切换为浅色模式' : '切换为深色模式');
      btn.title = theme === 'dark' ? '切换为浅色模式' : '切换为深色模式';
    }
  }

  function ensureHeaderTools() {
    var bar = document.querySelector('.site-header .bar');
    var nav = document.querySelector('.site-nav');
    if (!bar || !nav) return;

    if (!bar.querySelector('.header-right')) {
      var right = document.createElement('div');
      right.className = 'header-right';
      nav.parentNode.insertBefore(right, nav);
      right.appendChild(nav);

      var tools = document.createElement('div');
      tools.className = 'header-tools';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'theme-toggle';
      btn.className = 'icon-btn';
      btn.addEventListener('click', function () {
        var next = getTheme() === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem('theme', next); } catch (e) {}
        applyTheme(next);
      });
      tools.appendChild(btn);
      right.appendChild(tools);
    }

    applyTheme(getTheme());
  }

  function resolveTab(hash) {
    var key = (hash || '').replace(/^#/, '').trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(TAB_ALIASES, key) ? TAB_ALIASES[key] : null;
  }

  var BANNER_SKETCHES = [
    'assets/banner-sketch-1.webp',
    'assets/banner-sketch-2.webp',
    'assets/banner-sketch-3.webp',
    'assets/banner-sketch-4.webp',
    'assets/banner-sketch-5.webp'
  ];

  function getLastSketch() {
    try { return localStorage.getItem('lastBannerSketch') || ''; } catch (e) { return ''; }
  }

  function setLastSketch(url) {
    try { localStorage.setItem('lastBannerSketch', url); } catch (e) {}
  }

  function randomizeBannerArt(scope) {
    var root = scope || document;
    var imgs = root.querySelectorAll('.page-banner-art');
    if (!imgs.length) return;
    imgs.forEach(function (img) {
      var prev = getLastSketch() || img.getAttribute('data-current-sketch') || '';
      var pool = BANNER_SKETCHES.filter(function (u) { return u !== prev; });
      if (!pool.length) pool = BANNER_SKETCHES;
      var pick = pool[Math.floor(Math.random() * pool.length)];
      img.setAttribute('data-current-sketch', pick);
      img.setAttribute('src', pick);
      setLastSketch(pick);
    });
  }

  function applyActiveTab(shouldScroll) {
    var panels = document.querySelectorAll('.tab-panel[data-tab]');
    if (!panels.length) return;

    var tab = resolveTab(location.hash) || 'home';
    panels.forEach(function (panel) {
      var active = panel.getAttribute('data-tab') === tab;
      panel.hidden = !active;
      if (active) {
        randomizeBannerArt(panel);
      }
    });

    if (TAB_TITLES[tab]) {
      document.title = TAB_TITLES[tab];
    }

    document.querySelectorAll('.site-nav a').forEach(function (a) {
      var linkTab = a.getAttribute('data-tab-link') || resolveTab(new URL(a.href, location.href).hash);
      if (linkTab === tab) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });

    if (shouldScroll) {
      window.scrollTo(0, 0);
    }
  }

  var hashBound = false;
  function initTabs() {
    var panels = document.querySelectorAll('.tab-panel[data-tab]');
    if (!panels.length) return;
    applyActiveTab(false);
    if (!hashBound) {
      hashBound = true;
      window.addEventListener('hashchange', function () {
        if (document.querySelector('.tab-panel[data-tab]')) {
          applyActiveTab(true);
        }
      });
    }
  }

  function initNotesFilter() {
    var scopes = document.querySelectorAll('.filter-scope');
    if (!scopes.length) {
      scopes = document.querySelectorAll('main');
    }

    scopes.forEach(function (scope) {
      var input = scope.querySelector('.search-input');
      var pills = scope.querySelectorAll('.filter-pills .pill');
      var featured = scope.querySelector('.featured-card');
      var rows = scope.querySelectorAll('.entry-list li');
      var countEl = scope.querySelector('.result-count');
      var emptyEl = scope.querySelector('.empty-state');
      if (!rows.length && !featured) return;
      if (scope.dataset.filterBound === '1') return;
      scope.dataset.filterBound = '1';

      var activeCat = 'all';

      function update() {
        var q = (input ? input.value : '').trim().toLowerCase();
        var visible = 0;

        if (featured) {
          var fCat = featured.getAttribute('data-cat') || '';
          var fText = (featured.getAttribute('data-search') || featured.textContent).toLowerCase();
          var fShow = (activeCat === 'all' || fCat === activeCat) && (!q || fText.indexOf(q) !== -1);
          featured.style.display = fShow ? '' : 'none';
          if (fShow) visible++;
        }

        rows.forEach(function (li) {
          var cat = li.getAttribute('data-cat') || '';
          var text = (li.getAttribute('data-search') || li.textContent).toLowerCase();
          var show = (activeCat === 'all' || cat === activeCat) && (!q || text.indexOf(q) !== -1);
          li.style.display = show ? '' : 'none';
          if (show) visible++;
        });

        var unit = countEl ? (countEl.getAttribute('data-unit') || '篇笔记') : '篇笔记';
        if (countEl) countEl.textContent = visible + ' ' + unit;
        if (emptyEl) emptyEl.style.display = visible === 0 ? '' : 'none';
      }

      pills.forEach(function (p) {
        p.addEventListener('click', function () {
          pills.forEach(function (x) { x.classList.remove('active'); });
          p.classList.add('active');
          activeCat = p.getAttribute('data-filter') || 'all';
          update();
        });
      });

      if (input) input.addEventListener('input', update);
      update();
    });
  }

  function initIntroLangToggle() {
    var btn = document.getElementById('intro-lang-toggle');
    var heading = document.getElementById('intro-heading');
    var zh = document.querySelector('[data-intro-lang="zh"]');
    var en = document.querySelector('[data-intro-lang="en"]');
    if (!btn || !zh || !en) return;
    if (btn.dataset.langBound === '1') return;
    btn.dataset.langBound = '1';

    function getLang() {
      var saved = null;
      try { saved = localStorage.getItem('introLang'); } catch (e) {}
      return saved === 'en' ? 'en' : 'zh';
    }

    function applyLang(lang) {
      var isEn = lang === 'en';
      zh.hidden = isEn;
      en.hidden = !isEn;
      if (heading) heading.textContent = isEn ? 'About' : '关于';
      btn.textContent = isEn ? '中文' : 'EN';
      btn.setAttribute('aria-label', isEn ? '切换为中文' : 'Switch to English');
      btn.title = isEn ? '切换为中文' : 'Switch to English';
    }

    applyLang(getLang());
    btn.addEventListener('click', function () {
      var next = getLang() === 'en' ? 'zh' : 'en';
      try { localStorage.setItem('introLang', next); } catch (e) {}
      applyLang(next);
    });
  }

  function initSiteUI() {
    ensureHeaderTools();
    initTabs();
    initNotesFilter();
    initIntroLangToggle();
  }

  window.initSiteUI = initSiteUI;
  applyTheme(getTheme());
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSiteUI);
  } else {
    initSiteUI();
  }
})();
