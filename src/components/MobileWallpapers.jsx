import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookImage, Check, Gem, Search, Share2, X, Send } from 'lucide-react';
import DownloadOptions from './DownloadOptions.jsx';
import { supabase } from '../lib/supabase.js';
import { cleanWallpaperDescription, mobileCollectionCategory, mobileEditionCategory, mobileEditionSuffix, mobileGalleryPath, mobileProductId, mobileTag, wallpaperPath } from '../mobile-wallpaper-routes.js';
import './MobileWallpapers.css';

const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const ratios = ['9 / 15', '9 / 16', '9 / 13', '9 / 17', '9 / 14', '9 / 16', '9 / 14'];

export default function MobileWallpapers({ catalog, loading, error, user, onAccount, onDownloadSignIn, onLibrary, buyNow, busy, buying, checkoutMessage, onSelectionChange, authOpen, themeSwitch }) {
  const [selectedId, setSelectedId] = useState(() => mobileProductId(window.location.pathname));
  const [search, setSearch] = useState('');
  const [tag, setTag] = useState('All');
  const [tier, setTier] = useState('all');
  const main = useRef(null);
  const back = useRef(null);
  const lastTrigger = useRef(null);
  const dialog = useRef(null);
  const products = useMemo(() => catalog.filter(p => p.category === mobileCollectionCategory), [catalog]);
  const editions = useMemo(() => new Map(catalog.filter(p => p.category === mobileEditionCategory && p.price > 0).map(p => [p.id, p])), [catalog]);
  const tags = useMemo(() => ['All', ...[...new Set(products.map(mobileTag))].sort()], [products]);
  const selected = products.find(p => p.id === selectedId);
  const missing = selectedId && !loading && !error && !selected;
  const shown = products.filter(p => (tag === 'All' || mobileTag(p) === tag)
    && (tier === 'all' || (tier === 'free' && p.price === 0) || (tier === '4k' && (p.price > 0 || editions.has(p.id + mobileEditionSuffix))))
    && [p.title, cleanWallpaperDescription(p.description), mobileTag(p)].some(s => s.toLowerCase().includes(search.trim().toLowerCase())));

  useEffect(() => {
    function onPop() { setSelectedId(mobileProductId(window.location.pathname)); }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    onSelectionChange();
  }, [selectedId]);

  useEffect(() => {
    const body = document.body;
    if (!selected) {
      lastTrigger.current?.focus({ preventScroll: true });
      return;
    }
    const before = body.style.overflow;
    body.style.overflow = 'hidden';
    back.current?.focus({ preventScroll: true });
    return () => { body.style.overflow = before; };
  }, [selected?.id]);

  useEffect(() => {
    if (main.current) main.current.inert = Boolean(selected);
    if (dialog.current) dialog.current.inert = authOpen;
  }, [selected, authOpen]);

  function open(event, id) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    lastTrigger.current = event.currentTarget;
    window.history.pushState({ nexoraMobileDetail: true }, '', wallpaperPath(id));
    setSelectedId(id);
  }

  function close() {
    if (window.history.state?.nexoraMobileDetail) window.history.back();
    else {
      window.history.replaceState(null, '', mobileGalleryPath);
      setSelectedId(null);
    }
  }

  function keyboard(event) {
    if (event.key === 'Escape' && !authOpen) { event.preventDefault(); close(); }
    if (event.key !== 'Tab' || authOpen) return;
    const items = Array.from(dialog.current?.querySelectorAll('button:not(:disabled),a[href],select:not(:disabled),summary') ?? []);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  return <div className="mobile-wallpapers">
    <main ref={main} className="phone-gallery">
      <header className="phone-nav">
        <a href="/" className="phone-wordmark" aria-label="Nexora home"><Gem size={19} aria-hidden="true" />nexora</a>
        <div style={{display:"flex",alignItems:"center",gap:8}}>{themeSwitch}{user ? <button type="button" className="phone-account" onClick={onLibrary}><BookImage size={16} aria-hidden="true" /> My Library</button>
          : <button type="button" className="phone-account" onClick={onAccount}>Sign in</button>}</div>
      </header>
      <div className="phone-intro">
        <span className="phone-eyebrow">NEXORA / POCKET COLLECTION</span>
        <h1>Mobile Wallpapers</h1>
        <p>Give your lock screen a new look. Free HD picks and 4K editions.</p>
        <a href="https://t.me/nexorawallpaper" target="_blank" rel="noopener noreferrer" style={{display:"inline-flex",alignItems:"center",gap:6,color:"#229ED9",fontWeight:700,marginBottom:12}}><Send size={16} aria-hidden="true" /> Join our Telegram</a>
        <label className="phone-search"><Search size={18} aria-hidden="true" /><input aria-label="Search mobile wallpapers" value={search} onChange={e => setSearch(e.target.value)} placeholder="Find your next background..." /></label>
      </div>
      <div className="phone-filters" aria-label="Wallpaper filters">
        <div className="phone-chips" aria-label="Format">
          {[['all', 'All wallpapers'], ['free', 'Free HD'], ['4k', '4K editions']].map(([key, label]) => <button type="button" aria-pressed={tier === key} onClick={() => setTier(key)} key={key}>{label}</button>)}
        </div>
        {tags.length > 1 && <div className="phone-chips" aria-label="Theme">
          {tags.map(key => <button type="button" aria-pressed={tag === key} onClick={() => setTag(key)} key={key}>{key}</button>)}
        </div>}
      </div>
      {loading ? <p className="phone-notice">Loading wallpapers…</p> : error ? <p className="phone-notice" role="alert">Couldn’t load wallpapers. Please refresh to try again.</p>
        : missing ? <p className="phone-notice" role="status">That wallpaper isn’t available. <a href={mobileGalleryPath}>Browse the collection</a></p> : null}
      {!loading && !error && (shown.length ? <ul className="phone-masonry" aria-label="Mobile wallpapers">
        {shown.map((item, index) => <li key={item.id}>
          <a className="phone-pin" href={wallpaperPath(item.id)} onClick={e => open(e, item.id)}>
            <span className="phone-art" style={{ aspectRatio: ratios[index % ratios.length] }}>
              {item.cover_image_url && <img src={item.cover_image_url} alt={item.title + ' phone wallpaper preview'} loading={index < 4 ? 'eager' : 'lazy'} decoding="async" />}
              <span className={item.price === 0 ? 'phone-pin-badge free' : 'phone-pin-badge'}>{item.price === 0 ? 'Free HD' : '4K · ' + money(item.price)}</span>
            </span>
            <span className="phone-name">{item.title}<ArrowUpRight size={13} aria-hidden="true" /></span>
          </a>
          {item.price === 0 && <div className="phone-card-download">
            <DownloadOptions productId={item.id} free showFreeDetails={false}
              onRequireSignIn={onDownloadSignIn} buttonLabel="Download HD" buttonAriaLabel={`Download HD JPG: ${item.title}`} />
          </div>}
        </li>)}
      </ul> : <p className="phone-notice">No wallpapers found.</p>)}
    </main>
    {selected && <div className="phone-overlay" onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <section ref={dialog} className="phone-detail" role="dialog" aria-modal={authOpen ? undefined : 'true'} aria-labelledby="phone-title" onKeyDown={keyboard}>
        <div className="phone-detail-bar">
          <button ref={back} type="button" className="phone-icon" aria-label="Back to wallpapers" onClick={close}><ArrowLeft size={21} aria-hidden="true" /></button>
          <span className="phone-eyebrow">NEXORA WALLPAPERS</span>
          <button type="button" className="phone-icon phone-close" aria-label="Close preview" onClick={close}><X size={21} aria-hidden="true" /></button>
        </div>
        <WallpaperDetail key={selected.id} item={selected} edition={editions.get(selected.id + mobileEditionSuffix)} buyNow={buyNow} busy={busy} buying={buying} checkoutMessage={checkoutMessage} onSelectionChange={onSelectionChange} onDownloadSignIn={onDownloadSignIn} />
      </section>
    </div>}
  </div>;
}

