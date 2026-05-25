class App {
    constructor() {
        this.canvas = document.getElementById('simulationCanvas');
        this.waveformCanvas = document.getElementById('waveformCanvas');
        this.simulation = new Simulation(this.canvas, this.waveformCanvas);
        
        this.isRecording = false;
        this.recordedData = [];
        this.recordInterval = null;
        
        this.initControls();
        this.initOscillators(20);
        this.updateDisplay();
        this.simulation.draw(0);
    }

    initControls() {
        document.getElementById('startBtn').addEventListener('click', () => {
            if (this.simulation.isRunning) {
                this.simulation.stop();
                document.getElementById('startBtn').textContent = '开始模拟';
            } else {
                this.simulation.start();
                document.getElementById('startBtn').textContent = '暂停模拟';
                this.startDisplayUpdate();
            }
        });

        document.getElementById('resetBtn').addEventListener('click', () => {
            this.simulation.reset();
            this.updateDisplay();
            this.simulation.draw(0);
            document.getElementById('startBtn').textContent = '开始模拟';
        });

        document.getElementById('recordBtn').addEventListener('click', () => {
            this.toggleRecording();
        });

        const tempSlider = document.getElementById('temperature');
        tempSlider.addEventListener('input', (e) => {
            this.simulation.temperature = parseFloat(e.target.value);
            document.getElementById('tempValue').textContent = e.target.value;
        });

        const lightSlider = document.getElementById('light');
        lightSlider.addEventListener('input', (e) => {
            this.simulation.lightIntensity = parseFloat(e.target.value);
            document.getElementById('lightValue').textContent = e.target.value;
        });

        const cicadaSlider = document.getElementById('cicadaCount');
        cicadaSlider.addEventListener('input', (e) => {
            const count = parseInt(e.target.value);
            document.getElementById('cicadaValue').textContent = count;
            this.simulation.initOscillators(count);
            this.simulation.draw(0);
        });

        const audioToggle = document.getElementById('audioToggle');
        audioToggle.addEventListener('click', () => {
            if (this.simulation.audioEngine.enabled) {
                this.simulation.disableAudio();
                audioToggle.textContent = '🔇 开启声音';
                audioToggle.classList.remove('enabled');
            } else {
                this.simulation.enableAudio();
                audioToggle.textContent = '🔊 关闭声音';
                audioToggle.classList.add('enabled');
            }
        });

        const volumeSlider = document.getElementById('volume');
        volumeSlider.addEventListener('input', (e) => {
            const volume = parseFloat(e.target.value) / 100;
            document.getElementById('volumeValue').textContent = e.target.value;
            this.simulation.setAudioVolume(volume);
        });

        const speciesSelect = document.getElementById('speciesSelect');
        speciesSelect.addEventListener('change', (e) => {
            const speciesId = e.target.value;
            this.changeSpecies(speciesId);
        });
    }

    changeSpecies(speciesId) {
        this.simulation.changeAllSpecies(speciesId);
        
        const config = getSpeciesConfig(speciesId);
        document.getElementById('speciesDescription').textContent = config.description;
        
        this.simulation.draw(0);
    }

    initOscillators(count) {
        const speciesId = document.getElementById('speciesSelect').value;
        this.simulation.initOscillators(count, speciesId);
    }

    updateDisplay() {
        document.getElementById('syncLevel').textContent = Math.round(this.simulation.syncLevel);
        document.getElementById('score').textContent = this.simulation.score;
        document.getElementById('activeCicadas').textContent = this.simulation.getActiveCount();
        document.getElementById('avgFrequency').textContent = this.simulation.getAverageFrequency();
        document.getElementById('couplingStrength').textContent = this.simulation.couplingStrength.toFixed(2);
    }

    startDisplayUpdate() {
        const updateLoop = () => {
            if (this.simulation.isRunning) {
                this.updateDisplay();
                requestAnimationFrame(updateLoop);
            }
        };
        updateLoop();
    }

    toggleRecording() {
        const recordBtn = document.getElementById('recordBtn');
        
        if (this.isRecording) {
            this.stopRecording();
            recordBtn.textContent = '记录数据';
            recordBtn.style.background = 'linear-gradient(45deg, #2196F3, #03A9F4)';
            this.saveRecordedData();
        } else {
            this.startRecording();
            recordBtn.textContent = '停止记录';
            recordBtn.style.background = 'linear-gradient(45deg, #f44336, #e91e63)';
        }
    }

    startRecording() {
        this.isRecording = true;
        this.recordedData = [];
        this.scheduleNextRecord();
    }

    scheduleNextRecord() {
        if (!this.isRecording) return;
        
        const avgFrequency = parseFloat(this.simulation.getAverageFrequency());
        const baseSampleRate = 10;
        const nyquistFactor = 2.5;
        const requiredSampleRate = Math.max(baseSampleRate, avgFrequency * nyquistFactor);
        const sampleInterval = Math.max(10, 1000 / requiredSampleRate);
        
        this.recordTimeout = setTimeout(() => {
            if (this.simulation.isRunning && this.isRecording) {
                const data = this.simulation.getSimulationData();
                data.sampleRate = requiredSampleRate;
                this.recordedData.push(data);
            }
            this.scheduleNextRecord();
        }, sampleInterval);
    }

    stopRecording() {
        this.isRecording = false;
        if (this.recordTimeout) {
            clearTimeout(this.recordTimeout);
            this.recordTimeout = null;
        }
    }

    saveRecordedData() {
        if (this.recordedData.length === 0) {
            alert('没有记录的数据');
            return;
        }

        const dataStr = JSON.stringify(this.recordedData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(dataBlob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `cicada_simulation_${Date.now()}.json`;
        link.click();
        
        URL.revokeObjectURL(url);
        
        console.log(`已保存 ${this.recordedData.length} 条记录`);
        this.uploadToServer(this.recordedData);
    }

    async uploadToServer(data) {
        try {
            const response = await fetch('http://localhost:3000/api/record', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
            
            if (response.ok) {
                console.log('数据已上传到服务器');
            }
        } catch (error) {
            console.log('服务器未运行，数据已保存到本地文件');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new App();
});
