const CicadaSpecies = {
    meimuna: {
        id: 'meimuna',
        name: '黑蚱蝉',
        scientificName: 'Cryptotympana atrata',
        description: '最常见的蝉种，叫声响亮持续',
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
        volume: 0.8,
        naturalFrequencyRange: [2.5, 3.5],
        color: '#8B4513'
    },
    
    cryptotympana: {
        id: 'cryptotympana',
        name: '红蝉',
        scientificName: 'Cryptotympana pustulata',
        description: '体型较大，叫声深沉有力',
        baseFrequency: 350,
        frequencySpread: 80,
        harmonicCount: 6,
        harmonicWeights: [1.0, 0.6, 0.4, 0.25, 0.15, 0.1],
        oscillatorType: 'square',
        pulseRate: 18,
        attackTime: 0.02,
        releaseTime: 0.08,
        filterType: 'lowpass',
        filterQ: 2,
        volume: 0.9,
        naturalFrequencyRange: [1.8, 2.8],
        color: '#4A2C17'
    },
    
    graptopsaltria: {
        id: 'graptopsaltria',
        name: '蟪蛄',
        scientificName: 'Graptopsaltria nigrofuscata',
        description: '小型蝉，叫声高而短促',
        baseFrequency: 550,
        frequencySpread: 120,
        harmonicCount: 4,
        harmonicWeights: [1.0, 0.4, 0.2, 0.1],
        oscillatorType: 'sine',
        pulseRate: 35,
        attackTime: 0.005,
        releaseTime: 0.03,
        filterType: 'highpass',
        filterQ: 4,
        volume: 0.6,
        naturalFrequencyRange: [3.5, 5.0],
        color: '#654321'
    },
    
    leptosemia: {
        id: 'leptosemia',
        name: '春蝉',
        scientificName: 'Leptosemia takanonis',
        description: '早春出现的蝉，叫声轻柔',
        baseFrequency: 480,
        frequencySpread: 60,
        harmonicCount: 3,
        harmonicWeights: [1.0, 0.3, 0.1],
        oscillatorType: 'triangle',
        pulseRate: 15,
        attackTime: 0.03,
        releaseTime: 0.1,
        filterType: 'bandpass',
        filterQ: 5,
        volume: 0.5,
        naturalFrequencyRange: [1.5, 2.5],
        color: '#8B7355'
    },
    
    tanna: {
        id: 'tanna',
        name: '蛁蟟',
        scientificName: 'Tanna japonensis',
        description: '叫声如铃铛般清脆',
        baseFrequency: 600,
        frequencySpread: 150,
        harmonicCount: 7,
        harmonicWeights: [0.8, 1.0, 0.6, 0.4, 0.2, 0.1, 0.05],
        oscillatorType: 'sawtooth',
        pulseRate: 40,
        attackTime: 0.008,
        releaseTime: 0.04,
        filterType: 'bandpass',
        filterQ: 6,
        volume: 0.7,
        naturalFrequencyRange: [4.0, 6.0],
        color: '#5C4033'
    },
    
    oriental: {
        id: 'oriental',
        name: '寒蝉',
        scientificName: 'Meimuna opalifera',
        description: '晚秋出现的蝉，叫声凄凉',
        baseFrequency: 380,
        frequencySpread: 50,
        harmonicCount: 4,
        harmonicWeights: [1.0, 0.7, 0.3, 0.15],
        oscillatorType: 'triangle',
        pulseRate: 12,
        attackTime: 0.04,
        releaseTime: 0.15,
        filterType: 'lowpass',
        filterQ: 2.5,
        volume: 0.55,
        naturalFrequencyRange: [1.2, 2.0],
        color: '#3C2415'
    }
};

function getSpeciesConfig(speciesId) {
    return CicadaSpecies[speciesId] || CicadaSpecies.meimuna;
}

function getAllSpeciesList() {
    return Object.values(CicadaSpecies).map(s => ({
        id: s.id,
        name: s.name,
        scientificName: s.scientificName,
        description: s.description
    }));
}

function getRandomNaturalFrequency(speciesId) {
    const config = getSpeciesConfig(speciesId);
    const range = config.naturalFrequencyRange;
    return range[0] + Math.random() * (range[1] - range[0]);
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CicadaSpecies,
        getSpeciesConfig,
        getAllSpeciesList,
        getRandomNaturalFrequency
    };
}
