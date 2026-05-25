const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const TestFramework = require('./test-framework');
const test = new TestFramework();

const TEST_DB = './test-cicada-simulation.db';

function initTestDb(callback) {
    if (fs.existsSync(TEST_DB)) {
        fs.unlinkSync(TEST_DB);
    }
    
    const db = new sqlite3.Database(TEST_DB, (err) => {
        if (err) {
            console.error('数据库连接错误:', err);
            return;
        }
        
        db.serialize(() => {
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
                average_frequency REAL NOT NULL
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
                max_sync_level REAL
            )`, () => {
                callback(db);
            });
        });
    });
}

test.describe('7. 后端数据记录的时序准确性测试', () => {
    test.it('记录的时间戳应该是单调递增的', async () => {
        await new Promise((resolve) => {
            initTestDb((db) => {
                const sessionId = 'test_session_' + Date.now();
                const startTime = Date.now();
                const records = [];
                
                for (let i = 0; i < 50; i++) {
                    records.push({
                        timestamp: startTime + i * 100,
                        temperature: 25,
                        lightIntensity: 50,
                        couplingStrength: 2,
                        syncLevel: 30 + i * 1.2,
                        score: i * 100,
                        cicadaCount: 20,
                        averageFrequency: 3.5,
                        phases: Array(20).fill(0).map(() => Math.random() * Math.PI * 2),
                        amplitudes: Array(20).fill(0).map(() => Math.random())
                    });
                }
                
                const stmt = db.prepare(`INSERT INTO recordings 
                    (session_id, timestamp, temperature, light_intensity, coupling_strength,
                     sync_level, score, cicada_count, average_frequency)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
                
                let completed = 0;
                records.forEach((rec) => {
                    stmt.run(
                        [sessionId, rec.timestamp, rec.temperature, rec.lightIntensity,
                         rec.couplingStrength, rec.syncLevel, rec.score,
                         rec.cicadaCount, rec.averageFrequency],
                        function(err) {
                            if (err) console.error(err);
                            completed++;
                            if (completed === records.length) {
                                stmt.finalize();
                                
                                db.all(`SELECT timestamp FROM recordings 
                                       WHERE session_id = ? ORDER BY timestamp`, 
                                       [sessionId], (err, rows) => {
                                    if (err) {
                                        console.error(err);
                                        return;
                                    }
                                    
                                    let isMonotonic = true;
                                    for (let i = 1; i < rows.length; i++) {
                                        if (rows[i].timestamp <= rows[i - 1].timestamp) {
                                            isMonotonic = false;
                                            break;
                                        }
                                    }
                                    
                                    console.log(`   记录数量: ${rows.length}`);
                                    console.log(`   时间戳单调递增: ${isMonotonic}`);
                                    console.log(`   时间范围: ${rows[0].timestamp} ~ ${rows[rows.length - 1].timestamp}`);
                                    console.log(`   时间间隔: ${(rows[rows.length - 1].timestamp - rows[0].timestamp) / 1000}s`);
                                    
                                    test.assert(isMonotonic, '时间戳应该单调递增');
                                    
                                    db.close();
                                    if (fs.existsSync(TEST_DB)) {
                                        fs.unlinkSync(TEST_DB);
                                    }
                                    resolve();
                                });
                            }
                        }
                    );
                });
            });
        });
    });

    test.it('相位数据应该正确关联到对应的记录', async () => {
        await new Promise((resolve) => {
            initTestDb((db) => {
                const sessionId = 'test_phase_session';
                
                db.run(`INSERT INTO recordings 
                    (session_id, timestamp, temperature, light_intensity, coupling_strength,
                     sync_level, score, cicada_count, average_frequency)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [sessionId, Date.now(), 25, 50, 2, 50, 1000, 5, 3.0],
                    function(err) {
                        const recordingId = this.lastID;
                        
                        const phaseStmt = db.prepare(`INSERT INTO cicada_phases 
                            (recording_id, cicada_index, phase, amplitude) VALUES (?, ?, ?, ?)`);
                        
                        const phases = [0, Math.PI/2, Math.PI, Math.PI*1.5, Math.PI*2];
                        const amplitudes = [0.1, 0.3, 0.5, 0.7, 0.9];
                        
                        let phaseCount = 0;
                        phases.forEach((phase, i) => {
                            phaseStmt.run([recordingId, i, phase, amplitudes[i]], () => {
                                phaseCount++;
                                if (phaseCount === phases.length) {
                                    phaseStmt.finalize();
                                    
                                    db.get(`SELECT COUNT(*) as count FROM cicada_phases 
                                           WHERE recording_id = ?`, [recordingId], (err, row) => {
                                        console.log(`   相位记录数量: ${row.count}`);
                                        test.assert(row.count === 5, '应该有5条相位记录');
                                        
                                        db.all(`SELECT phase, amplitude FROM cicada_phases 
                                               WHERE recording_id = ? ORDER BY cicada_index`, 
                                               [recordingId], (err, rows) => {
                                            let correct = true;
                                            rows.forEach((r, i) => {
                                                if (Math.abs(r.phase - phases[i]) > 0.001 ||
                                                    Math.abs(r.amplitude - amplitudes[i]) > 0.001) {
                                                    correct = false;
                                                }
                                            });
                                            console.log(`   相位数据正确存储: ${correct}`);
                                            test.assert(correct, '相位数据应该正确存储');
                                            
                                            db.close();
                                            if (fs.existsSync(TEST_DB)) {
                                                fs.unlinkSync(TEST_DB);
                                            }
                                            resolve();
                                        });
                                    });
                                }
                            });
                        });
                    }
                );
            });
        });
    });

    test.it('会话统计信息计算应该正确', async () => {
        await new Promise((resolve) => {
            initTestDb((db) => {
                const sessionId = 'test_stats_session';
                const startTime = Date.now();
                
                const syncLevels = [10, 20, 35, 50, 65, 75, 85, 90, 92, 95];
                const records = syncLevels.map((sync, i) => ({
                    timestamp: startTime + i * 1000,
                    syncLevel: sync
                }));
                
                const expectedAvgSync = syncLevels.reduce((a, b) => a + b, 0) / syncLevels.length;
                const expectedMaxSync = Math.max(...syncLevels);
                const expectedDuration = (records[records.length - 1].timestamp - records[0].timestamp) / 1000;
                
                db.run(`INSERT INTO sessions 
                    (id, start_time, end_time, duration, avg_sync_level, max_sync_level)
                    VALUES (?, ?, ?, ?, ?, ?)`,
                    [sessionId, startTime, records[records.length - 1].timestamp,
                     expectedDuration, expectedAvgSync, expectedMaxSync],
                    function(err) {
                        db.get(`SELECT * FROM sessions WHERE id = ?`, [sessionId], (err, row) => {
                            console.log(`   会话时长: ${row.duration}s (期望: ${expectedDuration}s)`);
                            console.log(`   平均同步度: ${row.avg_sync_level.toFixed(1)}% (期望: ${expectedAvgSync}%)`);
                            console.log(`   最高同步度: ${row.max_sync_level}% (期望: ${expectedMaxSync}%)`);
                            
                            test.assertAlmostEqual(row.duration, expectedDuration, 0.01, '会话时长');
                            test.assertAlmostEqual(row.avg_sync_level, expectedAvgSync, 0.1, '平均同步度');
                            test.assert(row.max_sync_level === expectedMaxSync, '最高同步度应该正确');
                            
                            db.close();
                            if (fs.existsSync(TEST_DB)) {
                                fs.unlinkSync(TEST_DB);
                            }
                            resolve();
                        });
                    }
                );
            });
        });
    });

    test.it('环境参数应该正确记录', async () => {
        await new Promise((resolve) => {
            initTestDb((db) => {
                const sessionId = 'test_env_session';
                
                const testCases = [
                    { temp: 15, light: 20, coupling: 1 },
                    { temp: 25, light: 50, coupling: 2 },
                    { temp: 35, light: 80, coupling: 4 },
                    { temp: 40, light: 100, coupling: 8 }
                ];
                
                const stmt = db.prepare(`INSERT INTO recordings 
                    (session_id, timestamp, temperature, light_intensity, coupling_strength,
                     sync_level, score, cicada_count, average_frequency)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
                
                let count = 0;
                testCases.forEach((tc, i) => {
                    stmt.run(
                        [sessionId, Date.now() + i * 1000, tc.temp, tc.light, tc.coupling,
                         50 + i * 10, i * 500, 20, 3.0 + i * 0.2],
                        () => {
                            count++;
                            if (count === testCases.length) {
                                stmt.finalize();
                                
                                db.all(`SELECT temperature, light_intensity, coupling_strength 
                                       FROM recordings WHERE session_id = ? ORDER BY timestamp`,
                                       [sessionId], (err, rows) => {
                                    let allCorrect = true;
                                    rows.forEach((row, i) => {
                                        if (row.temperature !== testCases[i].temp ||
                                            row.light_intensity !== testCases[i].light ||
                                            row.coupling_strength !== testCases[i].coupling) {
                                            allCorrect = false;
                                        }
                                        console.log(`   记录${i+1}: T=${row.temperature}°C, L=${row.light_intensity}%, K=${row.coupling_strength}`);
                                    });
                                    
                                    test.assert(allCorrect, '环境参数应该正确记录');
                                    
                                    db.close();
                                    if (fs.existsSync(TEST_DB)) {
                                        fs.unlinkSync(TEST_DB);
                                    }
                                    resolve();
                                });
                            }
                        }
                    );
                });
            });
        });
    });

    test.it('得分应该随时间单调递增', async () => {
        await new Promise((resolve) => {
            initTestDb((db) => {
                const sessionId = 'test_score_session';
                
                const stmt = db.prepare(`INSERT INTO recordings 
                    (session_id, timestamp, temperature, light_intensity, coupling_strength,
                     sync_level, score, cicada_count, average_frequency)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
                
                const scores = [];
                let score = 0;
                for (let i = 0; i < 30; i++) {
                    score += 50 + Math.floor(Math.random() * 50);
                    scores.push(score);
                }
                
                let count = 0;
                scores.forEach((s, i) => {
                    stmt.run(
                        [sessionId, Date.now() + i * 100, 25, 50, 2, 30 + i * 2, s, 20, 3.5],
                        () => {
                            count++;
                            if (count === scores.length) {
                                stmt.finalize();
                                
                                db.all(`SELECT score FROM recordings 
                                       WHERE session_id = ? ORDER BY timestamp`,
                                       [sessionId], (err, rows) => {
                                    let isIncreasing = true;
                                    for (let i = 1; i < rows.length; i++) {
                                        if (rows[i].score < rows[i - 1].score) {
                                            isIncreasing = false;
                                            break;
                                        }
                                    }
                                    
                                    console.log(`   得分记录数量: ${rows.length}`);
                                    console.log(`   得分单调递增: ${isIncreasing}`);
                                    console.log(`   得分范围: ${rows[0].score} ~ ${rows[rows.length - 1].score}`);
                                    
                                    test.assert(isIncreasing, '得分应该单调递增');
                                    
                                    db.close();
                                    if (fs.existsSync(TEST_DB)) {
                                        fs.unlinkSync(TEST_DB);
                                    }
                                    resolve();
                                });
                            }
                        }
                    );
                });
            });
        });
    });
});

(async () => {
    await test.run();
})();
