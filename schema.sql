-- PLAZA DATABASE SETUP. Safe to run many times, on a new or an existing Supabase project.
-- Supabase > SQL Editor > New query > paste everything > Run.
create table if not exists products(
  id bigint generated always as identity primary key,
  title text not null, price_cents int not null check(price_cents>0),
  category text not null, subcategory text not null default '',
  country text not null default 'PH', city text not null default '',
  currency text not null default 'PHP', description text default '',
  image_key text, images jsonb not null default '[]', attrs jsonb not null default '{}',
  address jsonb, seller_id text not null, created_at timestamptz default now());
create table if not exists orders(
  id bigint generated always as identity primary key,
  buyer_id text not null, email text, items jsonb not null, total_cents int not null,
  currency text not null default 'PHP', status text not null default 'awaiting_payment',
  pay_method text, pay_ref text, created_at timestamptz default now());
create table if not exists messages(
  id bigint generated always as identity primary key,
  thread_id text not null, sender_id text not null, from_admin boolean not null default false,
  body text not null, listing_id bigint, listing_title text, buyer_email text, buyer_name text,
  read_by_admin boolean not null default false, read_by_buyer boolean not null default false,
  created_at timestamptz default now());
create table if not exists reviews(
  id bigint generated always as identity primary key,
  order_id bigint not null, product_id bigint not null, buyer_id text not null, buyer_name text not null default 'Customer',
  rating int not null check(rating between 1 and 5), quality int check(quality between 1 and 5),
  communication int check(communication between 1 and 5), delivery int check(delivery between 1 and 5),
  recommend boolean, comment text not null default '', created_at timestamptz default now(),
  unique(order_id, product_id));
create table if not exists feedback(
  id bigint generated always as identity primary key,
  user_id text, email text, rating int check(rating between 1 and 5),
  message text not null, ip_hash text, created_at timestamptz default now());
-- Columns added in later versions (for databases created earlier)
alter table products add column if not exists subcategory text not null default '';
alter table products add column if not exists images jsonb not null default '[]';
alter table products add column if not exists attrs jsonb not null default '{}';
alter table orders add column if not exists status text not null default 'awaiting_payment';
alter table orders add column if not exists pay_method text;
alter table orders add column if not exists pay_ref text;
update products set category='Crafts & Handmade' where category='Crafts';
update products set category='Food & Drinks' where category='Food';
update products set category='Home & Living' where category='Home';
alter table orders add column if not exists delivery_method text not null default 'pickup';
alter table orders add column if not exists delivery_note text not null default '';
alter table orders add column if not exists proof_key text;
-- v2: many sellers, per-seller orders and private chats, admins list
create table if not exists sellers(
  user_id text primary key, shop_name text not null, city text not null default '', country text not null default 'PH',
  pay jsonb not null default '{}', suspended boolean not null default false,
  created_at timestamptz default now(), updated_at timestamptz default now());
create table if not exists admins(email text primary key, created_at timestamptz default now());
create table if not exists upload_log(id bigint generated always as identity primary key, user_id text not null, created_at timestamptz default now());
alter table products add column if not exists status text not null default 'active';
alter table orders add column if not exists seller_id text;
alter table messages add column if not exists buyer_id text;
alter table messages add column if not exists seller_id text;
alter table messages add column if not exists seller_name text;
alter table reviews add column if not exists seller_id text;
create index if not exists products_seller on products(seller_id);
create index if not exists orders_seller on orders(seller_id, created_at desc);
create index if not exists messages_buyer on messages(buyer_id);
create index if not exists messages_seller on messages(seller_id);
create index if not exists reviews_seller on reviews(seller_id);
create index if not exists upload_user on upload_log(user_id, created_at);
alter table sellers enable row level security;
alter table admins enable row level security;
alter table upload_log enable row level security;
-- Speed
create index if not exists products_created on products(created_at desc);
create index if not exists orders_buyer on orders(buyer_id, created_at desc);
create index if not exists messages_thread on messages(thread_id, id);
create index if not exists reviews_product on reviews(product_id);
create index if not exists feedback_ip on feedback(ip_hash, created_at);
-- Security: Row Level Security ON with no public policies. Only the server (secret key) can read or write.
alter table products enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
alter table reviews enable row level security;
alter table feedback enable row level security;
-- Public bucket for product photos (anyone can view, only the server can upload)
insert into storage.buckets(id,name,public) values('photos','photos',true) on conflict (id) do nothing;
-- Private bucket for payment receipts (never public; the owner views them through short-lived links)
insert into storage.buckets(id,name,public) values('proofs','proofs',false) on conflict (id) do nothing;
