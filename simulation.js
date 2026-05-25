class Simulation {
    constructor(canvas, waveformCanvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.waveformCanvas = waveformCanvas;
        this.waveformCtx = waveformCanvas.getContext('2d');
        
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
        
        this.oscillators = [];
        this.isRunning = false;
        this.lastTime = 0;
        this.idCounter = 0;
        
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
        
        this.audioEngine = new CicadaAudioEngine();
        this.globalSpecies = 'meimuna';
        
        this.onSyncLevelChange = null;
        this.onScoreChange = null;
        
        this.brightnessConfig = {
            MAX_TOTAL_GLOW_INTENSITY: 0.35,
            PER_OSCILLATOR_MAX_GLOW: 0.8,
            SYNC_THRESHOLD: 70,
            SYNC_DAMPING_START: 0.95,
            SYNC_DAMPING_END: 0.4,
            BRIGHTNESS_SMOOTHING: 0.15,
            MAX_FLASH_FREQUENCY: 8,
            FLASH_DAMPING: 0.6
        };
        
        this.brightnessHistory = new Array(10).fill(1);
        this.brightnessHistoryIndex = 0;
        this.currentSmoothDamping = 1;
        this.lastFlashTime = 0;
        this.flashCount = 0;
    }

    resizeCanvas() {
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth - 20;
        this.canvas.height = 600;
        
        this.waveformCanvas.width = this.waveformCanvas.parentElement.clientWidth - 40;
        this.waveformCanvas.height = 150;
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

    initOscillators(count, speciesId = null) {
        this.audioEngine.stopAllVoices();
        
        this.oscillators = [];
        const positions = this.getTreePositions();
        const species = speciesId || this.globalSpecies;
        
        for (let i = 0; i < count; i++) {
            const pos = positions[Math.floor(Math.random() * positions.length)];
            const naturalFreq = this.getRandomNaturalFrequency(species);
            
            const osc = new CicadaOscillator(
                pos.x + (Math.random() - 0.5) * 60,
                pos.y + (Math.random() - 0.5) * 40,
                naturalFreq,
                species
            );
            osc.id = `osc_${this.idCounter++}`;
            this.oscillators.push(osc);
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

    getRandomNaturalFrequency(speciesId) {
        const config = getSpeciesConfig(speciesId);
        const range = config.naturalFrequencyRange;
        return range[0] + Math.random() * (range[1] - range[0]);
    }

    setGlobalSpecies(speciesId) {
        this.globalSpecies = speciesId;
        this.audioEngine.setGlobalSpecies(speciesId);
    }

    changeAllSpecies(speciesId) {
        this.globalSpecies = speciesId;
        this.audioEngine.setGlobalSpecies(speciesId);
        this.audioEngine.stopAllVoices();
        
        this.oscillators.forEach(osc => {
            osc.speciesId = speciesId;
            osc.color = osc.getSpeciesColor();
        });
    }

    calculateSynchronization() {
        if (this.oscillators.length === 0) return 0;
        
        let sumSin = 0;
        let sumCos = 0;
        
        for (const osc of this.oscillators) {
            sumSin += Math.sin(osc.phase);
            sumCos += Math.cos(osc.phase);
        }
        
        const orderParameter = Math.sqrt(sumSin * sumSin + sumCos * sumCos) / this.oscillators.length;
        return orderParameter * 100;
    }

    getAverageFrequency() {
        if (this.oscillators.length === 0) return 0;
        const sum = this.oscillators.reduce((acc, o) => acc + o.currentFrequency, 0);
        return (sum / this.oscillators.length).toFixed(2);
    }

    getActiveCount() {
        return this.oscillators.filter(o => o.isCalling).length;
    }

    updateWaveform() {
        let totalAmplitude = 0;
        for (const osc of this.oscillators) {
            totalAmplitude += osc.amplitude;
        }
        const avgAmplitude = totalAmplitude / this.oscillators.length;
        
        this.waveformHistory[this.waveformPointer] = avgAmplitude;
        this.waveformPointer = (this.waveformPointer + 1) % this.waveformHistory.length;
    }

    update(dt, time) {
        if (!this.isRunning) return;
        
        for (const osc of this.oscillators) {
            osc.update(dt, this.temperature, this.lightIntensity, this.couplingStrength, this.oscillators);
        }
        
        const prevSync = this.syncLevel;
        this.syncLevel = this.calculateSynchronization();
        if (this.onSyncLevelChange && Math.abs(this.syncLevel - prevSync) > 0.1) {
            this.onSyncLevelChange(this.syncLevel);
        }
        
        this.scoreAccumulator += this.syncLevel * dt;
        const newScore = Math.floor(this.scoreAccumulator);
        if (newScore !== this.score) {
            this.score = newScore;
            if (this.onScoreChange) {
                this.onScoreChange(this.score);
            }
        }
        
        this.updateWaveform();
        
        if (this.audioEngine.enabled) {
            this.audioEngine.updateAllVoices(this.oscillators);
        }
    }

    calculateBrightnessDamping(time) {
        const cfg = this.brightnessConfig;
        const totalAmplitude = this.oscillators.reduce((sum, o) => sum + o.amplitude, 0);
        const activeCount = this.oscillators.filter(o => o.isCalling).length;
        
        const totalGlowDamping = Math.min(1, 
            cfg.MAX_TOTAL_GLOW_INTENSITY * this.oscillators.length / Math.max(totalAmplitude, 0.01));
        
        let syncDamping = 1;
        if (this.syncLevel >= cfg.SYNC_THRESHOLD) {
            const syncProgress = (this.syncLevel - cfg.SYNC_THRESHOLD) / (100 - cfg.SYNC_THRESHOLD);
            syncDamping = cfg.SYNC_DAMPING_START - 
                          syncProgress * (cfg.SYNC_DAMPING_START - cfg.SYNC_DAMPING_END);
            syncDamping = Math.max(cfg.SYNC_DAMPING_END, syncDamping);
        }
        
        if (activeCount > 0) {
            const timeSinceLastFlash = time - this.lastFlashTime;
            if (timeSinceLastFlash < 1) {
                this.flashCount++;
                if (this.flashCount > cfg.MAX_FLASH_FREQUENCY) {
                    syncDamping *= cfg.FLASH_DAMPING;
                }
            } else {
                this.flashCount = 0;
                this.lastFlashTime = time;
            }
        }
        
        const instantaneousDamping = Math.min(totalGlowDamping, syncDamping);
        
        this.brightnessHistory[this.brightnessHistoryIndex] = instantaneousDamping;
        this.brightnessHistoryIndex = (this.brightnessHistoryIndex + 1) % this.brightnessHistory.length;
        
        const avgHistoryDamping = this.brightnessHistory.reduce((a, b) => a + b, 0) / this.brightnessHistory.length;
        
        this.currentSmoothDamping = this.currentSmoothDamping * (1 - cfg.BRIGHTNESS_SMOOTHING) + 
                                      avgHistoryDamping * cfg.BRIGHTNESS_SMOOTHING;
        
        return {
            finalDamping: this.currentSmoothDamping,
            totalGlowDamping,
            syncDamping,
            totalAmplitude,
            activeCount
        };
    }

    draw(time) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        this.drawBackground(time);
        
        const brightnessInfo = this.calculateBrightnessDamping(time);
        const finalDamping = brightnessInfo.finalDamping;
        
        this.drawBrightnessOverlay(brightnessInfo);
        
        for (const osc of this.oscillators) {
            const perOscDamping = Math.min(finalDamping, 
                this.brightnessConfig.PER_OSCILLATOR_MAX_GLOW);
            osc.draw(this.ctx, time, perOscDamping);
        }
        
        this.drawWaveform();
    }

    drawBrightnessOverlay(info) {
        if (info.finalDamping >= 0.95) return;
        
        const overlayOpacity = (1 - info.finalDamping) * 0.3;
        this.ctx.fillStyle = `rgba(0, 30, 20, ${overlayOpacity})`;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }

    drawBackground(time) {
        const skyGradient = this.ctx.createLinearGradient(0, 0, 0, this.canvas.height);
        const lightFactor = this.lightIntensity / 100;
        
        const skyTop = `rgb(${Math.floor(135 * lightFactor + 50)}, ${Math.floor(206 * lightFactor + 30)}, ${Math.floor(235 * lightFactor + 30)})`;
        const skyBottom = `rgb(${Math.floor(144 * lightFactor + 40)}, ${Math.floor(238 * lightFactor + 50)}, ${Math.floor(144 * lightFactor + 30)})`;
        
        skyGradient.addColorStop(0, skyTop);
        skyGradient.addColorStop(0.6, skyBottom);
        skyGradient.addColorStop(1, '#228B22');
        
        this.ctx.fillStyle = skyGradient;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        if (lightFactor > 0.3) {
            const sunX = this.canvas.width * 0.85;
            const sunY = 80;
            const sunGradient = this.ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 60);
            sunGradient.addColorStop(0, 'rgba(255, 255, 200, 1)');
            sunGradient.addColorStop(0.3, `rgba(255, 255, 150, ${0.8 * lightFactor})`);
            sunGradient.addColorStop(1, 'rgba(255, 255, 100, 0)');
            
            this.ctx.fillStyle = sunGradient;
            this.ctx.beginPath();
            this.ctx.arc(sunX, sunY, 60, 0, Math.PI * 2);
            this.ctx.fill();
        }

        for (const grass of this.grass) {
            const sway = Math.sin(time * 2 + grass.swayOffset) * 5;
            this.ctx.strokeStyle = `rgb(${34 + Math.random() * 20}, ${139 + Math.random() * 30}, ${34 + Math.random() * 20})`;
            this.ctx.lineWidth = grass.thickness;
            this.ctx.beginPath();
            this.ctx.moveTo(grass.x, this.canvas.height);
            this.ctx.quadraticCurveTo(
                grass.x + sway,
                this.canvas.height - grass.height * 0.5,
                grass.x + sway * 2,
                this.canvas.height - grass.height
            );
            this.ctx.stroke();
        }

        for (const tree of this.trees) {
            this.drawTree(tree, time);
        }
    }

    drawTree(tree, time) {
        const baseY = this.canvas.height;
        const trunkGradient = this.ctx.createLinearGradient(
            tree.x - tree.trunkWidth / 2, 0,
            tree.x + tree.trunkWidth / 2, 0
        );
        trunkGradient.addColorStop(0, '#4a3728');
        trunkGradient.addColorStop(0.5, '#6b4423');
        trunkGradient.addColorStop(1, '#4a3728');
        
        this.ctx.fillStyle = trunkGradient;
        this.ctx.beginPath();
        this.ctx.moveTo(tree.x - tree.trunkWidth / 2, baseY);
        this.ctx.lineTo(tree.x - tree.trunkWidth / 3, baseY - tree.height);
        this.ctx.lineTo(tree.x + tree.trunkWidth / 3, baseY - tree.height);
        this.ctx.lineTo(tree.x + tree.trunkWidth / 2, baseY);
        this.ctx.closePath();
        this.ctx.fill();

        const lightFactor = this.lightIntensity / 100;
        for (let i = 0; i < tree.foliageLayers; i++) {
            const layerY = baseY - tree.height + i * 30;
            const layerRadius = tree.foliageRadius * (1 - i * 0.2);
            const sway = Math.sin(time * 1.5 + i) * 3;
            
            const foliageGradient = this.ctx.createRadialGradient(
                tree.x + sway, layerY, 0,
                tree.x + sway, layerY, layerRadius
            );
            
            const greenIntensity = 100 + lightFactor * 80;
            foliageGradient.addColorStop(0, `rgb(${30 + greenIntensity * 0.2}, ${80 + greenIntensity}, ${30})`);
            foliageGradient.addColorStop(0.7, `rgb(${20 + greenIntensity * 0.15}, ${60 + greenIntensity * 0.8}, ${20})`);
            foliageGradient.addColorStop(1, `rgb(${10 + greenIntensity * 0.1}, ${40 + greenIntensity * 0.5}, ${10})`);
            
            this.ctx.fillStyle = foliageGradient;
            this.ctx.beginPath();
            this.ctx.arc(tree.x + sway, layerY, layerRadius, 0, Math.PI * 2);
            this.ctx.fill();
        }
    }

    drawWaveform() {
        const ctx = this.waveformCtx;
        const width = this.waveformCanvas.width;
        const height = this.waveformCanvas.height;
        
        ctx.fillStyle = 'rgba(0, 50, 0, 0.3)';
        ctx.fillRect(0, 0, width, height);
        
        ctx.strokeStyle = '#4CAF50';
        ctx.lineWidth = 2;
        ctx.beginPath();
        
        for (let i = 0; i < this.waveformHistory.length; i++) {
            const x = (i / this.waveformHistory.length) * width;
            const historyIndex = (this.waveformPointer + i) % this.waveformHistory.length;
            const y = height / 2 - this.waveformHistory[historyIndex] * height * 0.8;
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        }
        ctx.stroke();
        
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, 'rgba(76, 175, 80, 0.3)');
        gradient.addColorStop(1, 'rgba(76, 175, 80, 0)');
        ctx.fillStyle = gradient;
        ctx.lineTo(width, height / 2);
        ctx.lineTo(0, height / 2);
        ctx.closePath();
        ctx.fill();
    }

    enableAudio() {
        this.audioEngine.enable();
    }

    disableAudio() {
        this.audioEngine.disable();
    }

    setAudioVolume(volume) {
        this.audioEngine.setVolume(volume);
    }

    start() {
        this.isRunning = true;
        this.lastTime = performance.now();
        this.animate();
    }

    stop() {
        this.isRunning = false;
        this.audioEngine.stopAllVoices();
    }

    reset() {
        this.stop();
        this.score = 0;
        this.scoreAccumulator = 0;
        this.waveformHistory.fill(0);
        this.waveformPointer = 0;
        this.syncLevel = 0;
        this.initOscillators(this.oscillators.length || 20);
    }

    animate() {
        if (!this.isRunning) return;
        
        const currentTime = performance.now();
        const dt = Math.min((currentTime - this.lastTime) / 1000, 0.1);
        this.lastTime = currentTime;
        
        this.update(dt, currentTime / 1000);
        this.draw(currentTime / 1000);
        
        requestAnimationFrame(() => this.animate());
    }

    getSimulationData() {
        return {
            timestamp: Date.now(),
            temperature: this.temperature,
            lightIntensity: this.lightIntensity,
            couplingStrength: this.couplingStrength,
            syncLevel: this.syncLevel,
            score: this.score,
            cicadaCount: this.oscillators.length,
            averageFrequency: parseFloat(this.getAverageFrequency()),
            speciesId: this.globalSpecies,
            phases: this.oscillators.map(o => o.phase),
            amplitudes: this.oscillators.map(o => o.amplitude)
        };
    }
}
