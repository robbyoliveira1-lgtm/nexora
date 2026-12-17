import test from 'node:test';
import assert from 'node:assert/strict';
import {recordSiteVisit,recordSiteDownload,siteStatistics} from '../site-statistics.js';
const url='https://nexora.example/api/site/visit';
const request=(headers={},body={visitor:'c7a1f501-4224-4588-a3ea-76adb131cb79'})=>new Request(url,{method:'POST',headers:{Origin:'https://nexora.example','Content-Type':'application/json',...headers},body:JSON.stringify(body)});
const mock=()=>{
 const calls=[];
 return {calls,env:{SITE_STATS:{prepare(sql){return {bind(...args){calls.push({sql,args});return {run:async()=>({success:true}),all:async()=>({results:[]})}}}}},SUPABASE_URL:'https://catalog.example',SUPABASE_PUBLIC_KEY:'fixture'}};
};
test('visit inserts one daily anonymous record using edge country',async()=>{
 const {calls,env}=mock();const res=await recordSiteVisit(request(),env,{cf:{country:'BR'}});
 assert.equal(res.status,204);assert.equal(calls.length,1);assert.match(calls[0].sql,/INSERT OR IGNORE/);assert.equal(calls[0].args[2],'BR');assert.match(calls[0].args[0],/^\d{4}-\d{2}-\d{2}$/);
});
test('visitor rejects bad IDs and respects GPC',async()=>{
 const {calls,env}=mock();assert.equal((await recordSiteVisit(request({}, {visitor:'bad'}),env)).status,400);assert.equal((await recordSiteVisit(request({'Sec-GPC':'1'}),env)).status,204);assert.equal(calls.length,0);
});
test('download counters increment with product and unknown country if unavailable',async()=>{
 const {calls,env}=mock();await recordSiteDownload({},env,'sample-wallpaper');assert.equal(calls[0].args[1],'XX');assert.equal(calls[0].args[2],'sample-wallpaper');assert.match(calls[0].sql,/total=total\+1/);
});
test('admin stats require authentication and reject non-admin',async(t)=>{
 const {calls,env}=mock();assert.equal((await siteStatistics(request(),env)).status,401);
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:403}));assert.equal((await siteStatistics(request({Authorization:'Bearer fixture'}),env)).status,403);assert.equal(calls.length,0);
});
