/**
 * @fileoverview Core game logic for Royal Steps Casino
 * @module GameCore
 */

/**
 * Enum for game states
 * @readonly
 * @enum {string}
 */
export const GameState = Object.freeze({
    IDLE: 'IDLE',
    PLAYING: 'PLAYING',
    JUMPING: 'JUMPING',
    CRASHED: 'CRASHED',
    CASHOUT: 'CASHOUT'
});

/**
 * Audio service for handling game sounds with Web Audio API
 * @class
 */
export class AudioService {
    /**
     * Create audio service
     * @constructor
     */
    constructor() {
        /** @private @type {AudioContext|null} */
        this.audioContext = null;
        
        /** @private @type {boolean} */
        this.audioInitialized = false;
        
        /** @private @type {boolean} */
        this.muted = false;
    }

    /**
     * Initialize audio context
     * @async
     * @returns {Promise<void>}
     */
    async init() {
        if (this.audioInitialized) return;
        
        try {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            if (this.audioContext.state === 'suspended') {
                await this.audioContext.resume();
            }
            
            this.audioInitialized = true;
        } catch (error) {
            console.warn('AudioContext failed:', error);
            this.audioContext = null;
        }
    }

    /**
     * Resume suspended audio context
     * @returns {void}
     */
    resumeAudio() {
        if (this.audioContext && this.audioContext.state === 'suspended') {
            this.audioContext.resume().catch(error => {
                console.warn('Failed to resume audio:', error);
            });
        }
    }

    /**
     * Play a tone with specified parameters
     * @param {number} frequency - Frequency in Hz
     * @param {OscillatorType} [type='sine'] - Oscillator type
     * @param {number} [duration=0.1] - Duration in seconds
     * @param {number} [volume=0.1] - Volume (0-1)
     * @returns {void}
     */
    playTone(frequency, type = 'sine', duration = 0.1, volume = 0.1) {
        if (this.muted || !this.audioContext) return;
        
        try {
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            const oscillator = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);
            
            gain.gain.setValueAtTime(0, this.audioContext.currentTime);
            gain.gain.linearRampToValueAtTime(volume, this.audioContext.currentTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);
            
            oscillator.connect(gain);
            gain.connect(this.audioContext.destination);
            
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + duration);
        } catch (error) {
            console.warn('Failed to play tone:', error);
        }
    }

    /**
     * Play jump sound effect
     * @returns {void}
     */
    playJump() {
        if (this.muted || !this.audioContext) return;
        
        try {
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            const oscillator = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();
            
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
            oscillator.frequency.exponentialRampToValueAtTime(600, this.audioContext.currentTime + 0.3);
            
            gain.gain.setValueAtTime(0, this.audioContext.currentTime);
            gain.gain.linearRampToValueAtTime(0.2, this.audioContext.currentTime + 0.05);
            gain.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.3);
            
            oscillator.connect(gain);
            gain.connect(this.audioContext.destination);
            
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + 0.3);
        } catch (error) {
            console.warn('Failed to play jump sound:', error);
        }
    }

    /**
     * Play landing sound effect
     * @returns {void}
     */
    playLand() {
        this.playTone(100, 'sine', 0.15, 0.3);
    }

    /**
     * Play win sound sequence
     * @returns {void}
     */
    playWin() {
        const frequencies = [523.25, 659.25, 783.99, 1046.50];
        frequencies.forEach((frequency, index) => {
            setTimeout(() => this.playTone(frequency, 'triangle', 0.4, 0.1), index * 100);
        });
    }

    /**
     * Play crash sound effect
     * @returns {void}
     */
    playCrash() {
        if (this.muted || !this.audioContext) return;
        
        try {
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            const bufferSize = this.audioContext.sampleRate * 0.5;
            const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
            const data = buffer.getChannelData(0);
            
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.audioContext.sampleRate * 0.1));
            }
            
            const noise = this.audioContext.createBufferSource();
            noise.buffer = buffer;
            
            const gain = this.audioContext.createGain();
            gain.gain.setValueAtTime(0.4, this.audioContext.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.4);
            
            const filter = this.audioContext.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 400;
            
            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.audioContext.destination);
            noise.start();
        } catch (error) {
            console.warn('Failed to play crash sound:', error);
        }
    }

    /**
     * Play click sound effect
     * @returns {void}
     */
    playClick() {
        this.playTone(1200, 'sine', 0.03, 0.05);
    }

    /**
     * Toggle mute state
     * @returns {boolean} New mute state
     */
    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }
}

/**
 * Storage service for persistent data
 * @class
 */
export class StorageService {
    /**
     * Load wallet balance from localStorage
     * @static
     * @returns {number} Wallet balance
     */
    static loadWallet() {
        try {
            const savedWallet = localStorage.getItem('royal_wallet');
            return savedWallet ? parseFloat(savedWallet) : 1000;
        } catch (error) {
            console.warn('Failed to load wallet:', error);
            return 1000;
        }
    }

