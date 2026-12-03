// AI生成
/* ===== 管理员端逻辑 ===== */
const API = '';
let currentTab = 'samples';
let chartDept = null, chartModel = null;
let authToken = localStorage.getItem('adminToken') || '';

/* ===== 认证 ===== */
async function authFetch(url, options = {}) {
  options.headers = options.headers || {};
  if (authToken) options.headers['Authorization'] = `Bearer ${authToken}`;
  const res = await fetch(url, options);
  if (res.status === 401) { showLogin(); throw new Error('未登录'); }
  return res;
}

async function doLogin() {
  const username = document.getElementById('loginUser').value.trim();
  const password = document.getElementById('loginPass').value.trim();
  const errEl = document.getElementById('loginError');
  errEl.style.display = 'none';
  if (!username || !password) {
    errEl.textContent = '请输入账号和密码';
    errEl.style.display = 'block';
    return;
  }
  try {
    const res = await fetch(`${API}/api/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const d = await res.json();
    if (!res.ok) {
      errEl.textContent = d.error || '登录失败';
      errEl.style.display = 'block';
      return;
    }
    authToken = d.token;
    localStorage.setItem('adminToken', authToken);
    hideLogin();
    initAdmin();
  } catch (e) {
    errEl.textContent = '网络错误，请检查服务是否启动';
    errEl.style.display = 'block';
  }
}

function showLogin() {
  document.getElementById('loginOverlay').style.display = 'flex';
}

function hideLogin() {
  document.getElementById('loginOverlay').style.display = 'none';
}

function logout() {
  authToken = '';
  localStorage.removeItem('adminToken');
  showLogin();
}

function initAdmin() {
  loadDashboard();
  loadSamples();
  loadBorrows();
  loadDepartments();
  loadCategories();
  document.getElementById('publicLink').textContent = `${location.origin}/select.html`;
  document.getElementById('returnLink').textContent = `${location.origin}/return.html`;
}

async function loadCategories() {
  try {
    const res = await authFetch(`${API}/api/categories`);
    const cats = await res.json();
    const sel = document.getElementById('addCategory');
    sel.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
  } catch (e) { console.error(e); }
}

/* ===== 启动时检查登录状态 ===== */
document.addEventListener('DOMContentLoaded', () => {
  if (authToken) {
    fetch(`${API}/api/dashboard`, { headers: { 'Authorization': `Bearer ${authToken}` } })
      .then(res => { if (res.ok) { hideLogin(); initAdmin(); } else showLogin(); })
      .catch(() => showLogin());
  } else {
    showLogin();
  }
});

/* ===== Dashboard 统计 + 图表 ===== */
async function loadDashboard() {
  try {
    const res = await authFetch(`${API}/api/dashboard`);
    const d = await res.json();
    document.getElementById('statTotal').textContent = d.totalSamples;
    document.getElementById('statBorrowed').textContent = d.borrowedCount;
    document.getElementById('statAvailable').textContent = d.availableCount;
    document.getElementById('statTotalBorrows').textContent = d.totalBorrows;
    renderDeptChart(d.deptDist);
    renderModelChart(d.modelDist);
  } catch (e) { console.error('Dashboard load failed', e); }
}

function renderDeptChart(data) {
  const el = document.getElementById('chartDept');
  const empty = document.getElementById('chartDeptEmpty');
  if (!data || data.length === 0) { el.style.display = 'none'; empty.style.display = 'block'; return; }
  el.style.display = 'block'; empty.style.display = 'none';
  if (!chartDept) chartDept = echarts.init(el);
  chartDept.setOption({
    tooltip: { trigger: 'item', formatter: '{b}: {c} 次 ({d}%)' },
    legend: { bottom: 0, itemWidth: 10, itemHeight: 10, textStyle: { fontSize: 13, fontFamily: 'Outfit' } },
    series: [{
      type: 'pie', radius: ['40%', '70%'], center: ['50%', '45%'],
      itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
      label: { show: true, formatter: '{b}\n{d}%', fontSize: 12, fontFamily: 'Outfit' },
      data: data.map(i => ({ name: i.name, value: i.value })),
      color: ['#0f766e','#14b8a6','#6366f1','#f59e0b','#ef4444','#8b5cf6','#06b6d4']
    }]
  });
}

function renderModelChart(data) {
  const el = document.getElementById('chartModel');
  const empty = document.getElementById('chartModelEmpty');
  if (!data || data.length === 0) { el.style.display = 'none'; empty.style.display = 'block'; return; }
  el.style.display = 'block'; empty.style.display = 'none';
  if (!chartModel) chartModel = echarts.init(el);
  chartModel.setOption({
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    grid: { left: '3%', right: '5%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: {
      type: 'category', data: data.map(i => i.name),
      axisLabel: { fontSize: 12, fontFamily: 'Outfit', rotate: data.length > 5 ? 25 : 0 },
      axisTick: { show: false }, axisLine: { lineStyle: { color: '#e2e8f0' } }
    },
    yAxis: {
      type: 'value', splitLine: { lineStyle: { color: '#f1f5f9' } },
      axisLabel: { fontSize: 12, fontFamily: 'Outfit' }
    },
    series: [{
      type: 'bar', data: data.map(i => i.value), barWidth: '50%',
      itemStyle: { borderRadius: [6,6,0,0], color: new echarts.graphic.LinearGradient(0,0,0,1,[
        { offset: 0, color: '#14b8a6' }, { offset: 1, color: '#0f766e' }
      ]) }
    }]
  });
}

/* ===== 样机列表 ===== */
async function loadSamples() {
  try {
    const res = await authFetch(`${API}/api/samples`);
    const rows = await res.json();
    const tbody = document.getElementById('samplesBody');
    if (rows.length === 0) { tbody.innerHTML = '<tr><td colspan="6" class="empty">暂无样机</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td><span class="badge" style="background:#f0fdfa; color:var(--accent); font-size:12px;">${r.category || '其他'}</span></td>
        <td style="font-weight:600;">${r.model}</td>
        <td style="font-family:monospace;">${r.sn}</td>
        <td><span class="badge badge-${r.status}">${r.status === 'available' ? '可借' : '已借出'}</span></td>
        <td>${r.current_borrower || '-'}</td>
        <td>
          <button class="btn btn-outline btn-sm" onclick="showQr(${r.id}, '${r.model}', '${r.sn}')">二维码</button>
          <button class="btn btn-outline btn-sm" onclick="deleteSample(${r.id})" style="color:var(--danger);">删除</button>
        </td>
      </tr>
    `).join('');
  } catch (e) { console.error(e); }
}

