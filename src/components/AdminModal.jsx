import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase.js';
import AIGallery,{galleryRequest,saveGalleryImage,listGalleryImages} from './AIGallery.jsx';
import {X,Image,LayoutDashboard,Upload,Eye,Sparkles,History,FileText} from 'lucide-react';
const apiBase=window.location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
function draftDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('nexora-admin-drafts',1);req.onupgradeneeded=()=>req.result.createObjectStore('drafts');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function draftIO(key,value){const db=await draftDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts',value===undefined?'readonly':'readwrite');const store=tx.objectStore('drafts');const req=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
async function encode(image,w,h,type,quality=.93,center=.5,watermark=false){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;
 ctx.drawImage(image,(image.width-sw)*center,(image.height-sh)/2,sw,sh,0,0,w,h);
 if(watermark){
  ctx.save();
  ctx.translate(w/2,h/2);
  ctx.rotate(-Math.PI/7);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='800 '+Math.round(w*.12)+'px Arial, sans-serif';
  ctx.lineWidth=Math.max(1,w*.002);
  ctx.strokeStyle='rgba(0,0,0,.25)';
  ctx.fillStyle='rgba(255,255,255,.38)';
  ctx.strokeText('NEXORA',0,0);ctx.fillText('NEXORA',0,0);
  ctx.restore();
 }
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed')),type,quality));
}
export default function AdminModal({onClose}){
 const [items,setItems]=useState([]),[id,setId]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[price,setPrice]=useState('10'),[file,setFile]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [previewUrl,setPreviewUrl]=useState(''),[tab,setTab]=useState('new');
 useEffect(()=>{if(!file){setPreviewUrl('');return}const url=URL.createObjectURL(file);setPreviewUrl(url);return ()=>URL.revokeObjectURL(url)},[file]);
 useEffect(()=>{supabase.from('products').select('id,title,description,price_cents,is_published').eq('category','ai').then(({data})=>setItems(data??[]))},[]);
 const [aiStatus,setAiStatus]=useState(''),[history,setHistory]=useState([]);
 const [prompt,setPrompt]=useState(''),[style,setStyle]=useState('Anime'),[ratio,setRatio]=useState('16:9');
 useEffect(()=>{let live=true;(async()=>{try{const {data}=await supabase.auth.getUser();if(!data.user)return;const d=await draftIO(data.user.id);if(live&&d?.file){setFile(d.file);setTitle(d.title);setId(d.id);setDescription(d.description);setPrice(d.price);setPrompt(d.prompt);setStyle(d.style);setRatio(d.ratio);setAiStatus('Imagem recuperada do rascunho local.');setTab('ai')}}catch{}})();return()=>{live=false}},[]);
 function restore(d){setFile(d.file);setTitle(d.title);setId(d.id);setDescription(d.description);setPrice(d.price||'0');setPrompt(d.prompt||'');setStyle(d.style||'Anime');setRatio(d.ratio||'16:9');setTab('ai');setAiStatus('Imagem recuperada.');setMessage('')}
 async function accountId(){const {data}=await supabase.auth.getUser();if(!data.user)throw Error('Entre novamente.');return data.user.id}
 async function localHistory(uid){const h=await draftIO(uid+':history');const d=await draftIO(uid);const list=Array.isArray(h)?h:[];return d?.file&&!list.some(x=>x.id===d.id)?[d,...list]:list}
 async function loadGallery(){
  setMessage('Carregando galeria…');
  const uid=await accountId();let local=[];let remote=[];let remoteOK=false;
  try{local=await localHistory(uid)}catch{}
  try{remote=await listGalleryImages();remoteOK=true}catch(e){setMessage('Nuvem indisponível. Exibindo cópias locais: '+e.message)}
  const merged=new Map(remote.map(d=>[d.id,d]));
  for(const d of local){if(!merged.has(d.id)&&(!remoteOK||!d.remote))merged.set(d.id,d)}
  setHistory([...merged.values()]);
  if(remoteOK)setMessage('Galeria atualizada.');
 }
 async function openHistory(){setTab('history');setBusy(true);try{await loadGallery()}catch(e){setMessage(e.message)}finally{setBusy(false)}}
 async function syncGallery(d){await saveGalleryImage(d);const uid=await accountId();try{const h=await localHistory(uid);await draftIO(uid+':history',h.map(x=>x.id===d.id?{...x,remote:true}:x));const current=await draftIO(uid);if(current?.id===d.id)await draftIO(uid,{...current,remote:true})}catch{};await loadGallery()}
 async function removeGallery(ids){
  const uid=await accountId();
  const cloudIds=history.filter(d=>ids.includes(d.id)&&d.remote).map(d=>d.id);
  for(let i=0;i<cloudIds.length;i+=100)await galleryRequest('delete',{body:{ids:cloudIds.slice(i,i+100)}});
  try{const h=await localHistory(uid);await draftIO(uid+':history',h.filter(d=>!ids.includes(d.id)));const current=await draftIO(uid);if(current&&ids.includes(current.id))await draftIO(uid,null)}catch(e){await loadGallery();throw Error('Não foi possível excluir as cópias locais: '+e.message)}
  if(ids.includes(id)){setFile(null);setId('');setTitle('');setDescription('');setAiStatus('')}
  await loadGallery();setMessage('Imagens removidas da galeria. Publicações da loja preservadas.');
 }
 async function openAI(){choose('');setPrice('0');setTab('ai');setAiStatus('');setMessage('');try{const {data}=await supabase.auth.getUser();if(data.user){const d=await draftIO(data.user.id);if(d?.file)restore(d)}}catch(e){setAiStatus('Não foi possível recuperar o rascunho.')} }
 async function generate(autoPublish=false){
  setBusy(true);setAiStatus('Gerando imagem com IA…');setMessage('Gerando imagem com IA…');
  try{
   const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
   const full=prompt.trim()+', '+style+' style, wallpaper composition for '+ratio+', no text, no watermark';
   const res=await fetch(apiBase+'/api/admin/generate-image',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({prompt:full})});
   if(!res.ok){let e;try{e=await res.json()}catch{}throw Error((e?.error??'Servidor não retornou uma resposta válida')+' (HTTP '+res.status+')');}
   const blob=await res.blob();if(blob.type!=='image/jpeg')throw Error('Imagem inválida');
   const dimensions={'16:9':[1280,720],'9:16':[720,1280],'3:4':[768,1024],'1:1':[1024,1024]};
   const bitmap=await createImageBitmap(blob);let cropped;
   try{cropped=await encode(bitmap,...dimensions[ratio],'image/jpeg',.96)}finally{bitmap.close()}
   const generated=new File([cropped],'nexora-ai-'+Date.now()+'.jpg',{type:'image/jpeg'});setFile(generated);
   const autoTitle=prompt.trim().slice(0,100)+' — Wallpaper';const autoId=((autoTitle.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'wallpaper')+'-'+crypto.randomUUID().slice(0,8));const autoDescription=style+' wallpaper inspired by '+prompt.trim();setTitle(autoTitle);setId(autoId);setDescription(autoDescription);
   const entry={file:generated,title:autoTitle,id:autoId,description:autoDescription,price:autoPublish?'0':price,prompt,style,ratio,createdAt:new Date().toISOString()};
   let saved=false,cloudSaved=false;const uid=data.session.user.id;
   try{const old=await localHistory(uid);await draftIO(uid,entry);saved=true;await draftIO(uid+':history',[entry,...old.filter(d=>d.id!==entry.id)])}catch{}
   try{await saveGalleryImage(entry);cloudSaved=true;try{const old=await localHistory(uid);await draftIO(uid,{...entry,remote:true});await draftIO(uid+':history',[{...entry,remote:true},...old.filter(d=>d.id!==entry.id)])}catch{}}catch(e){console.warn('Cloud gallery unavailable',e.message)}
   setAiStatus(cloudSaved?'Imagem salva na Galeria IA, na nuvem.':saved?'Imagem guardada neste navegador; nuvem indisponível.':'Imagem gerada; falha ao guardar a cópia. Baixe antes de fechar.');setMessage('Imagem gerada. Confira a prévia e salve ou publique quando estiver pronta.');if(autoPublish){setPrice('0');const ok=await save(true,{id:autoId,title:autoTitle,description:autoDescription,file:generated,price:'0'});setAiStatus(ok?'Imagem publicada.':'Erro: publicação não concluída. Confira os detalhes na seção Publicar.');}
  }catch(e){setAiStatus('Erro: '+(e.message??'Falha na geração'));setMessage(e.message??'Falha na geração')}finally{setBusy(false)}
 }
 const choose=value=>{const p=items.find(x=>x.id===value);setFile(null);setId(value);setTitle(p?.title??'');setDescription(p?.description??'');setPrice(String((p?.price_cents??1000)/100));};
 async function save(publish,values){return saveValues(publish,values??{id,title,description,file,price})}
 async function saveValues(publish,{id,title,description,file,price}){
 setBusy(true);setMessage('Preparando imagem…');
 let image;
 try{
 if(!/^[a-z0-9-]{2,80}$/.test(id)||!title.trim()||!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20000000||price===''||!Number.isFinite(Number(price))||Number(price)<0)throw Error('Preencha os dados e selecione uma imagem PNG, JPG ou WebP de até 20 MB.');
 const cents=Math.round(Number(price)*100);
 if(cents>0&&cents<50)throw Error('O preço mínimo para venda é US$ 0,50.');
 image=await createImageBitmap(file);
 if(image.width*image.height>40000000)throw Error('A imagem excede 40 megapixels.');
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
 const rpc=async(name,args)=>{const {error}=await supabase.rpc(name,args);if(error)throw Error(error.message)};
 await rpc('admin_save_wallpaper',{p_id:id,p_title:title,p_description:description,p_price:cents});
 const upload=async(size,format,ext,body)=>{setMessage('Enviando '+size+' '+format+'…');const params=new URLSearchParams({product:id,size,format,ext});const r=await fetch(apiBase+'/api/admin/upload?'+params,{method:'POST',headers:{Authorization:'Bearer '+token},body});const result=await r.json();if(!r.ok)throw Error(result.error??'Falha no envio');return result};
 const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type];
 await upload('original','original',ext,file);
 await upload('hd','jpg','jpg',await encode(image,1280,720,'image/jpeg',.93));
 if(cents>0){
  for(const [size,w,h] of [['4k',3840,2160],['fhd',1920,1080],['mobile',1080,1920]]){
   for(const [format,mime] of [['png','image/png'],['jpg','image/jpeg']])await upload(size,format,format,await encode(image,w,h,mime,.93));
  }
 }
 const preview=await upload('preview','jpg','jpg',await encode(image,800,450,'image/jpeg',.65,.5,cents>0));
 if(publish)await rpc('admin_publish_wallpaper',{p_id:id,p_cover:preview.url});setItems(old=>[...old.filter(p=>p.id!==id),{id,title,description,price_cents:cents,is_published:publish}]);
 setMessage(publish?(cents===0?'Wallpaper HD gratuito publicado, sem marca-d’água.':'Wallpaper pago publicado. Atualize o catálogo.'):(cents===0?'Rascunho salvo com JPG HD.':'Rascunho pago salvo com todas as versões.'));return true;
 }catch(e){setMessage('Erro ao salvar/publicar: '+(e.message??'Falha no envio.'));return false}finally{image?.close();setBusy(false)}
 }
 return <div className="nx-admin" role="dialog" aria-modal="true" aria-label="Painel de publicação">
 <style>{`
 .nx-admin{--bg:#080b09;--panel:#111914;--field:#0b110e;--line:#294336;--ink:#effaf2;--muted:#a5b9aa;--accent:#29df78;position:fixed;inset:0;z-index:99999;background:var(--bg);color:var(--ink);overflow:auto;font:15px system-ui,sans-serif;text-align:left}
 .nx-admin.nx-light{--bg:#edf5ef;--panel:#fff;--field:#f5faf6;--line:#b8d5c1;--ink:#102a19;--muted:#456653;--accent:#087a3c}
 .nx-admin *{box-sizing:border-box}.nx-admin button{cursor:pointer;font:inherit;color:var(--ink);border:1px solid var(--line);border-radius:9px;background:var(--field);padding:11px 15px;display:inline-flex;align-items:center;justify-content:center;gap:8px}.nx-admin button:disabled{opacity:.45;cursor:not-allowed}.nx-admin button:focus-visible,.nx-admin input:focus-visible,.nx-admin textarea:focus-visible,.nx-admin select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
 .nx-admin .nx-top{display:flex;align-items:center;gap:16px;justify-content:space-between;padding:16px 24px;background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:2}.nx-admin .nx-brand{font-size:21px;font-weight:800;color:var(--accent);letter-spacing:2px}.nx-admin .nx-layout{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:calc(100vh - 72px)}.nx-admin .nx-nav{padding:24px 14px;border-right:1px solid var(--line);background:var(--panel);display:flex;flex-direction:column;gap:10px}.nx-admin .nx-nav button{justify-content:flex-start;width:100%}.nx-admin .nx-nav .active{background:#145332;color:#fff;border-color:#238b50}.nx-admin .nx-main{padding:26px;max-width:1500px;width:100%;margin:auto;align-self:start}.nx-admin h1{font-size:27px;margin:0 0 8px;color:var(--ink)}.nx-admin h2{font-size:17px;margin:0 0 16px;color:var(--ink)}.nx-admin p{color:var(--muted);margin:8px 0 18px;line-height:1.5}.nx-admin .nx-grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}.nx-admin .nx-box{padding:20px;border:1px solid var(--line);background:var(--panel);border-radius:14px;margin-bottom:18px}.nx-admin label{display:grid;gap:8px;margin-bottom:16px;color:var(--ink);font-weight:600}.nx-admin input,.nx-admin select,.nx-admin textarea{width:100%;min-width:0;background:var(--field);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:12px;font:inherit}.nx-admin textarea{min-height:180px;resize:vertical}.nx-admin .nx-primary{background:linear-gradient(120deg,#15803d,#0b5e36);color:white;border-color:#22a45b;font-weight:700;width:100%;margin-top:10px}.nx-admin .nx-drop{border:2px dashed var(--line);border-radius:12px;padding:24px;text-align:center;display:grid;justify-items:center;gap:12px;color:var(--accent)}.nx-admin .nx-preview{width:100%;max-height:320px;object-fit:contain;border-radius:10px;margin-top:16px}.nx-admin .nx-item{width:100%;justify-content:space-between;margin:5px 0;text-align:left}.nx-admin .nx-small{font-size:13px;color:var(--muted)}.nx-admin .nx-actions{display:flex;gap:8px;flex-wrap:wrap}.nx-admin .nx-actions button{flex:1}.nx-admin .nx-status{overflow-wrap:anywhere}.nx-admin .nx-info{border-top:1px solid var(--line);padding-top:12px}.nx-admin .nx-toolbar{display:flex;gap:8px;align-items:center}.nx-admin .nx-count{font-size:12px;text-align:right;color:var(--muted)}
 @media(max-width:900px){.nx-admin .nx-layout{grid-template-columns:1fr}.nx-admin .nx-nav{flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid var(--line);padding:12px}.nx-admin .nx-nav button{width:auto}.nx-admin .nx-grid{grid-template-columns:1fr}.nx-admin .nx-main{padding:16px}.nx-admin .nx-top{padding:12px}.nx-admin .nx-brand{font-size:17px}}
 `}</style>
 <header className="nx-top"><div className="nx-brand">NEXORA <span className="nx-small">ADMIN</span></div><div className="nx-toolbar"><button onClick={onClose} disabled={busy} aria-label="Fechar painel"><X size={20}/></button></div></header>
 <div className="nx-layout"><nav className="nx-nav"><div className="nx-small">PUBLICAÇÃO</div><button className={tab==='list'?'active':''} disabled={busy} onClick={()=>setTab('list')}><LayoutDashboard size={18}/> Todos os wallpapers</button><button className={tab==='new'?'active':''} disabled={busy} onClick={()=>{choose('');setTab('new')}}><Image size={18}/> Adicionar novo</button><div className="nx-small" style={{marginTop:12}}>INTELIGÊNCIA ARTIFICIAL</div><button className={tab==='ai'?'active':''} disabled={busy} onClick={()=>{if(tab!=='ai')openAI()}}><Sparkles size={18}/> Gerador de imagens</button><button className={tab==='history'?'active':''} disabled={busy} onClick={openHistory}><History size={18}/> Galeria IA</button><button className={tab==='drafts'?'active':''} disabled={busy} onClick={()=>setTab('drafts')}><FileText size={18}/> Rascunhos</button><button disabled={busy} onClick={onClose}>Voltar à loja</button></nav>
 <main className="nx-main">{tab==='history'?<AIGallery entries={history} items={items} busy={busy} message={message} onRestore={restore} onRemove={removeGallery} onSync={syncGallery} onRefresh={loadGallery}/>:tab==='list'||tab==='drafts'?<><h1>{tab==='drafts'?'Rascunhos':'Todos os papéis de parede'}</h1><p>Selecione um item para editar.</p><section className="nx-box">{items.filter(p=>tab!=='drafts'||!p.is_published).length?items.filter(p=>tab!=='drafts'||!p.is_published).map(p=><button className="nx-item" key={p.id} onClick={()=>{choose(p.id);setTab('new')}}>{p.title}<span className="nx-small">{p.is_published?'Publicado':'Rascunho'}</span></button>):<p>Nenhum item encontrado.</p>}</section></>:<><h1>{tab==='ai'?'Gerador de imagens':items.some(p=>p.id===id)?'Editar papel de parede':'Adicionar novo papel de parede'}</h1><p>Gerencie suas publicações e imagens em um só lugar.</p><div className="nx-grid"><div>{tab==='ai'&&(<section className="nx-box"><h2>✦ Nexora AI Studio</h2><p>Gere uma imagem privada e use diretamente neste editor. O formato escolhido aplica recorte à imagem gerada.</p><label>Prompt<textarea maxLength={1800} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={busy} placeholder="Describe your wallpaper..."/></label><label>Estilo<select value={style} onChange={e=>setStyle(e.target.value)} disabled={busy}>{['Anime','Realistic','3D','Cyberpunk','Fantasy','Landscape'].map(s=><option key={s}>{s}</option>)}</select></label><label>Formato da imagem<select value={ratio} onChange={e=>setRatio(e.target.value)} disabled={busy}>{['16:9','9:16','3:4','1:1'].map(s=><option key={s}>{s}</option>)}</select></label><button className="nx-primary" disabled={busy||!prompt.trim()} type="button" onClick={()=>generate(false)}>{busy?'Processando…':'✦ Gerar imagem'}</button><button className="nx-primary" type="button" disabled={busy||!prompt.trim()} onClick={()=>generate(true)}>Gerar e publicar gratuitamente</button><p role="status" aria-live="polite" style={{overflowWrap:'anywhere',color:aiStatus.startsWith('Erro:')?'#ff8a80':'var(--accent)'}}>{aiStatus}</p><p className="nx-small">As versões publicadas seguem os formatos do editor atual. Gerar imagem apenas guarda uma cópia. Gerar e publicar cria uma postagem gratuita.</p></section>)}<section className="nx-box"><label>Título<input value={title} onChange={e=>{setTitle(e.target.value);if(!items.some(p=>p.id===id))setId(e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80))}} disabled={busy} placeholder="Neon City – 4K Wallpaper"/></label><label>Identificador (slug)<input value={id} onChange={e=>setId(e.target.value)} disabled={busy} placeholder="neon-city"/></label><label>Descrição<textarea value={description} onChange={e=>setDescription(e.target.value)} disabled={busy} placeholder="Escreva a descrição em inglês para a loja..."/></label><div className="nx-count">{description.length} caracteres</div></section><section className="nx-box"><h2>Imagem principal</h2>{tab!=='ai'&&<div className="nx-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!busy&&e.dataTransfer.files[0])setFile(e.dataTransfer.files[0])}}><Upload size={32}/><strong>Arraste e solte sua imagem</strong><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>setFile(e.target.files[0]??null)} disabled={busy}/><span className="nx-small">PNG, JPG ou WebP · até 20 MB</span>{file&&<span>{file.name}</span>}</div>}{previewUrl&&<img className="nx-preview" src={previewUrl} alt="Pré-visualização da imagem selecionada"/>}{tab==='ai'&&previewUrl&&<a href={previewUrl} download={file?.name}>Baixar imagem</a>}</section></div><aside><section className="nx-box"><h2>Publicar</h2><p>Status: {items.find(p=>p.id===id)?.is_published?'Publicado':'Rascunho'}</p><div className="nx-actions"><button disabled={busy} onClick={()=>save(false)}>Salvar rascunho</button><button disabled={!previewUrl||busy} onClick={()=>{window.open(previewUrl,'_blank','noopener,noreferrer')}}><Eye size={17}/> Visualizar</button></div><button className="nx-primary" disabled={busy||!file||price===''||Number(price)!==0} onClick={()=>save(true)}>{busy?'Processando…':'Publicar wallpaper gratuito'}</button><button className="nx-primary" disabled={busy||!file||!Number.isFinite(Number(price))||Number(price)<0.5} onClick={()=>save(true)}>{busy?'Processando…':'Publicar produto pago'}</button><p className="nx-status" role="status">{message}</p></section><section className="nx-box"><h2>Preço</h2><label>Valor em USD<input type="number" min="0" step=".01" value={price} onChange={e=>setPrice(e.target.value)} disabled={busy}/></label><p>Use 0 para HD gratuito sem marca-d’água ou a partir de US$ 0,50 para venda.</p></section><section className="nx-box"><h2>Versões automáticas</h2><p>{Number(price)===0?'HD · 1280 × 720 · JPG':'HD JPG, 4K, Full HD e celular · PNG e JPG (resoluções ampliadas quando necessário)'}</p><div className="nx-info nx-small">O arquivo original é preservado. A versão para celular utiliza recorte central.</div></section></aside></div></>}</main></div></div>
}
