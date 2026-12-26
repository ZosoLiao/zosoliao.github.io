/* 数学笔记/小说侧边目录：点击精准跳转 + 滚动高亮（Scroll Spy） */
(function () {
  'use strict';

  var currentObserver = null;
  var TOP_OFFSET = 80;

  function scrollToTarget(el) {
    var y = el.getBoundingClientRect().top + window.pageYOffset - TOP_OFFSET;
    window.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
  }

  function initMathToc() {
    if (currentObserver) {
      currentObserver.disconnect();
      currentObserver = null;
    }

    var sidebar = document.querySelector('.math-sidebar');
    if (!sidebar) return;

    var links = Array.prototype.slice.call(sidebar.querySelectorAll('a[href^="#"]'));
    if (!links.length) return;

    var map = new Map();
    var targets = [];
    links.forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var el = document.getElementById(id);
      if (el) {
        map.set(el, a);
        targets.push(el);
      }
    });
    if (!targets.length) return;

    var lockUntil = 0;

    function setActive(el, keepSidebarInView) {
      links.forEach(function (a) { a.classList.remove('is-active'); });
      var active = map.get(el);
      if (!active) return;
      active.classList.add('is-active');
      if (keepSidebarInView) {
        var sbRect = sidebar.getBoundingClientRect();
        var aRect = active.getBoundingClientRect();
        if (aRect.top < sbRect.top + 24 || aRect.bottom > sbRect.bottom - 24) {
          sidebar.scrollTop += (aRect.top - sbRect.top) - sbRect.height / 3;
        }
      }
    }

    // 点击侧边目录时立即定位到目标并短暂锁定高亮，避免连点时来回跳动或复原
    links.forEach(function (a) {
      if (a.dataset.tocBound === '1') return;
      a.dataset.tocBound = '1';
      a.addEventListener('click', function (e) {
        var id = a.getAttribute('href').slice(1);
        var el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        lockUntil = Date.now() + 600;
        setActive(el, false);
        scrollToTarget(el);
        if (history.replaceState) {
          history.replaceState(history.state, '', '#' + id);
        }
      });
    });

    // 移动端折叠目录点击后也精准跳转并收起面板
    var mobileToc = document.querySelector('.math-toc-mobile');
    if (mobileToc) {
      mobileToc.querySelectorAll('a[href^="#"]').forEach(function (a) {
        if (a.dataset.tocBound === '1') return;
        a.dataset.tocBound = '1';
        a.addEventListener('click', function (e) {
          var id = a.getAttribute('href').slice(1);
          var el = document.getElementById(id);
          if (!el) return;
          e.preventDefault();
          mobileToc.removeAttribute('open');
          scrollToTarget(el);
          if (history.replaceState) {
            history.replaceState(history.state, '', '#' + id);
          }
        });
      });
    }

    if (!('IntersectionObserver' in window)) return;

    var visible = new Set();
    currentObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      if (Date.now() < lockUntil) return;
      if (visible.size > 0) {
        var first = targets.find(function (t) { return visible.has(t); });
        if (first) setActive(first, true);
      }
    }, {
      rootMargin: '-80px 0px -65% 0px',
      threshold: 0
    });

    targets.forEach(function (t) { currentObserver.observe(t); });

    // 若 URL 自带 hash，初始高亮对应条目而不是强制复原到第一项
    var initEl = location.hash ? document.getElementById(location.hash.slice(1)) : null;
    if (initEl && map.has(initEl)) {
      setActive(initEl, true);
    } else {
      setActive(targets[0], false);
    }
  }

  window.initMathToc = initMathToc;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMathToc);
  } else {
    initMathToc();
  }
})();
