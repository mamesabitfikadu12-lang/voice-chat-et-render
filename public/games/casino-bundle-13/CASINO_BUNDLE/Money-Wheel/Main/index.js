/**
 * Royal Money Wheel - Professional Casino Game
 * 
 * @file index.js
 * @description Main game logic for Royal Money Wheel casino game
 * @version 3.0.2
 * @license Proprietary
 * @copyright © 2025 Royal Casino Systems
 * 
 * Features:
 * - Cryptographically secure RNG
 * - Professional wheel mechanics
 * - Responsive design
 * - Auto-play functionality
 * - Full audio feedback
 */

// =============================================================================
// GAME CONSTANTS
// =============================================================================

/**
 * Wheel segment configuration
 * Each segment has: multiplier, color, and weight (probability)
 * @type {Array<{multiplier: number, color: string, weight: number}>}
 */
const SEGMENTS = [
    { multiplier: 1000, color: '#38165c', weight: 1 },
    { multiplier: 0, color: '#4a1b75', weight: 40 },
    { multiplier: 1, color: '#38165c', weight: 100 },
    { multiplier: 10, color: '#4a1b75', weight: 30 },
    { multiplier: 0, color: '#38165c', weight: 40 },
    { multiplier: 25, color: '#4a1b75', weight: 15 },
    { multiplier: 2, color: '#38165c', weight: 80 },
    { multiplier: 0, color: '#4a1b75', weight: 40 },
    { multiplier: 500, color: '#38165c', weight: 1 },
    { multiplier: 5, color: '#4a1b75', weight: 50 },
    { multiplier: 0, color: '#38165c', weight: 40 },
    { multiplier: 1, color: '#4a1b75', weight: 100 },
    { multiplier: 100, color: '#38165c', weight: 4 },
    { multiplier: 0, color: '#4a1b75', weight: 40 },
    { multiplier: 250, color: '#38165c', weight: 2 },
    { multiplier: 2, color: '#4a1b75', weight: 80 },
    { multiplier: 0, color: '#38165c', weight: 40 },
    { multiplier: 1, color: '#4a1b75', weight: 100 },
    { multiplier: 10, color: '#38165c', weight: 30 },
    { multiplier: 0, color: '#4a1b75', weight: 40 },
    { multiplier: 2, color: '#38165c', weight: 80 },
    { multiplier: 50, color: '#4a1b75', weight: 8 },
    { multiplier: 0, color: '#38165c', weight: 40 },
    { multiplier: 5, color: '#4a1b75', weight: 50 },
];

/**
 * Game rules for display in info modal
 * @type {string[]}
 */
const GAME_RULES = [
    "1. Select your stake from the bet settings menu (1-25 Coins).",
    "2. Ensure you have enough balance to cover the placed bet.",
    "3. Press the center PLAY button to initiate the professional RNG spin.",
    "4. Land on multipliers to increase your win.",
    "5. Landing on x0 results in a loss of the current stake.",
    "6. Results are calculated instantly using cryptographically secure RNG."
];

/**
 * Spin duration in milliseconds
 * @type {number}
 */
const SPIN_DURATION = 2500;

/**
 * Initial player balance
 * @type {number}
 */
const INITIAL_BALANCE = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));

// =============================================================================
// GAME STATE
// =============================================================================

/**
 * Main game state object
 * @typedef {Object} GameState
 * @property {number} balance - Current player balance in Coins
 * @property {number} currentBet - Current bet amount in Coins
 * @property {number} tempBet - Temporary bet amount during bet setting
 * @property {'IDLE'|'SPINNING'|'FINISHED'} status - Current game status
 * @property {number} autoPlayRemaining - Number of auto-play spins remaining (-1 for infinite)
 * @property {number} currentRotation - Current wheel rotation in degrees
 * @property {number} lastTickAngle - Last tick angle for audio feedback
 * @property {string} statusMessage - Current status message for display
 */

/**
 * @type {GameState}
 */
let state = {
    balance: INITIAL_BALANCE,
    currentBet: 1,
    tempBet: 0,
    status: 'IDLE',
    autoPlayRemaining: 0,
    currentRotation: 0,
    lastTickAngle: 0,
    statusMessage: 'PLACE A BET'
};

