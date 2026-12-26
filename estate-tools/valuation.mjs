import {request,submit,node} from './client.mjs';
submit(async input=>{
  for(const key of ['area','bedrooms','bathrooms','age','floor','parking','amenities']) input[key]=Number(input[key]);
  const v=await request('/valuation',input);
  const money=n=>n.toLocaleString()+' DZD'+(v.period==='month'?' / month':'');
  document.querySelector('#results').replaceChildren(node('h2',money(v.estimate)),node('p','90% synthetic prediction interval · '+money(v.lower)+' to '+money(v.upper)),node('p',[input.city,input.category,input.area+' m²',input.condition,input.age+' years old'].join(' · ')));
});
