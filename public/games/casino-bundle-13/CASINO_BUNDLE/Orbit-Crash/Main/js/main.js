/**
 * Main Application Entry Point
 * Orchestrates game initialization, event listeners, and the core game loop.
 */

import { state } from './state.js';
import { 
  elements, 
  initDOMElements, 
  updateBalanceDisplay, 
  updateHistoryDisplay, 
  updateGameStateUI, 
  updatePanelButton, 
  updateCheckboxIndicator, 
  switchTab, 
  updateMyBetsTable,
  updateCurrentBetsTable
} from './ui.js';
import { initAudio, toggleMute, playSFX, updateMuteUI } from './audio.js';
import { GameState, MIN_BET, MAX_BET, ROCKET_ROTATION_SPEED, COUNTDOWN_DURATION } from './constants.js';
import { getMultiplierAtTime, getHistoryColor, generateCrashPoint } from './utils.js';
import { launch, flewAway, checkAutoCashout, startBotGeneration, startRound, addSystemNotification, addCashoutPopup } from './game.js';

// Flag to ensure autoplay is only processed once per waiting period
let autoplayHandled = false;

/**
 * Checks and processes autoplay bets for both panels.
 */
function checkAutoplay() {
  if (state.gameState === GameState.WAITING) {
    if (autoplayHandled) return;
    autoplayHandled = true;
    
    let balanceDeduction = 0;
    let changed = false;
    
    Object.keys(state.panels).forEach(id => {
      const p = state.panels[id];
      if (p.isAutoplayEnabled && p.currentBet === null) {
        if (state.balance >= p.betAmount) {
          p.currentBet = p.betAmount;
          balanceDeduction += p.betAmount;
          changed = true;
        }
      }
    });
    
    if (changed) {
      state.balance -= balanceDeduction;
      updateBalanceDisplay();
      addSystemNotification('BET_ACCEPT', balanceDeduction);
      updateCurrentBetsTable();
    }
  } else {
    autoplayHandled = false;
  }
}

/**
 * Handles changes to the bet amount input.
 */
function handleBetChange(panelId, amount) {
  playSFX('click');
  const newAmount = Math.min(MAX_BET, Math.max(0, amount));
  state.panels[panelId].betAmount = newAmount;
  const input = panelId === 1 ? elements.panel1.betAmount : elements.panel2.betAmount;
  if (input) input.value = newAmount;
}

/**
 * Handles changes to the auto-cashout multiplier input.
 */
function handleAutoCashoutChange(panelId, value) {
  playSFX('click');
  const newValue = Math.max(1.01, value);
  state.panels[panelId].autoCashout = newValue;
  const input = panelId === 1 ? elements.panel1.autocashoutValue : elements.panel2.autocashoutValue;
  if (input) input.value = newValue.toFixed(2);
}

/**
 * Main click handler for the BET/CASHOUT button.
 */
function handleBetClick(panelId) {
  const p = state.panels[panelId];
  
  if (state.gameState === GameState.WAITING) {
    // Prevent betting in the last second of countdown
    if (state.countdown <= 1) return;
    
    if (p.currentBet !== null) {
      // Cancel active bet
      const amount = p.currentBet;
      state.balance += amount;
      p.currentBet = null;
      updateBalanceDisplay();
      addSystemNotification('BET_CANCEL', amount);
      playSFX('click');
    } else if (p.betAmount >= MIN_BET && state.balance >= p.betAmount) {
      // Place new bet
      state.balance -= p.betAmount;
      p.currentBet = p.betAmount;
      updateBalanceDisplay();
      addSystemNotification('BET_ACCEPT', p.betAmount);
      playSFX('click');
    }
  } else if (state.gameState === GameState.FLYING) {
    if (p.currentBet !== null && !p.hasCashedOut) {
      // Manual Cashout
      const win = p.currentBet * state.multiplier;
      state.balance += win;
      p.hasCashedOut = true;
      p.winAmount = win;
      updateBalanceDisplay();
      addSystemNotification('CASH_OUT', win, state.multiplier);
      playSFX('cashout');
      
      const historyItem = { 
        id: Math.random().toString(36).substring(2, 11), 
        user: '********59', 
        stake: p.currentBet, 
        multiplier: state.multiplier, 
        win: win, 
        time: new Date() 
      };
      state.myBets = [historyItem, ...state.myBets].slice(0, 50);
      updateMyBetsTable();
      addCashoutPopup('********59', state.multiplier, win);
    } else if (p.nextRoundBet !== null) {
      // Cancel bet for next round
      const amount = p.nextRoundBet;
      state.balance += amount;
      p.nextRoundBet = null;
      updateBalanceDisplay();
      addSystemNotification('BET_CANCEL', amount);
      playSFX('click');
    } else if (state.balance >= p.betAmount && !p.hasCashedOut && p.currentBet === null) {
      // Place bet for next round
      state.balance -= p.betAmount;
      p.nextRoundBet = p.betAmount;
      updateBalanceDisplay();
      addSystemNotification('BET_ACCEPT', p.betAmount);
      playSFX('click');
    }
  }
  
  updatePanelButton(1, elements.panel1);
  updatePanelButton(2, elements.panel2);
  updateCurrentBetsTable();
}

