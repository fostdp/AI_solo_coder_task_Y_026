class TestFramework {
    constructor() {
        this.tests = [];
        this.results = [];
    }

    describe(name, fn) {
        this.currentSuite = name;
        fn();
    }

    it(name, fn) {
        this.tests.push({
            suite: this.currentSuite,
            name: name,
            fn: fn
        });
    }

    async run() {
        console.log('='.repeat(60));
        console.log('🚀 开始执行蝉鸣同步模拟测试套件');
        console.log('='.repeat(60) + '\n');

        for (const test of this.tests) {
            console.log(`📋 [${test.suite}] ${test.name}`);
            try {
                await test.fn();
                console.log(`   ✅ 通过\n`);
                this.results.push({ suite: test.suite, name: test.name, status: 'passed' });
            } catch (error) {
                console.log(`   ❌ 失败: ${error.message}\n`);
                this.results.push({ suite: test.suite, name: test.name, status: 'failed', error: error.message });
            }
        }

        this.printSummary();
    }

    printSummary() {
        const passed = this.results.filter(r => r.status === 'passed').length;
        const failed = this.results.filter(r => r.status === 'failed').length;

        console.log('='.repeat(60));
        console.log('📊 测试总结');
        console.log('='.repeat(60));
        console.log(`总计: ${this.results.length} 个测试`);
        console.log(`通过: ${passed} ✅`);
        console.log(`失败: ${failed} ❌`);
        console.log(`成功率: ${((passed / this.results.length) * 100).toFixed(1)}%`);
        console.log('='.repeat(60));

        if (failed > 0) {
            console.log('\n失败的测试:');
            this.results.filter(r => r.status === 'failed').forEach(r => {
                console.log(`  - [${r.suite}] ${r.name}: ${r.error}`);
            });
        }
    }

    assert(condition, message = '断言失败') {
        if (!condition) {
            throw new Error(message);
        }
    }

    assertAlmostEqual(actual, expected, tolerance = 0.1, message = '') {
        const diff = Math.abs(actual - expected);
        if (diff > tolerance) {
            throw new Error(`${message} 期望 ${expected}, 实际 ${actual}, 差异 ${diff.toFixed(4)} > ${tolerance}`);
        }
    }

    assertGreaterThan(a, b, message = '') {
        if (a <= b) {
            throw new Error(`${message} 期望 ${a} > ${b}`);
        }
    }

    assertLessThan(a, b, message = '') {
        if (a >= b) {
            throw new Error(`${message} 期望 ${a} < ${b}`);
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = TestFramework;
}