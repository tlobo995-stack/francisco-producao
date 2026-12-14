-- O dono definiu o Daniel como único responsável que lança no app.
delete from people where id in ('r-venilson', 'r-ozeli', 'r-renan');

update snapshots
set payload = jsonb_set(
  payload,
  '{pessoas}',
  coalesce(
    (
      select jsonb_agg(elem)
      from jsonb_array_elements(coalesce(payload->'pessoas', '[]'::jsonb)) elem
      where lower(coalesce(elem->>'name', '')) not in ('venilson', 'ozeli', 'renan')
        and coalesce(elem->>'id', '') not in ('r-venilson', 'r-ozeli', 'r-renan')
    ),
    '[]'::jsonb
  )
)
where payload ? 'pessoas';
