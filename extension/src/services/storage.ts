/**
 * Chrome Storage Wrapper — Armazenamento seguro de preferências, cache local e lista de salvos
 */

export interface ActiveProductContext {
  title: string;
  price?: number;
  url: string;
  domain: string;
  updatedAt: number;
  imageUrl?: string;
  marketplace?: string;
  externalId?: string;
  coupon?: string;
}

export interface SavedWatchlistItem {
  id: string;
  name: string;
  targetPrice: number;
  currentBestPrice: number;
  imageUrl?: string;
  savedAt: number;
  categoryName?: string;
  targetReached: boolean;
  storeName?: string;
  affiliateUrl?: string;
  coupon?: string;
  whatsapp?: string;
  email?: string;
}

export async function setDetectedProduct(data: ActiveProductContext): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ activeProduct: data });
  } else {
    localStorage.setItem('activeProduct', JSON.stringify(data));
  }
}

export async function getDetectedProduct(): Promise<ActiveProductContext | null> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('activeProduct');
    return (res.activeProduct as ActiveProductContext) || null;
  }
  const raw = localStorage.getItem('activeProduct');
  return raw ? JSON.parse(raw) : null;
}

/**
 * Persistência Local — Produtos Salvos / Alertas de Preço Pretendido
 */

export async function getSavedProductsFromCache(): Promise<SavedWatchlistItem[]> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('savedWatchlist');
    return (res.savedWatchlist as SavedWatchlistItem[]) || [];
  }
  const raw = localStorage.getItem('savedWatchlist');
  return raw ? JSON.parse(raw) : [];
}

export async function saveProductToCache(item: SavedWatchlistItem): Promise<void> {
  const current = await getSavedProductsFromCache();
  const existingIdx = current.findIndex((p) => p.id === item.id);

  if (existingIdx >= 0) {
    current[existingIdx] = { ...current[existingIdx], ...item, savedAt: Date.now() };
  } else {
    current.unshift(item);
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ savedWatchlist: current });
  } else {
    localStorage.setItem('savedWatchlist', JSON.stringify(current));
  }
}

export async function removeProductFromCache(id: string): Promise<void> {
  const current = await getSavedProductsFromCache();
  const updated = current.filter((p) => p.id !== id);

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ savedWatchlist: updated });
  } else {
    localStorage.setItem('savedWatchlist', JSON.stringify(updated));
  }
}

export async function isProductSaved(id: string): Promise<boolean> {
  const current = await getSavedProductsFromCache();
  return current.some((p) => p.id === id);
}

/**
 * Estado Global do Verificador de Preços (Liga / Desliga)
 */
export async function getVerifierEnabled(): Promise<boolean> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('verifierEnabled');
    return res.verifierEnabled !== false; // Padrão: TRUE (ativado)
  }
  const raw = localStorage.getItem('verifierEnabled');
  return raw !== null ? JSON.parse(raw) : true;
}

export async function setVerifierEnabled(enabled: boolean): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ verifierEnabled: enabled });
  } else {
    localStorage.setItem('verifierEnabled', JSON.stringify(enabled));
  }
}

/**
 * Persistência do Produto Descoberto Ativo (RPC upsert_discovered_product)
 */
export async function setActiveDiscoveredProduct(product: any): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ activeDiscoveredProduct: product });
  } else {
    localStorage.setItem('activeDiscoveredProduct', JSON.stringify(product));
  }
}

export async function getActiveDiscoveredProduct(): Promise<any | null> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('activeDiscoveredProduct');
    return res.activeDiscoveredProduct || null;
  }
  const raw = localStorage.getItem('activeDiscoveredProduct');
  return raw ? JSON.parse(raw) : null;
}

/**
 * Diagnóstico de Perfil do Cliente & Filtragem Consultiva
 */
export interface UserProfileDiagnosis {
  primaryPain: 'colors_matching' | 'fit_sizing' | 'signature_fragrance' | 'capsule_versatility';
  lifestyle: 'casual_home' | 'work_meetings' | 'nightlife_dating';
  priorityCategory: 'footwear' | 'shirts_tops' | 'perfumes' | 'full_wardrobe';
  archetype: string;
  recommendations: {
    colorPalette: string[];
    essentialPieces: string[];
    fragranceFamily: string;
    styleTips: string[];
  };
  completedAt: number;
}

export async function getUserProfile(): Promise<UserProfileDiagnosis | null> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('userProfileDiagnosis');
    return (res.userProfileDiagnosis as UserProfileDiagnosis) || null;
  }
  const raw = localStorage.getItem('userProfileDiagnosis');
  return raw ? JSON.parse(raw) : null;
}

export async function saveUserProfile(profile: UserProfileDiagnosis): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ userProfileDiagnosis: profile });
  } else {
    localStorage.setItem('userProfileDiagnosis', JSON.stringify(profile));
  }
}

/**
 * Histórico Local de Produtos Acessados no Mercado Livre
 */
export interface AccessedProduct {
  id: string;
  title: string;
  price: number;
  lowestPrice90d?: number;
  url: string;
  imageUrl?: string;
  coupon?: string;
  marketplace?: string;
  accessedAt: number;
}

export async function getBrowsingHistory(): Promise<AccessedProduct[]> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    const res = await chrome.storage.local.get('browsingHistory');
    return (res.browsingHistory as AccessedProduct[]) || [];
  }
  const raw = localStorage.getItem('browsingHistory');
  return raw ? JSON.parse(raw) : [];
}

export async function appendToBrowsingHistory(item: AccessedProduct): Promise<void> {
  const current = await getBrowsingHistory();
  // Remove duplicata prévia pelo id ou url
  const filtered = current.filter((p) => p.id !== item.id && p.url !== item.url);
  // Adiciona no topo
  filtered.unshift(item);
  // Mantém os últimos 15 itens
  const trimmed = filtered.slice(0, 15);

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.set({ browsingHistory: trimmed });
  } else {
    localStorage.setItem('browsingHistory', JSON.stringify(trimmed));
  }
}

export async function clearBrowsingHistory(): Promise<void> {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    await chrome.storage.local.remove('browsingHistory');
  } else {
    localStorage.removeItem('browsingHistory');
  }
}

