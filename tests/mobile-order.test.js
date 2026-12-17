import test from 'node:test';
import assert from 'node:assert/strict';
import {newestMobileWallpapers} from '../src/mobile-wallpaper-routes.js';
test('mobile gallery sorts newest created items first, independent of price',()=>{
 const mobile=(id,created_at,price)=>({id,created_at,price,category:'mobile-wallpaper'});
 const rows=[mobile('old','2026-12-01',0),mobile('latest','2026-12-17T19:00:00Z',1),mobile('undated',null,0),mobile('middle','2026-12-16',0),mobile('same','2026-12-17T19:00:00Z',0),{...mobile('desktop','2026-12-18',0),category:'ai'}];
 assert.deepEqual(newestMobileWallpapers(rows).map(p=>p.id),['latest','same','middle','old','undated']);
 assert.equal(rows[0].id,'old');
});
