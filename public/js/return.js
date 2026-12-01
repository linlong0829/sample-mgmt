// AI生成
/* ===== 样机归还页逻辑 ===== */
let activeBorrows = [];
let selectedBorrow = null;
let photoBase64 = null;

/* ===== 按姓名查询借出设备 ===== */
async function searchDevices() {
  const name = document.getElementById('searchName').value.trim();
  if (!name) return showToast('请输入姓名', 'error');

  try {
    const res = await fetch(`/api/borrows/by-name?name=${encodeURIComponent(name)}`);
    const data = await res.json();
    if (!res.ok) return showToast(data.error || '查询失败', 'error');

    activeBorrows = data;
    renderDevices();
  } catch (e) {
    showToast('网络错误，请检查服务是否启动', 'error');
  }
}

/* ===== 渲染设备列表 ===== */
function renderDevices() {
  const list = document.getElementById('deviceList');
  const empty = document.getElementById('emptyState');
  const init = document.getElementById('initState');

  init.style.display = 'none';

  if (activeBorrows.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  list.innerHTML = activeBorrows.map(b => `
    <div class="device-card">
      <div class="device-info">
        <div class="device-model">${b.model}</div>
        <div class="device-sn">SN: ${b.sn}</div>
        <div class="device-date">借取日期: ${b.borrow_date}</div>
      </div>
      <button class="btn btn-primary" onclick="openReturn(${b.id})">归还</button>
    </div>
  `).join('');
}

/* ===== 打开归还表单 ===== */
function openReturn(borrowId) {
  const b = activeBorrows.find(x => x.id === borrowId);
  if (!b) return;
  selectedBorrow = b;
  photoBase64 = null;

  document.getElementById('rModel').textContent = b.model;
  document.getElementById('rSn').textContent = b.sn;
  document.getElementById('rBorrowDate').textContent = b.borrow_date;
  document.getElementById('rDate').value = new Date().toISOString().split('T')[0];

  // 重置照片上传
  const upload = document.getElementById('photoUpload');
  upload.className = 'photo-upload';
  upload.innerHTML = `
    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="1.5" style="margin:0 auto;"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
    <p class="photo-hint">点击拍照或选择图片</p>
  `;
  document.getElementById('photoInput').value = '';

  document.getElementById('returnOverlay').classList.add('show');
}

function closeReturn() {
  document.getElementById('returnOverlay').classList.remove('show');
  selectedBorrow = null;
  photoBase64 = null;
}

/* ===== 处理照片选择 + 水印 ===== */
function handlePhoto(input) {
  const file = input.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      // 创建 canvas 添加水印
      const canvas = document.createElement('canvas');
      let w = img.width, h = img.height;
      // 限制最大宽度 800px
      if (w > 800) { h = Math.round(h * 800 / w); w = 800; }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);

      // 水印文字
      const now = new Date();
      const dateStr = now.toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-');
      const watermarkLines = [
        '样机归还确认',
        dateStr,
        `SN: ${selectedBorrow.sn}`
      ];

      // 半透明背景条
      const fontSize = Math.max(12, Math.round(w / 40));
      const barHeight = fontSize * watermarkLines.length + 16;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(0, h - barHeight, w, barHeight);

      // 水印文字
      ctx.fillStyle = '#ffffff';
      ctx.font = `${fontSize}px sans-serif`;
      ctx.textAlign = 'left';
      watermarkLines.forEach((line, i) => {
        ctx.fillText(line, 10, h - barHeight + fontSize * (i + 1) + 4);
      });

      photoBase64 = canvas.toDataURL('image/jpeg', 0.85);

      // 显示预览
      const upload = document.getElementById('photoUpload');
      upload.className = 'photo-upload has-photo';
      upload.innerHTML = `<img class="photo-preview" src="${photoBase64}">`;
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

/* ===== 提交归还 ===== */
async function submitReturn() {
  if (!photoBase64) return showToast('请上传设备照片', 'error');
  const return_date = document.getElementById('rDate').value;
  if (!return_date) return showToast('请选择归还日期', 'error');

  try {
    const res = await fetch(`/api/borrows/${selectedBorrow.id}/return`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ return_date, photo: photoBase64 })
    });
    const data = await res.json();
    if (!res.ok) return showToast(data.error || '归还失败', 'error');

    // 显示成功
    closeReturn();
    document.getElementById('sModel').textContent = selectedBorrow.model;
    document.getElementById('sSn').textContent = selectedBorrow.sn;
    document.getElementById('sDate').textContent = return_date;
    document.getElementById('successOverlay').classList.add('show');

    // 刷新设备列表
    await searchDevices();
  } catch (e) {
    showToast('网络错误', 'error');
  }
}

function closeSuccess() {
  document.getElementById('successOverlay').classList.remove('show');
  selectedBorrow = null;
  photoBase64 = null;
}

/* ===== Toast ===== */
function showToast(msg, type) {
  const t = document.createElement('div');
  t.className = `toast toast-${type}`;
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2500);
}
