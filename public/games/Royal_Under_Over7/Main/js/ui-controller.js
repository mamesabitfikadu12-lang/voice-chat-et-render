// ==========================================
// USER INTERFACE & INTERACTIVE CONTROLLERS
// ==========================================
class UIController {
    /**
     * Initialize UI controller with game state and logic
     * @param {GameStateManager} gameState - Game state instance
     * @param {GameLogic} gameLogic - Game logic instance
     */
    constructor(gameState, gameLogic) {
        this.gameState = gameState;
        this.gameLogic = gameLogic;
        
        // DOM element references
        this.splashScreen = null; this.gameContainer = null; this.balanceDisplay = null;
        this.modalBalanceDisplay = null; this.statusMessage = null; this.betAmountDisplay = null;
        this.bettingZone = null; this.clearBetButton = null; this.historyContent = null;
        
        // Button references
        this.underButton = null; this.equalButton = null; this.overButton = null;
        this.chipButtons = null; this.rollButton = null; this.resetButton = null;
        
        // Modal references
        this.historyButton = null; this.rulesButton = null; this.balanceButton = null;
        this.historyModal = null; this.rulesModal = null; this.balanceModal = null;
        this.closeHistoryModal = null; this.closeRulesModal = null; this.closeBalanceModal = null;
        this.customRefillInput = null; this.customRefillButton = null;
        this.resetBalanceButton = null; this.refillButtons = null;
        
        // Modal content containers
        this.rulesBody = null; this.balanceBody = null;
        
        this.init();
    }

    /**
     * Setup elements and bind events
     */
    init() {
        this.initializeElements();
        this.gameLogic.init();
        this.setupEventListeners();
        this.initSplashScreen();
        this.initializeModalContent();
        
        // Reset styling and trigger reactive state
        this.updateOptionUI();
        this.updateAllDisplays();
    }

    /**
     * Get all DOM element references
     */
    initializeElements() {
        this.splashScreen = document.getElementById('splashScreen');
        this.gameContainer = document.getElementById('gameContainer');
        this.balanceDisplay = document.getElementById('balanceDisplay');
        this.modalBalanceDisplay = document.getElementById('modalBalanceDisplay');
        this.statusMessage = document.getElementById('statusMessage');
        this.betAmountDisplay = document.getElementById('betAmountDisplay');
        this.bettingZone = document.getElementById('bettingZone');
        this.clearBetButton = document.getElementById('clearBetButton');
        this.historyContent = document.getElementById('historyContent');
        
        this.underButton = document.getElementById('underButton');
        this.equalButton = document.getElementById('equalButton');
        this.overButton = document.getElementById('overButton');
        this.chipButtons = document.querySelectorAll('.chip-button');
        this.rollButton = document.getElementById('rollButton');
        this.resetButton = document.getElementById('resetButton');
        
        this.historyButton = document.getElementById('historyButton');
        this.rulesButton = document.getElementById('rulesButton');
        this.balanceButton = document.getElementById('balanceButton');
        this.historyModal = document.getElementById('historyModal');
        this.rulesModal = document.getElementById('rulesModal');
        this.balanceModal = document.getElementById('balanceModal');
        this.closeHistoryModal = document.getElementById('closeHistoryModal');
        this.closeRulesModal = document.getElementById('closeRulesModal');
        this.closeBalanceModal = document.getElementById('closeBalanceModal');
        this.customRefillInput = document.getElementById('customRefillInput');
        this.customRefillButton = document.getElementById('customRefillButton');
        this.resetBalanceButton = document.getElementById('resetBalanceButton');
        this.refillButtons = document.querySelectorAll('.refill-button');
        
        const rulesModalBody = this.rulesModal ? this.rulesModal.querySelector('.modal-body') : null;
        const balanceModalBody = this.balanceModal ? this.balanceModal.querySelector('.modal-body') : null;
        if (rulesModalBody) this.rulesBody = rulesModalBody;
        if (balanceModalBody) this.balanceBody = balanceModalBody;
    }

