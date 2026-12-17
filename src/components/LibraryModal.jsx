import { useEffect, useState } from 'react';
import { Download, LibraryBig, LoaderCircle, X } from 'lucide-react';
import DownloadOptions from './DownloadOptions.jsx';
import { supabase } from '../lib/supabase.js';

export default function LibraryModal({ user, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!supabase || !user) {
        setLoading(false);
        return;
      }
      const { data, error: queryError } = await supabase
        .from('download_entitlements')
        .select('id, product_id, created_at, products(title, category)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (!active) return;
      if (queryError) setError(queryError.message);
      else setItems(data ?? []);
      setLoading(false);
    };
    load();
    return () => { active = false; };
  }, [user]);

  const download = async (productId) => {
    if (!supabase) return;
    setBusyId(productId);
    setError('');
    try {
      const { data, error: functionError } = await supabase.functions.invoke('create-download-link', {
        body: { productId }
      });
      if (functionError) throw functionError;
      if (!data?.url) throw new Error('A secure download link could not be created.');
      window.location.assign(data.url);
    } catch (err) {
      setError(err.message || 'Download failed. Please try again.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="modal-backdrop library-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="library-modal" role="dialog" aria-modal="true" aria-labelledby="library-title">
        <div className="library-head">
          <div><div className="auth-icon"><LibraryBig size={21}/></div><div className="section-kicker">YOUR PURCHASES</div><h2 id="library-title">My library</h2><p>Digital products linked to your account.</p></div>
          <button className="modal-close" onClick={onClose} aria-label="Close library"><X/></button>
        </div>
        {loading ? <div className="library-loading"><LoaderCircle className="spin" size={20}/> Loading your purchases...</div> :
          items.length ? <div className="library-items">{items.map((item) => <article className="library-item" key={item.id}><div><strong>{item.products?.title ?? item.product_id}</strong><small>{item.products?.category ?? 'Digital download'} · Purchased {new Date(item.created_at).toLocaleDateString('en-US')}</small></div><DownloadOptions productId={item.product_id} wallpaper={['ai','mobile-wallpaper','mobile-wallpaper-edition','club-wallpaper'].includes(item.products?.category)}/></article>)}</div> :
          <div className="library-empty"><LibraryBig size={30}/><strong>Your library is empty</strong><span>Completed purchases will appear here after payment is verified.</span></div>
        }
        {error && <p className="auth-error" role="alert">{error}</p>}
        <p className="library-footnote">Download links are private and expire after five minutes.</p>
      </section>
    </div>
  );
}

