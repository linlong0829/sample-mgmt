// AI生成
/* ===== 公用选机页逻辑 ===== */
let modelData = [];
let departments = [];
let selectedSample = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadDepartments();
  await loadModels();
  await loadWtxConfig();
});

/* ===== 加载问卷星配置 ===== */
async function loadWtxConfig() {
  try {
    const res = await fetch('/api/wtx-config');
    const config = await res.json();
    if (config.url) {
      document.getElementById('wtxBanner').style.display = 'block';
      document.getElementById('wtxLink').href = config.url;
    }
  } catch (e) { /* 忽略 */ }
}

/* ===== 加载部门列表 ===== */
async function loadDepartments() {
  try {
    const res = await fetch('/api/departments');
    departments = await res.json();
  } catch (e) { departments = []; }
}

/* ===== 加载可借样机（按机型分组） ===== */
async function loadModels() {
  try {
    const res = await fetch('/api/available-by-model');
    modelData = await res.json();
    renderModels();
  } catch (e) {
    document.getElementById('modelList').innerHTML = '<div class="empty-state">加载失败，请刷新重试</div>';
  }
}

/* ===== 渲染机型卡片 ===== */
function renderModels() {
  const container = document.getElementById('modelList');
  const empty = document.getElementById('emptyState');

  if (!modelData || modelData.length === 0) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  // 按品类分组
  const catMap = {};
  const catOrder = [];
  modelData.forEach(g => {
    const cat = g.category || '其他';
    if (!catMap[cat]) { catMap[cat] = []; catOrder.push(cat); }
    catMap[cat].push(g);
  });

  let html = '';
  catOrder.forEach(cat => {
    html += `<div class="category-section"><h3 class="category-title">${cat}</h3>`;
    catMap[cat].forEach(g => {
      const cardId = `card-${cat}-${g.model}`.replace(/\s+/g, '_');
      html += `
        <div class="model-card" id="${cardId}">
          <div class="model-header" onclick="toggleModel('${cardId}')">
            <div class="model-name">
              <svg class="model-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
              ${g.model}
            </div>
            <span class="avail-badge">${g.available} 台可借</span>
          </div>
          <div class="sn-list">
            ${g.items.map(item => `
              <div class="sn-item" onclick="openForm(${item.id}, '${g.model}', '${item.sn}')">
                <span class="sn-code">${item.sn}</span>
                <span class="sn-pick">选择 →</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    });
    html += '</div>';
  });
  container.innerHTML = html;
}

/* ===== 展开/折叠机型 ===== */
function toggleModel(cardId) {
  document.getElementById(cardId).classList.toggle('expanded');
}

/* ===== 打开借取表单 ===== */
function openForm(id, model, sn) {
  selectedSample = { id, model, sn };
  document.getElementById('fModel').textContent = model;
  document.getElementById('fSn').textContent = sn;
  document.getElementById('fName').value = '';
  document.getElementById('fDate').value = new Date().toISOString().split('T')[0];

  // 填充部门下拉
  const deptSelect = document.getElementById('fDept');
  deptSelect.innerHTML = '<option value="">请选择部门</option>' +
    departments.map(d => `<option value="${d}">${d}</option>`).join('');

  document.getElementById('formOverlay').classList.add('show');
}

function closeForm() {
  document.getElementById('formOverlay').classList.remove('show');
  selectedSample = null;
}

/* ===== 提交借取 ===== */
async function submitBorrow() {
  const borrower_name = document.getElementById('fName').value.trim();
  const department = document.getElementById('fDept').value;
  const borrow_date = document.getElementById('fDate').value;

  if (!borrower_name) return showToast('请输入姓名', 'error');
  if (!department) return showToast('请选择部门', 'error');
  if (!borrow_date) return showToast('请选择日期', 'error');

  try {
    const res = await fetch('/api/borrows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sample_id: selectedSample.id, borrower_name, department, borrow_date })
    });
    const d = await res.json();
    if (!res.ok) return showToast(d.error || '登记失败', 'error');

    // 显示成功
    closeForm();
    document.getElementById('sModel').textContent = selectedSample.model;
    document.getElementById('sSn').textContent = selectedSample.sn;
    document.getElementById('sName').textContent = borrower_name;
    document.getElementById('successOverlay').classList.add('show');

    // 刷新机型列表
    await loadModels();
  } catch (e) {
    showToast('网络错误', 'error');
  }
}

function closeSuccess() {
  document.getElementById('successOverlay').classList.remove('show');
  selectedSample = null;
}

/* ===== Toast ===== */
function showToast(msg, type) {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
