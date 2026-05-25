class CicadaOscillator {
    constructor(x, y, naturalFrequency, speciesId = 'meimuna') {
        this.x = x;
        this.y = y;
        this.naturalFrequency = naturalFrequency;
        this.currentFrequency = naturalFrequency;
        this.speciesId = speciesId;
        
        this.phase = Math.random() * Math.PI * 2;
        this.amplitude = 0;
        this.isCalling = false;
        this.wasCalling = false;
        
        this.size = 12 + Math.random() * 8;
        this.color = this.getSpeciesColor();
        this.wingPhase = 0;
        this.pulsePhase = 0;
    }

    getSpeciesColor() {
        const colors = {
            'meimuna': '#8B4513',
            'cryptotympana': '#4A2C17',
            'graptopsaltria': '#654321',
            'leptosemia': '#8B7355',
            'tanna': '#5C4033',
            'oriental': '#3C2415'
        };
        return colors[this.speciesId] || '#8B4513';
    }

    update(dt, temperature, lightIntensity, couplingStrength, otherOscillators) {
        const STOP_TEMP_THRESHOLD = 5;
        const MIN_ACTIVITY_TEMP = 10;
        
        if (temperature <= STOP_TEMP_THRESHOLD) {
            this.amplitude = 0;
            this.isCalling = false;
            this.wasCalling = false;
            return;
        }
        
        const tempFactor = 1 + (temperature - 25) * 0.05;
        this.currentFrequency = this.naturalFrequency * Math.max(0.5, tempFactor);

        let couplingTerm = 0;
        for (const other of otherOscillators) {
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
    }

    getState() {
        return {
            phase: this.phase,
            amplitude: this.amplitude,
            frequency: this.currentFrequency,
            isCalling: this.isCalling,
            speciesId: this.speciesId,
            pulsePhase: this.pulsePhase
        };
    }

    draw(ctx, time, glowDamping = 1) {
        ctx.save();
        ctx.translate(this.x, this.y);

        if (this.isCalling) {
            const glowSize = this.size * (1.5 + this.amplitude * 1.5 * glowDamping);
            const maxAlpha = 0.3 * glowDamping;
            const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, glowSize);
            gradient.addColorStop(0, `rgba(255, 200, 100, ${maxAlpha * this.amplitude})`);
            gradient.addColorStop(1, 'rgba(255, 200, 100, 0)');
            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.arc(0, 0, glowSize, 0, Math.PI * 2);
            ctx.fill();
        }

        const wingAngle = Math.sin(this.wingPhase) * (this.isCalling ? 0.8 : 0.2);
        
        ctx.fillStyle = 'rgba(200, 220, 255, 0.6)';
        ctx.save();
        ctx.rotate(-wingAngle - 0.3);
        ctx.beginPath();
        ctx.ellipse(-this.size * 0.3, -this.size * 0.2, this.size * 0.8, this.size * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.rotate(wingAngle + 0.3);
        ctx.beginPath();
        ctx.ellipse(this.size * 0.3, -this.size * 0.2, this.size * 0.8, this.size * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, this.size * 0.4, this.size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#2C1810';
        ctx.beginPath();
        ctx.arc(0, -this.size * 0.5, this.size * 0.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1a0a05';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-this.size * 0.15, -this.size * 0.6);
        ctx.lineTo(-this.size * 0.3, -this.size * 0.9);
        ctx.moveTo(this.size * 0.15, -this.size * 0.6);
        ctx.lineTo(this.size * 0.3, -this.size * 0.9);
        ctx.stroke();

        ctx.fillStyle = this.isCalling ? '#ff4444' : '#333';
        ctx.beginPath();
        ctx.arc(-this.size * 0.08, -this.size * 0.55, 2, 0, Math.PI * 2);
        ctx.arc(this.size * 0.08, -this.size * 0.55, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = CicadaOscillator;
}
