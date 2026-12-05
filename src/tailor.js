import './parda.css';
import { supabase, esc, inr, num, r2, store, toast } from './common.js';

const S = { tailor: null, tailors: [], rates: [], fabrics: [], rateId: '', qty: 1, customer: '', lines: [], saved: null, busy: false };
const app = document.getElementById('app');

async function load() {
  const [t, r, f] = await Promise.all([
    supabase.from('parda_tailors').select('*').eq('active', true).order('name'),
    supabase.from('parda_rates').select('*').eq('active', true).order('rate'),
    supabase.from('parda_fabrics').select('*').eq('active', true).order('name').limit(5000),
  ]);
  const err = t.error || r.error || f.error;
  if (err) { app.innerHTML = `<div class="card"><b>Could not load.</b><div class="hint bad">${esc(err.message)}${/relation|does not exist/.test(err.message) ? ' — run parda_setup.sql in Supabase first.' : ''}</div></div>`; return false; }
  S.tailors = t.data; S.rates = r.data; S.fabrics = f.data; return true;
}

const fabricTotal = () => r2(S.lines.reduce((s, l) => s + r2(l.rate * l.qty), 0));
const stitchUnit = () => num((S.rates.find(r => r.id === S.rateId) || {}).rate);
const stitch = () => r2(stitchUnit() * (S.qty > 0 ? S.qty : 1));
const grand = () => r2(stitch() + fabricTotal());

