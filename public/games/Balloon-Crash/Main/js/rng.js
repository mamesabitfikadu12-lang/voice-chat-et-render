import { CONFIG } from './constants.js';

/**
 * Generates a random crash point for the current round.
 * Uses a standard crash game formula based on the configured RTP (Return to Player).
 * 
 * Formula: crashPoint = max(1.0, (RTP / (1 - random)))
 * This ensures a long-tail distribution where higher multipliers are rarer.
 * 
 * @returns {number} The crash multiplier (e.g., 1.54)
 */
export function generateCrashPoint() {
    const r = Math.random();
    
    // Calculate the crash point based on the inverse of the random value
    // This creates the characteristic "crash" distribution
    const crash = Math.max(1.0, (CONFIG.RTP / (1 - r)));
    
    // Floor to 2 decimal places for consistent display and calculation
    return Math.floor(crash * 100) / 100;
}
