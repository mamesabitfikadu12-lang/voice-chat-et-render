/**
 * UI Management System
 * Handles DOM element references, UI updates, and rendering of dynamic components.
 */

import { state } from './state.js';
import { formatCurrency, getHistoryColor } from './utils.js';
import { GameState, USER_MASKED_NAME, COUNTDOWN_DURATION } from './constants.js';

// Global object to store DOM references
export const elements = {};

/**
 * Initializes all DOM element references.
 * Called once during application startup.
 */
export function initDOMElements() {
  // Main Containers
  elements.loadingOverlay = document.getElementById('loading-overlay');
  elements.gameSvg = document.getElementById('game-svg');
  
  // Rocket SVG Groups
  elements.rocketOrbit = document.getElementById('rocket-orbit-group');
  elements.rocketAssembly = document.getElementById('rocket-assembly');
  elements.rocketFlames = document.getElementById('rocket-flames');
  elements.rocketBodyGroup = document.getElementById('rocket-body-group');
  
  // Displays & Indicators
  elements.historyContainer = document.getElementById('history-container');
  elements.mobileBalance = document.getElementById('mobile-balance');
  elements.desktopBalance = document.getElementById('desktop-balance');
  elements.waitingState = document.getElementById('waiting-state');
  elements.gameState = document.getElementById('game-state');
  elements.countdownDisplay = document.getElementById('countdown-display');
  elements.progressBar = document.getElementById('progress-bar');
  elements.multiplierDisplay = document.getElementById('multiplier-display');
  elements.multiplierContainer = document.getElementById('multiplier-container');
  elements.crashedText = document.getElementById('crashed-text');
  
  // Dynamic UI Containers
  elements.cashoutPopups = document.getElementById('cashout-popups');
  elements.systemNotifications = document.getElementById('system-notifications');
  
  // Header Actions
  elements.resetBalanceMobile = document.getElementById('reset-balance-mobile');
  elements.resetBalanceDesktop = document.getElementById('reset-balance-desktop');
  elements.muteToggleMobile = document.getElementById('mute-toggle-mobile');
  elements.muteToggleDesktop = document.getElementById('mute-toggle-desktop');
  elements.helpToggleMobile = document.getElementById('help-toggle-mobile');
  elements.helpToggleDesktop = document.getElementById('help-toggle-desktop');
  elements.muteIconMobile = document.getElementById('mute-icon-mobile');
  elements.muteIconDesktop = document.getElementById('mute-icon-desktop');
  
  // Betting Panel 1
  elements.panel1 = {
    autoplayCheck: document.getElementById('autoplay-1'),
    autoplayIndicator: document.getElementById('autoplay-1-indicator'),
    autocashoutCheck: document.getElementById('autocashout-1'),
    autocashoutIndicator: document.getElementById('autocashout-1-indicator'),
    autocashoutValue: document.getElementById('autocashout-value-1'),
    betAmount: document.getElementById('bet-amount-1'),
    decrement: document.getElementById('decrement-1'),
    increment: document.getElementById('increment-1'),
    quickBets: document.querySelectorAll('.quick-bet-1'),
    actionBtn: document.getElementById('action-btn-1'),
    actionSub: document.getElementById('action-sub-1')
  };
  
  // Betting Panel 2
  elements.panel2 = {
    autoplayCheck: document.getElementById('autoplay-2'),
    autoplayIndicator: document.getElementById('autoplay-2-indicator'),
    autocashoutCheck: document.getElementById('autocashout-2'),
    autocashoutIndicator: document.getElementById('autocashout-2-indicator'),
    autocashoutValue: document.getElementById('autocashout-value-2'),
    betAmount: document.getElementById('bet-amount-2'),
    decrement: document.getElementById('decrement-2'),
    increment: document.getElementById('increment-2'),
    quickBets: document.querySelectorAll('.quick-bet-2'),
    actionBtn: document.getElementById('action-btn-2'),
    actionSub: document.getElementById('action-sub-2')
  };
  
  // Tabs & Tables
  elements.tabCurrent = document.getElementById('tab-current');
  elements.tabMyBets = document.getElementById('tab-my-bets');
  elements.currentTab = document.getElementById('current-tab');
  elements.myBetsTab = document.getElementById('my-bets-tab');
  elements.currentBetsBody = document.getElementById('current-bets-body');
  elements.myBetsBody = document.getElementById('my-bets-body');
  elements.totalBets = document.getElementById('total-bets');
  
  // Modal
  elements.howToPlayModal = document.getElementById('how-to-play-modal');
  elements.closeModal = document.getElementById('close-modal');
  elements.modalGotIt = document.getElementById('modal-got-it');
}