/**
 * Core Game Loop
 * Runs at 60fps using requestAnimationFrame.
 */
function gameLoop() {
  if (state.gameStateRef === GameState.WAITING) {
    // Handle countdown logic
    const remaining = Math.max(0, (state.countdownEndTime - Date.now()) / 1000);
    state.countdown = remaining;
    
    if (elements.countdownDisplay) elements.countdownDisplay.textContent = `${remaining.toFixed(1)}s`;
    if (elements.progressBar) elements.progressBar.style.setProperty('--progress', `${(remaining / COUNTDOWN_DURATION) * 100}%`);
    
    if (remaining === 0) launch(elements);
    if (Math.random() > 0.95) startBotGeneration();
    
  } else if (state.gameStateRef === GameState.FLYING) {
    // Handle flight logic
    const elapsed = (Date.now() - state.startTime) / 1000;
    const currentMult = getMultiplierAtTime(elapsed);
    
    if (currentMult >= state.crashPoint) {
      flewAway(state.crashPoint, elements);
    } else {
      state.multiplier = currentMult;
      state.multiplierRef = currentMult;
      
      if (elements.multiplierDisplay) elements.multiplierDisplay.textContent = `x${currentMult.toFixed(2)}`;
      
      if (elements.rocketOrbit) {
        const rotation = elapsed * ROCKET_ROTATION_SPEED;
        elements.rocketOrbit.setAttribute('transform', `rotate(${rotation})`);
      }
      
      checkAutoCashout(elements);
    }
  }
  
  // Continuous UI updates
  updatePanelButton(1, elements.panel1);
  updatePanelButton(2, elements.panel2);
  updateGameStateUI();
  
  requestAnimationFrame(gameLoop);
}

/**
 * Sets up listeners for a specific betting panel.
 */
function setupPanelListeners(panelId, panelEl) {
  if (panelEl.autoplayCheck) {
    panelEl.autoplayCheck.addEventListener('change', (e) => {
      state.panels[panelId].isAutoplayEnabled = e.target.checked;
      updateCheckboxIndicator(panelEl.autoplayIndicator, e.target.checked);
      playSFX('click');
    });
  }
  if (panelEl.autocashoutCheck) {
    panelEl.autocashoutCheck.addEventListener('change', (e) => {
      state.panels[panelId].isAutoCashoutEnabled = e.target.checked;
      updateCheckboxIndicator(panelEl.autocashoutIndicator, e.target.checked);
      playSFX('click');
    });
  }
  if (panelEl.autocashoutValue) {
    panelEl.autocashoutValue.addEventListener('change', (e) => handleAutoCashoutChange(panelId, parseFloat(e.target.value) || 1.01));
  }
  if (panelEl.betAmount) {
    panelEl.betAmount.addEventListener('change', (e) => handleBetChange(panelId, parseInt(e.target.value) || 0));
  }
  if (panelEl.decrement) panelEl.decrement.addEventListener('click', () => handleBetChange(panelId, state.panels[panelId].betAmount - 10));
  if (panelEl.increment) panelEl.increment.addEventListener('click', () => handleBetChange(panelId, state.panels[panelId].betAmount + 10));
  if (panelEl.quickBets) {
    panelEl.quickBets.forEach(btn => {
      btn.addEventListener('click', () => handleBetChange(panelId, parseInt(btn.dataset.value) || 10));
    });
  }
  if (panelEl.actionBtn) panelEl.actionBtn.addEventListener('click', () => handleBetClick(panelId));
}