function pickScreen() {
  app.innerHTML = `<header class="top"><div><h1>🪟 Parda Costing</h1><small>Who are you?</small></div><button class="btn ghost sm" id="bk">Login page</button></header>
  <div class="card"><h2>Select your name</h2>
  ${S.tailors.length ? `<div class="names">${S.tailors.map(t => `<button data-id="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : '<div class="empty">No tailors added yet. Add your name below.</div>'}</div>
  <div class="card"><h2>Name not here?</h2><div class="row"><input id="newt" placeholder="Type your name" /><div class="fix"><button class="btn" id="addt">+ Add me</button></div></div><div class="hint" id="newth"></div></div>`;
  document.getElementById('addt').onclick = async () => {
    const name = document.getElementById('newt').value.trim().replace(/\s+/g, ' ');
    if (!name) return toast('Type your name', true);
    const ex = S.tailors.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (ex) { S.tailor = ex; store.set('parda_tailor', ex.id); return newBill(); }
    const { data, error } = await supabase.from('parda_tailors').insert([{ name }]).select().single();
    if (error) return toast('Could not add: ' + error.message, true);
    S.tailors.push(data); S.tailor = data; store.set('parda_tailor', data.id); newBill();
  };
  document.getElementById('bk').onclick = () => S.onLogout && S.onLogout();
  app.querySelectorAll('.names button').forEach(b => b.onclick = () => { S.tailor = S.tailors.find(t => t.id === b.dataset.id); store.set('parda_tailor', S.tailor.id); newBill(); });
}

function newBill() { S.rateId = ''; S.qty = 1; S.customer = ''; S.lines = []; S.saved = null; billScreen(); }

function billScreen() {
  if (S.saved) return savedScreen();
  app.innerHTML = `<header class="top"><div><h1>New parda bill</h1><small>Tailor: <b>${esc(S.tailor.name)}</b></small></div><button class="btn ghost sm" id="chg">Change name</button></header>
  <div class="card"><h2>1 · Stitching rate</h2>
    <select id="rate"><option value="">Select rate…</option>${S.rates.map(r => `<option value="${r.id}" ${r.id === S.rateId ? 'selected' : ''}>${esc(r.name)} — ${inr(r.rate)}</option>`).join('')}</select>
    <label>Quantity (number of pardas)</label><input id="qty" type="number" inputmode="decimal" min="1" step="1" value="${S.qty}" />
    <div class="hint" id="qh"></div>
    <label>Customer / bill name (optional)</label><input id="cust" placeholder="e.g. Sharma ji – hall" value="${esc(S.customer)}" /></div>
  <div class="card"><h2>2 · Add fabrics used</h2>
    <div class="sugg"><input id="fq" placeholder="🔍 Type fabric name…" autocomplete="off" /><div class="list" id="fl" style="display:none"></div></div>
    <div class="hint" id="fh"></div>
    <button class="btn ghost sm" id="nfb" type="button" style="margin-top:6px">+ Add new fabric</button>
    <div id="nfbox" style="display:none;margin-top:8px"><div class="row"><input id="nfn" placeholder="New fabric name" /><input id="nfr" type="number" inputmode="decimal" placeholder="₹ per metre" /></div><button class="btn sm" id="nfs" type="button" style="margin-top:8px">Save fabric</button></div>
    <div class="row" style="margin-top:8px"><div><label>Measurement (metres)</label><input id="fqty" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00" /></div>
    <div class="fix" style="align-self:flex-end"><button class="btn" id="fadd">Add</button></div></div></div>
  <div class="card"><h2>Fabrics in this bill</h2><div id="lines"></div></div>
  <div class="bar"><div class="in"><div class="t"><small>Final price</small><b id="gt"></b></div><button class="btn" id="save">Save bill</button></div></div>`;
  const $ = id => document.getElementById(id);
  $('chg').onclick = () => { S.tailor = null; pickScreen(); };
  $('rate').onchange = e => { S.rateId = e.target.value; paint(); };
  $('cust').oninput = e => { S.customer = e.target.value; };
  $('qty').oninput = e => { S.qty = num(e.target.value); paint(); };
  let pick = null;
  const fq = $('fq'), fl = $('fl'), fh = $('fh'), fqty = $('fqty');
  function match() {
    const q = fq.value.trim().toLowerCase();
    const exact = S.fabrics.find(f => f.name.toLowerCase() === q);
    const part = q ? S.fabrics.filter(f => f.name.toLowerCase().includes(q)) : [];
    pick = exact || (part.length === 1 ? part[0] : null);
    fh.className = 'hint' + (pick ? ' ok' : ''); fh.textContent = !q ? '' : pick ? `✓ ${pick.name} — ${inr(pick.rate)} per metre` : part.length ? `${part.length} matches — pick from the list` : 'No fabric found';
    return { q, part, exact };
  }
  function sugg() {
    const { q, part, exact } = match();
    if (!q || !part.length || (part.length === 1 && exact)) { fl.style.display = 'none'; return; }
    part.sort((a, b) => (b.name.toLowerCase().startsWith(q) - a.name.toLowerCase().startsWith(q)));
    fl.innerHTML = part.slice(0, 10).map(f => `<div data-id="${f.id}">${esc(f.name)}<span>${inr(f.rate)}/m</span></div>`).join('');
    fl.style.display = '';
  }
  fq.oninput = sugg;
  fl.onmousedown = e => e.preventDefault();
  fl.onclick = e => { const d = e.target.closest('[data-id]'); if (!d) return; const f = S.fabrics.find(x => x.id === d.dataset.id); fq.value = f.name; match(); fl.style.display = 'none'; fqty.focus(); };
  fq.onblur = () => setTimeout(() => { fl.style.display = 'none'; }, 150);
  fq.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); match(); if (pick) { fl.style.display = 'none'; fqty.focus(); } } };
  $('nfb').onclick = () => { const b = $('nfbox'); b.style.display = b.style.display === 'none' ? '' : 'none'; if (b.style.display === '') { $('nfn').value = fq.value.trim(); $('nfn').focus(); } };
  $('nfs').onclick = async () => {
    const name = $('nfn').value.trim().replace(/\s+/g, ' '), rate = num($('nfr').value);
    if (!name) return toast('Enter the fabric name', true);
    if (!(rate > 0)) return toast('Enter the rate per metre', true);
    let f = S.fabrics.find(x => x.name.toLowerCase() === name.toLowerCase());
    if (!f) {
      const { data, error } = await supabase.from('parda_fabrics').insert([{ name, rate: r2(rate) }]).select().single();
      if (error) return toast('Could not add: ' + error.message, true);
      f = data; S.fabrics.push(f); S.fabrics.sort((a, b) => a.name.localeCompare(b.name));
    }
    $('nfbox').style.display = 'none'; $('nfn').value = ''; $('nfr').value = '';
    fq.value = f.name; match(); toast(`Added "${f.name}" ✓`); fqty.focus();
  };
  function add() {
    match();
    const qty = num(fqty.value);
    if (!pick) return toast('Select a fabric from the list', true);
    if (qty <= 0) return toast('Enter the measurement in metres', true);
    const ex = S.lines.find(l => l.fabric_id === pick.id);
    if (ex) ex.qty = r2(ex.qty + qty); else S.lines.push({ fabric_id: pick.id, name: pick.name, rate: num(pick.rate), qty });
    fq.value = ''; fqty.value = ''; pick = null; fh.textContent = ''; paint(); fq.focus();
  }
  $('fadd').onclick = add;
  fqty.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
  function paint() {
    $('lines').innerHTML = S.lines.length ? S.lines.map((l, i) => `<div class="line"><div class="n"><b>${esc(l.name)}</b><small>${inr(l.rate)} per metre</small></div>
      <input type="number" inputmode="decimal" step="0.01" value="${l.qty}" data-i="${i}" aria-label="metres" /><div class="amt">${inr(l.rate * l.qty)}</div><button class="x" data-d="${i}">✕</button></div>`).join('')
      + `<div class="tot"><span>Fabrics total</span><b>${inr(fabricTotal())}</b></div>`
      : '<div class="empty">No fabric added yet</div>';
    $('lines').insertAdjacentHTML('beforeend', `<div class="tot"><span>Stitching${S.qty > 1 ? ` (${inr(stitchUnit())} × ${S.qty})` : ''}</span><b>${inr(stitch())}</b></div><div class="tot big"><span>Final price</span><span>${inr(grand())}</span></div>`);
    $('gt').textContent = inr(grand());
    $('lines').querySelectorAll('input[data-i]').forEach(inp => inp.onchange = () => { const q = num(inp.value); if (q > 0) S.lines[+inp.dataset.i].qty = q; paint(); });
    $('lines').querySelectorAll('[data-d]').forEach(b => b.onclick = () => { S.lines.splice(+b.dataset.d, 1); paint(); });
  }
  paint();
  $('save').onclick = save;
}

