import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { spawn,execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { chromium } from 'playwright';

const url=new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname),'Use an isolated local PostgreSQL server');
const control=new pg.Client({connectionString:url.href});
const name='he_qa_'+randomUUID().replaceAll('-','');
await control.connect();
await control.query('CREATE DATABASE '+name);
url.pathname='/'+name;
const db=new pg.Client({connectionString:url.href});
const media=await mkdtemp(join(tmpdir(),'he-media-'));
const cwd=fileURLToPath(new URL('../',import.meta.url));
const env={...process.env,DATABASE_URL:url.href,ESTATE_DATA_DIR:media,PORT:process.env.TEST_PORT||'5127',GEMINI_API_KEY:'',NODE_ENV:'test'};
const base='http://127.0.0.1:'+env.PORT;
const login={email:'tester@example.invalid',password:randomUUID()};
let server,browser;
async function start(){
  server=spawn(process.execPath,['src/server.js'],{cwd,env,stdio:'pipe',windowsHide:true});
  for(let i=0;i<80;i++){
    if(server.exitCode!==null)throw Error('Test server failed to start');
    try{if((await fetch(base+'/api/health')).ok)return;}catch{}
    await delay(125);
  }
  throw Error('Test server timeout');
}
async function stop(){if(server && server.exitCode===null && !server.killed){const exit=once(server,'exit');server.kill();await exit;}}
try{
  await db.connect();
  const run=file=>execFileSync(process.execPath,['scripts/'+file+'.js'],{cwd,env,stdio:'pipe'});
  run('migrate');run('seed');
  const snapshot=async()=>(await db.query('SELECT array_agg(api_id ORDER BY id) ids FROM properties')).rows[0];
  const before=await snapshot();run('migrate');run('seed');assert.deepEqual(await snapshot(),before);
  await db.query('INSERT INTO admins(full_name,email,password_hash) VALUES($1,$2,$3)',['QA',login.email,await bcrypt.hash(login.password,10)]);
  await start();
  browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
  const page=await browser.newPage({baseURL:base}),customer=await browser.newPage({baseURL:base});
  for(const p of [page,customer])p.setDefaultTimeout(7500);
  const errors=[];
  for(const p of [page,customer]){p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400 && !r.url().endsWith('/favicon.ico'))errors.push(r.status()+' '+new URL(r.url()).pathname);});}
  await page.goto('/admin-login.html');await page.fill('#adminEmail',login.email);await page.fill('#adminPassword',login.password);
  await page.locator('#adminLoginForm button[type=submit]').click();await page.locator('#agency').waitFor();
  const form=page.locator('#listing');
  for(const [key,v] of Object.entries({title:'QA Courtyard',city:'Oran',price:'10000000',area:'85'}))await form.locator('[name='+key+']').fill(v);
  await form.getByText('Save property').click();
  const property=page.locator('#inventory article').filter({hasText:'QA Courtyard'});
  await property.locator('input[type=file]').setInputFiles(join(cwd,'../Picture/logo.jpeg'));await property.locator('img').waitFor();
  await customer.goto('/properties.html');await customer.fill('#locationInput','QA Courtyard');await customer.locator('#searchForm').evaluate(f=>f.requestSubmit());
  await customer.locator('.property-card').filter({hasText:'QA Courtyard'}).getByText('View Details').click();
  await customer.locator('#detailTitle').filter({hasText:'QA Courtyard'}).waitFor();
  await customer.waitForFunction(()=>document.querySelector('#detailMainImg')?.naturalWidth>0);
  for(const [id,v] of Object.entries({visitorName:'QA Viewer',visitorEmail:'qa@example.invalid',visitorPhone:'0000000000',visitorDate:new Date(Date.now()+3*86400000).toISOString().slice(0,10)}))await customer.fill('#'+id,v);
  await customer.locator('#viewingForm button').click();await customer.locator('#viewingFeedback.success').waitFor();
  await page.reload();const inquiry=page.locator('#requests article').filter({hasText:'QA Viewer'});
  await inquiry.locator('select').selectOption('contacted');await page.getByText('Inquiry updated.').waitFor();
  const report=async()=>(await (await page.request.get('/api/admin/stats')).json()).finance.profit;
  const original=await report();
  for(const [kind,amount] of [['commission','35000'],['expense','7500']]){
    const f=page.locator('#entry');await f.locator('[name=kind]').selectOption(kind);
    await f.locator('[name=propertyId]').selectOption({label:'QA Courtyard'});
    await f.locator('[name=amount]').fill(amount);await f.getByText('Record entry').click();
    await page.waitForFunction(()=>document.querySelector('#entry [name=amount]').value==='');
  }
  assert.equal(await report(),original+27500);
  await page.getByText('Sign out',{exact:true}).click();await page.waitForURL('**/admin-login.html');
  assert.equal((await page.request.get('/api/admin/stats')).status(),401);
  await stop();await start();
  assert.equal((await (await customer.request.get('/api/properties?location=QA%20Courtyard')).json()).data.length,1);
  assert.equal((await db.query("SELECT status FROM inquiries WHERE client_name='QA Viewer'")).rows[0].status,'contacted');
  for(const width of [390,768,1440]){
    await customer.setViewportSize({width,height:900});
    for(const path of ['/','/properties.html','/for-sale.html','/for-rent.html','/property-details.html?id=1','/contact.html','/admin-login.html','/tools/map.html','/tools/chat.html','/tools/valuation.html','/tools/calculator.html']){
      await customer.goto(path,{waitUntil:'domcontentloaded'});await customer.evaluate(()=>document.fonts.ready);
      assert.ok(await customer.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' overflows at '+width);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('PASS: migration and seed replay, authenticated browser scenario, image delivery, finance, logout, restart, and 33 responsive page checks.');
} finally {
  await browser?.close();await stop();await db.end();await control.query('DROP DATABASE '+name);await control.end();await rm(media,{recursive:true,force:true});
}
