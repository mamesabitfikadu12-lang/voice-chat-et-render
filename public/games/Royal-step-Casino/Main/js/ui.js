/**
 * @fileoverview User interface management
 * @module UIManager
 */

/**
 * Manages all UI interactions and updates
 * @class
 */
export class UIManager {
    /**
     * Create UI manager
     * @constructor
     * @param {Object} gameCore - Game core instance
     */
    constructor(gameCore) {
        /** @private @type {Object} */
        this.gameCore = gameCore;
        
        /** @private @type {boolean} */
        this.isMobile = window.innerWidth < 768;
        
        /** @private @type {number|null} */
        this.notificationTimeout = null;
    }

    // ====================
    // INITIALIZATION
    // ====================

    /**
     * Setup all event listeners
     * @returns {void}
     */
    setupEventListeners() {
        this.setupSplashScreenEvents();
        this.setupNavbarEvents();
        this.setupBettingEvents();
        this.setupGameEvents();
        this.setupModalEvents();
        this.setupWindowEvents();
    }

    /**
     * Setup splash screen events
     * @private
     * @returns {void}
     */
    setupSplashScreenEvents() {
        const enterBtn = document.getElementById('enterGameBtn');
        if (enterBtn) {
            enterBtn.addEventListener('click', () => this.enterGame());
        }
        
        const retryBtn = document.getElementById('retryWebGL');
        if (retryBtn) {
            retryBtn.addEventListener('click', () => this.retryWebGL());
        }
    }

    /**
     * Setup navbar events
     * @private
     * @returns {void}
     */
    setupNavbarEvents() {
        document.getElementById('rulesBtn')?.addEventListener('click', () => this.showRules());
        document.getElementById('muteBtn')?.addEventListener('click', () => this.toggleMute());
        document.getElementById('historyBtn')?.addEventListener('click', () => this.showHistoryModal());
        document.getElementById('resetBalanceBtn')?.addEventListener('click', () => this.resetBalance());
    }

