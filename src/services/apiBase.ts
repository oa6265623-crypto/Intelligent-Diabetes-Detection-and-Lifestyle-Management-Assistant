const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawApiUrl;
export const APP_NAME = (import.meta.env.VITE_APP_NAME || '').trim() || 'GlucoSense AI';

/**
 * Resolves a backend API path.
 * When VITE_API_URL is empty or unset (such as on Hugging Face Spaces where the frontend
 * and backend share the same container on port 7860), returns a same-origin relative path (/api/...).
 */
export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}
