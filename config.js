// ============================================
// config.js —— 连接 Supabase 的配置
// 这里放的是"公开钥匙"（anon key），可以放进网页代码，
// 因为它只能按数据库里定好的规矩办事。
// "万能钥匙"（service_role key）绝不能出现在这里！
// ============================================

const SUPABASE_URL = 'https://eiijowtuzzhrvytrliej.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVpaWpvd3R1enpocnZ5dHJsaWVqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNTAyMTMsImV4cCI6MjExMTkyNjIxM30.WfgW0LbBfviguAm7TU2CRluDA2Wy68lt8Ee0FOF2lT0';

// 创建连接对象，后面所有页面都用它跟数据库打交道
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// 小工具：把文字里的特殊符号转义，防止页面被注入奇怪代码
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text == null ? '' : String(text);
  return div.innerHTML;
}
