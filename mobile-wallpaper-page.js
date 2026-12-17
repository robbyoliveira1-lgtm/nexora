import { hairProductPath } from './src/hairRelease.js';
import { cleanWallpaperDescription, isMobileWallpaperId, mobileCollectionCategory, mobileEditionCategory, mobileEditionSuffix, mobileGalleryPath, mobileProductId, mobileSitemapPath, wallpaperPath } from './src/mobile-wallpaper-routes.js';

const origin = 'https://gift-hub.nexora3d.workers.dev';
const siteTitle = 'Mobile Wallpapers for iPhone & Android | Nexora';
const siteDescription = 'Discover portrait phone wallpapers for iPhone and Android. Browse free 4K JPGs and premium 4K editions, from abstract art to calm landscapes.';
const escape = x => String(x).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const json = x => JSON.stringify(x).replace(/</g,'\\u003c');
const absolute = path => origin + path;
const previewURL = (value) => {
  try {
    const url = new URL(value, origin);
    return url.origin === origin && /^\/api\/preview\/mobile-[a-z0-9-]{1,73}\/[a-f0-9-]{36}\.jpg$/.test(url.pathname) ? url.href : null;
  } catch { return null; }
};

async function published(env, id) {
  const url = new URL('/rest/v1/products', env.SUPABASE_URL);
  const filters = {
    is_published:'eq.true',
    category:id ? 'in.('+mobileCollectionCategory+','+mobileEditionCategory+')' : 'eq.'+mobileCollectionCategory,
    select:'id,title,description,cover_image_url,price_cents,currency,category,updated_at',
    order:'created_at.desc,id.asc',
    limit:id ? '2' : '500'
  };
  if (id) filters.id = 'in.('+id+','+id+mobileEditionSuffix+')';
  url.search = new URLSearchParams(filters);
  const result = await fetch(url, { headers:{ apikey:env.SUPABASE_PUBLIC_KEY } });
  if (!result.ok) throw Error('Catalog unavailable');
  return (await result.json()).filter(row => isMobileWallpaperId(row.id));
}

function cleanPreviewTitle(row, edition) { return row.title + (row.price_cents > 0 || edition ? ' | 4K Phone Wallpaper' : ' | Free 4K Phone Wallpaper') + ' | Nexora'; }
function cleanPreviewDescription(row) { return cleanWallpaperDescription(row.description) || 'Discover this portrait wallpaper on Nexora.'; }
function offer(row, canonical, name) {
  return {'@type':'Offer', name, url:canonical, price:(row.price_cents / 100).toFixed(2), priceCurrency:row.currency.toUpperCase(), availability:'https://schema.org/InStock'};
}

function galleryMarkup(rows) {
  return '<main class="phone-gallery"><header class="phone-nav"><a class="phone-wordmark" href="/">nexora</a></header><div class="phone-intro"><h1>Mobile Wallpapers</h1><p>Give your lock screen a new look. Free and premium 4K wallpapers.</p></div><ul class="phone-masonry">' +
    rows.map((row,i) => {
      const image = previewURL(row.cover_image_url);
      const alt = row.title + ' phone wallpaper preview';
      const badge = row.price_cents === 0 ? 'Free 4K' : '4K · $'+(row.price_cents/100).toFixed(2);
      return '<li><a class="phone-pin" href="'+wallpaperPath(row.id)+'"><span class="phone-art" style="aspect-ratio:9/16">'+(image ? '<img src="'+escape(image)+'" alt="'+escape(alt)+'"'+(i>=4?' loading="lazy"':'')+' decoding="async">':'')+'<span class="phone-pin-badge">'+escape(badge)+'</span></span><span class="phone-name">'+escape(row.title)+'</span></a></li>';
    }).join('')+'</ul></main>';
}

function detailMarkup(row, edition, image) {
  let prices = '';
  if (row.price_cents === 0) prices += '<span>Free 4K · 2160 × 3840 JPG</span>';
  if (edition || row.price_cents > 0) prices += '<span> 4K · 2160 × 3840 JPG · $'+((edition ?? row).price_cents/100).toFixed(2)+'</span>';
  return '<main class="phone-gallery"><header class="phone-nav"><a class="phone-wordmark" href="'+mobileGalleryPath+'">Back to Mobile Wallpapers</a></header><div class="phone-intro"><h1>'+escape(row.title)+'</h1><p>'+escape(cleanPreviewDescription(row))+'</p></div><div class="phone-detail-image" style="width:min(480px,100%)">'+(image ? '<img src="'+escape(image)+'" alt="'+escape(row.title+' phone wallpaper preview')+'">' : '')+'</div><p>'+prices+'</p></main>';
}

