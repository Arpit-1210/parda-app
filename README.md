# Parda Costing
Standalone app for tailors to cost a parda: pick name -> stitching rate -> add fabrics (metres x rate) -> final price.
- One link: `/` shows a login page. admin@gfpl.com -> admin screens; any other login or "Continue as tailor" -> tailor screen.
- Database: run `sql/setup.sql` once in Supabase. Env vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
- Render static site: build `npm install && npm run build`, publish `dist`.
