const assert = require('node:assert/strict');
process.env.FRONTEND_URL = 'https://example.invalid';
const app = require('../src/app');
const {once} = require('node:events');
async function run(){
 const server=app.listen(0,'127.0.0.1');
 await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const sample={area:120,bedrooms:3,bathrooms:1,age:5,floor:2,parking:1,amenities:2,category:'apartment',city:'Hydra',condition:'good'};
 async function estimate(purpose){
  const res=await fetch(base+'/api/valuation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...sample,purpose})});
  assert.equal(res.status,purpose==='invalid'?400:200);
  const v=await res.json();
  if(res.ok)assert.ok(v.lower<v.estimate && v.estimate<v.upper && v.marketValidated===false);
 }
 try {
  for(const path of ['/','/admin-login.html','/valuation.html','/map.html','/vendor/chart.js','/translations.txt','/api/health','/api/admin/expenses']){
    const res=await fetch(base+path);
    assert.equal(res.status,path.endsWith('expenses')?401:200,path);
    await res.arrayBuffer();
  }
  for(const origin of [process.env.FRONTEND_URL,'https://other.invalid']){
    const res=await fetch(base+'/api/health',{headers:{Origin:origin}});
    assert.equal(res.headers.get('access-control-allow-origin'),origin===process.env.FRONTEND_URL?origin:null);
  }
  await estimate('invalid');
  for(let i=0;i<25;i++)await Promise.all(['rent','sale','rent','sale'].map(estimate));
  console.log('HTTP, CORS, access control, validation and 100 valuation requests passed');
 } finally {server.close();await require('../src/config/db').end();}
}
run().catch(e=>{console.error(e);process.exitCode=1});
