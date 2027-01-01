/**
 * Global Constants
 * Configuration values for game balance, timing, and physics.
 */

// Betting Limits
export const MIN_BET = 10;
export const MAX_BET = 10000;

// Game Timing
export const COUNTDOWN_DURATION = 6.0; // Seconds between rounds

// Physics and Math
export const K_RATE = 0.1; // Growth rate for the exponential multiplier
export const ROCKET_ROTATION_SPEED = 45; // Degrees per second for the rocket orbit

// User Identity
export const USER_MASKED_NAME = '********59';

// Game Status Enums
export const GameState = {
  WAITING: 'WAITING',
  FLYING: 'FLYING',
  FLEW_AWAY: 'FLEW_AWAY'
};
