class Cicada {
    constructor(x, y, naturalFrequency, audioContext = null) {
        this.x = x;
        this.y = y;
        this.phase = Math.random() * Math.PI * 2;
        this.naturalFrequency = naturalFrequency;
        this.currentFrequency = naturalFrequency;
        this.amplitude = 0;
        this.isCalling = false;
        this.wasCalling = false;
        this.size = 12 + Math.random() * 8;
        this.color = this.getRandomBrownColor();
        this.wingPhase = 0;
        this.audioContext = audioContext;
        this.oscillator = null;
        this.gainNode = null;
        this.pulsePhase = 0;
    }

    getRandomBrownColor() {
        const browns = [
            '#8B4513', '#A0522D', '#6B4423', '#8B7355',
            '#704214', '#654321', '#5C4033', '#3C2415'
        ];
        return browns[Math.floor(Math.random() * browns.length)];
    }

    update(dt, temperature, lightIntensity, couplingStrength, otherCicadas) {
        const STOP_TEMP_THRESHOLD = 5;
        const MIN_ACTIVITY_TEMP = 10;
        
        if (temperature <= STOP_TEMP_THRESHOLD) {
            this.amplitude = 0;
            this.isCalling = false;
            this.wasCalling = false;
            if (this.audioContext) {
                this.stopAudio();
            }
            return;
        }
        
        const tempFactor = 1 + (temperature - 25) * 0.05;
        this.currentFrequency = this.naturalFrequency * Math.max(0.5, tempFactor);

        let couplingTerm = 0;
        for (const other of otherCicadas) {
            if (other !== this) {
                const distance = Math.sqrt(
                    Math.pow(this.x - other.x, 2) + Math.pow(this.y - other.y, 2)
                );
                const distanceDecay = Math.exp(-distance / 200);
                couplingTerm += Math.sin(other.phase - this.phase) * distanceDecay;
            }
        }
        couplingTerm *= couplingStrength * (lightIntensity / 50);

        this.phase += (this.currentFrequency * 2 * Math.PI * dt + couplingTerm * dt);
        this.phase = this.phase % (Math.PI * 2);

        this.wingPhase += dt * 20;
        this.pulsePhase += dt * 15;
        
        const tempSuppression = temperature < MIN_ACTIVITY_TEMP 
            ? (temperature - STOP_TEMP_THRESHOLD) / (MIN_ACTIVITY_TEMP - STOP_TEMP_THRESHOLD)
            : 1;
        
        const callThreshold = 0.7;
        this.amplitude = Math.max(0, (Math.sin(this.phase) + 1) / 2) * tempSuppression;
        this.wasCalling = this.isCalling;
        this.isCalling = this.amplitude > callThreshold && temperature > STOP_TEMP_THRESHOLD;

        if (this.audioContext && temperature > MIN_ACTIVITY_TEMP) {
            this.updateAudio();
        } else if (this.audioContext) {
            this.stopAudio();
        }
    }

    initAudio() {
        if (!this.audioContext || this.oscillator) return;

        this.oscillator = this.audioContext.createOscillator();
        this.gainNode = this.audioContext.createGain();
        
        this.oscillator.type = 'sawtooth';
        this.oscillator.frequency.setValueAtTime(
            400 + this.naturalFrequency * 100,
            this.audioContext.currentTime
        );
        
        this.gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
        
        this.oscillator.connect(this.gainNode);
        this.gainNode.connect(this.audioContext.destination);
        
        this.oscillator.start();
    }

    updateAudio() {
        if (!this.oscillator || !this.gainNode) {
            this.initAudio();
            return;
        }

        const baseFreq = 400 + this.currentFrequency * 100;
        const freqMod = Math.sin(this.pulsePhase) * 50;
        this.oscillator.frequency.setValueAtTime(
            baseFreq + freqMod,
            this.audioContext.currentTime
        );

        const volume = this.isCalling ? this.amplitude * 0.003 : 0;
        this.gainNode.gain.setTargetAtTime(
            volume,
            this.audioContext.currentTime,
            0.05
        );
    }

    stopAudio() {
        if (this.oscillator) {
            this.oscillator.stop();
            this.oscillator.disconnect();
            this.oscillator = null;
        }
        if (this.gainNode) {
            this.gainNode.disconnect();
            this.gainNode = null;
        }
    }

    draw(ctx, time) {
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = Cicada;
}