    /**
     * Initialize modal content & styles
     */
    initializeModalContent() {
        this.updateHistoryDisplay();
        this.updateModalBalanceDisplay();
        
        if (this.resetBalanceButton) {
            this.resetBalanceButton.style.cssText = `
                width: fit-content; min-width: 160px; display: flex; align-items: center; 
                justify-content: center; gap: 0.5rem; padding: 0.5rem 1.25rem; margin: 1.5rem auto 0;
                border-radius: 0.75rem; background: #020617; border: 1px solid #1e293b; 
                color: #64748b; font-size: 0.75rem; font-weight: 700; text-transform: uppercase;
                letter-spacing: 0.05em; cursor: pointer; transition: all 0.2s;
            `;
            
            // Add mouse events for feedback
            this.resetBalanceButton.addEventListener('mouseenter', () => {
                this.resetBalanceButton.style.background = '#1e293b';
                this.resetBalanceButton.style.color = '#cbd5e1';
                this.resetBalanceButton.style.borderColor = '#334155';
            });
            this.resetBalanceButton.addEventListener('mouseleave', () => {
                this.resetBalanceButton.style.background = '#020617';
                this.resetBalanceButton.style.color = '#64748b';
                this.resetBalanceButton.style.borderColor = '#1e293b';
            });
            this.resetBalanceButton.addEventListener('mousedown', () => {
                this.resetBalanceButton.style.transform = 'scale(0.95)';
            });
            this.resetBalanceButton.addEventListener('mouseup', () => {
                this.resetBalanceButton.style.transform = 'scale(1)';
            });
        }
    }

    /**
     * Initialize splash screen dismiss loop
     */
    initSplashScreen() {
        setTimeout(() => {
            if (this.splashScreen) this.splashScreen.style.display = 'none';
            if (this.gameContainer) this.gameContainer.style.display = 'flex';
            this.updateAllDisplays();
        }, 2800);
        
        if (this.splashScreen) {
            this.splashScreen.addEventListener('click', () => {
                this.splashScreen.style.display = 'none';
                this.gameContainer.style.display = 'flex';
                this.updateAllDisplays();
            });
        }
    }

    /**
     * Setup all interactive event listeners
     */
    setupEventListeners() {
        if (!this.underButton || !this.equalButton || !this.overButton) {
            console.error('Core buttons missing in document');
            return;
        }

        // Bet option selectors
        this.underButton.addEventListener('click', () => this.handleOptionSelect(BetOption.UNDER));
        this.equalButton.addEventListener('click', () => this.handleOptionSelect(BetOption.EQUAL));
        this.overButton.addEventListener('click', () => this.handleOptionSelect(BetOption.OVER));
        
        // Chip selections
        if (this.chipButtons) {
            this.chipButtons.forEach(button => {
                button.addEventListener('click', () => {
                    const value = parseInt(button.getAttribute('data-chip'));
                    this.handleAddChip(value);
                });
            });
        }
        
        // Actions loop
        if (this.clearBetButton) this.clearBetButton.addEventListener('click', () => this.handleClearBet());
        if (this.rollButton) this.rollButton.addEventListener('click', () => this.handleDeal());
        if (this.resetButton) this.resetButton.addEventListener('click', () => this.handleReset());
        
        // Modals show triggers
        if (this.historyButton) this.historyButton.addEventListener('click', () => {
            this.updateHistoryDisplay();
            this.showModal(this.historyModal);
        });
        if (this.rulesButton) this.rulesButton.addEventListener('click', () => this.showModal(this.rulesModal));
        if (this.balanceButton) {
            this.balanceButton.addEventListener('click', () => {
                this.updateModalBalanceDisplay();
                this.showModal(this.balanceModal);
            });
        }
        
        // Modals close triggers
        if (this.closeHistoryModal) this.closeHistoryModal.addEventListener('click', () => this.hideModal(this.historyModal));
        if (this.closeRulesModal) this.closeRulesModal.addEventListener('click', () => this.hideModal(this.rulesModal));
        if (this.closeBalanceModal) this.closeBalanceModal.addEventListener('click', () => this.hideModal(this.balanceModal));
        
        // Refills logic
        if (this.refillButtons) {
            this.refillButtons.forEach(button => {
                button.addEventListener('click', () => {
                    const amount = parseInt(button.getAttribute('data-refill'));
                    this.handleRefillBalance(amount);
                });
            });
        }
        
        if (this.customRefillButton) this.customRefillButton.addEventListener('click', () => this.handleCustomRefill());
        if (this.resetBalanceButton) this.resetBalanceButton.addEventListener('click', () => this.handleResetBalance());
        
        // Dismiss modal on backdrop touch/click
        [this.historyModal, this.rulesModal, this.balanceModal].forEach(modal => {
            if (modal) {
                modal.addEventListener('click', (e) => {
                    if (e.target === modal) this.hideModal(modal);
                });
            }
        });
    }