    /**
     * Load game history from localStorage
     * @static
     * @returns {Array<Object>} Game history
     */
    static loadHistory() {
        try {
            const savedHistory = localStorage.getItem('royal_history');
            return savedHistory ? JSON.parse(savedHistory) : [];
        } catch (error) {
            console.warn('Failed to load history:', error);
            return [];
        }
    }

    /**
     * Save wallet balance to localStorage
     * @static
     * @param {number} wallet - Wallet balance
     * @returns {void}
     */
    static saveWallet(wallet) {
        try {
            localStorage.setItem('royal_wallet', wallet.toString());
        } catch (error) {
            console.warn('Failed to save wallet:', error);
        }
    }

    /**
     * Save game history to localStorage
     * @static
     * @param {Array<Object>} history - Game history
     * @returns {void}
     */
    static saveHistory(history) {
        try {
            localStorage.setItem('royal_history', JSON.stringify(history));
        } catch (error) {
            console.warn('Failed to save history:', error);
        }
    }

    /**
     * Clear game history from localStorage
     * @static
     * @returns {void}
     */
    static clearHistory() {
        try {
            localStorage.removeItem('royal_history');
        } catch (error) {
            console.warn('Failed to clear history:', error);
        }
    }
}

/**
 * Random Number Generator service with crypto API fallback
 * @class
 */
export class RNGService {
    /**
     * Get secure random number
     * @static
     * @returns {number} Random number between 0 and 1
     */
    static getSecureRandom() {
        try {
            const array = new Uint32Array(1);
            window.crypto.getRandomValues(array);
            return array[0] / (0xffffffff + 1);
        } catch (error) {
            console.warn('Crypto API not available, falling back to Math.random');
            return Math.random();
        }
    }

    /**
     * Calculate game outcome based on multipliers
     * @static
     * @param {number} currentMultiplier - Current multiplier
     * @param {number} nextMultiplier - Next multiplier
     * @returns {boolean} True if jump succeeds, false if crash
     */
    static calculateOutcome(currentMultiplier, nextMultiplier) {
        if (nextMultiplier <= currentMultiplier) return true;
        
        const HOUSE_EDGE = 0.04;
        const probabilityOfSuccess = (currentMultiplier * (1 - HOUSE_EDGE)) / nextMultiplier;
        const roll = this.getSecureRandom();
        
        return roll < probabilityOfSuccess;
    }

    /**
     * Calculate next multiplier based on step
     * @static
     * @param {number} currentStep - Current step index
     * @returns {number} Next multiplier
     */
    static getNextMultiplier(currentStep) {
        return Math.pow(1.15, currentStep);
    }
}

/**
 * Main game core class
 * @class
 */
export class GameCore {
    /**
     * Create game core instance
     * @constructor
     */
    constructor() {
        /** @private @type {number} */
        this.wallet = 1000;
        
        /** @private @type {number} */
        this.currentBet = 1;
        
        /** @private @type {string} */
        this.gameState = GameState.IDLE;
        
        /** @private @type {number} */
        this.multiplier = 1.0;
        
        /** @private @type {number} */
        this.stepIndex = 0;
        
        /** @private @type {Array<Object>} */
        this.history = [];
        
        /** @private @type {AudioService} */
        this.audioService = new AudioService();
    }

    /**
     * Load game state from storage
     * @returns {void}
     */
    loadFromStorage() {
        this.wallet = StorageService.loadWallet();
        this.history = StorageService.loadHistory();
    }

    /**
     * Save game state to storage
     * @returns {void}
     */
    saveToStorage() {
        StorageService.saveWallet(this.wallet);
        StorageService.saveHistory(this.history);
    }

    // ====================
    // GAME LOGIC METHODS
    // ====================

    /**
     * Start new game round
     * @returns {Object} Result with success status and optional message
     */
    startGame() {
        if (this.wallet < this.currentBet) {
            return { success: false, message: 'Insufficient Funds' };
        }
        
        this.wallet -= this.currentBet;
        this.gameState = GameState.PLAYING;
        this.stepIndex = 0;
        this.multiplier = 1.0;
        
        this.saveToStorage();
        return { success: true };
    }

    /**
     * Handle jump action
     * @returns {Object} Jump result data
     */
    handleJump() {
        if (this.gameState !== GameState.PLAYING) {
            return { success: false, message: 'Game not in playing state' };
        }
        
        this.gameState = GameState.JUMPING;
        this.audioService.playJump();
        
        const nextStep = this.stepIndex + 1;
        const nextMultiplier = RNGService.getNextMultiplier(nextStep);
        const isWin = RNGService.calculateOutcome(this.multiplier, nextMultiplier);
        
        return {
            success: true,
            nextStep,
            nextMultiplier,
            isCrash: !isWin
        };
    }

