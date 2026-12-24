export type ArtAssetKey = 'taichung_park_bg' | 'hero_chibi' | 'boba_spirit';

const ASSET_URLS: Record<ArtAssetKey, string> = {
  taichung_park_bg: './assets/taichung_park_bg.webp',
  hero_chibi: './assets/hero_chibi.png',
  boba_spirit: './assets/boba_spirit.png',
};

const cache: Partial<Record<ArtAssetKey, HTMLImageElement>> = {};
const loaded = new Set<ArtAssetKey>();

export function preloadArtAssets(): void {
  (Object.keys(ASSET_URLS) as ArtAssetKey[]).forEach((key) => {
    if (cache[key]) return;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      loaded.add(key);
    };
    img.src = ASSET_URLS[key];
    cache[key] = img;
  });
}

export function getArtAsset(key: ArtAssetKey): HTMLImageElement | null {
  if (!cache[key]) {
    preloadArtAssets();
  }
  if (!loaded.has(key)) return null;
  const img = cache[key];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
