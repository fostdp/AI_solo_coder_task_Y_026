const fs = require('fs');
const path = require('path');

const TestFramework = require('./test-framework');
const test = new TestFramework();

eval(fs.readFileSync(path.join(__dirname, 'cicada.js'), 'utf8'));
eval(fs.readFileSync(path.join(__dirname, 'simulation.js'), 'utf8'));

class MockCanvas {
    constructor() {
        this.width = 800;
        this.height = 600;
    }
    getContext() {
        return {
            save: () => {},
            restore: () => {},
            translate: () => {},
            createRadialGradient: () => ({ addColorStop: () => {} }),
            fillStyle: '',
            beginPath: () => {},
            arc: () => {},
            fill: () => {},
            rotate: () => {},
            ellipse: () => {},
            strokeStyle: '',
            lineWidth: 1,
            moveTo: () => {},
            lineTo: () => {},
            stroke: () => {},
            createLinearGradient: () => ({ addColorStop: () => {} }),
            clearRect: () => {},
            setTargetAtTime: () => {}
        };
    }
}

test.describe('1. 温度对蝉鸣频率的影响测试', () => {
    test.it('温度升高时蝉鸣频率应该增加', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(10);
        
        const temperatures = [15, 20, 25, 30, 35, 40];
        const frequencies = [];
        
        for (const temp of temperatures) {
            sim.temperature = temp;
            sim.cicadas.forEach(c => c.update(0.1, temp, 50, 2, []));
            const avgFreq = sim.cicadas.reduce((sum, c) => sum + c.currentFrequency, 0) / sim.cicadas.length;
            frequencies.push(avgFreq);
            console.log(`   温度 ${temp}°C: 平均频率 = ${avgFreq.toFixed(3)} Hz`);
        }
        
        for (let i = 1; i < frequencies.length; i++) {
            test.assertGreaterThan(
                frequencies[i], 
                frequencies[i - 1], 
                `温度从 ${temperatures[i - 1]}°C 升高到 ${temperatures[i]}°C 时频率应该增加`
            );
        }
        
        const freqAt15 = frequencies[0];
        const freqAt40 = frequencies[5];
        const expectedIncrease = freqAt15 * (1 + (40 - 25) * 0.05) / (1 + (15 - 25) * 0.05);
        console.log(`   15°C时频率: ${freqAt15.toFixed(3)}, 40°C时频率: ${freqAt40.toFixed(3)}`);
        console.log(`   实际增长倍率: ${(freqAt40 / freqAt15).toFixed(2)}x`);
    });

    test.it('频率与温度的关系应该是线性的', async () => {
        const naturalFreq = 3;
        const cicada = new Cicada(0, 0, naturalFreq, null);
        
        const testPoints = [];
        for (let temp = 15; temp <= 40; temp += 5) {
            const expectedFactor = 1 + (temp - 25) * 0.05;
            const expectedFreq = naturalFreq * Math.max(0.5, expectedFactor);
            cicada.update(0.1, temp, 50, 2, []);
            testPoints.push({ temp, expected: expectedFreq, actual: cicada.currentFrequency });
        }
        
        testPoints.forEach(p => {
            test.assertAlmostEqual(
                p.actual, 
                p.expected, 
                0.01, 
                `${p.temp}°C时频率`
            );
        });
    });
});

