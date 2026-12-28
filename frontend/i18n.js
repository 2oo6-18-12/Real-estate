(() => {
  const supported = ['en', 'fr', 'ar'];
  let language = 'en';
  try { language = localStorage.getItem('he-language') || 'en'; } catch {}
  if (!supported.includes(language)) language = 'en';
  const originals = new WeakMap();
  const attributes = new WeakMap();
  const protectedContent = '[data-user-content],.property-title,.property-description,.property-location,textarea,script,style,code,[translate="no"],.leaflet-container';
  let dictionary = new Map();
  const normalize = value => value.replace(/\s+/g, ' ').trim();
  function translate(value) {
    const key = normalize(value);
    const row = dictionary.get(key.toLowerCase());
    if (!row || language === 'en') return value;
    return value.replace(key, row[language]);
  }
  function render() {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = translate(originalTitle);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (!node.parentElement || node.parentElement.closest(protectedContent)) continue;
      const saved = originals.get(node);
      const source = saved && node.data === saved.output ? saved.source : node.data;
      const output = translate(source);
      if (node.data !== output) node.data = output;
      originals.set(node, {source, output});
    }
    for (const element of document.querySelectorAll('[placeholder],[aria-label],[title]')) {
      if (element.closest(protectedContent)) continue;
      let saved = attributes.get(element);
      if (!saved) { saved = {}; attributes.set(element, saved); }
      for (const name of ['placeholder','aria-label','title']) {
        if (!element.hasAttribute(name)) continue;
        saved[name] ??= element.getAttribute(name);
        element.setAttribute(name, translate(saved[name]));
      }
    }
  }
  const originalTitle = document.title;
  window.heLocale = {
    get language() { return language; },
    text: translate,
    number: value => new Intl.NumberFormat(language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-DZ').format(value),
    money: value => new Intl.NumberFormat(language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-DZ', {style:'currency',currency:'DZD'}).format(value)
  };
  const bundledCatalog = null;
  function loadCatalog(text) {
    const rows = text.replace(/^\uFEFF/,'').split(/\r?\n/);
    for (const row of rows) {
      const [en,fr,ar] = row.split('|');
      if (en && fr && ar) dictionary.set(en.toLowerCase(), {en,fr,ar});
    }
  }
  const scriptURL = document.currentScript.src;
  let catalog = bundledCatalog;
  if (!catalog) {
    try { catalog = sessionStorage.getItem('he-catalog-v2'); } catch {}
  }
  if (catalog) loadCatalog(catalog);
  function firstPaint() {
    if (!document.body) return;
    const picker = document.querySelector('.language-picker select');
    if (picker) picker.value = language;
    if (language !== 'en') render();
  }
  const parsing = new MutationObserver(() => {
    parsing.disconnect();
    firstPaint();
    parsing.observe(document.documentElement,{childList:true,subtree:true});
  });
  parsing.observe(document.documentElement,{childList:true,subtree:true});
  function start() {
    parsing.disconnect();
    const select = document.querySelector('.language-picker select');
    select.value = language;
    select.addEventListener('change', () => {
      language = select.value;
      try { localStorage.setItem('he-language',language); } catch {}
      render();
      document.dispatchEvent(new CustomEvent('languagechange',{detail:language}));
    });
    if (!bundledCatalog) {
      fetch(new URL('translations.txt', scriptURL)).then(async response => {
        if (!response.ok) return;
        const text = await response.text();
        try { sessionStorage.setItem('he-catalog-v2',text); } catch {}
        loadCatalog(text);
        render();
      }).catch(() => {});
    }
    render();
    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => { observer.disconnect(); render(); scheduled=false; observer.observe(document.body,{childList:true,subtree:true,characterData:true}); });
    });
    observer.observe(document.body,{childList:true,subtree:true,characterData:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',start);
  else start();
})();