    /**
     * Handle bet option selection
     * @param {string} option - Selected bet option
     */
    handleOptionSelect(option) {
        if (this.gameState.gameState === GameState.ROLLING) return;
        this.gameState.selectOption(option);
        this.updateOptionUI();
        this.updateMessage('PLACE YOUR BETS');
        this.updateRollButtonState();
    }

    /**
     * Handle chip addition
     * @param {number} value - Chip value
     */
    handleAddChip(value) {
        if (this.gameState.gameState === GameState.ROLLING) return;
        if (this.gameState.gameState === GameState.RESULT && this.gameState.betAmount === 0) {
            this.gameState.gameState = GameState.IDLE;
        }
        
        if (this.gameState.addChip(value)) {
            this.renderVisualChips();
            this.updateBetDisplay();
            this.updateMessage('PLACE YOUR BETS');
            if (this.clearBetButton) this.clearBetButton.style.display = 'block';
            this.updateRollButtonState();
        } else {
            this.updateMessage('NOT ENOUGH BALANCE');
        }
    }

    /**
     * Handle bet clearing
     */
    handleClearBet() {
        if (this.gameState.gameState === GameState.ROLLING) return;
        this.gameState.clearBet();
        this.renderVisualChips();
        this.updateBetDisplay();
        this.updateMessage('PLACE YOUR BETS');
        if (this.clearBetButton) this.clearBetButton.style.display = 'none';
        this.updateRollButtonState();
    }

    /**
     * Handle roll/dice deal with immediate session re-deals support
     */
    async handleDeal() {
        if (!this.rollButton || this.rollButton.classList.contains('btn-disabled')) return;
        
        // Re-rolling with same persistent bet amount (after immediate wins or losses)
        if (this.gameState.gameState === GameState.RESULT && this.gameState.betAmount > 0) {
            // Safety check: ensure balance satisfies persistent bet amount
            if (this.gameState.betAmount > this.gameState.balance) {
                this.updateMessage('INSUFFICIENT FUNDS');
                return;
            }

            this.updateMessage('ROLLING...');
            this.gameState.startRoll();
            this.updateBalanceDisplay();
            this.updateModalBalanceDisplay();
            this.updateButtonStates(true);
            
            this.gameLogic.startRollAnimation();
            
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            const result = this.gameState.calculateResult();
            
            this.gameLogic.stopRollAnimation();
            this.updateMessage(this.gameLogic.getResultMessage(result.win, result.payout));
            this.updateBalanceDisplay();
            this.updateModalBalanceDisplay();
            this.updateStatusMessageStyle(result.win);
            this.updateHistoryDisplay();
            
            this.updateBetDisplay();
            if (this.clearBetButton && this.gameState.betAmount > 0) {
                this.clearBetButton.style.display = 'block';
            }
            
            this.updateButtonStates(false);
            this.updateRollButtonState();
            return;
        }
        
        // Standard validation on normal first runs
        const validation = this.gameLogic.validateRoll();
        if (!validation.valid) {
            this.updateMessage(validation.message);
            return;
        }

        // Loading feedback
        this.rollButton.classList.add('btn-disabled');
        this.rollButton.innerHTML = '<div style="width: 1.25rem; height: 1.25rem; border: 2px solid rgba(2,6,23,0.2); border-top-color: #020617; border-radius: 50%; animation: spin 1s linear infinite;"></div><span style="margin-left: 0.5rem;">ROLLING...</span>';

        this.updateMessage('ROLLING...');
        this.gameState.startRoll();
        this.updateBalanceDisplay();
        this.updateModalBalanceDisplay();
        this.updateButtonStates(true);
        
        this.gameLogic.startRollAnimation();
        
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        const result = this.gameState.calculateResult();
        
        this.gameLogic.stopRollAnimation();
        this.updateMessage(this.gameLogic.getResultMessage(result.win, result.payout));
        this.updateBalanceDisplay();
        this.updateModalBalanceDisplay();
        this.updateStatusMessageStyle(result.win);
        this.updateHistoryDisplay();
        
        this.updateBetDisplay();
        if (this.clearBetButton && this.gameState.betAmount > 0) {
            this.clearBetButton.style.display = 'block';
        }
        
        this.updateButtonStates(false);
        this.updateRollButtonState();
        
        setTimeout(() => {
            if (this.rollButton) {
                this.rollButton.classList.remove('btn-disabled');
                this.rollButton.innerHTML = '<span>DEAL</span>';
            }
        }, 500);
    }

