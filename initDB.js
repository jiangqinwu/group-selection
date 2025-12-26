const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./selection.db');

db.serialize(() => {
    // 1. 参与者表
    db.run(`CREATE TABLE IF NOT EXISTS participants (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_code TEXT NOT NULL,
        name TEXT NOT NULL,
        assigned INTEGER DEFAULT 0,
        assigned_group TEXT,
        join_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(group_code, name)
    )`);

    // 2. 抽选历史表
    db.run(`CREATE TABLE IF NOT EXISTS draw_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        group_code TEXT NOT NULL,
        user_name TEXT NOT NULL,
        group_name TEXT NOT NULL,
        draw_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`);

    console.log('数据库表创建完成！');

    // (可选) 可以在这里插入一些初始测试数据
    // db.run(`INSERT OR IGNORE INTO participants (group_code, name) VALUES ('TEST123', '示例用户')`);
});

db.close();