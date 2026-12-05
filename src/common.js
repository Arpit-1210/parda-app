import { supabase } from './supabase.js';
export { supabase };
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const inr = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const num = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
export const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};
export const dayStr = (d = new Date()) => d.toLocaleDateString('en-CA');
export const dayStart = s => new Date(s + 'T00:00:00').toISOString();
export const dayEnd = s => new Date(s + 'T23:59:59.999').toISOString();
export const fmtTime = iso => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
export function toast(msg, bad) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(t._h); t._h = setTimeout(() => { t.className = ''; }, 2600);
}
export async function fetchAll(make, page = 1000) {
  const out = [];
  for (let from = 0; ; from += page) {
    const { data, error } = await make().range(from, from + page - 1);
    if (error) throw error;
    out.push(...(data || []));
    if (!data || data.length < page) break;
  }
  return out;
}
