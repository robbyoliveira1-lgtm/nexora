// PNG preparation helpers. Validation here is for editor UX, not server authorization.
export function alphaStats(data) {
  if (!data || data.length === 0 || data.length % 4 !== 0) throw new Error('Invalid RGBA data');
  let transparent=0, partial=0, opaque=0;
  for(let i=3;i<data.length;i+=4){
    if(data[i]===0) transparent++;
    else if(data[i]===255) opaque++;
    else partial++;
  }
  return {transparent,partial,opaque,valid:transparent+partial>0 && opaque+partial>0};
}

// Removes only border-connected pixels close to an explicitly sampled background.
// Does not pretend to segment a complex photograph.
export function removeBorderBackground(data,width,height,tolerance=40) {
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data.length!==width*height*4||!Number.isFinite(tolerance)||tolerance<0||tolerance>255) throw new Error('Invalid image or tolerance');
  const n=width*height, out=new Uint8ClampedArray(data), seen=new Uint8Array(n), queue=new Uint32Array(n);
  let head=0,tail=0;
  const rgb=[data[0],data[1],data[2]];
  const add=(p)=>{
    if(seen[p]) return; seen[p]=1;
    const i=p*4;
    if(data[i+3]===0 || Math.max(Math.abs(data[i]-rgb[0]),Math.abs(data[i+1]-rgb[1]),Math.abs(data[i+2]-rgb[2]))<=tolerance) queue[tail++]=p;
  };
  for(let x=0;x<width;x++){add(x);add((height-1)*width+x);}
  for(let y=0;y<height;y++){add(y*width);add(y*width+width-1);}
  while(head<tail){
    const p=queue[head++],x=p%width,y=Math.floor(p/width);
    out[p*4+3]=0;
    if(x>0)add(p-1);if(x<width-1)add(p+1);if(y>0)add(p-width);if(y<height-1)add(p+width);
  }
  return out;
}

export async function preparePng(file,{remove=false,tolerance=40}={}){
  if(!file || !['image/png','image/jpeg','image/webp'].includes(file.type) || file.size>20_000_000) throw new Error('Selecione PNG, JPG ou WebP de até 20 MB.');
  const bitmap=await createImageBitmap(file);
  try{
    const {width,height}=bitmap;
    if(!width||!height||width*height>16_000_000)throw new Error('Imagem acima do limite de 16 megapixels.');
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw new Error('Canvas indisponível.');
    ctx.drawImage(bitmap,0,0);
    const pixels=ctx.getImageData(0,0,width,height);
    if(remove){pixels.data.set(removeBorderBackground(pixels.data,width,height,tolerance));ctx.putImageData(pixels,0,0);}
    const stats=alphaStats(pixels.data);
    const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Falha ao codificar PNG.')),'image/png'));
    const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());
    const hash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    return {blob,stats,width,height,hash};
  }finally{bitmap.close();}
}
