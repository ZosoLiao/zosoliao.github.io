/* 数学笔记阅读页：滚动时高亮左侧目录 */
(function () {
  'use strict';
  var tocBox = document.querySelector('.doc-toc-box');
  if (tocBox && window.matchMedia('(max-width:820px)').matches) tocBox.open = false;

  var pages = Array.prototype.slice.call(document.querySelectorAll('.doc-page'));
  var links = Array.prototype.slice.call(document.querySelectorAll('.doc-toc a[href^="#p"]'));
  if (!pages.length || !links.length) return;

  function currentPage() {
    var y = window.scrollY + 140;
    var cur = pages[0];
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].getBoundingClientRect().top + window.scrollY <= y) cur = pages[i];
      else break;
    }
    return cur;
  }

  function update() {
    var id = '#' + currentPage().id;
    links.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === id);
    });
  }

  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { update(); ticking = false; });
  }, {passive: true});
  update();
})();
