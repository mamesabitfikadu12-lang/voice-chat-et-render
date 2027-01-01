// ----------------------------------------------------
// I. DATA DEFINITIONS, THEMING, & GAME CONFIGURATIONS
// ----------------------------------------------------

// Define the order of face symbols on the 3D dice cubes
window.ANIMAL_ORDER = ['setalite', 'astronaut', 'alian', 'earth', 'jupiter', 'wild'];

// Game Symbols config - EASY TO RESKIN here! Just change name, multiplier, label, or image URLs
window.ANIMALS = {
  setalite: { id: 'setalite', name: 'Satellite', multiplier: 0.7, label: '🛰️', imgUrl: 'assets/satellite.png' },
  astronaut: { id: 'astronaut', name: 'Astronaut', multiplier: 1.5, label: '🧑‍🚀', imgUrl: 'assets/astronaut.png' },
  alian: { id: 'alian', name: 'Alien', multiplier: 2.7, label: '👽', imgUrl: 'assets/alien.png' },
  earth: { id: 'earth', name: 'Earth', multiplier: 3.2, label: '🌍', imgUrl: 'assets/earth.png' },
  jupiter: { id: 'jupiter', name: 'Jupiter', multiplier: 4.3, label: '🪐', imgUrl: 'assets/jupiter.png' },
  wild: { id: 'wild', name: 'Wild', multiplier: 10, label: '✨', imgUrl: 'assets/wild.png' }
};

// Map of symbols to 3D cube face indices if needed
window.FACE_SYMBOL_MAP = {
  0: 'setalite',   // Front face
  1: 'astronaut',  // Back face
  2: 'alian',      // Right face
  3: 'earth',      // Left face
  4: 'jupiter',    // Top face
  5: 'wild'        // Bottom face
};

// Definition of 8 paylines
window.PAYLINES = [
  { id: 'h1', indices: [0, 1, 2], label: 'Top Row' },
  { id: 'h2', indices: [3, 4, 5], label: 'Middle Row' },
  { id: 'h3', indices: [6, 7, 8], label: 'Bottom Row' },
  { id: 'v1', indices: [0, 3, 6], label: 'Left Col' },
  { id: 'v2', indices: [1, 4, 7], label: 'Middle Col' },
  { id: 'v3', indices: [2, 5, 8], label: 'Right Col' },
  { id: 'd1', indices: [0, 4, 8], label: 'Main Diagonal' },
  { id: 'd2', indices: [2, 4, 6], label: 'Anti Diagonal' }
];

// Starting symmetrical grid representation
window.INITIAL_DICE = [
  'setalite', 'astronaut', 'alian',
  'earth', 'jupiter', 'astronaut',
  'setalite', 'alian', 'wild'
];

// ----------------------------------------------------
// II. GAME STATE VARIABLES (Initialized Globally)
// ----------------------------------------------------
window.balance = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));
window.bet = 10;
const now = performance.now();
window.isSpinning = false;
window.isAutoSpinning = false;
window.autoSpinTimeout = null;
window.spinSpeedMode = 'normal';
window.diceResults = [...window.INITIAL_DICE];
window.winningPaylines = [];
window.winningMeshIndices = [];
window.wonAmount = 0;
window.burstTriggerCounter = 0;

// Image elements preloaded cache
window.preloadedImages = {};

// Lifetime Session Statistics
window.totalSpins = 0;
window.biggestWin = 0;
window.totalWon = 0;
window.totalBetAmount = 0;

// ----------------------------------------------------
// III. PRNG ENGINE & MATHEMATICAL RTP CALIBRATOR
// ----------------------------------------------------

// Linear Congruential Generator algorithm for fully reproducible seeds
class LinearCongruentialGenerator {
  constructor(seed = 5571) {
    this.seed = seed;
    this.initialSeed = seed;
    this.counter = 0;
  }
  reseed(newSeed) {
    this.seed = newSeed;
    this.initialSeed = newSeed;
    this.counter = 0;
  }
  next() {
    this.counter++;
    // Knuth's parameter presets
    this.seed = (this.seed * 1664525 + 1013904223) % 4294967296;
    return this.seed / 4294967296;
  }
  getHashForNextRoll() {
    return `seed-${this.initialSeed}-roll-${this.counter}`;
  }
}

