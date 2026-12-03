// AI生成
const fs = require('fs');
const path = require('path');

const CATEGORIES = ['手机', '平板', '显示器', '穿戴', '耳机', '台式机', '门锁', '笔记本'];

function guessCategory(model) {
  const m = (model || '').toLowerCase();
  if (m.includes('matebook') || m.includes('笔记本')) return '笔记本';
  if (m.includes('watch') || m.includes('手环') || m.includes('穿戴')) return '穿戴';
  if (m.includes('buds') || m.includes('耳机')) return '耳机';
  if (m.includes('pad') || m.includes('平板')) return '平板';
  if (m.includes('display') || m.includes('显示器')) return '显示器';
  if (m.includes('lock') || m.includes('门锁')) return '门锁';
  if (m.includes('desktop') || m.includes('台式')) return '台式机';
  return '手机';
}

const DB_PATH = path.join(__dirname, 'data', 'sample.json');
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function defaultData() {
  return {
    samples: [
      { id: 1, model: 'Mate 60 Pro', sn: 'SN20260001', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 2, model: 'Mate 60 Pro', sn: 'SN20260002', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 3, model: 'Mate X5',     sn: 'SN20260003', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 4, model: 'Pura 70',     sn: 'SN20260004', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 5, model: 'Pura 70 Pro', sn: 'SN20260005', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 6, model: 'MateBook X',  sn: 'SN20260006', category: '笔记本', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 7, model: 'MateBook 14', sn: 'SN20260007', category: '笔记本', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 8, model: 'Watch GT5',   sn: 'SN20260008', category: '穿戴', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 9, model: 'FreeBuds Pro',sn: 'SN20260009', category: '耳机', status: 'available', created_at: '2026-12-01 10:00:00' },
      { id: 10,model: 'Mate 60',     sn: 'SN20260010', category: '手机', status: 'available', created_at: '2026-12-01 10:00:00' },
    ],
    borrows: [],
    departments: ['研发部', '产品部', '市场部', '销售部', '测试部', '设计部'],
    nextSampleId: 11,
    nextBorrowId: 1,
  };
}

let data;
if (fs.existsSync(DB_PATH)) {
  data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  // 兼容旧数据：补充 departments 字段
  if (!data.departments) data.departments = ['研发部', '产品部', '市场部', '销售部', '测试部', '设计部'];
  data.samples.forEach(s => { if (!s.category) s.category = guessCategory(s.model); });
} else {
  data = defaultData();
  save();
}

