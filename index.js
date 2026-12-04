// ============================================
// index.js —— 点菜页的逻辑
// 功能：读菜单、加菜减菜、提交订单
// ============================================

let dishes = [];        // 从数据库读到的全部菜品
let cart = {};          // 已点列表：菜品编号 -> 数量
let currentCat = '全部'; // 当前选中的分类

// 价格显示：整数不带小数，有角分才显示两位
function fmtPrice(n) {
  const v = Number(n) || 0;
  return '¥' + (Number.isInteger(v) ? v : v.toFixed(2));
}

// ---------- 1. 从数据库读菜单 ----------
async function loadDishes() {
  const { data, error } = await supabaseClient
    .from('dishes')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    document.getElementById('dishList').innerHTML =
      '<p class="loading">菜单加载失败，请刷新重试</p>';
    return;
  }
  dishes = data;
  renderDishes();
}

// ---------- 2. 把菜品画到页面上 ----------
function renderDishes() {
  const list = document.getElementById('dishList');
  const filtered = currentCat === '全部'
    ? dishes
    : dishes.filter(d => d.category === currentCat);

  if (!filtered.length) {
    list.innerHTML = '<p class="loading">这个分类还没有菜</p>';
    return;
  }

  list.innerHTML = filtered.map(d => {
    const qty = cart[d.id] || 0;
    const img = d.image_url
      ? `<img class="dish-img" src="${escapeHtml(d.image_url)}" alt="">`
      : `<div class="dish-img placeholder">🍽️</div>`;
    const stepper = qty > 0
      ? `<button onclick="changeQty('${d.id}', -1)">−</button>
         <span>${qty}</span>
         <button onclick="changeQty('${d.id}', 1)">+</button>`
      : `<button class="add-btn" onclick="changeQty('${d.id}', 1)">+</button>`;

    return `
      <div class="dish-card">
        ${img}
        <div class="dish-info">
          <div class="dish-name">${escapeHtml(d.name)}</div>
          <div class="dish-desc">${escapeHtml(d.description || '')}</div>
          <div class="dish-price">${fmtPrice(d.price)}</div>
        </div>
        <div class="stepper">${stepper}</div>
      </div>`;
  }).join('');
}

// ---------- 3. 加菜 / 减菜 ----------
function changeQty(id, delta) {
  cart[id] = (cart[id] || 0) + delta;
  if (cart[id] <= 0) delete cart[id];
  renderDishes();
  renderBottomBar();
  if (document.getElementById('cartModal').style.display !== 'none') {
    renderCart();
  }
}

// 已点总数
function cartTotal() {
  return Object.values(cart).reduce((sum, n) => sum + n, 0);
}

// 已点总价
function cartTotalPrice() {
  return Object.entries(cart).reduce((sum, [id, qty]) => {
    const d = dishes.find(x => x.id === id);
    return sum + (d ? Number(d.price) || 0 : 0) * qty;
  }, 0);
}

// 底部栏：显示已点数量和总价
function renderBottomBar() {
  const total = cartTotal();
  document.getElementById('bottombar').style.display = total ? 'flex' : 'none';
  document.getElementById('cartCount').textContent =
    `已点 ${total} 道 · ${fmtPrice(cartTotalPrice())}`;
}

// ---------- 4. 已点列表弹窗 ----------
function openCart() {
  renderCart();
  document.getElementById('cartModal').style.display = 'flex';
}
function closeCart() {
  document.getElementById('cartModal').style.display = 'none';
}

function renderCart() {
  const box = document.getElementById('cartItems');
  const totalBox = document.getElementById('cartTotal');
  const entries = Object.entries(cart);
  if (!entries.length) {
    box.innerHTML = '<p class="empty-tip">还没点菜，去菜单里点 "+" 吧</p>';
    totalBox.textContent = '';
    return;
  }
  box.innerHTML = entries.map(([id, qty]) => {
    const d = dishes.find(x => x.id === id);
    if (!d) return '';
    return `
      <div class="cart-row">
        <span class="name">${escapeHtml(d.name)} <span style="color:#e8590c">${fmtPrice(d.price)}</span></span>
        <div class="stepper">
          <button onclick="changeQty('${id}', -1)">−</button>
          <span>${qty}</span>
          <button onclick="changeQty('${id}', 1)">+</button>
        </div>
      </div>`;
  }).join('');
  totalBox.textContent = `合计 ${fmtPrice(cartTotalPrice())}`;
}

// ---------- 5. 提交订单 ----------
async function submitOrder() {
  const name = document.getElementById('customerName').value.trim();
  const note = document.getElementById('orderNote').value.trim();

  if (!cartTotal()) { showToast('还没点菜呢'); return; }
  if (!name) { showToast('请填一下你的称呼'); return; }

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.textContent = '提交中…';

  const items = Object.entries(cart).map(([id, qty]) => {
    const d = dishes.find(x => x.id === id);
    return { name: d ? d.name : '未知菜品', qty, price: d ? Number(d.price) || 0 : 0 };
  });

  const { error } = await supabaseClient
    .from('orders')
    .insert({ customer_name: name, note, items, total: cartTotalPrice() });

  btn.disabled = false;
  btn.textContent = '提交订单';

  if (error) {
    showToast('提交失败，请重试');
    return;
  }

  cart = {};
  renderDishes();
  renderBottomBar();
  closeCart();
  showToast('提交成功！等着开饭吧 🎉');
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
document.getElementById('tabs').addEventListener('click', e => {
  if (!e.target.classList.contains('tab')) return;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  e.target.classList.add('active');
  currentCat = e.target.dataset.cat;
  renderDishes();
});
document.getElementById('viewCartBtn').addEventListener('click', openCart);
document.getElementById('closeCartBtn').addEventListener('click', closeCart);
document.getElementById('submitBtn').addEventListener('click', submitOrder);

// 页面打开就加载菜单
loadDishes();
