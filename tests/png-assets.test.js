import test from 'node:test';
import assert from 'node:assert/strict';
import {alphaStats,removeBorderBackground} from '../src/lib/pngAssets.js';
test('rejects opaque and fully invisible images',()=>{
  assert.equal(alphaStats([255,255,255,255]).valid,false);
  assert.equal(alphaStats([0,0,0,0]).valid,false);
});
test('recognizes real alpha and partial transparency',()=>{
  assert.deepEqual(alphaStats([0,0,0,0,10,20,30,255]),{transparent:1,partial:0,opaque:1,valid:true});
  assert.equal(alphaStats([10,20,30,128]).valid,true);
});
test('removes simple connected background without mutating original',()=>{
  const data=new Uint8ClampedArray(36).fill(255);
  data.set([200,0,0,255],16);
  const out=removeBorderBackground(data,3,3,30);
  assert.equal(alphaStats(out).transparent,8);
  assert.equal(out[19],255);
  assert.equal(data[3],255);
});
test('does not erase matching enclosed color',()=>{
  const data=new Uint8ClampedArray(5*5*4).fill(255);
  for(let y=1;y<4;y++)for(let x=1;x<4;x++)if(x!==2||y!==2)data.set([0,0,0,255],(y*5+x)*4);
  const out=removeBorderBackground(data,5,5,0);
  assert.equal(out[(2*5+2)*4+3],255);
});
