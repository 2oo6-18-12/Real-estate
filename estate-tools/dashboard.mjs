import {node} from './client.mjs';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n).toLocaleString()+' DZD';
const formData=f=>Object.fromEntries(new FormData(f));
let editing=null;
async function api(path,method='GET',payload){
  const multipart=payload instanceof FormData;
  const response=await fetch('/api/admin'+path,{method,
    headers:payload&&!multipart?{'Content-Type':'application/json'}:{},
    body:multipart?payload:JSON.stringify(payload)});
  if(response.status===401){location.replace('/admin-login.html');throw Error('Sign in required');}
  const data=await response.json().catch(()=>null);
  if(!response.ok) throw Error(data?.error||data?.message||'Request failed ('+response.status+')');
  return data;
}
function action(fn){
  return async event=>{
    event.preventDefault();
    const control=event.currentTarget;
    if(control.disabled)return;
    control.disabled=true;
    try{await fn();}catch(e){$('notice').textContent=e.message;$('notice').scrollIntoView();}
    finally{control.disabled=false;}
  };
}
function button(label,fn){
  const b=node('button',label);b.type='button';b.onclick=action(fn);return b;
}
function article(title,detail){
  const row=node('article','');row.append(node('strong',title),node('p',detail));return row;
}
function display(id,rows){
  $(id).replaceChildren(...(rows.length?rows:[node('p','No records yet.')]));
}
async function saved(message){await refresh();$('notice').textContent=message;}
function listingRow(p){
  const url='/properties/'+p.id;
  const row=article(p.title,[p.city,p.status,fmt(p.price),p.rentPeriod].filter(Boolean).join(' · '));
  const actions=node('div','');actions.className='actions';
  actions.append(button('Edit',()=>{
    editing=p.id;
    for(const field of $('listing').elements){
      if(!field.name)continue;
      if(field.type==='checkbox')field.checked=!!p[field.name];
      else field.value=p[field.name]??(field.name==='rentPeriod'?'monthly':'');
    }
    $('listing').scrollIntoView();$('listing').elements.title.focus();
  }),button('Delete',async()=>{
    if(!confirm('Delete '+p.title+'?'))return;
    await api(url,'DELETE');if(editing===p.id)$('listing').reset();await saved('Property deleted.');
  }),button('Compare prices',async()=>{
    const result=await api('/insights/estimate/'+p.id);
    row.append(node('p','Comparable asking price · '+fmt(result.estimatedAskingPrice)));
  }));
  row.append(actions);
  const file=node('input','');file.type='file';file.accept='image/jpeg,image/png,image/webp';
  const label=node('label','Upload property photo');label.append(file);row.append(label);
  file.onchange=action(async()=>{
    if(!file.files[0])return;
    const data=new FormData();data.set('image',file.files[0]);await api(url+'/images','POST',data);await saved('Photo saved.');
  });
  for(const [index,id] of p.images.entries()){
    const bar=node('div','');bar.className='actions';const img=node('img','');img.className='row-photo';
    img.src=/^[a-f0-9-]{36}$/.test(id)?'/api/admin'+url+'/images/'+id:id;img.alt=p.title+' photo '+(index+1);
    bar.append(img);
    if(index)bar.append(button('Make cover',async()=>{
      await api(url+'/images','PUT',{images:[id,...p.images.filter(x=>x!==id)]});await saved('Cover changed.');
    }));
    bar.append(button('Remove photo',async()=>{
      if(confirm('Remove this photo?')){
        await api(url+'/images/'+encodeURIComponent(id),'DELETE');await saved('Photo removed.');
      }
    }));row.append(bar);
  }
  return row;
}
async function refresh(){
  const [stats,properties,inquiries,ledger,accounts]=await Promise.all([
    api('/stats'),api('/properties?limit=100'),api('/inquiries'),api('/finance/entries'),api('/accounts')]);
  const inventory=properties.items;
  for(let page=2;inventory.length<properties.total;page++)inventory.push(...(await api('/properties?limit=100&page='+page)).items);
  $('totals').replaceChildren();
  for(const [title,value] of Object.entries({'Available listings':stats.properties.available,'New inquiries':stats.pendingInquiries,'Visits':stats.visitors.visits,'Property views':stats.visitors.propertyViews,'Net profit':fmt(stats.finance.profit)})){
    const group=node('div','');group.append(node('dt',title),node('dd',value));$('totals').append(group);
  }
  display('inventory',inventory.map(listingRow));
  const select=$('entry').elements.propertyId;select.replaceChildren(new Option('Agency-wide',''),...inventory.map(p=>new Option(p.title,p.id)));
  display('requests',inquiries.map(i=>{
    const row=article(i.client_name,[i.title,i.inquiry_type,i.client_email,i.client_phone,i.preferred_date?.slice(0,10),i.message].filter(Boolean).join(' · '));
    const label=node('label','Inquiry status'),status=node('select','');
    for(const s of ['new','contacted','closed'])status.add(new Option(s,s,false,s===i.status));
    status.onchange=action(async()=>{try{await api('/inquiries/'+i.id,'PATCH',{status:status.value});await saved('Inquiry updated.');}catch(e){status.value=i.status;throw e;}});
    label.append(status);row.append(label);return row;
  }));
  const report=await api('/finance/analytics');
  display('months',report.monthly.map(m=>article(m.month,'Commissions '+fmt(m.revenue)+' · Expenses '+fmt(m.expenses)+' · Net '+fmt(m.profit))));
  display('ledger',ledger.map(e=>{
    const row=article(e.kind+' · '+fmt(e.amount),[e.date,e.propertyTitle,e.note,e.voidedAt?'Voided':''].filter(Boolean).join(' · '));
    if(!e.voidedAt)row.append(button('Void entry',async()=>{
      if(confirm('Void this entry? Its history will be preserved.')){await api('/finance/entries/'+e.id+'/void','POST',{});await saved('Entry voided.');}
    }));return row;
  }));
  display('people',accounts.map(a=>article(a.full_name,a.email)));
}
$('listing').onreset=()=>{editing=null;};
$('listing').onsubmit=action(async()=>{
  const f=$('listing'),p=formData(f);
  for(const k of ['price','area','rooms','bathrooms','latitude','longitude'])p[k]=p[k]===''?null:Number(p[k]);
  p.coordinatesVerified=f.elements.coordinatesVerified.checked;
  if(p.purpose==='sale')p.rentPeriod=null;
  await api('/properties'+(editing?'/'+editing:''),editing?'PATCH':'POST',p);
  f.reset();await saved('Property saved.');
});
$('entry').elements.date.value=new Date().toISOString().slice(0,10);
$('entry').onsubmit=action(async()=>{
  const p=formData($('entry'));p.amount=Number(p.amount);if(!p.propertyId)delete p.propertyId;if(!p.note)delete p.note;
  await api('/finance/entries','POST',p);$('entry').elements.amount.value='';await saved('Entry recorded.');
});
$('account').onsubmit=action(async()=>{await api('/accounts','POST',formData($('account')));$('account').reset();await saved('Administrator added.');});
$('logout').onclick=action(async()=>{await api('/auth/logout','POST',{});location.replace('/admin-login.html');});
try{await api('/auth/me');await refresh();$('agency').hidden=false;}catch(e){$('notice').textContent=e.message;}
