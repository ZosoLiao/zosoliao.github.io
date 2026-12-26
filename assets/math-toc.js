/* 数学笔记侧边目录：滚动高亮当前章节（Scroll Spy） */
(function () {
  'use strict';

  var currentObserver = null;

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
    if (!targets.length || !('IntersectionObserver' in window)) return;

    function setActive(el) {
      links.forEach(function (a) { a.classList.remove('is-active'); });
      var active = map.get(el);
      if (active) {
        active.classList.add('is-active');
        // Keep active item visible inside scrollable sidebar
        var sbRect = sidebar.getBoundingClientRect();
        var aRect = active.getBoundingClientRect();
        if (aRect.top < sbRect.top + 24 || aRect.bottom > sbRect.bottom - 24) {
          sidebar.scrollTop += (aRect.top - sbRect.top) - sbRect.height / 3;
        }
      }
    }

    var visible = new Set();
    currentObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      });
      if (visible.size > 0) {
        var first = targets.find(function (t) { return visible.has(t); });
        if (first) setActive(first);
      }
    }, {
      rootMargin: '-80px 0px -65% 0px',
      threshold: 0
    });

    targets.forEach(function (t) { currentObserver.observe(t); });
    setActive(targets[0]);
  }

  window.initMathToc = initMathToc;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMathToc);
  } else {
    initMathToc();
  }
})();
