// ==========================================
// GAME STATE MANAGEMENT & CONSTANTS
// ==========================================
const GameState = { IDLE: 'IDLE', ROLLING: 'ROLLING', RESULT: 'RESULT' };
const BetOption = { UNDER: 'UNDER', EQUAL: 'EQUAL', OVER: 'OVER' };
const MULTIPLIERS = { UNDER: 2.3, EQUAL: 5.8, OVER: 2.3 };
const CHIP_VALUES = [5, 10, 25, 50, 100];
const CHIP_COLORS = { 5: 'chip-5', 10: 'chip-10', 25: 'chip-25', 50: 'chip-50', 100: 'chip-100' };
const INITIAL_BALANCE = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));
const HISTORY_MAX_ITEMS = 20;
const HISTORY_STORAGE_KEY = 'royal_underover_history';
const BALANCE_STORAGE_KEY = 'royal_underover_balance';

class GameStateManager {
    constructor() {
        this.isSplash = true;           // Splash screen visibility
        
        // Try to load balance from localStorage, fallback to initial
        const savedBalance = this.loadBalance();
        this.balance = savedBalance !== null ? savedBalance : INITIAL_BALANCE;
        
        this.betAmount = 0;             // Current total bet amount
        this.selectedOption = null;     // Selected bet option (UNDER/EQUAL/OVER)
        this.dice = [1, 1];             // Current dice values
        this.gameState = GameState.IDLE; // Current game state
        this.message = 'PLACE YOUR BETS'; // Status message
        
        // Load history from localStorage
        this.history = this.loadHistory();
        
        this.lastWin = 0;               // Last win amount
        this.visualChips = [];          // Visual chip representations
        this.nextChipId = 0;            // Counter for chip IDs
    }

    /**
     * Load game history from localStorage
     * @returns {Array} - History array
     */
    loadHistory() {
        try {
            const savedHistory = localStorage.getItem(HISTORY_STORAGE_KEY);
            if (savedHistory) {
                const parsed = JSON.parse(savedHistory);
                return parsed.slice(0, HISTORY_MAX_ITEMS);
            }
        } catch (error) {
            console.error('Error loading history from localStorage:', error);
        }
        return [];
    }

