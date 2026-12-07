create schema encyclopedia;
revoke all on schema encyclopedia from public, anon, authenticated;
create table encyclopedia.import_rows (sheet_name text not null, source_row integer not null check(source_row>0), cells jsonb not null, primary key(sheet_name,source_row));
alter table encyclopedia.import_rows enable row level security;
create table encyclopedia.import_batches (sheet_name text primary key, source_rows integer not null, imported_at timestamptz not null default now(), source_id text not null);
alter table encyclopedia.import_batches enable row level security;;
