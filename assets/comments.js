(function () {
  // 在 https://giscus.app/zh-CN 完成配置后，把下面两项 ID 填入即可在全站启用留言
  var CONFIG = {
    repo: 'ZosoLiao/zosoliao.github.io',
    repoId: 'R_kgDOWM_Ovw',
    category: 'Announcements',
    categoryId: 'DIC_kwDOWM_Ov84DNPVA',
    mapping: 'pathname',
    strict: '0',
    reactionsEnabled: '1',
    emitMetadata: '0',
    inputPosition: 'bottom',
    theme: 'preferred_color_scheme',
    lang: 'zh-CN'
  };

  var container = document.querySelector('.comments');
  if (!container || !CONFIG.repoId || !CONFIG.categoryId) return;

  var script = document.createElement('script');
  script.src = 'https://giscus.app/client.js';
  script.setAttribute('data-repo', CONFIG.repo);
  script.setAttribute('data-repo-id', CONFIG.repoId);
  script.setAttribute('data-category', CONFIG.category);
  script.setAttribute('data-category-id', CONFIG.categoryId);
  script.setAttribute('data-mapping', CONFIG.mapping);
  script.setAttribute('data-strict', CONFIG.strict);
  script.setAttribute('data-reactions-enabled', CONFIG.reactionsEnabled);
  script.setAttribute('data-emit-metadata', CONFIG.emitMetadata);
  script.setAttribute('data-input-position', CONFIG.inputPosition);
  script.setAttribute('data-theme', CONFIG.theme);
  script.setAttribute('data-lang', CONFIG.lang);
  script.setAttribute('data-loading', 'lazy');
  script.setAttribute('crossorigin', 'anonymous');
  script.async = true;

  container.appendChild(script);
})();
