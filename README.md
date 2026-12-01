# 样机管理系统

> 针对样机借取登记与管理的全栈 Web 应用

## 一、系统架构与技术选型

### 架构概览

```
┌──────────────┐     HTTP/REST     ┌──────────────┐     文件读写     ┌──────────────┐
│   前端页面    │ ←──────────────→ │  Express 后端 │ ←──────────────→ │  JSON 数据层 │
│  (浏览器端)   │                  │  (Node.js)    │                  │  (持久化存储) │
└──────────────┘                  └──────────────┘                  └──────────────┘
```

### 技术选型

| 层级 | 技术 | 选型理由 |
|------|------|----------|
| **前端** | HTML5 + CSS3 + Vanilla JS | 零构建步骤，部署即用 |
| **UI 框架** | 自定义 CSS + Outfit 字体 | 轻量级，不依赖 Tailwind 构建链 |
| **图表库** | ECharts 5.5 (CDN) | 饼图/柱状图，国产成熟方案 |
| **二维码** | qrcodejs (CDN) | 纯 JS 生成二维码，无后端依赖 |
| **后端** | Node.js + Express 4 | 轻量 HTTP 服务，RESTful API |
| **数据存储** | JSON 文件持久化 | 零原生依赖，跨平台免编译 |
| **运行环境** | Node.js 18+ | 仅需 Express 一个依赖 |

### 项目结构

```
sample-mgmt/
├── server.js              # Express 服务器 + API 路由
├── db.js                  # JSON 文件数据层（增删改查）
├── package.json           # 项目依赖配置
├── data/
│   └── sample.json        # 持久化数据文件（自动生成）
├── public/
│   ├── admin.html         # 管理员端 Dashboard
│   ├── borrow.html        # 借取人端登记页面
│   ├── css/
│   │   └── style.css      # 全局样式
│   └── js/
│       ├── admin.js       # 管理员端逻辑
│       └── borrow.js      # 借取人端逻辑
└── README.md
```

## 二、数据库表结构设计

### samples（样机表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO | 主键 |
| model | TEXT | NOT NULL | 机型名称（如 Mate 60 Pro） |
| sn | TEXT | NOT NULL, UNIQUE | 序列号，唯一标识 |
| status | TEXT | NOT NULL, DEFAULT 'available' | 状态：available / borrowed |
| created_at | TEXT | NOT NULL | 创建时间 |

### borrows（借取记录表）

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| id | INTEGER | PRIMARY KEY, AUTO | 主键 |
| sample_id | INTEGER | NOT NULL, FK → samples.id | 关联样机 |
| borrower_name | TEXT | NOT NULL | 借取人姓名 |
| department | TEXT | NOT NULL | 所属部门 |
| borrow_date | TEXT | NOT NULL | 借取日期（YYYY-MM-DD） |
| return_date | TEXT | NULL | 归还日期（空=未归还） |
| status | TEXT | NOT NULL, DEFAULT 'active' | 状态：active / returned |
| created_at | TEXT | NOT NULL | 创建时间 |

### 实体关系

```
samples (1) ──── (N) borrows
  id ←────────── sample_id
```

## 三、API 接口设计

### 接口总览

| 方法 | 路径 | 功能 |
|------|------|------|
| GET | /api/dashboard | 获取 Dashboard 统计数据 |
| GET | /api/samples | 获取样机列表 |
| POST | /api/samples | 添加样机 |
| GET | /api/samples/:id | 获取单个样机详情 |
| DELETE | /api/samples/:id | 删除样机 |
| POST | /api/borrows | 创建借取登记 |
| GET | /api/borrows | 获取借取记录列表 |
| PUT | /api/borrows/:id/return | 归还样机 |

### 核心接口示例

**GET /api/dashboard** — Dashboard 统计
```json
{
  "totalSamples": 10,
  "borrowedCount": 3,
  "availableCount": 7,
  "totalBorrows": 3,
  "activeBorrows": 2,
  "deptDist": [{"name":"研发部","value":2}, {"name":"产品部","value":1}],
  "modelDist": [{"name":"Mate 60 Pro","value":1}, ...]
}
```

**POST /api/borrows** — 借取登记
```json
// Request
{ "sample_id": 1, "borrower_name": "张三", "department": "研发部", "borrow_date": "2026-12-01" }
// Response 201
{ "ok": true, "message": "登记成功" }
```

## 四、功能模块

### 借取人端（borrow.html）
- 通过扫描样机二维码进入，URL 携带 `sample_id` 参数
- 自动加载并展示该样机的机型和 SN 信息
- 填写借取人姓名、所属部门、借取日期（默认今天）
- 提交后显示登记成功确认页

### 管理员端（admin.html）
- **统计卡片**：样机总数量、已借出数量、可借数量、借取总次数（渐变色大数字，显著视觉标识）
- **部门分布饼图**：借取人按部门的分布比例（ECharts 环形图）
- **机型借取柱状图**：各机型被借取次数（ECharts 渐变柱状图）
- **样机管理表**：查看所有样机、生成二维码、删除样机
- **借取记录表**：查看所有借取记录、执行归还操作
- **添加样机**：通过模态框添加新样机

## 五、启动方式

```bash
cd sample-mgmt
npm install
npm start
```

- 管理后台：http://localhost:3000/admin.html
- 借取登记：http://localhost:3000/borrow.html?sample_id=1

## 六、设计要点

- **数字视觉标识**：统计卡片使用 3rem 大字号 + 渐变色文字，四种状态分别使用青绿/琥珀/翠绿/蓝色渐变
- **状态徽标**：可借（绿底）、已借出（黄底）、借出中（蓝底）、已归还（灰底）
- **响应式布局**：桌面端 4 列统计卡片 + 2 列图表，移动端自动折叠为 2 列 + 1 列
- **空态处理**：无数据时图表区域显示"暂无借取数据"提示
- **加载/错误/成功状态**：借取页面完整覆盖三种状态视图
