import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate} from '../../estate-tools/returns.mjs';
import {located} from '../../estate-tools/geo.mjs';
test('investment estimates and map eligibility',()=>{
 const values={price:90,cost:10,rent:10,expenses:20,vacancy:50};
 assert.deepEqual(calculate(values),{investment:100,annual:60,net:40,grossYield:60,netYield:40,payback:2.5});
 assert.equal(calculate({...values,vacancy:100}).payback,null);
 assert.equal(calculate({...values,vacancy:100}).net,-20);
 for(const bad of [{price:-1},{price:0,cost:0},{vacancy:101}])assert.throws(()=>calculate({...values,...bad}));
 const p={coordinates_verified:true,latitude:0,longitude:0};assert.ok(located(p));
 for(const bad of [{longitude:null},{latitude:91},{coordinates_verified:false}])assert.equal(located({...p,...bad}),false);
});