function save() {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function now() {
  return new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-');
}

const db = {
  dashboard() {
    const totalSamples = data.samples.length;
    const borrowedCount = data.samples.filter(s => s.status === 'borrowed').length;
    const availableCount = totalSamples - borrowedCount;
    const totalBorrows = data.borrows.length;
    const activeBorrows = data.borrows.filter(b => b.status === 'active').length;

    const deptMap = {};
    data.borrows.forEach(b => { deptMap[b.department] = (deptMap[b.department] || 0) + 1; });
    const deptDist = Object.entries(deptMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

    const personMap = {};
    data.borrows.forEach(b => { personMap[b.borrower_name] = (personMap[b.borrower_name] || 0) + 1; });
    const personDist = Object.entries(personMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 10);

    const modelMap = {};
    data.samples.forEach(s => {
      const count = data.borrows.filter(b => b.sample_id === s.id).length;
      modelMap[s.model] = (modelMap[s.model] || 0) + count;
    });
    const modelDist = Object.entries(modelMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);

    return { totalSamples, borrowedCount, availableCount, totalBorrows, activeBorrows, deptDist, personDist, modelDist };
  },

  listSamples() {
    return data.samples.map(s => {
      const active = data.borrows.find(b => b.sample_id === s.id && b.status === 'active');
      return { ...s, current_borrower: active ? active.borrower_name : null };
    }).sort((a, b) => b.id - a.id);
  },

  addSample(model, sn, category) {
    if (data.samples.some(s => s.sn === sn)) throw new Error('SN已存在');
    const sample = { id: data.nextSampleId++, model, sn, category: category || '手机', status: 'available', created_at: now() };
    data.samples.push(sample);
    save();
    return sample;
  },

  getSample(id) {
    return data.samples.find(s => s.id === Number(id)) || null;
  },

  deleteSample(id) {
    const active = data.borrows.some(b => b.sample_id === Number(id) && b.status === 'active');
    if (active) throw new Error('该样机正在借出中，无法删除');
    data.samples = data.samples.filter(s => s.id !== Number(id));
    save();
  },

  addBorrow(sample_id, borrower_name, department, borrow_date) {
    const sample = this.getSample(sample_id);
    if (!sample) throw new Error('样机不存在');
    if (sample.status === 'borrowed') throw new Error('该样机已被借出');
    const borrow = {
      id: data.nextBorrowId++, sample_id: Number(sample_id),
      borrower_name, department, borrow_date,
      return_date: null, status: 'active', created_at: now()
    };
    data.borrows.push(borrow);
    sample.status = 'borrowed';
    save();
    return borrow;
  },

  returnBorrow(id, return_date, photo_path) {
    const borrow = data.borrows.find(b => b.id === Number(id));
    if (!borrow) throw new Error('记录不存在');
    if (borrow.status === 'returned') throw new Error('已归还');
    borrow.status = 'returned';
    borrow.return_date = return_date || now();
    borrow.photo_path = photo_path || null;
    const sample = this.getSample(borrow.sample_id);
    if (sample) sample.status = 'available';
    save();
  },

  findBorrowsByName(name) {
    return data.borrows
      .filter(b => b.status === 'active' && b.borrower_name === name)
      .map(b => {
        const s = this.getSample(b.sample_id);
        return { ...b, model: s ? s.model : '-', sn: s ? s.sn : '-', category: s ? s.category : '-' };
      })
      .sort((a, b) => b.id - a.id);
  },

  listBorrows() {
    return data.borrows.map(b => {
      const s = this.getSample(b.sample_id);
      return { ...b, model: s ? s.model : '-', sn: s ? s.sn : '-', category: s ? s.category : '-' };
    }).sort((a, b) => b.id - a.id);
  },

  /* ===== 部门管理 ===== */
  listDepartments() {
    return data.departments || [];
  },

  addDepartment(name) {
    if (!data.departments) data.departments = [];
    if (data.departments.includes(name)) throw new Error('部门已存在');
    data.departments.push(name);
    save();
    return data.departments;
  },

  deleteDepartment(name) {
    if (!data.departments) data.departments = [];
    data.departments = data.departments.filter(d => d !== name);
    save();
    return data.departments;
  },

  /* ===== 按机型分组获取可借样机 ===== */
  availableByModel() {
    const available = data.samples.filter(s => s.status === 'available');
    const groups = {};
    available.forEach(s => {
      if (!groups[s.model]) groups[s.model] = { category: s.category || '其他', items: [] };
      groups[s.model].items.push({ id: s.id, sn: s.sn });
    });
    return Object.entries(groups).map(([model, g]) => ({
      model, category: g.category, available: g.items.length, items: g.items
    })).sort((a, b) => b.available - a.available);
  },

  listCategories() {
    return CATEGORIES;
  },

  /* ===== 问卷星配置 ===== */
  getWtxConfig() {
    return data.wtx || { url: '' };
  },

  saveWtxConfig(url) {
    if (!data.wtx) data.wtx = {};
    data.wtx.url = url || '';
    save();
    return data.wtx;
  },

  /* ===== 导入借取记录（问卷星导出） ===== */
  importBorrows(records) {
    let added = 0, skipped = 0;
    for (const r of records) {
      const { borrower_name, department, borrow_date, model, sn } = r;
      if (!borrower_name || !department || !borrow_date) { skipped++; continue; }
      // 查找对应样机
      let sample = sn ? data.samples.find(s => s.sn === sn) : null;
      if (!sample && model) sample = data.samples.find(s => s.model === model && s.status === 'available');
      if (!sample) {
        // 样机不存在，自动创建
        sample = { id: data.nextSampleId++, model: model || '未知', sn: sn || `WTX-${Date.now()}-${added}`, category: guessCategory(model), status: 'borrowed', created_at: now() };
        data.samples.push(sample);
      } else if (sample.status === 'borrowed') {
        skipped++;
        continue;
      } else {
        sample.status = 'borrowed';
      }
      const borrow = {
        id: data.nextBorrowId++, sample_id: sample.id,
        borrower_name, department, borrow_date,
        return_date: null, status: 'active', source: 'wtx', created_at: now()
      };
      data.borrows.push(borrow);
      added++;
    }
    save();
    return { added, skipped, total: records.length };
  },
};

module.exports = db;
