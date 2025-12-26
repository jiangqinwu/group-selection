const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000; // 云平台会分配端口

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public'))); // 托管前端页面

// 连接SQLite数据库
const db = new sqlite3.Database('./selection.db', (err) => {
    if (err) console.error('数据库连接失败:', err.message);
    else console.log('已连接到SQLite数据库.');
});

// ---------- 核心API接口 ----------
// 1. 登录/加入组
app.post('/api/join', (req, res) => {
    const { groupCode, userName } = req.body;
    if (!groupCode || !userName) {
        return res.status(400).json({ error: '组号和昵称不能为空' });
    }

    const normalizedGroupCode = groupCode.toUpperCase();

    // 检查组内是否已满9人
    db.get(`SELECT COUNT(*) as count FROM participants WHERE group_code = ?`, [normalizedGroupCode], (err, row) => {
        if (err) return res.status(500).json({ error: err.message });
        if (row.count >= 9) return res.status(400).json({ error: '该组已满员（9人）' });

        // 检查昵称是否重复
        db.get(`SELECT * FROM participants WHERE group_code = ? AND name = ?`, [normalizedGroupCode, userName], (err, row) => {
            if (err) return res.status(500).json({ error: err.message });
            if (row) return res.status(400).json({ error: '该昵称已被使用' });

            // 插入新用户
            db.run(`INSERT INTO participants (group_code, name, assigned, assigned_group) VALUES (?, ?, 0, NULL)`,
                [normalizedGroupCode, userName],
                function (err) {
                    if (err) return res.status(500).json({ error: err.message });
                    res.json({
                        success: true,
                        message: `成功加入组 ${normalizedGroupCode}`,
                        userId: this.lastID
                    });
                }
            );
        });
    });
});

// 2. 执行随机抽选
app.post('/api/draw', (req, res) => {
    const { groupCode, userName } = req.body;
    const normalizedGroupCode = groupCode.toUpperCase();

    // 获取当前用户
    db.get(`SELECT * FROM participants WHERE group_code = ? AND name = ?`, [normalizedGroupCode, userName], (err, user) => {
        if (err || !user) return res.status(404).json({ error: '用户未找到' });
        if (user.assigned) return res.status(400).json({ error: '您已经抽选过了' });

        // 获取组内当前的分配情况
        db.all(`SELECT assigned_group, COUNT(*) as count FROM participants WHERE group_code = ? AND assigned = 1 GROUP BY assigned_group`,
            [normalizedGroupCode],
            (err, groups) => {
                if (err) return res.status(500).json({ error: err.message });

                // 确定未满的组
                const groupStatus = { "田总": 0, "垚总": 0, "嘟嘟": 0 };
                groups.forEach(g => { groupStatus[g.assigned_group] = g.count; });
                const availableGroups = Object.keys(groupStatus).filter(g => groupStatus[g] < 3);

                if (availableGroups.length === 0) return res.status(400).json({ error: '所有分组都已满员' });

                // 随机选择一个组
                const selectedGroup = availableGroups[Math.floor(Math.random() * availableGroups.length)];

                // 更新用户状态
                db.run(`UPDATE participants SET assigned = 1, assigned_group = ? WHERE id = ?`,
                    [selectedGroup, user.id],
                    function (err) {
                        if (err) return res.status(500).json({ error: err.message });

                        // 记录到历史
                        const now = new Date().toISOString();
                        db.run(`INSERT INTO draw_history (group_code, user_name, group_name, draw_time) VALUES (?, ?, ?, ?)`,
                            [normalizedGroupCode, userName, selectedGroup, now],
                            (err) => {
                                if (err) console.error('记录历史失败:', err);
                                res.json({ success: true, assignedGroup: selectedGroup });
                            }
                        );
                    }
                );
            }
        );
    });
});

// 3. 获取组内实时状态（前端定期调用此接口以同步）
app.get('/api/group/:groupCode/status', (req, res) => {
    const groupCode = req.params.groupCode.toUpperCase();

    // 获取所有成员
    db.all(`SELECT name, assigned, assigned_group FROM participants WHERE group_code = ? ORDER BY id`, [groupCode], (err, participants) => {
        if (err) return res.status(500).json({ error: err.message });

        // 按分组统计
        const groups = { "田总": [], "垚总": [], "嘟嘟": [] };
        participants.forEach(p => {
            if (p.assigned_group && groups[p.assigned_group]) {
                groups[p.assigned_group].push(p.name);
            }
        });

        // 获取最近历史
        db.all(`SELECT user_name, group_name, draw_time FROM draw_history WHERE group_code = ? ORDER BY draw_time DESC LIMIT 10`, [groupCode], (err, history) => {
            if (err) return res.status(500).json({ error: err.message });

            res.json({
                participants: participants,
                groups: groups,
                history: history,
                count: participants.length
            });
        });
    });
});

// 4. 退出组（可选功能）
app.post('/api/leave', (req, res) => {
    const { groupCode, userName } = req.body;
    db.run(`DELETE FROM participants WHERE group_code = ? AND name = ?`, [groupCode.toUpperCase(), userName], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, message: '已退出' });
    });
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`抽选服务器已启动，监听端口: ${PORT}`);
    console.log(`请访问: http://localhost:${PORT}`);
});