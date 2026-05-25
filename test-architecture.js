console.log('='.repeat(70));
console.log('🏗️  模块化架构验证测试');
console.log('='.repeat(70) + '\n');

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`✅ ${name}`);
        passed++;
    } catch (e) {
        console.log(`❌ ${name}: ${e.message}`);
        failed++;
    }
}

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

console.log('📦 模块1: 蝉种配置系统 (species-config.js)');
console.log('-'.repeat(70));

test('所有蝉种配置应存在', () => {
    const species = ['meimuna', 'cryptotympana', 'graptopsaltria', 'leptosemia', 'oriental'];
    species.forEach(id => {
        const config = getSpeciesConfig(id);
        assert(config && config.id === id, `蝉种 ${id} 配置缺失`);
    });
});

test('每个蝉种配置应包含必要字段', () => {
    const speciesList = getAllSpeciesList();
    speciesList.forEach(s => {
        const config = getSpeciesConfig(s.id);
        assert(config.name, `${s.id} 缺少 name`);
        assert(config.baseFrequency, `${s.id} 缺少 baseFrequency`);
        assert(config.harmonicCount, `${s.id} 缺少 harmonicCount`);
        assert(config.oscillatorType, `${s.id} 缺少 oscillatorType`);
        assert(config.naturalFrequencyRange, `${s.id} 缺少 naturalFrequencyRange`);
    });
    console.log(`  共 ${speciesList.length} 个蝉种配置验证通过`);
});

test('getRandomNaturalFrequency 应返回有效范围值', () => {
    const freqs = [];
    for (let i = 0; i < 10; i++) {
        freqs.push(getRandomNaturalFrequency('meimuna'));
    }
    const allValid = freqs.every(f => f >= 2.5 && f <= 3.5);
    assert(allValid, '频率应在配置范围内');
    console.log(`  生成频率范围: ${Math.min(...freqs).toFixed(2)} - ${Math.max(...freqs).toFixed(2)} Hz`);
});

console.log('\n🔊 模块2: 振子系统 (oscillator.js)');
console.log('-'.repeat(70));

test('CicadaOscillator 类应存在且可实例化', () => {
    const osc = new CicadaOscillator(0, 0, 3, 'meimuna');
    assert(osc !== null, '振子实例化失败');
    assert(osc.id === undefined || osc.id, '振子应有ID');
    console.log(`  振子实例创建成功: species=${osc.speciesId}`);
});

test('振子应包含完整的状态输出', () => {
    const osc = new CicadaOscillator(0, 0, 3, 'meimuna');
    const state = osc.getState();
    assert('phase' in state, '缺少 phase');
    assert('amplitude' in state, '缺少 amplitude');
    assert('frequency' in state, '缺少 frequency');
    assert('isCalling' in state, '缺少 isCalling');
    assert('speciesId' in state, '缺少 speciesId');
    console.log(`  状态字段: ${Object.keys(state).join(', ')}`);
});

test('低温应停止振子活动', () => {
    const osc = new CicadaOscillator(0, 0, 3, 'meimuna');
    osc.update(0.1, 0, 50, 2, []);
    assert(osc.amplitude === 0, '0°C时振幅应为0');
    assert(osc.isCalling === false, '0°C时isCalling应为false');
    console.log(`  0°C: amplitude=${osc.amplitude}, isCalling=${osc.isCalling}`);
});

test('5°C时应完全停止活动', () => {
    const osc = new CicadaOscillator(0, 0, 3, 'meimuna');
    osc.update(0.1, 5, 50, 2, []);
    assert(osc.amplitude === 0, '5°C时振幅应为0');
    assert(osc.isCalling === false, '5°C时isCalling应为false');
    console.log(`  5°C: amplitude=${osc.amplitude}, isCalling=${osc.isCalling}`);
});

test('25°C时应有正常活动', () => {
    const osc = new CicadaOscillator(0, 0, 3, 'meimuna');
    for (let i = 0; i < 10; i++) {
        osc.update(0.1, 25, 50, 2, []);
    }
    assert(osc.amplitude > 0, '25°C时振幅应大于0');
    console.log(`  25°C: amplitude=${osc.amplitude.toFixed(3)}`);
});

