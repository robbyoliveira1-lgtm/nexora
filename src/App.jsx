import { hairProductId, hairProductPath } from './hairRelease.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Download,
  Gamepad2, Gem, Image as ImageIcon, Layers3, Menu, Search,
  ShieldCheck, ShoppingBag, Sparkles, Star, WandSparkles, X, CreditCard, Sun, Moon, Send
} from 'lucide-react';
import { categories } from './data/products.js';
import MobileWallpapers from './components/MobileWallpapers.jsx';
import { isMobileGalleryPath, mobileCollectionCategory, mobileEditionCategory, mobileGalleryPath } from './mobile-wallpaper-routes.js';
import CardDescription from './components/CardDescription.jsx';
import DownloadOptions from './components/DownloadOptions.jsx';
import WallpaperEditionOptions from './components/WallpaperEditionOptions.jsx';
import { featuredWallpaper } from './wallpaperRelease.js';
import AdminModal from './components/AdminModal.jsx';
import AdminMfaGate from './components/AdminMfaGate.jsx';
import AuthModal from './components/AuthModal.jsx';
import LibraryModal from './components/LibraryModal.jsx';
import ClubPremium from './components/ClubPremium.jsx';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';

const money = (value) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

function ProductArt({ art }) {
  return (
    <div className={`product-art art-${art}`} aria-hidden="true">
      {art === 'dragon' && <><span className="orb orb-one" /><span className="dragon-shape">✦</span><span className="art-caption">MYTHIC<br/>CREATURES</span></>}
      {art === 'neon' && <><span className="neon-ring" /><span className="neon-sun" /><span className="art-caption">AFTER<br/>DARK</span></>}
      {art === 'obby' && <><span className="obby-block b1" /><span className="obby-block b2" /><span className="obby-block b3" /><span className="obby-block b4" /><span className="art-caption">BUILD<br/>YOUR WORLD</span></>}
      {art === 'icons' && <><span className="icon-tile t1">✦</span><span className="icon-tile t2">◈</span><span className="icon-tile t3">✧</span><span className="icon-tile t4">⬡</span></>}
      {art === 'fantasy' && <><span className="fantasy-moon">☾</span><span className="fantasy-star s1">✦</span><span className="fantasy-star s2">✧</span><span className="art-caption">DREAM<br/>REALITIES</span></>}
      {art === 'lowpoly' && <><span className="poly p1" /><span className="poly p2" /><span className="poly p3" /><span className="poly p4" /><span className="art-caption">SHAPE<br/>THE WORLD</span></>}
      <span className="art-glow" />
    </div>
  );
}

