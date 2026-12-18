-- Run once in Supabase SQL Editor (for tables you already created).
alter table orders add column if not exists status text not null default 'awaiting_payment';
alter table orders add column if not exists pay_method text;
alter table orders add column if not exists pay_ref text;
create table if not exists messages(
  id bigint generated always as identity primary key,
  thread_id text not null, sender_id text not null, from_admin boolean not null default false,
  body text not null, listing_id bigint, listing_title text, buyer_email text, buyer_name text,
  read_by_admin boolean not null default false, read_by_buyer boolean not null default false,
  created_at timestamptz default now());
alter table messages enable row level security;
