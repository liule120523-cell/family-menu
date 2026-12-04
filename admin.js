// ============================================
// admin.js —— 管理页的逻辑
// 功能：登录、看订单（实时）、改订单状态、菜品增删改、传照片
// ============================================

let editingDishId = null;   // 正在编辑的菜品编号（null 表示新增）
let editingImageUrl = '';   // 正在编辑的菜品原有照片链接

// 价格显示：整数不带小数，有角分才显示两位
function fmtPrice(n) {
  const v = Number(n) || 0;
  return '¥' + (Number.isInteger(v) ? v : v.toFixed(2));
}

// ---------- 登录状态检查 ----------
async function checkLogin() {
  const { data } = await supabaseClient.auth.getSession();
  if (data.session) {
    showAdmin();
  } else {
    document.getElementById('loginView').style.display = 'block';
    document.getElementById('adminView').style.display = 'none';
  }
}

function showAdmin() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('adminView').style.display = 'block';
  loadOrders();
  loadDishManage();
  subscribeOrders();
}

// ---------- 登录 / 退出 ----------
async function login() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  if (!email || !password) { showToast('邮箱和密码都要填'); return; }

  const btn = document.getElementById('loginBtn');
  btn.disabled = true;
  btn.textContent = '登录中…';

  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });

  btn.disabled = false;
  btn.textContent = '登录';

  if (error) {
    showToast('登录失败，邮箱或密码不对');
    return;
  }
  showToast('登录成功');
  showAdmin();
}

async function logout() {
  await supabaseClient.auth.signOut();
  location.reload();
}

// ---------- 订单列表 ----------
async function loadOrders() {
  const { data, error } = await supabaseClient
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  const loading = document.getElementById('ordersLoading');
  if (error) {
    loading.textContent = '订单加载失败，请刷新重试';
    return;
  }
  loading.style.display = 'none';

  const list = document.getElementById('orderList');
  if (!data.length) {
    list.innerHTML = '<p class="empty-tip">还没有订单，客人下单后会出现在这里</p>';
    return;
  }

  list.innerHTML = data.map(o => {
    const time = new Date(o.created_at).toLocaleString('zh-CN', { hour12: false });
    const items = (o.items || []).map(it =>
      `<div class="order-item">${escapeHtml(it.name)} <span>×${it.qty}</span>${it.price ? ` <span style="color:#999">${fmtPrice(it.price)}</span>` : ''}</div>`
    ).join('');
    const done = o.status === '已完成';
    return `
      <div class="order-card">
        <div class="order-head">
          <span class="order-who">${escapeHtml(o.customer_name)}</span>
          <span class="order-time">${time}</span>
        </div>
        ${items}
        ${o.note ? `<div class="order-note">备注：${escapeHtml(o.note)}</div>` : ''}
        ${Number(o.total) > 0 ? `<div class="order-total">合计 ${fmtPrice(o.total)}</div>` : ''}
        <button class="status-btn ${done ? 'done' : ''}"
          onclick="toggleStatus('${o.id}', '${o.status}')">
          ${done ? '✅ 已完成（点我改回待处理）' : '⏳ 待处理（点我标已完成）'}
        </button>
      </div>`;
  }).join('');
}

// 新订单实时出现：订阅 orders 表的变化，有变化就重新加载列表
let subscribed = false;
function subscribeOrders() {
  if (subscribed) return;
  subscribed = true;
  supabaseClient
    .channel('orders-live')
    .on('postgres_changes',
      { event: '*', schema: 'public', table: 'orders' },
      () => loadOrders())
    .subscribe();
}

// 切换订单状态：待处理 <-> 已完成
async function toggleStatus(id, current) {
  const next = current === '已完成' ? '待处理' : '已完成';
  const { error } = await supabaseClient
    .from('orders')
    .update({ status: next })
    .eq('id', id);
  if (error) { showToast('修改失败，请重试'); return; }
  loadOrders();
}

// ---------- 菜品管理 ----------
async function loadDishManage() {
  const { data, error } = await supabaseClient
    .from('dishes')
    .select('*')
    .order('created_at', { ascending: true });

  const list = document.getElementById('dishManageList');
  if (error) {
    list.innerHTML = '<p class="empty-tip">菜品加载失败，请刷新重试</p>';
    return;
  }

  list.innerHTML = data.map(d => `
    <div class="dish-card">
      ${d.image_url
        ? `<img class="dish-img" src="${escapeHtml(d.image_url)}" alt="">`
        : `<div class="dish-img placeholder">🍽️</div>`}
      <div class="dish-info">
        <div class="dish-name">${escapeHtml(d.name)}</div>
        <div class="dish-desc">${escapeHtml(d.category)}${d.description ? ' · ' + escapeHtml(d.description) : ''}</div>
        <div class="dish-price">${fmtPrice(d.price)}</div>
      </div>
      <div class="manage-btns">
        <button class="mini-btn" onclick='openDishModal(${JSON.stringify(d)})'>编辑</button>
        <button class="mini-btn danger" onclick="deleteDish('${d.id}', '${escapeHtml(d.name)}')">删除</button>
      </div>
    </div>`).join('');
}

