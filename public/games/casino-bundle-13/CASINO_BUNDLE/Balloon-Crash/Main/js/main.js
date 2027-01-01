import { CONFIG, GAME_STATE } from './constants.js';
import { generateCrashPoint } from './rng.js';
import { loadAssets, playSound } from './audio.js';
import { drawBalloonPath, createShards, updateShards } from './physics.js';

/**
 * Global Game State
 * Centralized store for all reactive and persistent game data.
 */
let state = {
    balance: CONFIG.INITIAL_BALANCE,
    currentBet: 10,
    multiplier: 1.0,
    crashPoint: 0,
    gameState: GAME_STATE.IDLE,
    isMuted: true,
    
    // Physics & Animation State
    active: false,
    volume: 0,
    pressure: 0,
    baseY: CONFIG.START_Y,
    currentY: CONFIG.START_Y,
    wobble: 0,
    velocity: 0,
    shards: [],
    isPumping: false,
    lastPumpTime: 0,
    pulse: 0,
    breathingPhase: 0,
    
    // Automation Logic
    isAutoCashoutCancelled: false,
    
    // Provably Fair Verification Data
    serverSeed: '',
    gameHash: '',
    history: []
};

/**
 * DOM Element References
 * Cached for performance to avoid repeated querySelector calls.
 */
const el = {
    container: document.getElementById('game-container'),
    balance: document.getElementById('balance-value'),
    resetBalanceBtn: document.getElementById('reset-balance'),
    betInput: document.getElementById('bet-input'),
    autoCashout: document.getElementById('auto-cashout'),
    autoCashoutToggle: document.getElementById('auto-cashout-toggle'),
    autoBetToggle: document.getElementById('auto-bet-toggle'),
    actionBtn: document.getElementById('action-btn'),
    multiplierValue: document.getElementById('multiplier-value'),
    resultToast: document.getElementById('result-toast'),
    toastTitle: document.querySelector('.toast-title'),
    toastAmount: document.querySelector('.toast-amount'),
    soundToggle: document.getElementById('sound-toggle'),
    helpToggle: document.getElementById('help-toggle'),
    helpOverlay: document.getElementById('help-overlay'),
    closeHelp: document.querySelector('.close-modal'),
    gameHashDisplay: document.getElementById('game-hash'),
    
    // UI Panels
    bettingUI: document.getElementById('betting-ui'),
    activeUI: document.getElementById('active-ui'),
    cashoutBtn: document.getElementById('cashout-btn'),
    liveCashoutAmount: document.getElementById('live-cashout-amount'),
    cancelAutoBtn: document.getElementById('cancel-auto-btn'),
    
    // SVG Rendering Components
    canvas: document.getElementById('canvas'),
    group: document.getElementById('balloon-group'),
    body: document.getElementById('balloon-body'),
    knot: document.getElementById('knot'),
    string: document.getElementById('balloon-string'),
    tube: document.getElementById('tube'),
    valve: document.getElementById('valve-handle'),
    particles: document.getElementById('particles-layer'),
    reflection: document.getElementById('balloon-reflection'),
    stop1: document.getElementById('stop1'),
    stop2: document.getElementById('stop2'),
    gaugeNeedle: document.getElementById('gauge-needle'),
    
    // Loading & Splash Screen
    splash: document.getElementById('splash-screen'),
    loadingBar: document.getElementById('loading-bar'),
    loadingText: document.getElementById('loading-text'),
    startPrompt: document.getElementById('start-prompt'),
};

/**
 * Updates the balance display with localized currency formatting.
 */
