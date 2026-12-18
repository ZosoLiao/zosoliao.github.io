/* 首页背景音乐：点击播放/暂停，记住开关；换页后若之前开着，尽量恢复 */
(function () {
  'use strict';
  var audio = document.getElementById('bgm');
  var btn = document.getElementById('bgm-btn');
  if (!audio || !btn) return;

  var KEY = 'bgm-on';
  var wanted = false;
  try { wanted = localStorage.getItem(KEY) === '1'; } catch (e) {}

  function render() {
    var playing = !audio.paused;
    btn.textContent = playing ? '♫' : '♪';
    btn.classList.toggle('playing', playing);
    btn.setAttribute('aria-pressed', playing ? 'true' : 'false');
    btn.title = playing ? '暂停背景音乐' : '播放背景音乐';
  }
  function remember(on) {
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) {}
  }
  function start() {
    var p = audio.play();
    if (p && p.then) p.then(render, render);
    else render();
  }

  btn.addEventListener('click', function () {
    if (audio.paused) { remember(true); start(); }
    else { remember(false); audio.pause(); render(); }
  });
  audio.addEventListener('play', render);
  audio.addEventListener('pause', render);

  if (wanted) {
    start();
    // 浏览器拦截自动播放时，等第一次交互再启动
    var kick = function () {
      document.removeEventListener('pointerdown', kick);
      document.removeEventListener('keydown', kick);
      if (audio.paused) start();
    };
    document.addEventListener('pointerdown', kick);
    document.addEventListener('keydown', kick);
  }
  render();
})();
