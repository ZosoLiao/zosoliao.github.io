/* 友链页：读取 links.json 并渲染卡片 */
(function () {
  'use strict';

  var scriptEl = document.currentScript || document.querySelector('script[src*="assets/links.js"]');
  var linksJsonUrl = scriptEl ? new URL('../links.json', scriptEl.src).href : 'links.json';

  function createFriendCard(friend) {
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = friend.link || '#';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';

    if (friend.avatarUrl) {
      var img = document.createElement('img');
      img.src = friend.avatarUrl;
      img.alt = '';
      img.loading = 'lazy';
      img.onerror = function () {
        var fb = document.createElement('span');
        fb.className = 'avatar-fallback';
        fb.textContent = (friend.title || '?').trim().charAt(0).toUpperCase();
        img.replaceWith(fb);
      };
      a.appendChild(img);
    }

    var text = document.createElement('span');
    var title = document.createElement('strong');
    title.textContent = friend.title || '';
    var desc = document.createElement('small');
    desc.textContent = friend.description || '';
    text.appendChild(title);
    text.appendChild(desc);
    a.appendChild(text);
    li.appendChild(a);
    return li;
  }

  function renderFriends(list, friends) {
    list.innerHTML = '';
    if (!Array.isArray(friends) || !friends.length) {
      var empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = '还没有加好友的链接。';
      list.appendChild(empty);
      return;
    }
    friends.forEach(function (f) { list.appendChild(createFriendCard(f)); });
  }

  function initCopy() {
    document.querySelectorAll('[data-copy-target]').forEach(function (btn) {
      if (btn.dataset.copyBound === '1') return;
      btn.dataset.copyBound = '1';
      btn.addEventListener('click', function () {
        var el = document.getElementById(btn.dataset.copyTarget);
        if (!el) return;
        var text = el.textContent;
        var done = function () {
          var old = btn.textContent;
          btn.textContent = '已复制';
          setTimeout(function () { btn.textContent = old; }, 1500);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); done(); } catch (e) {}
          ta.remove();
        }
      });
    });
  }

  async function init() {
    initCopy();
    var list = document.getElementById('friends');
    if (!list) return;
    try {
      var res = await fetch(linksJsonUrl, {cache: 'no-cache'});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      renderFriends(list, await res.json());
    } catch (e) {
      renderFriends(list, []);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
