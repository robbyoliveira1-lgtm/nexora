import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase.js';
import {preparePng} from '../lib/pngAssets.js';

const apiBase=window.location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
function gallery(uid,write){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('nexora-png-preparation',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('gallery');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('gallery',write===undefined?'readonly':'readwrite');
      const store=tx.objectStore('gallery'),op=write===undefined?store.get(uid):store.put(write,uid);
      tx.oncomplete=()=>{db.close();resolve(op.result)};
      tx.onerror=tx.onabort=()=>{db.close();reject(tx.error||Error('Falha no armazenamento local'))};
    };
  });
}
const checker={backgroundColor:'#eee',backgroundImage:'conic-gradient(#aaa 25%, #eee 0 50%, #aaa 0 75%, #eee 0)',backgroundSize:'20px 20px',objectFit:'contain',maxHeight:320,width:'100%'};
export default function PngPreparation(){
  const [uid,setUid]=useState(''),[entries,setEntries]=useState([]),[files,setFiles]=useState([]),[remove,setRemove]=useState(true),[tolerance,setTolerance]=useState(40),[prompt,setPrompt]=useState(''),[busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[selected,setSelected]=useState(''),[preview,setPreview]=useState('');
  const item=entries.find(e=>e.hash===selected);
  useEffect(()=>{let active=true;(async()=>{try{const {data,error}=await supabase.auth.getUser();if(error||!data.user)throw Error('Entre novamente.');const saved=await gallery(data.user.id);if(active){setEntries(Array.isArray(saved)?saved:[]);setUid(data.user.id)}}catch(e){if(active)setMsg(e.message)}})();return()=>{active=false}},[]);
  useEffect(()=>{if(!item){setPreview('');return}const url=URL.createObjectURL(item.blob);setPreview(url);return()=>URL.revokeObjectURL(url)},[item]);
  async function add(input){
    const next=[...entries], errors=[];let added=0,duplicates=0,last='';
    for(const file of input){
      try{
        let result=await preparePng(file);
        if(remove&&!result.stats.valid)result=await preparePng(file,{remove:true,tolerance:Number(tolerance)});
        if(!result.stats.valid)throw Error('Sem transparência útil; ajuste a tolerância ou use um fundo simples.');
        if(next.some(e=>e.hash===result.hash)){duplicates++;continue}
        const title=file.name.replace(/\.[^.]+$/,'').replace(/[-_]+/g,' ').slice(0,100);
        next.unshift({...result,title,description:'PNG transparente de '+title,tags:title.toLowerCase().split(/\s+/).filter(Boolean).join(', '),license:'personal',access:'free',price:'0'});
        last=result.hash;added++;
      }catch(e){errors.push(file.name+': '+e.message)}
    }
    await gallery(uid,next);setEntries(next);if(last)setSelected(last);
    setMsg(added+' salvos; '+duplicates+' duplicados. '+errors.join(' | '));
  }
  async function run(action){setBusy(true);setMsg('');try{await action()}catch(e){setMsg(e.message)}finally{setBusy(false)}}
  async function generate(){
    const {data}=await supabase.auth.getSession();const token=data.session?.access_token;if(!token)throw Error('Entre novamente.');
    const res=await fetch(apiBase+'/api/admin/generate-image',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({prompt:prompt.trim()+', isolated centered asset, plain solid contrasting background, no shadow, no text, no watermark'})});
    if(!res.ok)throw Error('Gerador indisponível ('+res.status+').');
    const blob=await res.blob();await add([new File([blob],prompt.trim().slice(0,90)+'.jpg',{type:blob.type})]);
  }
  async function update(patch){const next=entries.map(e=>e.hash===selected?{...e,...patch}:e);await gallery(uid,next);setEntries(next)}
  async function erase(){const next=entries.filter(e=>e.hash!==selected);await gallery(uid,next);setEntries(next);setSelected('');setMsg('Rascunho local removido.')}
  return <><h1>PNG Assets — preparação</h1><p>Galeria privada neste navegador. Esta etapa não publica nem vende produtos.</p><section className="nx-box">
    <label>Arquivos<input type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={busy||!uid} onChange={e=>setFiles(Array.from(e.target.files||[]))}/></label>
    <label><input type="checkbox" checked={remove} disabled={busy} onChange={e=>setRemove(e.target.checked)}/> Remover fundo simples automaticamente quando necessário</label>
    <label>Tolerância de cor: {tolerance}<input type="range" min="0" max="100" value={tolerance} disabled={busy} onChange={e=>setTolerance(Number(e.target.value))}/></label>
    <p>O recorte usa a cor do canto superior esquerdo. Fundos complexos exigem edição externa.</p>
    <button className="nx-primary" disabled={busy||!uid||!files.length} onClick={()=>run(()=>add(files))}>Preparar e salvar {files.length} arquivo(s)</button>
    <label>Prompt IA<textarea maxLength={1500} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={busy}/></label>
    <button className="nx-primary" disabled={busy||!uid||!prompt.trim()} onClick={()=>run(generate)}>Gerar e preparar PNG</button>
    <p role="status">{busy?'Processando…':msg}</p>
  </section><section className="nx-box"><h2>Galeria local ({entries.length})</h2><div className="nx-actions">{entries.map(e=><button key={e.hash} disabled={busy} onClick={()=>setSelected(e.hash)}>{e.title}</button>)}</div>
    {item&&<><img src={preview} style={checker} alt={item.title}/><p>{item.width} × {item.height} · {item.stats.transparent} pixels transparentes · {item.stats.partial} semitransparentes</p>
    <form key={item.hash} onSubmit={e=>{e.preventDefault();const d=new FormData(e.currentTarget);run(()=>update(Object.fromEntries(d)))}}>
    <label>Título<input name="title" defaultValue={item.title} required maxLength={100}/></label>
    <label>Descrição<textarea name="description" defaultValue={item.description}/></label>
    <label>Tags<input name="tags" defaultValue={item.tags}/></label>
    <label>Licença<select name="license" defaultValue={item.license}><option value="personal">Uso pessoal</option><option value="commercial">Uso comercial autorizado</option></select></label>
    <label>Acesso pretendido<select name="access" defaultValue={item.access}><option value="free">Free</option><option value="premium">Premium</option><option value="club">Club</option></select></label>
    <label>Preço pretendido (USD)<input type="number" min="0" step=".01" name="price" defaultValue={item.price}/></label>
    <button type="submit" disabled={busy}>Salvar dados do rascunho</button></form>
    <div className="nx-actions"><a href={preview} download={item.title+'.png'}>Baixar PNG</a><button disabled={busy} onClick={()=>{if(window.confirm('Remover este rascunho local?'))run(erase)}}>Remover rascunho</button></div></>}
  </section></>;
}
