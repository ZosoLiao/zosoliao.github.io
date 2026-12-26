/* 无刷新平滑切换：点击站内链接时只替换 <main> 并保留顶栏 */
(function () {
  'use strict';

  if (location.protocol === 'file:' || !window.fetch || !window.history || !window.DOMParser) return;

  var scriptEl = document.currentScript || document.querySelector('script[src*="assets/nav.js"]');
  var siteBase = scriptEl ? new URL('../', scriptEl.src).href : location.origin + '/';
  var cache = new Map();
  var busy = false;
  var navToken = 0;

  function isSkippable(a, e) {
    if (!a || !a.href) return true;
    if (e && (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return true;
    if (a.hasAttribute('download')) return true;
    if (a.target && a.target !== '_self') return true;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return true;
    if (/\.pdf($|[?#])/i.test(url.pathname)) return true;
    var samePage = url.pathname === location.pathname ||
      (/^\/(index\.html)?$/i.test(url.pathname) && /^\/(index\.html)?$/i.test(location.pathname));
    if (samePage && url.search === location.search && url.hash) return true;
    return !/\.html?$|\/$/i.test(url.pathname);
  }

  function resolveUrl(raw, baseUrl) {
    if (!raw || /^(https?:|data:|mailto:|tel:|javascript:|#)/i.test(raw)) return raw;
    try {
      return new URL(raw, baseUrl).href;
    } catch (err) {
      return raw;
    }
  }

  function rewriteRelativeAttrs(root, baseUrl) {
    root.querySelectorAll('[href]').forEach(function (el) {
      var v = el.getAttribute('href');
      if (v) el.setAttribute('href', resolveUrl(v, baseUrl));
    });
    root.querySelectorAll('[src]').forEach(function (el) {
      var v = el.getAttribute('src');
      if (v) el.setAttribute('src', resolveUrl(v, baseUrl));
    });
  }

  function normalizeHeaderLinks() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    header.querySelectorAll('[src]').forEach(function (el) {
      var v = el.getAttribute('src');
      if (v) el.setAttribute('src', resolveUrl(v, location.href));
    });
    var brand = header.querySelector('.brand');
    if (brand) {
      brand.setAttribute('href', new URL('index.html#home', siteBase).href);
    }
    header.querySelectorAll('.site-nav a').forEach(function (a) {
      var tab = a.getAttribute('data-tab-link');
      if (tab) {
        a.setAttribute('href', new URL('index.html#' + tab, siteBase).href);
      } else {
        var v = a.getAttribute('href');
        if (v) a.setAttribute('href', resolveUrl(v, location.href));
      }
    });
  }

  function updateHeader(nextDoc, targetUrl) {
    var nextNav = nextDoc.querySelector('.site-nav');
    var curNav = document.querySelector('.site-nav');
    if (!nextNav || !curNav) return;
    var curLinks = curNav.querySelectorAll('a');
    var nextLinks = nextNav.querySelectorAll('a');
    var activeHref = '';
    nextLinks.forEach(function (a) {
      if (a.getAttribute('aria-current') === 'page') {
        activeHref = new URL(a.getAttribute('href'), targetUrl).pathname;
      }
    });
    var targetObj = new URL(targetUrl, location.href);
    var targetHash = targetObj.hash;
    var targetTab = targetHash ? targetHash.replace(/^#/, '').toLowerCase() : '';
    var onIndex = /(^|\/)(index\.html)?$/i.test(targetObj.pathname);
    curLinks.forEach(function (a) {
      var u = new URL(a.href, location.href);
      var linkTab = (a.getAttribute('data-tab-link') || u.hash.replace(/^#/, '')).toLowerCase();
      var match = onIndex && targetTab
        ? linkTab === targetTab
        : (activeHref && u.pathname === activeHref && !targetTab);
      if (match) {
        a.setAttribute('aria-current', 'page');
      } else {
        a.removeAttribute('aria-current');
      }
    });
  }

  function runScript(url) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = url;
      s.async = false;
      s.onload = s.onerror = function () {
        s.remove();
        resolve();
      };
      document.body.appendChild(s);
    });
  }

  function fetchHtml(url) {
    var key = url.split('#')[0];
    if (cache.has(key)) return cache.get(key);
    var p = fetch(key, { credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).catch(function (err) {
      cache.delete(key);
      throw err;
    });
    cache.set(key, p);
    return p;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function navigate(targetUrl, pushState) {
    var token = ++navToken;
    var curMain = document.querySelector('main');
    if (!curMain) {
      location.href = targetUrl;
      return;
    }

    var startFade = sleep(150);
    curMain.classList.add('is-leaving');

    var html;
    try {
      html = await fetchHtml(targetUrl);
    } catch (err) {
      location.href = targetUrl;
      return;
    }

    await startFade;
    if (token !== navToken) return;

    var doc = new DOMParser().parseFromString(html, 'text/html');
    var nextMain = doc.querySelector('main');
    if (!nextMain) {
      location.href = targetUrl;
      return;
    }

    rewriteRelativeAttrs(nextMain, targetUrl);
    nextMain.classList.add('is-entering');

    document.title = doc.title || document.title;
    updateHeader(doc, targetUrl);
    curMain.replaceWith(nextMain);

    // 规范化顶栏链接为绝对的 index.html#<tab>，避免在详情页点击 #hash 失效
    normalizeHeaderLinks();

    if (pushState) {
      history.pushState({ spa: true }, '', targetUrl);
    }

    var hashIdx = targetUrl.indexOf('#');
    if (hashIdx >= 0) {
      var targetEl = document.getElementById(targetUrl.slice(hashIdx + 1));
      if (targetEl) targetEl.scrollIntoView();
      else window.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
    }

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        nextMain.classList.remove('is-entering');
      });
    });

    // 重新触发当前页需要的脚本
    if (nextMain.querySelector('#friends, [data-copy-target]')) {
      await runScript(new URL('assets/links.js', siteBase).href);
    }
    if (nextMain.querySelector('.pdf-viewer')) {
      await runScript(new URL('assets/pdf-viewer.js', siteBase).href);
    }
    if (nextMain.querySelector('.math-body')) {
      await runScript(new URL('assets/math-render.js', siteBase).href);
    }
    if (nextMain.querySelector('.math-sidebar')) {
      await runScript(new URL('assets/math-toc.js', siteBase).href);
    }
    if (nextMain.querySelector('.comments')) {
      await runScript(new URL('assets/comments.js', siteBase).href);
    }
    if (window.initSiteUI) {
      window.initSiteUI();
    }
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('a');
    if (isSkippable(a, e)) return;
    var url = new URL(a.href, location.href).href;
    if (url.split('#')[0] === location.href.split('#')[0]) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    navigate(url, true).finally(function () { busy = false; });
  });

  // 悬停时预加载，切换更跟手
  document.addEventListener('pointerover', function (e) {
    var a = e.target.closest('a');
    if (!a || isSkippable(a, null)) return;
    var url = new URL(a.href, location.href).href;
    if (url.split('#')[0] === location.href.split('#')[0]) return;
    fetchHtml(url).catch(function () {});
  }, { passive: true });

  window.addEventListener('popstate', function () {
    // 若仅在 index.html 内切换 hash，交由 site.js 的 hashchange 处理，避免整页重拉
    if (document.querySelector('.tab-panel[data-tab]') && /\/index\.html$|\/$/i.test(location.pathname)) {
      if (window.initSiteUI) window.initSiteUI();
      return;
    }
    navigate(location.href, false);
  });

  // 初始化时先把当前页顶栏链接固化为绝对的 index.html#<tab> URL
  normalizeHeaderLinks();
})();
