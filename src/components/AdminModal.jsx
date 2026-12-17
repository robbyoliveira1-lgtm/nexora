import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase.js';
import SiteStatistics from './SiteStatistics.jsx';
import ManualUpload from './ManualUpload.jsx';
import {prepareUpload,MAX_UPLOADS} from './manual-upload.js';
import AIGallery,{galleryRequest,saveGalleryImage,listGalleryImages} from './AIGallery.jsx';
import {X,Image,LayoutDashboard,Upload,Eye,Sparkles,History,FileText,BarChart3,Moon,Sun} from 'lucide-react';
const apiBase=window.location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
function draftDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open('nexora-admin-drafts',1);req.onupgradeneeded=()=>req.result.createObjectStore('drafts');req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
async function draftIO(key,value){const db=await draftDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('drafts',value===undefined?'readonly':'readwrite');const store=tx.objectStore('drafts');const req=value===undefined?store.get(key):value===null?store.delete(key):store.put(value,key);tx.oncomplete=()=>resolve(req.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error)})}finally{db.close()}}
async function encode(image,w,h,type,quality=.93,center=.5,watermark=false){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');const scale=Math.max(w/image.width,h/image.height),sw=w/scale,sh=h/scale;
 ctx.drawImage(image,(image.width-sw)*center,(image.height-sh)/2,sw,sh,0,0,w,h);
 if(watermark){
  // Repeat the established NEXORA wordmark diagonally across the public preview.
  const unit=Math.min(w,h);
  const fontSize=Math.round(unit*.061),stepX=unit*.40,stepY=unit*.225;
  ctx.save();
  ctx.translate(w/2,h/2);ctx.rotate(-Math.PI/5.5);
  ctx.font='700 '+fontSize+'px Arial, sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.lineWidth=Math.max(1,fontSize*.055);
  ctx.strokeStyle='rgba(40,30,35,.55)';ctx.fillStyle='rgba(255,255,255,.49)';
  const letters=[...'NEXORA'];const spacing=fontSize*.27;
  const widths=letters.map(letter=>ctx.measureText(letter).width);
  const total=widths.reduce((a,b)=>a+b,0)+spacing*(letters.length-1);
  const extent=Math.hypot(w,h);
  for(let row=-Math.ceil(extent/stepY);row<=Math.ceil(extent/stepY);row++){
   for(let col=-Math.ceil(extent/stepX);col<=Math.ceil(extent/stepX);col++){
    let x=col*stepX+(row%2)*stepX*.5-total/2;
    const y=row*stepY;
    letters.forEach((letter,i)=>{const center=x+widths[i]/2;ctx.strokeText(letter,center,y);ctx.fillText(letter,center,y);x+=widths[i]+spacing});
   }
  }
  ctx.restore();
 }
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Image conversion failed')),type,quality));
}
export default function AdminModal({onClose}){
 const [items,setItems]=useState([]),[id,setId]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[price,setPrice]=useState('10'),[file,setFile]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const [previewUrl,setPreviewUrl]=useState(''),[tab,setTab]=useState('new');
 const [darkAdmin,setDarkAdmin]=useState(()=>localStorage.getItem('nexora-admin-theme')==='dark');
 useEffect(()=>{localStorage.setItem('nexora-admin-theme',darkAdmin?'dark':'light')},[darkAdmin]);
 const [tags,setTags]=useState(''),[metaStatus,setMetaStatus]=useState('');
 const tagGroups={'Geral':['wallpaper','digital art','desktop','mobile','minimalist','aesthetic'],'Carros':['sports car','supercar','luxury car','automotive','racing','car wallpaper'],'Anime':['anime','manga','anime girl','fantasy','cherry blossoms','lo-fi'],'Natureza':['landscape','tropical beach','ocean','palm trees','mountains','forest','sunset','summer'],'Estilos':['cyberpunk','neon','realistic','3D','cinematic','dark','abstract']};
 const [tagGroup,setTagGroup]=useState('Geral');
 const [seo,setSeo]=useState('');
 const [postFormat,setPostFormat]=useState('16:9');
 const [uploads,setUploads]=useState([]),[uploadStatus,setUploadStatus]=useState(''),[uploadLoading,setUploadLoading]=useState(false);
 const seoTopics=[...new Set([title.replace(/\b(?:digital wallpaper|wallpaper|4k|hd)\b/gi,'').trim(),...tags.split(',').map(t=>t.trim()).filter(t=>t&&!/^(wallpaper|digital art|desktop|mobile|hd|4k)$/i.test(t))])].filter(Boolean).slice(0,5);
 const seoSuggestions=[...new Set(seoTopics.flatMap(t=>[t+' wallpaper for desktop',t+' desktop background',t+' wallpaper for mobile',...(Number(price)===0?['free '+t+' wallpaper']:[])]))].slice(0,16);
 function addSeo(s){setSeo(old=>[...new Set([...old.split(',').map(v=>v.trim()).filter(Boolean),s])].join(', '))}
 function applySeo(){const selected=seo.split(',').map(v=>v.trim()).filter(Boolean);if(!selected.length)return;const phrase=selected[0];setTitle(phrase.charAt(0).toUpperCase()+phrase.slice(1));setDescription(old=>{const clean=old.trim();return clean.toLowerCase().includes(phrase.toLowerCase())?clean:clean+(clean?' ':'')+'Discover this '+phrase+'.'});}

 const chosenTags=tags.split(',').map(t=>t.trim().toLowerCase()).filter(Boolean);
 function toggleTag(tag){setTags(old=>{const list=old.split(',').map(t=>t.trim()).filter(Boolean);return (list.some(t=>t.toLowerCase()===tag.toLowerCase())?list.filter(t=>t.toLowerCase()!==tag.toLowerCase()):[...list,tag]).join(', ')})}
 const suggestedTags=[...new Set([...((/car|automotive|supercar|ferrari|lamborghini/i.test(title+' '+description))?tagGroups.Carros:[]),...((/beach|tropical|ocean|coast/i.test(title+' '+description))?tagGroups.Natureza:[]),...((/anime|manga/i.test(title+' '+description))?tagGroups.Anime:[]),...tagGroups[tagGroup]])];

 const [postQuery,setPostQuery]=useState(''),[postFilter,setPostFilter]=useState('all'),[postSelection,setPostSelection]=useState([]),[viewPost,setViewPost]=useState(null),[editPost,setEditPost]=useState(null);
 useEffect(()=>{if(!file){setPreviewUrl('');return}const url=URL.createObjectURL(file);setPreviewUrl(url);return ()=>URL.revokeObjectURL(url)},[file]);
 async function refreshPosts(){const {data,error}=await supabase.from('products').select('id,title,description,price_cents,is_published,cover_image_url,created_at').in('category',['ai','mobile-wallpaper']).is('deleted_at',null).order('created_at',{ascending:false});if(error)throw error;setItems(data??[])}
 useEffect(()=>{refreshPosts().catch(e=>setMessage(e.message))},[]);
 const visiblePosts=items.filter(p=>(tab!=='drafts'||!p.is_published)&&(postFilter==='all'||(postFilter==='free'&&p.price_cents===0)||(postFilter==='paid'&&p.price_cents>0)||(postFilter==='published'&&p.is_published)||(postFilter==='hidden'&&!p.is_published))&&[p.title,p.id,p.description].join(' ').toLowerCase().includes(postQuery.toLowerCase()));
 function coverUrl(p){if(!p.cover_image_url)return '';try{const u=new URL(p.cover_image_url,apiBase||window.location.origin);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}}
 async function archivePosts(ids){if(!ids.length||!window.confirm('Retirar '+ids.length+' publicação(ões) da loja? Os arquivos e os downloads dos compradores serão preservados.'))return;setBusy(true);setMessage('');try{let count=0;for(let i=0;i<ids.length;i+=100){const {data,error}=await supabase.rpc('admin_archive_wallpapers',{p_ids:ids.slice(i,i+100)});if(error)throw error;count+=Number(data)||0}await refreshPosts();setPostSelection([]);setMessage(count+' publicação(ões) arquivada(s). Arquivos preservados.')}catch(e){setMessage('Erro: '+e.message);try{await refreshPosts()}catch{}}finally{setBusy(false)}}
 async function removePosts(ids){if(!ids.length||!window.confirm('Excluir definitivamente '+ids.length+' publicação(ões) do catálogo e do painel? Não será possível republicar o mesmo registro. Arquivos e direitos de clientes serão preservados.'))return;setBusy(true);setMessage('');try{let count=0;for(let i=0;i<ids.length;i+=100){const {data,error}=await supabase.rpc('admin_remove_wallpapers',{p_ids:ids.slice(i,i+100)});if(error)throw error;count+=Number(data)||0}await refreshPosts();setPostSelection([]);setViewPost(null);setEditPost(null);window.dispatchEvent(new Event('nexora-catalog-changed'));setMessage(count+' publicação(ões) excluída(s) definitivamente do catálogo.')}catch(e){setMessage('Erro: '+e.message);try{await refreshPosts()}catch{}}finally{setBusy(false)}}
 async function savePostText(){if(!editPost)return;setBusy(true);try{const {error}=await supabase.rpc('admin_edit_wallpaper_text',{p_id:editPost.id,p_title:editPost.title,p_description:editPost.description});if(error)throw error;await refreshPosts();setEditPost(null);setMessage('Título e descrição atualizados.')}catch(e){setMessage('Erro: '+e.message)}finally{setBusy(false)}}
 async function republishPost(p){if(!p.cover_image_url)return;setBusy(true);try{const {error}=await supabase.rpc('admin_publish_wallpaper',{p_id:p.id,p_cover:p.cover_image_url});if(error)throw error;await refreshPosts();setMessage('Wallpaper publicado novamente.')}catch(e){setMessage('Erro: '+e.message)}finally{setBusy(false)}}

 const [aiStatus,setAiStatus]=useState(''),[history,setHistory]=useState([]);
 const [prompt,setPrompt]=useState(''),[style,setStyle]=useState('Anime'),[ratio,setRatio]=useState('16:9');

 function restore(d,alreadyCleared=false){if(!alreadyCleared&&!discardManual())return;setFile(d.file);setTitle(d.title);setId(d.id);setDescription(d.description);setPrice(d.price||'0');setPrompt(d.prompt||'');setStyle(d.style||'Anime');setRatio(d.ratio||'16:9');setTab('ai');setAiStatus('Imagem recuperada.');setMessage('')}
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
 async function openAI(){if(!discardManual())return;choose('');setPrice('0');setTab('ai');setAiStatus('');setMessage('');try{const {data}=await supabase.auth.getUser();if(data.user){const d=await draftIO(data.user.id);if(d?.file)restore(d,true)}}catch(e){setAiStatus('Não foi possível recuperar o rascunho.')} }
 async function generate(autoPublish=false){
  const targetRatio=ratio;
  setBusy(true);setAiStatus('Gerando imagem com IA…');setMessage('Gerando imagem com IA…');
  try{
   const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
   const full=prompt.trim()+', '+style+' style, wallpaper composition for '+targetRatio+', no text, no watermark';
   const res=await fetch(apiBase+'/api/admin/generate-image',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({prompt:full})});
   if(!res.ok){let e;try{e=await res.json()}catch{}throw Error((e?.error??'Servidor não retornou uma resposta válida')+' (HTTP '+res.status+')');}
   const blob=await res.blob();if(blob.type!=='image/jpeg')throw Error('Imagem inválida');
   const dimensions={'16:9':[1280,720],'9:16':[720,1280],'3:4':[768,1024],'1:1':[1024,1024]};
   const bitmap=await createImageBitmap(blob);let cropped;
   try{cropped=await encode(bitmap,...dimensions[targetRatio],'image/jpeg',.96)}finally{bitmap.close()}
   const generated=new File([cropped],'nexora-ai-'+Date.now()+'.jpg',{type:'image/jpeg'});setFile(generated);
   const autoTitle=prompt.trim().slice(0,100)+' — Wallpaper';const autoId=((autoTitle.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'wallpaper')+'-'+crypto.randomUUID().slice(0,8));const autoDescription=style+' wallpaper inspired by '+prompt.trim();setTitle(autoTitle);setId(autoId);setSeo('');setDescription(autoDescription);setTags([style.toLowerCase(),'wallpaper',...prompt.toLowerCase().split(/[^a-z0-9]+/).filter(x=>x.length>4).slice(0,6)].join(', '));
   const entry={file:generated,title:autoTitle,id:autoId,description:autoDescription,price:autoPublish?'0':price,prompt,style,ratio:targetRatio,createdAt:new Date().toISOString()};
   let saved=false,cloudSaved=false;const uid=data.session.user.id;
   try{const old=await localHistory(uid);await draftIO(uid,entry);saved=true;await draftIO(uid+':history',[entry,...old.filter(d=>d.id!==entry.id)])}catch{}
   try{await saveGalleryImage(entry);cloudSaved=true;try{const old=await localHistory(uid);await draftIO(uid,{...entry,remote:true});await draftIO(uid+':history',[{...entry,remote:true},...old.filter(d=>d.id!==entry.id)])}catch{}}catch(e){console.warn('Cloud gallery unavailable',e.message)}
   setAiStatus(cloudSaved?'Imagem salva na Galeria IA, na nuvem.':saved?'Imagem guardada neste navegador; nuvem indisponível.':'Imagem gerada; falha ao guardar a cópia. Baixe antes de fechar.');setMessage('Imagem gerada. Confira a prévia e salve ou publique quando estiver pronta.');if(autoPublish==='club'){const ok=await publishClub(generated,autoTitle,autoId);setAiStatus(ok?'Publicado no Nexora Club.':'Erro: publicação no Club não concluída. Confira os detalhes na seção Publicar.');}else if(autoPublish){setPrice('0');const ok=await save(true,{id:autoId,title:autoTitle,description:autoDescription,file:generated,price:'0'});setAiStatus(ok?'Imagem publicada.':'Erro: publicação não concluída. Confira os detalhes na seção Publicar.');}
  }catch(e){setAiStatus('Erro: '+(e.message??'Falha na geração'));setMessage(e.message??'Falha na geração')}finally{setBusy(false)}
 }
 const [visualAction,setVisualAction]=useState(''),[visualStatus,setVisualStatus]=useState(''),[descriptionMode,setDescriptionMode]=useState('replace');
 async function requestVisualMetadata(source){
  let bitmap;
  try{
   bitmap=await createImageBitmap(source);
   if(bitmap.width*bitmap.height>40000000)throw Error('Imagem excede 40 megapixels.');
   const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
   const small=await encode(bitmap,Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)),'image/jpeg',.8);
   const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
   const res=await fetch(apiBase+'/api/admin/describe-image',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'image/jpeg'},body:small,signal:AbortSignal.timeout(60000)});
   if(!res.ok){const e=await res.json().catch(()=>null);throw Error((e?.error||'Análise indisponível')+' (HTTP '+res.status+')')}
   const m=await res.json();if(typeof m.description!=='string'||!m.description.trim())throw Error('Descrição inválida');return {...m,portrait:bitmap.height>bitmap.width};
  }finally{bitmap?.close()}
 }
 async function generateVisualField(kind){
  if(!file||busy)return;
  if(kind==='all'&&(title.trim()||description.trim()||tags.trim()||seo.trim())&&!window.confirm('Preencher título, descrição, tags e SEO com IA? Os dados atuais serão substituídos.'))return;
  if(kind==='description'&&descriptionMode==='replace'&&description.trim()&&!window.confirm('Substituir a descrição atual pela descrição da IA?'))return;
  setBusy(true);setVisualAction(kind);setVisualStatus('Analisando a imagem com Llama Vision…');
  try{
   const m=await requestVisualMetadata(file);
   const list=Array.isArray(m.tags)?m.tags.filter(t=>typeof t==='string').map(t=>t.trim()).filter(Boolean):[];
   const merge=(old,extra)=>[...new Map([...old.split(',').map(t=>t.trim()),...extra].filter(Boolean).map(t=>[t.toLowerCase(),t])).values()].join(', ');
   if(kind==='all'){
    const newTitle=typeof m.title==='string'?m.title.trim():'';
    if(!newTitle||!list.length)throw Error('A IA retornou dados incompletos.');
    const theme=['Anime','Cars','Landscape','Other'].includes(m.theme)?m.theme:'Other';
    const newSlug=(newTitle.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'wallpaper')+'-'+crypto.randomUUID().slice(0,8);
    const topics=[...new Set([newTitle,...list].map(t=>t.replace(/\b(?:wallpaper|4k|hd|desktop|mobile)\b/gi,'').replace(/\s+/g,' ').trim()).filter(t=>t&&!/^(digital art|background)$/i.test(t)))].slice(0,5);
    const keywords=merge('',topics.flatMap(t=>[t.toLowerCase()+' wallpaper',t.toLowerCase()+(m.portrait?' wallpaper for mobile':' wallpaper for desktop')]));
    if(!keywords)throw Error('Não foi possível criar palavras-chave SEO.');
    setTitle(newTitle);if(!items.some(p=>p.id===id))setId(newSlug);setDescription('['+theme+'] '+m.description.trim());setTags(merge('',list));setSeo(keywords);
   }
   else if(kind==='description'){const next=m.description.trim();setDescription(old=>descriptionMode==='append'&&old.trim()?old.trim()+'\n\n'+next:next)}
   else if(kind==='tags'){if(!list.length)throw Error('A IA não retornou tags.');setTags(old=>merge(old,list))}
   else{const topics=[String(m.title||'').replace(/\b(?:wallpaper|4k|hd)\b/gi,'').trim(),...list.filter(t=>!/^(wallpaper|digital art|desktop|mobile|hd|4k)$/i.test(t))].filter(Boolean).slice(0,4);if(!topics.length)throw Error('A IA não identificou temas.');const portrait=m.portrait;setSeo(old=>merge(old,topics.flatMap(t=>[t+' wallpaper',t+(portrait?' wallpaper for mobile':' wallpaper for desktop')])));}
   setVisualStatus(kind==='all'?'Título, descrição, tags e SEO preenchidos. Revise antes de publicar.':'Concluído. Revise o campo antes de publicar.');
  }catch(e){setVisualStatus('Erro na análise visual: '+e.message+' — os dados atuais foram preservados.')}
  finally{setVisualAction('');setBusy(false)}
 }
 function captureManual(){return {id,title,description,tags,seo,price,postFormat,metaStatus,visualStatus}}
 function activateManual(entry){
  const d=entry?.draft;
  setFile(entry?.file||null);setTitle(d?.title||'');setId(d?.id||'');setDescription(d?.description||'');setTags(d?.tags||'');setSeo(d?.seo||'');
  setPrice(d?.price??'0');setPostFormat(d?.postFormat||entry?.format||'16:9');setVisualStatus(d?.visualStatus||'');
  setMetaStatus(d?.metaStatus||(entry?'Imagem pronta. Preencha com IA ou revise manualmente.':''));
 }
 function switchManual(entry){
  if(busy||file===entry.file)return;
  setUploads(old=>old.map(x=>x.file===file?{...x,draft:captureManual()}:x));
  activateManual(entry);setMessage('');
 }
 async function addManualFiles(files){
  if(busy||!files.length)return;
  setBusy(true);setUploadLoading(true);setUploadStatus('Validando as imagens selecionadas…');
  const next=[],errors=[],known=new Set(uploads.map(x=>x.hash));let skipped=0;
  try{
   for(const source of files){
    if(uploads.length+next.length>=MAX_UPLOADS){skipped++;continue}
    try{const entry=await prepareUpload(source);if(known.has(entry.hash)){errors.push(source.name+': imagem duplicada nesta fila.');continue}known.add(entry.hash);next.push(entry)}
    catch(e){errors.push(source.name+': '+(e.message||'Não foi possível ler a imagem.'))}
   }
   if(next.length){setUploads(old=>[...old,...next]);if(!file){activateManual(next[0]);setMessage('')}}
   setUploadStatus([next.length?next.length+' imagem(ns) adicionada(s).':'Nenhuma nova imagem adicionada.',...errors,skipped?skipped+' arquivo(s) não incluído(s): limite de '+MAX_UPLOADS+' imagens por fila.':''].filter(Boolean).join('\n'));
  }finally{setBusy(false);setUploadLoading(false)}
 }
 function removeManual(entry){
  if(busy)return;
  if(entry.file===file&&(title.trim()||description.trim()||tags.trim()||seo.trim())&&!window.confirm('Remover esta imagem e os dados não salvos?'))return;
  if(entry.file!==file&&entry.draft&&(entry.draft.title||entry.draft.description)&&!window.confirm('Remover esta imagem e os dados não salvos?'))return;
  const rest=uploads.filter(x=>x.hash!==entry.hash);setUploads(rest);if(entry.file===file)activateManual(rest[0]);setUploadStatus('');
 }
 function finishManual(){
  if(tab!=='new'||!uploads.some(x=>x.file===file))return;
  const rest=uploads.filter(x=>x.file!==file);setUploads(rest);activateManual(rest[0]);
  setUploadStatus(rest.length?'Imagem concluída. '+rest.length+' restante(s) para revisar.':'Imagem concluída. Nenhum arquivo pendente.');
 }
 function discardManual(){if(uploads.length&&!window.confirm('Descartar as imagens pendentes e os dados ainda não salvos?'))return false;setUploads([]);setUploadStatus('');return true}
 function closeAdmin(){if(discardManual())onClose()}
 const choose=value=>{const p=items.find(x=>x.id===value);setFile(null);setPostFormat(value.startsWith('mobile-')?'9:16':'16:9');setVisualStatus('');setId(value);setTitle(p?.title??'');setDescription(p?.description??'');setTags('');setSeo('');setMetaStatus('');setPrice(p?String(p.price_cents/100):'0');};
 async function publishClub(source=file,name=title,sourceId=id){
 if(!source||!name.trim())return false;
 setBusy(true);setMessage('Preparando wallpaper exclusivo do Club…');let image;
 try{
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
 const clubId='mobile-club-'+(sourceId.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,48)||'wallpaper')+'-'+crypto.randomUUID().slice(0,8);
 const rpc=async(args)=>{const {error}=await supabase.rpc('club_save_exclusive',args);if(error)throw Error(error.message)};
 image=await createImageBitmap(source);
 if(image.width*image.height>40000000)throw Error('Imagem excede 40 megapixels.');
 const scale=3840/Math.max(image.width,image.height);const outW=Math.max(1,Math.round(image.width*scale)),outH=Math.max(1,Math.round(image.height*scale));const previewScale=800/Math.max(image.width,image.height);const previewW=Math.max(1,Math.round(image.width*previewScale)),previewH=Math.max(1,Math.round(image.height*previewScale));
 await rpc({p_id:clubId,p_title:name.trim().slice(0,120)});
 const upload=async(size,body)=>{setMessage('Enviando '+size+' ao Club…');const params=new URLSearchParams({product:clubId,size,format:'jpg',ext:'jpg'});const res=await fetch(apiBase+'/api/admin/upload?'+params,{method:'POST',headers:{Authorization:'Bearer '+token},body});const out=await res.json();if(!res.ok)throw Error(out.error||'Falha no envio');return out};
 await upload('4k',await encode(image,outW,outH,'image/jpeg',.94));
 const preview=await upload('preview',await encode(image,previewW,previewH,'image/jpeg',.65,.5,true));
 await rpc({p_id:clubId,p_title:name.trim().slice(0,120),p_cover:preview.url});
 setMessage('Publicado no Nexora Club: '+clubId+'. Exclusivo para assinantes; prévia com marca-d’água.');return true;
 }catch(e){setMessage('Erro no Club: '+e.message);return false}finally{image?.close();setBusy(false)}
 }
 async function save(publish,values){const ok=await saveValues(publish,values??{id,title,description,file,price,tags,seo});if(ok)finishManual();return ok}
 async function saveValues(publish,{id,title,description,file,price,tags='',seo=''}){
 setBusy(true);setMessage('Preparando imagem…');
 let image;
 try{
 if(!/^[a-z0-9-]{2,80}$/.test(id)||!title.trim()||!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20000000||price===''||!Number.isFinite(Number(price))||Number(price)<0)throw Error('Preencha os dados e selecione uma imagem PNG, JPG ou WebP de até 20 MB.');
 const portrait=tab==='ai'?ratio==='9:16':postFormat==='9:16';
 if(items.some(p=>p.id===id)&&id.startsWith('mobile-')!==portrait)throw Error('Não altere o formato de um produto existente. Crie uma nova publicação.');
 if(portrait&&!id.startsWith('mobile-'))id='mobile-'+id.slice(0,73).replace(/-$/,'');
 if(!portrait&&id.startsWith('mobile-'))throw Error('Use um identificador sem mobile- para desktop.');
 const cents=Math.round(Number(price)*100);
 if(cents>0&&cents<50)throw Error('O preço mínimo para venda é US$ 0,50.');
 image=await createImageBitmap(file);
 if(image.width*image.height>40000000)throw Error('A imagem excede 40 megapixels.');
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
 const rpc=async(name,args)=>{const {error}=await supabase.rpc(name,args);if(error)throw Error(error.message)};
 await rpc('admin_save_wallpaper',{p_id:id,p_title:title,p_description:description+(tags.trim()?'\n\nTags: '+tags.trim():'' )+(seo.trim()?'\n\nRelated searches: '+seo.trim():''),p_price:cents});
 const upload=async(size,format,ext,body)=>{setMessage('Enviando '+size+' '+format+'…');const params=new URLSearchParams({product:id,size,format,ext});const r=await fetch(apiBase+'/api/admin/upload?'+params,{method:'POST',headers:{Authorization:'Bearer '+token},body});const result=await r.json();if(!r.ok)throw Error(result.error??'Falha no envio');return result};
 const ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type];
 await upload('original','original',ext,file);
 await upload('4k','jpg','jpg',await encode(image,portrait?2160:3840,portrait?3840:2160,'image/jpeg',.95));
 if(cents>0)await upload('4k','png','png',await encode(image,portrait?2160:3840,portrait?3840:2160,'image/png',.93));
 const preview=await upload('preview','jpg','jpg',await encode(image,portrait?450:800,portrait?800:450,'image/jpeg',.65,.5,cents>0));
 if(publish){await rpc('admin_publish_wallpaper',{p_id:id,p_cover:preview.url});window.dispatchEvent(new Event('nexora-catalog-changed'));}await refreshPosts();setId(id);
 setMessage(publish?(cents===0?'Wallpaper 4K gratuito publicado, sem marca-d’água.':'Wallpaper pago publicado. Atualize o catálogo.'):(cents===0?'Rascunho salvo com JPG 4K.':'Rascunho pago salvo em 4K.'));return true;
 }catch(e){setMessage('Erro ao salvar/publicar: '+(e.message??'Falha no envio.'));return false}finally{image?.close();setBusy(false)}
 }
 return <div className="nx-admin" data-nx-theme={darkAdmin?"dark":"light"} role="dialog" aria-modal="true" aria-label="Painel de publicação">
 <style>{`
 .nx-admin{--bg:#080b09;--panel:#111914;--field:#0b110e;--line:#294336;--ink:#effaf2;--muted:#a5b9aa;--accent:#29df78;position:fixed;inset:0;z-index:99999;background:var(--bg);color:var(--ink);overflow:auto;font:15px system-ui,sans-serif;text-align:left}
 .nx-admin.nx-light{--bg:#edf5ef;--panel:#fff;--field:#f5faf6;--line:#b8d5c1;--ink:#102a19;--muted:#456653;--accent:#087a3c}
 .nx-admin *{box-sizing:border-box}.nx-admin button{cursor:pointer;font:inherit;color:var(--ink);border:1px solid var(--line);border-radius:9px;background:var(--field);padding:11px 15px;display:inline-flex;align-items:center;justify-content:center;gap:8px}.nx-admin button:disabled{opacity:.45;cursor:not-allowed}.nx-admin button:focus-visible,.nx-admin input:focus-visible,.nx-admin textarea:focus-visible,.nx-admin select:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
 @media(min-width:901px){.nx-admin .nx-grid.nx-ai-grid{grid-template-columns:minmax(0,.8fr) 310px;justify-content:start}.nx-admin .nx-ai-grid>div{min-width:0}}
 .nx-admin .nx-top{display:flex;align-items:center;gap:16px;justify-content:space-between;padding:16px 24px;background:var(--panel);border-bottom:1px solid var(--line);position:sticky;top:0;z-index:2}.nx-admin .nx-brand{font-size:21px;font-weight:800;color:var(--accent);letter-spacing:2px}.nx-admin .nx-layout{display:grid;grid-template-columns:220px minmax(0,1fr);min-height:calc(100vh - 72px)}.nx-admin .nx-nav{padding:24px 14px;border-right:1px solid var(--line);background:var(--panel);display:flex;flex-direction:column;gap:10px}.nx-admin .nx-nav button{justify-content:flex-start;width:100%}.nx-admin .nx-nav .active{background:#145332;color:#fff;border-color:#238b50}.nx-admin .nx-main{padding:26px;max-width:1500px;width:100%;margin:auto;align-self:start}.nx-admin h1{font-size:27px;margin:0 0 8px;color:var(--ink)}.nx-admin h2{font-size:17px;margin:0 0 16px;color:var(--ink)}.nx-admin p{color:var(--muted);margin:8px 0 18px;line-height:1.5}.nx-admin .nx-grid{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:18px;align-items:start}.nx-admin .nx-box{padding:20px;border:1px solid var(--line);background:var(--panel);border-radius:14px;margin-bottom:18px}.nx-admin label{display:grid;gap:8px;margin-bottom:16px;color:var(--ink);font-weight:600}.nx-admin input,.nx-admin select,.nx-admin textarea{width:100%;min-width:0;background:var(--field);border:1px solid var(--line);border-radius:8px;color:var(--ink);padding:12px;font:inherit}.nx-admin textarea{min-height:180px;resize:vertical}.nx-admin .nx-primary{background:linear-gradient(120deg,#15803d,#0b5e36);color:white;border-color:#22a45b;font-weight:700;width:100%;margin-top:10px}.nx-admin .nx-drop{border:2px dashed var(--line);border-radius:12px;padding:24px;text-align:center;display:grid;justify-items:center;gap:12px;color:var(--accent)}.nx-admin .nx-preview{width:100%;max-height:320px;object-fit:contain;border-radius:10px;margin-top:16px}.nx-admin .nx-item{width:100%;justify-content:space-between;margin:5px 0;text-align:left}.nx-admin .nx-small{font-size:13px;color:var(--muted)}.nx-admin .nx-actions{display:flex;gap:8px;flex-wrap:wrap}.nx-admin .nx-actions button{flex:1}.nx-admin .nx-status{overflow-wrap:anywhere}.nx-admin .nx-info{border-top:1px solid var(--line);padding-top:12px}.nx-admin .nx-toolbar{display:flex;gap:8px;align-items:center}.nx-admin .nx-count{font-size:12px;text-align:right;color:var(--muted)}
 .nx-admin[data-nx-theme="light"]{--selected-bg:#dcefe4;--bg:#f4f4f6;--panel:#fff;--field:#f5f5f6;--line:#dcdde0;--ink:#17191c;--muted:#555b62;--accent:#24282e;color-scheme:light}.nx-admin[data-nx-theme="light"] .nx-nav .active{background:#e9ebee;color:#17191c;border-color:#b7bbc0}.nx-admin[data-nx-theme="light"] .nx-primary{background:#24282e;color:white;border-color:#24282e}.nx-admin[data-nx-theme="light"] .nx-brand{color:#17191c}.nx-admin[data-nx-theme="light"] .nx-box{box-shadow:0 1px 2px #00000005}.nx-admin[data-nx-theme="light"] button[aria-pressed="true"]{background:#dcefe4!important;color:#15472a!important;border-color:#8ebfa0}.nx-admin[data-nx-theme="light"] button[style*="255, 153, 153"]{color:#9f1c1c!important}.nx-admin[data-nx-theme="light"] .nx-nav button:hover{background:#ededf0}
 @media(max-width:900px){.nx-admin .nx-layout{grid-template-columns:1fr}.nx-admin .nx-nav{flex-direction:row;flex-wrap:wrap;border-right:0;border-bottom:1px solid var(--line);padding:12px}.nx-admin .nx-nav button{width:auto}.nx-admin .nx-grid{grid-template-columns:1fr}.nx-admin .nx-main{padding:16px}.nx-admin .nx-top{padding:12px}.nx-admin .nx-brand{font-size:17px}}
 `}</style>
 <header className="nx-top"><div className="nx-brand">NEXORA <span className="nx-small">ADMIN</span></div><div className="nx-toolbar"><button onClick={()=>setDarkAdmin(v=>!v)}>{darkAdmin?<Sun size={16}/>:<Moon size={16}/>} {darkAdmin?"Modo claro":"Modo escuro"}</button><button onClick={closeAdmin} disabled={busy} aria-label="Fechar painel"><X size={20}/></button></div></header>
 <div className="nx-layout"><nav className="nx-nav"><div className="nx-small">VISÃO GERAL</div><button className={tab==='stats'?'active':''} disabled={busy} onClick={()=>setTab('stats')}><BarChart3 size={18}/> Estatísticas</button><div className="nx-small" style={{marginTop:12}}>PUBLICAÇÃO</div><button className={tab==='list'?'active':''} disabled={busy} onClick={()=>setTab('list')}><LayoutDashboard size={18}/> Todos os wallpapers</button><button className={tab==='new'?'active':''} disabled={busy} onClick={()=>{if(tab==='new')return;if(uploads.length){const active=uploads.find(x=>x.file===file);if(!active)activateManual(uploads[0]);}else choose('');setTab('new')}}><Image size={18}/> Adicionar novo</button><div className="nx-small" style={{marginTop:12}}>INTELIGÊNCIA ARTIFICIAL</div><button className={tab==='ai'?'active':''} disabled={busy} onClick={()=>{if(tab!=='ai')openAI()}}><Sparkles size={18}/> Gerador de imagens</button><button className={tab==='history'?'active':''} disabled={busy} onClick={openHistory}><History size={18}/> Galeria IA</button><button className={tab==='drafts'?'active':''} disabled={busy} onClick={()=>setTab('drafts')}><FileText size={18}/> Rascunhos</button><button disabled={busy} onClick={closeAdmin}>Voltar à loja</button></nav>
 <main className="nx-main">{tab==='stats'?<SiteStatistics items={items}/>:tab==='history'?<AIGallery entries={history} items={items} busy={busy} message={message} onRestore={restore} onRemove={removeGallery} onSync={syncGallery} onRefresh={loadGallery}/>:tab==='list'||tab==='drafts'?<><h1>{tab==='drafts'?'Rascunhos e arquivados':'Todos os wallpapers'}</h1><p>Gerencie as publicações. Despublicar permite republicar. Excluir definitivamente remove do catálogo e do painel, preservando arquivos e compras.</p><section className="nx-box"><div className="nx-actions"><input aria-label="Buscar publicações" placeholder="Buscar por título ou slug" value={postQuery} onChange={e=>setPostQuery(e.target.value)}/><select aria-label="Filtrar publicações" value={postFilter} onChange={e=>setPostFilter(e.target.value)}><option value="all">Todos</option><option value="free">Gratuitos</option><option value="paid">Pagos</option><option value="published">Publicados</option><option value="hidden">Não publicados</option></select></div><div className="nx-actions"><button disabled={busy||!visiblePosts.length} onClick={()=>setPostSelection(s=>[...new Set([...s,...visiblePosts.map(p=>p.id)])])}>Selecionar todos</button><button disabled={busy||!postSelection.length} onClick={()=>setPostSelection([])}>Limpar seleção</button><button disabled={busy||!postSelection.length} style={{color:'#ff9999'}} onClick={()=>removePosts(postSelection)}>Excluir ({postSelection.length})</button><button disabled={busy} onClick={()=>refreshPosts().catch(e=>setMessage(e.message))}>Atualizar</button></div><p role="status">{message}</p></section>{editPost&&<section className="nx-box"><h2>Editar publicação</h2><label>Título<input value={editPost.title} disabled={busy} maxLength={200} onChange={e=>setEditPost({...editPost,title:e.target.value})}/></label><label>Descrição<textarea value={editPost.description||''} disabled={busy} onChange={e=>setEditPost({...editPost,description:e.target.value})}/></label><div className="nx-actions"><button disabled={busy||!editPost.title.trim()} onClick={savePostText}>Salvar alterações</button><button disabled={busy} onClick={()=>setEditPost(null)}>Cancelar</button></div></section>}{viewPost&&<section className="nx-box"><h2>{viewPost.title}</h2>{coverUrl(viewPost)&&<img className="nx-preview" src={coverUrl(viewPost)} alt={viewPost.title}/>}<p>{viewPost.description}</p><button onClick={()=>setViewPost(null)}>Fechar visualização</button></section>}<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,270px),1fr))',gap:12}}>{visiblePosts.map(p=><article key={p.id} className="nx-box"><label style={{display:'flex',alignItems:'center'}}><input type="checkbox" style={{width:18}} disabled={busy} checked={postSelection.includes(p.id)} onChange={e=>setPostSelection(s=>e.target.checked?[...new Set([...s,p.id])]:s.filter(x=>x!==p.id))}/> Selecionar</label>{coverUrl(p)&&<img className="nx-preview" style={{height:180,marginTop:0}} src={coverUrl(p)} alt={p.title} loading="lazy"/>}<h2 style={{overflowWrap:'anywhere'}}>{p.title}</h2><p>{p.is_published?'Publicado':'Não publicado'} · {p.price_cents===0?'Grátis':'US$ '+(p.price_cents/100).toFixed(2)}</p><div className="nx-actions"><button disabled={busy} onClick={()=>setViewPost(p)}>Visualizar</button><button disabled={busy} onClick={()=>setEditPost({...p})}>Editar</button>{p.is_published?<><button disabled={busy} onClick={()=>archivePosts([p.id])}>Despublicar</button></>:<button disabled={busy||!p.cover_image_url} onClick={()=>republishPost(p)}>Republicar</button>}<button disabled={busy} style={{color:'#ff9999'}} onClick={()=>removePosts([p.id])}>Excluir</button></div></article>)}</div>{!visiblePosts.length&&<p>Nenhum item encontrado.</p>}</>:<><h1>{tab==='ai'?'Gerador de imagens':items.some(p=>p.id===id)?'Editar papel de parede':'Adicionar novo papel de parede'}</h1>{tab==='new'?<><p>Selecione uma ou várias imagens. O formato é detectado automaticamente; revise os dados antes de salvar ou publicar.</p><ManualUpload uploads={uploads} activeFile={file} activeFormat={postFormat} busy={busy} loading={uploadLoading} status={uploadStatus} onFiles={addManualFiles} onSelect={switchManual} onRemove={removeManual}/>{!file&&message&&<p role="status">{message}</p>}</>:<p>Gerencie suas publicações e imagens em um só lugar.</p>}{(tab==='ai'||file)&&<div className={tab==='ai'?"nx-grid nx-ai-grid":"nx-grid"}><div>{tab==='ai'&&(<section className="nx-box"><h2>✦ Nexora AI Studio</h2><p>Gere uma imagem privada e use diretamente neste editor. O formato escolhido aplica recorte à imagem gerada.</p><label>Prompt<textarea maxLength={1800} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={busy} placeholder="Describe your wallpaper..."/></label><label>Estilo<select value={style} onChange={e=>setStyle(e.target.value)} disabled={busy}>{['Anime','Realistic','3D','Cyberpunk','Fantasy','Landscape'].map(s=><option key={s}>{s}</option>)}</select></label><label>Formato da imagem<select value={ratio} onChange={e=>setRatio(e.target.value)} disabled={busy}>{['16:9','9:16','3:4','1:1'].map(s=><option key={s}>{s}</option>)}</select></label><button className="nx-primary" disabled={busy||!prompt.trim()} type="button" onClick={()=>generate(false)}>{busy?'Processando…':'✦ Gerar imagem ('+ratio+')'}</button><p role="status" aria-live="polite" style={{overflowWrap:'anywhere',color:aiStatus.startsWith('Erro:')?'#ff8a80':'var(--accent)'}}>{aiStatus}</p><p className="nx-small">As versões publicadas seguem os formatos do editor atual. Gere a imagem e escolha o destino na seção Publicar.</p></section>)}<section className="nx-box"><button className="nx-primary" type="button" disabled={busy||!file} onClick={()=>generateVisualField('all')} style={{width:'100%',marginBottom:12}}><Sparkles size={18}/> {visualAction==='all'?'Preenchendo dados com IA…':'Preencher tudo com IA'}</button>{tab==='new'&&<label>Formato da publicação<select value={postFormat} disabled={busy||items.some(p=>p.id===id)} onChange={e=>setPostFormat(e.target.value)}><option value="16:9">Desktop — 16:9</option><option value="9:16">Mobile — 9:16</option></select></label>}<label>Título<input value={title} onChange={e=>{setTitle(e.target.value);if(!items.some(p=>p.id===id))setId(e.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80))}} disabled={busy} placeholder="Neon City – 4K Wallpaper"/></label><label>Identificador (slug)<input value={id} onChange={e=>setId(e.target.value)} disabled={busy} placeholder="neon-city"/></label><label>Descrição<textarea value={description} onChange={e=>setDescription(e.target.value)} disabled={busy} placeholder="Escreva a descrição em inglês para a loja..."/></label><div className="nx-count">{description.length} caracteres</div><p role="status" aria-live="polite">{visualStatus}</p><label>Tags<input value={tags} onChange={e=>setTags(e.target.value)} disabled={busy} placeholder="wallpaper, sports car, tropical beach"/></label><div className="nx-small" style={{marginBottom:8}}>Sugestões de tags — clique para adicionar ou remover</div><div className="nx-actions" style={{marginBottom:10}}>{Object.keys(tagGroups).map(g=><button type="button" key={g} disabled={busy} aria-pressed={tagGroup===g} onClick={()=>setTagGroup(g)} style={{flex:'0 0 auto',padding:'5px 10px',background:tagGroup===g?'var(--selected-bg,#145332)':undefined}}>{g}</button>)}</div><div style={{display:'flex',flexWrap:'wrap',gap:6,marginBottom:12}}>{suggestedTags.map(tag=><button type="button" key={tag} disabled={busy} aria-pressed={chosenTags.includes(tag.toLowerCase())} onClick={()=>toggleTag(tag)} style={{padding:'5px 10px',borderRadius:18,fontSize:12,background:chosenTags.includes(tag.toLowerCase())?'var(--selected-bg,#145332)':undefined}}>{chosenTags.includes(tag.toLowerCase())?'✓ ':'+ '}{tag}</button>)}</div><button type="button" disabled={busy||!tags.trim()} onClick={()=>setTags('')} style={{fontSize:12,padding:'5px 10px'}}>Limpar tags</button>{tab==='new'&&<p role="status">{metaStatus}</p>}</section><section className="nx-box"><h2>SEO Keywords</h2><p className="nx-small">Frases de pesquisa em inglês. Escolha apenas as que descrevem a imagem e o formato oferecido.</p><label>Palavras-chave de pesquisa<input value={seo} onChange={e=>setSeo(e.target.value)} disabled={busy} placeholder="yellow car wallpaper for desktop"/></label><div style={{display:'flex',flexWrap:'wrap',gap:6}}>{seoSuggestions.map(s=><button type="button" key={s} disabled={busy} onClick={()=>addSeo(s)} style={{fontSize:12,padding:'5px 10px',borderRadius:18,background:seo.split(',').map(v=>v.trim()).includes(s)?'var(--selected-bg,#145332)':undefined}}>+ {s}</button>)}</div><div className="nx-actions" style={{marginTop:12}}><button type="button" disabled={busy||!seoSuggestions.length} onClick={()=>setSeo(seoSuggestions.slice(0,3).join(', '))}>Sugerir palavras-chave</button><button type="button" disabled={busy||!seo.trim()} onClick={applySeo}>Usar no título e descrição</button><button type="button" disabled={busy||!seo.trim()} onClick={()=>setSeo('')}>Limpar</button></div><p className="nx-small">Prévia de pesquisa</p><div style={{padding:12,border:'1px solid var(--line)',borderRadius:8}}><div style={{color:'#80aaff'}}>{title||'Wallpaper'} | Nexora</div><div className="nx-small">nexora3d.pages.dev/?wallpaper={id}</div><p>{description.replace(/^\[[^\]]+\]\s*/,'').slice(0,160)}</p></div></section><section className="nx-box"><h2>Imagem principal</h2>{previewUrl&&<img className="nx-preview" src={previewUrl} alt="Pré-visualização da imagem selecionada"/>}{tab==='ai'&&previewUrl&&<a href={previewUrl} download={file?.name}>Baixar imagem</a>}</section></div><aside><section className="nx-box"><h2>Publicar</h2><p>Status: {items.find(p=>p.id===id)?.is_published?'Publicado':'Rascunho'}</p><div className="nx-actions"><button disabled={busy} onClick={()=>save(false)}>Salvar rascunho</button><button disabled={!previewUrl||busy} onClick={()=>{window.open(previewUrl,'_blank','noopener,noreferrer')}}><Eye size={17}/> Visualizar</button></div><button className="nx-primary" disabled={busy||!file||!title.trim()||!id} onClick={()=>{if(Number(price)>0&&!window.confirm('Publicar gratuitamente, substituindo o preço por US$ 0?'))return;setPrice('0');void save(true,{id,title,description,file,price:'0',tags,seo})}}>{busy?'Processando…':'Publicar wallpaper gratuito'}</button><button className="nx-primary" disabled={busy||!file||!Number.isFinite(Number(price))||Number(price)<0.5} onClick={()=>save(true)}>{busy?'Processando…':'Publicar produto pago'}</button><button className="nx-primary" disabled={busy||!file||!title.trim()} onClick={async()=>{if(await publishClub())finishManual()}}>Publicar no Nexora Club</button><p className="nx-small">Club: exclusivo para assinantes, proporção original preservada, prévia protegida e download sem marca-d’água. O arquivo é ampliado para 3840 px no lado maior.</p><p className="nx-status" role="status">{message}</p></section><section className="nx-box"><h2>Preço</h2><label>Valor em USD<input type="number" min="0" step=".01" value={price} onChange={e=>setPrice(e.target.value)} disabled={busy}/></label><p>Use 0 para 4K gratuito sem marca-d’água ou a partir de US$ 0,50 para venda.</p></section><section className="nx-box"><h2>Versões automáticas</h2><p>{Number(price)===0?((tab==='ai'?ratio==='9:16':postFormat==='9:16')?'4K · 2160 × 3840 · JPG':'4K · 3840 × 2160 · JPG'):'4K · PNG e JPG (resolução ampliada quando necessário)'}</p><div className="nx-info nx-small">O arquivo original é preservado. A versão para celular utiliza recorte central.</div></section></aside></div>}</>}</main></div></div>
}