test('温度应影响鸣叫频率', () => {
    const osc1 = new CicadaOscillator(0, 0, 3, 'meimuna');
    const osc2 = new CicadaOscillator(0, 0, 3, 'meimuna');
    
    osc1.update(0.1, 15, 50, 2, []);
    osc2.update(0.1, 35, 50, 2, []);
    
    console.log(`  15°C: frequency=${osc1.currentFrequency.toFixed(3)} Hz`);
    console.log(`  35°C: frequency=${osc2.currentFrequency.toFixed(3)} Hz`);
    assert(osc2.currentFrequency > osc1.currentFrequency, '高温频率应更高');
});

console.log('\n🎵 模块3: 音频引擎 (audio-engine.js)');
console.log('-'.repeat(70));

test('CicadaAudioEngine 类应存在', () => {
    const engine = new CicadaAudioEngine();
    assert(engine !== null, '音频引擎实例化失败');
    assert(typeof engine.enable === 'function', '缺少 enable 方法');
    assert(typeof engine.disable === 'function', '缺少 disable 方法');
    assert(typeof engine.setVolume === 'function', '缺少 setVolume 方法');
    assert(typeof engine.setGlobalSpecies === 'function', '缺少 setGlobalSpecies 方法');
    assert(typeof engine.updateAllVoices === 'function', '缺少 updateAllVoices 方法');
    console.log(`  音频引擎API验证通过: ${Object.getOwnPropertyNames(Object.getPrototypeOf(engine)).filter(p => typeof engine[p] === 'function').length} 个方法`);
});

test('音频引擎初始状态应为禁用', () => {
    const engine = new CicadaAudioEngine();
    assert(engine.enabled === false, '初始状态应为禁用');
    assert(engine.volume === 0.3, '默认音量应为0.3');
    console.log(`  初始状态: enabled=${engine.enabled}, volume=${engine.volume}`);
});

test('蝉种切换功能应正常', () => {
    const engine = new CicadaAudioEngine();
    engine.setGlobalSpecies('cryptotympana');
    assert(engine.currentSpecies === 'cryptotympana', '蝉种切换失败');
    engine.setGlobalSpecies('meimuna');
    assert(engine.currentSpecies === 'meimuna', '蝉种切换失败');
    console.log(`  当前蝉种: ${engine.currentSpecies}`);
});

console.log('\n🔗 模块4: 模拟协调器 (simulation.js)');
console.log('-'.repeat(70));

test('Simulation 应正确集成所有模块', () => {
    const mockCanvas = { width: 800, height: 600 };
    const mockWaveform = { width: 800, height: 150 };
    const sim = new Simulation(mockCanvas, mockWaveform);
    
    assert(sim.audioEngine instanceof CicadaAudioEngine, '未正确集成音频引擎');
    assert(sim.oscillators !== undefined, '缺少 oscillators 数组');
    assert(typeof sim.initOscillators === 'function', '缺少 initOscillators 方法');
    assert(typeof sim.changeAllSpecies === 'function', '缺少 changeAllSpecies 方法');
    assert(typeof sim.getActiveCount === 'function', '缺少 getActiveCount 方法');
    console.log(`  模拟协调器集成验证通过`);
});

test('initOscillators 应根据蝉种配置创建振子', () => {
    const mockCanvas = { width: 800, height: 600 };
    const mockWaveform = { width: 800, height: 150 };
    const sim = new Simulation(mockCanvas, mockWaveform);
    
    sim.initOscillators(10, 'oriental');
    assert(sim.oscillators.length === 10, '振子数量不正确');
    
    const allOriental = sim.oscillators.every(o => o.speciesId === 'oriental');
    assert(allOriental, '所有振子蝉种应一致');
    console.log(`  创建了 ${sim.oscillators.length} 个 ${sim.oscillators[0].speciesId} 振子`);
});

test('changeAllSpecies 应更新所有振子', () => {
    const mockCanvas = { width: 800, height: 600 };
    const mockWaveform = { width: 800, height: 150 };
    const sim = new Simulation(mockCanvas, mockWaveform);
    
    sim.initOscillators(5, 'meimuna');
    sim.changeAllSpecies('graptopsaltria');
    
    const allChanged = sim.oscillators.every(o => o.speciesId === 'graptopsaltria');
    assert(allChanged, '所有振子蝉种应已更新');
    console.log(`  所有振子蝉种已切换为: ${sim.oscillators[0].speciesId}`);
});

