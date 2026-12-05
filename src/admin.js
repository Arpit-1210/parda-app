import './parda.css';
import { supabase, esc, inr, num, r2, toast, dayStr, dayStart, dayEnd, fmtTime, fetchAll } from './common.js';

const ADMIN = 'admin@gfpl.com';
const app = document.getElementById('app');
let tab = 'bills';
const D = { tailors: [], rates: [], fabrics: [] };

function loginScreen(msg = '') {
  app.innerHTML = `<header class="top"><div><h1>🪟 Parda Admin</h1><small>Sign in</small></div></header>
  <div class="card"><label>Email</label><input id="em" type="email" autocomplete="username" value="${ADMIN}" />
  <label>Password</label><input id="pw" type="password" autocomplete="current-password" />
  <div class="hint bad">${esc(msg)}</div><button class="btn big" id="go" style="margin-top:12px">Sign in</button></div>`;
  const go = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
    if (error) return loginScreen(error.message);
    start();
  };
  document.getElementById('go').onclick = go;
  document.getElementById('pw').onkeydown = e => { if (e.key === 'Enter') go(); };
}

async function loadMasters() {
  const [t, r, f] = await Promise.all([
    supabase.from('parda_tailors').select('*').order('name'),
    supabase.from('parda_rates').select('*').order('rate'),
    fetchAll(() => supabase.from('parda_fabrics').select('*').order('name')).then(data => ({ data })),
  ]);
  D.tailors = t.data || []; D.rates = r.data || []; D.fabrics = f.data || [];
}

function shell() {
  app.innerHTML = `<header class="top"><div><h1>🪟 Parda Admin</h1><small>Rates, fabrics, tailors &amp; bills</small></div><button class="btn ghost sm" id="out">Log out</button></header>
  <div class="tabs">${[['bills', 'Bills'], ['fabrics', 'Fabrics'], ['rates', 'Stitching rates'], ['tailors', 'Tailors']].map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div><div id="pane"></div>`;
  document.getElementById('out').onclick = async () => { await supabase.auth.signOut({ scope: 'local' }); loginScreen(); };
  app.querySelectorAll('.tabs button').forEach(b => b.onclick = () => { tab = b.dataset.t; shell(); });
  ({ bills, fabrics, rates, tailors })[tab](document.getElementById('pane'));
}

