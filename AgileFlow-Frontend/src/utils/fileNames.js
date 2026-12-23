export function extensionOf(name) {
  const base = String(name || '').split(/[\\/]/).pop();
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
}

// Keeps only characters that are safe in a file:// address on every platform (so no
// spaces, #, % or accents), and keeps the name short enough for Android.
export function toSafeFileName(name) {
  const extension = extensionOf(name);
  const cleaned = String(name || 'file').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.()-]/g, '_');
  const base = extension ? cleaned.slice(0, -(extension.length + 1)) : cleaned;
  return `${base.slice(0, 60)}${extension ? `.${extension}` : ''}`;
}
