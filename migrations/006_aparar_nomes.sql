-- A limpeza do nome alheio deixou um espaço no fim de alguns textos da ficha.
update items
set foods = (
  select jsonb_agg(
    jsonb_set(
      jsonb_set(elem, '{name}', to_jsonb(btrim(elem->>'name'))),
      '{pretty}', to_jsonb(btrim(elem->>'pretty'))
    )
    order by ord
  )
  from jsonb_array_elements(foods) with ordinality as t(elem, ord)
)
where foods is not null;

update records
set breakdown = (
  select jsonb_agg(
    jsonb_set(
      jsonb_set(elem, '{name}', to_jsonb(btrim(elem->>'name'))),
      '{pretty}', to_jsonb(btrim(elem->>'pretty'))
    )
    order by ord
  )
  from jsonb_array_elements(breakdown) with ordinality as t(elem, ord)
)
where breakdown is not null;

update snapshots
set payload = replace(replace(payload::text, '250g "', '250g"'), '250G "', '250G"')::jsonb
where payload::text like '%250g "%' or payload::text like '%250G "%';
