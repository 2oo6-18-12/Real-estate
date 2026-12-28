import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';

import { chromium } from 'playwright';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname), 'Use an isolated local PostgreSQL server');
const control = new pg.Client({ connectionString: url.href });
const name = 'he_qa_' + randomUUID().replaceAll('-', '');
await control.connect();
await control.query('CREATE DATABASE ' + name);
url.pathname = '/' + name;
const db = new pg.Client({ connectionString: url.href });
const media = await mkdtemp(join(tmpdir(), 'he-media-'));
const cwd = fileURLToPath(new URL('../', import.meta.url));
const env = {
  ...process.env,
  DATABASE_URL: url.href,
  UPLOAD_DIR: media,
  JWT_SECRET: randomUUID(),
  SUPABASE_URL: '',
  DB_SSL: 'false',
  PUBLIC_API_URL: '',
  PORT: process.env.TEST_PORT || '5127',
  GEMINI_API_KEY: '',
  NODE_ENV: 'test',
};
const base = 'http://127.0.0.1:' + env.PORT;
const login = { email: 'tester@example.invalid', password: randomUUID() };
let server, browser;
async function start() {
  server = spawn(process.execPath, ['src/server.js'], {
    cwd,
    env,
    stdio: ['ignore', 'ignore', 'inherit'],
    windowsHide: true,
  });
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw Error('Test server failed to start');
    try {
      if ((await fetch(base + '/api/health')).ok) return;
    } catch {}
    await delay(125);
  }
  throw Error('Test server timeout');
}
async function stop() {
  if (server && server.exitCode === null && !server.killed) {
    const exit = once(server, 'exit');
    server.kill();
    await exit;
  }
}
try {
  await db.connect();
  const run = (file) =>
    execFileSync(process.execPath, [file === 'seed' ? 'seeds/demo.js' : 'scripts/migrate.js'], {
      cwd,
      env,
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  run('migrate');
  run('seed');
  const snapshot = async () =>
    (await db.query('SELECT array_agg(id ORDER BY id) ids FROM properties')).rows[0];
  const before = await snapshot();
  run('migrate');
  run('seed');
  assert.deepEqual(await snapshot(), before);
  execFileSync(process.execPath, ['seeds/seedAdmin.js'], {
    cwd,
    env: { ...env, ADMIN_EMAIL: login.email, ADMIN_PASSWORD: login.password },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  await start();
  browser = await chromium.launch({ channel: process.env.CHROME_PATH ? undefined : process.env.CHROME_CHANNEL || 'chrome', executablePath: process.env.CHROME_PATH, headless: true });
  const page = await browser.newPage({ baseURL: base }),
    customer = await browser.newPage({ baseURL: base });
  for (const p of [page, customer]) p.setDefaultTimeout(7500);
  const errors = [];
  await db.query('SELECT count(*) FROM admin_sessions');
  const external = new Set();
  for (const p of [page, customer]) {
    p.on('requestfailed', (r) => {
      if (!r.url().startsWith(base)) external.add(new URL(r.url()).host + ' ' + r.failure()?.errorText);
    });
    p.on('console', (m) => {
      if (m.type() === 'error' && !m.text().includes('Failed to load resource'))
        errors.push(m.text().slice(0, 110));
    });
  }
  for (const p of [page, customer]) {
    p.on('pageerror', (e) => {
      console.warn(e.message);
      errors.push(e.message);
    });
    p.on('response', (r) => {
      if (r.url().startsWith(base) && r.status() >= 400 && !r.url().endsWith('/favicon.ico'))
        errors.push(r.status() + ' ' + new URL(r.url()).pathname);
    });
  }
  const capture = async (p, key) => {
    if (process.env.QA_SHOTS)
      await p.screenshot({ animations: 'disabled', path: join(process.env.QA_SHOTS, key + '.png') });
  };
  await page.goto('/admin-login.html');
  await page.fill('#adminEmail', login.email);
  await page.fill('#adminPassword', login.password);
  await page.locator('#adminLoginForm button[type=submit]').click();
  await page.locator('#housesBody [data-edit]').first().waitFor();
  const token = await page.evaluate(() => localStorage.getItem('adminToken'));
  const headers = { Authorization: 'Bearer ' + token };
  const stats = async () =>
    (await (await page.request.get('/api/admin/stats', { headers })).json()).data.summary;
  const original = (await stats()).net_profit;
  await capture(page, 'agency');
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await capture(page, 'admin' + width);
    assert.ok(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      'admin overflow ' + width,
    );
  }
  await page.click('#view-houses .open-add-btn');
  for (const [key, v] of Object.entries({
    pTitle: 'QA Courtyard',
    pLocation: 'Oran',
    pPrice: '10000000',
    pArea: '85',
    pDesc: 'A courtyard near the marina',
  }))
    await page.fill('#' + key, v);
  await page.setInputFiles('#pImages', [
    join(cwd, 'frontend/Picture/logo.jpeg'),
    join(cwd, 'frontend/Picture/favicon.png'),
  ]);
  await page.click('#saveBtn');
  const property = page.locator('#housesBody tr').filter({ hasText: 'QA Courtyard' });
  await property.waitFor();
  console.log('Login and property creation passed');
  await customer.goto('/properties.html');
  await customer.locator('.catalog-pages button').last().click();
  await customer.locator('.catalog-pages button').first().click();
  await customer.selectOption('#sortSelect', 'price-asc');
  await customer.fill('#locationInput', 'QA Courtyard');
  await customer.locator('#searchForm').evaluate((f) => f.requestSubmit());
  await customer
    .locator('.property-card')
    .filter({ hasText: 'QA Courtyard' })
    .getByText('View Details')
    .click();
  await customer.locator('#detailTitle').filter({ hasText: 'QA Courtyard' }).waitFor();
  await customer.waitForFunction(() => document.querySelector('#detailMainImg')?.naturalWidth > 0);
  for (const [id, v] of Object.entries({
    visitorName: 'QA Viewer',
    visitorEmail: 'qa@example.invalid',
    visitorPhone: '0000000000',
    visitorDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
  }))
    await customer.fill('#' + id, v);
  await customer.locator('#viewingForm button').click();
  await customer.locator('#viewingFeedback.success').waitFor();
  await page.reload();
  await page.click('[data-view=overview]');
  const inquiry = page.locator('#inqBody tr').filter({ hasText: 'QA Viewer' });
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok()),
    inquiry.locator('select').selectOption('contacted'),
  ]);
  await page.click('[data-view=houses]');
  await property.locator('[data-edit]').click();
  await page.selectOption('#pStatus', 'sold');
  await page.fill('#pProfit', '35000');
  await page.getByText('Move left', { exact: true }).first().click();
  await Promise.all([
    page.waitForResponse((r) => r.request().method() === 'PUT' && r.ok()),
    page.click('#saveBtn'),
  ]);
  await page.click('[data-view=profits]');
  await page.fill('#expAmount', '7500');
  await page.fill('#expNote', 'QA expense');
  await page.click('#expenseForm button');
  await page.locator('#expensesBody').filter({ hasText: 'QA expense' }).waitFor();
  assert.equal((await stats()).net_profit, original + 27500);
  await page.waitForFunction(
    (expected) =>
      document.querySelector('#expNet').textContent.replace(/[^0-9]/g, '') === String(expected),
    original + 27500,
  );
  await capture(page, 'finance');
  await page.click('[data-view=analytics]');
  await page.locator('#trafficChart').waitFor();
  await page.click('[data-view=activity]');
  await page.locator('#activityBody tr').first().waitFor();
  await page.click('[data-view=admins]');
  await page.locator('#adminsBody tr').first().waitFor();
  await page.click('#logoutBtn');
  await page.waitForURL('**/admin-login.html');
  assert.equal((await page.request.get('/api/admin/stats', { headers })).status(), 401);
  console.log('Visit, closing, expense, profit and token revocation passed');
  await stop();
  await start();
  assert.equal(
    (await (await customer.request.get('/api/properties?location=QA%20Courtyard')).json()).data.length,
    0,
  );
  assert.equal(
    (await db.query("SELECT status FROM inquiries WHERE client_name='QA Viewer'")).rows[0].status,
    'contacted',
  );
  assert.equal(
    (await db.query("SELECT status FROM properties WHERE title='QA Courtyard'")).rows[0].status,
    'sold',
  );
  const overflow = [];
  const call = async (method, path, status, body, auth = true) => {
    const result = await fetch(base + '/api' + path, {
      method,
      headers: { ...(auth ? headers2 : {}), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    assert.equal(result.status, status, method + ' ' + path + ' returned ' + result.status);
    return (await result.json()).data;
  };
  const headers2 = {};
  headers2.Authorization = 'Bearer ' + (await call('POST', '/admin/login', 200, login, false)).token;
  await call('GET', '/admin/stats', 401, undefined, false);
  await call('GET', '/properties?beds=-1', 400, undefined, false);
  const sorted = await call(
    'GET',
    '/properties?type=sale&sort=price-asc&limit=3&page=2',
    200,
    undefined,
    false,
  );
  assert.equal(sorted.length, 3);
  assert.ok(sorted.every((p, i) => !('profit_amount' in p) && (!i || p.price >= sorted[i - 1].price)));
  const estimate = await call(
    'GET',
    '/admin/estimate?area=100&location=Algiers&category=apartment&listing_type=sale',
    200,
  );
  assert.ok(estimate.compared >= 3);
  await call('POST', '/valuation', 400, { age: -1 }, false);
  await call('POST', '/inquiries', 400, { inquiry_type: 'visit' }, false);
  await call('GET', '/properties/999999', 404, undefined, false);
  await call('DELETE', '/properties/1', 409);
  await call('POST', '/admin/accounts', 201, {
    name: 'Reviewer',
    email: 'review@example.invalid',
    password: randomUUID(),
  });
  const accounts = (await call('GET', '/admin/stats', 200)).admins;
  await call('DELETE', '/admin/accounts/' + accounts.at(-1).id, 200);
  const fixture = { ...sorted[0], title: 'Concurrent edit', profit_amount: 1234, status: 'sold' };
  const created = await call('POST', '/properties', 201, fixture);
  const path = '/properties/' + created.id;
  const edits = await Promise.all(
    [333, 444].map((profit_amount) =>
      fetch(base + '/api' + path, {
        method: 'PUT',
        headers: { ...headers2, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fixture, profit_amount, revision: created.revision }),
      }),
    ),
  );
  assert.deepEqual(edits.map((r) => r.status).sort(), [200, 409]);
  await call('PUT', path, 200, { ...fixture, status: 'available' });
  const replacement = await page.request.put('/api' + path, {
    headers: headers2,
    multipart: {
      ...Object.fromEntries(
        Object.entries(fixture).filter(([, v]) => typeof v === 'string' || typeof v === 'number'),
      ),
      status: 'available',
      images: {
        name: 'photo.png',
        mimeType: 'image/png',
        buffer: await readFile(join(cwd, 'frontend/Picture/favicon.png')),
      },
    },
  });
  assert.equal(replacement.status(), 200);
  const image = (await replacement.json()).data.images[0];
  assert.equal((await page.request.get(image)).status(), 200);
  await call('PUT', path, 200, { ...fixture, status: 'available', keepImages: [] });
  assert.equal((await page.request.get(image)).status(), 404);
  await call('DELETE', path, 200);
  const expense = { amount: 225, date: '2026-01-01', note: 'QA', requestId: randomUUID() };
  const added = await call('POST', '/admin/expenses', 201, expense);
  await call('POST', '/admin/expenses', 409, expense);
  await call('POST', '/admin/expenses/' + added.id + '/void', 200, {});
  assert.equal((await call('GET', '/admin/stats', 200)).summary.net_profit, original + 27500);
  assert.ok((await call('GET', '/admin/activity', 200)).length);
  const expired = await call('POST', '/admin/login', 200, login, false);
  const sessionId = JSON.parse(Buffer.from(expired.token.split('.')[1], 'base64url')).jti;
  await db.query("UPDATE admin_sessions SET expires_at=now()-interval '1 hour' WHERE id=$1", [
    sessionId,
  ]);
  assert.equal(
    (await fetch(base + '/api/admin/stats', { headers: { Authorization: 'Bearer ' + expired.token } }))
      .status,
    401,
  );
  for (let attempt = 0; attempt < 8; attempt++)
    await call('POST', '/admin/login', 401, { ...login, password: 'incorrect' }, false);
  await call('POST', '/admin/login', 429, login, false);
  const started = performance.now();
  for (let i = 0; i < 10; i++)
    await Promise.all(
      Array.from({ length: 8 }, () => call('GET', '/properties?limit=6', 200, undefined, false)),
    );
  console.log('80 local requests, concurrency 8, ms', Math.round(performance.now() - started));
  await customer.goto('/contact.html');
  for (const [key, value] of Object.entries({
    contactName: 'Demo Customer',
    contactEmail: 'demo@example.invalid',
    contactPhone: '0000000000',
    contactMessage: 'Viewing times please',
  }))
    await customer.fill('#' + key, value);
  await customer.click('#contactForm button[type=submit]');
  await customer.locator('#contactFeedback.success').waitFor();
  await customer.goto('/valuation.html');
  await customer.click('#estimateForm button');
  await customer.locator('#results strong').waitFor();
  await customer.selectOption('#estimateForm [name=purpose]', 'rent');
  await customer.click('#estimateForm button');
  await customer.locator('#results strong').filter({ hasText: 'month' }).waitFor();
  await customer.goto('/map.html', { waitUntil: 'domcontentloaded' });
  await customer.selectOption('#mapListing', 'rent');
  await customer.locator('.map-card button').first().waitFor();
  await customer
    .waitForFunction(() => document.querySelectorAll('.leaflet-tile-loaded').length > 0, null, {
      timeout: 4500,
    })
    .catch(() => external.add('No base tiles loaded'));
  await capture(customer, 'map');
  await customer.locator('.map-card button').first().click();
  await customer.locator('.leaflet-popup').waitFor();
  await customer.goto('/calculator.html');
  await customer.locator('#calcListing option').nth(1).waitFor({ state: 'attached' });
  await customer.selectOption('#calcListing', { index: 1 });
  assert.equal(await customer.inputValue('#calcPrice'), await customer.inputValue('#calcListing'));
  await customer.fill('#calcVacancy', '100');
  await customer.locator('#calculatorForm').evaluate((f) => f.requestSubmit());
  assert.match(await customer.textContent('#calcNet'), /80/);
  await customer.click('#assistantToggle');
  await customer.fill('#assistantInput', 'apartment Algiers');
  const chat = customer.waitForResponse((r) => r.url().endsWith('/api/chat'));
  await customer.press('#assistantInput', 'Enter');
  assert.equal((await (await chat).json()).data.mode, 'local');
  await customer.goto('/');
  await customer.locator('.language-picker select').selectOption('ar');
  await customer.waitForFunction(() => document.documentElement.dir === 'rtl');
  await customer.reload();
  await customer.waitForFunction(() => document.documentElement.lang === 'ar');
  await customer.locator('.language-picker select').selectOption('fr');
  await customer.waitForFunction(() => document.documentElement.lang === 'fr');
  await customer.locator('.language-picker select').selectOption('en');
  console.log('API, languages and public tools passed');
  for (const width of [390, 768, 1440]) {
    await customer.setViewportSize({ width, height: 900 });
    for (const path of [
      '/',
      '/properties.html',
      '/for-sale.html',
      '/for-rent.html',
      '/property-details.html?id=1',
      '/contact.html',
      '/admin-login.html',
      '/map.html',
      '/valuation.html',
      '/calculator.html',
    ]) {
      await customer.goto(path, { waitUntil: 'domcontentloaded' });
      await customer.locator('.language-picker').waitFor({ state: 'attached' });
      await customer.evaluate(() => document.fonts.ready);
      if (path === '/' || path === '/valuation.html')
        await capture(customer, (path === '/' ? 'home' : 'estimate') + width);
      const extra = await customer.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (extra > 1) overflow.push([path, width, extra]);
    }
  }
  console.log('External failures', Array.from(external));
  console.log('Layout', overflow, 'errors', errors.slice(0, 6));
  assert.deepEqual(overflow, []);
  assert.deepEqual(errors, []);
  console.log('PASS: migration and seed replay, browser scenario, restart, 30 responsive checks.');
} finally {
  await browser?.close();
  await stop();
  await db.end();
  await control.query('DROP DATABASE ' + name);
  await control.end();
  await rm(media, { recursive: true, force: true });
}
