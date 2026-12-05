# Parda Costing
Standalone app for tailors to cost a parda: pick name -> stitching rate -> add fabrics (metres x rate) -> final price.
- `/` tailor page (no password) · `/admin.html` admin (admin@gfpl.com): bills, fabrics, stitching rates, tailors.
- Database: run `sql/setup.sql` once in Supabase. Env vars: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY.
- Render static site: build `npm install && npm run build`, publish `dist`.
