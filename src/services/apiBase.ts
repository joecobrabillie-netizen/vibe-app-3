// Déploiement hybride : sur Render (ou dans l'aperçu AI Studio) l'API et le
// WebSocket sont same-origin ; depuis Firebase Hosting (vibe-5de6e) ils sont
// servis par un hôte séparé. VITE_API_BASE / VITE_WS_BASE sont injectés au
// build uniquement pour la version Firebase Hosting ; ailleurs ils sont vides
// et le comportement reste strictement same-origin.

type ImportMetaLike = { env?: Record<string, string | undefined> };

const env: ImportMetaLike['env'] = (import.meta as unknown as ImportMetaLike).env;

export const API_BASE: string = env?.VITE_API_BASE ?? '';
export const WS_BASE: string = env?.VITE_WS_BASE ?? '';

const originalFetch: typeof globalThis.fetch = globalThis.fetch.bind(globalThis);

// Réécrit les chemins relatifs /api/... vers l'hôte API externe, s'il existe.
globalThis.fetch = ((input: string | URL | Request, init?: RequestInit) => {
  if (API_BASE && typeof input === 'string' && input.startsWith('/api/')) {
    return originalFetch(`${API_BASE}${input}`, init);
  }
  if (API_BASE && input instanceof URL && input.pathname.startsWith('/api/')) {
    return originalFetch(new URL(`${API_BASE}${input.pathname}${input.search}`), init);
  }
  return originalFetch(input, init);
}) as typeof globalThis.fetch;
