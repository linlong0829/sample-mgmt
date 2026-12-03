// AI生成
const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const crypto = require('crypto');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

/* ============ 登录认证 ============ */
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';
const tokens = new Set();

function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: '未登录' });
  const token = auth.slice(7);
  if (!tokens.has(token)) return res.status(401).json({ error: '登录已过期' });
  next();
}

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  if (username !== ADMIN_USER || password !== ADMIN_PASS) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }
  const token = crypto.randomBytes(32).toString('hex');
  tokens.add(token);
  res.json({ ok: true, token });
});

/* ============ Dashboard 统计 ============ */
app.get('/api/dashboard', requireAuth, (req, res) => {
  res.json(db.dashboard());
});

/* ============ 样机管理 ============ */
app.get('/api/samples', requireAuth, (req, res) => {
  res.json(db.listSamples());
});

app.post('/api/samples', requireAuth, (req, res) => {
  const { model, sn, category } = req.body;
  if (!model || !sn) return res.status(400).json({ error: '机型和SN不能为空' });
  try {
    const sample = db.addSample(model, sn, category);
    res.status(201).json(sample);
  } catch (e) {
    res.status(409).json({ error: e.message });
  }
});

app.delete('/api/samples/:id', requireAuth, (req, res) => {
  try {
    db.deleteSample(req.params.id);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/* ============ 借取登记 ============ */
app.get('/api/samples/:id', (req, res) => {
  const sample = db.getSample(req.params.id);
  if (!sample) return res.status(404).json({ error: '样机不存在' });
  res.json(sample);
});

app.post('/api/borrows', (req, res) => {
  const { sample_id, borrower_name, department, borrow_date } = req.body;
  if (!sample_id || !borrower_name || !department || !borrow_date) {
    return res.status(400).json({ error: '请填写完整信息' });
  }
  try {
    db.addBorrow(sample_id, borrower_name, department, borrow_date);
    res.status(201).json({ ok: true, message: '登记成功' });
  } catch (e) {
    const code = e.message.includes('不存在') ? 404 : 409;
    res.status(code).json({ error: e.message });
  }
});

app.put('/api/borrows/:id/return', (req, res) => {
  try {
    const { return_date, photo } = req.body;
    let photoPath = null;
    if (photo) {
      const base64Data = photo.replace(/^data:image\/\w+;base64,/, '');
      const fileName = `return_${req.params.id}_${Date.now()}.png`;
      fs.writeFileSync(path.join(uploadsDir, fileName), Buffer.from(base64Data, 'base64'));
      photoPath = `/uploads/${fileName}`;
    }
    db.returnBorrow(req.params.id, return_date, photoPath);
    res.json({ ok: true, message: '归还成功', photo_path: photoPath });
  } catch (e) {
    const code = e.message.includes('不存在') ? 404 : 400;
    res.status(code).json({ error: e.message });
  }
});

app.get('/api/borrows/by-name', (req, res) => {
  const { name } = req.query;
  if (!name) return res.status(400).json({ error: '请输入姓名' });
  res.json(db.findBorrowsByName(name));
});

app.get('/api/borrows', requireAuth, (req, res) => {
  res.json(db.listBorrows());
});

/* ============ 部门管理 ============ */
app.get('/api/departments', (req, res) => {
  res.json(db.listDepartments());
});

app.post('/api/departments', requireAuth, (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: '部门名称不能为空' });
  try {
    res.status(201).json(db.addDepartment(name.trim()));
  } catch (e) {
    res.status(409).json({ error: e.message });
  }
});

app.delete('/api/departments', requireAuth, (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: '部门名称不能为空' });
  res.json(db.deleteDepartment(name));
});

/* ============ 设备品类 ============ */
app.get('/api/categories', (req, res) => {
  res.json(db.listCategories());
});

/* ============ 按机型分组可借样机（公用选机页） ============ */
app.get('/api/available-by-model', (req, res) => {
  res.json(db.availableByModel());
});

/* ============ 问卷星配置 ============ */
app.get('/api/wtx-config', (req, res) => {
  res.json(db.getWtxConfig());
});

app.put('/api/wtx-config', requireAuth, (req, res) => {
  const { url } = req.body;
  res.json(db.saveWtxConfig(url));
});

/* ============ 导入借取记录（问卷星导出） ============ */
app.post('/api/import-borrows', requireAuth, (req, res) => {
  const { records } = req.body;
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: '请提供借取记录数组' });
  }
  try {
    const result = db.importBorrows(records);
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.listen(PORT, () => {
  console.log(`样机管理系统已启动: http://localhost:${PORT}`);
  console.log(`管理后台: http://localhost:${PORT}/admin.html`);
  console.log(`借取登记: http://localhost:${PORT}/borrow.html`);
  console.log(`公用选机: http://localhost:${PORT}/select.html`);
  console.log(`归还页面: http://localhost:${PORT}/return.html`);
});
