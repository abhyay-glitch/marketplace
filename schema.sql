-- Run once in Supabase: SQL Editor > New query > paste > Run. (Already have tables? Run migration-listings.sql instead.)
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
alter table products enable row level security;
alter table orders enable row level security;
alter table messages enable row level security;
insert into storage.buckets(id,name,public) values('photos','photos',true) on conflict (id) do nothing;
insert into products(title,price_cents,category,subcategory,description,seller_id,city,attrs) values
 ('Handwoven buri basket',45000,'Crafts & Handmade','Woven & Baskets','Sturdy market basket, woven in Iloilo.','seed','Iloilo City','{"color":"Natural","size":"Medium"}'),
 ('Dried mango, 500g',32000,'Food & Drinks','Snacks','No added sugar. Packed weekly.','seed','Cebu City','{"size":"500g"}');
