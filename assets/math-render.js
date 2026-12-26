/* 网页版数学公式渲染：使用 KaTeX 渲染 .math-body 中的 LaTeX 公式 */
(function () {
  'use strict';

  var KATEX_CSS = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';
  var KATEX_JS = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';
  var AUTORENDER_JS = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js';

  function loadCss(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.crossOrigin = 'anonymous';
    document.head.appendChild(link);
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var exist = document.querySelector('script[src="' + src + '"]');
      if (exist && exist.dataset.loaded === '1') { resolve(); return; }
      var s = document.createElement('script');
      s.src = src;
      s.crossOrigin = 'anonymous';
      s.onload = function () { s.dataset.loaded = '1'; resolve(); };
      s.onerror = function () { reject(new Error('Failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function ensureKatex() {
    loadCss(KATEX_CSS);
    if (window.renderMathInElement) return Promise.resolve();
    if (window.__katexPromise) return window.__katexPromise;
    window.__katexPromise = loadScript(KATEX_JS)
      .then(function () { return loadScript(AUTORENDER_JS); })
      .catch(function (err) {
        window.__katexPromise = null;
        throw err;
      });
    return window.__katexPromise;
  }

  function renderAll() {
    var bodies = document.querySelectorAll('.math-body');
    if (!bodies.length) return;
    ensureKatex().then(function () {
      bodies.forEach(function (el) {
        if (el.dataset.katexDone === '1') return;
        el.dataset.katexDone = '1';
        window.renderMathInElement(el, {
          delimiters: [
            { left: '$$', right: '$$', display: true },
            { left: '\\[', right: '\\]', display: true },
            { left: '\\(', right: '\\)', display: false },
            { left: '$', right: '$', display: false }
          ],
          macros: {
            '\\Lang': '\\mathcal{L}',
            '\\C': '\\mathbb{C}',
            '\\R': '\\mathbb{R}',
            '\\N': '\\mathbb{N}',
            '\\Z': '\\mathbb{Z}',
            '\\Q': '\\mathbb{Q}',
            '\\eps': '\\varepsilon',
            '\\ol': '\\overline{#1}',
            '\\Real': '\\operatorname{Re}',
            '\\Imag': '\\operatorname{Im}',
            '\\Arg': '\\operatorname{Arg}',
            '\\diam': '\\operatorname{diam}',
            '\\dd': '\\,\\mathrm{d}',
            '\\dv': '\\mathrm{d}',
            '\\ee': '\\mathrm{e}',
            '\\ii': '\\mathrm{i}',
            '\\divg': '\\operatorname{div}',
            '\\rot': '\\operatorname{rot}',
            '\\tr': '\\operatorname{tr}',
            '\\supp': '\\operatorname{supp}',
            '\\osc': '\\operatorname{osc}',
            '\\Rp': '\\mathcal{R}^p',
            '\\Rsharp': '\\mathcal{R}_\\#',
            '\\Csharp': 'C_\\#'
          },
          throwOnError: false,
          strict: 'ignore',
          trust: false
        });
      });
    }).catch(function () {});
  }

  window.renderMathNotes = renderAll;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderAll);
  } else {
    renderAll();
  }
})();
