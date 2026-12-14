create table people (
  id text primary key,
  name text not null,
  active boolean not null default true,
  sort_order integer not null default 0
);

create unique index people_name_unique on people (lower(name));

create table items (
  id text primary key,
  saipos_id text,
  name text not null,
  pretty text not null,
  short_label text not null,
  kind text not null check (kind in ('benef', 'pizza25', 'pizza', 'insumo')),
  section text not null,
  unit text not null check (unit in ('KG', 'UN')),
  active boolean not null default true,
  sort_order integer not null default 0,
  chain text,
  chain_step integer,
  chain_label text,
  principal_name text,
  principal_pretty text,
  principal_qty numeric,
  principal_unit text,
  yield_qty numeric,
  batch_recipes integer,
  others_text text,
  ficha_date text,
  foods jsonb,
  grupo text
);

create unique index items_saipos_unique on items (saipos_id) where saipos_id is not null and saipos_id <> '';

create table records (
  id text primary key,
  kind text not null check (kind in ('producao', 'perda')),
  loss_kind text,
  item_id text,
  item_name text not null,
  saipos_id text,
  unit text not null,
  qty numeric not null,
  gross_qty numeric,
  gross_unit text,
  expected_qty numeric,
  deviation numeric,
  alert_yield boolean not null default false,
  alert_batch boolean not null default false,
  reason text,
  person_name text not null,
  event_date date not null,
  event_time text not null,
  status text not null default 'pendente' check (status in ('pendente', 'lancado')),
  launched_by text,
  launched_at timestamptz,
  breakdown jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index records_event_date on records (event_date);

create table audit_log (
  id bigserial primary key,
  record_id text,
  action text not null,
  person_name text,
  summary text,
  at timestamptz not null default now(),
  before_state jsonb,
  after_state jsonb
);

create index audit_record on audit_log (record_id);

create table sessions (
  token_hash text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table login_guard (
  ip text primary key,
  failures integer not null default 0,
  window_start timestamptz not null default now()
);

create table snapshots (
  taken_on date primary key,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
