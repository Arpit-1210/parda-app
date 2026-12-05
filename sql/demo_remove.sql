-- Removes ONLY the Parda demo data (demo bills + the demo tailors, rates and fabrics). Your own entries stay.
delete from parda_jobs where customer like '[DEMO]%';                 -- items go with them
delete from parda_tailors where name in ('Ramesh','Suresh','Imran');
delete from parda_rates   where name in ('Eyelet curtain','Pleated curtain','Tab-top curtain','Pinch-pleat curtain');
delete from parda_fabrics where name in ('Velvet Maroon','Velvet Royal Blue','Net Cream','Net White','Blackout Grey','Cotton Linen Beige','Jacquard Gold','Silk Wine','Sheer Ivory','Lining Cream');

select (select count(*) from parda_jobs) as bills_left, (select count(*) from parda_tailors) as tailors_left,
       (select count(*) from parda_rates) as rates_left, (select count(*) from parda_fabrics) as fabrics_left;