/* ---------- Bills ---------- */
async function bills(el) {
  const today = dayStr();
  el.innerHTML = `<div class="card"><div class="row"><div><label>From</label><input type="date" id="bf" value="${today}"></div><div><label>To</label><input type="date" id="bt" value="${today}"></div></div>
    <label>Tailor</label><select id="btl"><option value="">All tailors</option>${D.tailors.map(t => `<option>${esc(t.name)}</option>`).join('')}</select>
    <div class="row" style="margin-top:10px"><button class="btn" id="bgo">Show</button><button class="btn ghost" id="bcsv">Download CSV</button></div></div><div id="bres"><div class="empty">Loading…</div></div>`;
  let rows = [];
  async function run() {
    const f = document.getElementById('bf').value, t = document.getElementById('bt').value, tl = document.getElementById('btl').value;
    const res = document.getElementById('bres'); res.innerHTML = '<div class="empty">Loading…</div>';
    try {
      rows = await fetchAll(() => { let q = supabase.from('parda_jobs').select('*, parda_job_items(*)').gte('created_at', dayStart(f)).lte('created_at', dayEnd(t)).order('created_at', { ascending: false }); if (tl) q = q.eq('tailor_name', tl); return q; });
    } catch (e) { res.innerHTML = `<div class="card hint bad">${esc(e.message)}</div>`; return; }
    const by = {}; rows.forEach(r => { (by[r.tailor_name] ||= { n: 0, t: 0 }); by[r.tailor_name].n++; by[r.tailor_name].t += Number(r.total); });
    const sum = rows.reduce((s, r) => s + Number(r.total), 0);
    res.innerHTML = `<div class="card"><h2>Summary</h2><table><tr><th>Tailor</th><th class="r">Bills</th><th class="r">Total</th></tr>
      ${Object.entries(by).map(([n, v]) => `<tr><td>${esc(n)}</td><td class="r">${v.n}</td><td class="r">${inr(v.t)}</td></tr>`).join('') || '<tr><td colspan="3" class="empty">No bills</td></tr>'}
      <tr><td><b>All</b></td><td class="r"><b>${rows.length}</b></td><td class="r"><b>${inr(sum)}</b></td></tr></table></div>
      ${rows.map(r => `<div class="card"><details><summary><div style="display:flex;justify-content:space-between;gap:8px"><div><b>${esc(r.customer || 'Parda bill')}</b><div class="hint">${fmtTime(r.created_at)} · ${esc(r.tailor_name)} · <span class="pill">${esc(r.rate_name)}${r.qty > 1 ? ' × ' + r.qty : ''}</span></div></div><b>${inr(r.total)}</b></div></summary>
        <div style="margin-top:8px">${(r.parda_job_items || []).map(i => `<div class="line"><div class="n"><b>${esc(i.fabric_name)}</b><small>${i.qty} m × ${inr(i.rate)}</small></div><div class="amt">${inr(i.amount)}</div></div>`).join('')}
        <div class="tot"><span>Fabrics</span><b>${inr(r.fabric_total)}</b></div><div class="tot"><span>Stitching${r.qty > 1 ? ` (${inr(r.stitch_rate)} × ${r.qty})` : ''}</span><b>${inr(r.stitch_rate * r.qty)}</b></div>
        <button class="btn danger sm" data-del="${r.id}">Delete bill</button></div></details></div>`).join('')}`;
    res.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      if (!confirm('Delete this bill?')) return;
      const { error } = await supabase.from('parda_jobs').delete().eq('id', b.dataset.del); if (error) return toast(error.message, true); toast('Deleted'); run();
    });
  }
  document.getElementById('bgo').onclick = run; run();
  document.getElementById('bcsv').onclick = () => {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const lines = [['Date', 'Tailor', 'Customer', 'Stitching rate', 'Quantity', 'Stitching', 'Fabrics', 'Total', 'Fabric details'].map(q).join(',')];
    rows.forEach(r => lines.push([new Date(r.created_at).toLocaleString('en-IN'), r.tailor_name, r.customer, r.rate_name, r.qty, r.stitch_rate * r.qty, r.fabric_total, r.total, (r.parda_job_items || []).map(i => `${i.fabric_name} ${i.qty}m x ${i.rate}`).join('; ')].map(q).join(',')));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' })); a.download = `parda_bills_${dayStr()}.csv`; a.click();
  };
}