    /**
     * Handle board resetting
     */
    handleReset() {
        this.gameState.gameState = GameState.IDLE;
        this.gameState.betAmount = 0;
        this.gameState.visualChips = [];
        this.gameState.message = 'PLACE YOUR BETS';
        this.gameState.lastWin = 0;
        this.gameState.selectedOption = null;
        
        this.renderVisualChips();
        this.updateBetDisplay();
        this.updateMessage('PLACE YOUR BETS');
        this.updateOptionUI();
        this.updateStatusMessageStyle();
        if (this.clearBetButton) {
            this.clearBetButton.style.display = 'none';
        }
        this.updateRollButtonState();
        
        if (this.rollButton) {
            this.rollButton.classList.remove('btn-disabled');
            this.rollButton.innerHTML = '<span>DEAL</span>';
        }
    }

    /**
     * Refill standard chip balance
     * @param {number} amount - Amount to add
     */
    handleRefillBalance(amount) {
        this.gameState.refillBalance(amount);
        this.updateBalanceDisplay();
        this.updateModalBalanceDisplay();
        this.updateRollButtonState();
    }

    /**
     * Refill custom input numerical amount
     */
    handleCustomRefill() {
        if (!this.customRefillInput) return;
        const amount = parseFloat(this.customRefillInput.value);
        if (!isNaN(amount) && amount > 0) {
            this.gameState.refillBalance(amount);
            this.updateBalanceDisplay();
            this.updateModalBalanceDisplay();
            this.customRefillInput.value = '';
            this.updateRollButtonState();
        }
    }

    /**
     * Wipe and reset total balance
     */
    handleResetBalance() {
        if (confirm('Are you sure you want to reset your balance to 1,000? All game progress will be saved.')) {
            this.gameState.resetBalance();
            this.updateBalanceDisplay();
            this.updateModalBalanceDisplay();
            this.updateRollButtonState();
            this.hideModal(this.balanceModal);
        }
    }

    /**
     * Clear all records in history
     */
    handleResetHistory() {
        if (confirm('Are you sure you want to clear all game history? This action cannot be undone.')) {
            this.gameState.clearHistory();
            this.updateHistoryDisplay();
            this.hideModal(this.historyModal);
        }
    }

    /**
     * Render piled visual stack in betting zone
     */
    renderVisualChips() {
        if (!this.bettingZone) return;
        this.bettingZone.innerHTML = '';
        
        this.gameState.visualChips.forEach(chip => {
            const chipElement = document.createElement('div');
            chipElement.className = `absolute chip-animate chip-shadow ${CHIP_COLORS[chip.value]}`;
            chipElement.style.cssText = `
                width: 2rem; height: 2rem; border-radius: 50%; border: 2px solid rgba(255,255,255,0.2);
                display: flex; align-items: center; justify-content: center;
                left: calc(50% + ${chip.xOffset}px); bottom: calc(15px + ${chip.yOffset}px);
                transform: translateX(-50%); z-index: ${chip.id};
            `;
            chipElement.innerHTML = `
                <div style="position: absolute; inset: 0; border-radius: 50%; border: 2px dashed rgba(255,255,255,0.1);"></div>
                <span style="font-size: 0.5rem; font-weight: 950; color: white; font-family: 'Inter', sans-serif;">${chip.value}</span>
            `;
            this.bettingZone.appendChild(chipElement);
        });
    }

    /**
     * Refresh state on selector borders
     */
    updateOptionUI() {
        if (!this.underButton || !this.equalButton || !this.overButton) return;
        
        [this.underButton, this.equalButton, this.overButton].forEach(btn => {
            if (btn) {
                btn.classList.remove('selected-bet', 'border-amber-500', 'bg-amber-500/10');
                const indicator = btn.querySelector('.selected-indicator');
                if (indicator) indicator.remove();
                btn.style.borderColor = '';
                btn.style.background = '';
            }
        });
        
        if (this.gameState.selectedOption) {
            let selectedButton;
            if (this.gameState.selectedOption === BetOption.UNDER) selectedButton = this.underButton;
            else if (this.gameState.selectedOption === BetOption.EQUAL) selectedButton = this.equalButton;
            else selectedButton = this.overButton;
            
            if (selectedButton) {
                selectedButton.classList.add('selected-bet');
                
                const indicator = document.createElement('div');
                indicator.className = 'selected-indicator absolute';
                indicator.style.cssText = 'bottom: -0.5rem; right: -0.5rem; width: 1.75rem; height: 1.75rem; background: #f59e0b; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.3); border: 2px solid #020617;';
                indicator.innerHTML = '<div style="width: 0.75rem; height: 0.75rem; border-radius: 50%; border: 2px solid rgba(255,255,255,0.7);"></div>';
                selectedButton.appendChild(indicator);
            }
        }
    }

