class CicadaAudioEngine {
    constructor() {
        this.audioContext = null;
        this.masterGain = null;
        this.cicadaVoices = new Map();
        this.enabled = false;
        this.volume = 0.3;
        this.currentSpecies = 'meimuna';
    }

    init() {
        if (this.audioContext) return true;
        
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            this.audioContext = new AudioContextClass();
            this.masterGain = this.audioContext.createGain();
            this.masterGain.gain.setValueAtTime(this.volume, this.audioContext.currentTime);
            this.masterGain.connect(this.audioContext.destination);
            return true;
        } catch (e) {
            console.warn('Web Audio API not supported:', e);
            return false;
        }
    }

    enable() {
        if (!this.audioContext) {
            this.init();
        }
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume();
        }
        this.enabled = true;
    }

    disable() {
        this.enabled = false;
        this.stopAllVoices();
    }

    setVolume(vol) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.audioContext.currentTime, 0.1);
        }
    }

    setGlobalSpecies(speciesId) {
        this.currentSpecies = speciesId;
    }

    createVoice(oscillatorId, speciesId = null) {
        if (!this.audioContext) return null;
        
        const species = speciesId || this.currentSpecies;
        const config = this.getSpeciesConfig(species);
        
        const voice = {
            id: oscillatorId,
            speciesId: species,
            config: config,
            oscillators: [],
            gains: [],
            filter: null,
            outputGain: null
        };

        voice.outputGain = this.audioContext.createGain();
        voice.outputGain.gain.setValueAtTime(0, this.audioContext.currentTime);
        voice.outputGain.connect(this.masterGain);

        voice.filter = this.audioContext.createBiquadFilter();
        voice.filter.type = config.filterType;
        voice.filter.Q.setValueAtTime(config.filterQ, this.audioContext.currentTime);
        voice.filter.frequency.setValueAtTime(config.baseFrequency, this.audioContext.currentTime);
        voice.filter.connect(voice.outputGain);

        for (let i = 0; i < config.harmonicCount; i++) {
            const osc = this.audioContext.createOscillator();
            osc.type = config.oscillatorType;
            osc.frequency.setValueAtTime(
                config.baseFrequency * (i + 1) + (Math.random() - 0.5) * config.frequencySpread,
                this.audioContext.currentTime
            );
            
            const gain = this.audioContext.createGain();
            gain.gain.setValueAtTime(0, this.audioContext.currentTime);
            
            osc.connect(gain);
            gain.connect(voice.filter);
            
            osc.start();
            
            voice.oscillators.push(osc);
            voice.gains.push(gain);
        }

        this.cicadaVoices.set(oscillatorId, voice);
        return voice;
    }

    updateVoice(oscillatorId, state) {
        if (!this.enabled || !this.audioContext) return;
        
        let voice = this.cicadaVoices.get(oscillatorId);
        
        if (!voice && state.isCalling) {
            voice = this.createVoice(oscillatorId, state.speciesId);
        }
        
        if (!voice) return;
        
        const now = this.audioContext.currentTime;
        const config = voice.config;
        
        const baseFreq = config.baseFrequency * (1 + state.frequency * 0.1);
        voice.filter.frequency.setValueAtTime(baseFreq, now);
        
        const pulseMod = Math.sin(state.pulsePhase) * 0.5 + 0.5;
        const amplitude = state.amplitude * pulseMod * config.volume;
        
        voice.outputGain.gain.setValueAtTime(amplitude, now);
        
        voice.oscillators.forEach((osc, i) => {
            const harmonicFreq = baseFreq * (i + 1) + Math.sin(state.phase + i) * 5;
            osc.frequency.setValueAtTime(harmonicFreq, now);
            
            const harmonicAmp = amplitude * config.harmonicWeights[i];
            voice.gains[i].gain.setValueAtTime(harmonicAmp, now);
        });
        
        if (!state.isCalling) {
            voice.outputGain.gain.setTargetAtTime(0, now, config.releaseTime);
        }
    }

    stopVoice(oscillatorId) {
        const voice = this.cicadaVoices.get(oscillatorId);
        if (voice) {
            voice.oscillators.forEach(osc => {
                try {
                    osc.stop();
                    osc.disconnect();
                } catch (e) {}
            });
            voice.gains.forEach(gain => {
                try {
                    gain.disconnect();
                } catch (e) {}
            });
            try {
                voice.filter.disconnect();
                voice.outputGain.disconnect();
            } catch (e) {}
            this.cicadaVoices.delete(oscillatorId);
        }
    }

    stopAllVoices() {
        for (const id of this.cicadaVoices.keys()) {
            this.stopVoice(id);
        }
    }

    updateAllVoices(oscillators) {
        if (!this.enabled) return;
        
        for (const osc of oscillators) {
            const state = osc.getState();
            this.updateVoice(osc.id || osc, state);
        }
        
        for (const id of this.cicadaVoices.keys()) {
            const stillActive = oscillators.some(o => (o.id || o) === id);
            if (!stillActive) {
                this.stopVoice(id);
            }
        }
    }

    setVoiceSpecies(oscillatorId, speciesId) {
        this.stopVoice(oscillatorId);
        const voice = this.cicadaVoices.get(oscillatorId);
        if (voice) {
            voice.speciesId = speciesId;
            voice.config = this.getSpeciesConfig(speciesId);
        }
    }

    getSpeciesConfig(speciesId) {
        if (typeof getSpeciesConfig === 'function') {
            return getSpeciesConfig(speciesId);
        }
        return {
            baseFrequency: 440,
            frequencySpread: 100,
            harmonicCount: 5,
            harmonicWeights: [1.0, 0.5, 0.3, 0.2, 0.1],
            oscillatorType: 'sawtooth',
            pulseRate: 25,
            attackTime: 0.01,
            releaseTime: 0.05,
            filterType: 'bandpass',
            filterQ: 3,
            volume: 0.8
        };
    }

    destroy() {
        this.stopAllVoices();
        if (this.masterGain) {
            this.masterGain.disconnect();
        }
        if (this.audioContext) {
            this.audioContext.close();
        }
        this.audioContext = null;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CicadaAudioEngine;
}
