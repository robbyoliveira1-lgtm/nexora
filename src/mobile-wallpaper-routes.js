export const mobileGalleryPath = '/mobile-wallpapers';
export const mobileSitemapPath = '/sitemap.xml';
export const mobileCollectionCategory = 'mobile-wallpaper';
export const mobileEditionCategory = 'mobile-wallpaper-edition';
export const mobileEditionSuffix = '-4k';

export function isMobileWallpaperId(id) {
  return typeof id === 'string' && /^mobile-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length <= 80;
}

export function wallpaperPath(id) {
  return isMobileWallpaperId(id) ? mobileGalleryPath + '/' + id : mobileGalleryPath;
}

export function mobileProductId(pathname) {
  const prefix = mobileGalleryPath + '/';
  if (!pathname.startsWith(prefix)) return null;
  const id = pathname.slice(prefix.length).replace(/\/$/, '');
  return isMobileWallpaperId(id) ? id : null;
}

export function isMobileGalleryPath(pathname) {
  return pathname === mobileGalleryPath || pathname.startsWith(mobileGalleryPath + '/');
}

export function cleanWallpaperDescription(text) {
  return String(text || '').replace(/^\s*(?:\[[^\]\r\n]{1,32}\]\s*)+/, '').trim();
}

export function mobileTag(item) {
  return String(item.description || '').match(/^\s*\[([a-z ]{2,24})\]/i)?.[1] || 'Art';
}


// Sort a copy so the shared catalog is never mutated. Unknown dates go last.
export function newestMobileWallpapers(catalog) {
  const timestamp = item => Date.parse(item.created_at) || 0;
  return catalog.filter(p => p.category === mobileCollectionCategory)
    .sort((a, b) => timestamp(b) - timestamp(a) || a.id.localeCompare(b.id));
}
