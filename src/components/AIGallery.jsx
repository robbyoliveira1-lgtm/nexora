import {useEffect,useState} from 'react';
import {supabase} from '../lib/supabase.js';
const apiBase=window.location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
export async function galleryRequest(action,{id,cursor,body}={}){
 const {data}=await supabase.auth.getSession();const token=data.session?.access_token;
 if(!token)throw Error('Entre novamente.');
 const params=new URLSearchParams({action});if(id)params.set('id',id);if(cursor)params.set('cursor',cursor);
 const headers={Authorization:'Bearer '+token};if(body&&!(body instanceof FormData)){headers['Content-Type']='application/json';body=JSON.stringify(body)}
 const r=await fetch(apiBase+'/api/admin/gallery?'+params,{method:'POST',headers,body});
 if(!r.ok){let info;try{info=await r.json()}catch{}throw Error((info?.error||'Galeria indisponível')+' (HTTP '+r.status+')')}
 return action==='get'?r.blob():r.json();
}
export async function saveGalleryImage(d){
 const form=new FormData();form.append('file',d.file);const {file,...meta}=d;form.append('metadata',JSON.stringify(meta));
 return galleryRequest('save',{id:d.id,body:form});
}
export async function listGalleryImages(){
 const result=[];let cursor=null;do{const page=await galleryRequest('list',{cursor});result.push(...page.items.map(d=>({...d,remote:true})));cursor=page.cursor}while(cursor);
 return result;
}
export async function getGalleryFile(d){
 if(d.file)return d.file;
 const blob=await galleryRequest('get',{id:d.id});return new File([blob],d.id+'.jpg',{type:'image/jpeg'});
}
function Thumbnail({item}){
 const [url,setUrl]=useState(''),[error,setError]=useState(false);
 useEffect(()=>{let active=true,objectUrl;setUrl('');setError(false);
 getGalleryFile(item).then(file=>{if(active){objectUrl=URL.createObjectURL(file);setUrl(objectUrl)}}).catch(()=>{if(active)setError(true)});
 return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}},[item]);
 return url?<img src={url} alt={item.title} loading="lazy" style={{width:'100%',height:180,objectFit:'contain',background:'var(--field)',borderRadius:8}}/>:<div style={{height:180,display:'grid',placeItems:'center',background:'var(--field)'}}>{error?'Prévia indisponível':'Carregando…'}</div>;
}
export default function AIGallery({entries,items,onRestore,onRemove,onSync,busy,message,onRefresh}){
 const [query,setQuery]=useState(''),[sort,setSort]=useState('new'),[filter,setFilter]=useState('all'),[page,setPage]=useState(1),[selected,setSelected]=useState([]),[error,setError]=useState(''),[acting,setActing]=useState(false);
 const status=d=>{const p=items.find(p=>p.id===d.id);return p?.is_published?'Publicado':p?'Rascunho':'Gerado'};
 const date=d=>Date.parse(d.createdAt||'')||d.file?.lastModified||0;
 const filtered=entries.filter(d=>(filter==='all'||status(d)===filter)&&[d.title,d.prompt,d.id,d.style].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='new'?date(b)-date(a):date(a)-date(b));
 const pageCount=Math.max(1,Math.ceil(filtered.length/12)),current=Math.min(page,pageCount),visible=filtered.slice((current-1)*12,current*12);
 const ids=new Set(entries.map(d=>d.id));const chosen=selected.filter(id=>ids.has(id));
 const locked=busy||acting;
 async function action(fn){setActing(true);setError('');try{await fn()}catch(e){setError(e.message||'Falha na operação')}finally{setActing(false)}}
 function toggle(id){setSelected(s=>s.includes(id)?s.filter(x=>x!==id):[...s,id])}
 function remove(ids){if(!ids.length||!window.confirm('Excluir '+ids.length+' imagem(ns) apenas da Galeria IA? As publicações da loja serão preservadas.'))return;return action(async()=>{await onRemove(ids);setSelected(s=>s.filter(id=>!ids.includes(id)))})}
 async function download(d){const f=await getGalleryFile(d);const url=URL.createObjectURL(f);const a=document.createElement('a');a.href=url;a.download=d.id+'.jpg';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
 return <><h1>Galeria IA</h1><p>Imagens privadas geradas, mesmo sem postagem. Excluir daqui não remove produtos da loja.</p>
 <section className="nx-box"><div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}><input aria-label="Buscar imagens" placeholder="Buscar por título, prompt ou slug" value={query} onChange={e=>{setQuery(e.target.value);setPage(1)}} style={{flex:'2 1 220px'}}/><select aria-label="Ordenação" value={sort} onChange={e=>{setSort(e.target.value);setPage(1)}} style={{flex:'1 1 140px'}}><option value="new">Mais recentes</option><option value="old">Mais antigas</option></select><select aria-label="Status" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}} style={{flex:'1 1 140px'}}><option value="all">Todos os status</option>{['Gerado','Rascunho','Publicado'].map(s=><option key={s}>{s}</option>)}</select><button disabled={locked} onClick={()=>action(onRefresh)}>Atualizar</button></div>
 <div className="nx-actions" style={{marginTop:12}}><button disabled={locked||!visible.length} onClick={()=>setSelected(s=>[...new Set([...s,...visible.map(d=>d.id)])])}>Selecionar página</button><button disabled={locked||!chosen.length} onClick={()=>setSelected([])}>Limpar seleção</button><button disabled={locked||!chosen.length} onClick={()=>remove(chosen)} style={{color:'#ff9999'}}>Excluir selecionadas ({chosen.length})</button></div><p role="status">{message||''}</p>{error&&<p role="alert" style={{color:'#ff9999'}}>{error}</p>}<span className="nx-small">{filtered.length} imagem(ns) encontrada(s)</span></section>
 <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(min(100%,250px),1fr))',gap:14}}>{visible.map(d=><article className="nx-box" key={d.id} style={{minWidth:0,marginBottom:0}}><label style={{display:'flex',alignItems:'center',gap:8}}><input type="checkbox" checked={chosen.includes(d.id)} onChange={()=>toggle(d.id)} disabled={locked} style={{width:18}}/>Selecionar</label><Thumbnail item={d}/><h2 style={{marginTop:12,overflowWrap:'anywhere'}}>{d.title||d.id}</h2><p className="nx-small">{status(d)} · {d.remote?'Nuvem':'Neste navegador'} · {d.ratio||''}<br/>{date(d)?new Date(date(d)).toLocaleString('pt-BR'):'Data não registrada'}<br/>{d.id}</p><details><summary>Prompt</summary><p style={{overflowWrap:'anywhere'}}>{d.prompt||'—'}</p></details><div className="nx-actions"><button disabled={locked} onClick={()=>action(async()=>onRestore({...d,file:await getGalleryFile(d)}))}>Usar no editor</button><button disabled={locked} onClick={()=>action(()=>download(d))}>Baixar</button>{!d.remote&&<button disabled={locked} onClick={()=>action(()=>onSync(d))}>Salvar na nuvem</button>}<button disabled={locked} onClick={()=>remove([d.id])} style={{color:'#ff9999'}}>Excluir</button></div></article>)}</div>
 {!visible.length&&<p>Nenhuma imagem encontrada.</p>}<div className="nx-actions" style={{marginTop:18}}><button disabled={locked||current===1} onClick={()=>setPage(current-1)}>Anterior</button><span>Página {current} de {pageCount}</span><button disabled={locked||current===pageCount} onClick={()=>setPage(current+1)}>Próxima</button></div></>;
}