// 打开菜品弹窗：传菜品对象是编辑，不传是新增
function openDishModal(dish) {
  editingDishId = dish ? dish.id : null;
  editingImageUrl = dish ? (dish.image_url || '') : '';
  document.getElementById('dishModalTitle').textContent = dish ? '编辑菜品' : '新增菜品';
  document.getElementById('dishName').value = dish ? dish.name : '';
  document.getElementById('dishCategory').value = dish ? dish.category : '热菜';
  document.getElementById('dishDesc').value = dish ? (dish.description || '') : '';
  document.getElementById('dishPrice').value = dish ? (dish.price ?? '') : '';
  document.getElementById('dishPhoto').value = '';

  const preview = document.getElementById('dishPhotoPreview');
  if (editingImageUrl) {
    preview.src = editingImageUrl;
    preview.style.display = 'block';
  } else {
    preview.style.display = 'none';
  }

  document.getElementById('dishModal').style.display = 'flex';
}

function closeDishModal() {
  document.getElementById('dishModal').style.display = 'none';
}

// 选了照片先预览
document.getElementById('dishPhoto').addEventListener('change', e => {
  const file = e.target.files[0];
  if (!file) return;
  const preview = document.getElementById('dishPhotoPreview');
  preview.src = URL.createObjectURL(file);
  preview.style.display = 'block';
});

// 保存菜品（新增或编辑）
async function saveDish() {
  const name = document.getElementById('dishName').value.trim();
  const category = document.getElementById('dishCategory').value;
  const description = document.getElementById('dishDesc').value.trim();
  const price = Number(document.getElementById('dishPrice').value) || 0;
  const photoFile = document.getElementById('dishPhoto').files[0];

  if (!name) { showToast('菜名不能为空'); return; }

  const btn = document.getElementById('saveDishBtn');
  btn.disabled = true;
  btn.textContent = '保存中…';

  // 如果选了新照片，先上传到云端相册
  let imageUrl = editingImageUrl;
  if (photoFile) {
    const ext = (photoFile.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `dish-${Date.now()}.${ext}`;
    const { error: upError } = await supabaseClient.storage
      .from('dish-images')
      .upload(path, photoFile);
    if (upError) {
      btn.disabled = false;
      btn.textContent = '保存';
      showToast('照片上传失败，请重试');
      return;
    }
    imageUrl = supabaseClient.storage.from('dish-images').getPublicUrl(path).data.publicUrl;
  }

  const payload = { name, category, description, price, image_url: imageUrl };
  let error;
  if (editingDishId) {
    ({ error } = await supabaseClient.from('dishes').update(payload).eq('id', editingDishId));
  } else {
    ({ error } = await supabaseClient.from('dishes').insert(payload));
  }

  btn.disabled = false;
  btn.textContent = '保存';

  if (error) { showToast('保存失败，请重试'); return; }
  closeDishModal();
  showToast('保存成功');
  loadDishManage();
}

// 删除菜品
async function deleteDish(id, name) {
  if (!confirm(`确定要删除「${name}」吗？删了客人就点不到这道菜了。`)) return;
  const { error } = await supabaseClient.from('dishes').delete().eq('id', id);
  if (error) { showToast('删除失败，请重试'); return; }
  showToast('已删除');
  loadDishManage();
}

// ---------- 小提示气泡 ----------
let toastTimer = null;
function showToast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 2200);
}

// ---------- 绑定按钮 ----------
document.getElementById('loginBtn').addEventListener('click', login);
document.getElementById('loginPassword').addEventListener('keydown', e => {
  if (e.key === 'Enter') login();
});
document.getElementById('logoutBtn').addEventListener('click', logout);

document.getElementById('tabOrders').addEventListener('click', () => {
  document.getElementById('tabOrders').classList.add('active');
  document.getElementById('tabDishes').classList.remove('active');
  document.getElementById('ordersSection').style.display = 'block';
  document.getElementById('dishesSection').style.display = 'none';
});
document.getElementById('tabDishes').addEventListener('click', () => {
  document.getElementById('tabDishes').classList.add('active');
  document.getElementById('tabOrders').classList.remove('active');
  document.getElementById('dishesSection').style.display = 'block';
  document.getElementById('ordersSection').style.display = 'none';
});

document.getElementById('addDishBtn').addEventListener('click', () => openDishModal(null));
document.getElementById('closeDishBtn').addEventListener('click', closeDishModal);
document.getElementById('saveDishBtn').addEventListener('click', saveDish);

// 页面打开先检查登录状态
checkLogin();