// =============================================================================
// DOM REFERENCES
// =============================================================================

/**
 * DOM element references object
 * @type {Object<string, HTMLElement>}
 */
let D = {};

/**
 * Populates the DOM references object with all required elements
 * Converts kebab-case IDs to camelCase keys
 * @returns {void}
 */
function populateDOM() {
    const ids = [
        'splash-screen', 'loading-percent', 'loading-bar', 'start-button',
        'game-container', 'status-text', 'status-bar', 'balance-btn',
        'balance-text', 'wheel-wrapper', 'wheel-canvas', 'win-glow',
        'spin-btn', 'auto-play-btn', 'auto-count', 'auto-menu',
        'bet-display-btn', 'open-bets-btn', 'info-btn', 'rules-container',
        'temp-bet-text', 'clear-bet-btn', 'apply-bet-btn', 'reset-bal-btn',
        'bet-modal', 'info-modal', 'balance-modal', 'loading-container', 'wheel-bulbs'
    ];
    
    ids.forEach(id => {
        const el = document.getElementById(id);
        const key = id.replace(/-([a-z])/g, g => g[1].toUpperCase());
        D[key] = el;
    });
}

// =============================================================================
// AUDIO CONTROLLER
// =============================================================================

/**
 * Audio controller for game sound effects
 * Uses Web Audio API for high-performance audio
 */
class AudioController {
    constructor() {
        /** @type {AudioContext} */
        this.ctx = null;
    }

    /**
     * Initializes the audio context
     * Resumes if suspended (browser policy)
     * @returns {void}
     */
    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    /**
     * Plays the spin start sound effect
     * Rising then falling sine wave
     * @returns {void}
     */
    playSpin() {
        this.init();
        if (!this.ctx) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(100, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.1);
        osc.frequency.exponentialRampToValueAtTime(100, this.ctx.currentTime + 1.5);
        
        gain.gain.setValueAtTime(0, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.2, this.ctx.currentTime + 0.1);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 1.5);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 1.5);
    }

    /**
     * Plays the wheel tick sound effect
     * Short square wave for segment transitions
     * @returns {void}
     */
    playTick() {
        this.init();
        if (!this.ctx) return;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'square';
        osc.frequency.setValueAtTime(200, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.05);
        
        gain.gain.setValueAtTime(0.08, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.05);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.05);
    }
}

/** @type {AudioController} */
const audio = new AudioController();

// =============================================================================
// INITIALIZATION FUNCTIONS
// =============================================================================

/**
 * Main initialization function
 * Sets up all game components
 * @returns {void}
 */
function init() {
    populateDOM();
    setupResize();
    drawWheel();
    setupBulbs();
    setupEventListeners();
    renderRules();
    updateUI();
    simulateLoading();
}

/**
 * Simulates loading progress for splash screen
 * Shows realistic loading bar with percentage
 * @returns {void}
 */
function simulateLoading() {
    let progress = 0;
    const bar = D.loadingBar;
    const text = D.loadingPercent;
    const container = D.loadingContainer;
    const startBtn = D.startButton;

    if (!bar || !text) return;

    const interval = setInterval(() => {
        // Simulate realistic loading with random increments
        progress += Math.random() * 2 + 0.5;
        
        if (progress >= 100) {
            progress = 100;
            clearInterval(interval);
            
            // Show start button after loading completes
            setTimeout(() => {
                if (container) container.classList.add('hidden');
                if (startBtn) startBtn.classList.remove('hidden');
            }, 500);
        }
        
        text.textContent = Math.floor(progress) + '%';
        bar.style.width = progress + '%';
    }, 40);
}

/**
 * Sets up responsive scaling for game container
 * Maintains aspect ratio across different screen sizes
 * @returns {void}
 */
function setupResize() {
    const handleResize = () => {
        const scale = Math.min(
            window.innerWidth / 400,
            window.innerHeight / 850
        );
        if (D.gameContainer) {
            D.gameContainer.style.transform = `scale(${scale})`;
        }
    };
    
    window.addEventListener('resize', handleResize);
    handleResize(); // Initial call
}