    /**
     * Handle crash outcome
     * @returns {Object} Crash message data
     */
    handleCrash() {
        this.gameState = GameState.CRASHED;
        this.audioService.playCrash();
        
        this.addToHistory({
            id: Date.now().toString(),
            multiplier: 0,
            amount: this.currentBet,
            type: 'loss',
            timestamp: Date.now()
        });
        
        return {
            message: 'better luck next time',
            subtext: ''
        };
    }

    /**
     * Handle successful jump
     * @param {number} step - New step index
     * @param {number} newMultiplier - New multiplier
     * @returns {void}
     */
    handleSuccess(step, newMultiplier) {
        this.audioService.playLand();
        this.stepIndex = step;
        this.multiplier = newMultiplier;
        this.gameState = GameState.PLAYING;
    }

    /**
     * Handle cashout action
     * @returns {Object} Cashout result
     */
    handleCashout() {
        if (!this.canCashout()) {
            return { success: false, message: 'Cannot cashout now' };
        }
        
        const winAmount = this.currentBet * this.multiplier;
        this.wallet += winAmount;
        this.gameState = GameState.CASHOUT;
        this.audioService.playWin();
        
        this.addToHistory({
            id: Date.now().toString(),
            multiplier: this.multiplier,
            amount: winAmount - this.currentBet,
            type: 'win',
            timestamp: Date.now()
        });
        
        return {
            success: true,
            winAmount,
            message: 'Grand Victory',
            subtext: `You won $${winAmount.toFixed(2)}`
        };
    }

    /**
     * Check if cashout is available
     * @returns {boolean} True if can cashout
     */
    canCashout() {
        return this.stepIndex > 0 && this.gameState === GameState.PLAYING;
    }

    // ====================
    // BETTING METHODS
    // ====================

    /**
     * Set bet amount with validation
     * @param {number} value - Bet amount
     * @returns {void}
     */
    setBet(value) {
        if (isNaN(value)) return;
        const MIN_BET = 1;
        const MAX_BET = 30;
        this.currentBet = Math.max(MIN_BET, Math.min(MAX_BET, parseFloat(parseFloat(value).toFixed(2))));
    }

    /**
     * Adjust bet by type
     * @param {string} type - Adjustment type ('min', 'half', 'double', 'max')
     * @returns {void}
     */
    adjustBet(type) {
        switch (type) {
            case 'min':
                this.setBet(1);
                break;
            case 'double':
                this.setBet(Math.min(this.wallet, this.currentBet * 2));
                break;
            case 'half':
                this.setBet(Math.max(1, this.currentBet / 2));
                break;
            case 'max':
                this.setBet(Math.min(30, this.wallet));
                break;
            default:
                console.warn(`Unknown bet adjustment type: ${type}`);
        }
    }

    /**
     * Add funds to wallet
     * @param {number} amount - Amount to add
     * @returns {Object} Deposit result
     */
    addFunds(amount) {
        this.wallet += amount;
        this.saveToStorage();
        return {
            success: true,
            message: 'Deposit Successful',
            subtext: `Added $${amount.toLocaleString()} to balance`
        };
    }

    /**
     * Reset wallet balance to initial amount
     * @returns {Object} Reset result
     */
    resetBalance() {
        this.wallet = 1000;
        this.saveToStorage();
        return {
            success: true,
            message: 'Balance Reset',
            subtext: 'Wallet restored to 🪙 1,000.00'
        };
    }

    // ====================
    // HISTORY METHODS
    // ====================

    /**
     * Add entry to game history
     * @param {Object} entry - History entry
     * @returns {void}
     */
    addToHistory(entry) {
        const MAX_HISTORY_LENGTH = 50;
        this.history.unshift(entry);
        
        if (this.history.length > MAX_HISTORY_LENGTH) {
            this.history = this.history.slice(0, MAX_HISTORY_LENGTH);
        }
        
        this.saveToStorage();
    }

    /**
     * Clear game history
     * @returns {void}
     */
    clearHistory() {
        this.history = [];
        StorageService.clearHistory();
    }

    // ====================
    // GAME STATE GETTERS
    // ====================

    /**
     * Get current game data
     * @returns {Object} Game state data
     */
    getGameData() {
        return {
            wallet: this.wallet,
            currentBet: this.currentBet,
            gameState: this.gameState,
            multiplier: this.multiplier,
            stepIndex: this.stepIndex,
            history: [...this.history],
            muted: this.audioService.muted
        };
    }

    /**
     * Calculate potential win amount
     * @returns {number} Potential win
     */
    getPotentialWin() {
        return this.currentBet * this.multiplier;
    }

    // ====================
    // STATE MANAGEMENT
    // ====================

    /**
     * Reset game to initial state
     * @returns {void}
     */
    resetGame() {
        this.gameState = GameState.IDLE;
        this.stepIndex = 0;
        this.multiplier = 1.0;
    }
}
