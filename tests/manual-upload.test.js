import test from 'node:test';
import assert from 'node:assert/strict';
import {validateUpload,detectedFormat,MAX_UPLOAD_BYTES} from '../src/components/manual-upload.js';
test('validates PNG, JPG and WebP files within size limit',()=>{
 for(const type of ['image/jpeg','image/png','image/webp'])assert.doesNotThrow(()=>validateUpload({type,size:MAX_UPLOAD_BYTES}));
 assert.throws(()=>validateUpload({type:'image/gif',size:100}),/Formato/);
 assert.throws(()=>validateUpload({type:'image/png',size:MAX_UPLOAD_BYTES+1}),/20 MB/);
 assert.throws(()=>validateUpload({type:'image/png',size:0}),/vazio/);
});
test('detects desktop and mobile formats and enforces pixel limit',()=>{
 assert.equal(detectedFormat(3840,2160),'16:9');
 assert.equal(detectedFormat(2160,3840),'9:16');
 assert.equal(detectedFormat(1000,1000),'16:9');
 assert.throws(()=>detectedFormat(10000,10000),/40 megapixels/);
 assert.throws(()=>detectedFormat(0,200),/Resolução/);
});
test('prepares a real SHA-256, detected format and optimized thumbnail; releases bitmap',async()=>{
 const {prepareUpload}=await import('../src/components/manual-upload.js');
 const {createHash}=await import('node:crypto');const oldBitmap=globalThis.createImageBitmap,oldDocument=globalThis.document;
 let closed=false,drawn=false,encoded=false;
 globalThis.createImageBitmap=async()=>({width:2160,height:3840,close(){closed=true}});
 globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>({drawImage(){drawn=true}}),toBlob(cb,type){assert.equal(type,'image/webp');assert.equal(this.width,180);assert.equal(this.height,320);encoded=true;cb(new Blob(['thumb'],{type}))}})};
 try{
  const file=new File(['sample'],'sample.png',{type:'image/png'});
  const result=await prepareUpload(file);
  assert.equal(result.hash,createHash('sha256').update('sample').digest('hex'));
  assert.equal(result.format,'9:16');assert.equal(result.thumbnail.type,'image/webp');
  assert.ok(closed&&drawn&&encoded);
 }finally{globalThis.createImageBitmap=oldBitmap;globalThis.document=oldDocument}
});
