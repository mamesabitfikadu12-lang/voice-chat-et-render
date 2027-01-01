/**
 * logic.js — Game Logic Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles all bet validation, win processing, auto-play lifecycle,
 * and the bridge between UI interactions and Physics.dropBall().
 *
 * Constants
 * ──────────
 * MIN_BET  – Minimum allowed stake (BDT)
 * MAX_BET  – Maximum allowed stake (BDT)
 * MAX_BAL  – Balance ceiling to prevent runaway wins
 * ─────────────────────────────────────────────────────────────────────────────
 */
const Logic = {

    /* ── Constants ───────────────────────────────────────────────────────── */
    MIN_BET: 20,
    MAX_BET: 10000,
    MAX_BAL: 50000,

    /** @type {number|null} — setInterval handle for auto-play ticks */
    autoPlayInterval: null,

    /* ── Single Play ─────────────────────────────────────────────────────── */

    /**
     * Attempts a single ball drop.
     * Validates the current bet against balance and game rules,
     * deducts the stake, and calls Physics.dropBall().
     *
     * @returns {boolean} true if the drop was executed successfully
     */
    handlePlay() {
        if (gameState.betAmount < this.MIN_BET) {
            UI.showNotification(`Minimum bet is ${this.MIN_BET} BDT!`);
            return false;
        }
        if (gameState.betAmount > this.MAX_BET) {
            UI.showNotification(`Maximum bet is ${this.MAX_BET.toLocaleString()} BDT!`);
            return false;
        }

        if (gameState.balance >= gameState.betAmount && gameState.betAmount > 0) {
            /* Deduct stake immediately so the player sees the live balance */
            gameState.balance -= gameState.betAmount;
            UI.updateUI();
            Physics.dropBall(gameState.betAmount);
            return true;
        }

        /* Insufficient balance or zero bet — stop any ongoing auto-play */
        gameState.isAutoPlaying = false;
        gameState.autoRoundsLeft = 0;
        gameState.isInfinite = false;

        const msg = gameState.betAmount <= 0
            ? "Please set a bet amount!"
            : "Insufficient Balance!";
        UI.showNotification(msg);
        UI.updateUI();
        return false;
    },

    /* ── Win Resolution ──────────────────────────────────────────────────── */

    /**
     * Called by Physics when a ball lands in a multiplier slot.
     * Calculates the win amount, adds it to balance (capped at MAX_BAL),
     * and displays the appropriate toast.
     *
     * @param {number} originalBet  - Stake that was placed for this ball
     * @param {number} multiplier   - Slot multiplier value (0 = miss)
     */
    handleWin(originalBet, multiplier) {
        multiplier = parseFloat(multiplier) || 0;
        const winAmount = originalBet * multiplier;

        /* Cap balance to prevent infinite wealth */
        gameState.balance = Math.min(gameState.balance + winAmount, this.MAX_BAL);

        if (multiplier > 0) {
            UI.showNotification(`WIN! ${multiplier.toFixed(1)}x = ${winAmount.toFixed(2)} BDT`, 'success');
        } else {
            UI.showNotification("Missed! Try again.", 'error');
        }

        UI.updateUI();
    },

    /* ── Auto-Play Toggle ────────────────────────────────────────────────── */

    /**
     * Toggles infinite auto-play on/off via the slide switch.
     * Validates bet before starting; if already running, stops immediately.
     */
    toggleAutoPlay() {
        if (gameState.isAutoPlaying) {
            /* Stop auto-play */
            gameState.isAutoPlaying = false;
            gameState.isInfinite    = false;
            gameState.autoRoundsLeft = 0;
            this._clearAutoInterval();
        } else {
            /* Pre-flight checks */
            if (!this._canAutoPlay()) return;

            gameState.isInfinite    = true;
            gameState.isAutoPlaying = true;
            this._startAutoPlayInterval();
        }

        UI.updateUI();
    },

    /* ── Finite Auto-Play ────────────────────────────────────────────────── */

    /**
     * Starts a fixed-round auto-play session from the rounds popup.
     * Values > 1000 are treated as infinite (∞ button).
     *
     * @param {number} rounds - Number of rounds to auto-play (or 999999 for ∞)
     */
    startAutoRounds(rounds) {
        if (!this._canAutoPlay()) return;

        if (rounds > 1000) {
            /* Infinite mode */
            gameState.isInfinite    = true;
            gameState.autoRoundsLeft = 0;
        } else {
            /* Finite mode */
            gameState.isInfinite    = false;
            gameState.autoRoundsLeft = rounds;
        }

        gameState.isAutoPlaying = true;
        gameState.showAutoMenu  = false;
        UI.updateUI();
        this._startAutoPlayInterval();
    },

    /* ── Internal Helpers ────────────────────────────────────────────────── */

    /**
     * Validates that auto-play can start (balance, min/max bet).
     * @returns {boolean}
     * @private
     */
    _canAutoPlay() {
        if (gameState.balance < gameState.betAmount) {
            UI.showNotification("Insufficient Balance!"); return false;
        }
        if (gameState.betAmount < this.MIN_BET) {
            UI.showNotification(`Minimum bet is ${this.MIN_BET} BDT!`); return false;
        }
        if (gameState.betAmount > this.MAX_BET) {
            UI.showNotification(`Maximum bet is ${this.MAX_BET.toLocaleString()} BDT!`); return false;
        }
        return true;
    },

    /**
     * Clears the auto-play interval timer if one is running.
     * @private
     */
    _clearAutoInterval() {
        if (this.autoPlayInterval) {
            clearInterval(this.autoPlayInterval);
            this.autoPlayInterval = null;
        }
    },

    /**
     * Creates a 500 ms interval that calls handlePlay() each tick.
     * Handles both infinite and finite countdown modes,
     * and automatically stops when rounds are exhausted or balance runs out.
     * @private
     */
    _startAutoPlayInterval() {
        this._clearAutoInterval(); /* Prevent stacked intervals */

        this.autoPlayInterval = setInterval(() => {
            if (!gameState.isAutoPlaying) {
                this._clearAutoInterval();
                return;
            }

            if (gameState.isInfinite) {
                /* Infinite — just keep going */
                this.handlePlay();

            } else if (gameState.autoRoundsLeft > 0) {
                /* Finite — count down */
                const success = this.handlePlay();
                if (success) {
                    gameState.autoRoundsLeft--;
                    if (gameState.autoRoundsLeft <= 0) {
                        gameState.isAutoPlaying = false;
                        UI.updateUI();
                        this._clearAutoInterval();
                    }
                } else {
                    /* handlePlay returned false (balance/bet issue) — already stopped */
                    this._clearAutoInterval();
                }
            } else {
                /* Rounds exhausted */
                gameState.isAutoPlaying = false;
                UI.updateUI();
                this._clearAutoInterval();
            }
        }, 500); /* 500 ms between drops */
    }
};
