-- ============================================
-- 家庭点菜网页：建表 + 安全规则（RLS）+ 预置菜品
-- 在 Supabase 的 SQL Editor 里整段粘贴运行
-- ============================================

-- 1. 菜品表
create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  description text default '',
  image_url text default '',
  created_at timestamptz default now()
);

-- 2. 订单表
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  note text default '',
  items jsonb not null default '[]',
  status text not null default '待处理',
  created_at timestamptz default now()
);

-- 3. 开启行级安全（RLS）
alter table public.dishes enable row level security;
alter table public.orders enable row level security;

-- 4. 菜品表规则：所有人可读，只有登录的管理员可增删改
create policy "dishes_read_all" on public.dishes
  for select using (true);
create policy "dishes_insert_admin" on public.dishes
  for insert to authenticated with check (true);
create policy "dishes_update_admin" on public.dishes
  for update to authenticated using (true) with check (true);
create policy "dishes_delete_admin" on public.dishes
  for delete to authenticated using (true);

-- 5. 订单表规则：所有人可新增，只有登录的管理员可读全部、可改状态
create policy "orders_insert_all" on public.orders
  for insert with check (true);
create policy "orders_read_admin" on public.orders
  for select to authenticated using (true);
create policy "orders_update_admin" on public.orders
  for update to authenticated using (true) with check (true);

-- 6. 照片存储桶（公开读）+ 上传规则（只有管理员能传）
insert into storage.buckets (id, name, public)
values ('dish-images', 'dish-images', true);

create policy "dish_images_insert_admin" on storage.objects
  for insert to authenticated with check (bucket_id = 'dish-images');
create policy "dish_images_update_admin" on storage.objects
  for update to authenticated using (bucket_id = 'dish-images');
create policy "dish_images_delete_admin" on storage.objects
  for delete to authenticated using (bucket_id = 'dish-images');

-- 7. 订单表开启实时推送（管理页新订单自动出现）
alter publication supabase_realtime add table public.orders;

-- 9. 给网页用的两个角色开表权限（少了这步，页面读不到数据会报 permission denied）
grant select on public.dishes to anon, authenticated;
grant insert, update, delete on public.dishes to authenticated;
grant insert on public.orders to anon, authenticated;
grant select, update on public.orders to authenticated;

-- 8. 预置菜品（照片之后在管理页上传）
insert into public.dishes (name, category, description) values
('西红柿炒鸡蛋', '热菜', ''),
('红烧肉', '热菜', ''),
('青椒肉丝', '热菜', ''),
('麻婆豆腐', '热菜', ''),
('宫保鸡丁', '热菜', ''),
('鱼香肉丝', '热菜', ''),
('地三鲜', '热菜', ''),
('酸辣土豆丝', '热菜', ''),
('糖醋排骨', '热菜', ''),
('清炒时蔬', '热菜', ''),
('紫菜蛋花汤', '汤', ''),
('可乐鸡翅', '热菜', '');

-- 10. 价格字段（2026-12-04 追加）：菜品加价格，订单加总价
alter table public.dishes add column if not exists price numeric(10,2) not null default 0;
alter table public.orders add column if not exists total numeric(10,2) not null default 0;

-- 给12道预置菜填参考价（之后在管理页改）
update public.dishes set price = 12 where name = '西红柿炒鸡蛋';
update public.dishes set price = 28 where name = '红烧肉';
update public.dishes set price = 18 where name = '青椒肉丝';
update public.dishes set price = 14 where name = '麻婆豆腐';
update public.dishes set price = 20 where name = '宫保鸡丁';
update public.dishes set price = 18 where name = '鱼香肉丝';
update public.dishes set price = 14 where name = '地三鲜';
update public.dishes set price = 10 where name = '酸辣土豆丝';
update public.dishes set price = 26 where name = '糖醋排骨';
update public.dishes set price = 10 where name = '清炒时蔬';
update public.dishes set price = 8 where name = '紫菜蛋花汤';
update public.dishes set price = 22 where name = '可乐鸡翅';