/**
 * Sets up global event listeners.
 */
function setupEventListeners() {
  // Balance Reset
  const resetBalance = () => { playSFX('click'); state.balance = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0)).0; updateBalanceDisplay(); };
  if (elements.resetBalanceMobile) elements.resetBalanceMobile.addEventListener('click', resetBalance);
  if (elements.resetBalanceDesktop) elements.resetBalanceDesktop.addEventListener('click', resetBalance);
  
  // Audio Toggle
  const toggleAudio = () => { playSFX('click'); toggleMute(elements); };
  if (elements.muteToggleMobile) elements.muteToggleMobile.addEventListener('click', toggleAudio);
  if (elements.muteToggleDesktop) elements.muteToggleDesktop.addEventListener('click', toggleAudio);
  
  // Help Modal
  const openModal = () => {
    playSFX('click');
    elements.howToPlayModal.classList.remove('hidden');
    gsap.fromTo(elements.howToPlayModal, { opacity: 0 }, { opacity: 1, duration: 0.3 });
  };
  const closeModal = () => {
    playSFX('click');
    elements.howToPlayModal.classList.add('hidden');
  };
  
  if (elements.helpToggleMobile) elements.helpToggleMobile.addEventListener('click', openModal);
  if (elements.helpToggleDesktop) elements.helpToggleDesktop.addEventListener('click', openModal);
  if (elements.closeModal) elements.closeModal.addEventListener('click', closeModal);
  if (elements.modalGotIt) elements.modalGotIt.addEventListener('click', closeModal);
  
  // Panel Setup
  setupPanelListeners(1, elements.panel1);
  setupPanelListeners(2, elements.panel2);
  
  // Tab Switching
  if (elements.tabCurrent) elements.tabCurrent.addEventListener('click', () => { playSFX('click'); switchTab('CURRENT'); });
  if (elements.tabMyBets) elements.tabMyBets.addEventListener('click', () => { playSFX('click'); switchTab('MY_BETS'); });
}

/**
 * Generates dummy history for initial load.
 */
function generateInitialHistory() {
  const history = [];
  for (let i = 0; i < 15; i++) {
    const val = generateCrashPoint();
    const color = getHistoryColor(val);
    history.push({ val: val.toFixed(2), color });
  }
  state.history = history;
  updateHistoryDisplay();
}

/**
 * Initializes the game application.
 */
async function initGame() {
  // 1. Initialize Systems
  initDOMElements();
  initAudio();
  updateMuteUI(elements);
  generateInitialHistory();
  updateBalanceDisplay();
  setupEventListeners();
  
  try {
    // 2. Wait for assets and fonts
    if ('fonts' in document) await document.fonts.ready;
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // 3. Hide loading screen
    if (elements.loadingOverlay) {
      gsap.to(elements.loadingOverlay, { 
        opacity: 0, 
        duration: 0.5, 
        onComplete: () => elements.loadingOverlay.classList.add('hidden') 
      });
    }
    
    state.isAssetsLoaded = true;
    
    // 4. Start loops
    gameLoop();
    startRound(elements);
    
    // Background tasks
    setInterval(() => { if (state.gameState === GameState.WAITING) startBotGeneration(); }, 400);
    setInterval(checkAutoplay, 100);
    
  } catch (e) {
    console.error('Initialization failed:', e);
    if (elements.loadingOverlay) elements.loadingOverlay.classList.add('hidden');
    gameLoop();
    startRound(elements);
  }
}

// Start the application when DOM is ready
document.addEventListener('DOMContentLoaded', initGame);
