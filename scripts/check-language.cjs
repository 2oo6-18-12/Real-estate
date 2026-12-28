const { once } = require('events');
const { chromium } = require('playwright');
const app = require('../src/app');
app.set('env', 'test');
(async () => {
  const s = app.listen(0, '127.0.0.1');
  await once(s, 'listening');
  let b;
  try {
    b = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : process.env.CHROME_CHANNEL || 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    await p.route('**/api/**', (route) => route.fulfill({ json: { success: true, data: [] } }));
    await p.goto('http://127.0.0.1:' + s.address().port + '/');
    await p.locator('.language-picker select').selectOption('ar');
    await p.waitForFunction(() => document.documentElement.dir === 'rtl');
    if ((await p.locator('.nav-links a').first().innerText()) !== 'الرئيسية')
      throw Error('Arabic failed');
    await p.reload();
    await p.waitForFunction(() => document.documentElement.lang === 'ar');
    await p.locator('.language-picker select').selectOption('fr');
    await p.waitForFunction(() => document.documentElement.lang === 'fr');
    if ((await p.locator('.nav-links a').first().innerText()) !== 'Accueil')
      throw Error('French failed');
    console.log('Arabic RTL, French navigation and saved language passed');
  } finally {
    await b?.close();
    s.close();
    await require('../src/config/db').end();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
