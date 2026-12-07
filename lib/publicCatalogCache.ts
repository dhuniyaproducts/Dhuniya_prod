export type CachedPublicProduct = {
  id: number;
  name: string;
  nameTamil?: string;
  nameSinhala?: string;
  unit: string;
  price: number;
  active: boolean;
  imageUrl?: string;
  images?: string[];
  description?: string;
  contents?: string;
  parentId?: number;
};

const CACHE_KEY = "duniya_public_catalog_v1";
const CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes stale-while-revalidate window

let memoryCatalog: { items: CachedPublicProduct[]; timestamp: number } | null = null;

export function readPublicCatalogCache(): CachedPublicProduct[] | null {
  const now = Date.now();
  if (memoryCatalog && now - memoryCatalog.timestamp < CACHE_TTL_MS) {
    return memoryCatalog.items;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Array.isArray(parsed.items) &&
      typeof parsed.timestamp === "number" &&
      now - parsed.timestamp < CACHE_TTL_MS
    ) {
      memoryCatalog = { items: parsed.items, timestamp: parsed.timestamp };
      return parsed.items;
    }
  } catch {
    // Ignore restricted sessionStorage environments
  }
  return null;
}

export function writePublicCatalogCache(items: CachedPublicProduct[]): void {
  const payload = { items, timestamp: Date.now() };
  memoryCatalog = payload;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota or privacy mode errors
  }
}