    /**
     * Setup betting control events
     * @private
     * @returns {void}
     */
    setupBettingEvents() {
        document.getElementById('minBetBtn')?.addEventListener('click', () => this.adjustBet('min'));
        document.getElementById('halfBetBtn')?.addEventListener('click', () => this.adjustBet('half'));
        document.getElementById('doubleBetBtn')?.addEventListener('click', () => this.adjustBet('double'));
        document.getElementById('maxBetBtn')?.addEventListener('click', () => this.adjustBet('max'));
        
        const betInput = document.getElementById('betInput');
        if (betInput) {
            betInput.addEventListener('input', (e) => this.setBet(parseFloat(e.target.value)));
            betInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    this.startGame();
                }
            });
        }
        
        document.getElementById('startGameBtn')?.addEventListener('click', () => this.startGame());
    }

    /**
     * Setup game HUD events
     * @private
     * @returns {void}
     */
    setupGameEvents() {
        document.getElementById('jumpBtn')?.addEventListener('click', () => this.handleJump());
        document.getElementById('cashoutBtn')?.addEventListener('click', () => this.handleCashout());
    }

    /**
     * Setup modal events
     * @private
     * @returns {void}
     */
    setupModalEvents() {
        // Rules modal
        document.getElementById('closeRulesBtn')?.addEventListener('click', () => this.hideRules());
        document.getElementById('closeRulesBtn2')?.addEventListener('click', () => this.hideRules());
        
        // History modal
        document.getElementById('closeHistoryBtn')?.addEventListener('click', () => this.hideHistoryModal());
        document.getElementById('clearHistoryBtn')?.addEventListener('click', () => this.clearHistory());
    }

    /**
     * Setup window events
     * @private
     * @returns {void}
     */
    setupWindowEvents() {
        window.addEventListener('resize', () => this.onWindowResize());
    }

    // ====================
    // GAME FLOW METHODS
    // ====================

    /**
     * Enter game from splash screen
     * @returns {void}
     */
    enterGame() {
        this.gameCore.audioService.playClick();
        
        const splashScreen = document.getElementById('splashScreen');
        const gameContainer = document.getElementById('gameContainer');
        
        if (splashScreen) {
            splashScreen.style.opacity = '0';
            splashScreen.style.transition = 'opacity 1s ease';
            splashScreen.classList.add('pointer-events-none');
        }
        
        setTimeout(() => {
            if (splashScreen) splashScreen.classList.add('hidden');
            if (gameContainer) {
                gameContainer.classList.remove('opacity-0', 'pointer-events-none');
                gameContainer.style.transition = 'opacity 1s ease';
                gameContainer.style.opacity = '1';
                // Ensure scene resizes to correct dimensions
                if (window.sceneManager) {
                    window.sceneManager.onWindowResize();
                    window.sceneManager.start();
                }
                
                // Stop splash character animation
                if (window.game && window.game.character) {
                    window.game.character.stop();
                }
            }
            this.updateUI();
        }, 1000);
    }

    /**
     * Retry WebGL initialization
     * @returns {void}
     */
    retryWebGL() {
        document.getElementById('webglError').classList.add('hidden');
        // Actual retry logic would be handled by main.js
    }

    /**
     * Start new game round
     * @returns {void}
     */
    startGame() {
        const result = this.gameCore.startGame();
        
        if (!result.success) {
            this.showMessage('Insufficient Funds', 'Please top up your wallet', 'loss');
            return;
        }
        
        this.gameCore.audioService.playClick();
        this.updateUI();
    }

    /**
     * Handle jump action
     * @returns {void}
     */
    handleJump() {
        const result = this.gameCore.handleJump();
        
        if (!result.success) {
            return;
        }
        
        if (window.sceneManager) {
            window.sceneManager.triggerJump(
                result.nextStep,
                result.isCrash,
                () => {
                    if (result.isCrash) {
                        this.onCrash();
                    } else {
                        this.onJumpSuccess(result.nextStep, result.nextMultiplier);
                    }
                }
            );
        }
        
        this.updateUI();
    }

    /**
     * Handle crash outcome
     * @private
     * @returns {void}
     */
    onCrash() {
        const crashInfo = this.gameCore.handleCrash();
        this.showMessage(crashInfo.message, crashInfo.subtext, 'loss');
        
        setTimeout(() => {
            this.gameCore.resetGame();
            this.hideNotification();
            this.updateUI();
            
            if (window.sceneManager) {
                window.sceneManager.resetScene();
            }
        }, 2500);
    }

    /**
     * Handle successful jump
     * @private
     * @param {number} step - New step index
     * @param {number} newMultiplier - New multiplier
     * @returns {void}
     */
    onJumpSuccess(step, newMultiplier) {
        this.gameCore.handleSuccess(step, newMultiplier);
        this.updateUI();
    }

    /**
     * Handle cashout action
     * @returns {void}
     */
    handleCashout() {
        const result = this.gameCore.handleCashout();
        
        if (!result.success) {
            return;
        }
        
        this.showMessage(result.message, result.subtext, 'win');
        
        setTimeout(() => {
            this.gameCore.resetGame();
            this.hideNotification();
            this.updateUI();
            
            if (window.sceneManager) {
                window.sceneManager.resetScene();
            }
        }, 3000);
    }

    // ====================
    // UI UPDATE METHODS
    // ====================

    /**
     * Update all UI elements
     * @returns {void}
     */
    updateUI() {
        const gameData = this.gameCore.getGameData();
        
        this.updateWallet(gameData.wallet);
        this.updateBetInput(gameData.currentBet);
        this.updateFundsWarning(gameData.currentBet, gameData.wallet);
        this.updateMultiplier(gameData.multiplier);
        this.updatePotentialWin();
        this.updateGameHUD(gameData.gameState);
        this.updateJumpButton(gameData.gameState);
        this.updateCashoutButton();
        this.updateBettingControls(gameData.gameState);
        this.updateMuteButton(gameData.muted);
    }

    /**
     * Update wallet display
     * @private
     * @param {number} wallet - Wallet amount
     * @returns {void}
     */
    updateWallet(wallet) {
        const walletElement = document.getElementById('walletBalance');
        if (walletElement) {
            walletElement.textContent = `🪙 ${wallet.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            })}`;
        }
    }

    /**
     * Update bet input value
     * @private
     * @param {number} currentBet - Current bet amount
     * @returns {void}
     */
    updateBetInput(currentBet) {
        const betInput = document.getElementById('betInput');
        if (betInput && document.activeElement !== betInput) {
            betInput.value = currentBet.toFixed(2);
        }
    }

    /**
     * Update insufficient funds warning
     * @private
     * @param {number} currentBet - Current bet
     * @param {number} wallet - Wallet amount
     * @returns {void}
     */
    updateFundsWarning(currentBet, wallet) {
        const warning = document.getElementById('insufficientFunds');
        if (!warning) return;
        
        if (currentBet > wallet) {
            warning.classList.remove('hidden');
        } else {
            warning.classList.add('hidden');
        }
    }

    /**
     * Update multiplier display
     * @private
     * @param {number} multiplier - Current multiplier
     * @returns {void}
     */
    updateMultiplier(multiplier) {
        const multiplierElement = document.getElementById('multiplierDisplay');
        if (multiplierElement) {
            multiplierElement.innerHTML = 
                `🪙 ${multiplier.toFixed(2)}<span class="text-2xl md:text-4xl lg:text-6xl text-violet-400 ml-1 glow-text-accent">x</span>`;
        }
    }

    /**
     * Update potential win display
     * @private
     * @returns {void}
     */
    updatePotentialWin() {
        const potentialWin = this.gameCore.getPotentialWin();
        const winElement = document.getElementById('potentialWin');
        if (winElement) {
            winElement.textContent = `🪙 ${potentialWin.toFixed(2)}`;
        }
    }

    /**
     * Update game HUD visibility
     * @private
     * @param {string} gameState - Current game state
     * @returns {void}
     */
    updateGameHUD(gameState) {
        const gameHUD = document.getElementById('gameHUD');
        if (!gameHUD) return;
        
        const isActive = gameState === 'PLAYING' || gameState === 'JUMPING';
        
        if (isActive) {
            gameHUD.classList.remove('opacity-0', 'z-0');
            gameHUD.classList.add('opacity-100', 'z-50');
        } else {
            gameHUD.classList.remove('opacity-100', 'z-50');
            gameHUD.classList.add('opacity-0', 'z-0');
        }
    }

    /**
     * Update jump button state
     * @private
     * @param {string} gameState - Current game state
     * @returns {void}
     */
    updateJumpButton(gameState) {
        const jumpBtn = document.getElementById('jumpBtn');
        const jumpText = document.getElementById('jumpText');
        
        if (!jumpBtn || !jumpText) return;
        
        if (gameState === 'JUMPING') {
            jumpBtn.disabled = true;
            jumpText.innerHTML = `
                <svg class="animate-spin h-4 w-4 md:h-5 md:w-5 text-slate-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                <span class="text-sm md:text-base">CLIMBING</span>
            `;
        } else {
            jumpBtn.disabled = false;
            jumpText.innerHTML = `Climb <i class="ph-bold ph-arrow-up-right text-sm md:text-base"></i>`;
        }
    }

    /**
     * Update cashout button state
     * @private
     * @returns {void}
     */
    updateCashoutButton() {
        const cashoutBtn = document.getElementById('cashoutBtn');
        if (!cashoutBtn) return;
        
        const canCashout = this.gameCore.canCashout();
        const potentialWin = this.gameCore.getPotentialWin();
        
        if (canCashout) {
            cashoutBtn.classList.remove('opacity-50');
            cashoutBtn.disabled = false;
            // Update button text with real-time win amount
            const winText = cashoutBtn.querySelector('#potentialWin');
            if (winText) {
                winText.textContent = `🪙 ${potentialWin.toFixed(2)}`;
            }
        } else {
            cashoutBtn.classList.add('opacity-50');
            cashoutBtn.disabled = true;
            // Reset win text if not playing
            const winText = cashoutBtn.querySelector('#potentialWin');
            if (winText) {
                winText.textContent = `🪙 0.00`;
            }
        }
    }

    /**
     * Update betting controls visibility
     * @private
     * @param {string} gameState - Current game state
     * @returns {void}
     */
    updateBettingControls(gameState) {
        const bettingControls = document.getElementById('bettingControls');
        if (!bettingControls) return;
        
        const isVisible = ['IDLE', 'CRASHED', 'CASHOUT'].includes(gameState);
        
        if (isVisible) {
            bettingControls.classList.remove('hidden');
        } else {
            bettingControls.classList.add('hidden');
        }
    }

    /**
     * Update mute button icon
     * @private
     * @param {boolean} isMuted - Mute state
     * @returns {void}
     */
    updateMuteButton(isMuted) {
        const muteBtn = document.getElementById('muteBtn');
        if (!muteBtn) return;
        
        if (isMuted) {
            muteBtn.innerHTML = '<i class="ph-bold ph-speaker-slash text-lg md:text-xl"></i>';
            muteBtn.title = "Unmute";
        } else {
            muteBtn.innerHTML = '<i class="ph-bold ph-speaker-high text-lg md:text-xl"></i>';
            muteBtn.title = "Mute";
        }
    }

    // ====================
    // HISTORY DISPLAY
    // ====================

    /**
     * Update history display
     * @returns {void}
     */
    updateHistoryDisplay() {
        const history = this.gameCore.history;
        
        if (history.length === 0) {
            this.showEmptyHistory();
            return;
        }
        
        this.updateDesktopHistory(history);
        this.updateMobileHistory(history);
    }

    /**
     * Show empty history state
     * @private
     * @returns {void}
     */
    showEmptyHistory() {
        const historyList = document.getElementById('historyList');
        const mobileHistoryList = document.getElementById('mobileHistoryList');
        
        if (historyList) {
            historyList.innerHTML = 
                '<div class="text-center text-slate-600/50 font-serif italic py-6">No hands played yet</div>';
        }
        
        if (mobileHistoryList) {
            mobileHistoryList.innerHTML = 
                '<div class="flex flex-col items-center justify-center h-full text-slate-500/50 font-serif italic">' +
                '<i class="ph-duotone ph-scroll text-4xl mb-2 opacity-50"></i><span>No hands played yet</span></div>';
        }
    }

    /**
     * Update desktop history table
     * @private
     * @param {Array<Object>} history - Game history
     * @returns {void}
     */
    updateDesktopHistory(history) {
        const historyList = document.getElementById('historyList');
        if (!historyList) return;
        
        let html = '<table class="w-full text-left border-collapse"><thead class="bg-slate-900/50 text-[10px] text-violet-400 uppercase tracking-wider font-sans">' +
                   '<tr><th class="p-3 font-normal">Time</th><th class="p-3 font-normal">Result</th><th class="p-3 font-normal text-right">Profit</th></tr></thead><tbody>';
        
        history.slice().reverse().forEach(entry => {
            html += this.createHistoryRow(entry);
        });
        
        html += '</tbody></table>';
        historyList.innerHTML = html;
    }

    /**
     * Update mobile history table
     * @private
     * @param {Array<Object>} history - Game history
     * @returns {void}
     */
    updateMobileHistory(history) {
        const mobileHistoryList = document.getElementById('mobileHistoryList');
        if (!mobileHistoryList) return;
        
        let html = '<table class="w-full text-left border-collapse"><thead class="bg-slate-900/80 text-[10px] text-violet-400 uppercase tracking-wider font-sans sticky top-0 backdrop-blur-md z-10 shadow-sm">' +
                   '<tr><th class="p-3 font-normal">Time</th><th class="p-3 font-normal">Result</th><th class="p-3 font-normal text-right">Profit</th></tr></thead><tbody class="divide-y divide-slate-800/30">';
        
        history.forEach(entry => {
            html += this.createHistoryRow(entry);
        });
        
        html += '</tbody></table>';
        mobileHistoryList.innerHTML = html;
    }

    /**
     * Create history table row
     * @private
     * @param {Object} entry - History entry
     * @returns {string} HTML table row
     */
    createHistoryRow(entry) {
        const time = new Date(entry.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
        
        const isWin = entry.type === 'win';
        const typeClass = isWin ? 'bg-cyan-500/20 text-cyan-300 glow-text-success' : 'bg-rose-500/20 text-rose-300 glow-text-danger';
        const profitClass = isWin ? 'text-violet-400 glow-text-accent' : 'text-slate-700';
        const profitSign = isWin ? '+' : '';
        
        return `
            <tr class="border-b border-slate-800/30 hover:bg-slate-800/30 transition-colors">
                <td class="p-3 text-xs text-slate-400 font-sans">${time}</td>
                <td class="p-3">
                    <span class="text-xs font-bold font-sans px-2 py-0.5 rounded ${typeClass}">
                        ${entry.multiplier.toFixed(2)}x
                    </span>
                </td>
                <td class="p-3 text-xs font-sans font-bold text-right ${profitClass}">
                    ${profitSign}${entry.amount.toFixed(2)}
                </td>
            </tr>
        `;
    }

    // ====================
    // NOTIFICATION METHODS
    // ====================

    /**
     * Show notification message
     * @param {string} text - Main message
     * @param {string} subtext - Subtext message
     * @param {'win'|'loss'|'neutral'} [type='neutral'] - Message type
     * @returns {void}
     */
    showMessage(text, subtext, type = 'neutral') {
        const modal = document.getElementById('notificationModal');
        if (!modal) return;
        
        // Clear previous timeout
        if (this.notificationTimeout) {
            clearTimeout(this.notificationTimeout);
        }
        
        modal.classList.remove('hidden');
        
        const modalContent = modal.querySelector('div');
        if (!modalContent) return;
        
        this.setNotificationStyle(modalContent, type);
        this.setNotificationContent(modalContent, text, subtext, type);
        
        if (type === 'neutral') {
            this.notificationTimeout = setTimeout(() => this.hideNotification(), 3000);
        }
    }

    /**
     * Set notification style based on type
     * @private
     * @param {HTMLElement} element - Modal content element
     * @param {'win'|'loss'|'neutral'} type - Message type
     * @returns {void}
     */
    setNotificationStyle(element, type) {
        const baseClasses = 'pointer-events-auto w-[90%] max-w-[400px] text-center p-8 rounded-xl backdrop-blur-xl border shadow-2xl animate-bounce-in flex flex-col items-center gap-2';
        
        switch (type) {
            case 'win':
                element.className = `🪙 ${baseClasses} bg-slate-900/90 border-violet-500/50 shadow-[0_0_50px_rgba(168,85,247,0.3)]`;
                break;
            case 'loss':
                element.className = `🪙 ${baseClasses} bg-rose-950/90 border-rose-500/30 shadow-[0_0_50px_rgba(251,113,133,0.3)]`;
                break;
            default:
                element.className = `🪙 ${baseClasses} glass-panel border-slate-700 shadow-[0_0_50px_rgba(0,0,0,0.5)]`;
        }
    }

    /**
     * Set notification content
     * @private
     * @param {HTMLElement} element - Modal content element
     * @param {string} text - Main message
     * @param {string} subtext - Subtext message
     * @param {'win'|'loss'|'neutral'} type - Message type
     * @returns {void}
     */
    setNotificationContent(element, text, subtext, type) {
        switch (type) {
            case 'win':
                element.innerHTML = `
                    <div class="text-violet-400 text-4xl mb-2 filter drop-shadow-[0_0_10px_rgba(168,85,247,0.8)]"><i class="ph-fill ph-trophy"></i></div>
                    <span class="text-3xl font-serif font-bold text-white glow-text-accent">${text}</span>
                    <span class="text-sm font-sans uppercase tracking-widest text-violet-400 font-bold glow-text-accent">${subtext}</span>
                `;
                break;
            case 'loss':
                element.innerHTML = `
                    ${subtext ? '<div class="text-rose-400 text-4xl mb-2 filter drop-shadow-[0_0_10px_rgba(251,113,133,0.8)]"><i class="ph-fill ph-warning-octagon"></i></div>' : ''}
                    <span class="text-3xl font-serif font-bold text-white glow-text-danger">${text}</span>
                    ${subtext ? `<span class="text-sm font-sans uppercase tracking-widest text-rose-400 font-bold glow-text-danger">${subtext}</span>` : ''}
                `;
                break;
            default:
                element.innerHTML = `
                    <span class="text-3xl font-serif font-bold text-white">${text}</span>
                    <span class="text-sm font-sans uppercase tracking-widest text-violet-300 glow-text-accent">${subtext}</span>
                `;
        }
    }

    /**
     * Hide notification modal
     * @returns {void}
     */
    hideNotification() {
        const modal = document.getElementById('notificationModal');
        if (modal) {
            modal.classList.add('hidden');
        }
        
        if (this.notificationTimeout) {
            clearTimeout(this.notificationTimeout);
            this.notificationTimeout = null;
        }
    }

    // ====================
    // BETTING CONTROLS
    // ====================

    /**
     * Set bet amount
     * @param {number} value - Bet amount
     * @returns {void}
     */
    setBet(value) {
        this.gameCore.setBet(value);
        this.updateUI();
    }

    /**
     * Adjust bet by type
     * @param {string} type - Adjustment type
     * @returns {void}
     */
    adjustBet(type) {
        this.gameCore.audioService.playClick();
        this.gameCore.adjustBet(type);
        this.updateUI();
    }

    /**
     * Reset wallet balance
     * @returns {void}
     */
    resetBalance() {
        const result = this.gameCore.resetBalance();
        this.gameCore.audioService.playClick();
        this.showMessage(result.message, result.subtext, 'neutral');
        this.updateUI();
    }

    // ====================
    // MODAL METHODS
    // ====================

    /**
     * Show rules modal
     * @returns {void}
     */
    showRules() {
        document.getElementById('rulesModal')?.classList.remove('hidden');
    }

    /**
     * Hide rules modal
     * @returns {void}
     */
    hideRules() {
        document.getElementById('rulesModal')?.classList.add('hidden');
    }

    /**
     * Show history modal
     * @returns {void}
     */
    showHistoryModal() {
        this.updateHistoryDisplay();
        document.getElementById('historyModal')?.classList.remove('hidden');
    }

    /**
     * Hide history modal
     * @returns {void}
     */
    hideHistoryModal() {
        document.getElementById('historyModal')?.classList.add('hidden');
    }

    /**
     * Clear game history
     * @returns {void}
     */
    clearHistory() {
        this.gameCore.audioService.playClick();
        this.gameCore.clearHistory();
        this.updateHistoryDisplay();
        this.hideHistoryModal();
    }

    /**
     * Toggle mute state
     * @returns {boolean} New mute state
     */
    toggleMute() {
        const isMuted = this.gameCore.audioService.toggleMute();
        this.updateUI();
        return isMuted;
    }

    // ====================
    // UTILITY METHODS
    // ====================

    /**
     * Handle window resize
     * @returns {void}
     */
    onWindowResize() {
        this.isMobile = window.innerWidth < 768;
        if (window.sceneManager) {
            window.sceneManager.onWindowResize();
        }
    }
}
