const fs = require('fs');
const path = require('path');

const DEFAULT_CONFIG = {
    server: {
        port: 3000,
        host: 'localhost',
        env: 'development'
    },
    database: {
        path: './cicada_simulation.db'
    },
    sampling: {
        minSampleRate: 5,
        maxSampleRate: 100,
        nyquistFactor: 2.5,
        baseSampleRate: 10,
        freqSmoothingFactor: 0.3
    },
    brightness: {
        maxTotalGlowIntensity: 0.35,
        perOscillatorMaxGlow: 0.8,
        syncThreshold: 70,
        syncDampingStart: 0.95,
        syncDampingEnd: 0.4,
        brightnessSmoothing: 0.15,
        maxFlashFrequency: 8,
        flashDamping: 0.6
    },
    api: {
        prefix: '/api',
        maxRequestSize: '10mb'
    },
    logging: {
        level: 'info',
        enabled: true
    }
};

function loadEnvConfig() {
    const envPath = path.join(__dirname, '.env');
    
    if (fs.existsSync(envPath)) {
        const envContent = fs.readFileSync(envPath, 'utf-8');
        const envVars = {};
        
        envContent.split('\n').forEach(line => {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('#')) {
                const [key, ...values] = trimmed.split('=');
                if (key && values.length > 0) {
                    envVars[key.trim()] = values.join('=').trim();
                }
            }
        });
        
        process.env = { ...process.env, ...envVars };
    }
    
    return {
        server: {
            port: parseInt(process.env.PORT || DEFAULT_CONFIG.server.port),
            host: process.env.HOST || DEFAULT_CONFIG.server.host,
            env: process.env.NODE_ENV || DEFAULT_CONFIG.server.env
        },
        database: {
            path: process.env.DB_PATH || DEFAULT_CONFIG.database.path
        },
        sampling: {
            minSampleRate: parseFloat(process.env.MIN_SAMPLE_RATE || DEFAULT_CONFIG.sampling.minSampleRate),
            maxSampleRate: parseFloat(process.env.MAX_SAMPLE_RATE || DEFAULT_CONFIG.sampling.maxSampleRate),
            nyquistFactor: parseFloat(process.env.NYQUIST_FACTOR || DEFAULT_CONFIG.sampling.nyquistFactor),
            baseSampleRate: parseFloat(process.env.BASE_SAMPLE_RATE || DEFAULT_CONFIG.sampling.baseSampleRate),
            freqSmoothingFactor: parseFloat(process.env.FREQ_SMOOTHING_FACTOR || DEFAULT_CONFIG.sampling.freqSmoothingFactor)
        },
        brightness: {
            maxTotalGlowIntensity: parseFloat(process.env.MAX_TOTAL_GLOW_INTENSITY || DEFAULT_CONFIG.brightness.maxTotalGlowIntensity),
            perOscillatorMaxGlow: parseFloat(process.env.PER_OSCILLATOR_MAX_GLOW || DEFAULT_CONFIG.brightness.perOscillatorMaxGlow),
            syncThreshold: parseFloat(process.env.SYNC_THRESHOLD || DEFAULT_CONFIG.brightness.syncThreshold),
            brightnessSmoothing: parseFloat(process.env.BRIGHTNESS_SMOOTHING || DEFAULT_CONFIG.brightness.brightnessSmoothing)
        },
        api: {
            prefix: process.env.API_PREFIX || DEFAULT_CONFIG.api.prefix,
            maxRequestSize: process.env.MAX_REQUEST_SIZE || DEFAULT_CONFIG.api.maxRequestSize
        },
        logging: {
            level: process.env.LOG_LEVEL || DEFAULT_CONFIG.logging.level,
            enabled: process.env.ENABLE_LOGGING !== 'false'
        }
    };
}

const config = loadEnvConfig();

module.exports = config;
