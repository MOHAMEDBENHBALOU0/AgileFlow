import { API_BASE_URL } from '../config/env';

const SERVER_URL = API_BASE_URL.replace(/\/api\/?$/, '');

// Uploaded images are stored as a path, so they keep working when the server address changes.
export function normalizeImageUrl(value) {
  if (!value) return '';
  const uploadedPath = String(value).match(/\/media\/images\/[^/?#]+$/)?.[0];
  if (uploadedPath) return `${SERVER_URL}${uploadedPath}`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${SERVER_URL}${String(value).startsWith('/') ? value : `/${value}`}`;
}