/**
 * Draws the wheel on canvas
 * Creates segments with proper colors, labels, and visual effects
 * @returns {void}
 */
function drawWheel() {
    if (!D.wheelCanvas) return;
    
    const ctx = D.wheelCanvas.getContext('2d');
    const size = 1000; // High resolution for crisp rendering
    D.wheelCanvas.width = size;
    D.wheelCanvas.height = size;
    
    const centerX = size / 2;
    const centerY = size / 2;
    const radius = size / 2 - 90;
    const segAngle = (2 * Math.PI) / SEGMENTS.length;

    // Draw each segment
    SEGMENTS.forEach((segment, index) => {
        const start = index * segAngle - Math.PI / 2;
        const end = (index + 1) * segAngle - Math.PI / 2;
        
        // Draw segment
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, start, end);
        ctx.fillStyle = segment.color;
        ctx.fill();
        
        // Segment border
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.3)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Draw segment label
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(start + segAngle / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.font = 'bold 36px Montserrat';
        ctx.translate(radius - 110, 0);
        ctx.rotate(Math.PI / 2);
        ctx.fillText(`x${segment.multiplier}`, 0, 0);
        ctx.restore();
    });

    // Draw outer gold ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius + 15, 0, 2 * Math.PI);
    const goldGradient = ctx.createLinearGradient(0, 0, size, size);
    goldGradient.addColorStop(0, '#8b6914');
    goldGradient.addColorStop(0.5, '#ffd700');
    goldGradient.addColorStop(1, '#8b6914');
    ctx.strokeStyle = goldGradient;
    ctx.lineWidth = 26;
    ctx.stroke();

    // Draw center hub
    ctx.beginPath();
    ctx.arc(centerX, centerY, 85, 0, 2 * Math.PI);
    const hubGradient = ctx.createRadialGradient(
        centerX, centerY, 0,
        centerX, centerY, 85
    );
    hubGradient.addColorStop(0, '#fff9c4');
    hubGradient.addColorStop(1, '#8b6914');
    ctx.fillStyle = hubGradient;
    ctx.fill();
}

/**
 * Creates decorative bulbs around the wheel
 * Adds visual polish with glowing effect
 * @returns {void}
 */
function setupBulbs() {
    const bulbs = D.wheelBulbs;
    if (!bulbs) return;
    
    bulbs.innerHTML = '';
    
    for (let i = 0; i < 32; i++) {
        const div = document.createElement('div');
        div.className = "absolute w-2 h-2 bg-white rounded-full shadow-[0_0_12px_4px_rgba(255,255,255,0.7)] border border-[#ffd700]";
        
        // Position bulbs in a circle
        const angle = (i * 2 * Math.PI) / 32;
        div.style.left = (50 + 47.5 * Math.cos(angle)) + '%';
        div.style.top = (50 + 47.5 * Math.sin(angle)) + '%';
        div.style.transform = 'translate(-50%, -50%)';
        
        bulbs.appendChild(div);
    }
}

/**
 * Renders game rules in the info modal
 * @returns {void}
 */
function renderRules() {
    if (D.rulesContainer) {
        D.rulesContainer.innerHTML = GAME_RULES
            .map(rule => `<p class="border-b border-white/10 pb-2">${rule}</p>`)
            .join('');
    }
}

// =============================================================================
// GAME LOGIC FUNCTIONS
// =============================================================================

/**
 * Selects a winning segment using cryptographically secure RNG
 * Uses weighted probabilities for realistic casino mechanics
 * @returns {number} Index of winning segment
 */
function getWinningIndex() {
    const totalWeight = SEGMENTS.reduce((sum, segment) => sum + segment.weight, 0);
    
    // Use cryptographically secure random number
    const buffer = new Uint32Array(1);
    window.crypto.getRandomValues(buffer);
    const randomValue = (buffer[0] / (0xffffffff + 1)) * totalWeight;
    
    let cumulativeWeight = 0;
    for (let i = 0; i < SEGMENTS.length; i++) {
        cumulativeWeight += SEGMENTS[i].weight;
        if (randomValue < cumulativeWeight) {
            return i;
        }
    }
    
    return 0; // Fallback (should never reach here)
}

/**
 * Handles the spin action
 * Manages game state, animation, and win calculation
 * @returns {void}
 */
