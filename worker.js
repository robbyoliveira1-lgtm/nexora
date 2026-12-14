// Nexora: stream authorized downloads from private R2, never expose its URL.
import { previewWallpapers } from './src/wallpaperRelease.js';

import { hairProductPath } from './src/hairRelease.js';
import { isMobileGalleryPath, isMobileWallpaperId, mobileSitemapPath } from './src/mobile-wallpaper-routes.js';
import { serveMobileWallpaperRoute } from './mobile-wallpaper-page.js';
import { serveHairPage } from './hair-product-page.js';

const sizes = new Set(['original','4k','fhd','hd','mobile']);
const formats = new Set(['original','png','jpg']);
const fail = (status,message) => Response.json({error:message},{status,headers:{'Cache-Control':'no-store'}});
export default {
 async fetch(request,env) {
  const url=new URL(request.url);
  const origin=request.headers.get('Origin');
  const pagesOrigin='https://nexora3d.pages.dev';
  const adminRoute=['/api/admin/generate-image','/api/admin/upload'].includes(url.pathname);
  if(adminRoute&&origin===pagesOrigin){
   const cors={'Access-Control-Allow-Origin':pagesOrigin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Authorization, Content-Type','Vary':'Origin'};
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
   const headers=new Headers(request.headers);headers.set('Origin',url.origin);
   const response=await handle(new Request(request,{headers}),env);
   const result=new Response(response.body,response);for(const [k,v] of Object.entries(cors))result.headers.set(k,v);return result;
  }
  return handle(request,env);
 }
};
async function handle(request,env){
  const url=new URL(request.url);
  if(url.pathname===hairProductPath || url.pathname===hairProductPath+'/') return serveHairPage(request,env);
  if(isMobileGalleryPath(url.pathname) || url.pathname===mobileSitemapPath) return serveMobileWallpaperRoute(request,env);
  if(url.pathname.startsWith('/api/preview/')){
   if(request.method!=='GET')return fail(405,'Method not allowed');
   const m=url.pathname.match(/^\/api\/preview\/([a-z0-9-]{2,80})\/([a-f0-9-]{36})\.jpg$/);
   if(!m)return fail(404,'Not found');
   const file=await env.PRODUCTS.get('previews/'+m[1]+'/'+m[2]+'.jpg');
   return file?new Response(file.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}}):fail(404,'Not found');
  }
  if(url.pathname==='/api/admin/generate-image'){
   if(request.method!=='POST')return fail(405,'Method not allowed');
   if(request.headers.get('Origin')!==url.origin)return fail(403,'Forbidden');
   const authorization=request.headers.get('Authorization');
   if(!authorization||!/^Bearer [^ ]+$/.test(authorization))return fail(401,'Sign in');
   try{
    const auth=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/is_store_admin',{method:'POST',headers:{apikey:env.SUPABASE_PUBLIC_KEY,Authorization:authorization,'Content-Type':'application/json'},body:'{}'});
    if(!auth.ok||await auth.json()!==true)return fail(403,'Administrator required');
    if(env.AI_GENERATION_ENABLED!=='true'||!env.AI)return fail(503,'AI generation disabled');
    const raw=await request.text();if(raw.length>10000)return fail(413,'Request too large');
    const {prompt}=JSON.parse(raw);
    if(typeof prompt!=='string'||!prompt.trim()||prompt.length>2048)return fail(400,'Invalid prompt');
    const result=await env.AI.run('@cf/black-forest-labs/flux-1-schnell',{prompt:prompt.trim(),steps:4});
    if(typeof result?.image!=='string')return fail(502,'Invalid AI response');
    const bytes=Uint8Array.from(atob(result.image),c=>c.charCodeAt(0));
    if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)return fail(502,'Invalid generated image');
    return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
   }catch{return fail(503,'Generation unavailable or quota exceeded');}
  }
  if(url.pathname==='/api/admin/upload'){
   if(request.method!=='POST')return fail(405,'Method not allowed');
   if(request.headers.get('Origin')!==url.origin)return fail(403,'Forbidden');
   const authorization=request.headers.get('Authorization');
   if(!authorization)return fail(401,'Sign in');
   const headers={'apikey':env.SUPABASE_PUBLIC_KEY,Authorization:authorization,'Content-Type':'application/json'};
   const rpc=(name,body)=>fetch(env.SUPABASE_URL+'/rest/v1/rpc/'+name,{method:'POST',headers,body:JSON.stringify(body)});
   try{
    const auth=await rpc('is_store_admin',{});
    if(!auth.ok||await auth.json()!==true)return fail(403,'Administrator required');
    const product=url.searchParams.get('product'),size=url.searchParams.get('size'),format=url.searchParams.get('format'),ext=url.searchParams.get('ext');
    if(!/^[a-z0-9-]{2,80}$/.test(product||'')||!['png','jpg','webp'].includes(ext))return fail(400,'Invalid selection');
    const preview=size==='preview';
    if(preview?ext!=='jpg':(!sizes.has(size)||!formats.has(format)||(size==='hd'&&format!=='jpg')||(size==='original')!==(format==='original')||(format!=='original'&&format!==ext)))return fail(400,'Invalid variant');
    const limit=preview?500000:20000000;
    const length=Number(request.headers.get('Content-Length'));
    if(length>limit)return fail(413,'File too large');
    const bytes=new Uint8Array(await request.arrayBuffer());
    if(!bytes.length||bytes.length>limit)return fail(413,'File too large');
    const valid=ext==='png'?bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71:ext==='jpg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:bytes[0]===82&&bytes[1]===73&&bytes[2]===70&&bytes[3]===70&&bytes[8]===87&&bytes[9]===69&&bytes[10]===66&&bytes[11]===80;
    if(!valid)return fail(400,'Invalid image');
    const key=(preview?'previews/':'private/')+product+'/'+crypto.randomUUID()+'.'+ext;
    await env.PRODUCTS.put(key,bytes);
    if(preview)return Response.json({url:'/api/preview/'+key.slice('previews/'.length)});
    const saved=await rpc('admin_register_variant',{p_product:product,p_size:size,p_format:format,p_key:key});
    if(!saved.ok){await env.PRODUCTS.delete(key);return fail(400,'Could not register variant');}
    return Response.json({ok:true});
   }catch{return fail(503,'Upload unavailable');}
  }
  if(url.pathname!=='/api/download'){
   if(url.pathname.startsWith('/api/'))return fail(404,'Not found');
   return env.ASSETS.fetch(request);
  }
  if(request.method!=='POST')return fail(405,'Method not allowed');
  if(request.headers.get('Origin') && request.headers.get('Origin')!==url.origin)return fail(403,'Forbidden');
  try {
   if(!env.PRODUCTS||!env.SUPABASE_URL||!env.SUPABASE_PUBLIC_KEY)return fail(503,'Downloads not configured');
   const {productId,size,format}=await request.json();
   if(typeof productId!=='string'||!/^[a-z0-9-]{2,80}$/.test(productId)||!sizes.has(size)||!formats.has(format)||(size==='hd'&&format!=='jpg')||(size==='original')!==(format==='original'))return fail(400,'Invalid selection');
   const authorization=request.headers.get('Authorization');
   if(!authorization)return fail(401,'Sign in to download');
   const headers={'apikey':env.SUPABASE_PUBLIC_KEY,'Content-Type':'application/json'};
   if(authorization){if(!/^Bearer [^ ]+$/.test(authorization))return fail(401,'Invalid session');headers.Authorization=authorization;}
   if(size!=='hd'&&previewWallpapers.has(productId)){
    const products=await fetch(env.SUPABASE_URL+'/rest/v1/products?select=price_cents&id=eq.'+productId,{headers});
    if(!products.ok)return fail(503,'Authorization unavailable');
    const [product]=await products.json();
    if(!(product?.price_cents>0))return fail(403,'This wallpaper is preview only');
   }
   const result=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/resolve_download',{method:'POST',headers,body:JSON.stringify({p_product:productId,p_size:size,p_format:format})});
   if(!result.ok)return fail(result.status===401?401:503,'Authorization unavailable');
   const key=await result.json();
   if(typeof key!=='string'||!key)return fail(403,'Purchase required or file unavailable');
   const file=await env.PRODUCTS.get(key);
   if(!file)return fail(404,'File not available');
   const ext=(key.split('.').pop()||'').toLowerCase();
   const safeExt=/^[a-z0-9]{1,8}$/.test(ext)?ext:'bin';
   const portrait=isMobileWallpaperId(productId);
   const filename=productId+'-'+(size==='hd'?(portrait?'720x1280':'1280x720'):size==='4k'&&portrait?'2160x3840':size)+'.'+safeExt;
   return new Response(file.body,{headers:{'Content-Type':size==='hd'?'image/jpeg':'application/octet-stream','Content-Disposition':'attachment; filename="'+filename+'"','Content-Length':String(file.size),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch{return fail(503,'Download unavailable');}
}