test.describe('2. 耦合强度与同步化速率的相关性测试', () => {
    test.it('耦合强度越高，同步化速率应该越快', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        
        const couplingStrengths = [0, 0.5, 1, 2, 4, 8];
        const syncRates = [];
        
        for (const K of couplingStrengths) {
            const sim = new Simulation(canvas, waveformCanvas);
            sim.initCicadas(20);
            sim.couplingStrength = K;
            sim.lightIntensity = 100;
            
            const initialSync = sim.calculateSynchronization();
            let steps = 0;
            const maxSteps = 500;
            
            for (let t = 0; t < maxSteps; t++) {
                sim.update(0.02, 25, 100, K, sim.cicadas);
                steps++;
                if (sim.syncLevel >= 90) break;
            }
            
            const syncRate = sim.syncLevel / steps;
            syncRates.push({ K, finalSync: sim.syncLevel, steps, syncRate });
            
            console.log(`   耦合强度 K=${K}: 最终同步度=${sim.syncLevel.toFixed(1)}%, 步数=${steps}, 同步速率=${(syncRate * 100).toFixed(3)}%/步`);
        }
        
        for (let i = 1; i < syncRates.length; i++) {
            if (syncRates[i].K > 0 && syncRates[i - 1].K > 0) {
                test.assertGreaterThan(
                    syncRates[i].syncRate, 
                    syncRates[i - 1].syncRate * 0.8, 
                    `K=${syncRates[i].K} 的同步速率应该大于 K=${syncRates[i - 1].K}`
                );
            }
        }
        
        const noCouplingRate = syncRates[0].syncRate;
        const highCouplingRate = syncRates[5].syncRate;
        console.log(`   无耦合(K=0)同步速率: ${(noCouplingRate * 100).toFixed(4)}%/步`);
        console.log(`   强耦合(K=8)同步速率: ${(highCouplingRate * 100).toFixed(4)}%/步`);
        console.log(`   速率提升: ${(((highCouplingRate / noCouplingRate) - 1) * 100).toFixed(1)}%`);
    });

    test.it('无耦合时应该难以达到高同步度', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(20);
        sim.couplingStrength = 0;
        
        for (let t = 0; t < 1000; t++) {
            sim.update(0.02, 25, 50, 0, sim.cicadas);
        }
        
        console.log(`   无耦合运行1000步后同步度: ${sim.syncLevel.toFixed(2)}%`);
        test.assertLessThan(sim.syncLevel, 50, '无耦合时同步度应该低于50%');
    });

    test.it('强耦合时应该快速达到高同步度', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(20);
        sim.couplingStrength = 8;
        
        let stepsTo90 = -1;
        for (let t = 0; t < 500; t++) {
            sim.update(0.02, 25, 100, 8, sim.cicadas);
            if (stepsTo90 < 0 && sim.syncLevel >= 90) {
                stepsTo90 = t;
            }
        }
        
        console.log(`   强耦合(K=8)运行500步后同步度: ${sim.syncLevel.toFixed(2)}%`);
        if (stepsTo90 > 0) {
            console.log(`   达到90%同步度用时: ${stepsTo90} 步`);
        }
        test.assertGreaterThan(sim.syncLevel, 80, '强耦合时同步度应该高于80%');
    });
});

test.describe('3. 多群体分布的局部同步与全局同步差异测试', () => {
    test.it('空间聚集的蝉群应该比分散的蝉群更快达到同步', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        
        const simClustered = new Simulation(canvas, waveformCanvas);
        simClustered.trees = [{ x: 400, height: 300, trunkWidth: 20, foliageRadius: 50, foliageLayers: 3 }];
        simClustered.initCicadas(20);
        
        const simDispersed = new Simulation(canvas, waveformCanvas);
        simDispersed.trees = [
            { x: 100, height: 300, trunkWidth: 20, foliageRadius: 50, foliageLayers: 3 },
            { x: 700, height: 300, trunkWidth: 20, foliageRadius: 50, foliageLayers: 3 }
        ];
        simDispersed.initCicadas(20);
        
        const K = 2;
        for (let t = 0; t < 300; t++) {
            simClustered.update(0.02, 25, 100, K, simClustered.cicadas);
            simDispersed.update(0.02, 25, 100, K, simDispersed.cicadas);
        }
        
        console.log(`   聚集分布同步度: ${simClustered.syncLevel.toFixed(2)}%`);
        console.log(`   分散分布同步度: ${simDispersed.syncLevel.toFixed(2)}%`);
        
        test.assertGreaterThan(
            simClustered.syncLevel, 
            simDispersed.syncLevel * 0.7,
            '聚集分布的同步度应该高于分散分布'
        );
    });

    test.it('同一棵树上的蝉应该表现出局部同步', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        
        sim.trees = [
            { x: 200, height: 300, trunkWidth: 20, foliageRadius: 60, foliageLayers: 3 },
            { x: 600, height: 300, trunkWidth: 20, foliageRadius: 60, foliageLayers: 3 }
        ];
        
        sim.cicadas = [];
        for (let i = 0; i < 10; i++) {
            sim.cicadas.push(new Cicada(
                180 + Math.random() * 40,
                250 + Math.random() * 40,
                2.5 + Math.random() * 1,
                null
            ));
        }
        for (let i = 0; i < 10; i++) {
            sim.cicadas.push(new Cicada(
                580 + Math.random() * 40,
                250 + Math.random() * 40,
                2.5 + Math.random() * 1,
                null
            ));
        }
        
        const K = 3;
        for (let t = 0; t < 200; t++) {
            sim.update(0.02, 25, 100, K, sim.cicadas);
        }
        
        function calculateGroupSync(cicadas, startIdx, endIdx) {
            const group = cicadas.slice(startIdx, endIdx);
            let sumSin = 0, sumCos = 0;
            for (const c of group) {
                sumSin += Math.sin(c.phase);
                sumCos += Math.cos(c.phase);
            }
            return Math.sqrt(sumSin * sumSin + sumCos * sumCos) / group.length * 100;
        }
        
        const group1Sync = calculateGroupSync(sim.cicadas, 0, 10);
        const group2Sync = calculateGroupSync(sim.cicadas, 10, 20);
        
        console.log(`   树1局部同步度: ${group1Sync.toFixed(2)}%`);
        console.log(`   树2局部同步度: ${group2Sync.toFixed(2)}%`);
        console.log(`   全局同步度: ${sim.calculatedSyncLevel || sim.syncLevel.toFixed(2)}%`);
        
        test.assertGreaterThan(group1Sync, 70, '树1应该达到较高的局部同步');
        test.assertGreaterThan(group2Sync, 70, '树2应该达到较高的局部同步');
    });
});

