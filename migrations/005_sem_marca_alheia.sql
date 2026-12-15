-- Nomes visíveis ficam só da Pizzaria Francisco. O código do Saipos não muda.
update items set section = 'p25' where section = 'maioca';

update items
set name = trim(regexp_replace(name, '\s*maioca\s*', ' ', 'gi'))
where name ilike '%maioca%';

update items
set pretty = trim(regexp_replace(pretty, '\s*maioca\s*', ' ', 'gi'))
where pretty ilike '%maioca%';

update items
set short_label = trim(regexp_replace(short_label, '\s*maioca\s*', ' ', 'gi'))
where short_label ilike '%maioca%';

update items
set principal_name = trim(regexp_replace(principal_name, '\s*maioca\s*', ' ', 'gi'))
where principal_name ilike '%maioca%';

update items
set principal_pretty = trim(regexp_replace(principal_pretty, '\s*maioca\s*', ' ', 'gi'))
where principal_pretty ilike '%maioca%';

update items
set others_text = trim(regexp_replace(others_text, '\s*maioca\s*', ' ', 'gi'))
where others_text ilike '%maioca%';

update items
set foods = regexp_replace(foods::text, '\s*maioca\s*', ' ', 'gi')::jsonb
where foods::text ilike '%maioca%';

update records
set item_name = trim(regexp_replace(item_name, '\s*maioca\s*', ' ', 'gi'))
where item_name ilike '%maioca%';

update records
set breakdown = regexp_replace(breakdown::text, '\s*maioca\s*', ' ', 'gi')::jsonb
where breakdown::text ilike '%maioca%';

update snapshots
set payload = regexp_replace(
  replace(payload::text, '"maioca"', '"p25"'),
  '\s*maioca\s*',
  ' ',
  'gi'
)::jsonb
where payload::text ilike '%maioca%';
