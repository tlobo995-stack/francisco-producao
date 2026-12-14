alter table records drop constraint if exists records_kind_check;
alter table records add constraint records_kind_check check (kind in ('producao', 'perda', 'contagem'));
