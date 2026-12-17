export const MAX_UPLOADS=30;
export const MAX_UPLOAD_BYTES=20_000_000;
export function validateUpload(file){
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Formato inválido. Use PNG, JPG ou WebP.');
 if(!file.size||file.size>MAX_UPLOAD_BYTES)throw Error('Arquivo vazio ou maior que 20 MB.');
}
export function detectedFormat(width,height){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||width*height>40_000_000)throw Error('Resolução inválida ou superior a 40 megapixels.');
 return height>width?'9:16':'16:9';
}
export async function prepareUpload(file){
 validateUpload(file);
 const bitmap=await createImageBitmap(file);
 try{
  const {width,height}=bitmap,format=detectedFormat(width,height);
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const canvas=document.createElement('canvas'),scale=Math.min(1,320/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  const thumbnail=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.76));
  return {file,hash,width,height,format,thumbnail};
 }finally{bitmap.close()}
}