    /**
     * Block buttons during rollovers
     */
    updateButtonStates(isRolling) {
        if (this.chipButtons) {
            this.chipButtons.forEach(button => {
                if (isRolling) {
                    button.style.opacity = '0.5';
                    button.style.filter = 'grayscale(100%)';
                    button.style.cursor = 'not-allowed';
                    button.classList.add('btn-disabled');
                } else {
                    button.style.opacity = '1';
                    button.style.filter = 'none';
                    button.style.cursor = 'pointer';
                    button.classList.remove('btn-disabled');
                }
            });
        }
        
        const betButtons = [this.underButton, this.equalButton, this.overButton];
        betButtons.forEach(button => {
            if (button) {
                if (isRolling) {
                    button.style.opacity = '0.5';
                    button.style.cursor = 'not-allowed';
                    button.classList.add('btn-disabled');
                } else {
                    button.style.opacity = '1';
                    button.style.cursor = 'pointer';
                    button.classList.remove('btn-disabled');
                }
            }
        });
        
        if (this.resetButton) {
            if (isRolling) {
                this.resetButton.style.opacity = '0.5';
                this.resetButton.style.cursor = 'not-allowed';
                this.resetButton.classList.add('btn-disabled');
            } else {
                this.resetButton.style.opacity = '1';
                this.resetButton.style.cursor = 'pointer';
                this.resetButton.classList.remove('btn-disabled');
            }
        }
    }

    /**
     * Enable roll buttons if valid conditions are met
     */
    updateRollButtonState() {
        if (!this.rollButton) return;
        
        // Allow deal click if the game is in hasil state with persistent chip bets as well
        const isResultStateWithBet = this.gameState.gameState === GameState.RESULT && this.gameState.betAmount > 0 && this.gameState.betAmount <= this.gameState.balance;
        
        if (this.gameState.canRoll() || isResultStateWithBet) {
            this.rollButton.classList.remove('btn-disabled');
            this.rollButton.classList.remove('disabled-roll');
        } else {
            this.rollButton.classList.add('btn-disabled');
            this.rollButton.classList.add('disabled-roll');
        }
    }

    /**
     * Update status message text
     */
    updateMessage(message) {
        this.gameState.message = message;
        if (this.statusMessage) this.statusMessage.textContent = message;
    }

    /**
     * Adjust status colors depending on wins or losses
     */
    updateStatusMessageStyle(win) {
        if (!this.statusMessage) return;
        if (this.gameState.gameState === GameState.RESULT && this.gameState.lastWin > 0) {
            this.statusMessage.className = 'status-message win-message';
        } else if (this.gameState.gameState === GameState.RESULT) {
            this.statusMessage.className = 'status-message lose-message';
        } else {
            this.statusMessage.className = 'status-message';
        }
    }

    /**
     * Update main balance numbers
     */
    updateBalanceDisplay() {
        if (this.balanceDisplay) {
            this.balanceDisplay.textContent = this.gameState.balance.toLocaleString('en-US', { minimumFractionDigits: 0 });
        }
        this.updateRollButtonState();
    }

    /**
     * Update bet chip sum Display
     */
    updateBetDisplay() {
        if (this.betAmountDisplay) {
            this.betAmountDisplay.textContent = this.gameState.betAmount;
        }
    }