async function serveSitemap(request, env) {
  const rows = await published(env);
  const headers = {'Content-Type':'application/xml; charset=utf-8','Cache-Control':'public, max-age=120'};
  if (request.method === 'HEAD') return new Response(null, {headers});
  const sitemapRow = (path, image, date) => '<url><loc>'+escape(absolute(path))+'</loc>'+(date ? '<lastmod>'+escape(date)+'</lastmod>' : '')+(image ? '<image:image><image:loc>'+escape(image)+'</image:loc></image:image>' : '')+'</url>';
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    ['/',hairProductPath,mobileGalleryPath].map(path => sitemapRow(path)).join('') +
    rows.map(row => sitemapRow(wallpaperPath(row.id),previewURL(row.cover_image_url),String(row.updated_at || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0])).join('')+'</urlset>';
  return new Response(xml, {headers});
}

export async function serveMobileWallpaperRoute(request, env) {
  const url = new URL(request.url);
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405,headers:{Allow:'GET, HEAD'}});
  try {
    if (url.pathname === mobileSitemapPath) return await serveSitemap(request, env);
    const id = mobileProductId(url.pathname);
    if (!id && url.pathname !== mobileGalleryPath && url.pathname !== mobileGalleryPath+'/') return new Response('Wallpaper not found',{status:404});
    const path = id ? wallpaperPath(id) : mobileGalleryPath;
    const canonical = absolute(path);
    if (url.pathname !== path) return Response.redirect(canonical,301);

    const rows = await published(env,id);
    const row = id && rows.find(x => x.id === id && x.category === mobileCollectionCategory);
    if (id && !row) return new Response('Wallpaper not found',{status:404});
    const edition = row && row.price_cents === 0 ? rows.find(x => x.id === id+mobileEditionSuffix && x.category === mobileEditionCategory && x.price_cents > 0) : null;
    const image = previewURL(row?.cover_image_url ?? rows[0]?.cover_image_url);
    const title = row ? cleanPreviewTitle(row,edition) : siteTitle;
    const description = row ? cleanPreviewDescription(row) : siteDescription;
    const schema = row
      ? {'@context':'https://schema.org','@type':'Product',name:row.title,description,sku:id,brand:{'@type':'Brand',name:'Nexora'},
        ...(image ? {image:[image]} : {}), offers:[offer(row,canonical,row.price_cents === 0 ? 'Free 4K JPG' : '4K JPG'),...(edition ? [offer(edition,canonical,'4K JPG')] : [])]}
      : {'@context':'https://schema.org','@type':'CollectionPage',name:'Mobile Wallpapers',url:canonical,description,mainEntity:{'@type':'ItemList',itemListElement:rows.map((x,i)=>({'@type':'ListItem',position:i+1,url:absolute(wallpaperPath(x.id)),name:x.title}))}};

    const shell = await env.ASSETS.fetch(new Request(new URL('/',url),{headers:{Accept:'text/html'}}));
    if (!shell.ok || !shell.headers.get('Content-Type')?.includes('text/html')) throw Error('Storefront shell unavailable');
    const headers = new Headers(shell.headers);
    for (const h of ['Content-Length','ETag','Last-Modified']) headers.delete(h);
    headers.set('Cache-Control','public, max-age=120');
    if (request.method === 'HEAD') return new Response(null,{headers});

    const attribute = value => ({ element(e){e.setAttribute('content',value);} });
    return new HTMLRewriter()
      .on('title',{element(e){e.setInnerContent(title);}})
      .on('meta[name="description"]',attribute(description))
      .on('meta[property="og:title"]',attribute(title))
      .on('meta[property="og:description"]',attribute(description))
      .on('meta[name="twitter:title"]',attribute(title))
      .on('meta[name="twitter:description"]',attribute(description))
      .on('head',{element(e){e.append('<link rel="canonical" href="'+canonical+'"><meta property="og:url" content="'+canonical+'">'+(image ? '<meta property="og:image" content="'+escape(image)+'"><meta name="twitter:image" content="'+escape(image)+'">' : '')+'<script type="application/ld+json">'+json(schema)+'</script>', {html:true});}})
      .on('#root',{element(e){e.setInnerContent(row ? detailMarkup(row,edition,image) : galleryMarkup(rows),{html:true});}})
      .transform(new Response(shell.body,{headers}));
  } catch {
    return new Response('Temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}});
  }
}

