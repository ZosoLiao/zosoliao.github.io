/* 全站主题切换（明/暗）与笔记页搜索筛选 */
(function () {
  'use strict';

  var MOON_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z"/></svg>';
  var SUN_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';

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

  function initNotesFilter() {
    var input = document.getElementById('note-search');
    var pills = document.querySelectorAll('.filter-pills .pill');
    var featured = document.querySelector('.featured-card');
    var rows = document.querySelectorAll('.entry-list li');
    var countEl = document.getElementById('note-count');
    var emptyEl = document.getElementById('note-empty');
    if (!rows.length && !featured) return;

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
  }

  function initIntroLangToggle() {
    var btn = document.getElementById('intro-lang-toggle');
    var heading = document.getElementById('intro-heading');
    var zh = document.querySelector('[data-intro-lang="zh"]');
    var en = document.querySelector('[data-intro-lang="en"]');
    if (!btn || !zh || !en) return;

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