function App() {
  const [dayMode,setDayMode]=useState(()=>localStorage.getItem('nexora-site-theme')==='day');
  useEffect(()=>{
    const protectPreview=e=>{const target=e.target;if(target instanceof Element&&target.closest('img, .product-image-button, .phone-art, .phone-detail-image')&&!target.closest('.nx-admin'))e.preventDefault();};
    document.addEventListener('contextmenu',protectPreview,true);
    document.addEventListener('dragstart',protectPreview,true);
    return ()=>{document.removeEventListener('contextmenu',protectPreview,true);document.removeEventListener('dragstart',protectPreview,true);};
  },[]);
  useEffect(()=>{localStorage.setItem('nexora-site-theme',dayMode?'day':'night');document.documentElement.dataset.nexoraTheme=dayMode?'day':'night';return ()=>{delete document.documentElement.dataset.nexoraTheme}},[dayMode]);
  const themeSwitch=<button type="button" className="site-theme-switch" role="switch" aria-checked={dayMode} aria-label="Day mode" title={dayMode?'Switch to night mode':'Switch to day mode'} onClick={()=>setDayMode(v=>!v)}>{dayMode?<Sun size={17}/>:<Moon size={17}/>}<span aria-hidden="true"/></button>;
  const galleryPage = isMobileGalleryPath(window.location.pathname);
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const themeOf = (p) => /\[Anime\]/i.test(p.description) ? 'anime' : /\[Cars\]/i.test(p.description) ? 'cars' : /\[Landscape\]/i.test(p.description) ? 'landscape' : 'other';
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [detailId, setDetailId] = useState(() => new URLSearchParams(window.location.search).get('wallpaper'));
  useEffect(() => { const pop = () => { setDetailId(new URLSearchParams(window.location.search).get('wallpaper')); setSelectedProduct(null); }; window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop); }, []);
  function openProduct(p) { if (p.category === 'ai') { history.pushState(null, '', '/?wallpaper=' + encodeURIComponent(p.id)); setDetailId(p.id); window.scrollTo(0,0); } setSelectedProduct(p); }

  const [wallpaperPreviewSelection, setWallpaperPreviewSelection] = useState(null);
  const [cart, setCart] = useState([]);
  const [catalog, setCatalog] = useState([]);
  useEffect(() => { if (detailId) setSelectedProduct(catalog.find(p => p.id === detailId && p.category === 'ai') || null); }, [detailId, catalog]);
  const [catalogLoading, setCatalogLoading] = useState(Boolean(supabase));
  const [catalogError, setCatalogError] = useState('');
  const [user, setUser] = useState(null);
  useEffect(()=>{
    if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return;
    let cancelled=false;
    async function record(){
      try{
        if(cancelled)return;
        const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
        const key='nexora-daily-visitor';let state=JSON.parse(localStorage.getItem(key)||'null');
        if(state?.day!==day||!state?.id){state={day,id:crypto.randomUUID()};localStorage.setItem(key,JSON.stringify(state));}
        const account=user?.id||'guest';const doneKey='nexora-visit-'+day+'-'+account;
        if(sessionStorage.getItem(doneKey))return;
        const session=user?(await supabase.auth.getSession()).data.session:null;
        if(cancelled)return;
        const base=location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
        const res=await fetch(base+'/api/site/visit',{method:'POST',headers:{'Content-Type':'application/json',...(session?.access_token?{Authorization:'Bearer '+session.access_token}:{})},body:JSON.stringify({visitor:state.id}),keepalive:true});
        if(res.ok)sessionStorage.setItem(doneKey,'1');
      }catch{}
    }
    void record();const timer=setInterval(record,60000);
    return()=>{cancelled=true;clearInterval(timer)};
  },[user?.id]);

  const [authOpen, setAuthOpen] = useState(false);
  const [clubOpen,setClubOpen]=useState(()=>new URLSearchParams(location.search).get('club')==='1');
  const [clubStatus,setClubStatus]=useState(null);
  const [clubOffer,setClubOffer]=useState(null);
  useEffect(()=>{let live=true;setClubStatus(null);if(!supabase)return;
    supabase.rpc('club_offer').then(({data})=>{if(live)setClubOffer(data)});
    if(user&&!user.is_anonymous)supabase.rpc('club_status').then(({data})=>{if(live)setClubStatus(data)});
    return()=>{live=false};
  },[user,clubOpen]);
  const clubItems=useMemo(()=>new Map(clubStatus?.active?(clubOffer?.items||[]).map(p=>[p.id,(p.source_size==='fhd'?'fhd:':'')+(p.format||'jpg')]):[]),[clubStatus,clubOffer]);
  function closeClub(){setClubOpen(false);const url=new URL(location.href);url.searchParams.delete('club');url.searchParams.delete('status');history.replaceState(history.state,'',url);}

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [adminOpen,setAdminOpen]=useState(false);
  const [isAdmin,setIsAdmin]=useState(false);
  useEffect(()=>{let live=true;setIsAdmin(false);if(user&&supabase)supabase.rpc('is_store_admin').then(({data})=>{if(live)setIsAdmin(data===true)});return()=>{live=false}},[user]);
  const [checkoutMode, setCheckoutMode] = useState('');
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [directCheckoutMessage, setDirectCheckoutMessage] = useState('');
  const checkoutInFlight = useRef(false);
  const pendingCheckout = useRef(null);
  const checkoutLoading = Boolean(checkoutMode);

  useEffect(() => { setDirectCheckoutMessage(''); setWallpaperPreviewSelection(null); }, [selectedProduct?.id]);

  useEffect(() => {
    const resetAfterReturn = (event) => {
      if (!event.persisted) return;
      checkoutInFlight.current = false;
      setCheckoutMode('');
    };
    window.addEventListener('pageshow', resetAfterReturn);
    return () => window.removeEventListener('pageshow', resetAfterReturn);
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    let revision=0;
    const refresh=()=>{const current=++revision;return supabase.from('products')
      .select('id,title,description,category,price_cents,cover_image_url,created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active||current!==revision) return;
        if (error) setCatalogError('Não foi possível carregar os produtos.');
        else {setCatalogError('');setCatalog((data ?? []).map((item) => ({
          ...item,
          description: item.id === featuredWallpaper
            ? item.description.replace(/\s*Upscaled 4K UHD \(3840 × 2160, 16:9\)\./, '')
            : item.description,
          price: item.price_cents / 100,
          categoryLabel: categories.find((category) => category.id === item.category)?.label?.toUpperCase() ?? item.category.toUpperCase(),
          art: 'icons',
          format: item.category === 'ai' ? (item.price_cents === 0 ? 'Individual wallpaper · Free 4K JPG' : 'Individual wallpaper · 4K') : 'Digital product'
        })));}
        setCatalogLoading(false);
      });
    };
    const invalidate=()=>{void refresh()};
    const onVisibility=()=>{if(document.visibilityState==='visible')invalidate()};
    invalidate();
    window.addEventListener('nexora-catalog-changed',invalidate);
    window.addEventListener('focus',invalidate);
    document.addEventListener('visibilitychange',onVisibility);
    return () => { active=false;window.removeEventListener('nexora-catalog-changed',invalidate);window.removeEventListener('focus',invalidate);document.removeEventListener('visibilitychange',onVisibility); };
  }, []);

  useEffect(() => {
    if (window.location.pathname !== hairProductPath || catalogLoading) return;
    const model = catalog.find(item => item.id === hairProductId);
    if (model) {
      setSelectedProduct(model);
      requestAnimationFrame(() => document.getElementById('catalog')?.scrollIntoView());
    }
  }, [catalog, catalogLoading]);

  const filteredProducts = useMemo(() => catalog.filter((product) => {
    if (product.category === mobileCollectionCategory || product.category === mobileEditionCategory) return false;
    const matchesCategory = activeCategory === 'all' || (activeCategory === 'free' ? product.price === 0 : product.category === activeCategory);
    const matchesSearch = `${product.title} ${product.description} ${product.categoryLabel}`.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch && (theme === 'all' || themeOf(product) === theme) && (priceFilter === 'all' || (priceFilter === 'free' ? product.price === 0 : product.price > 0));
  }).sort((a,b) => sort === 'price-low' ? a.price-b.price : sort === 'price-high' ? b.price-a.price : sort === 'az' ? a.title.localeCompare(b.title) : new Date(b.created_at)-new Date(a.created_at)), [activeCategory, search, catalog, theme, priceFilter, sort]);

  const addToCart = (product) => setCart((items) => items.some((item) => item.id === product.id) ? items : [...items, product]);
  const fullEdition = selectedProduct?.category === 'ai' && selectedProduct.price === 0
    ? catalog.find((product) => product.id === selectedProduct.id + '-full-edition' && product.category === 'ai' && product.price > 0)
    : undefined;
  const showingPremiumPreview = Boolean(fullEdition && wallpaperPreviewSelection?.productId === selectedProduct?.id && wallpaperPreviewSelection?.size !== 'hd');
  const productPreview = showingPremiumPreview ? fullEdition : selectedProduct;
  const cartTotal = cart.reduce((sum, item) => sum + item.price, 0);

  const handleAccountAction = async () => {
    if (user && supabase) {
      await supabase.auth.signOut();
      return;
    }
    setAuthOpen(true);
  };

  async function startCheckout(products, mode) {
    if (!products.length || checkoutInFlight.current) return;
    const showMessage = mode === 'direct' ? setDirectCheckoutMessage : setCheckoutMessage;
    showMessage('');
    if (!isSupabaseConfigured || !supabase) {
      showMessage('Customer accounts and checkout are not connected yet.');
      return;
    }

    checkoutInFlight.current = true;
    setCheckoutMode(mode);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) throw new Error('Please sign in again before checking out.');
      const { data, error } = await supabase.functions.invoke('create-checkout-session', {
        headers: { Authorization: `Bearer ${token}` },
        body: { items: products.map((product) => ({ productId: product.id, quantity: 1 })) }
      });
      if (error) throw error;
      if (!data?.url) throw new Error('The payment provider did not return a checkout link.');
      window.location.assign(data.url);
    } catch (error) {
      checkoutInFlight.current = false;
      setCheckoutMode('');
      showMessage(error.message || 'Could not start secure card checkout. Please try again.');
      if (mode === 'cart') {
        const dialog = document.getElementById('cart-panel');
        if (dialog && !dialog.open) dialog.showModal();
      }
    }
  }

  function handleCheckout() {
    setCheckoutMessage('');
    if (!cart.length) return;
    if (isSupabaseConfigured && supabase && !user) {
      pendingCheckout.current = { products: cart, mode: 'cart' };
      document.getElementById('cart-panel')?.close();
      setAuthOpen(true);
      return;
    }
    void startCheckout(cart, 'cart');
  }

  function buyNow(product) {
    if (!(product.price > 0) || checkoutInFlight.current) return;
    setDirectCheckoutMessage('');
    if (isSupabaseConfigured && supabase && !user) {
      pendingCheckout.current = { products: [product], mode: 'direct' };
      setAuthOpen(true);
      return;
    }
    void startCheckout([product], 'direct');
  }

  function closeAuth() {
    pendingCheckout.current = null;
    setAuthOpen(false);
  }

  function finishAuth() {
    const pending = pendingCheckout.current;
    closeAuth();
    if (pending) void startCheckout(pending.products, pending.mode);
  }

  function closeProduct() {
    if (checkoutMode !== 'direct') {
      if (detailId) { history.pushState(null, '', '/#catalog'); setDetailId(null); requestAnimationFrame(() => document.getElementById('catalog')?.scrollIntoView()); }
      if (window.location.pathname === hairProductPath) history.replaceState(null, '', '/#catalog');
      setSelectedProduct(null);
    }
  }

  return (
    <div className="site-shell">
      {galleryPage ? <MobileWallpapers catalog={catalog} loading={catalogLoading} error={catalogError} user={user}
        onAccount={handleAccountAction} onDownloadSignIn={() => setAuthOpen(true)} onLibrary={() => setLibraryOpen(true)} buyNow={buyNow}
        busy={checkoutLoading} buying={checkoutMode === 'direct'} checkoutMessage={directCheckoutMessage}
        onSelectionChange={() => setDirectCheckoutMessage('')} authOpen={authOpen} themeSwitch={themeSwitch} clubItems={clubItems} onClub={()=>setClubOpen(true)} /> : <>
      <div className="announcement"><Sparkles size={14} /> A WORLD OF CREATIVE POSSIBILITIES <span>—</span> Digital assets for extraordinary ideas</div>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Nexora home"><span className="brand-mark"><Gem size={21} /></span><span>nex<span className="brand-accent">ora</span><small>THE DIGITAL GOODS STORE</small></span></a>
        <nav className={mobileMenu ? 'nav-links nav-open' : 'nav-links'}>
          <a href="/#catalog" onClick={() => setMobileMenu(false)}>Explore</a>
          <a href="/#categories" onClick={() => setMobileMenu(false)}>Categories</a><a href="#catalog" onClick={() => {setActiveCategory("free");setTheme("all");setPriceFilter("all");setSearch("");setMobileMenu(false);}}>Free Downloads</a>
          <a href={mobileGalleryPath}>Mobile Wallpapers</a><button className="account-button" onClick={()=>{setMobileMenu(false);setClubOpen(true)}}>Club Premium</button><a href="/#about" onClick={() => setMobileMenu(false)}>About</a>
          <a href="https://t.me/nexorawallpaper" target="_blank" rel="noopener noreferrer" aria-label="Join Nexora Wallpapers on Telegram" style={{display:"inline-flex",alignItems:"center",gap:6,color:"#229ED9",fontWeight:700,whiteSpace:"nowrap"}}><Send size={16} aria-hidden="true" /> Telegram</a>
        </nav>
        <div className="top-actions">{themeSwitch}
          <label className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }); } }} placeholder="Search digital assets..." aria-label="Search products" /></label>
          {user ? <>{isAdmin&&<button className="account-button" onClick={()=>setAdminOpen(true)}>Admin</button>}<button className="account-button" onClick={() => setLibraryOpen(true)}>My Library</button><button className="signout-button" onClick={handleAccountAction}>Sign out</button></> : <button className="account-button" onClick={handleAccountAction}>Sign in</button>}
          <button className="cart-button" onClick={() => document.getElementById('cart-panel')?.showModal()}><ShoppingBag size={17} /><span>Bag</span><b>{cart.length}</b></button>
          <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open menu">{mobileMenu ? <X /> : <Menu />}</button>
        </div>
      </header>

      <main hidden={Boolean(detailId && selectedProduct)}>
        <section className="hero gallery-hero">
          <div className="hero-noise" />
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> THE DIGITAL MARKETPLACE</div>
            <h1>Discover <span>4K Wallpapers.</span></h1>
            <p>Explore free and premium 4K wallpapers for desktop and mobile, plus creative digital assets.</p>
            <div className="hero-buttons"><a className="button-primary" href="#catalog">Explore collection <ArrowRight size={17} /></a><a className="button-quiet" href="#about">About Nexora <ArrowUpRight size={16} /></a></div>
            <a className="phone-gallery-entry" href={mobileGalleryPath}>Explore mobile wallpapers <ArrowUpRight size={15} aria-hidden="true" /></a>
            <div className="hero-proof"><div className="proof-avatars"><i>✦</i><i>◈</i><i>✧</i></div><span><strong>Made for creators worldwide</strong><br/>USD pricing • Card payments only</span></div>
          </div>
          <div className="hero-visual" aria-label="Abstract digital artwork">
            <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
            <div className="hero-glass"><div className="glass-top"><span>NEXORA / COLLECTION 001</span><Sparkles size={16}/></div><div className="hero-crystal">✧</div><div className="glass-bottom"><span>CREATE<br/>WITHOUT LIMITS</span><b>NX—001</b></div></div>
            <div className="float-tag tag-top"><WandSparkles size={15}/> AI GENERATED</div><div className="float-tag tag-bottom"><Layers3 size={15}/> DIGITAL ASSETS</div>
          </div>
          <div className="hero-index"><span>01</span> / 04 <div /></div>
        </section>

        <section className="category-strip" id="categories"><div className="gallery-chips">{[['all','All'],['anime','Anime'],['cars','Cars'],['landscape','Landscapes']].map(([id,label]) => <button key={id} aria-pressed={theme===id} onClick={()=>{setActiveCategory(id==='all'?'all':'ai');setTheme(id);setPriceFilter('all');}}>{label}</button>)}<button onClick={()=>{setActiveCategory('free');setTheme('all');setPriceFilter('free');}}>Free 4K</button><button onClick={()=>{setActiveCategory('ai');setTheme('all');setPriceFilter('paid');}}>Premium 4K</button><a href={mobileGalleryPath}>Mobile</a><button onClick={()=>{setActiveCategory('3d');setTheme('all');setPriceFilter('all');}}>3D Assets</button><button onClick={()=>{setActiveCategory('roblox');setTheme('all');setPriceFilter('all');}}>Roblox</button><button onClick={()=>{setActiveCategory('bundles');setTheme('all');setPriceFilter('all');}}>Bundles</button></div>
          <div className="section-kicker">EXPLORE BY CATEGORY</div>
          <div className="category-list">
            <button onClick={() => {setActiveCategory('ai');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon purple"><ImageIcon /></span><span>Wallpapers<small>Individual digital artworks</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('3d');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon blue"><Layers3 /></span><span>3D Assets<small>Models & environments</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('roblox');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon pink"><Gamepad2 /></span><span>Roblox<small>Build experiences</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('bundles');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon gold"><Gem /></span><span>Bundles<small>More value in one pack</small></span><ArrowUpRight size={16}/></button>
          </div>
        </section>

        <section className="catalog section-wrap" id="catalog">
          {!search && theme==='all' && activeCategory==='all' && priceFilter==='all' && catalog.some(p=>p.category==='ai' && p.cover_image_url) && <section className="gallery-feature"><div className="section-kicker">FEATURED WALLPAPER</div>{catalog.filter(p=>p.category==='ai' && p.cover_image_url).slice(0,1).map(p=><button key={p.id} onClick={()=>openProduct(p)}><img src={p.cover_image_url} alt={p.title}/><span>{p.title}</span></button>)}<div className="section-kicker">RECENT WALLPAPERS</div><div className="gallery-recent">{catalog.filter(p=>p.category==='ai' && p.cover_image_url).slice(1,5).map(p=><button key={p.id} onClick={()=>openProduct(p)}><img src={p.cover_image_url} alt=""/><span>{p.title}</span></button>)}</div></section>}<div className="catalog-heading"><div><div className="section-kicker">THE NEXORA COLLECTION</div><h2>Find your next <span>inspiration.</span></h2><p>Curated digital goods to bring your projects to life.</p></div><a className="view-all" href="#catalog" onClick={() => {setActiveCategory('all');setTheme('all');setPriceFilter('all');setSearch('');}}>View full collection <ArrowUpRight size={16}/></a></div>
          <div className="filter-row">
            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',flex:1}}>
              <label className="search-box" style={{display:'flex',flex:'1 1 180px',maxWidth:340}}><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search wallpapers and assets..." aria-label="Search collection"/></label>
              <button className="account-button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>Filters{(activeCategory!=='all'||theme!=='all'||priceFilter!=='all'||sort!=='newest')?' •':''} <ChevronDown size={15}/></button>
            </div>
            <span className="result-count">{filteredProducts.length} PRODUCTS</span>
          </div>
          {filtersOpen && <div style={{display:'flex',flexWrap:'wrap',gap:12,padding:16,marginBottom:18,border:'1px solid #352945',borderRadius:12,background:'#171320'}}>
            {[['Category',activeCategory,setActiveCategory,categories.map(c=>[c.id,c.label])],['Theme',theme,setTheme,[['all','All themes'],['anime','Anime'],['cars','Cars'],['landscape','Landscapes'],['other','Other']]],['Price',priceFilter,setPriceFilter,[['all','Any price'],['free','Free'],['paid','Paid']]],['Sort',sort,setSort,[['newest','Newest'],['az','Name A–Z'],['price-low','Lowest price'],['price-high','Highest price']]]].map(([label,value,change,options])=><label key={label} style={{display:'grid',gap:5,flex:'1 1 130px',fontSize:12}}>{label}<select value={value} onChange={e=>change(e.target.value)} style={{background:'#100d18',color:'#eee',padding:9,border:'1px solid #453555',borderRadius:6}}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>)}
            <button className="button-quiet" onClick={()=>{setActiveCategory('all');setTheme('all');setPriceFilter('all');setSort('newest');setSearch('');}}>Reset</button>
          </div>}
          {catalogError && <p className="auth-error" role="alert">{catalogError}</p>}
          {catalogLoading ? <div className="empty-state">Carregando produtos...</div> : filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product) => <article className={`product-card ${product.category === 'ai' ? 'wallpaper-card' : ''}`} key={product.id}>
            <button className="product-image-button" onClick={() => openProduct(product)} aria-label={`Ver ${product.title}`}>{product.cover_image_url ? <img className="product-cover" src={product.cover_image_url} alt={product.title} loading="lazy" /> : <ProductArt art={product.art}/>} {product.category==='ai' ? <span className="product-badge">{product.price===0?'Free 4K':'Premium'}</span> : product.badge && <span className="product-badge">{product.badge}</span>}<span className="quick-view">View wallpaper <ArrowUpRight size={14}/></span></button>
            <div className="product-meta"><span>{product.categoryLabel}</span><span className="rating"><Star size={12} fill="currentColor"/> NEW</span></div>
            {product.id === hairProductId ? <a className="product-title" href={hairProductPath}>{product.title}</a> : <button className="product-title" onClick={() => openProduct(product)}>{product.title}</button>}<CardDescription text={product.description.replace(/^\[(Anime|Cars|Landscape)\]\s*/i, '')} />
            <div className="product-bottom"><div><strong>{product.price === 0 ? "Free" : money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div><button className="add-button" onClick={() => product.price === 0 ? openProduct(product) : addToCart(product)} aria-label={product.price === 0 ? `Download ${product.title}` : `Add ${product.title} to bag`}>{product.price === 0 ? <Download size={17}/> : <ShoppingBag size={17}/>}</button></div>
          </article>)}</div> : <div className="empty-state">No products available in this collection yet.</div>}
        </section>

        <section className="creator-banner" id="about"><svg className="banner-decoration" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path fill="currentColor" d="M50 0 59 33 85 15 67 41 100 50 67 59 85 85 59 67 50 100 41 67 15 85 33 59 0 50 33 41 15 15 41 33Z"/></svg><div className="banner-content"><div className="section-kicker">MADE FOR CREATORS</div><h2>Your next big project<br/>deserves <span>great resources.</span></h2><p>Nexora brings together digital tools and creative resources to expand what you can make.</p><a className="button-primary" href="#catalog">Discover products <ArrowRight size={17}/></a></div><div className="banner-side"><div className="banner-stat"><strong>01</strong><span>One place<br/>to create</span></div><div className="banner-stat"><strong>∞</strong><span>Endless ways<br/>to explore</span></div></div></section>

        <section className="trust-row"><div><ShieldCheck/><span><strong>Clear product details</strong><small>Know exactly what each product includes</small></span></div><div><Download/><span><strong>Digital products</strong><small>Digital files, ready to download</small></span></div><div><WandSparkles/><span><strong>Built for creators</strong><small>Resources for original projects</small></span></div></section>
      </main>

      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Gem size={19}/></span><span>nex<span className="brand-accent">ora</span><small>THE DIGITAL GOODS STORE</small></span></a><span>© 2026 Nexora. Made for creators everywhere.</span><a href="https://t.me/nexorawallpaper" target="_blank" rel="noopener noreferrer" aria-label="Join Nexora Wallpapers on Telegram" style={{display:"inline-flex",alignItems:"center",gap:6,color:"#229ED9",fontWeight:700,whiteSpace:"nowrap"}}><Send size={16} aria-hidden="true" /> Join our Telegram</a><a href="#catalog">Back to top ↑</a></footer>

      </>}
      {!galleryPage && selectedProduct && <div className={detailId ? "wallpaper-detail-page" : "modal-backdrop product-preview-backdrop"} onClick={detailId ? undefined : closeProduct}><section className={detailId ? "product-modal wallpaper-detail-layout" : "product-modal"} onClick={(e) => e.stopPropagation()}>{detailId && <div className="wallpaper-detail-header"><button className="button-quiet" onClick={closeProduct}>← Browse wallpapers</button><h1>{selectedProduct.title}</h1>{catalog.filter(p=>p.category==='ai' && p.id!==selectedProduct.id && p.cover_image_url).slice(0,1).map(p=><button key={p.id} className="account-button" onClick={()=>openProduct(p)}>Next wallpaper →</button>)}</div>}<button className="modal-close" onClick={closeProduct} disabled={checkoutMode === 'direct'} aria-label="Close"><X/></button>{productPreview?.cover_image_url ? <img className="modal-cover" src={productPreview.cover_image_url} alt={selectedProduct.title + (showingPremiumPreview ? ' — watermarked premium preview' : '')} /> : <ProductArt art={selectedProduct.art}/>}<div className="modal-info"><div className="section-kicker">{selectedProduct.categoryLabel}</div><h2>{selectedProduct.title}</h2><p>{selectedProduct.description.replace(/^\[(Anime|Cars|Landscape)\]\s*/i, '')}</p><span className="modal-format">{selectedProduct.format}</span>{selectedProduct.price === 0 && selectedProduct.category === 'ai' ? <WallpaperEditionOptions
          key={selectedProduct.id}
          productId={selectedProduct.id}
          upgrade={fullEdition}
          onRequireSignIn={() => setAuthOpen(true)}
          onBuy={buyNow}
          onSelectionChange={(size) => {
            setDirectCheckoutMessage('');
            setWallpaperPreviewSelection({ productId: selectedProduct.id, size });
          }}
          checkoutLoading={checkoutLoading}
          buying={checkoutMode === 'direct'}
          checkoutMessage={directCheckoutMessage}
        /> : <>
          <div className="modal-price">{selectedProduct.price === 0 ? 'Free' : money(selectedProduct.price)}</div>
          {clubItems.has(selectedProduct.id) && selectedProduct.category==='ai' ? <DownloadOptions productId={selectedProduct.id} wallpaper clubFormat={clubItems.get(selectedProduct.id)} buttonLabel="Download with Club" onRequireSignIn={()=>setAuthOpen(true)}/> : selectedProduct.price === 0 ? <DownloadOptions key={selectedProduct.id} productId={selectedProduct.id} onRequireSignIn={() => setAuthOpen(true)}/> : <>
            <div className="product-purchase-actions">
              <button className="button-primary" onClick={() => {addToCart(selectedProduct);closeProduct();}} disabled={checkoutLoading}>Add to bag <ShoppingBag size={17}/></button>
              {selectedProduct.price > 0 && <button className="button-quiet buy-now-button" onClick={() => buyNow(selectedProduct)} disabled={checkoutLoading}>{checkoutMode === 'direct' ? 'Opening checkout…' : 'Buy now'} <CreditCard size={17}/></button>}
            </div>
            {directCheckoutMessage && <p className="checkout-message" role="alert">{directCheckoutMessage}</p>}
          </>}
        </>}</div>{detailId && <section className="wallpaper-related"><h2>Related wallpapers</h2><div className="product-grid">{catalog.filter(p=>p.category==='ai' && p.id!==selectedProduct.id && p.cover_image_url).sort((a,b)=>Number(themeOf(b)===themeOf(selectedProduct))-Number(themeOf(a)===themeOf(selectedProduct))).slice(0,12).map(p=><button className="product-image-button" key={p.id} onClick={()=>openProduct(p)}><img className="product-cover" src={p.cover_image_url} alt={p.title} loading="lazy"/><span className="quick-view">{p.title}</span></button>)}</div></section>}</section></div>}

      {adminOpen && isAdmin && <AdminMfaGate onClose={()=>{setAdminOpen(false);window.dispatchEvent(new Event('nexora-catalog-changed'))}} renderAdmin={close=><AdminModal onClose={close}/>}/>}
      {clubOpen && !authOpen && <ClubPremium user={user} status={clubStatus} offer={clubOffer} onClose={closeClub} onSignIn={()=>setAuthOpen(true)}/>}
      {authOpen && <AuthModal onClose={closeAuth} onAuthenticated={finishAuth} checkoutRequested={Boolean(pendingCheckout.current)} />}
      {libraryOpen && user && <LibraryModal user={user} onClose={() => setLibraryOpen(false)} />}

      <dialog className="cart-dialog" id="cart-panel"><div className="cart-head"><div><span className="section-kicker">NEXORA</span><h2>Your bag</h2></div><button className="modal-close" onClick={() => document.getElementById('cart-panel')?.close()}><X/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.id}><div><strong>{item.title}</strong><small>{item.categoryLabel}</small></div><b>{money(item.price)}</b><button onClick={() => setCart((items) => items.filter((entry) => entry.id !== item.id))} aria-label={`Remove ${item.title}`}><X size={16}/></button></div>)}</div><div className="cart-total"><span>Subtotal</span><strong>{money(cartTotal)}</strong></div><p className="cart-notice">Secure checkout is designed for USD card payments. Card details are entered on the payment provider's hosted checkout — Nexora never stores card numbers.</p>{checkoutMessage && <p className="checkout-message" role="alert">{checkoutMessage}</p>}<button className="button-primary full-button" onClick={handleCheckout} disabled={checkoutLoading}>{checkoutMode === 'cart' ? 'Connecting to checkout...' : 'Checkout with card'}</button><button className="continue-button" onClick={() => document.getElementById('cart-panel')?.close()}>Continue shopping</button></> : <div className="empty-cart"><ShoppingBag size={32}/><p>Your bag is empty.</p><button className="button-primary" onClick={() => document.getElementById('cart-panel')?.close()}>Browse products</button></div>}</dialog>
    </div>
  );
}

export default App;

