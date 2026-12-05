-- Parda costing app. Run ONCE in Supabase -> SQL Editor. Safe to re-run.
-- Tailors open the app and pick their name (no password). Only admin@gfpl.com can change tailors / rates / fabrics or delete bills.

create table if not exists parda_tailors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists parda_rates (            -- stitching rates
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  rate numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists parda_fabrics (          -- fabric rate per metre
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  rate numeric(12,2) not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists parda_jobs (
  id uuid primary key default gen_random_uuid(),
  tailor_name text not null,
  customer text not null default '',
  rate_name text not null default '',
  stitch_rate numeric(12,2) not null default 0,
  fabric_total numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  qty numeric(12,2) not null default 1,           -- number of pardas; stitching = stitch_rate x qty
  created_at timestamptz not null default now()
);
create table if not exists parda_job_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references parda_jobs(id) on delete cascade,
  fabric_name text not null,
  rate numeric(12,2) not null,
  qty numeric(12,3) not null check (qty > 0),
  amount numeric(12,2) not null
);
create index if not exists parda_jobs_created on parda_jobs(created_at);
create index if not exists parda_items_job on parda_job_items(job_id);

do $$ declare t text; begin
  foreach t in array array['parda_tailors','parda_rates','parda_fabrics','parda_jobs','parda_job_items'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "%s read" on %I', t, t);
    execute format('create policy "%s read" on %I for select to anon, authenticated using (true)', t, t);
    execute format('drop policy if exists "%s admin" on %I', t, t);
    execute format($p$create policy "%s admin" on %I for all to authenticated using ((auth.jwt() ->> 'email') = 'admin@gfpl.com') with check ((auth.jwt() ->> 'email') = 'admin@gfpl.com')$p$, t, t);
  end loop;
  -- tailors (not logged in) may only ADD bills
  drop policy if exists "parda_jobs tailor add" on parda_jobs;
  create policy "parda_jobs tailor add" on parda_jobs for insert to anon, authenticated with check (true);
  drop policy if exists "parda_job_items tailor add" on parda_job_items;
  create policy "parda_job_items tailor add" on parda_job_items for insert to anon, authenticated with check (true);
  drop policy if exists "parda_fabrics tailor add" on parda_fabrics;
  create policy "parda_fabrics tailor add" on parda_fabrics for insert to anon, authenticated with check (true);
  drop policy if exists "parda_tailors tailor add" on parda_tailors;
  create policy "parda_tailors tailor add" on parda_tailors for insert to anon, authenticated with check (true);
end $$;
grant select on parda_tailors, parda_rates, parda_fabrics, parda_jobs, parda_job_items to anon, authenticated;
grant insert on parda_jobs, parda_job_items, parda_fabrics, parda_tailors to anon, authenticated;
grant insert, update, delete on parda_tailors, parda_rates, parda_fabrics, parda_jobs, parda_job_items to authenticated;

alter table parda_jobs add column if not exists qty numeric(12,2) not null default 1;
