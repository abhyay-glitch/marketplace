-- Run once in Supabase: SQL Editor > New query > paste > Run.
create table if not exists products(
  id bigint generated always as identity primary key,
  title text not null, price_cents int not null check(price_cents>0),
  category text not null, country text not null default 'PH', city text not null default '',
  currency text not null default 'PHP', description text default '', image_key text,
  address jsonb, seller_id text not null, created_at timestamptz default now());
create table if not exists orders(
  id bigint generated always as identity primary key,
  buyer_id text not null, email text, items jsonb not null, total_cents int not null,
  currency text not null default 'PHP', created_at timestamptz default now());
-- Row Level Security ON with no policies: the browser's public key cannot read or write these tables.
-- Only the server (secret key) can.
alter table products enable row level security;
alter table orders enable row level security;
-- Public bucket for product photos (reading is public, uploading only through the server).
insert into storage.buckets(id,name,public) values('photos','photos',true) on conflict (id) do nothing;
insert into products(title,price_cents,category,description,seller_id,city) values
 ('Handwoven buri basket',45000,'Crafts','Sturdy market basket, woven in Iloilo.','seed','Iloilo City'),
 ('Dried mango, 500g',32000,'Food','No added sugar. Packed weekly.','seed','Cebu City'),
 ('Hablon throw pillow',68000,'Home','Traditional Panay weave, 18-inch cover.','seed','Iloilo City');
