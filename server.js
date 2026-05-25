const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const config = require('./config');

const app = express();
const PORT = config.server.port;

const SAMPLING_CONFIG = config.sampling;

function calculateAdaptiveSampleRate(currentFrequency, history = []) {
    const nyquistRate = currentFrequency * SAMPLING_CONFIG.nyquistFactor;
    let targetRate = Math.max(SAMPLING_CONFIG.baseSampleRate, nyquistRate);
    targetRate = Math.min(SAMPLING_CONFIG.maxSampleRate, targetRate);
    
    if (history.length > 0) {
        const avgHistory = history.reduce((a, b) => a + b, 0) / history.length;
        targetRate = avgHistory * (1 - SAMPLING_CONFIG.freqSmoothingFactor) + 
                     targetRate * SAMPLING_CONFIG.freqSmoothingFactor;
    }
    
    return Math.round(targetRate * 100) / 100;
}

function calculateSampleInterval(sampleRate) {
    return Math.max(10, Math.round(1000 / sampleRate));
}

function resampleData(dataArray, targetSampleRate) {
    if (dataArray.length < 2) return dataArray;
    
    const result = [];
    const targetInterval = 1000 / targetSampleRate;
    
    let lastTime = dataArray[0].timestamp;
    result.push(dataArray[0]);
    
    for (let i = 1; i < dataArray.length; i++) {
        const currentTime = dataArray[i].timestamp;
        const interval = currentTime - lastTime;
        
        if (interval >= targetInterval * 0.9) {
            result.push(dataArray[i]);
            lastTime = currentTime;
        }
    }
    
    return result;
}

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(__dirname));

const db = new sqlite3.Database('./cicada_simulation.db', (err) => {
    if (err) {
        console.error('数据库连接错误:', err);
    } else {
        console.log('已连接到SQLite数据库');
        initDatabase();
    }
});

function initDatabase() {
    db.run(`CREATE TABLE IF NOT EXISTS recordings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        session_id TEXT NOT NULL,
        timestamp INTEGER NOT NULL,
        temperature REAL NOT NULL,
        light_intensity REAL NOT NULL,
        coupling_strength REAL NOT NULL,
        sync_level REAL NOT NULL,
        score INTEGER NOT NULL,
        cicada_count INTEGER NOT NULL,
        average_frequency REAL NOT NULL,
        sample_rate REAL NOT NULL DEFAULT 10
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS cicada_phases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        recording_id INTEGER,
        cicada_index INTEGER,
        phase REAL,
        amplitude REAL,
        FOREIGN KEY (recording_id) REFERENCES recordings(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        start_time INTEGER NOT NULL,
        end_time INTEGER,
        duration REAL,
        avg_sync_level REAL,
        max_sync_level REAL,
        avg_sample_rate REAL,
        max_frequency REAL
    )`);
}

function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

app.post('/api/record', (req, res) => {
    const dataArray = req.body;
    
    if (!Array.isArray(dataArray) || dataArray.length === 0) {
        return res.status(400).json({ error: '无效的数据格式' });
    }

    const sessionId = generateSessionId();
    const startTime = dataArray[0].timestamp;
    const endTime = dataArray[dataArray.length - 1].timestamp;
    const duration = (endTime - startTime) / 1000;
    
    let totalSync = 0;
    let maxSync = 0;
    let totalSampleRate = 0;
    let maxFrequency = 0;
    dataArray.forEach(d => {
        totalSync += d.syncLevel;
        maxSync = Math.max(maxSync, d.syncLevel);
        totalSampleRate += d.sampleRate || 10;
        maxFrequency = Math.max(maxFrequency, d.averageFrequency || 0);
    });
    const avgSync = totalSync / dataArray.length;
    const avgSampleRate = totalSampleRate / dataArray.length;

    db.run(
        `INSERT INTO sessions (id, start_time, end_time, duration, avg_sync_level, max_sync_level, avg_sample_rate, max_frequency)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, startTime, endTime, duration, avgSync, maxSync, avgSampleRate, maxFrequency],
        function(err) {
            if (err) {
                console.error('保存会话数据错误:', err);
                return res.status(500).json({ error: '保存失败' });
            }
        }
    );

    const stmt = db.prepare(`INSERT INTO recordings 
        (session_id, timestamp, temperature, light_intensity, coupling_strength, 
         sync_level, score, cicada_count, average_frequency, sample_rate)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);

    const phaseStmt = db.prepare(`INSERT INTO cicada_phases 
        (recording_id, cicada_index, phase, amplitude) VALUES (?, ?, ?, ?)`);

    let completed = 0;

    dataArray.forEach((data, index) => {
        stmt.run(
            [sessionId, data.timestamp, data.temperature, data.lightIntensity, 
             data.couplingStrength, data.syncLevel, data.score, 
             data.cicadaCount, data.averageFrequency, data.sampleRate || 10],
            function(err) {
                if (err) {
                    console.error('保存记录错误:', err);
                } else {
                    const recordingId = this.lastID;
                    if (data.phases) {
                        data.phases.forEach((phase, i) => {
                            phaseStmt.run([recordingId, i, phase, data.amplitudes[i]]);
                        });
                    }
                }
                
                completed++;
                if (completed === dataArray.length) {
                    stmt.finalize();
                    phaseStmt.finalize();
                    console.log(`已保存会话 ${sessionId}: ${dataArray.length} 条记录`);
                    res.json({ 
                        success: true, 
                        sessionId: sessionId,
                        recordCount: dataArray.length
                    });
                }
            }
        );
    });
});