async function save() {
  if (S.busy) return;
  if (!S.rateId) return toast('Select the stitching rate first', true);
  if (!(S.qty > 0)) return toast('Enter the quantity', true);
  if (!S.lines.length) return toast('Add at least one fabric', true);
  S.busy = true;
  const rate = S.rates.find(r => r.id === S.rateId);
  const job = { tailor_name: S.tailor.name, customer: S.customer.trim(), rate_name: rate.name, stitch_rate: r2(rate.rate), qty: S.qty > 0 ? S.qty : 1, fabric_total: fabricTotal(), total: grand() };
  const { data, error } = await supabase.from('parda_jobs').insert([job]).select().single();
  if (error) { S.busy = false; return toast('Save failed: ' + error.message, true); }
  const items = S.lines.map(l => ({ job_id: data.id, fabric_name: l.name, rate: l.rate, qty: l.qty, amount: r2(l.rate * l.qty) }));
  const ie = (await supabase.from('parda_job_items').insert(items)).error;
  S.busy = false;
  if (ie) { await supabase.from('parda_jobs').delete().eq('id', data.id); return toast('Save failed: ' + ie.message, true); }
  S.saved = { ...data, items };
  savedScreen();
}

async function savedScreen() {
  const j = S.saved;
  app.innerHTML = `<header class="top"><div><h1>✅ Bill saved</h1><small>Tailor: <b>${esc(S.tailor.name)}</b></small></div></header>
  <div class="card"><div style="font-weight:700">${esc(j.customer || 'Parda bill')}</div>
    ${j.items.map(i => `<div class="line"><div class="n"><b>${esc(i.fabric_name)}</b><small>${i.qty} m × ${inr(i.rate)}</small></div><div class="amt">${inr(i.amount)}</div></div>`).join('')}
    <div class="tot"><span>Fabrics</span><b>${inr(j.fabric_total)}</b></div>
    <div class="tot"><span>Stitching (${esc(j.rate_name)}${j.qty > 1 ? ` ${inr(j.stitch_rate)} × ${j.qty}` : ''})</span><b>${inr(j.stitch_rate * j.qty)}</b></div>
    <div class="tot big"><span>Final price</span><span>${inr(j.total)}</span></div></div>
  <button class="btn big" id="nb">+ New bill</button>
  <div class="card" style="margin-top:14px"><h2>My bills today</h2><div id="mine"><div class="empty">Loading…</div></div></div>`;
  document.getElementById('nb').onclick = newBill;
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const { data } = await supabase.from('parda_jobs').select('*').eq('tailor_name', S.tailor.name).gte('created_at', from.toISOString()).order('created_at', { ascending: false });
  const el = document.getElementById('mine'); if (!el) return;
  el.innerHTML = (data || []).length ? data.map(x => `<div class="line"><div class="n"><b>${esc(x.customer || 'Parda bill')}</b><small>${new Date(x.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} · ${esc(x.rate_name)}</small></div><div class="amt" style="width:auto">${inr(x.total)}</div></div>`).join('')
    + `<div class="tot big"><span>Today</span><span>${inr(data.reduce((s, x) => s + Number(x.total), 0))}</span></div>` : '<div class="empty">—</div>';
}

export async function startTailor(onLogout) {
  S.onLogout = onLogout;
  if (!(await load())) return;
  const last = store.get('parda_tailor');
  const x = S.tailors.find(y => y.id === last);
  if (x) { S.tailor = x; newBill(); } else pickScreen();
}