/* ===== 借取记录 ===== */
async function loadBorrows() {
  try {
    const res = await authFetch(`${API}/api/borrows`);
    const rows = await res.json();
    const tbody = document.getElementById('borrowsBody');
    if (rows.length === 0) { tbody.innerHTML = '<tr><td colspan="7" class="empty">暂无借取记录</td></tr>'; return; }
    tbody.innerHTML = rows.map(r => `
      <tr>
        <td>${r.borrow_date}</td>
        <td style="font-weight:600;">${r.model}</td>
        <td style="font-family:monospace;">${r.sn}</td>
        <td>${r.borrower_name}</td>
        <td>${r.department}</td>
        <td><span class="badge badge-${r.status}">${r.status === 'active' ? '借出中' : '已归还'}</span></td>
        <td>${r.status === 'active' ? `<button class="btn btn-outline btn-sm" onclick="returnSample(${r.id})">归还</button>` : r.return_date || '-'}</td>
      </tr>
    `).join('');
  } catch (e) { console.error(e); }
}

/* ===== Tab 切换 ===== */
function switchTab(tab) {
  currentTab = tab;
  document.getElementById('tabSamples').classList.toggle('active', tab === 'samples');
  document.getElementById('tabBorrows').classList.toggle('active', tab === 'borrows');
  document.getElementById('tabDepts').classList.toggle('active', tab === 'depts');
  document.getElementById('tabWtx').classList.toggle('active', tab === 'wtx');
  document.getElementById('panelSamples').style.display = tab === 'samples' ? 'block' : 'none';
  document.getElementById('panelBorrows').style.display = tab === 'borrows' ? 'block' : 'none';
  document.getElementById('panelDepts').style.display = tab === 'depts' ? 'block' : 'none';
  document.getElementById('panelWtx').style.display = tab === 'wtx' ? 'block' : 'none';
  if (tab === 'wtx') loadWtxConfig();
}

/* ===== 添加样机 ===== */
function openAddModal() { document.getElementById('addModal').style.display = 'flex'; }
function closeAddModal() {
  document.getElementById('addModal').style.display = 'none';
  document.getElementById('addModel').value = '';
  document.getElementById('addSn').value = '';
}
async function confirmAdd() {
  const category = document.getElementById('addCategory').value;
  const model = document.getElementById('addModel').value.trim();
  const sn = document.getElementById('addSn').value.trim();
  if (!model || !sn) return showToast('请填写完整', 'error');
  try {
    const res = await authFetch(`${API}/api/samples`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, sn, category })
    });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '添加失败', 'error');
    closeAddModal(); showToast('添加成功', 'success');
    loadDashboard(); loadSamples();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 删除样机 ===== */