/**
 * Updates the balance display in both mobile and desktop headers.
 */
export function updateBalanceDisplay() {
  const balanceText = `🪙 ${formatCurrency(state.balance)} BDT`;
  if (elements.mobileBalance) elements.mobileBalance.textContent = balanceText;
  if (elements.desktopBalance) elements.desktopBalance.textContent = balanceText;
}

/**
 * Renders the multiplier history bar at the top of the screen.
 */
export function updateHistoryDisplay() {
  if (!elements.historyContainer) return;
  elements.historyContainer.innerHTML = '';
  
  state.history.forEach((h, i) => {
    const item = document.createElement('div');
    item.className = `history-item ${h.color}`;
    item.textContent = `x${h.val}`;
    
    // Entrance animation for history items
    gsap.fromTo(item, 
      { x: -10, opacity: 0 }, 
      { x: 0, opacity: 1, duration: 0.4, ease: 'power2.out', delay: i * 0.05 }
    );
    
    elements.historyContainer.appendChild(item);
  });
}

/**
 * Adds a new value to the history and updates the display.
 */
export function addToHistory(value) {
  const color = getHistoryColor(value);
  state.history = [{ val: value.toFixed(2), color }, ...state.history].slice(0, 15);
  updateHistoryDisplay();
}

/**
 * Renders small cashout popups that appear in the graph area.
 */
export function renderCashoutPopups() {
  if (!elements.cashoutPopups) return;
  elements.cashoutPopups.innerHTML = '';
  
  state.cashoutPopups.forEach(popup => {
    const div = document.createElement('div');
    div.className = `cashout-popup ${popup.name === USER_MASKED_NAME ? 'user-cashout' : ''}`;
    div.innerHTML = `
      <span class="popup-user">${popup.name}</span>
      <div class="popup-info">
        <span class="popup-mult">x${popup.multiplier.toFixed(2)}</span>
        <span class="popup-amount">${popup.amount.toFixed(2)} BDT</span>
      </div>
    `;
    
    gsap.fromTo(div, { x: 50, opacity: 0 }, { x: 0, opacity: 1, duration: 0.5, ease: 'power2.out' });
    elements.cashoutPopups.appendChild(div);
  });
}

/**
 * Renders large system notifications (Win/Lose/Bet Accepted).
 */
export function renderSystemNotifications() {
  if (!elements.systemNotifications) return;
  elements.systemNotifications.innerHTML = '';
  
  state.systemNotifications.forEach(n => {
    const div = document.createElement('div');
    div.className = `system-notification ${n.type.toLowerCase()}`;
    
    let content = '';
    switch(n.type) {
      case 'CASH_OUT':
        content = `
          <span class="notif-title">WIN</span>
          <div class="notif-body">
            <span class="notif-mult">x${n.multiplier.toFixed(2)}</span>
            <span class="notif-amount">${n.amount.toFixed(2)} BDT</span>
          </div>`;
        break;
      case 'LOSE':
        content = `
          <span class="notif-title">LOSE</span>
          <span class="notif-amount-main">${n.amount.toFixed(2)} BDT</span>`;
        break;
      case 'BET_CANCEL':
        content = `
          <span class="notif-title">BET CANCELED</span>
          <span class="notif-amount-main">${n.amount.toFixed(2)} BDT</span>`;
        break;
      default:
        content = `
          <span class="notif-title">BET ACCEPTED</span>
          <span class="notif-amount-main">${n.amount.toFixed(2)} BDT</span>`;
    }
    
    div.innerHTML = content;
    gsap.fromTo(div, { scale: 0.5, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.3, ease: 'back.out(1.7)' });
    elements.systemNotifications.appendChild(div);
  });
}

