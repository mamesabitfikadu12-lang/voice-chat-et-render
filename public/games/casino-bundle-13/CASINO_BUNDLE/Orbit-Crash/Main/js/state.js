/**
 * Global Application State
 * Centralized store for game status, user data, and UI state.
 */

import { GameState, COUNTDOWN_DURATION } from './constants.js';

export const state = {
  // Core Game State
  gameState: GameState.WAITING,
  gameStateRef: GameState.WAITING, // Reference for high-frequency loops
  multiplier: 1.0,
  multiplierRef: 1.0,
  countdown: COUNTDOWN_DURATION,
  crashPoint: 2.0,
  
  // User Data
  balance: ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0)).0,
  isMuted: true,
  isAssetsLoaded: false,
  
  // Timing
  countdownEndTime: Date.now() + COUNTDOWN_DURATION * 1000,
  startTime: 0,
  
  // Data Collections
  history: [],
  cashoutPopups: [],
  botBets: [],
  systemNotifications: [],
  myBets: [],
  
  // Betting Panel Configurations
  panels: {
    1: {
      betAmount: 10,
      autoCashout: 2.0,
      isAutoCashoutEnabled: false,
      isAutoplayEnabled: false,
      currentBet: null,
      nextRoundBet: null,
      hasCashedOut: false,
      winAmount: null
    },
    2: {
      betAmount: 10,
      autoCashout: 2.0,
      isAutoCashoutEnabled: false,
      isAutoplayEnabled: false,
      currentBet: null,
      nextRoundBet: null,
      hasCashedOut: false,
      winAmount: null
    }
  },
  
  // UI Navigation State
  activeTab: 'CURRENT'
};