window.targetRTP = 95; // Target payout percentage
window.prngSeed = 5571;
window.gamePRNG = new LinearCongruentialGenerator(window.prngSeed);
window.currentWeights = {};

// Symbol base weights and payout profiles for weight solver
window.BASE_PROB_BIAS = {
  setalite: { base: 0.35, bias: -1.0, multiplier: 0.7 },
  astronaut: { base: 0.25, bias: -0.4, multiplier: 1.5 },
  alian: { base: 0.17, bias: 0.1, multiplier: 2.7 },
  earth: { base: 0.12, bias: 0.3, multiplier: 3.2 },
  jupiter: { base: 0.08, bias: 0.6, multiplier: 4.3 },
  wild: { base: 0.03, bias: 1.2, multiplier: 10 }
};

// Calibrate landing probabilities dynamically to enforce Target RTP
window.solveWeightsForRTP = (targetValPercent) => {
  const targetDecimal = targetValPercent / 100;
  const keys = Object.keys(window.BASE_PROB_BIAS);

  let lowBeta = 0.05;
  let highBeta = 6.0;
  let bestWeights = {};

  for (let iter = 0; iter < 12; iter++) {
    const midBeta = (lowBeta + highBeta) / 2;
    
    let sumW = 0;
    const tempW = {};
    keys.forEach(k => {
      const val = window.BASE_PROB_BIAS[k].base * Math.pow(midBeta, window.BASE_PROB_BIAS[k].bias);
      tempW[k] = val;
      sumW += val;
    });

    const normW = {};
    keys.forEach(k => {
      normW[k] = tempW[k] / sumW;
    });

    // Compute predicted game payout using binomial-combinations probability math
    let expectedRTP = 0;
    keys.forEach(k => {
      const w = normW[k];
      const pCol = 1 - Math.pow(1 - w, 3);
      const pWin = Math.pow(pCol, 3);
      expectedRTP += window.BASE_PROB_BIAS[k].multiplier * pWin;
    });

    if (expectedRTP < targetDecimal) {
      lowBeta = midBeta;
    } else {
      highBeta = midBeta;
    }
    bestWeights = normW;
  }
  return bestWeights;
};

window.recalculateEngineWeights = () => {
  window.currentWeights = window.solveWeightsForRTP(window.targetRTP);
  window.updateCalibrationUI();
};

window.updateCalibrationUI = () => {
  const targetReadout = document.getElementById('rtp_target_readout');
  const rangeSlider = document.getElementById('inp_rtp_target');
  const seedInput = document.getElementById('inp_prng_seed');

  const labelRtp = document.getElementById('lbl_desktop_rtp');
  const labelSeed = document.getElementById('lbl_desktop_seed');
  const labelHash = document.getElementById('lbl_desktop_hash');

  if (targetReadout) targetReadout.textContent = window.targetRTP + '%';
  if (rangeSlider) rangeSlider.value = window.targetRTP;
  if (seedInput) seedInput.value = window.prngSeed;

  if (labelRtp) labelRtp.textContent = window.targetRTP + '%';
  if (labelSeed) labelSeed.textContent = window.prngSeed;
  if (labelHash) labelHash.textContent = window.gamePRNG.getHashForNextRoll();

  // Draw dynamically computed symbol slot probabilities on dashboard
  const probContainer = document.getElementById('prob_list_container');
  if (probContainer) {
    probContainer.innerHTML = '';
    Object.keys(window.ANIMALS).forEach(key => {
      const anim = window.ANIMALS[key];
      const w = window.currentWeights[key] || 0;
      const pctText = (w * 100).toFixed(1) + '%';
      
      const row = document.createElement('div');
      row.className = 'prob-row';
      row.innerHTML = `
        <span class="prob-icon" title="${anim.name}">${anim.label}</span>
        <div class="prob-bar-container">
          <div class="prob-bar-fill" style="width: ${w * 100}%;"></div>
        </div>
        <span class="prob-pct">${pctText}</span>
      `;
      probContainer.appendChild(row);
    });
  }
};

window.selectSeededAnimal = () => {
  const U = window.gamePRNG.next();
  let runningSum = 0;
  const keys = Object.keys(window.currentWeights);
  for (let i = 0; i < keys.length; i++) {
    runningSum += window.currentWeights[keys[i]];
    if (U < runningSum) {
      return keys[i];
    }
  }
  return keys[keys.length - 1]; // Fallback
};
