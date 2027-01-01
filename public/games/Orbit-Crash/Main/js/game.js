/**
 * Core Game Logic
 * Handles round states, rocket animations, and betting outcomes.
 */

import { state } from './state.js';
import { GameState, COUNTDOWN_DURATION, USER_MASKED_NAME } from './constants.js';
import { generateCrashPoint, getMultiplierAtTime, generateId, generateBotName } from './utils.js';
import { 
  updateGameStateUI, 
  updatePanelButton, 
  addToHistory, 
  updateMyBetsTable, 
  updateCurrentBetsTable, 
  renderCashoutPopups,
  renderSystemNotifications,
  updateBalanceDisplay
} from './ui.js';
import { playSFX } from './audio.js';

/**
 * Resets the game state for a new round.
 * Handles rocket reset and bet transitions.
 */
export function startRound(elements) {
  state.gameState = GameState.WAITING;
  state.gameStateRef = GameState.WAITING;
  state.countdown = COUNTDOWN_DURATION;
  state.countdownEndTime = Date.now() + COUNTDOWN_DURATION * 1000;
  state.multiplier = 1.0;
  state.multiplierRef = 1.0;
  
  // Reset Rocket Visuals
  if (elements.rocketOrbit) {
    gsap.killTweensOf(elements.rocketOrbit);
    elements.rocketOrbit.setAttribute('transform', 'rotate(0)');
    elements.rocketOrbit.classList.remove('hidden');
  }
  if (elements.rocketAssembly) {
    gsap.killTweensOf(elements.rocketAssembly);
    elements.rocketAssembly.setAttribute('transform', 'translate(400, 100) scale(1.8)');
    elements.rocketAssembly.classList.remove('hidden');
  }
  if (elements.rocketFlames) elements.rocketFlames.classList.add('hidden');
  if (elements.rocketBodyGroup) {
    elements.rocketBodyGroup.classList.remove('hidden');
    elements.rocketBodyGroup.classList.remove('animate-shake');
    gsap.killTweensOf(elements.rocketBodyGroup);
    elements.rocketBodyGroup.setAttribute('transform', 'translate(0, 0)');
  }
  
  // Clear transient UI states
  state.cashoutPopups = [];
  state.botBets = [];
  
  // Transition bets from "next round" to "current round"
  Object.keys(state.panels).forEach(id => {
    const p = state.panels[id];
    if (p.nextRoundBet !== null) {
      p.currentBet = p.nextRoundBet;
      p.nextRoundBet = null;
    } else {
      p.currentBet = null;
    }
    p.hasCashedOut = false;
    p.winAmount = null;
  });
  
  // Update UI
  updateGameStateUI();
  renderCashoutPopups();
  updateCurrentBetsTable();
  updatePanelButton(1, elements.panel1);
  updatePanelButton(2, elements.panel2);
}

/**
 * Launches the rocket and starts the multiplier flight.
 */
export function launch(elements) {
  state.gameState = GameState.FLYING;
  state.gameStateRef = GameState.FLYING;
  state.startTime = Date.now();
  state.crashPoint = generateCrashPoint();
  if (elements.rocketFlames) elements.rocketFlames.classList.remove('hidden');
}

/**
 * Handles the "Crash" or "Flew Away" event.
 * Triggers animations and calculates losses.
 */
export function flewAway(finalMult, elements) {
  if (state.gameStateRef === GameState.FLEW_AWAY) return;
  state.gameState = GameState.FLEW_AWAY;
  state.gameStateRef = GameState.FLEW_AWAY;
  state.multiplier = finalMult;
  state.multiplierRef = finalMult;
  
  playSFX('crash');
  addToHistory(finalMult);
  
  if (elements.rocketFlames) elements.rocketFlames.classList.remove('hidden');
  
  // Escape Animation
  if (elements.rocketAssembly) {
    gsap.killTweensOf(elements.rocketAssembly);
    elements.rocketAssembly.classList.remove('hidden');
    
    gsap.to(elements.rocketAssembly, {
      attr: { transform: 'translate(2500, -100) scale(0.1)' },
      duration: 1.5,
      ease: 'none',
      onComplete: () => {
        if (elements.rocketAssembly) elements.rocketAssembly.classList.add('hidden');
        if (elements.rocketFlames) elements.rocketFlames.classList.add('hidden');
        // Start next round after a short pause
        setTimeout(() => startRound(elements), 1000);
      }
    });
  }
  
  // Calculate losses and notify
  let totalLost = 0;
  const newHistoryItems = [];
  Object.keys(state.panels).forEach(id => {
    const p = state.panels[id];
    if (p.currentBet && !p.hasCashedOut) {
      totalLost += p.currentBet;
      newHistoryItems.push({
        id: generateId(),
        user: USER_MASKED_NAME,
        stake: p.currentBet,
        multiplier: null,
        win: 0,
        time: new Date()
      });
    }
  });
  
  if (totalLost > 0) {
    addSystemNotification('LOSE', totalLost);
    state.myBets = [...newHistoryItems, ...state.myBets].slice(0, 50);
    updateMyBetsTable();
  }
  
  updateGameStateUI();
  updatePanelButton(1, elements.panel1);
  updatePanelButton(2, elements.panel2);
}