function updateBalanceDisplay() {
    el.balance.textContent = `$${state.balance.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
}

/**
 * Provably Fair: Generates a mock server seed and hash.
 * In production, this would be fetched from a secure backend.
 */
function generateGameHash() {
    state.serverSeed = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
    state.gameHash = btoa(state.serverSeed).substring(0, 16);
    el.gameHashDisplay.textContent = state.gameHash + "...";
}

/**
 * Updates game history with the latest round result.
 */
function addToHistory(multiplier, isWin) {
    state.history.unshift({ multiplier, isWin });
    if (state.history.length > 10) state.history.pop();
}

/**
 * Unified action handler for the main game button.
 */
function handleAction() {
    if (state.gameState === GAME_STATE.IDLE) {
        placeBet();
    } else if (state.gameState === GAME_STATE.RUNNING) {
        cashOut();
    }
}

/**
 * Initializes a new game round by placing a bet.
 * Validates balance and input before starting.
 */
function placeBet() {
    const bet = parseFloat(el.betInput.value);
    
    // Validation
    if (isNaN(bet) || bet < CONFIG.MIN_BET || bet > CONFIG.MAX_BET) {
        alert(`Bet must be between $${CONFIG.MIN_BET} and $${CONFIG.MAX_BET}`);
        return;
    }
    if (bet > state.balance) {
        alert("Insufficient balance!");
        return;
    }

    playSound('click', state);

    // Deduct balance and update state
    state.currentBet = bet;
    state.balance -= bet;
    updateBalanceDisplay();
    
    // Generate round outcome
    generateGameHash();
    state.crashPoint = generateCrashPoint();
    
    // Transition UI to active state
    state.gameState = GAME_STATE.RUNNING;
    state.multiplier = 1.0;
    state.volume = 0;
    state.pressure = 0;
    state.active = true;
    state.isAutoCashoutCancelled = false;
    
    el.bettingUI.style.display = 'none';
    el.activeUI.style.display = 'flex';
    
    const isAutoCashoutEnabled = el.autoCashoutToggle.checked;
    el.cancelAutoBtn.style.display = isAutoCashoutEnabled ? 'flex' : 'none';
    
    el.multiplierValue.style.color = 'white';
    el.multiplierValue.textContent = "1.00x";
    el.resultToast.classList.remove('active');
}

/**
 * Handles successful cashout by the user.
 * Calculates winnings and triggers transition to idle state.
 */
function cashOut() {
    if (state.gameState !== GAME_STATE.RUNNING) return;
    
    const winAmount = state.currentBet * state.multiplier;
    state.balance += winAmount;
    state.gameState = GAME_STATE.CASHED_OUT;
    
    // UI Feedback: Disable controls
    el.cashoutBtn.disabled = true;
    el.cashoutBtn.style.opacity = '0.5';
    el.cashoutBtn.style.pointerEvents = 'none';
    el.valve.style.pointerEvents = 'none';
    el.valve.style.opacity = '0.5';
    
    state.active = true;
    
    updateBalanceDisplay();
    showResult(true, winAmount);
    playSound('cashout', state);
    addToHistory(state.multiplier, true);
    
    // Delay reset to allow "float away" animation
    setTimeout(() => {
        state.active = false;
        resetToIdle();
    }, 2000);
}

/**
 * Handles game crash (balloon burst).
 * Triggers visual effects and resets game state.
 */
function crash() {
    if (state.gameState !== GAME_STATE.RUNNING) return;
    
    state.gameState = GAME_STATE.CRASHED;
    state.active = false;
    
    // UI Feedback: Disable controls
    el.cashoutBtn.disabled = true;
    el.cashoutBtn.style.opacity = '0.5';
    el.cashoutBtn.style.pointerEvents = 'none';
    el.valve.style.pointerEvents = 'none';
    el.valve.style.opacity = '0.5';
    
    showResult(false, state.currentBet);
    playSound('blast', state);
    triggerScreenShake();
    
    // Visual "stretch" before burst
    state.pulse = 15;
    renderBalloon();
    
    setTimeout(() => {
        burstBalloon();
        addToHistory(state.multiplier, false);
        setTimeout(resetToIdle, 1500);
    }, 50);
}

/**
 * Resets the game to its initial idle state.
 * Re-enables UI and prepares for next round.
 */
function resetToIdle() {
    state.gameState = GAME_STATE.IDLE;
    el.bettingUI.style.display = 'block';
    el.activeUI.style.display = 'none';
    
    // Re-enable interactive elements
    el.cashoutBtn.disabled = false;
    el.cashoutBtn.style.opacity = '1';
    el.cashoutBtn.style.pointerEvents = 'auto';
    el.valve.style.pointerEvents = 'auto';
    el.valve.style.opacity = '1';
    
    el.multiplierValue.textContent = "1.00x";
    el.multiplierValue.style.color = 'white';
    
    // Reset physics and state variables
    state.volume = 0;
    state.pressure = 0;
    state.multiplier = 1.0;
    state.currentY = CONFIG.START_Y;
    state.wobble = 0;
    state.velocity = 0;
    
    el.group.style.display = 'block';
    el.group.setAttribute('opacity', '1');
    el.particles.innerHTML = '';
    
    renderBalloon();

    // Handle Auto Bet automation
    if (el.autoBetToggle.checked) {
        setTimeout(() => {
            if (state.gameState === GAME_STATE.IDLE) {
                placeBet();
            }
        }, 1000);
    }
}

/**
 * Displays the round result toast notification.
 */
function showResult(isWin, amount) {
    el.resultToast.classList.add('active');
    if (isWin) {
        el.resultToast.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 20px rgba(16, 185, 129, 0.3)';
        el.toastTitle.textContent = "WINNER!";
        el.toastTitle.className = "toast-title win";
        el.toastAmount.textContent = `+$${amount.toFixed(2)}`;
        el.toastAmount.className = "toast-amount win";
        el.toastAmount.style.display = "block";
    } else {
        el.resultToast.style.boxShadow = '0 20px 40px rgba(0, 0, 0, 0.6), 0 0 20px rgba(244, 63, 94, 0.3)';
        el.toastTitle.textContent = "Better luck next time";
        el.toastTitle.className = "toast-title loss";
        el.toastAmount.style.display = "none";
    }

    setTimeout(() => {
        el.resultToast.classList.remove('active');
    }, 3000);
}

/**
 * Triggers a screen shake effect for high-impact events.
 */
function triggerScreenShake() {
    el.container.classList.add('screen-shake');
    setTimeout(() => el.container.classList.remove('screen-shake'), 500);
}

/**
 * Visual burst effect for the balloon.
 */
function burstBalloon() {
    el.group.style.display = 'none';
    // Position tube in a "limp" state
    el.tube.setAttribute('d', `M ${CONFIG.TANK_NOZZLE.x},${CONFIG.TANK_NOZZLE.y} Q ${CONFIG.TANK_NOZZLE.x + 100},${CONFIG.TANK_NOZZLE.y} ${CONFIG.TANK_NOZZLE.x + 150},${CONFIG.TANK_NOZZLE.y + 100}`);
    state.shards = createShards(el.particles, el.stop2, state);
}

/**
 * Main Rendering Engine for the Balloon
 * Updates SVG attributes based on current physics and game state.
 */
function renderBalloon() {
    const breathing = Math.sin(state.breathingPhase) * (2 + state.volume * 0.02);
    let r = CONFIG.BASE_RADIUS + state.volume + state.pulse + breathing;
    
    const stretch = state.pulse * 0.2 + (state.velocity * 0.1);
    let pathStr = drawBalloonPath(r, state.wobble + stretch);
    el.body.setAttribute('d', pathStr);

    el.knot.setAttribute('transform', `translate(0, ${r * 1.4})`);
    el.knot.setAttribute('d', 'M -8,0 L 8,0 L 12,14 L -12,14 Z');
    
    el.string.setAttribute('d', `M 0,${r * 1.4 + 10} L 0,${r * 1.4 + 100}`);

    if (el.reflection) {
        el.reflection.setAttribute('rx', r * 0.4);
        el.reflection.setAttribute('ry', r * 0.6);
        el.reflection.setAttribute('cx', -r * 0.3);
        el.reflection.setAttribute('cy', -r * 0.4);
    }

    let knotY = state.currentY + (r * 1.4) + 10;
    let cY = (CONFIG.TANK_NOZZLE.y + knotY) / 2;
    
    if (state.gameState === GAME_STATE.CASHED_OUT) {
        el.tube.setAttribute('opacity', '0');
        el.string.setAttribute('opacity', '1');
    } else {
        el.tube.setAttribute('opacity', '1');
        el.string.setAttribute('opacity', '0');
        const controlX = (CONFIG.TANK_NOZZLE.x + CONFIG.START_X) / 2;
        const controlY = CONFIG.TANK_NOZZLE.y;
        el.tube.setAttribute('d', `M ${CONFIG.TANK_NOZZLE.x},${CONFIG.TANK_NOZZLE.y} Q ${controlX},${controlY} ${CONFIG.START_X},${knotY}`);
    }

    // Dynamic color shifting based on multiplier tension
    if (state.gameState === GAME_STATE.RUNNING) {
        let color;
        if (state.multiplier < 1.5) {
            color = { s1: '#22c55e', s2: '#16a34a' };
            el.multiplierValue.style.color = 'white';
        } else if (state.multiplier < 2.5) {
            color = { s1: '#f59e0b', s2: '#d97706' };
            el.multiplierValue.style.color = '#f59e0b';
        } else {
            color = { s1: '#ef4444', s2: '#dc2626' };
            el.multiplierValue.style.color = '#ef4444';
        }
        
        el.stop1.setAttribute('stop-color', color.s1);
        el.stop2.setAttribute('stop-color', color.s2);
        el.knot.setAttribute('fill', color.s2);
        el.multiplierValue.textContent = state.multiplier.toFixed(2) + "x";

        // Update pressure gauge
        const angle = -135 + Math.min(270, (state.multiplier - 1) * 40);
        el.gaugeNeedle.setAttribute('transform', `rotate(${angle}, 0, 0)`);
    }

    // Apply instability shake
    let instability = state.gameState === GAME_STATE.RUNNING ? Math.min(10, Math.max(0, (state.multiplier - 1.5) * 1.2)) : 0;
    let shakeX = (Math.random() - 0.5) * instability;
    let shakeY = (Math.random() - 0.5) * instability;
    el.group.setAttribute('transform', `translate(${CONFIG.START_X + shakeX}, ${state.currentY + shakeY})`);
}

/**
 * Visual feedback for gas flow into the balloon.
 */
function spawnGasParticles() {
    el.tube.style.strokeDasharray = "5, 15";
    el.tube.style.strokeDashoffset = "0";
    el.tube.style.animation = "gasFlow 0.2s linear forwards";
    
    if(!document.getElementById('gas-anim')) {
        const style = document.createElement('style');
        style.id = 'gas-anim';
        style.innerHTML = `@keyframes gasFlow { to { stroke-dashoffset: -20; } }`;
        document.head.appendChild(style);
    }

    setTimeout(() => {
        el.tube.style.strokeDasharray = "none";
        el.tube.style.animation = "none";
    }, 200);
}

/**
 * Core Game Logic Update Loop
 * Handles physics, growth, and automation checks.
 */
function updateGame(dt) {
    // Handle manual pumping
    if (state.isPumping && state.gameState === GAME_STATE.RUNNING) {
        const now = Date.now();
        if (now - state.lastPumpTime > 50) {
            const pumpStrength = 3.8 + (state.volume * 0.012); 
            state.volume += pumpStrength; 
            state.velocity += 15 + (state.volume * 0.05); 
            state.pulse = 10;
            state.lastPumpTime = now;
            spawnGasParticles();
        }
    }

    state.pulse *= 0.88;
    state.breathingPhase += 0.045 + (state.volume * 0.00015);

    if (state.gameState === GAME_STATE.RUNNING) {
        // Natural growth over time
        const naturalGrowth = Math.max(0.08, 0.3 - (state.volume * 0.0006));
        state.volume += naturalGrowth; 
        
        // Multiplier calculation (exponential curve)
        state.multiplier = 1.0 + Math.pow(state.volume / 22, 1.4);
        
        const liveProfit = state.currentBet * state.multiplier;
        el.liveCashoutAmount.textContent = `$${liveProfit.toFixed(2)}`;
        
        // Automation: Auto Cashout
        const autoVal = parseFloat(el.autoCashout.value);
        const isAutoCashoutEnabled = el.autoCashoutToggle.checked;
        if (isAutoCashoutEnabled && !state.isAutoCashoutCancelled && !isNaN(autoVal) && state.multiplier >= autoVal) {
            cashOut();
            return;
        }

        // Check for crash
        if (state.multiplier >= state.crashPoint) {
            crash();
            return;
        }
    }

    // Physics: Spring-based wobble and buoyancy
    const stiffness = 0.14 + (state.volume * 0.0003);
    const damping = 0.86;
    
    let springForce = -state.wobble * stiffness; 
    state.velocity = state.velocity * damping + springForce;
    state.wobble += state.velocity;
    
    if (Math.abs(state.wobble) < 0.01) state.wobble = 0;

    if (state.gameState === GAME_STATE.CASHED_OUT) {
        state.currentY -= 6;
        const currentOpacity = parseFloat(el.group.getAttribute('opacity') || '1');
        el.group.setAttribute('opacity', Math.max(0, currentOpacity - 0.025).toString());
    } else {
        let floatOffset = state.volume * 1.3 + (state.pulse * 0.6);
        state.currentY = CONFIG.START_Y - floatOffset;
        el.group.setAttribute('opacity', '1');
    }

    renderBalloon();
}

/**
 * Main Animation Loop
 */
function loop(time) {
    const dt = 16;
    updateGame(dt);
    if (state.gameState === GAME_STATE.CRASHED || state.gameState === GAME_STATE.CASHED_OUT) {
        updateShards(state.shards);
    }
    requestAnimationFrame(loop);
}

/**
 * Application Entry Point
 * Initializes listeners and starts the loading process.
 */
function init() {
    updateBalanceDisplay();
    
    // Event Listeners
    el.actionBtn.addEventListener('click', handleAction);
    el.cashoutBtn.addEventListener('click', cashOut);
    
    el.cancelAutoBtn.addEventListener('click', () => {
        state.isAutoCashoutCancelled = true;
        el.cancelAutoBtn.style.display = 'none';
    });
    
    // Pump Interaction (Mouse & Touch)
    const startPump = (e) => {
        if (e.type === 'touchstart') e.preventDefault();
        if (state.gameState !== GAME_STATE.RUNNING) return;
        playSound('click', state);
        state.isPumping = true;
        el.valve.classList.add('pressed');
    };
    
    const stopPump = () => {
        state.isPumping = false;
        el.valve.classList.remove('pressed');
    };

    el.valve.addEventListener('mousedown', startPump);
    el.valve.addEventListener('touchstart', startPump);
    window.addEventListener('mouseup', stopPump);
    window.addEventListener('touchend', stopPump);

    // Quick Bet Buttons
    document.querySelectorAll('.btn-small').forEach(btn => {
        btn.addEventListener('click', () => {
            if (state.gameState !== GAME_STATE.IDLE) return;
            playSound('click', state);
            const action = btn.dataset.action;
            let current = parseFloat(el.betInput.value);
            switch(action) {
                case 'min': current = CONFIG.MIN_BET; break;
                case 'half': current = Math.max(CONFIG.MIN_BET, current / 2); break;
                case 'double': current = Math.min(state.balance, CONFIG.MAX_BET, current * 2); break;
                case 'max': current = Math.min(state.balance, CONFIG.MAX_BET); break;
            }
            el.betInput.value = current.toFixed(2);
        });
    });

    // Settings & UI Toggles
    el.soundToggle.addEventListener('click', () => {
        state.isMuted = !state.isMuted;
        el.soundToggle.innerHTML = state.isMuted ? 
            '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2V15H6L11 19V5Z"></path><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>' :
            '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
    });

    el.helpToggle.addEventListener('click', () => el.helpOverlay.classList.add('active'));
    el.closeHelp.addEventListener('click', () => el.helpOverlay.classList.remove('active'));

    el.resetBalanceBtn.addEventListener('click', () => {
        if (state.gameState !== GAME_STATE.IDLE) return;
        if (confirm("Reset balance to $1,000.00?")) {
            state.balance = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));
            updateBalanceDisplay();
        }
    });

    /**
     * Splash Screen & Asset Preloading
     */
    async function startLoading() {
        const startTime = Date.now();
        el.loadingBar.style.width = '10%';
        try {
            await loadAssets((progress) => {
                el.loadingBar.style.width = `${Math.max(10, progress)}%`;
            });
            
            const elapsed = Date.now() - startTime;
            const minDuration = 1500;
            if (elapsed < minDuration) {
                await new Promise(r => setTimeout(r, minDuration - elapsed));
            }
            
            el.loadingText.textContent = "Ready to Play";
            el.loadingText.style.animation = "none";
            el.loadingText.style.opacity = "1";
            el.startPrompt.style.display = "block";
            
            el.startPrompt.addEventListener('click', () => {
                el.splash.classList.add('hidden');
                playSound('click', state);
            }, { once: true });
        } catch (error) {
            console.error("Asset loading failed:", error);
            el.loadingText.textContent = "Error loading assets";
            el.startPrompt.style.display = "block";
            el.startPrompt.textContent = "Continue Anyway";
            el.startPrompt.addEventListener('click', () => el.splash.classList.add('hidden'), { once: true });
        }
    }

    startLoading();
    renderBalloon();
    requestAnimationFrame(loop);
}

init();