function handleSpin() {
    // Prevent multiple simultaneous spins
    if (state.status === 'SPINNING') return;
    
    // Check if player has sufficient balance
    if (state.balance < state.currentBet) {
        state.statusMessage = "INSUFFICIENT FUNDS!";
        state.autoPlayRemaining = 0;
        updateUI();
        return;
    }

    // Start spin sequence
    audio.playSpin();
    state.status = 'SPINNING';
    state.balance -= state.currentBet;
    state.statusMessage = "SPINNING...";
    
    // Update UI to disable buttons
    updateUI();
    
    // Decrement auto-play counter if active
    if (state.autoPlayRemaining > 0) {
        state.autoPlayRemaining--;
    }
    
    // Determine winning segment
    const winIndex = getWinningIndex();
    const winner = SEGMENTS[winIndex];
    const segAngle = 360 / SEGMENTS.length;
    
    // Calculate wheel rotation for visual effect
    const extraRotations = (8 + Math.floor(Math.random() * 5)) * 360;
    const offset = (winIndex * segAngle) + (segAngle / 2);
    const targetStop = 270 - offset;
    
    // Calculate final rotation
    let newRotation = state.currentRotation + extraRotations + 
                     (targetStop - (state.currentRotation % 360));
    
    // Ensure rotation is increasing
    if (newRotation <= state.currentRotation) {
        newRotation += 360;
    }
    
    state.currentRotation = newRotation;
    
    // Apply rotation to wheel
    if (D.wheelWrapper) {
        D.wheelWrapper.style.transform = `rotate(${state.currentRotation}deg)`;
    }
    
    // Reset win glow
    if (D.winGlow) {
        D.winGlow.className = "absolute inset-0 pointer-events-none z-0 bg-[#ffd700]/0 blur-3xl rounded-full";
    }

    // Animate wheel ticks for audio feedback
    const startTime = performance.now();
    let lastTickAngle = 0;

    const animateTicks = (currentTime) => {
        if (state.status !== 'SPINNING') return;
        
        const progress = Math.min((currentTime - startTime) / SPIN_DURATION, 1);
        const easedProgress = 1 - Math.pow(1 - progress, 3); // Cubic ease-out
        const currentAngle = state.currentRotation * easedProgress;
        
        // Play tick sound when crossing segment boundaries
        if (Math.floor(currentAngle / segAngle) !== Math.floor(lastTickAngle / segAngle)) {
            audio.playTick();
            lastTickAngle = currentAngle;
        }
        
        if (progress < 1) {
            requestAnimationFrame(animateTicks);
        }
    };
    
    requestAnimationFrame(animateTicks);

    // Handle spin completion
    setTimeout(() => {
        const winAmount = state.currentBet * winner.multiplier;
        state.balance += winAmount;
        state.status = 'FINISHED';
        state.statusMessage = winner.multiplier > 0 
            ? `WIN: x${winner.multiplier}` 
            : "TRY ONE MORE TIME!";
        
        // Show win glow effect
        if (winner.multiplier > 0 && D.winGlow) {
            D.winGlow.className = "absolute inset-0 pointer-events-none z-0 bg-[#ffd700]/20 blur-3xl animate-pulse rounded-full";
        }
        
        updateUI();

        // Continue auto-play if active
        if (state.autoPlayRemaining !== 0) {
            setTimeout(() => handleSpin(), 1500);
        }
    }, SPIN_DURATION);
}

/**
 * Updates all UI elements based on current game state
 * Manages button states, displays, and visual feedback
 * @returns {void}
 */
