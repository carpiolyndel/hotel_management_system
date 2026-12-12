let cache = {};
let saved = {};
let revision = 0;
let timer;
let pending = false;
let pendingPromise = null;
let problem = '';
const listeners = new Set();
const notify = () => listeners.forEach(listener => listener());
export const subscribeStorage = listener => { listeners.add(listener); return () => listeners.delete(listener); };
export const storageStatus = () => problem || (pending || timer ? 'Saving changes…' : 'All changes saved');
export async function api(url, options = {}) {
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers: { 'Content-Type': 'application/json', ...options.headers } });
  const contentType = response.headers.get('content-type') || '';
  const result = contentType.includes('application/json') ? await response.json() : { error: 'Hotel backend is unavailable. Start the backend and check the MySQL settings in .env.' };
  if (!response.ok) throw new Error(result.error || 'Unable to reach the hotel backend.');
  return result;
}
export async function loadHotelData() {
  const result = await api('/api/data');
  revision = result.revision;
  cache = {};
  for (const [key, value] of Object.entries(result.data)) if (value !== null) cache[key] = JSON.stringify(value);
  saved = { ...cache };
  problem = '';
  notify();
}
export async function flushHotelData() {
  clearTimeout(timer); timer = undefined;
  if (pendingPromise) { await pendingPromise; return; }
  if (problem) { notify(); return; }
  const changes = Object.fromEntries(Object.entries(cache).filter(([key, value]) => saved[key] !== value));
  if (!Object.keys(changes).length) { notify(); return; }
  pending = true; notify();
  pendingPromise = (async () => {
    try {
      const result = await api('/api/data', { method: 'PATCH', body: JSON.stringify({ revision, data: Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, JSON.parse(value)])) }) });
      revision = result.revision;
      for (const [key, value] of Object.entries(changes)) { const sanitized = JSON.stringify(result.data[key]); saved[key] = sanitized; if (cache[key] === value) cache[key] = sanitized; }
    } catch (error) { problem = `Changes were not saved: ${error.message} Reload to restore database records.`; }
    finally { pending = false; notify(); }
  })();
  await pendingPromise;
  pendingPromise = null;
  if (!problem && Object.keys(cache).some(key => cache[key] !== saved[key])) await flushHotelData();
}
export const hotelStorage = {
  getItem: key => cache[key] ?? null,
  setItem(key, value) { if (key === 'hms.admin.rooms' || cache[key] === value) return; cache[key] = value; clearTimeout(timer); timer = setTimeout(flushHotelData, 100); notify(); },
};
export function hasUnsavedChanges() { return Boolean(problem || pending || timer); }
