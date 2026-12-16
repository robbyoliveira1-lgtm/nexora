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

async function convertHd(source, format) {
  const bitmap = await createImageBitmap(source);
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  try {
    const context = canvas.getContext('2d');
    if (!context || bitmap.width !== 1920 || bitmap.height !== 1080) {
      throw new Error('The Full HD source image is unavailable.');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  } finally {
    bitmap.close();
  }
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.95));
  if (!blob || blob.type !== mime) throw new Error('Image conversion failed.');
  return blob;
}

export default function DownloadOptions({ productId, free = false, freeSize = 'hd', showFreeDetails = true, buttonLabel = 'Download', buttonAriaLabel, onRequireSignIn }) {
  const portrait = isMobileWallpaperId(productId);
  const labels = portrait ? { ...sizes, hd:'HD — 720 × 1280', '4k':'4K — 2160 × 3840' } : sizes;
  const [variants, setVariants] = useState([]);
  const [selection, setSelection] = useState({ size: 'original', format: 'original' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(!free);
  const { size, format } = free ? { size: freeSize==='4k'?'4k':'hd', format: 'jpg' } : selection;

  useEffect(() => {
    if (free || !supabase) return;
    let active = true;
    supabase.from('product_variants').select('size,format').eq('product_id', productId)
      .then(({ data, error }) => {
        if (!active) return;
        const list = data ?? [];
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
  }, [free, productId, portrait]);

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
      const convert = !free && selection.virtual === true;
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify({ productId, size: convert ? 'fhd' : size, format: convert ? 'png' : format })
      });
      if (response.status === 401 && onRequireSignIn) { onRequireSignIn(); return; }
      if (!response.ok) throw new Error('Download unavailable or purchase required.');
      const source = await response.blob();
      const blob = convert ? await convertHd(source, format) : source;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = convert ? productId + '-1280x720.' + format :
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
    {free ? (showFreeDetails && <small>{portrait ? 'HD · 720 × 1280 · JPG' : 'HD · 1280 × 720 · JPG'}</small>) :
      loading ? <small>Loading formats…</small> :
      variants.length === 0 ? <small>No files available yet.</small> : <>
        <label>Size<select value={size} disabled={busy} onChange={event => setSelection(variants.find(item => item.size === event.target.value))}>
          {Object.keys(sizes).filter(option => variants.some(item => item.size === option))
            .map(option => <option key={option} value={option}>{labels[option]}</option>)}
        </select></label>
        <label>Format<select value={format} disabled={busy} onChange={event => setSelection(formats.find((item) => item.format === event.target.value))}>
          {formats.map(item => <option key={item.format} value={item.format}>{item.format === 'original' ? 'Original file' : item.format.toUpperCase()}</option>)}
        </select></label>
      </>}
    {(free || variants.length > 0) && <button type="button" className="button-primary" disabled={busy} aria-busy={busy} aria-label={buttonAriaLabel} onClick={download}>
      <Download size={16} aria-hidden="true"/>{busy ? 'Preparing…' : buttonLabel}
    </button>}
    {error && <p role="alert" className="auth-error">{error}</p>}
  </div>;
}
