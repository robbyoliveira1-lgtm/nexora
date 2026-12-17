import {useEffect,useState,useMemo} from 'react';
import {Users,Download,Globe,RefreshCw,Crown,CalendarDays,ShoppingCart,DollarSign,PackageCheck} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
import './SiteStatistics.css';
const apiBase=window.location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
const format = n=>new Intl.NumberFormat('pt-BR').format(n??0);
const money = entries => (entries?.length?entries:[{currency:'USD',total_cents:0}]).map(r=>{
 try{return new Intl.NumberFormat('pt-BR',{style:'currency',currency:r.currency}).format(r.total_cents/100);}catch{return r.currency+' '+(r.total_cents/100).toFixed(2);}
}).join(' · ');
const names=new Intl.DisplayNames(['pt-BR'],{type:'region'});
function countryName(code){try{return code==='XX'?'Não identificado':names.of(code)||code;}catch{return code;}}
function dateLabel(s){return s.slice(8,10)+'/'+s.slice(5,7)}
export default function SiteStatistics({items=[]}){
 const [days,setDays]=useState(30),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{let alive=true;const ctrl=new AbortController();setLoading(true);setError('');
  (async()=>{try{const {data:{session}}=await supabase.auth.getSession();if(!session?.access_token)throw Error('Entre novamente no painel.');
   const res=await fetch(apiBase+'/api/admin/site-statistics',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'application/json'},body:JSON.stringify({days}),signal:ctrl.signal});
   if(!res.ok)throw Error('Não foi possível consultar as estatísticas. Verifique a sessão administrativa e tente novamente.');
   const result=await res.json();if(alive)setData(result);
  }catch(e){if(alive)setError(e.message);}finally{if(alive)setLoading(false);}})();
  return()=>{alive=false;ctrl.abort()};
 },[days,revision]);
 const [sales,setSales]=useState(null),[salesError,setSalesError]=useState(''),[salesLoading,setSalesLoading]=useState(true);
 useEffect(()=>{let alive=true;setSalesLoading(true);setSalesError('');setSales(null);
  (async()=>{try{
   const {data,error}=await supabase.rpc('admin_site_sales_statistics',{p_days:days});
   if(error||!data||data.period!==days)throw Error('Não foi possível consultar as compras. Verifique a sessão administrativa.');
   if(alive)setSales(data);
  }catch(e){if(alive)setSalesError(e.message);}finally{if(alive)setSalesLoading(false);}})();
  return()=>{alive=false;};
 },[days,revision]);
 const soldByDay=useMemo(()=>new Map((sales?.daily||[]).map(r=>[r.day,r.purchases])),[sales]);
 const countries=useMemo(()=>{const m=new Map();for(const [kind,list] of [['visitors',data?.visitorsByCountry],['downloads',data?.downloadsByCountry],['subscribers',data?.subscribersByCountry]])for(const r of list||[]){if(!m.has(r.country))m.set(r.country,{country:r.country,visitors:0,downloads:0,subscribers:0});m.get(r.country)[kind]=r.total;}return [...m.values()].sort((a,b)=>b.visitors-a.visitors||b.downloads-a.downloads||b.subscribers-a.subscribers)},[data]);
 const daily=data?.daily||[], today=daily.at(-1)||{}, max=Math.max(1,...daily.flatMap(r=>[r.visitors,r.downloads,soldByDay.get(r.day)||0]));
 const tiles=[['Visitantes hoje',today.visitors,Users],['Visitantes no período',daily.reduce((s,r)=>s+r.visitors,0),CalendarDays],['Assinantes Club ativos',data?.subscribers,Crown],['Downloads hoje',today.downloads,Download],['Downloads no período',daily.reduce((s,r)=>s+r.downloads,0),Download],['Países com visitantes',countries.filter(c=>c.country!=='XX'&&c.visitors>0).length,Globe]];
 return <div className="nx-stats">
  <div className="nx-stat-heading"><div><h1>Estatísticas do site</h1><p>Visitantes, compras, assinantes do Club Premium e downloads do catálogo web.</p></div><div className="nx-stat-controls"><select aria-label="Período" value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>Últimos 7 dias</option><option value={30}>Últimos 30 dias</option><option value={90}>Últimos 90 dias</option></select><button disabled={loading||salesLoading} onClick={()=>setRevision(n=>n+1)}><RefreshCw size={16}/> Atualizar</button></div></div>
  {error&&<p role="alert" className="nx-stat-error">{error}</p>}
  {loading&&<p role="status">Consultando dados reais…</p>}
  <section className="nx-box nx-sales-section">
   <div className="nx-stat-heading"><div><h2>Compras e receita</h2><p className="nx-small">Vendas avulsas confirmadas pelo pagamento do site, no período selecionado.</p></div></div>
   {salesLoading&&<p role="status">Consultando compras…</p>}
   {salesError&&<p role="alert" className="nx-stat-error">{salesError}</p>}
   {sales&&<><div className="nx-stat-tiles nx-sales-tiles">{[
    ['Compras hoje',format(sales.purchasesToday),ShoppingCart],
    ['Compras no período',format(sales.purchases),ShoppingCart],
    ['Receita bruta hoje',money(sales.revenueToday),DollarSign],
    ['Receita bruta no período',money(sales.revenue),DollarSign],
    ['Itens vendidos',format(sales.units),PackageCheck],
    ['Ciclos pagos do Club',format(sales.clubCycles),Crown]
   ].map(([label,value,Icon])=><article key={label} className="nx-box nx-stat-tile"><div><span>{label}</span><Icon size={18}/></div><strong>{value}</strong></article>)}</div>
   <p className="nx-small">Receita bruta de compras avulsas, conforme pedidos pagos registrados; não desconta taxas. Ciclos do Club são contados separadamente pela data de início do período pago, sem estimativa de receita.</p>
   <details><summary>Ver compras por dia</summary><div className="nx-stat-table"><table><thead><tr><th>Data</th><th>Compras confirmadas</th></tr></thead><tbody>{[...sales.daily].reverse().map(r=><tr key={r.day}><td>{dateLabel(r.day)}</td><td>{format(r.purchases)}</td></tr>)}</tbody></table></div></details>
   <h3 style={{fontSize:15,margin:'20px 0 8px'}}>Mais vendidos</h3><div className="nx-stat-table"><table><thead><tr><th>Produto</th><th>Unidades vendidas</th></tr></thead><tbody>{sales.top.length?sales.top.map(r=><tr key={r.product_id}><td>{r.title}</td><td>{format(r.quantity)}</td></tr>):<tr><td colSpan={2}>Nenhuma compra confirmada neste período.</td></tr>}</tbody></table></div></>}
  </section>
  {data&&!error&&<>
   <div className="nx-stat-tiles">{tiles.map(([label,n,Icon])=><article key={label} className="nx-box nx-stat-tile"><div><span>{label}</span><Icon size={18}/></div><strong>{format(n)}</strong></article>)}</div>
   <section className="nx-box"><div className="nx-stat-heading"><h2>Movimento diário</h2><div className="nx-stat-legend"><span><i className="nx-stat-v"/>Visitantes</span><span><i className="nx-stat-d"/>Downloads</span>{sales&&<span><i className="nx-stat-s"/>Compras</span>}</div></div><div className="nx-chart-scroll"><div className="nx-chart" style={{minWidth:Math.max(420,daily.length*24)}}>{daily.map(r=><div key={r.day} className="nx-chart-day" title={dateLabel(r.day)+' · '+format(r.visitors)+' visitantes · '+format(r.downloads)+' downloads'+(sales?' · '+format(soldByDay.get(r.day))+' compras':'')}><div className="nx-chart-bars"><div className="nx-stat-v" style={{height:(r.visitors/max*100)+'%'}}/><div className="nx-stat-d" style={{height:(r.downloads/max*100)+'%'}}/>{sales&&<div className="nx-stat-s" style={{height:((soldByDay.get(r.day)||0)/max*100)+'%'}}/>}</div><small>{dateLabel(r.day)}</small></div>)}</div></div><details><summary>Ver números por dia</summary><div className="nx-stat-table"><table><thead><tr><th>Data</th><th>Visitantes</th><th>Downloads</th>{sales&&<th>Compras</th>}</tr></thead><tbody>{[...daily].reverse().map(r=><tr key={r.day}><td>{dateLabel(r.day)}</td><td>{format(r.visitors)}</td><td>{format(r.downloads)}</td>{sales&&<td>{format(soldByDay.get(r.day))}</td>}</tr>)}</tbody></table></div></details></section>
   <section className="nx-box"><h2>Países</h2><div className="nx-stat-table"><table><thead><tr><th>País</th><th>Visitantes no período</th><th>Downloads no período</th><th>Assinantes ativos</th></tr></thead><tbody>{countries.length?countries.map(r=><tr key={r.country}><td>{countryName(r.country)} {r.country!=='XX'&&<span className="nx-small">({r.country})</span>}</td><td>{format(r.visitors)}</td><td>{format(r.downloads)}</td><td>{format(r.subscribers)}</td></tr>):<tr><td colSpan={4}>Nenhum país registrado ainda.</td></tr>}</tbody></table></div><p className="nx-small">País aproximado da conexão. Assinantes sem localização conhecida aparecem como não identificados.</p></section>
   <section className="nx-box"><h2>Mais baixados</h2><div className="nx-stat-table"><table><thead><tr><th>Produto</th><th>Downloads</th></tr></thead><tbody>{data.top.length?data.top.map(r=><tr key={r.product_id}><td>{items.find(p=>p.id===r.product_id)?.title||r.product_id}</td><td>{format(r.total)}</td></tr>):<tr><td colSpan={2}>Nenhum download registrado ainda.</td></tr>}</tbody></table></div></section>
   <p className="nx-small">Horário de Brasília. A coleta de visitas e downloads começa com a ativação deste painel. Compras usam o histórico de pedidos pagos. Visitantes são navegadores distintos por dia, não pessoas únicas no período. Downloads contam arquivos autorizados e enviados pelo servidor, não salvamentos confirmados no dispositivo.</p>
  </>}
 </div>
}
