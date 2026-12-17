import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { isMobileWallpaperId } from '../mobile-wallpaper-routes.js';
import { supabase } from '../lib/supabase.js';

const sizes = {
  original: 'Original — maximum quality',
  '4k': '4K — 3840 × 2160',
  fhd: 'Full HD — 1920 × 1080',
  hd: 'HD — 1280 × 720',
  mobile: 'Mobile — 1080 × 1920'
};

async function convertWallpaper(source, format, portrait, target4k) {
  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement('canvas');
  canvas.width = target4k ? (portrait ? 2160 : 3840) : 1280;
  canvas.height = target4k ? (portrait ? 3840 : 2160) : 720;
  try {
    const context = canvas.getContext('2d');
    if (!context || !bitmap.width || !bitmap.height) {
      throw new Error('The source image is unavailable.');
    }
    context.imageSmoothingQuality = 'high';
    const scale=Math.max(canvas.width/bitmap.width,canvas.height/bitmap.height);
    context.drawImage(bitmap,(canvas.width-bitmap.width*scale)/2,(canvas.height-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale);
  } finally {
    bitmap.close();
  }
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.95));
  if (!blob || blob.type !== mime) throw new Error('Image conversion failed.');
  return blob;
}

export default function DownloadOptions({ productId, free = false, wallpaper = free, clubFormat = null, showFreeDetails = true, buttonLabel = 'Download', buttonAriaLabel, onRequireSignIn }) {
  const portrait = isMobileWallpaperId(productId);
  const labels = portrait ? { ...sizes, hd:'HD — 720 × 1280', '4k':'4K — 2160 × 3840' } : sizes;
  const [variants, setVariants] = useState([]);
  const [selection, setSelection] = useState({ size: 'original', format: 'original' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!free && !clubFormat);
  const { size, format } = clubFormat ? {size:'4k',format:clubFormat.replace('fhd:','')} : free ? { size:'4k', format:'jpg' } : selection;

  useEffect(() => {
    if (free || clubFormat || !supabase) return;
    let active = true;
    supabase.from('product_variants').select('size,format').eq('product_id', productId)
      .then(({ data, error }) => {
        if (!active) return;
        const list = data ?? [];
        if (wallpaper) {
          const native=list.filter(item=>item.size==='4k'&&['jpg','png'].includes(item.format));
          const source=['original','fhd','hd','mobile'].flatMap(size=>list.filter(item=>item.size===size)).find(item=>item.format!=='zip');
          const options=native.length?native:source?[{size:'4k',format:'jpg',source}]:[];
          setVariants(options);if(options.length)setSelection(options[0]);
          if(error)setError('Download options unavailable.');setLoading(false);return;
        }
        const canConvert = !portrait && list.some(item => item.size === 'fhd' && item.format === 'png');
        const virtualHd = canConvert
          ? ['jpg', 'png'].filter((format) => !list.some((item) => item.size === 'hd' && item.format === format))
            .map((format) => ({ size: 'hd', format, virtual: true }))
          : [];
        setVariants([...list, ...virtualHd]);
        const first = list.find(item => item.size === 'original') ?? list[0];
        if (first) setSelection(first);
        if (error) setError('Download options unavailable.');
        setLoading(false);
      });
    return () => { active = false; };
  }, [free, productId, portrait, wallpaper, clubFormat]);

  async function download() {
    setBusy(true);
    setError('');
    try {
      const session = supabase ? (await supabase.auth.getSession()).data.session : null;
      const token = session?.access_token;
      if (!token || session.user?.is_anonymous) {
        if (onRequireSignIn) { onRequireSignIn(); return; }
        throw new Error('Sign in to download this file.');
      }
      let convert = clubFormat?.startsWith('fhd:') || (!free && (selection.virtual === true || Boolean(selection.source)));
      const sourceVariant = clubFormat?.startsWith('fhd:') ? {size:'fhd',format} : selection.source || (convert ? {size:'fhd',format:'png'} : {size,format});
      const base=location.origin==='https://nexora3d.pages.dev'?'https://gift-hub.nexora3d.workers.dev':'';
      const requestVariant = (variant) => fetch(base+'/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ productId, ...variant })
      });
      let response=await requestVariant({size:sourceVariant.size,format:sourceVariant.format});
      if(clubFormat==='jpg' && [403,404].includes(response.status)){response=await requestVariant({size:'4k',format:'png'});}
      if(free && wallpaper && [403,404].includes(response.status)){response=await requestVariant({size:'hd',format:'jpg'});convert=response.ok;}
      if (response.status === 401 && onRequireSignIn) { onRequireSignIn(); return; }
      if (!response.ok) throw new Error('Download unavailable or purchase required.');
      const source = await response.blob();
      const blob = convert ? await convertWallpaper(source, format, portrait, wallpaper) : source;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = convert ? productId + (wallpaper ? (portrait ? '-2160x3840.' : '-3840x2160.') : '-1280x720.') + format :
        response.headers.get('Content-Disposition')?.match(/filename="([^"]+)"/)?.[1] ?? productId + '-' + size;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  const formats = variants.filter(item => item.size === size);
  return <div className="download-options">
    {(free || clubFormat) ? (showFreeDetails && <small>{portrait ? '4K · 2160 × 3840' : '4K · 3840 × 2160'}{free && ' · JPG'}{(free || clubFormat?.startsWith('fhd:')) && ' · Older images may be upscaled'}</small>) :
      loading ? <small>Loading formats…</small> :
      variants.length === 0 ? <small>No files available yet.</small> : <>
        {!wallpaper && <label>Size<select value={size} disabled={busy} onChange={event => setSelection(variants.find(item => item.size === event.target.value))}>
          {Object.keys(sizes).filter(option => variants.some(item => item.size === option))
            .map(option => <option key={option} value={option}>{labels[option]}</option>)}
        </select></label>}
        {wallpaper && <small>{labels['4k']}{selection.source ? ' · Upscaled from original available file' : ''}</small>}
        <label>Format<select value={format} disabled={busy} onChange={event => setSelection(formats.find((item) => item.format === event.target.value))}>
          {formats.map(item => <option key={item.format} value={item.format}>{item.format === 'original' ? 'Original file' : item.format.toUpperCase()}</option>)}
        </select></label>
      </>}
    {(free || clubFormat || variants.length > 0) && <button type="button" className="button-primary" disabled={busy} aria-busy={busy} aria-label={buttonAriaLabel} onClick={download}>
      <Download size={16} aria-hidden="true"/>{busy ? 'Preparing…' : buttonLabel}
    </button>}
    {error && <p role="alert" className="auth-error">{error}</p>}
  </div>;
}

