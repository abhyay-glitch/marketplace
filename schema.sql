create table if not exists products(
  id serial primary key, title text not null, price_cents int not null check(price_cents>0),
  category text not null, country text not null default 'PH', city text not null default '', currency text not null default 'PHP', address jsonb, description text default '', image_key text,
  seller_id text not null, created_at timestamptz default now());
create table if not exists orders(
  id serial primary key, buyer_id text not null, email text, items jsonb not null,
  total_cents int not null, currency text not null default 'PHP', created_at timestamptz default now());
insert into products(title,price_cents,category,description,seller_id) values
 ('Handwoven buri basket',45000,'Crafts','Sturdy market basket, woven in Iloilo.','seed'),
 ('Dried mango, 500g',32000,'Food','No added sugar. Packed weekly.','seed'),
 ('Hablon throw pillow',68000,'Home','Traditional Panay weave, 18-inch cover.','seed');
