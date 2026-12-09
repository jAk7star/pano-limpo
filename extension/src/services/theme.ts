export type PanoLimpoTheme = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'pano_limpo_theme';

export function applyDocumentTheme(theme: PanoLimpoTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export async function getStoredTheme(defaultTheme: PanoLimpoTheme = 'dark'): Promise<PanoLimpoTheme> {
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      const res = await chrome.storage.local.get(THEME_STORAGE_KEY);
      const val = res?.[THEME_STORAGE_KEY];
      if (val === 'light' || val === 'dark') return val;
    }
  } catch {
    // Fallback para localStorage
  }
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // Ignora
  }
  return defaultTheme;
}

export async function setStoredTheme(theme: PanoLimpoTheme): Promise<void> {
  applyDocumentTheme(theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignora
  }
  try {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) {
      await chrome.storage.local.set({ [THEME_STORAGE_KEY]: theme });
    }
  } catch {
    // Ignora
  }
}

export function subscribeThemeChanges(callback: (theme: PanoLimpoTheme) => void): () => void {
  const onStorage = (
    changes: { [key: string]: chrome.storage.StorageChange },
    areaName: string
  ) => {
    if (areaName === 'local' && changes[THEME_STORAGE_KEY]) {
      const next = changes[THEME_STORAGE_KEY].newValue;
      if (next === 'light' || next === 'dark') {
        applyDocumentTheme(next);
        callback(next);
      }
    }
  };

  if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
    chrome.storage.onChanged.addListener(onStorage);
    return () => chrome.storage.onChanged.removeListener(onStorage);
  }
  return () => {};
}
