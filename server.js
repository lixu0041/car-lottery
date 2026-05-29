const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

// ========== 数据持久化 ==========
let data = { participants: [], winners: [], prizes: [] };

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      data = JSON.parse(raw);
    }
  } catch (e) { console.error('加载数据失败:', e.message); }
  if (!data.participants) data.participants = [];
  if (!data.winners) data.winners = [];
  if (!data.prizes || data.prizes.length === 0) {
    data.prizes = [
      { name: '🏆 一等奖', weight: 5 },
      { name: '🥈 二等奖', weight: 10 },
      { name: '🥉 三等奖', weight: 20 },
      { name: '🎁 幸运奖', weight: 30 },
      { name: '😅 谢谢参与', weight: 35 },
    ];
  }
}

function saveData() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
}

loadData();

// ========== 中间件 ==========
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ========== 管理员鉴权（简单 token） ==========
const ADMIN_TOKEN = 'admin2024';
function checkAdmin(req, res, next) {
  const token = req.headers['x-admin-token'] || req.query.token;
  if (token !== ADMIN_TOKEN) return res.status(403).json({ error: '无权限' });
  next();
}

// ========== API ==========

// 1. 报名
app.post('/api/register', (req, res) => {
  const { name, plate, area, phone } = req.body;
  if (!name || !plate || !area || !phone) {
    return res.status(400).json({ error: '请填写完整信息' });
  }
  // 检查车牌号重复
  if (data.participants.some(p => p.plate === plate)) {
    return res.status(400).json({ error: '该车牌号已报名' });
  }
  const p = {
    id: uuidv4().slice(0, 8),
    name,
    plate,
    area,
    phone,
    drawed: false,
    drawTime: null,
    prize: null,
    createTime: Date.now(),
  };
  data.participants.push(p);
  saveData();
  res.json({ success: true, id: p.id, participant: p });
});

// 2. 参与者信息查询（根据 id）
app.get('/api/participant', (req, res) => {
  const { id } = req.query;
  if (!id) return res.status(400).json({ error: '缺少 id' });
  const p = data.participants.find(x => x.id === id);
  if (!p) return res.status(404).json({ error: '未找到' });
  res.json(p);
});

// 3. 参与者抽奖
app.post('/api/spin', (req, res) => {
  const { id } = req.body;
  if (!id) return res.status(400).json({ error: '缺少 id' });
  const p = data.participants.find(x => x.id === id);
  if (!p) return res.status(404).json({ error: '未找到' });
  if (p.drawed) return res.status(400).json({ error: '已抽过奖', prize: p.prize });

  const prizes = data.prizes;
  if (!prizes || prizes.length === 0) return res.status(400).json({ error: '管理员尚未设置奖项' });

  // 加权随机
  const total = prizes.reduce((s, i) => s + i.weight, 0);
  if (total === 0) return res.status(400).json({ error: '奖项权重总和为 0' });
  let r = Math.random() * total;
  let selectedIdx = 0;
  for (let i = 0; i < prizes.length; i++) {
    r -= prizes[i].weight;
    if (r <= 0) { selectedIdx = i; break; }
  }
  const prizeName = prizes[selectedIdx].name;

  p.drawed = true;
  p.drawTime = Date.now();
  p.prize = prizeName;

  data.winners.unshift({
    id: p.id,
    name: p.name,
    plate: p.plate,
    area: p.area,
    phone: p.phone,
    prize: prizeName,
    time: Date.now(),
  });
  saveData();
  res.json({ success: true, prize: prizeName, participant: p });
});

// 4. 获取奖项设置
app.get('/api/prizes', (req, res) => {
  res.json(data.prizes);
});

// 5. 管理员设置奖项
app.post('/api/prizes', checkAdmin, (req, res) => {
  const { prizes } = req.body;
  if (!prizes || !Array.isArray(prizes) || prizes.length === 0) {
    return res.status(400).json({ error: '奖项数据无效' });
  }
  data.prizes = prizes;
  saveData();
  res.json({ success: true, prizes: data.prizes });
});

// 6. 管理员查看参与者列表
app.get('/api/participants', checkAdmin, (req, res) => {
  res.json(data.participants);
});

// 7. 管理员查看中奖记录
app.get('/api/winners', checkAdmin, (req, res) => {
  res.json(data.winners);
});

// 8. 管理员重置奖池
app.post('/api/reset', checkAdmin, (req, res) => {
  data.participants.forEach(p => {
    p.drawed = false;
    p.drawTime = null;
    p.prize = null;
  });
  data.winners = [];
  saveData();
  res.json({ success: true });
});

// 9. 管理员清空全部
app.post('/api/clear', checkAdmin, (req, res) => {
  data.participants = [];
  data.winners = [];
  saveData();
  res.json({ success: true });
});

// 10. 导出 CSV
app.get('/api/export', checkAdmin, (req, res) => {
  let text = '姓名,车牌号,省份,城市,区/县,手机号,状态,中奖奖项,抽奖时间\n';
  data.participants.forEach(p => {
    const parts = p.area ? p.area.split(' ') : ['', '', ''];
    const t = p.drawTime ? new Date(p.drawTime).toLocaleString('zh-CN') : '';
    text += `${p.name},${p.plate},${parts[0]||''},${parts[1]||''},${parts[2]||''},${p.phone},${p.drawed?'已抽奖':'未抽奖'},${p.prize||''},${t}\n`;
  });
  res.setHeader('Content-Type', 'text/csv;charset=utf-8');
  res.setHeader('Content-Disposition', `attachment;filename=用车抽奖_${new Date().toISOString().slice(0,10)}.csv`);
  res.send('\uFEFF' + text);
});

// 11. 统计数据
app.get('/api/stats', checkAdmin, (req, res) => {
  const total = data.participants.length;
  const waiting = data.participants.filter(p => !p.drawed).length;
  const done = data.participants.filter(p => p.drawed).length;
  res.json({ total, waiting, done, winners: data.winners.length });
});

// ========== 启动 ==========
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚗 用车抽奖服务器已启动: http://localhost:${PORT}`);
  console.log(`📊 管理后台: http://localhost:${PORT}/admin.html`);
  console.log(`📝 参与者页面: http://localhost:${PORT}/`);
});