/**
 * Updates the main game state UI (Multiplier, Countdown, Crashed text).
 */
export function updateGameStateUI() {
  const isWaiting = state.gameState === GameState.WAITING;
  
  elements.waitingState.classList.toggle('hidden', !isWaiting);
  elements.gameState.classList.toggle('hidden', isWaiting);
  
  if (elements.multiplierContainer) {
    elements.multiplierContainer.classList.toggle('hidden', isWaiting);
  }
  
  if (!isWaiting) {
    const multiplierEl = elements.multiplierDisplay;
    multiplierEl.textContent = `x${state.multiplier.toFixed(2)}`;
    
    if (state.gameState === GameState.FLEW_AWAY) {
      multiplierEl.className = 'multiplier-display flew-away';
      elements.crashedText.classList.remove('hidden');
    } else {
      multiplierEl.className = 'multiplier-display';
      if (state.multiplier >= 100) multiplierEl.classList.add('mult-100');
      else if (state.multiplier >= 10) multiplierEl.classList.add('mult-10');
      elements.crashedText.classList.add('hidden');
    }
  }
}

/**
 * Updates the state and appearance of a betting panel's action button.
 */
export function updatePanelButton(panelId, panelEl) {
  const p = state.panels[panelId];
  const isCashOut = state.gameState === GameState.FLYING && p.currentBet !== null && !p.hasCashedOut;
  const isCancel = (state.gameState === GameState.FLYING && p.nextRoundBet !== null) || (state.gameState === GameState.WAITING && p.currentBet !== null);
  const isCashedOut = state.gameState === GameState.FLYING && p.hasCashedOut && p.nextRoundBet === null;
  const isPlaceNextBet = state.gameState === GameState.FLYING && p.nextRoundBet === null && p.currentBet === null && state.balance >= p.betAmount;
  const isWaitingForNext = state.gameState === GameState.FLYING && p.currentBet !== null && p.hasCashedOut && p.nextRoundBet === null && state.balance < p.betAmount;
  const isDisabled = (state.gameState === GameState.WAITING && state.countdown <= 1) || isCashedOut;
  
  let btnClass = 'action-btn bet';
  let btnText = 'BET';
  let subText = '';
  
  if (isCashOut) { 
    btnClass = 'action-btn cashout'; 
    btnText = 'CASH OUT'; 
    subText = `🪙 ${(p.currentBet * state.multiplier).toFixed(2)} BDT`; 
  } else if (isCancel) { 
    btnClass = 'action-btn cancel'; 
    btnText = 'CANCEL'; 
    subText = p.nextRoundBet ? 'on the next round' : ''; 
  } else if (isCashedOut) {
    btnClass = 'action-btn bet disabled';
    btnText = 'CASHED OUT';
    subText = p.winAmount ? `🪙 ${p.winAmount.toFixed(2)} BDT` : '';
  } else if (isPlaceNextBet) { 
    btnClass = 'action-btn bet'; 
    btnText = 'BET'; 
    subText = 'on the next round'; 
  } else if (isWaitingForNext) {
    btnClass = 'action-btn bet disabled';
    btnText = 'BET';
    subText = 'waiting...';
  }
  
  panelEl.actionBtn.className = btnClass + (isDisabled ? ' disabled' : '');
  panelEl.actionBtn.querySelector('span:first-child').textContent = btnText;
  
  if (subText) {
    panelEl.actionSub.textContent = subText;
    panelEl.actionSub.classList.remove('hidden');
    panelEl.actionBtn.querySelector('span:first-child').classList.add('text-sm');
  } else {
    panelEl.actionSub.classList.add('hidden');
    panelEl.actionBtn.querySelector('span:first-child').classList.remove('text-sm');
  }
  panelEl.actionBtn.disabled = isDisabled;
}