function WallpaperDetail({ item, edition, buyNow, busy, buying, checkoutMessage, onSelectionChange, onDownloadSignIn }) {
  const [quality, setQuality] = useState(item.price === 0 ? 'hd' : '4k');
  const [shareStatus, setShareStatus] = useState('');
  const free = item.price === 0;
  const [free4k, setFree4k] = useState(false);
  useEffect(() => {
    setFree4k(false);
    if (!free || item.category !== mobileCollectionCategory || !supabase) return;
    let active = true;
    supabase.from('product_variants').select('size,format')
      .eq('product_id', item.id).eq('size', '4k').eq('format', 'jpg')
      .then(({ data, error }) => {
        if (active) setFree4k(!error && Boolean(data?.length));
      }, () => { if (active) setFree4k(false); });
    return () => { active = false; };
  }, [free, item.id, item.category]);
  const paid = free ? edition : item;
  const hd = free && quality === 'hd';
  const preview = hd ? item.cover_image_url : paid?.cover_image_url;

  async function share() {
    const url = new URL(wallpaperPath(item.id), window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: item.title + ' | Nexora', url });
      else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url); setShareStatus('Link copied'); }
      else setShareStatus('Share the URL in your address bar.');
    } catch (error) {
      if (error?.name !== 'AbortError') setShareStatus('Share the URL in your address bar.');
    }
  }

  function choose(next) {
    setQuality(next);
    onSelectionChange();
  }

  return <>
    <div className="phone-detail-image">{preview && <img src={preview} alt={item.title + (hd ? ' — Free HD preview' : ' — watermarked 4K preview')} />}</div>
    <div className="phone-detail-copy">
      <div className="phone-detail-title"><div><span className="phone-eyebrow">{mobileTag(item)}</span><h2 id="phone-title">{item.title}</h2></div><button className="phone-icon" type="button" onClick={share} aria-label="Share wallpaper"><Share2 size={19} aria-hidden="true" /></button></div>
      <p>{cleanWallpaperDescription(item.description)}</p>
      {shareStatus && <p role="status" className="phone-share"><Check size={14} aria-hidden="true" /> {shareStatus}</p>}
      {free && paid && <div className="phone-chips phone-qualities" aria-label="Resolution">
        <button type="button" aria-pressed={hd} onClick={() => choose('hd')}>Free HD</button>
        <button type="button" aria-pressed={!hd} onClick={() => choose('4k')}>4K · {money(paid.price)}</button>
      </div>}
      <small className="phone-dimension">{hd ? (free4k ? 'HD · 720 × 1280 / 4K · 2160 × 3840 · JPG' : 'HD · 720 × 1280 · JPG') : '4K · 2160 × 3840 · JPG'}</small>
      <div className="phone-download">
        {hd ? <div style={{ display: 'grid', gap: 8 }}>
          <DownloadOptions key={item.id + '-hd'} productId={item.id} free showFreeDetails={false} buttonLabel="Download HD — Free" onRequireSignIn={onDownloadSignIn} />
          {free4k && <DownloadOptions key={item.id + '-4k'} productId={item.id} free freeSize="4k" showFreeDetails={false} buttonLabel="Download 4K — Free" onRequireSignIn={onDownloadSignIn} />}
        </div> : paid && <button type="button" className="button-primary" onClick={() => buyNow(paid)} disabled={busy}>{buying ? 'Opening checkout…' : 'Buy now · ' + money(paid.price)}</button>}
      </div>
      {checkoutMessage && <p role="alert" className="auth-error">{checkoutMessage}</p>}
      <small className="phone-note">{hd ? 'Free JPG downloads with a Nexora account. No watermark.' : 'The purchased download has no watermark.'}</small>
    </div>
  </>;
}
