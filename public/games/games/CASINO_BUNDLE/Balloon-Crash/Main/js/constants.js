/**
 * Game Configuration Constants
 * Defines the core parameters for game balance, physics, and layout.
 */
export const CONFIG = {
    // Return to Player (RTP) - Used in RNG calculations
    RTP: 0.95,
    
    // Balloon Physics
    BASE_RADIUS: 15,
    MAX_VOLUME: 250,
    GROWTH_RATE: 0.05,
    
    // SVG Layout Coordinates
    START_X: 400,
    START_Y: 350,
    TANK_NOZZLE: { x: 170, y: 550 },
    
    // Betting Limits
    INITIAL_BALANCE: 1000,
    MIN_BET: 10,
    MAX_BET: 1000,
};

/**
 * Game State Enumeration
 * Defines the possible states of the game loop.
 */
export const GAME_STATE = {
    IDLE: 'IDLE',
    BET_PLACED: 'BET_PLACED',
    RUNNING: 'RUNNING',
    CASHED_OUT: 'CASHED_OUT',
    CRASHED: 'CRASHED'
};