function updateUI() {
    // Update balance display
    if (D.balanceText) {
        D.balanceText.textContent = `BALANCE: ${state.balance.toFixed(2)} Coins`;
    }
    
    // Update bet display
    if (D.betDisplayBtn) {
        D.betDisplayBtn.textContent = `${state.currentBet.toFixed(2)} Coins`;
    }
    
    // Update status message
    if (D.statusText) {
        D.statusText.textContent = state.statusMessage || "PLACE A BET";
    }
    
    // Determine current states
    const isAutoPlayActive = state.autoPlayRemaining !== 0;
    const isSpinning = state.status === 'SPINNING';
    
    // Update auto-play counter display
    if (D.autoCount) {
        D.autoCount.classList.toggle('hidden', !isAutoPlayActive);
        D.autoCount.textContent = state.autoPlayRemaining === -1 
            ? '∞' 
            : state.autoPlayRemaining.toString();
    }
    
    // Update auto-play button appearance
    if (D.autoPlayBtn) {
        if (isAutoPlayActive) {
            // Red gradient for active auto-play
            D.autoPlayBtn.className = "auto-play-btn-main bg-gradient-to-br from-red-500 to-red-800 animate-pulse";
        } else {
            // Purple gradient for inactive auto-play
            D.autoPlayBtn.className = "auto-play-btn-main bg-gradient-to-br from-[#ff00ff] via-[#cc00cc] to-[#660066]";
        }
    }
    
    // =======================================================================
    // BUTTON STATE MANAGEMENT
    // =======================================================================
    
    // Spin button: disabled when spinning OR auto-play is active
    if (D.spinBtn) {
        if (isSpinning || isAutoPlayActive) {
            D.spinBtn.disabled = true;
            D.spinBtn.classList.add('btn-disabled');
        } else {
            D.spinBtn.disabled = false;
            D.spinBtn.classList.remove('btn-disabled');
        }
    }
    
    // Bet buttons: disabled when spinning OR auto-play is active
    [D.betDisplayBtn, D.openBetsBtn].forEach(button => {
        if (button) {
            if (isSpinning || isAutoPlayActive) {
                button.disabled = true;
                button.classList.add('btn-disabled');
            } else {
                button.disabled = false;
                button.classList.remove('btn-disabled');
            }
        }
    });
    
    // Auto-play button: 
    // - Always ENABLED when auto-play is active (so user can stop it)
    // - Disabled ONLY when spinning manually (not during auto-play)
    if (D.autoPlayBtn) {
        if (isSpinning && !isAutoPlayActive) {
            // Disable only when spinning manually
            D.autoPlayBtn.disabled = true;
            D.autoPlayBtn.classList.add('btn-disabled');
        } else {
            // Enable during auto-play (for stopping) and when idle
            D.autoPlayBtn.disabled = false;
            D.autoPlayBtn.classList.remove('btn-disabled');
        }
    }
}

// =============================================================================
// EVENT LISTENER SETUP
// =============================================================================

/**
 * Sets up all event listeners for the game
 * Handles user interactions across all game elements
 * @returns {void}
 */
