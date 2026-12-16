import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import DownloadOptions from './DownloadOptions.jsx';
import { supabase } from '../lib/supabase.js';

const premiumSizes = [
  { id: '4k', label: '4K — 3840 × 2160' },
  { id: 'mobile', label: 'Mobile — 1080 × 1920' }
];
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export default function WallpaperEditionOptions({
  productId, upgrade, onBuy, onRequireSignIn, onSelectionChange, checkoutLoading, buying, checkoutMessage
}) {
  const [selection, setSelection] = useState('hd');
  const [available, setAvailable] = useState({ productId: null, sizes: [] });
  const upgradeId = upgrade?.id;
  const [free4k,setFree4k]=useState(false);
  useEffect(()=>{let live=true;setFree4k(false);setSelection('hd');if(!supabase)return;supabase.from('product_variants').select('size').eq('product_id',productId).eq('size','4k').eq('format','jpg').then(({data})=>{if(live)setFree4k(!!data?.length)});return()=>{live=false}},[productId]);

  useEffect(() => {
    if (!upgradeId || !supabase) return undefined;
    let active = true;
    supabase.from('product_variants').select('size').eq('product_id', upgradeId)
      .then(({ data, error }) => {
        if (active) setAvailable({ productId: upgradeId, sizes: error ? [] : (data ?? []).map((variant) => variant.size) });
      });
    return () => { active = false; };
  }, [upgradeId]);

  const options = available.productId === upgradeId
    ? premiumSizes.filter((option) => available.sizes.includes(option.id)&&!(free4k&&option.id==='4k'))
    : [];
  const premium = options.find((option) => option.id === selection);
  const price = premium ? money.format(upgrade.price) : null;

  return (
    <div className="wallpaper-edition">
      <div className="modal-price" aria-live="polite">{price ?? 'Free'}</div>
      <div className="download-options">
        <label>Size
          <select value={premium?.id ?? (free4k&&selection==='4k'?'4k':'hd')} disabled={checkoutLoading} onChange={(event) => {
            setSelection(event.target.value);
            onSelectionChange(event.target.value);
          }}>
            <option value="hd">HD — 1280 × 720 (Free)</option>
            {free4k&&<option value="4k">4K — 3840 × 2160 (Free)</option>}{options.map((option) => <option key={option.id} value={option.id}>{option.label} (Premium)</option>)}
          </select>
        </label>
        {premium ? <>
          <small>{options.length === 2
            ? 'One purchase unlocks both 4K and Mobile in My Library.'
            : 'Your purchase unlocks this size in My Library.'}</small>
          <button type="button" className="button-primary" disabled={checkoutLoading} onClick={() => onBuy(upgrade)}>
            <CreditCard size={16}/> {buying ? 'Opening checkout…' : 'Buy now · ' + price}
          </button>
          {checkoutMessage && <p className="checkout-message" role="alert">{checkoutMessage}</p>}
        </> : <small>JPG download · Sign-in required</small>}
      </div>
      {!premium && <DownloadOptions productId={productId} free freeSize={free4k&&selection==='4k'?'4k':'hd'} showFreeDetails={false} onRequireSignIn={onRequireSignIn}/>}
    </div>
  );
}
