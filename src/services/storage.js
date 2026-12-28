const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'property-images';
function settings() {
 const base = process.env.SUPABASE_URL;
 const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!base || !key)throw Error('Supabase storage configuration missing');
 return {base:base.replace(/\/$/,''),key};
}
function publicURL(name) {
 const {base}=settings();
 return base+'/storage/v1/object/public/'+encodeURIComponent(bucket)+'/'+name;
}
async function upload(name,bytes){
 const {base,key}=settings();
 const response=await fetch(base+'/storage/v1/object/'+encodeURIComponent(bucket)+'/'+name,{
 method:'POST',headers:{Authorization:'Bearer '+key,apikey:key,'Content-Type':'image/webp','x-upsert':'false'},
 body:bytes,signal:AbortSignal.timeout(20000)
 });
 if(!response.ok)throw Error('Cloud image upload failed');
 return publicURL(name);
}
async function remove(url){
 const {base,key}=settings();
 const prefix=base+'/storage/v1/object/public/'+encodeURIComponent(bucket)+'/';
 if(!url.startsWith(prefix))return;
 const name=url.slice(prefix.length);
 if(!/^[a-f0-9-]{36}\.webp$/.test(name))return;
 const response=await fetch(base+'/storage/v1/object/'+encodeURIComponent(bucket),{
 method:'DELETE',headers:{Authorization:'Bearer '+key,apikey:key,'Content-Type':'application/json'},
 body:JSON.stringify({prefixes:[name]}),signal:AbortSignal.timeout(20000)
 });
 if(!response.ok)throw Error('Cloud image deletion failed');
}
module.exports={upload,remove};
