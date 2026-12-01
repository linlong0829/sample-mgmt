// AI生成
/* ===== 借取人端逻辑 ===== */
const params = new URLSearchParams(location.search);
const sampleId = params.get('sample_id');
let sampleData = null;

document.addEventListener('DOMContentLoaded', async () => {
  if (!sampleId) { showError('未检测到样机信息，请扫描样机二维码进入'); return; }
  try {
    const res = await fetch(`/api/samples/${sampleId}`);
    const d = await res.json();
    if (!res.ok) { showError(d.error || '样机不存在'); return; }
    if (d.status === 'borrowed') { showError('该样机已被借出，请先归还再登记'); return; }

    sampleData = d;
    document.getElementById('loadingView').style.display = 'none';
    document.getElementById('formView').style.display = 'block';
    document.getElementById('infoModel').textContent = d.model;
    document.getElementById('infoSn').textContent = d.sn;
    document.getElementById('borrowDate').value = new Date().toISOString().split('T')[0];
  } catch (e) { showError('网络错误，请重试'); }
});

document.getElementById('borrowForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const borrower_name = document.getElementById('borrowerName').value.trim();
  const department = document.getElementById('department').value;
  const borrow_date = document.getElementById('borrowDate').value;
  if (!borrower_name || !department || !borrow_date) return;

  try {
    const res = await fetch('/api/borrows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sample_id: Number(sampleId), borrower_name, department, borrow_date })
    });
    const d = await res.json();
    if (!res.ok) { showToast(d.error || '登记失败', 'error'); return; }

    document.getElementById('formView').style.display = 'none';
    document.getElementById('successView').style.display = 'block';
    document.getElementById('okModel').textContent = sampleData.model;
    document.getElementById('okSn').textContent = sampleData.sn;
    document.getElementById('okBorrower').textContent = borrower_name;
  } catch (e) { showToast('网络错误', 'error'); }
});

function showError(msg) {
  document.getElementById('loadingView').style.display = 'none';
  document.getElementById('errorView').style.display = 'block';
  document.getElementById('errorMsg').textContent = msg;
}

function showToast(msg, type) {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