async function deleteSample(id) {
  if (!confirm('确认删除该样机？')) return;
  try {
    const res = await authFetch(`${API}/api/samples/${id}`, { method: 'DELETE' });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '删除失败', 'error');
    showToast('已删除', 'success'); loadDashboard(); loadSamples();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 归还样机 ===== */
async function returnSample(id) {
  try {
    const res = await authFetch(`${API}/api/borrows/${id}/return`, { method: 'PUT' });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '操作失败', 'error');
    showToast('归还成功', 'success');
    loadDashboard(); loadSamples(); loadBorrows();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 部门管理 ===== */
async function loadDepartments() {
  try {
    const res = await authFetch(`${API}/api/departments`);
    const depts = await res.json();
    const container = document.getElementById('deptTags');
    container.innerHTML = depts.map(d => `
      <span class="dept-tag">${d}<span class="remove" onclick="deleteDept('${d}')">&times;</span></span>
    `).join('');
  } catch (e) { console.error(e); }
}

async function addDept() {
  const name = document.getElementById('newDept').value.trim();
  if (!name) return showToast('请输入部门名称', 'error');
  try {
    const res = await authFetch(`${API}/api/departments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '添加失败', 'error');
    document.getElementById('newDept').value = '';
    showToast('已添加', 'success');
    loadDepartments();
  } catch (e) { showToast('网络错误', 'error'); }
}

async function deleteDept(name) {
  try {
    const res = await authFetch(`${API}/api/departments`, {
      method: 'DELETE', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name })
    });
    if (!res.ok) return showToast('删除失败', 'error');
    showToast('已删除', 'success');
    loadDepartments();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 复制公用链接 ===== */
function copyLink() {
  const link = document.getElementById('publicLink').textContent;
  navigator.clipboard.writeText(link).then(() => showToast('已复制', 'success'));
}

/* ===== 复制归还链接 ===== */
function copyReturnLink() {
  const link = document.getElementById('returnLink').textContent;
  navigator.clipboard.writeText(link).then(() => showToast('已复制', 'success'));
}

/* ===== 二维码 ===== */
function showQr(id, model, sn) {
  const url = `${location.origin}/borrow.html?sample_id=${id}`;
  document.getElementById('qrTitle').textContent = `${model} - ${sn}`;
  document.getElementById('qrUrl').textContent = url;
  const container = document.getElementById('qrCode');
  container.innerHTML = '';
  new QRCode(container, { text: url, width: 200, height: 200, colorDark: '#1e293b', colorLight: '#ffffff' });
  document.getElementById('qrModal').style.display = 'flex';
}
function closeQrModal() { document.getElementById('qrModal').style.display = 'none'; }

/* ===== Toast ===== */
function showToast(msg, type) {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}

/* ===== 窗口缩放重绘图表 ===== */
window.addEventListener('resize', () => {
  chartDept && chartDept.resize();
  chartModel && chartModel.resize();
});

/* ===== 问卷星配置 ===== */
async function loadWtxConfig() {
  try {
    const res = await authFetch(`${API}/api/wtx-config`);
    const config = await res.json();
    document.getElementById('wtxUrl').value = config.url || '';
    if (config.url) {
      const preview = document.getElementById('wtxPreviewLink');
      preview.href = config.url;
      preview.style.display = 'inline';
    } else {
      document.getElementById('wtxPreviewLink').style.display = 'none';
    }
  } catch (e) { console.error(e); }
}

async function saveWtxConfig() {
  const url = document.getElementById('wtxUrl').value.trim();
  try {
    const res = await authFetch(`${API}/api/wtx-config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url })
    });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '保存失败', 'error');
    showToast('保存成功', 'success');
    loadWtxConfig();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 导入借取记录 ===== */
async function importBorrows() {
  const jsonStr = document.getElementById('importJson').value.trim();
  if (!jsonStr) return showToast('请粘贴 JSON 数据', 'error');
  let records;
  try {
    records = JSON.parse(jsonStr);
  } catch (e) {
    return showToast('JSON 格式错误，请检查', 'error');
  }
  if (!Array.isArray(records) || records.length === 0) {
    return showToast('请提供非空数组', 'error');
  }
  try {
    const res = await authFetch(`${API}/api/import-borrows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ records })
    });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '导入失败', 'error');
    const resultEl = document.getElementById('importResult');
    resultEl.style.display = 'block';
    resultEl.style.background = '#dcfce7';
    resultEl.style.color = '#166534';
    resultEl.textContent = `导入完成：共 ${d.total} 条，成功 ${d.added} 条，跳过 ${d.skipped} 条`;
    showToast('导入成功', 'success');
    loadDashboard(); loadSamples(); loadBorrows();
  } catch (e) { showToast('网络错误', 'error'); }
}

/* ===== 下载 JSON 模板 ===== */
function downloadTemplate() {
  const template = [
    { borrower_name: '张三', department: '研发部', borrow_date: '2026-12-01', model: 'Mate 60 Pro', sn: 'SN20260001' },
    { borrower_name: '李四', department: '产品部', borrow_date: '2026-12-02', model: 'MateBook X', sn: '' }
  ];
  const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'import_template.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
