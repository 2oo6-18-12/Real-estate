import test from 'node:test';
import sharp from 'sharp';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readdirSync } from 'node:fs';
import { createAccount } from '../src/services/admin.service.js';

test('agency management', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'estate-test-'));
  process.env.ESTATE_DATA_DIR = dir;
  const email = 'admin@example.org';
  const password = randomBytes(24).toString('hex');
  process.env.ADMIN_ACCOUNTS = JSON.stringify([await createAccount(email, password)]);
  const { default: app } = await import('../src/app.js');
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    rmSync(dir, { recursive: true, force: true });
  });
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/admin';
  let cookie = '';
  async function call(method, path, status, body) {
    const headers = { cookie };
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const response = await fetch(base + path, { method, headers, body });
    assert.equal(response.status, status, method + ' ' + path);
    return response;
  }
  await call('GET', '/properties', 401);
  await call('GET', '/finance/analytics', 401);
  await call('POST', '/insights/search', 401);
  await call('POST', '/properties/unknown/images', 401);
  cookie = (await call('POST', '/auth/login', 200, { email, password })).headers.get('set-cookie').split(';')[0];
  const item = { title: 'شقة', city: 'وهران', area: 90, price: 10000000, type: 'apartment', purpose: 'sale' };
  await call('POST', '/properties', 400, { ...item, id: 'override' });
  const { id } = await (await call('POST', '/properties', 201, item)).json();
  const path = '/properties/' + id;
  const catalog=await (await fetch(base.replace('/admin','/properties'))).json();
  assert.ok(catalog.data.some(p=>p.title===item.title));
  const reply=await fetch(base.replace('/admin','/chat'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:item.title,filters:{rooms:100}})});
  assert.deepEqual((await reply.json()).hits,[]);
  const found=await fetch(base.replace('/admin','/chat'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:item.title,filters:{city:item.city}})});
  const hit=(await found.json()).hits[0];assert.equal(hit.price,item.price);assert.equal(hit.title,item.title);assert.equal(hit.createdBy,undefined);
  const events=await (await call('GET','/security',200)).json();assert.ok(events.some(e=>e.resource==='auth/login'&&e.status===200));
  if(process.env.TEST_VALUATION){
    const value=await (await call('POST','/valuation/xindian',200,{age:12,stationDistance:500,stores:3,latitude:24.98,longitude:121.54})).json();
    assert.ok(value.twdPerPing>0);
  }
  await call('PATCH', path, 400, { status: 'rented' });
  await call('PATCH', path, 200, { status: 'sold' });
  await call('PATCH', path, 200, { price: 9000000 });
  assert.equal((await (await call('GET', path, 200)).json()).status, 'sold');
  assert.equal((await (await call('GET', '/properties?q=شقة', 200)).json()).total, 1);
  const upload = bytes => {
    const form = new FormData();
    form.append('image', new Blob([bytes], { type: 'image/png' }), 'photo.png');
    return form;
  };
  const images = path + '/images';
  await call('POST', images, 415, upload('fake'));
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).png().toBuffer();
  const photo = await (await call('POST', images, 201, upload(png))).json();
  const publicImage = base.replace('/api/admin','/api/property-images/') + id + '/' + photo.id;
  assert.equal((await fetch(publicImage)).status,404);
  await call('PATCH', path, 200, { status: 'available' });
  assert.equal((await fetch(publicImage)).headers.get('content-type'),'image/webp');
  await call('PATCH', path, 200, { status: 'sold' });
  const url = images + '/' + photo.id;
  assert.equal((await call('GET', url, 200)).headers.get('content-type'), 'image/webp');
  await call('DELETE', url, 204);
  await call('GET', url, 404);
  const entries = '/finance/entries';
  const analytics = '/finance/analytics';
  const income = { kind: 'commission', amount: 100.1, date: '2026-05-12', propertyId: id };
  await call('POST', entries, 400, { ...income, amount: -1 });
  await call('POST', entries, 201, income);
  await call('POST', entries, 201, { ...income, kind: 'expense', amount: 20.03 });
  await call('POST',entries,409,income);
  const duplicate = await (await call('POST', entries, 201, {...income,eventId:'dc33bdc0-a3ca-4109-88d4-46082bee221c'})).json();
  await call('POST', entries + '/' + duplicate.id + '/void', 200);
  const report = await (await call('GET', analytics, 200)).json();
  assert.equal(report.inventory.byStatus.sold, 1);
  assert.deepEqual(report.monthly, [{ month: '2026-05', revenue: 100.1, expenses: 20.03, profit: 80.07 }]);
  assert.equal((await (await call('GET', analytics + '?from=2026-06-01', 200)).json()).profit, 0);
  const estimate = '/insights/estimate/' + id;
  await call('GET', estimate, 422);
  for (const area of [80, 90, 100]) {
    await call('POST', '/properties', 201, { ...item, area, price: area * 100000 });
  }
  const result = await (await call('GET', estimate, 200)).json();
  assert.equal(result.estimatedAskingPrice, 9000000);
  assert.ok(!result.comparableIds.includes(id));
  const search = await (await call('POST', '/insights/search', 200, { query: 'شقة للبيع وهران' })).json();
  assert.equal(search.hits.length, 3);
  assert.equal(search.hits[0].matched.length, 3);
  await call('POST', images, 201, upload(png));
  await call('DELETE', path, 204);
  assert.deepEqual(readdirSync(join(dir, 'images')), []);
  assert.equal((await (await call('GET', analytics, 200)).json()).profit, 80.07);
  await call('GET', path, 404);
});