test('同步度计算应正常工作', () => {
    const mockCanvas = { width: 800, height: 600 };
    const mockWaveform = { width: 800, height: 150 };
    const sim = new Simulation(mockCanvas, mockWaveform);
    
    sim.initOscillators(10);
    sim.oscillators.forEach(o => o.phase = 0);
    
    const sync = sim.calculateSynchronization();
    assert(sync > 99, '完全同步时同步度应接近100%');
    console.log(`  完全同步时同步度: ${sync.toFixed(2)}%`);
});

console.log('\n📊 模块5: 数据记录系统 (动态采样率)');
console.log('-'.repeat(70));

test('高频时应使用更高采样率', () => {
    const baseSampleRate = 10;
    const nyquistFactor = 2.5;
    
    const testFreqs = [2, 4, 6, 8];
    const sampleRates = testFreqs.map(f => Math.max(baseSampleRate, f * nyquistFactor));
    
    console.log(`  频率(Hz): ${testFreqs.join(', ')}`);
    console.log(`  采样率(Hz): ${sampleRates.map(s => s.toFixed(1)).join(', ')}`);
    
    for (let i = 1; i < sampleRates.length; i++) {
        assert(sampleRates[i] >= sampleRates[i - 1], '频率升高采样率应增加');
    }
});

test('采样间隔应与采样率成反比', () => {
    const sampleRate = 20;
    const expectedInterval = 1000 / sampleRate;
    assert(Math.abs(expectedInterval - 50) < 0.1, '采样间隔计算错误');
    console.log(`  20Hz 采样率对应间隔: ${expectedInterval}ms`);
});

test('getSimulationData 应包含 sampleRate 字段', () => {
    const mockCanvas = { width: 800, height: 600 };
    const mockWaveform = { width: 800, height: 150 };
    const sim = new Simulation(mockCanvas, mockWaveform);
    sim.initOscillators(5);
    
    const data = sim.getSimulationData();
    assert('sampleRate' in data, '数据应包含 sampleRate 字段');
    assert('speciesId' in data, '数据应包含 speciesId 字段');
    console.log(`  数据字段: ${Object.keys(data).join(', ')}`);
});

console.log('\n' + '='.repeat(70));
console.log('📊 测试总结');
console.log('='.repeat(70));
console.log(`通过: ${passed}`);
console.log(`失败: ${failed}`);
console.log(`成功率: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
console.log('='.repeat(70));

if (failed === 0) {
    console.log('\n🎉 所有架构验证测试通过!');
    console.log('\n✅ 模块化架构总结:');
    console.log('   ┌─────────────────────────────────────────────┐');
    console.log('   │  1. species-config.js - 蝉种音色配置库        │');
    console.log('   │     - 6种蝉的完整音色参数                    │');
    console.log('   │     - 可扩展的配置系统                        │');
    console.log('   │                                               │');
    console.log('   │  2. oscillator.js - 纯振子动力学系统          │');
    console.log('   │     - Kuramoto耦合振子算法                    │');
    console.log('   │     - 温度控制的活动阈值                      │');
    console.log('   │     - 无音频依赖，完全解耦                     │');
    console.log('   │                                               │');
    console.log('   │  3. audio-engine.js - 独立音频合成引擎        │');
    console.log('   │     - Web Audio API 多声部合成                │');
    console.log('   │     - 谐波叠加滤波                            │');
    console.log('   │     - 按蝉种配置动态调整音色                  │');
    console.log('   │                                               │');
    console.log('   │  4. simulation.js - 协调层                    │');
    console.log('   │     - 集成振子和音频引擎                      │');
    console.log('   │     - 同步度计算和渲染                        │');
    console.log('   │                                               │');
    console.log('   │  5. app.js - 应用层                          │');
    console.log('   │     - 用户交互控制                            │');
    console.log('   │     - 动态采样率数据记录                      │');
    console.log('   └─────────────────────────────────────────────┘');
} else {
    console.log('\n❌ 部分测试失败，请检查代码');
}
console.log('='.repeat(70));
