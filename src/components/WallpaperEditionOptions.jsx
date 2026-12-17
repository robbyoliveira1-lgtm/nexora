import DownloadOptions from './DownloadOptions.jsx';
export default function WallpaperEditionOptions({productId,onRequireSignIn}){
 return <div className="wallpaper-edition"><div className="modal-price">Free</div><small>4K · 3840 × 2160 · JPG</small><DownloadOptions productId={productId} free showFreeDetails={false} buttonLabel="Download 4K" onRequireSignIn={onRequireSignIn}/></div>;
}
