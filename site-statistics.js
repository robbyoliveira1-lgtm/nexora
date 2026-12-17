// Isolated statistics for the web storefront, independent of Android data.
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const country = request => {
 const code=request.cf?.country;
 return typeof code==='string' && /^[A-Z]{2}$/.test(code) && code!=='T1' ? code : 'XX';
};
const day = (date=new Date()) => {
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 const get=t=>parts.find(x=>x.type===t).value;
 return get('year')+'-'+get('month')+'-'+get('day');
};
const uidHash=async uid=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))),b=>b.toString(16).padStart(2,'0')).join('');
function headers(env,auth){return {apikey:env.SUPABASE_PUBLIC_KEY,Authorization:auth,'Content-Type':'application/json'}}
export async function recordSiteVisit(request,env,originalRequest=request){
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Forbidden'},403);
 if(!env.SITE_STATS)return json({error:'Statistics unavailable'},503);
 if(request.headers.get('Sec-GPC')==='1'||request.headers.get('DNT')==='1')return new Response(null,{status:204});
 try{
  const raw=await request.text();if(raw.length>200)return json({error:'Invalid input'},400);
  const {visitor}=JSON.parse(raw);
  if(typeof visitor!=='string'||!/^[a-f0-9-]{36}$/.test(visitor))return json({error:'Invalid input'},400);
  const location=country(originalRequest);
  await env.SITE_STATS.prepare('INSERT OR IGNORE INTO daily_visitors(day,visitor,country) VALUES(?,?,?)').bind(day(),visitor,location).run();
  const auth=request.headers.get('Authorization');
  if(auth&&/^Bearer [^ ]+$/.test(auth)&&location!=='XX'){
   const response=await fetch(env.SUPABASE_URL+'/auth/v1/user',{headers:headers(env,auth)});
   if(response.ok){const user=await response.json();
    if(!user.is_anonymous&&/^[a-f0-9-]{36}$/i.test(user.id||'')){
     await env.SITE_STATS.prepare('INSERT INTO account_country(account_hash,country,observed_at) VALUES(?,?,?) ON CONFLICT(account_hash) DO UPDATE SET country=excluded.country, observed_at=excluded.observed_at').bind(await uidHash(user.id),location,new Date().toISOString()).run();
    }
   }
  }
  return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
 }catch{return json({error:'Statistics unavailable'},503);}
}
export async function recordSiteDownload(request,env,productId){
 if(!env.SITE_STATS)return;
 try{await env.SITE_STATS.prepare('INSERT INTO wallpaper_downloads(day,country,product_id,total) VALUES(?,?,?,1) ON CONFLICT(day,country,product_id) DO UPDATE SET total=total+1').bind(day(),country(request),productId).run();}
 catch(e){console.warn('Site download statistic unavailable');}
}
export async function siteStatistics(request,env){
 if(request.method!=='POST')return json({error:'Method not allowed'},405);
 if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'Forbidden'},403);
 const auth=request.headers.get('Authorization');
 if(!auth||!/^Bearer [^ ]+$/.test(auth))return json({error:'Sign in'},401);
 if(!env.SITE_STATS)return json({error:'Statistics unavailable'},503);
 try{
  const res=await fetch(env.SUPABASE_URL+'/rest/v1/rpc/admin_site_active_club_members',{method:'POST',headers:headers(env,auth),body:'{}'});
  if(!res.ok)return json({error:'Administrator required'},403);
  const members=await res.json();
  if(!Array.isArray(members)||members.some(x=>typeof x!=='string'||!(/^[a-f0-9]{64}$/.test(x))))return json({error:'Membership data unavailable'},503);
  const body=await request.json().catch(()=>({}));
  const period=[7,30,90].includes(body.days)?body.days:30;
  const today=day();const start=new Date(today+'T12:00:00Z');start.setUTCDate(start.getUTCDate()-period+1);const since=start.toISOString().slice(0,10);
  const db=env.SITE_STATS;
  const [v,d,vc,dc,top]=await Promise.all([
   db.prepare('SELECT day, count(*) total FROM daily_visitors WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day').bind(since,today).all(),
   db.prepare('SELECT day, sum(total) total FROM wallpaper_downloads WHERE day BETWEEN ? AND ? GROUP BY day ORDER BY day').bind(since,today).all(),
   db.prepare('SELECT country,count(*) total FROM daily_visitors WHERE day BETWEEN ? AND ? GROUP BY country ORDER BY total DESC').bind(since,today).all(),
   db.prepare('SELECT country,sum(total) total FROM wallpaper_downloads WHERE day BETWEEN ? AND ? GROUP BY country ORDER BY total DESC').bind(since,today).all(),
   db.prepare('SELECT product_id,sum(total) total FROM wallpaper_downloads WHERE day BETWEEN ? AND ? GROUP BY product_id ORDER BY total DESC LIMIT 15').bind(since,today).all()
  ]);
  const memberCountries={XX:0};
  for(let i=0;i<members.length;i+=80){
   const batch=members.slice(i,i+80);const list=await db.prepare('SELECT country,count(*) total FROM account_country WHERE account_hash IN ('+batch.map(()=>'?').join(',')+') GROUP BY country').bind(...batch).all();
   const known=list.results.reduce((sum,row)=>sum+row.total,0);
   memberCountries.XX+=batch.length-known;
   for(const row of list.results)memberCountries[row.country]=(memberCountries[row.country]||0)+row.total;
  }
  const daily=Array.from({length:period},(_,i)=>{const date=new Date(start);date.setUTCDate(date.getUTCDate()+i);const label=date.toISOString().slice(0,10);return {day:label,visitors:v.results.find(x=>x.day===label)?.total||0,downloads:d.results.find(x=>x.day===label)?.total||0}});
  return json({period,today,daily,visitorsByCountry:vc.results,downloadsByCountry:dc.results,subscribers:members.length,subscribersByCountry:Object.entries(memberCountries).filter(([,total])=>total>0).map(([country,total])=>({country,total})).sort((a,b)=>b.total-a.total),top:top.results});
 }catch(e){console.warn('Site statistics unavailable',e?.name);return json({error:'Statistics unavailable'},503);}
}
