const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (value) => String(value).padStart(2, '0');

// Calendar dates (YYYY-MM-DD) carry no time zone, so they are formatted from
// their parts instead of going through Date.
export function formatCalendarDate(value, fallback = 'Not set') {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!match || !MONTHS[Number(match[2]) - 1]) return value ? String(value) : fallback;
  return `${MONTHS[Number(match[2]) - 1]} ${Number(match[3])}, ${match[1]}`;
}

function parseTimestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatTime(value) {
  const date = parseTimestamp(value);
  return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : '';
}

export function formatRelativeTime(value, now = new Date()) {
  const date = parseTimestamp(value);
  if (!date) return '';
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`;
  if (minutes < 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))} d ago`;
  const year = date.getFullYear() === now.getFullYear() ? '' : `, ${date.getFullYear()}`;
  return `${MONTHS[date.getMonth()]} ${date.getDate()}${year}`;
}

export function isPastDate(value, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  return value < `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function getInitials(name, fallback = 'A') {
  const initials = String(name || '').trim().split(/\s+/).filter(Boolean).map((word) => word[0]);
  if (!initials.length) return fallback;
  return (initials.length > 1 ? initials[0] + initials[initials.length - 1] : initials[0]).toUpperCase();
}