/* ---------- generic master editor ---------- */
function master(el, { table, list, title, hasRate, rateLabel, bulk }) {
  let q = '';
  el.innerHTML = `<div class="card"><h2>Add ${title}</h2><div class="row"><input id="mn" placeholder="Name" />${hasRate ? `<input id="mr" type="number" inputmode="decimal" placeholder="${rateLabel}" />` : ''}<div class="fix"><button class="btn" id="ma">Add</button></div></div><div class="hint" id="mm"></div></div>
  ${bulk ? `<div class="card"><details><summary><b>Paste many at once</b> <span class="hint">(one per line: name, rate)</span></summary><textarea id="bk" placeholder="Velvet Maroon 450&#10;Net Cream, 220&#10;Blackout Grey 380"></textarea><button class="btn" id="bkgo" style="margin-top:8px">Import</button><div class="hint">Existing names are updated with the new rate.</div></details></div>` : ''}
  <input id="mq" type="search" placeholder="🔍 Search…" style="margin-bottom:10px" /><div class="card" style="padding:6px"><table><thead><tr><th>Name</th>${hasRate ? `<th class="r">${rateLabel}</th>` : ''}<th></th></tr></thead><tbody id="mb"></tbody></table></div>`;
  const msg = (t, bad) => { const m = document.getElementById('mm'); m.textContent = t; m.className = 'hint ' + (bad ? 'bad' : 'ok'); };
  function paint() {
    const rows = D[list].filter(x => !q || x.name.toLowerCase().includes(q));
    document.getElementById('mb').innerHTML = rows.map(x => `<tr${x.active ? '' : ' style="opacity:.5"'}><td><input data-f="name" data-id="${x.id}" value="${esc(x.name)}" /></td>${hasRate ? `<td class="r"><input data-f="rate" data-id="${x.id}" type="number" inputmode="decimal" value="${x.rate}" style="width:90px;text-align:right" /></td>` : ''}
      <td class="r" style="white-space:nowrap"><button class="btn ghost sm" data-act="${x.id}">${x.active ? 'Hide' : 'Show'}</button> <button class="btn danger sm" data-rm="${x.id}">🗑</button></td></tr>`).join('') || `<tr><td colspan="3" class="empty">${q ? 'No match' : 'Nothing yet'}</td></tr>`;
    document.querySelectorAll('#mb input').forEach(inp => inp.onchange = async () => {
      const x = D[list].find(r => r.id === inp.dataset.id), f = inp.dataset.f; const v = f === 'rate' ? r2(num(inp.value)) : inp.value.trim();
      if (f === 'name' && !v) { inp.value = x.name; return; }
      const { error } = await supabase.from(table).update({ [f]: v }).eq('id', x.id);
      if (error) { inp.value = x[f]; return toast(/duplicate/.test(error.message) ? 'That name already exists' : error.message, true); }
      x[f] = v; toast('Saved ✓');
    });
    document.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => { const x = D[list].find(r => r.id === b.dataset.act); const { error } = await supabase.from(table).update({ active: !x.active }).eq('id', x.id); if (error) return toast(error.message, true); x.active = !x.active; paint(); });
    document.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { const x = D[list].find(r => r.id === b.dataset.rm); if (!confirm(`Delete "${x.name}"? Old bills are not affected.`)) return; const { error } = await supabase.from(table).delete().eq('id', x.id); if (error) return toast(error.message, true); D[list] = D[list].filter(r => r !== x); paint(); toast('Deleted'); });
  }
  document.getElementById('mq').oninput = e => { q = e.target.value.trim().toLowerCase(); paint(); };
  document.getElementById('mn').oninput = e => { q = e.target.value.trim().toLowerCase(); document.getElementById('mq').value = e.target.value; paint(); };
  document.getElementById('ma').onclick = async () => {
    const name = document.getElementById('mn').value.trim(); if (!name) return msg('Enter a name', true);
    if (D[list].some(x => x.name.toLowerCase() === name.toLowerCase())) return msg('Already exists', true);
    const row = { name }; if (hasRate) row.rate = r2(num(document.getElementById('mr').value));
    const { data, error } = await supabase.from(table).insert([row]).select().single(); if (error) return msg(error.message, true);
    D[list].push(data); D[list].sort((a, b) => a.name.localeCompare(b.name)); document.getElementById('mn').value = ''; if (hasRate) document.getElementById('mr').value = ''; q = ''; document.getElementById('mq').value = ''; msg(`Added "${name}"`); paint();
  };
  if (bulk) document.getElementById('bkgo').onclick = async () => {
    const out = new Map();
    for (const ln of document.getElementById('bk').value.split('\n')) {
      const m = ln.trim().match(/^(.*?)[\s,;\t|:=-]*(\d+(?:\.\d+)?)\s*$/); if (!m || !m[1].trim()) continue;
      out.set(m[1].trim().toLowerCase(), { name: m[1].trim().replace(/\s+/g, ' '), rate: r2(num(m[2])) });
    }
    if (!out.size) return toast('Nothing to import. Use: name, rate per line', true);
    const { error } = await supabase.from(table).upsert([...out.values()], { onConflict: 'name' });
    if (error) return toast(error.message, true);
    await loadMasters(); toast(`Imported ${out.size} ✓`); shell();
  };
  paint();
}
const fabrics = el => master(el, { table: 'parda_fabrics', list: 'fabrics', title: 'fabric', hasRate: true, rateLabel: '₹ per metre', bulk: true });
const rates = el => master(el, { table: 'parda_rates', list: 'rates', title: 'stitching rate', hasRate: true, rateLabel: '₹ stitching', bulk: true });
const tailors = el => master(el, { table: 'parda_tailors', list: 'tailors', title: 'tailor', hasRate: false });

async function start() {
  const { data } = await supabase.auth.getSession();
  const email = data?.session?.user?.email;
  if (!email) return loginScreen();
  if (email !== ADMIN) { await supabase.auth.signOut({ scope: 'local' }); return loginScreen('Only the admin login can open this page'); }
  await loadMasters(); shell();
}
start();