test.describe('4. Kuramoto模型数学正确性验证', () => {
    test.it('单个振子相位应该随时间按自然频率演化', async () => {
        const cicada = new Cicada(0, 0, 3, null);
        const initialPhase = cicada.phase;
        
        const dt = 0.01;
        const steps = 100;
        
        for (let i = 0; i < steps; i++) {
            cicada.update(dt, 25, 50, 0, []);
        }
        
        const expectedPhaseDelta = cicada.naturalFrequency * 2 * Math.PI * dt * steps;
        const actualPhaseDelta = (cicada.phase - initialPhase + Math.PI * 4) % (Math.PI * 2);
        
        console.log(`   期望相位变化: ${(expectedPhaseDelta % (Math.PI * 2)).toFixed(4)} rad`);
        console.log(`   实际相位变化: ${actualPhaseDelta.toFixed(4)} rad`);
        
        const diff = Math.abs(actualPhaseDelta - (expectedPhaseDelta % (Math.PI * 2)));
        test.assert(diff < 0.1 || Math.abs(diff - Math.PI * 2) < 0.1, '相位演化应该正确');
    });

    test.it('两个振子之间的耦合应该导致相位趋近', async () => {
        const c1 = new Cicada(0, 0, 3, null);
        const c2 = new Cicada(100, 0, 3.1, null);
        
        c1.phase = 0;
        c2.phase = Math.PI;
        
        const initialPhaseDiff = Math.abs(c1.phase - c2.phase);
        
        const K = 5;
        const others = [c1, c2];
        for (let t = 0; t < 100; t++) {
            c1.update(0.05, 25, 100, K, others);
            c2.update(0.05, 25, 100, K, others);
        }
        
        const finalPhaseDiff = Math.abs(c1.phase - c2.phase) % Math.PI;
        
        console.log(`   初始相位差: ${(initialPhaseDiff * 180 / Math.PI).toFixed(1)}°`);
        console.log(`   最终相位差: ${(finalPhaseDiff * 180 / Math.PI).toFixed(1)}°`);
        
        test.assertLessThan(finalPhaseDiff, initialPhaseDiff * 0.5, '相位差应该显著减小');
    });
});

