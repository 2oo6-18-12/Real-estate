import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createAccount } from '../src/services/admin.service.js';

test('admin access, session revocation and login limit', async t => {
  process.env.ESTATE_DATA_DIR=mkdtempSync(join(tmpdir(),'he-audit-'));
  t.after(()=>rmSync(process.env.ESTATE_DATA_DIR,{recursive:true,force:true}));
  const email = 'admin@example.org';
  const password = randomBytes(24).toString('hex');
  process.env.ADMIN_ACCOUNTS = JSON.stringify([await createAccount(email, password)]);
  process.env.NODE_ENV = 'production';
  const { default: app } = await import('../src/app.js');
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const login = secret => fetch(base + '/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: secret }),
  });
  const me = cookie => fetch(base + '/admin/auth/me', { headers: { cookie } });

  assert.equal((await fetch(base + '/health')).status, 200);
  assert.equal((await me('')).status, 401);
  assert.equal((await login('wrong')).status, 401);
  const result = await login(password);
  assert.equal(result.status, 200);
  const header = result.headers.get('set-cookie');
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict']) assert.ok(header.includes(flag));
  const cookie = header.split(';')[0];
  assert.deepEqual(await (await me(cookie)).json(), { admin: { email, role: 'admin' } });
  const logout = await fetch(base + '/admin/auth/logout', { method: 'POST', headers: { cookie } });
  assert.equal(logout.status, 204);
  assert.equal((await me(cookie)).status, 401);
  for (let i = 0; i < 4; i++) assert.equal((await login('wrong')).status, 401);
  assert.equal((await login('wrong')).status, 429);
});