/**
 * Updates the visual state of a custom checkbox indicator.
 */
export function updateCheckboxIndicator(indicator, checked) {
  if (!indicator) return;
  indicator.classList.toggle('checked', checked);
  const checkMark = indicator.querySelector('div');
  if (checkMark) checkMark.classList.toggle('hidden', !checked);
}

/**
 * Updates the "Current Round" bets table with player and bot data.
 */
export function updateCurrentBetsTable() {
  if (!elements.currentBetsBody) return;
  
  let html = '';
  let totalBetsCount = state.botBets.length;
  
  // Add Player Bets
  Object.keys(state.panels).forEach(panelId => {
    const p = state.panels[panelId];
    if (p.currentBet) {
      totalBetsCount++;
      const cashoutMult = p.hasCashedOut && p.winAmount && p.currentBet ? (p.winAmount / p.currentBet).toFixed(2) : null;
      html += `
        <tr class="user-bet-row">
          <td class="user-name">${USER_MASKED_NAME}</td>
          <td class="bet-amount">${p.betAmount.toFixed(2)} BDT</td>
          <td class="multiplier-cell">
            ${p.hasCashedOut ? `<span class="mult-badge">x${cashoutMult}</span>` : '-'}
          </td>
          <td class="win-amount">${p.hasCashedOut ? `🪙 ${p.winAmount.toFixed(2)} BDT` : '-'}</td>
        </tr>`;
    }
  });
  
  // Add Bot Bets
  state.botBets.forEach(bot => {
    html += `
      <tr class="bot-bet-row">
        <td class="bot-name">${bot.name}</td>
        <td class="bet-amount">${bot.betAmount.toFixed(2)} BDT</td>
        <td class="multiplier-cell">
          ${bot.hasCashedOut ? `<span class="mult-badge">x${bot.targetMultiplier.toFixed(2)}</span>` : '-'}
        </td>
        <td class="win-amount">${bot.hasCashedOut ? `🪙 ${bot.winAmount.toFixed(2)} BDT` : '-'}</td>
      </tr>`;
  });
  
  if (html === '') html = '<tr><td colspan="4" class="empty-table">No active bets</td></tr>';
  elements.currentBetsBody.innerHTML = html;
  if (elements.totalBets) elements.totalBets.textContent = `Total bets: ${totalBetsCount}`;
}

/**
 * Updates the "My Bets" table with the player's history.
 */
export function updateMyBetsTable() {
  if (!elements.myBetsBody) return;
  
  if (state.myBets.length === 0) {
    elements.myBetsBody.innerHTML = '<tr><td colspan="4" class="empty-table">No bets yet</td></tr>';
    return;
  }
  
  let html = '';
  state.myBets.forEach(bet => {
    const timeStr = bet.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    html += `
      <tr class="my-bet-row">
        <td class="bet-time">${timeStr}</td>
        <td class="bet-amount">${bet.stake.toFixed(2)} BDT</td>
        <td class="multiplier-cell">
          ${bet.multiplier ? `<span class="mult-badge">x${bet.multiplier.toFixed(2)}</span>` : '<span class="lose-text">LOSE</span>'}
        </td>
        <td class="win-amount ${bet.win && bet.win > 0 ? 'win' : ''}">${bet.win && bet.win > 0 ? `🪙 ${bet.win.toFixed(2)} BDT` : '-'}</td>
      </tr>`;
  });
  elements.myBetsBody.innerHTML = html;
}

/**
 * Switches between the "Current Round" and "My Bets" tabs.
 */
export function switchTab(tab) {
  state.activeTab = tab;
  elements.tabCurrent.className = `tab-btn ${tab === 'CURRENT' ? 'active' : ''}`;
  elements.tabMyBets.className = `tab-btn ${tab === 'MY_BETS' ? 'active' : ''}`;
  elements.currentTab.classList.toggle('hidden', tab !== 'CURRENT');
  elements.myBetsTab.classList.toggle('hidden', tab !== 'MY_BETS');
}