/**
 * Adds a system notification (e.g., Bet Accepted, Cash Out).
 */
export function addSystemNotification(type, amount, multiplier = null) {
  const id = generateId();
  state.systemNotifications = [...state.systemNotifications, { id, type, amount, multiplier }];
  renderSystemNotifications();
  setTimeout(() => {
    state.systemNotifications = state.systemNotifications.filter(n => n.id !== id);
    renderSystemNotifications();
  }, 2000);
}

/**
 * Adds a cashout popup to the graph area.
 */
export function addCashoutPopup(name, multiplier, amount) {
  const id = generateId();
  state.cashoutPopups = [...state.cashoutPopups.slice(-6), { id, name, multiplier, amount }];
  renderCashoutPopups();
  setTimeout(() => {
    state.cashoutPopups = state.cashoutPopups.filter(p => p.id !== id);
    renderCashoutPopups();
  }, 2000);
}

/**
 * Checks for auto-cashout conditions for players and bots.
 */
export function checkAutoCashout(elements) {
  let totalWin = 0;
  let winMultiplier = 0;
  let autoCashedOut = false;
  const newHistoryItems = [];
  
  // Check Player Panels
  Object.keys(state.panels).forEach(id => {
    const p = state.panels[id];
    if (p.currentBet && !p.hasCashedOut && p.isAutoCashoutEnabled && state.multiplier >= p.autoCashout && state.multiplier < state.crashPoint) {
      const win = p.currentBet * p.autoCashout;
      p.hasCashedOut = true;
      p.winAmount = win;
      totalWin += win;
      winMultiplier = p.autoCashout;
      autoCashedOut = true;
      newHistoryItems.push({ id: generateId(), user: USER_MASKED_NAME, stake: p.currentBet, multiplier: p.autoCashout, win: win, time: new Date() });
      addCashoutPopup(USER_MASKED_NAME, p.autoCashout, win);
    }
  });
  
  if (autoCashedOut) {
    state.balance += totalWin;
    updateBalanceDisplay();
    state.myBets = [...newHistoryItems, ...state.myBets].slice(0, 50);
    updateMyBetsTable();
    addSystemNotification('CASH_OUT', totalWin, winMultiplier);
    playSFX('cashout');
    updatePanelButton(1, elements.panel1);
    updatePanelButton(2, elements.panel2);
    updateCurrentBetsTable();
  }
  
  // Check Bots
  let botChanged = false;
  state.botBets = state.botBets.map(bot => {
    if (!bot.hasCashedOut && state.multiplier >= bot.targetMultiplier && state.multiplier < state.crashPoint) {
      botChanged = true;
      return { ...bot, hasCashedOut: true, winAmount: bot.betAmount * bot.targetMultiplier };
    }
    return bot;
  });
  if (botChanged) updateCurrentBetsTable();
}

/**
 * Simulates bot bets during the waiting phase.
 */
export function startBotGeneration() {
  if (state.gameState === GameState.WAITING && Math.random() > 0.3) {
    const newBot = { 
      id: generateId(), 
      name: generateBotName(), 
      betAmount: Number((Math.random() * 200 + 10).toFixed(2)), 
      targetMultiplier: Number((1.1 + Math.random() * 4).toFixed(2)), 
      hasCashedOut: false, 
      winAmount: null 
    };
    state.botBets = [newBot, ...state.botBets].slice(0, 100);
    updateCurrentBetsTable();
  }
}
