import {useState} from 'react';
import {X} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
import DownloadOptions from './DownloadOptions.jsx';

export default function ClubPremium({user,status,offer,onClose,onSignIn}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [query,setQuery]=useState('');
 async function billing(action){
  if(!user || user.is_anonymous){onSignIn();return;}
  setBusy(true);setError('');
  try{
   const {data,error}=await supabase.functions.invoke('nexora-club-checkout',{body:{action}});
   if(error||!data?.url)throw Error(data?.error||error?.message||'Club billing unavailable.');
   window.location.assign(data.url);
  }catch(e){setError(e.message);}finally{setBusy(false);}
 }
 return <div className="modal-backdrop" onClick={onClose}><section className="library-modal" role="dialog" aria-modal="true" aria-labelledby="club-title" onClick={e=>e.stopPropagation()}>
  <div className="library-head"><div><h2 id="club-title">Nexora Club Premium</h2><p>Unlimited 4K wallpaper downloads. All premium wallpapers and new releases. Ad-free membership.</p></div><button className="modal-close" onClick={onClose} aria-label="Close"><X/></button></div>
  {status?.active?<p role="status">Membership active · Unlimited downloads</p>:<><h3>$5.99 / month</h3><p>Optional recurring membership. Individual purchases remain available. Roblox and other digital assets are not included.</p>{offer?.open&&(!user||status?.can_subscribe)&&<button className="button-primary" disabled={busy} onClick={()=>billing('subscribe')}>Join Club Premium</button>}</>}
  {status?.manageable&&<button className="button-quiet" disabled={busy} onClick={()=>billing('manage')}>Manage membership</button>}
  {error&&<p role="alert">{error}</p>}
  <label className="search-box"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search Club wallpapers"/></label>
  <div className="library-items">{(offer?.items||[]).filter(p=>p.title.toLowerCase().includes(query.toLowerCase())).map(p=><article key={p.id} className="library-item"><img src={p.cover} alt={p.title} loading="lazy" style={{width:90,height:65,objectFit:'cover',borderRadius:6}}/><div><strong>{p.title}</strong><small>4K {p.exclusive?'· Club exclusive':''}</small></div>{status?.active&&<DownloadOptions productId={p.id} wallpaper clubFormat={(p.source_size==='fhd'?'fhd:':'')+(p.format||'jpg')} buttonLabel="Download 4K" showFreeDetails={false} onRequireSignIn={onSignIn}/>}</article>)}</div>
 </section></div>
}
