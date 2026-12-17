-- Run once in the Neon SQL Editor if you already created the tables.
alter table products add column if not exists country text not null default 'PH';
alter table products add column if not exists city text not null default '';
alter table products add column if not exists currency text not null default 'PHP';
alter table products add column if not exists address jsonb;
alter table orders add column if not exists currency text not null default 'PHP';
