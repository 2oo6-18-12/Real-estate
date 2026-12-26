// Creates its own loopback server and disposable local storage; accepts no target URL.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';

delete process.env.DATABASE_URL;
delete process.env.GEMINI_API_KEY;
process.env.NODE_ENV = 'test';
const directory = await mkdtemp(join(tmpdir(), 'he-load-'));
process.env.ESTATE_DATA_DIR = directory;
const { createAccount } = await import('../src/services/admin.service.js');
const email = 'load@example.org', password = randomUUID();
process.env.ADMIN_ACCOUNTS = JSON.stringify([await createAccount(email,password)]);
const {default:app} = await import('../src/app.js');
const server = app.listen(0,'127.0.0.1');
await new Promise(resolve => server.once('listening',resolve));
try {
  const base = 'http://127.0.0.1:' + server.address().port;
  const login = await fetch(base+'/api/admin/auth/login', {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})
  });
  if (login.status !== 200) throw Error('Fixture login failed');
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const fixture = await fetch(base+'/api/admin/properties', {
    method:'POST',headers:{cookie,'Content-Type':'application/json'},
    body:JSON.stringify({title:'Load fixture',city:'Test',type:'apartment',purpose:'sale',price:100,area:90})
  });
  if (fixture.status !== 201) throw Error('Fixture creation failed');
  const sessionId=randomUUID();
  const cases = [
    {name:'health',path:'/api/health',count:30,expected:[200]},
    {name:'catalog',path:'/api/properties',count:30,expected:[200]},
    {name:'filters',path:'/api/properties?type=sale&location=Test',count:30,expected:[200]},
    {name:'dashboard',path:'/api/admin/stats',count:30,expected:[200],headers:{cookie}},
    {name:'protected',path:'/api/admin/stats',count:10,expected:[401]},
    {name:'invalid range',path:'/api/admin/stats?from=bad',count:10,expected:[400],headers:{cookie}},
    {name:'search',path:'/api/admin/insights/search',count:20,expected:[200],headers:{cookie},body:{query:'apartment Test'}},
    {name:'visit limit',path:'/api/visits',count:70,expected:[200,201,429],body:{kind:'visit',sessionId}}
  ];
  const results=[];
  for (const scenario of cases) {
    let index=0, successful=0, expectedErrors=0, rateLimited=0, unexpected=0;
    const latencies=[], start=performance.now();
    await Promise.all(Array.from({length:4},async()=>{
      while(index++ < scenario.count) {
        const begin=performance.now();
        try {
          const response=await fetch(base+scenario.path,{
            method:scenario.body?'POST':'GET',
            headers:{'Content-Type':'application/json',...scenario.headers},
            body:scenario.body?JSON.stringify(scenario.body):undefined
          });
          await response.arrayBuffer();
          if (!scenario.expected.includes(response.status)) unexpected++;
          else if (response.status===429) rateLimited++;
          else if (response.ok) successful++;
          else expectedErrors++;
        } catch { unexpected++; }
        latencies.push(performance.now()-begin);
      }
    }));
    const elapsed=performance.now()-start;
    latencies.sort((a,b)=>a-b);
    const round=n=>Number(n.toFixed(2));
    results.push({scenario:scenario.name,requests:scenario.count,successful,expectedErrors,rateLimited,unexpected,
      averageMs:round(latencies.reduce((a,b)=>a+b,0)/latencies.length),
      p50Ms:round(latencies[Math.ceil(latencies.length*.5)-1]),
      p95Ms:round(latencies[Math.ceil(latencies.length*.95)-1]),
      requestsPerSecond:round(scenario.count/(elapsed/1000))});
  }
  const report={date:new Date().toISOString(),environment:{node:process.version,platform:process.platform,storage:'temporary local JSON',concurrency:4},limitations:'Loopback synthetic fixtures; excludes PostgreSQL, proxy, TLS, Gemini and production infrastructure.',results};
  await writeFile(new URL('../load-results.json',import.meta.url),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report));
  if(results.some(r=>r.unexpected)) process.exitCode=1;
} finally {
  await new Promise(resolve=>server.close(resolve));
  await rm(directory,{recursive:true,force:true});
}
