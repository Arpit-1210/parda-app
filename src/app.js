import './parda.css';
import { supabase, esc, store } from './common.js';
import { startTailor } from './tailor.js';
import { startAdmin } from './admin.js';

const ADMIN = 'admin@gfpl.com';
const app = document.getElementById('app');

function loginScreen(msg = '') {
  app.innerHTML = `<header class="top"><div><h1>🪟 Parda Costing</h1><small>Sign in</small></div></header>
  <div class="card"><label>Email</label><input id="em" type="email" autocomplete="username" placeholder="admin@gfpl.com" />
  <label>Password</label><div class="row"><input id="pw" type="password" autocomplete="current-password" /><div class="fix"><button class="btn ghost" id="sh" type="button">Show</button></div></div>
  <div class="hint bad">${esc(msg)}</div><button class="btn big" id="go" style="margin-top:12px">Sign in</button></div>
  <div class="card"><h2>Tailor?</h2><button class="btn ghost big" id="tl">Continue as tailor (no password)</button></div>`;
  const go = async () => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: document.getElementById('em').value.trim(), password: document.getElementById('pw').value });
    if (error) return loginScreen(error.message);
    store.set('parda_mode', '');
    route(data.session);
  };
  document.getElementById('go').onclick = go;
  document.getElementById('pw').onkeydown = e => { if (e.key === 'Enter') go(); };
  document.getElementById('sh').onclick = e => { const p = document.getElementById('pw'); p.type = p.type === 'password' ? 'text' : 'password'; e.target.textContent = p.type === 'password' ? 'Show' : 'Hide'; };
  document.getElementById('tl').onclick = () => { store.set('parda_mode', 'tailor'); startTailor(logout); };
}

async function logout() {
  store.set('parda_mode', '');
  try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* ignore */ }
  loginScreen();
}

function route(session) {
  const email = (session?.user?.email || '').toLowerCase();
  if (email === ADMIN) return startAdmin(logout);
  startTailor(logout);   // any other signed-in login opens the tailor screen
}

(async () => {
  const { data } = await supabase.auth.getSession();
  if (data?.session) return route(data.session);
  if (store.get('parda_mode') === 'tailor') return startTailor(logout);
  loginScreen();
})();
