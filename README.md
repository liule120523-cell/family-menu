# 家庭点菜网页

给家人朋友用的家常菜点菜网页，不涉及支付。

- 点菜页：`index.html`（客人用，不需要登录）
- 管理页：`admin-9527.html`（管理员用，需要登录；链接不要外传）
- 后端：Supabase（数据库存菜品和订单，Storage 存菜品照片，Auth 做管理员登录）
- 建表 SQL：`setup.sql`

代码里只有公开钥匙（anon key），万能钥匙（service_role key）绝不进代码。