    /**
     * Formats Unix times into scannable strings
     */
    getTimeAgo(timestamp) {
        const now = Date.now();
        const diff = now - timestamp;
        
        const seconds = Math.floor(diff / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);
        
        if (seconds < 60) return 'Just now';
        if (minutes < 60) return `🪙 ${minutes}m ago`;
        if (hours < 24) return `🪙 ${hours}h ago`;
        
        const days = Math.floor(hours / 24);
        if (days === 1) return 'Yesterday';
        if (days < 7) return `🪙 ${days}d ago`;
        
        const date = new Date(timestamp);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    /**
     * Render scannable table of previous session moves
     */
    updateHistoryDisplay() {
        if (!this.historyContent) return;
        const history = this.gameState.getHistory();
        
        let historyHTML = '';
        
        if (history.length === 0) {
            historyHTML = `
                <div class="py-10 text-center text-slate-500 flex flex-col items-center">
                    <svg class="w-12 h-12 mb-3 opacity-20" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path>
                    </svg>
                    <p class="text-sm font-medium italic">No games played in this session.</p>
                </div>
            `;
        } else {
            history.forEach((h, i) => {
                const timeAgo = this.getTimeAgo(h.timestamp);
                
                historyHTML += `
                    <div class="history-item">
                        <div class="flex items-center space-x-3">
                            <div class="flex space-x-1" style="gap: 0.25rem;">
                                <span style="width: 1.5rem; height: 1.5rem; background: #b91c1c; border-radius: 0.25rem; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 900; color: white; box-shadow: inset 0 2px 4px rgba(0,0,0,0.5);">${h.dice[0]}</span>
                                <span style="width: 1.5rem; height: 1.5rem; background: #b91c1c; border-radius: 0.25rem; display: flex; align-items: center; justify-content: center; font-size: 0.75rem; font-weight: 900; color: white; box-shadow: inset 0 2px 4px rgba(0,0,0,0.5);">${h.dice[1]}</span>
                            </div>
                            <div style="flex: 1;">
                                <div style="font-size: 0.65rem; font-weight: 900; color: #94a3b8; text-transform: uppercase; letter-spacing: -0.025em;">${h.betOption} (${h.sum})</div>
                                <div style="font-size: 0.55rem; color: #64748b; font-weight: 600; margin-top: 2px;">${timeAgo}</div>
                            </div>
                        </div>
                        <div style="font-size: 0.875rem; font-weight: 900; ${h.win ? 'color: #10b981;' : 'color: #ef4444;'}">
                            ${h.win ? `+🪙 ${h.payout.toFixed(0)}` : `-🪙 ${h.amount.toFixed(0)}`}
                        </div>
                    </div>
                `;
            });
        }
        
        if (history.length > 0) {
            historyHTML += `
                <div class="mt-4 pt-4 border-t border-slate-800">
                    <button id="resetHistoryButton" class="btn w-full font-sans" style="display: flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.65rem 1rem; border-radius: 0.75rem; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); color: #ef4444; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; cursor: pointer; transition: all 0.2s;">
                        <svg style="width: 0.75rem; height: 0.75rem;" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                        </svg>
                        CLEAR HISTORY
                    </button>
                    <p class="text-xs text-center text-slate-500 mt-2">${history.length} of ${HISTORY_MAX_ITEMS} records stored</p>
                </div>
            `;
        }
        
        this.historyContent.innerHTML = historyHTML;
        
        const resetBtn = this.historyContent.querySelector('#resetHistoryButton');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => this.handleResetHistory());
        }
    }

    /**
     * Update balance displays in refill modals
     */
    updateModalBalanceDisplay() {
        if (this.modalBalanceDisplay) {
            this.modalBalanceDisplay.innerHTML = `🪙 ${this.gameState.balance.toLocaleString('en-US', { minimumFractionDigits: 0 })} <span style="color: #f59e0b; font-size: 0.875rem;">Coins</span>`;
        }
        
        if (this.balanceBody) {
            const balanceDisplayEl = this.balanceBody.querySelector('#modalBalanceDisplay');
            if (balanceDisplayEl) {
                balanceDisplayEl.innerHTML = `🪙 ${this.gameState.balance.toLocaleString('en-US', { minimumFractionDigits: 0 })} <span style="color: #f59e0b; font-size: 0.875rem;">Coins</span>`;
            }
        }
    }

    /**
     * Trigger all UI displays at once
     */
    updateAllDisplays() {
        this.updateBalanceDisplay();
        this.updateBetDisplay();
        this.updateMessage(this.gameState.message);
        this.updateOptionUI();
        this.updateRollButtonState();
        this.updateHistoryDisplay();
        this.renderVisualChips();
        this.updateModalBalanceDisplay();
    }

    /**
     * Display modal screen
     * @param {HTMLElement} modal - Target popup element
     */
    showModal(modal) {
        if (modal) modal.style.display = 'flex';
    }

    /**
     * Hide modal screen
     * @param {HTMLElement} modal - Target popup element
     */
    hideModal(modal) {
        if (modal) modal.style.display = 'none';
    }
}

// Expose code elements to global scope
window.UIController = UIController;

// Boot integration and controllers bind when Dom is loaded
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        const uiController = new UIController(window.gameState, window.gameLogic);
        
        // Expose to window for console diagnostics or safety overrides
        window.uiController = uiController;
    }, 50);
});