function setupEventListeners() {
    // =======================================================================
    // SPLASH SCREEN
    // =======================================================================
    if (D.startButton) {
        D.startButton.onclick = async () => {
            // Attempt to enter fullscreen mode
            try {
                const docEl = document.documentElement;
                if (docEl.requestFullscreen) {
                    await docEl.requestFullscreen();
                } else if (docEl.webkitRequestFullscreen) {
                    await docEl.webkitRequestFullscreen();
                } else if (docEl.msRequestFullscreen) {
                    await docEl.msRequestFullscreen();
                }
            } catch (err) {
                console.warn("Fullscreen request blocked or failed:", err);
            }

            // Hide splash screen and initialize audio
            if (D.splashScreen) {
                D.splashScreen.classList.add('hidden');
            }
            audio.init();
        };
    }

    // =======================================================================
    // GAME CONTROLS
    // =======================================================================
    
    // Spin button
    if (D.spinBtn) {
        D.spinBtn.onclick = () => {
            if (state.status === 'SPINNING') return;
            handleSpin();
        };
    }
    
    // Balance button (opens cashier modal)
    if (D.balanceBtn) {
        D.balanceBtn.onclick = () => {
            if (D.balanceModal) {
                D.balanceModal.classList.add('active');
            }
        };
    }
    
    // Bet settings opener (used by both bet display and settings button)
    const openBetSetter = () => {
        if (state.status === 'SPINNING') return; // Prevent during spin
        
        state.tempBet = 0;
        if (D.tempBetText) {
            D.tempBetText.textContent = state.tempBet;
        }
        if (D.betModal) {
            D.betModal.classList.add('active');
        }
    };
    
    // Bet display button
    if (D.betDisplayBtn) {
        D.betDisplayBtn.onclick = openBetSetter;
    }
    
    // Bet settings button (three lines)
    if (D.openBetsBtn) {
        D.openBetsBtn.onclick = openBetSetter;
    }
    
    // Info button (how to play)
    if (D.infoBtn) {
        D.infoBtn.onclick = () => {
            if (D.infoModal) {
                D.infoModal.classList.add('active');
            }
        };
    }

    // =======================================================================
    // MODAL CONTROLS
    // =======================================================================
    
    // Close buttons for all modals
    document.querySelectorAll('.modal-close').forEach(button => {
        button.onclick = () => {
            document.querySelectorAll('.modal-overlay').forEach(modal => {
                modal.classList.remove('active');
            });
        };
    });

    // Bet option buttons in bet modal
    document.querySelectorAll('.bet-opt').forEach(button => {
        button.onclick = () => {
            state.tempBet += parseInt(button.dataset.val);
            if (D.tempBetText) {
                D.tempBetText.textContent = state.tempBet;
            }
        };
    });
    
    // Clear bet button
    if (D.clearBetBtn) {
        D.clearBetBtn.onclick = () => {
            state.tempBet = 0;
            if (D.tempBetText) {
                D.tempBetText.textContent = state.tempBet;
            }
        };
    }
    
    // Apply bet button
    if (D.applyBetBtn) {
        D.applyBetBtn.onclick = () => {
            if (state.tempBet > 0) {
                state.currentBet = state.tempBet;
            }
            updateUI();
            if (D.betModal) {
                D.betModal.classList.remove('active');
            }
        };
    }

    // Add balance buttons
    document.querySelectorAll('.add-bal-btn').forEach(button => {
        button.onclick = () => {
            state.balance += parseInt(button.dataset.val);
            updateUI();
            if (D.balanceModal) {
                D.balanceModal.classList.remove('active');
            }
        };
    });
    
    // Reset balance button
    if (D.resetBalBtn) {
        D.resetBalBtn.onclick = () => {
            state.balance = INITIAL_BALANCE;
            updateUI();
            if (D.balanceModal) {
                D.balanceModal.classList.remove('active');
            }
        };
    }

    // =======================================================================
    // AUTO-PLAY CONTROLS
    // =======================================================================
    
    // Auto-play button (toggle menu or stop auto-play)
    if (D.autoPlayBtn) {
        D.autoPlayBtn.onclick = (event) => {
            event.stopPropagation();
            
            // Allow clicking even during spin if auto-play is active
            if (state.status === 'SPINNING' && state.autoPlayRemaining === 0) {
                return; // Only prevent during manual spin
            }
            
            if (state.autoPlayRemaining !== 0) {
                // Stop auto-play
                state.autoPlayRemaining = 0;
                updateUI();
            } else {
                // Toggle auto-play menu
                if (D.autoMenu) {
                    D.autoMenu.classList.toggle('hidden');
                }
            }
        };
    }
    
    // Auto-play round selection buttons
    document.querySelectorAll('.auto-round-option').forEach(button => {
        button.onclick = (event) => {
            event.stopPropagation();
            
            // Set auto-play rounds
            state.autoPlayRemaining = parseInt(button.dataset.rounds);
            
            // Hide menu and update UI
            if (D.autoMenu) {
                D.autoMenu.classList.add('hidden');
            }
            updateUI();
            
            // Start spinning if not already spinning
            if (state.status !== 'SPINNING') {
                handleSpin();
            }
        };
    });

    // =======================================================================
    // DOCUMENT-WIDE EVENT HANDLERS
    // =======================================================================
    
    // Close auto-play menu when clicking outside
    document.addEventListener('click', (event) => {
        if (D.autoMenu && 
            !D.autoMenu.contains(event.target) && 
            D.autoPlayBtn && 
            !D.autoPlayBtn.contains(event.target)) {
            D.autoMenu.classList.add('hidden');
        }
    });
}

// =============================================================================
// GAME STARTUP
// =============================================================================

/**
 * Initializes game when DOM is fully loaded
 * Ensures all elements are available before setup
 */
window.addEventListener('load', () => {
    init();
});
