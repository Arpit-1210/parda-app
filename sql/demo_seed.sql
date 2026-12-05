-- Parda DEMO data (tailors, rates, fabrics, sample bills). Run in Supabase -> SQL Editor.
-- Safe to re-run. To delete it all later, run demo_remove.sql.

insert into parda_tailors (name) values ('Ramesh'), ('Suresh'), ('Imran') on conflict (name) do nothing;

insert into parda_rates (name, rate) values
  ('Eyelet curtain', 450), ('Pleated curtain', 700), ('Tab-top curtain', 600), ('Pinch-pleat curtain', 850)
on conflict (name) do nothing;

insert into parda_fabrics (name, rate) values
  ('Velvet Maroon', 450), ('Velvet Royal Blue', 420), ('Net Cream', 220), ('Net White', 180),
  ('Blackout Grey', 380), ('Cotton Linen Beige', 300), ('Jacquard Gold', 520), ('Silk Wine', 650),
  ('Sheer Ivory', 160), ('Lining Cream', 90)
on conflict (name) do nothing;

do $$
declare j uuid; r record;
begin
  if exists (select 1 from parda_jobs where customer like '[DEMO]%') then return; end if;
  for r in select * from (values
    ('Ramesh', '[DEMO] Sharma ji - hall',    'Pleated curtain',     700, '{"Velvet Maroon":6.5,"Lining Cream":6.5}'),
    ('Ramesh', '[DEMO] Verma - bedroom',     'Eyelet curtain',      450, '{"Blackout Grey":4,"Net Cream":4}'),
    ('Suresh', '[DEMO] Gupta - drawing room','Pinch-pleat curtain', 850, '{"Jacquard Gold":8,"Sheer Ivory":8,"Lining Cream":8}'),
    ('Suresh', '[DEMO] Singh - study',       'Tab-top curtain',     600, '{"Cotton Linen Beige":3.5}'),
    ('Imran',  '[DEMO] Khan - living',       'Pleated curtain',     700, '{"Silk Wine":5,"Net White":5}')
  ) as t(tailor, cust, rate_name, stitch, fabs) loop
    insert into parda_jobs (tailor_name, customer, rate_name, stitch_rate, fabric_total, total, created_at)
    values (r.tailor, r.cust, r.rate_name, r.stitch, 0, 0, now() - (random() * interval '3 hours')) returning id into j;
    insert into parda_job_items (job_id, fabric_name, rate, qty, amount)
      select j, f.name, f.rate, (e.value)::numeric, round(f.rate * (e.value)::numeric, 2)
      from jsonb_each_text(r.fabs::jsonb) e join parda_fabrics f on f.name = e.key;
    update parda_jobs set fabric_total = (select coalesce(sum(amount),0) from parda_job_items where job_id = j),
                          total = r.stitch + (select coalesce(sum(amount),0) from parda_job_items where job_id = j)
    where id = j;
  end loop;
end $$;

select count(*) as demo_bills, sum(total) as demo_total from parda_jobs where customer like '[DEMO]%';
