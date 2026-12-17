import { useEffect, useState } from 'react';
import { LockKeyhole, X } from 'lucide-react';
import { supabase } from '../lib/supabase.js';
import './AuthModal.css';

export default function AdminMfaGate({onClose, renderAdmin}) {
  const [ready,setReady]=useState(false);
  const [loading,setLoading]=useState(true);
  const [factors,setFactors]=useState([]);
  const [factorId,setFactorId]=useState('');
  const [code,setCode]=useState('');
  const [error,setError]=useState('');
  useEffect(()=>{
    let active=true;
    const check=async()=>{
      try {
        const {data:role,error:roleError}=await supabase.rpc('is_store_admin');
        if(roleError||role!==true) throw Error('Acesso administrativo negado.');
        const {data:assurance,error:assuranceError}=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if(assuranceError) throw assuranceError;
        if(assurance?.currentLevel==='aal2'){
          const {data:allowed,error:e}=await supabase.rpc('is_store_admin_mfa');
          if(e||allowed!==true) throw Error('Não foi possível validar o segundo fator no servidor.');
          if(active)setReady(true);
          return;
        }
        const {data,error:e}=await supabase.auth.mfa.listFactors();
        if(e)throw e;
        const available=(data?.totp||[]).filter(f=>f.status==='verified');
        if(active){setFactors(available);setFactorId(available[0]?.id||'');if(!available.length)setError('Cadastre primeiro o Google Authenticator no Nexora Studio.');}
      }catch(e){if(active)setError(e.message||'Não foi possível verificar a segurança.');}
      finally{if(active)setLoading(false);}
    };
    check();
    const {data:listener}=supabase.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setReady(false);onClose();}});
    return ()=>{active=false;listener.subscription.unsubscribe();};
  },[]);
  const verify=async(e)=>{
    e.preventDefault();
    if(loading||!factorId||!/^\d{6}$/.test(code))return;
    setLoading(true);setError('');
    try{
      const {error:e}=await supabase.auth.mfa.challengeAndVerify({factorId,code});
      if(e)throw e;
      const {data:allowed,error:rpcError}=await supabase.rpc('is_store_admin_mfa');
      if(rpcError||allowed!==true)throw Error('Segundo fator não confirmado pelo servidor.');
      setReady(true);
    }catch(e){setCode('');setError(e.message||'Código inválido. Tente novamente.');}
    finally{setLoading(false);}
  };
  if(ready)return renderAdmin(onClose);
  return <div className="modal-backdrop auth-backdrop"><section className="auth-modal auth-easy" role="dialog" aria-modal="true" aria-labelledby="admin-mfa-title">
    <button className="modal-close auth-close" onClick={onClose} aria-label="Fechar"><X/></button>
    <div className="auth-icon"><LockKeyhole size={22}/></div>
    <h2 id="admin-mfa-title">Google Authenticator</h2>
    <p className="auth-subtitle">Confirme o código de seis dígitos do autenticador cadastrado na Nexora.</p>
    <form className="auth-form" onSubmit={verify}>
      {factors.length>1&&<label>Autenticador<select value={factorId} onChange={e=>setFactorId(e.target.value)}>{factors.map(f=><option key={f.id} value={f.id}>{f.friendly_name||'Autenticador'}</option>)}</select></label>}
      {factorId&&<label>Código de segurança<span className="auth-input"><input autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} required/></span></label>}
      {error&&<p className="auth-error" role="alert">{error}</p>}
      <button className="button-primary full-button" type="submit" disabled={loading||!factorId||code.length!==6}>{loading?'Verificando…':'Verificar e entrar'}</button>
      <button className="button-quiet full-button" type="button" onClick={onClose}>Voltar</button>
    </form>
  </section></div>;
}
