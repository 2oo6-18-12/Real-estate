(() => {
  const root = document.documentElement;
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  const language = read('he-language');
  if (language === 'ar' || language === 'fr') root.lang = language;
  root.dir = root.lang === 'ar' ? 'rtl' : 'ltr';
  const system = matchMedia('(prefers-color-scheme: dark)');
  function sync() {
    const value = read('he-theme');
    root.dataset.theme = value === 'dark' || value === 'light' ? value : system.matches ? 'dark' : 'light';
    update();
  }
  function update() {
    const button = document.querySelector('.theme-toggle');
    if (!button) return;
    const names = { en: 'Dark mode', fr: 'Mode sombre', ar: 'الوضع الداكن' };
    const title = names[root.lang] || names.en;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  }
  sync();
  system.addEventListener('change',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('storage',e=>{ if(e.key==='he-theme') sync(); });
  document.addEventListener('languagechange',update);
  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('.theme-toggle');
    if (!button) return;
    update();
    button.addEventListener('click', () => {
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem('he-theme',root.dataset.theme); } catch { /* session only */ }
      update();
    });
  });
})();
