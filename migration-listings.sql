-- Run once in Supabase SQL Editor (for tables you already created).
alter table products add column if not exists subcategory text not null default '';
alter table products add column if not exists images jsonb not null default '[]';
alter table products add column if not exists attrs jsonb not null default '{}';
update products set category='Crafts & Handmade' where category='Crafts';
update products set category='Food & Drinks' where category='Food';
update products set category='Home & Living' where category='Home';
insert into storage.buckets(id,name,public) values('photos','photos',true) on conflict (id) do nothing;