app.get('/api/sessions', (req, res) => {
    db.all(`SELECT * FROM sessions ORDER BY start_time DESC LIMIT 50`, (err, rows) => {
        if (err) {
            console.error('查询会话错误:', err);
            res.status(500).json({ error: '查询失败' });
        } else {
            res.json(rows);
        }
    });
});

app.get('/api/recordings/:sessionId', (req, res) => {
    const sessionId = req.params.sessionId;
    
    db.all(`SELECT * FROM recordings WHERE session_id = ? ORDER BY timestamp`, 
        [sessionId], (err, rows) => {
            if (err) {
                console.error('查询记录错误:', err);
                res.status(500).json({ error: '查询失败' });
            } else {
                res.json(rows);
            }
        }
    );
});

app.get('/api/sampling/config', (req, res) => {
    res.json({
        config: SAMPLING_CONFIG,
        description: '频率自适应采样配置',
        calculation: '采样率 = max(10Hz, min(100Hz, 频率 × 2.5))'
    });
});

app.post('/api/sampling/calculate', (req, res) => {
    const { frequency, history = [] } = req.body;
    
    if (!frequency || typeof frequency !== 'number') {
        return res.status(400).json({ error: '需要提供frequency参数' });
    }
    
    const sampleRate = calculateAdaptiveSampleRate(frequency, history);
    const sampleInterval = calculateSampleInterval(sampleRate);
    
    res.json({
        frequency: frequency,
        sampleRate: sampleRate,
        sampleIntervalMs: sampleInterval,
        nyquistFrequency: sampleRate / 2,
        meetsNyquist: sampleRate >= frequency * 2
    });
});

app.post('/api/sampling/resample', (req, res) => {
    const { data, targetSampleRate } = req.body;
    
    if (!Array.isArray(data)) {
        return res.status(400).json({ error: '需要提供数据数组' });
    }
    
    const resampledData = resampleData(data, targetSampleRate || 20);
    
    res.json({
        originalCount: data.length,
        resampledCount: resampledData.length,
        compressionRatio: ((1 - resampledData.length / data.length) * 100).toFixed(1) + '%',
        data: resampledData
    });
});

app.get('/api/stats', (req, res) => {
    db.get(`SELECT 
        COUNT(*) as total_sessions,
        AVG(duration) as avg_duration,
        AVG(max_sync_level) as avg_max_sync,
        MAX(max_sync_level) as highest_sync,
        AVG(avg_sample_rate) as avg_sample_rate,
        MAX(max_frequency) as max_frequency_recorded
     FROM sessions`, (err, row) => {
        if (err) {
            console.error('查询统计错误:', err);
            res.status(500).json({ error: '查询失败' });
        } else {
            res.json(row);
        }
    });
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'healthy',
        timestamp: Date.now(),
        uptime: process.uptime(),
        memory: process.memoryUsage().heapUsed / 1024 / 1024,
        version: '1.0.0'
    });
});

app.delete('/api/sessions/:sessionId', (req, res) => {
    const sessionId = req.params.sessionId;
    
    db.run(`DELETE FROM cicada_phases WHERE recording_id IN 
            (SELECT id FROM recordings WHERE session_id = ?)`, [sessionId], (err) => {
        if (err) {
            console.error('删除相位数据错误:', err);
        }
        
        db.run(`DELETE FROM recordings WHERE session_id = ?`, [sessionId], (err) => {
            if (err) {
                console.error('删除记录错误:', err);
            }
            
            db.run(`DELETE FROM sessions WHERE id = ?`, [sessionId], (err) => {
                if (err) {
                    console.error('删除会话错误:', err);
                    res.status(500).json({ error: '删除失败' });
                } else {
                    res.json({ success: true, message: '会话已删除' });
                }
            });
        });
    });
});

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    const protocol = config.server.env === 'production' ? 'https' : 'http';
    console.log('='.repeat(60));
    console.log(`🦗 蝉鸣同步模拟系统 v1.0.0`);
    console.log('='.repeat(60));
    console.log(`环境: ${config.server.env}`);
    console.log(`服务器运行在 ${protocol}://${config.server.host}:${PORT}`);
    console.log(`前端页面: ${protocol}://${config.server.host}:${PORT}/index.html`);
    console.log(`数据库: ${config.database.path}`);
    console.log('');
    console.log('📊 频率自适应采样配置:');
    console.log(`  奈奎斯特系数: ${config.sampling.nyquistFactor}x`);
    console.log(`  采样率范围: ${config.sampling.minSampleRate}Hz - ${config.sampling.maxSampleRate}Hz`);
    console.log(`  基础采样率: ${config.sampling.baseSampleRate}Hz`);
    console.log('');
    console.log('🎨 亮度限制配置:');
    console.log(`  最大总发光强度: ${config.brightness.maxTotalGlowIntensity}`);
    console.log(`  同步阈值: ${config.brightness.syncThreshold}%`);
    console.log('');
    console.log('🔌 API端点:');
    console.log(`  GET  ${config.api.prefix}/health - 健康检查`);
    console.log(`  GET  ${config.api.prefix}/sampling/config - 采样配置`);
    console.log(`  POST ${config.api.prefix}/sampling/calculate - 计算采样率`);
    console.log(`  POST ${config.api.prefix}/sampling/resample - 数据重采样`);
    console.log(`  POST ${config.api.prefix}/record - 保存记录`);
    console.log(`  GET  ${config.api.prefix}/sessions - 获取会话列表`);
    console.log(`  GET  ${config.api.prefix}/recordings/:sessionId - 获取会话记录`);
    console.log(`  GET  ${config.api.prefix}/stats - 获取统计信息`);
    console.log('='.repeat(60));
});