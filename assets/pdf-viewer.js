/* 站内 PDF.js 内嵌阅读器：按页渲染为 Canvas，懒加载不卡顿 */
(function () {
  'use strict';

  var PDFJS_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
  var WORKER_URL = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (window.__pdfjsPromise) return window.__pdfjsPromise;
    window.__pdfjsPromise = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = PDFJS_URL;
      s.crossOrigin = 'anonymous';
      s.onload = function () {
        if (!window.pdfjsLib) {
          reject(new Error('pdfjsLib unavailable'));
          return;
        }
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = WORKER_URL;
        resolve(window.pdfjsLib);
      };
      s.onerror = function () {
        window.__pdfjsPromise = null;
        reject(new Error('Failed to load PDF.js'));
      };
      document.head.appendChild(s);
    });
    return window.__pdfjsPromise;
  }

  function initViewer(container) {
    if (!container || container.dataset.ready === '1') return;
    container.dataset.ready = '1';

    var src = container.getAttribute('data-src');
    if (!src) return;

    container.innerHTML =
      '<div class="pdf-toolbar">' +
        '<div class="pdf-nav">' +
          '<button type="button" class="pdf-btn" data-act="prev" aria-label="上一页">‹</button>' +
          '<span class="pdf-page-stat"><input type="number" class="pdf-page-input" min="1" value="1" aria-label="页码"> <span class="pdf-total">/ -</span></span>' +
          '<button type="button" class="pdf-btn" data-act="next" aria-label="下一页">›</button>' +
        '</div>' +
        '<div class="pdf-zoom">' +
          '<button type="button" class="pdf-btn" data-act="zoom-out" aria-label="缩小">−</button>' +
          '<span class="pdf-scale-label">适应宽度</span>' +
          '<button type="button" class="pdf-btn" data-act="zoom-in" aria-label="放大">+</button>' +
          '<button type="button" class="pdf-btn pdf-fit-btn" data-act="fit">还原</button>' +
        '</div>' +
      '</div>' +
      '<div class="pdf-stage"><div class="pdf-loading">正在加载笔记…</div></div>';

    var stage = container.querySelector('.pdf-stage');
    var pageInput = container.querySelector('.pdf-page-input');
    var totalEl = container.querySelector('.pdf-total');
    var scaleLabel = container.querySelector('.pdf-scale-label');
    var prevBtn = container.querySelector('[data-act="prev"]');
    var nextBtn = container.querySelector('[data-act="next"]');
    var zoomOutBtn = container.querySelector('[data-act="zoom-out"]');
    var zoomInBtn = container.querySelector('[data-act="zoom-in"]');
    var fitBtn = container.querySelector('[data-act="fit"]');

    var pdfDoc = null;
    var numPages = 0;
    var zoomFactor = 1.0;
    var currentPage = 1;
    var observer = null;
    var pageBoxes = [];
    var renderVersion = 0;
    var pageAspect = 1.414;

    function updateNavUi() {
      pageInput.value = String(currentPage);
      prevBtn.disabled = currentPage <= 1;
      nextBtn.disabled = numPages > 0 && currentPage >= numPages;
      scaleLabel.textContent = zoomFactor === 1 ? '适应宽度' : Math.round(zoomFactor * 100) + '%';
    }

    function getTargetWidth() {
      var w = stage.clientWidth - 24;
      if (w < 240) w = 240;
      var base = Math.min(w, 860);
      return Math.round(base * zoomFactor);
    }

    function renderPage(box, version) {
      if (!pdfDoc || !box || box.dataset.rendered === String(version) || box.dataset.rendering === String(version)) return;
      box.dataset.rendering = String(version);
      var pageNum = parseInt(box.dataset.page, 10);

      pdfDoc.getPage(pageNum).then(function (page) {
        if (version !== renderVersion) return;
        var baseVp = page.getViewport({ scale: 1 });
        var targetW = getTargetWidth();
        var cssScale = targetW / baseVp.width;
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var vp = page.getViewport({ scale: cssScale * dpr });

        var canvas = box.querySelector('canvas');
        if (!canvas) {
          canvas = document.createElement('canvas');
          box.innerHTML = '';
          box.appendChild(canvas);
        }
        canvas.width = Math.ceil(vp.width);
        canvas.height = Math.ceil(vp.height);
        canvas.style.width = targetW + 'px';
        canvas.style.height = Math.ceil(targetW * (baseVp.height / baseVp.width)) + 'px';
        box.style.width = targetW + 'px';
        box.style.height = Math.ceil(targetW * (baseVp.height / baseVp.width)) + 'px';

        var ctx = canvas.getContext('2d', { alpha: false });
        return page.render({ canvasContext: ctx, viewport: vp }).promise.then(function () {
          if (version === renderVersion) {
            box.dataset.rendered = String(version);
          }
        });
      }).catch(function () {
        box.dataset.rendering = '';
      });
    }

    function buildPages() {
      renderVersion++;
      var version = renderVersion;
      if (observer) observer.disconnect();
      stage.innerHTML = '';
      pageBoxes = [];

      var targetW = getTargetWidth();
      var estH = Math.round(targetW * pageAspect);

      var frag = document.createDocumentFragment();
      for (var i = 1; i <= numPages; i++) {
        var box = document.createElement('div');
        box.className = 'pdf-page-box';
        box.dataset.page = String(i);
        box.style.width = targetW + 'px';
        box.style.height = estH + 'px';
        box.innerHTML = '<span class="pdf-page-ph">' + i + '</span>';
        frag.appendChild(box);
        pageBoxes.push(box);
      }
      stage.appendChild(frag);

      if ('IntersectionObserver' in window) {
        observer = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              renderPage(entry.target, version);
              var n = parseInt(entry.target.dataset.page, 10);
              if (entry.intersectionRatio > 0.25) {
                currentPage = n;
                updateNavUi();
              }
            }
          });
        }, {
          root: null,
          rootMargin: '600px 0px 600px 0px',
          threshold: [0.01, 0.3]
        });
        pageBoxes.forEach(function (b) { observer.observe(b); });
      } else {
        pageBoxes.slice(0, 5).forEach(function (b) { renderPage(b, version); });
      }
      updateNavUi();
    }

    function goToPage(n) {
      if (!numPages) return;
      var target = Math.max(1, Math.min(numPages, n));
      currentPage = target;
      updateNavUi();
      var box = pageBoxes[target - 1];
      if (box) {
        box.scrollIntoView({ behavior: 'smooth', block: 'start' });
        renderPage(box, renderVersion);
      }
    }

    prevBtn.addEventListener('click', function () { goToPage(currentPage - 1); });
    nextBtn.addEventListener('click', function () { goToPage(currentPage + 1); });
    pageInput.addEventListener('change', function () {
      var val = parseInt(pageInput.value, 10);
      if (!isNaN(val)) goToPage(val);
    });
    zoomOutBtn.addEventListener('click', function () {
      zoomFactor = Math.max(0.6, Math.round((zoomFactor - 0.15) * 100) / 100);
      buildPages();
    });
    zoomInBtn.addEventListener('click', function () {
      zoomFactor = Math.min(2.0, Math.round((zoomFactor + 0.15) * 100) / 100);
      buildPages();
    });
    fitBtn.addEventListener('click', function () {
      zoomFactor = 1.0;
      buildPages();
    });

    loadPdfJs().then(function (pdfjsLib) {
      return pdfjsLib.getDocument({ url: src, withCredentials: false }).promise;
    }).then(function (doc) {
      pdfDoc = doc;
      numPages = doc.numPages;
      totalEl.textContent = '/ ' + numPages;
      pageInput.max = String(numPages);
      return doc.getPage(1);
    }).then(function (p1) {
      var vp = p1.getViewport({ scale: 1 });
      pageAspect = vp.height / vp.width;
      buildPages();
    }).catch(function () {
      stage.innerHTML =
        '<div class="pdf-fallback">站内阅读器暂时未能加载，' +
        '<a href="' + src + '" target="_blank" rel="noopener">点这里直接打开 PDF</a>。</div>';
    });
  }

  function initAll() {
    document.querySelectorAll('.pdf-viewer').forEach(initViewer);
  }

  window.initPdfViewers = initAll;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }
})();
