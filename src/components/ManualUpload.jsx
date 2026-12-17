import {useEffect,useRef,useState} from 'react';
import {CloudUpload,X,Image as ImageIcon} from 'lucide-react';
import {MAX_UPLOADS} from './manual-upload.js';
import './ManualUpload.css';

function Thumb({blob}){
 const [url,setUrl]=useState('');
 useEffect(()=>{if(!blob)return;const next=URL.createObjectURL(blob);setUrl(next);return()=>URL.revokeObjectURL(next)},[blob]);
 return url?<img src={url} alt="" loading="lazy"/>:<ImageIcon size={24}/>;
}
export default function ManualUpload({uploads,activeFile,activeFormat,busy,loading,status,onFiles,onSelect,onRemove}){
 const input=useRef(null),[drag,setDrag]=useState(false),depth=useRef(0);
 function accept(files){if(!busy&&files?.length)onFiles(Array.from(files))}
 return <section className="nx-manual-upload" onDragOver={e=>e.preventDefault()} onDrop={e=>e.preventDefault()}>
  <button type="button" className={'nx-upload-target'+(drag?' nx-drag-active':'')} disabled={busy||uploads.length>=MAX_UPLOADS}
   onClick={()=>input.current?.click()} onDragEnter={e=>{e.preventDefault();depth.current++;if(!busy)setDrag(true)}}
   onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy'}}
   onDragLeave={e=>{e.preventDefault();if(--depth.current<=0){depth.current=0;setDrag(false)}}}
   onDrop={e=>{e.preventDefault();depth.current=0;setDrag(false);accept(e.dataTransfer.files)}}>
   <CloudUpload size={34} strokeWidth={1.7}/>
   <strong>{loading?'Preparando imagens…':'Arraste e solte imagens aqui ou clique para selecionar arquivos'}</strong>
   <span className="nx-small">Desktop 16:9 · Mobile 9:16 · Conversão para 4K · PNG, JPG, WebP · até 20 MB por imagem</span>
  </button>
  <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp" hidden onChange={e=>{accept(e.target.files);e.target.value=''}} disabled={busy}/>
  {status&&<p className="nx-upload-status" role="status" aria-live="polite">{status}</p>}
  {!!uploads.length&&<div className="nx-upload-queue">
   <div className="nx-upload-heading"><h2>Imagens para revisar ({uploads.length})</h2><span className="nx-small">Selecione uma imagem para editar e publicar.</span></div>
   <div className="nx-upload-items">{uploads.map(entry=><div className={'nx-upload-entry'+(activeFile===entry.file?' nx-upload-selected':'')} key={entry.hash}>
    <button type="button" className="nx-upload-select" disabled={busy} aria-pressed={activeFile===entry.file} onClick={()=>onSelect(entry)}>
     <span className="nx-upload-thumb"><Thumb blob={entry.thumbnail}/></span>
     <span className="nx-upload-text"><strong title={entry.file.name}>{entry.file.name}</strong><span>{entry.width} × {entry.height} · {((activeFile===entry.file?activeFormat:entry.draft?.postFormat)||entry.format)==='9:16'?'Mobile':'Desktop'}</span></span>
    </button>
    <button type="button" disabled={busy} className="nx-upload-remove" aria-label={'Remover '+entry.file.name} onClick={()=>onRemove(entry)}><X size={17}/></button>
   </div>)}</div>
  </div>}
 </section>
}
