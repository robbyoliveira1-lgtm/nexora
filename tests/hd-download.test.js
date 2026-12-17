import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker.js';

const origin = 'https://nexora.example';
const car = 'esportivo-negro-sob-neon-e-chuva';
const silver = 'silver-warrior-at-sunset';
const paid = 'midnight-rain-radio';
const sample = Uint8Array.of(255,216,255,224,0,0);
const env = {
 SUPABASE_URL: 'https://catalog.example',
 SUPABASE_PUBLIC_KEY: 'fixture-key',
 PRODUCTS: { get: async (key) => {
  assert.match(key, /^private\//);
  return { body: sample.slice(), size: sample.length };
 } }
};
function route(id, size, format, auth) {
 return worker.fetch(new Request(origin + '/api/download', { method: 'POST', headers: {
  'Content-Type': 'application/json', ...(auth ? {Authorization: 'Bearer ' + auth} : {})
 }, body: JSON.stringify({productId:id,size,format}) }), env);
}
function mockResolver(t) {
 t.mock.method(globalThis, 'fetch', async (url, options) => {
  const u = new URL(url);
  if (u.pathname === '/rest/v1/products') return Response.json([{price_cents: 2000}]);
  assert.equal(u.pathname, '/rest/v1/rpc/resolve_download');
  const {p_product:id,p_size:size,p_format:format} = JSON.parse(options.body);
  const free = [car,silver].includes(id) && size === 'hd' && format === 'jpg';
  const entitled = id === paid && options.headers.Authorization === 'Bearer entitlement-fixture';
  return Response.json(free || entitled ? 'private/' + id + '/fixture.jpg' : null);
 });
}
test('both free wallpapers return a directly stored HD JPG with the proper name', async (t) => {
 mockResolver(t);
 for (const id of [car,silver]) {
  const result = await route(id,'hd','jpg','registered-fixture');
  assert.equal(result.status,200);
  assert.equal(result.headers.get('content-type'),'image/jpeg');
  assert.equal(result.headers.get('content-disposition'),'attachment; filename="' + id + '-1280x720.jpg"');
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()), sample);
 }
});
test('invalid HD PNG is rejected and other free variants are denied by the resolver', async (t) => {
 mockResolver(t);
 assert.equal((await route(car,'hd','png')).status,400);
 assert.equal((await route(car,'original','original','registered-fixture')).status,403);
 assert.equal((await route(silver,'fhd','jpg','registered-fixture')).status,403);
 assert.equal((await route(silver,'4k','jpg','registered-fixture')).status,403);
});
test('paid assets still require an entitlement and keep their existing names', async(t) => {
 mockResolver(t);
 assert.equal((await route(paid,'fhd','jpg')).status,401);
 const result=await route(paid,'fhd','jpg','entitlement-fixture');
 assert.equal(result.status,200);
 assert.equal(result.headers.get('content-disposition'),'attachment; filename="' + paid + '-fhd.jpg"');
});