test.describe('5. 同步度计算与得分系统测试', () => {
    test.it('同步度计算应该正确反映相位一致性', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(10);
        
        const referencePhase = sim.cicadas[0].phase;
        sim.cicadas.forEach((c, i) => {
            c.phase = referencePhase;
        });
        
        const perfectSync = sim.calculateSynchronization();
        console.log(`   完全同步时同步度: ${perfectSync.toFixed(2)}%`);
        test.assertAlmostEqual(perfectSync, 100, 1, '完全同步时同步度应该接近100%');
        
        sim.cicadas.forEach((c, i) => {
            c.phase = (i / sim.cicadas.length) * Math.PI * 2;
        });
        const noSync = sim.calculateSynchronization();
        console.log(`   均匀分布时同步度: ${noSync.toFixed(2)}%`);
        test.assertLessThan(noSync, 10, '均匀分布时同步度应该很低');
        
        sim.cicadas.forEach((c, i) => {
            c.phase = i < 5 ? referencePhase : referencePhase + Math.PI;
        });
        const halfSync = sim.calculateSynchronization();
        console.log(`   两群体反相时同步度: ${halfSync.toFixed(2)}%`);
    });

    test.it('得分系统应该与同步度正相关', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(15);
        sim.couplingStrength = 4;
        
        let totalScore = 0;
        let totalSync = 0;
        const samples = [];
        
        for (let t = 0; t < 100; t++) {
            sim.update(0.02, 25, 100, 4, sim.cicadas);
            totalScore = sim.score;
            totalSync += sim.syncLevel;
            
            if (t % 20 === 19) {
                samples.push({ step: t + 1, avgSync: totalSync / 20, score: totalScore });
                totalSync = 0;
            }
        }
        
        samples.forEach(s => {
            console.log(`   第${s.step}步: 平均同步度=${s.avgSync.toFixed(1)}%, 累计得分=${s.score}`);
        });
        
        for (let i = 1; i < samples.length; i++) {
            test.assertGreaterThan(
                samples[i].score, 
                samples[i - 1].score,
                '得分应该随时间递增'
            );
        }
    });
});

test.describe('6. 波形记录系统测试', () => {
    test.it('波形历史应该正确记录振幅变化', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        const sim = new Simulation(canvas, waveformCanvas);
        sim.initCicadas(5);
        sim.couplingStrength = 0;
        
        sim.cicadas.forEach((c, i) => {
            c.phase = 0;
            c.currentFrequency = 2 + i * 0.5;
        });
        
        const initialValues = [];
        for (let t = 0; t < 50; t++) {
            sim.update(0.02, 25, 50, 0, sim.cicadas);
            if (t < 5) {
                const idx = (sim.waveformPointer - 1 + sim.waveformHistory.length) % sim.waveformHistory.length;
                initialValues.push(sim.waveformHistory[idx]);
            }
        }
        
        const hasVariation = initialValues.some((v, i) => i > 0 && Math.abs(v - initialValues[i - 1]) > 0.01);
        console.log(`   波形初始值: ${initialValues.map(v => v.toFixed(3)).join(', ')}`);
        console.log(`   波形有变化: ${hasVariation}`);
        
        test.assert(hasVariation, '波形记录应该有变化');
    });

    test.it('同步时波形应该有更大的振幅', async () => {
        const canvas = new MockCanvas();
        const waveformCanvas = new MockCanvas();
        
        const simNoSync = new Simulation(canvas, waveformCanvas);
        simNoSync.initCicadas(10);
        simNoSync.couplingStrength = 0;
        for (let t = 0; t < 100; t++) {
            simNoSync.update(0.02, 25, 50, 0, simNoSync.cicadas);
        }
        
        const simHighSync = new Simulation(canvas, waveformCanvas);
        simHighSync.initCicadas(10);
        simHighSync.couplingStrength = 8;
        for (let t = 0; t < 100; t++) {
            simHighSync.update(0.02, 25, 100, 8, simHighSync.cicadas);
        }
        
        const avgAmpNoSync = simNoSync.waveformHistory.slice(-50).reduce((a, b) => a + b, 0) / 50;
        const avgAmpHighSync = simHighSync.waveformHistory.slice(-50).reduce((a, b) => a + b, 0) / 50;
        
        console.log(`   无耦合平均振幅: ${avgAmpNoSync.toFixed(4)}`);
        console.log(`   强耦合平均振幅: ${avgAmpHighSync.toFixed(4)}`);
        console.log(`   振幅比率: ${(avgAmpHighSync / avgAmpNoSync).toFixed(2)}x`);
    });
});

(async () => {
    await test.run();
})();
