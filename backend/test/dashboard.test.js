import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

test('visitor deduplication, dashboard totals, validation and fallback', async t => {
  delete process.env.DATABASE_URL;
  delete process.env.GEMINI_API_KEY;
  process.env.ML_PYTHON = join(tmpdir(), 'he-missing-interpreter.exe');
  process.env.ESTATE_DATA_DIR = await mkdtemp(join(tmpdir(), 'he-dashboard-'));
  const { createAccount } = await import('../src/services/admin.service.js');
  const email = 'fixture@example.org', password = randomUUID();
  process.env.ADMIN_ACCOUNTS = JSON.stringify([await createAccount(email, password)]);
  const { default: app } = await import('../src/app.js');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(process.env.ESTATE_DATA_DIR, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  let cookie = '';
  const call = (path, body, method = body ? 'POST' : 'GET') => fetch(base + path, {
    method, headers: { cookie, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  assert.equal((await call('/api/admin/stats')).status, 401);
  const login = await call('/api/admin/auth/login', {email, password});
  cookie = login.headers.get('set-cookie').split(';')[0];
  const property = await (await call('/api/admin/properties', {
    title:'Fixture',city:'Test',type:'apartment',purpose:'sale',price:100,area:90
  })).json();
  assert.equal((await (await call('/api/properties?type=rent')).json()).count,0);
  assert.equal((await call('/api/properties?minPrice=invalid')).status,400);
  const sessionId = randomUUID();
  const visit = {kind:'visit',sessionId};
  const view = {kind:'property_view',sessionId,propertyId:property.id};
  const responses = await Promise.all(Array.from({length:8}, () => call('/api/visits', visit)));
  assert.equal(responses.filter(r => r.status === 201).length, 1);
  assert.equal((await call('/api/visits', view)).status, 201);
  assert.equal((await call('/api/visits', view)).status, 200);
  assert.equal((await call('/api/visits', {...view,propertyId:randomUUID()})).status, 404);
  assert.equal((await call('/api/visits', {...visit,ip:'private'})).status, 400);
  assert.equal((await call('/api/admin/stats?from=2026-02-30')).status, 400);
  assert.equal((await call('/api/admin/stats?from=2026-12-20&to=2026-12-01')).status, 400);
  const date = new Date().toISOString().slice(0,10);
  const entry = await (await call('/api/admin/finance/entries',{kind:'commission',amount:10.25,date})).json();
  await call('/api/admin/finance/entries',{kind:'expense',amount:2.10,date});
  let stats = await (await call('/api/admin/stats')).json();
  assert.equal(stats.finance.profit,8.15);
  assert.equal(stats.properties.total,1);
  assert.equal(stats.pendingInquiries,null);
  assert.equal(stats.visitors.visits,1);
  assert.equal(stats.visitors.propertyViews,1);
  assert.equal(stats.visitors.estimatedUniqueSessions,1);
  assert.equal(stats.visitors.mostViewedProperties[0].propertyId,property.id);
  await call('/api/admin/finance/entries/'+entry.id+'/void', {});
  stats = await (await call('/api/admin/stats')).json();
  assert.equal(stats.finance.profit,-2.1);
  const chat = await (await call('/api/chat',{message:'apartment',filters:{city:'Test'}})).json();
  assert.equal(chat.mode,'local');
  assert.equal((await call('/api/admin/valuation',{age:-1})).status,400);
  const valuation = await (await call('/api/valuation',{city:'Hydra',purpose:'rent',category:'apartment',condition:'good',area:90,bedrooms:2,bathrooms:1,age:12,floor:2,parking:1,amenities:2})).json();
  assert.ok(valuation.lower < valuation.estimate && valuation.estimate < valuation.upper);
  assert.equal(valuation.period,'month');
  const publicStats = await call('/api/stats');
  assert.equal(publicStats.status,404);
  for (let i=0;i<60;i++) await call('/api/visits',visit);
  assert.equal((await call('/api/visits',visit)).status,429);
});
