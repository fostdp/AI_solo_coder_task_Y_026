const Cicada = require('./cicada-module');

class Simulation {
    constructor(canvas, waveformCanvas) {
        this.canvas = { width: 800, height: 600 };
        this.waveformCanvas = { width: 800, height: 150 };
        
        this.cicadas = [];
        this.isRunning = false;
        this.lastTime = 0;
        
        this.temperature = 25;
        this.lightIntensity = 50;
        this.couplingStrength = 2;
        
        this.syncLevel = 0;
        this.score = 0;
        this.scoreAccumulator = 0;
        
        this.waveformHistory = new Array(500).fill(0);
        this.waveformPointer = 0;
        
        this.trees = this.generateTrees();
        this.grass = this.generateGrass();
        
        this.audioEnabled = false;
        this.audioContext = null;
        this.masterGain = null;
    }

    resizeCanvas() {
    }

    generateTrees() {
        const trees = [];
        const treeCount = 8;
        
        for (let i = 0; i < treeCount; i++) {
            trees.push({
                x: (i / treeCount) * this.canvas.width + (Math.random() - 0.5) * 100,
                height: 200 + Math.random() * 200,
                trunkWidth: 20 + Math.random() * 30,
                foliageRadius: 80 + Math.random() * 60,
                foliageLayers: 3 + Math.floor(Math.random() * 3)
            });
        }
        return trees;
    }

    generateGrass() {
        const grass = [];
        for (let i = 0; i < 200; i++) {
            grass.push({
                x: Math.random() * this.canvas.width,
                height: 20 + Math.random() * 40,
                swayOffset: Math.random() * Math.PI * 2,
                thickness: 1 + Math.random() * 2
            });
        }
        return grass;
    }

    initCicadas(count) {
        this.cicadas = [];
        const positions = this.getTreePositions();
        
        for (let i = 0; i < count; i++) {
            const pos = positions[Math.floor(Math.random() * positions.length)];
            const naturalFreq = 2 + Math.random() * 3;
            this.cicadas.push(new Cicada(
                pos.x + (Math.random() - 0.5) * 60,
                pos.y + (Math.random() - 0.5) * 40,
                naturalFreq,
                null
            ));
        }
    }

    getTreePositions() {
        const positions = [];
        for (const tree of this.trees) {
            for (let i = 0; i < 3; i++) {
                positions.push({
                    x: tree.x + (Math.random() - 0.5) * tree.foliageRadius * 0.5,
                    y: this.canvas.height - tree.height * 0.3 - i * 50
                });
            }
        }
        return positions;
    }

    calculateSynchronization() {
        if (this.cicadas.length === 0) return 0;
        
        let sumSin = 0;
        let sumCos = 0;
        
        for (const cicada of this.cicadas) {
            sumSin += Math.sin(cicada.phase);
            sumCos += Math.cos(cicada.phase);
        }
        
        const orderParameter = Math.sqrt(sumSin * sumSin + sumCos * sumCos) / this.cicadas.length;
        return orderParameter * 100;
    }

    getAverageFrequency() {
        if (this.cicadas.length === 0) return 0;
        const sum = this.cicadas.reduce((acc, c) => acc + c.currentFrequency, 0);
        return sum / this.cicadas.length;
    }

    updateWaveform() {
        let totalAmplitude = 0;
        for (const cicada of this.cicadas) {
            totalAmplitude += cicada.amplitude;
        }
        const avgAmplitude = totalAmplitude / this.cicadas.length;
        
        this.waveformHistory[this.waveformPointer] = avgAmplitude;
        this.waveformPointer = (this.waveformPointer + 1) % this.waveformHistory.length;
    }

    update(dt, time) {
        for (const cicada of this.cicadas) {
            cicada.update(dt, this.temperature, this.lightIntensity, this.couplingStrength, this.cicadas);
        }
        
        this.syncLevel = this.calculateSynchronization();
        this.scoreAccumulator += this.syncLevel * dt;
        this.score = Math.floor(this.scoreAccumulator);
        
        this.updateWaveform();
    }

    runSteps(steps, dt = 0.02) {
        for (let i = 0; i < steps; i++) {
            this.update(dt, i * dt);
        }
    }

    getSimulationData() {
        return {
            timestamp: Date.now(),
            temperature: this.temperature,
            lightIntensity: this.lightIntensity,
            couplingStrength: this.couplingStrength,
            syncLevel: this.syncLevel,
            score: this.score,
            cicadaCount: this.cicadas.length,
            averageFrequency: parseFloat(this.getAverageFrequency()),
            phases: this.cicadas.map(c => c.phase),
            amplitudes: this.cicadas.map(c => c.amplitude)
        };
    }
}

module.exports = Simulation;
