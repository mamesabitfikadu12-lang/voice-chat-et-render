/**
 * Utility Functions and RNG System
 * Contains mathematical formulas, random number generation, and formatting helpers.
 * Target RTP: 95% (House Edge: 5%)
 */

import { K_RATE } from './constants.js';

/**
 * Professional PRNG and RTP Algorithm
 * Inspired by industry standards for provably fair crash games.
 */
export class CrashRNG {
  constructor(rtp = 0.95) {
    this.rtp = rtp;
    this.houseEdge = 1 - rtp;
  }

  /**
   * Generates a crash point using a cryptographically secure random value.
   * Formula: multiplier = (1 - houseEdge) / (1 - randomValue)
   * @returns {number} The generated crash point multiplier
   */
  generateCrashPoint() {
    const array = new Uint32Array(1);
    window.crypto.getRandomValues(array);
    const randomValue = array[0] / (0xffffffff + 1);
    
    // Apply the crash formula with house edge
    const multiplier = (1 - this.houseEdge) / (1 - randomValue);
    
    // Clamp between 1.00 and 1000.00
    const finalMultiplier = Math.max(1.00, Number(multiplier.toFixed(2)));
    return Math.min(finalMultiplier, 1000.00);
  }
}

// Singleton instance with 95% RTP
export const rng = new CrashRNG(0.95);

/**
 * Top-level function for generating a crash point.
 */
export function generateCrashPoint() {
  return rng.generateCrashPoint();
}

/**
 * Formats a number as a currency string.
 */
export function formatCurrency(amount) {
  return amount.toFixed(2);
}

/**
 * Generates a unique ID for notifications and popups.
 */
export function generateId() {
  return Math.random().toString(36).substring(2, 11);
}

/**
 * Generates a masked bot name (e.g., user****123).
 */
export function generateBotName() {
  const prefix = 'user****';
  const suffix = Math.floor(Math.random() * 900 + 100).toString();
  return `🪙 ${prefix}${suffix}`;
}

/**
 * Calculates the current multiplier based on elapsed time.
 * Uses an exponential growth formula: e^(k*t)
 */
export function getMultiplierAtTime(t) {
  return Math.exp(K_RATE * t);
}

/**
 * Returns the CSS class for a history item based on its value.
 */
export function getHistoryColor(value) {
  if (value >= 100) return 'history-yellow';
  if (value >= 50) return 'history-orange';
  if (value >= 10) return 'history-pink';
  if (value >= 5) return 'history-emerald';
  if (value >= 2) return 'history-blue';
  if (value >= 1.5) return 'history-purple';
  return 'history-red';
}
