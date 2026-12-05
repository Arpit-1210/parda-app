-- v2: quantity of pardas on a bill + tailors can add a new fabric / new tailor name. Run ONCE in Supabase -> SQL Editor. Safe to re-run.
alter table parda_jobs add column if not exists qty numeric(12,2) not null default 1;

drop policy if exists "parda_fabrics tailor add" on parda_fabrics;
create policy "parda_fabrics tailor add" on parda_fabrics for insert to anon, authenticated with check (true);
drop policy if exists "parda_tailors tailor add" on parda_tailors;
create policy "parda_tailors tailor add" on parda_tailors for insert to anon, authenticated with check (true);
grant insert on parda_fabrics, parda_tailors to anon, authenticated;