    /**
     * Save game history to localStorage
     */
    saveHistory() {
        try {
            localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(this.history.slice(0, HISTORY_MAX_ITEMS)));
        } catch (error) {
            console.error('Error saving history to localStorage:', error);
        }
    }

    /**
     * Load balance from localStorage
     * @returns {number|null} - Saved balance or null
     */
    loadBalance() {
        try {
            const savedBalance = localStorage.getItem(BALANCE_STORAGE_KEY);
            return savedBalance ? parseFloat(savedBalance) : null;
        } catch (error) {
            console.error('Error loading balance from localStorage:', error);
            return null;
        }
    }

    /**
     * Save balance to localStorage
     */
    saveBalance() {
        try {
            localStorage.setItem(BALANCE_STORAGE_KEY, this.balance.toString());
        } catch (error) {
            console.error('Error saving balance to localStorage:', error);
        }
    }

    /**
     * Reset game to initial state
     */
    reset() {
        this.balance = INITIAL_BALANCE;
        this.betAmount = 0;
        this.selectedOption = null;
        this.dice = [1, 1];
        this.gameState = GameState.IDLE;
        this.message = 'PLACE YOUR BETS';
        this.history = [];
        this.lastWin = 0;
        this.visualChips = [];
        this.nextChipId = 0;
        this.clearStorage();
    }

    /**
     * Clear all localStorage data
     */
    clearStorage() {
        try {
            localStorage.removeItem(HISTORY_STORAGE_KEY);
            localStorage.removeItem(BALANCE_STORAGE_KEY);
        } catch (error) {
            console.error('Error clearing localStorage:', error);
        }
    }

    /**
     * Add a chip to the current bet
     * @param {number} value - Chip value to add
     * @returns {boolean} - Success status
     */
    addChip(value) {
        const newBet = this.betAmount + value;
        if (newBet > this.balance) return false;
        
        // Create visual chip representation with random offset
        this.visualChips.push({
            id: this.nextChipId++,
            value,
            xOffset: (Math.random() - 0.5) * 20,
            yOffset: this.visualChips.length * 3
        });
        
        this.betAmount = newBet;
        return true;
    }

    /**
     * Clear all bets and visual chips
     */
    clearBet() {
        this.betAmount = 0;
        this.visualChips = [];
    }

    /**
     * Select a bet option
     * @param {string} option - BetOption constant
     */
    selectOption(option) {
        this.selectedOption = option;
    }

    /**
     * Calculate dice roll result and update game state
     * @returns {Object} - Result object with win status and details
     */
    calculateResult() {
        // Generate random dice values (1-6)
        const d1 = Math.floor(Math.random() * 6) + 1;
        const d2 = Math.floor(Math.random() * 6) + 1;
        const sum = d1 + d2;
        
        this.dice = [d1, d2];
        
        // Determine win based on selected option
        let win = false;
        if (this.selectedOption === BetOption.UNDER && sum < 7) win = true;
        else if (this.selectedOption === BetOption.EQUAL && sum === 7) win = true;
        else if (this.selectedOption === BetOption.OVER && sum > 7) win = true;
        
        // Calculate payout (rounded to 2 decimal places)
        const multiplier = win ? MULTIPLIERS[this.selectedOption] : 0;
        const payout = Math.floor(this.betAmount * multiplier * 100) / 100;
        
        // Create result record
        const result = {
            dice: [d1, d2],
            sum,
            betOption: this.selectedOption,
            amount: this.betAmount,
            win,
            payout,
            timestamp: Date.now()
        };
        
        // Add to history (limit array length)
        this.history.unshift(result);
        if (this.history.length > HISTORY_MAX_ITEMS) this.history.length = HISTORY_MAX_ITEMS;
        
        // Save to localStorage
        this.saveHistory();
        
        // Update game state based on result
        if (win) {
            this.balance += payout;
            this.lastWin = payout;
            this.saveBalance();
        } else {
            this.lastWin = 0;
        }
        
        this.gameState = GameState.RESULT;
        
        return { win, dice: [d1, d2], sum, payout, amount: this.betAmount };
    }

    /**
     * Start the roll process - deduct bet from balance
     */
    startRoll() {
        this.gameState = GameState.ROLLING;
        this.balance -= this.betAmount;
        this.saveBalance();
    }

    /**
     * Check if roll is allowed
     * @returns {boolean} - True if roll can be performed
     */
    canRoll() {
        return this.selectedOption !== null && 
               this.betAmount > 0 && 
               this.betAmount <= this.balance &&
               this.gameState !== GameState.ROLLING;
    }

    /**
     * Add funds to balance
     * @param {number} amount - Amount to add
     */
    refillBalance(amount) {
        this.balance += amount;
        this.saveBalance();
    }

    /**
     * Get game history
     * @returns {Array} - History records
     */
    getHistory() {
        return this.history;
    }

    /**
     * Add result to history
     * @param {Object} result - Result object
     */
    addToHistory(result) {
        this.history.unshift(result);
        if (this.history.length > HISTORY_MAX_ITEMS) this.history.length = HISTORY_MAX_ITEMS;
        this.saveHistory();
    }

    /**
     * Clear game history
     */
    clearHistory() {
        this.history = [];
        this.saveHistory();
    }

    /**
     * Reset balance to initial
     */
    resetBalance() {
        this.balance = INITIAL_BALANCE;
        this.saveBalance();
    }
}

// Expose elements to the global scope explicitly so that other files loading thereafter can access them securely
window.GameState = GameState;
window.BetOption = BetOption;
window.MULTIPLIERS = MULTIPLIERS;
window.CHIP_VALUES = CHIP_VALUES;
window.CHIP_COLORS = CHIP_COLORS;
window.INITIAL_BALANCE = INITIAL_BALANCE;
window.HISTORY_MAX_ITEMS = HISTORY_MAX_ITEMS;
window.HISTORY_STORAGE_KEY = HISTORY_STORAGE_KEY;
window.BALANCE_STORAGE_KEY = BALANCE_STORAGE_KEY;
window.GameStateManager = GameStateManager;

const gameState = new GameStateManager();
window.gameState = gameState;
