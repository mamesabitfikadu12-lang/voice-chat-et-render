/**
 * ui.js — UI Management Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Responsible for:
 *   • Splash screen lifecycle
 *   • Injecting the main game HTML scaffold
 *   • Wiring DOM event listeners for all controls
 *   • Syncing DOM state to gameState (updateUI)
 *   • Showing all modals (Bet, Refill, How-To)
 *   • Toast notifications
 *   • getMultiplierColor() helper used by the renderer
 * ─────────────────────────────────────────────────────────────────────────────
 */
const UI = {

    /* ── References ─────────────────────────────────────────────────────── */
    gameContainer: null,
    splashScreen:  null,
    canvas:        null,   // HTMLCanvasElement — shared with Physics.render()
    ctx:           null,   // CanvasRenderingContext2D — shared with Physics.render()

    /* ── Initialisation ──────────────────────────────────────────────────── */

    /**
     * Entry point. Grabs the root container and starts the splash sequence.
     * Called once on DOMContentLoaded.
     */
    init() {
        this.gameContainer = document.getElementById('game-container');
        this.showSplashScreen();
    },

    /* ── Splash Screen ────────────────────────────────────────────────────── */

    /**
     * Creates and animates the loading splash overlay.
     * After ~1.4 s it fades out, then mounts the main game and boots Physics.
     */
    showSplashScreen() {
        this.splashScreen = document.createElement('div');
        this.splashScreen.className = 'splash-screen';
        this.splashScreen.innerHTML = `
            <div class="splash-wrapper">
                <div class="splash-logo-container">
                    <h1 class="splash-logo-text">PLINKO</h1>
                </div>
                <div class="splash-progress-track">
                    <div id="splash-progress" class="splash-progress-bar"></div>
                </div>
            </div>
        `;
        this.gameContainer.appendChild(this.splashScreen);

        /* Advance the progress bar from 0 → 100 % over ~1 s */
        let progress = 0;
        const progressInterval = setInterval(() => {
            progress += 2;
            const bar = document.getElementById('splash-progress');
            if (bar) bar.style.width = `🪙 ${progress}%`;
            if (progress >= 100) clearInterval(progressInterval);
        }, 20);

        /* After 1.4 s: fade out the splash, then mount game + physics */
        setTimeout(() => {
            this.splashScreen.style.opacity = '0';
            this.splashScreen.style.pointerEvents = 'none';
            setTimeout(() => {
                if (this.splashScreen.parentNode) {
                    this.gameContainer.removeChild(this.splashScreen);
                }
                this.showMainGame();
                Physics.init();
            }, 500);
        }, 1400);
    },

    /* ── Main Game Scaffold ───────────────────────────────────────────────── */

    /**
     * Injects the complete game HTML into #game-container, then calls
     * setupEventListeners() and stores canvas/ctx references.
     */
    showMainGame() {
        this.gameContainer.innerHTML = `

            <!-- ── Header: How-To, Balance, Risk Selector ──────────────── -->
            <div class="hdr-container">
                <div class="hdr-left">
                    <button id="how-to-btn" class="btn-rule">?</button>

                    <button id="refill-btn" class="btn-balance">
                        <span class="balance-content">
                            <span id="balance-display" class="balance-value">
                                ${gameState.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT
                            </span>
                            <span class="balance-plus-icon">+</span>
                        </span>
                    </button>
                </div>

                <div class="risk-section">
                    <span class="risk-label">Risk level</span>
                    <div class="risk-container">
                        <button data-risk="high"   class="btn-risk ${gameState.riskLevel === 'high'   ? 'btn-risk-high-active'   : 'btn-risk-inactive'}">high</button>
                        <button data-risk="normal" class="btn-risk ${gameState.riskLevel === 'normal' ? 'btn-risk-normal-active' : 'btn-risk-inactive'}">regular</button>
                        <button data-risk="low"    class="btn-risk ${gameState.riskLevel === 'low'    ? 'btn-risk-low-active'    : 'btn-risk-inactive'}">low</button>
                    </div>
                </div>
            </div>

            <!-- ── Canvas Board ─────────────────────────────────────────── -->
            <div class="game-area">
                <div class="canvas-wrapper">
                    <canvas id="game-canvas" width="500" height="650" class="game-canvas"></canvas>
                </div>
            </div>

            <!-- ── Bottom Controls ──────────────────────────────────────── -->
            <div class="controls-section">

                <!-- Row count selector (8-16) -->
                <div class="rows-selector-bar">
                    <span class="rows-label">Rows</span>
                    <div class="row-selector-container no-scrollbar">
                        ${[8, 9, 10, 11, 12, 13, 14, 15, 16].map(l => `
                            <button data-lines="${l}" class="row-btn ${gameState.lines === l ? 'row-btn-active' : ''}">${l}</button>
                        `).join('')}
                    </div>
                </div>

                <!-- Bet capsule | Play button | Auto capsule -->
                <div class="bottom-controls-row">

                    <!-- Bet amount display + open-modal trigger -->
                    <div class="control-capsule bet-capsule">
                        <div class="bet-info">
                            <span class="bet-label-tag">Bet Amount</span>
                            <span id="bet-display" class="bet-display-value ${gameState.betAmount > gameState.balance ? 'bet-insufficient' : ''}">
                                ${gameState.betAmount.toLocaleString()} BDT
                            </span>
                        </div>
                        <button id="bet-modal-btn" class="coin-btn">
                            <span class="coin-icon-lines"></span>
                        </button>
                    </div>

                    <!-- Central play button -->
                    <div class="play-btn-circle-bay">
                        <button id="play-btn" class="play-btn-inner ${gameState.isAutoPlaying ? 'play-btn-disabled' : ''}">
                            <span class="play-triangle-icon"></span>
                        </button>
                    </div>

                    <!-- Auto-play toggle + rounds picker trigger -->
                    <div class="control-capsule auto-capsule">
                        <button id="auto-menu-btn" class="auto-btn-inner ${gameState.isAutoPlaying ? 'auto-active' : ''}">
                            <svg width="18" height="18" viewBox="0 0 24 24" class="sync-icon">
                                <polyline points="23 4 23 10 17 10"></polyline>
                                <polyline points="1 20 1 14 7 14"></polyline>
                                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path>
                            </svg>
                        </button>

                        <div class="auto-toggle-container">
                            <div id="auto-toggle" class="auto-slide-toggle">
                                <div class="auto-slide-knob ${gameState.isAutoPlaying ? 'auto-slide-active' : ''}"></div>
                            </div>
                        </div>
                    </div>

                </div>
            </div>
        `;

        /* Grab canvas references for the Physics renderer */
        this.canvas = document.getElementById('game-canvas');
        this.ctx    = this.canvas.getContext('2d');

        this.setupEventListeners();
    },

    /* ── Event Listeners ─────────────────────────────────────────────────── */

    /**
     * Attaches all interactive DOM listeners after the scaffold is mounted.
     * Delegated where possible to minimise re-registration on UI refreshes.
     */
    setupEventListeners() {

        /* Risk level buttons */
        document.querySelectorAll('[data-risk]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (Physics.balls && Physics.balls.length > 0) {
                    this.showNotification("Cannot change risk level while balls are falling!");
                    return;
                }
                gameState.riskLevel = btn.getAttribute('data-risk');
                this.updateUI();
            });
        });

        /* Row count buttons */
        document.querySelectorAll('[data-lines]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (Physics.balls && Physics.balls.length > 0) {
                    this.showNotification("Cannot change row count while balls are falling!");
                    return;
                }
                gameState.lines = parseInt(btn.getAttribute('data-lines'));
                this.updateUI();
                Physics.resetBoard();
            });
        });

        /* How-to modal trigger */
        document.getElementById('how-to-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.showHowToModal();
        });

        /* Balance / refill modal trigger */
        document.getElementById('refill-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.showRefillModal();
        });

        /* Bet modal trigger (coin icon) */
        document.getElementById('bet-modal-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.showBetModal();
        });

        /* Play button — single drop */
        document.getElementById('play-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            Logic.handlePlay();
        });

        /* Auto menu popup toggle */
        document.getElementById('auto-menu-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            gameState.showAutoMenu = !gameState.showAutoMenu;
            this.updateUI();
        });

        /* Auto-play toggle switch */
        document.getElementById('auto-toggle').addEventListener('click', (e) => {
            e.stopPropagation();
            Logic.toggleAutoPlay();
        });

        /* Clicking outside the auto menu closes it */
        this.gameContainer.addEventListener('click', () => {
            if (gameState.showAutoMenu) {
                gameState.showAutoMenu = false;
                this.updateUI();
            }
        });
    },

    /* ── Reactive UI Sync ────────────────────────────────────────────────── */

    /**
     * Reads gameState and pushes all derived values back into the DOM.
     * Call this after any state mutation that should be reflected visually.
     */
    updateUI() {
        /* Balance display */
        const balEl = document.getElementById('balance-display');
        if (balEl) {
            balEl.textContent = `🪙 ${gameState.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} BDT`;
        }

        /* Bet amount display + insufficient colour */
        const betEl = document.getElementById('bet-display');
        if (betEl) {
            betEl.textContent = `🪙 ${gameState.betAmount.toLocaleString()} BDT`;
            betEl.className   = `bet-display-value ${gameState.betAmount > gameState.balance ? 'bet-insufficient' : ''}`;
        }

        const hasActiveBalls = Physics.balls && Physics.balls.length > 0;

        /* Risk buttons — active state + disabled-while-balls-falling */
        document.querySelectorAll('[data-risk]').forEach(btn => {
            const r   = btn.getAttribute('data-risk');
            let   cls = `btn-risk ${gameState.riskLevel === r ? `btn-risk-🪙 ${r}-active` : 'btn-risk-inactive'}`;
            if (hasActiveBalls) cls += ' btn-risk-disabled';
            btn.className = cls;
        });

        /* Row buttons — active state + disabled-while-balls-falling */
        document.querySelectorAll('[data-lines]').forEach(btn => {
            const l   = parseInt(btn.getAttribute('data-lines'));
            let   cls = `row-btn ${gameState.lines === l ? 'row-btn-active' : ''}`;
            if (hasActiveBalls) cls += ' row-btn-disabled';
            btn.className = cls;
        });

        /* Auto toggle knob position */
        const knob = document.querySelector('.auto-slide-knob');
        if (knob) {
            knob.classList.toggle('auto-slide-active', gameState.isAutoPlaying);
        }

        /* Auto icon button active tint */
        const autoBtn = document.getElementById('auto-menu-btn');
        if (autoBtn) {
            autoBtn.classList.toggle('auto-active', gameState.isAutoPlaying);
        }

        /* Play button disabled during auto-play */
        const playBtn = document.getElementById('play-btn');
        if (playBtn) {
            playBtn.classList.toggle('play-btn-disabled', gameState.isAutoPlaying);
        }

        /* Auto rounds popup: inject or remove */
        if (gameState.showAutoMenu) {
            const capsule = document.querySelector('.auto-capsule');
            if (capsule && !document.getElementById('auto-menu')) {
                const menu   = document.createElement('div');
                menu.id        = 'auto-menu';
                menu.className = 'auto-menu';
                menu.innerHTML = [5, 10, 25, 50, 999999].map(r => `
                    <button data-rounds="${r}" class="auto-menu-btn">${r > 1000 ? '∞' : r}</button>
                `).join('');

                /* Attach click handlers after insertion */
                setTimeout(() => {
                    menu.querySelectorAll('[data-rounds]').forEach(el => {
                        el.addEventListener('click', (ev) => {
                            ev.stopPropagation();
                            Logic.startAutoRounds(parseInt(el.getAttribute('data-rounds')));
                        });
                    });
                }, 0);

                capsule.appendChild(menu);
            }
        } else {
            const existing = document.getElementById('auto-menu');
            if (existing) existing.remove();
        }
    },

    /* ── Toast Notifications ─────────────────────────────────────────────── */

    /**
     * Displays a dismissing toast at the top of the screen.
     * @param {string} msg  - Text to display
     * @param {string} type - 'error' (default) or 'success'
     */
    showNotification(msg, type = 'error') {
        /* Remove any existing toast first */
        const current = document.querySelector('.notification');
        if (current) current.remove();

        const container = document.createElement('div');
        container.className = 'notification';
        container.innerHTML = `
            <div class="toast-box ${type === 'error' ? 'toast-error' : 'toast-success'}">
                <span class="toast-text">${msg}</span>
            </div>
        `;
        document.body.appendChild(container);

        /* Auto-dismiss after 2.5 s */
        setTimeout(() => {
            if (container.parentNode) container.remove();
        }, 2500);
    },

    /* ── Modals ──────────────────────────────────────────────────────────── */

    /**
     * Bet Amount Modal
     * Allows the player to type or quick-select a stake.
     * Updates gameState.betAmount in real time.
     */
    showBetModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" onclick="event.stopPropagation()">
                <button id="close-bet-modal" class="modal-close-x">✕</button>
                <div class="modal-title">Place a Bet</div>

                <div class="modal-input-row">
                    <div class="modal-input-wrapper">
                        <input id="bet-input" type="number" class="modal-input"
                            value="${gameState.betAmount === 0 ? '' : gameState.betAmount}"
                            placeholder="0">
                        <span class="input-currency-tag">BDT</span>
                    </div>
                    <button id="clear-bet" class="btn-clear-modal">✕</button>
                </div>

                <!-- Balance warning (shown when betAmount > balance) -->
                <div id="modal-warning" class="insufficient-warning ${gameState.betAmount > gameState.balance ? '' : 'hidden-warning'}">
                    Insufficient Balance
                </div>

                <!-- Quick-add preset buttons -->
                <div class="quick-select-grid">
                    ${[20, 100, 300, 800, 3000, 10000].map(amt => `
                        <button data-add="${amt}"
                            class="quick-btn ${gameState.betAmount + amt > gameState.balance ? 'quick-btn-disabled' : ''}"
                            ${gameState.betAmount + amt > gameState.balance ? 'disabled' : ''}>
                            <span class="plus-sign">+</span>${amt}
                        </button>
                    `).join('')}
                </div>

                <button id="confirm-bet" class="btn-modal-primary"
                    ${gameState.betAmount > gameState.balance || gameState.betAmount <= 0 ? 'disabled' : ''}>
                    Confirm Bet
                </button>
            </div>
        `;
        document.body.appendChild(modal);

        /* Grab references */
        const closeBtn  = document.getElementById('close-bet-modal');
        const clearBtn  = document.getElementById('clear-bet');
        const input     = document.getElementById('bet-input');
        const confirmBtn = document.getElementById('confirm-bet');
        const warning   = document.getElementById('modal-warning');

        /**
         * Validates the current bet value and updates warning / confirm state.
         * Also toggles quick-add buttons that would exceed balance.
         * @param {number} v - current bet value
         */
        const validate = (v) => {
            if (v > gameState.balance)  { warning.classList.remove('hidden-warning'); confirmBtn.disabled = true; }
            else if (v <= 0)            { warning.classList.add('hidden-warning');    confirmBtn.disabled = true; }
            else                        { warning.classList.add('hidden-warning');    confirmBtn.disabled = false; }

            document.querySelectorAll('[data-add]').forEach(btn => {
                const extra = parseInt(btn.getAttribute('data-add'));
                const over  = v + extra > gameState.balance;
                btn.classList.toggle('quick-btn-disabled', over);
                btn.disabled = over;
            });
        };

        closeBtn.addEventListener('click', () => modal.remove());

        /* Clear button resets bet to 0 */
        clearBtn.addEventListener('click', () => {
            gameState.betAmount = 0;
            input.value = '';
            UI.updateUI();
            validate(0);
        });

        /* Live input sync */
        input.addEventListener('input', (e) => {
            const num = parseFloat(e.target.value) || 0;
            gameState.betAmount = num;
            UI.updateUI();
            validate(num);
        });

        /* Quick-add preset buttons */
        document.querySelectorAll('[data-add]').forEach(btn => {
            btn.addEventListener('click', () => {
                gameState.betAmount += parseInt(btn.getAttribute('data-add'));
                input.value = gameState.betAmount;
                UI.updateUI();
                validate(gameState.betAmount);
            });
        });

        confirmBtn.addEventListener('click', () => modal.remove());
        modal.addEventListener('click', ()   => modal.remove());
    },

    /**
     * Refill / Set Balance Modal
     * Lets the player enter a custom balance or pick a preset.
     */
    showRefillModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content" onclick="event.stopPropagation()">
                <button id="close-refill-modal" class="modal-close-x">✕</button>
                <div class="modal-title">Set Balance</div>

                <div class="modal-input-wrapper">
                    <input id="refill-input" type="number" class="modal-input"
                        value="${gameState.refillAmount}" placeholder="Amount...">
                    <span class="input-currency-tag">BDT</span>
                </div>

                <!-- Preset amounts -->
                <div class="quick-select-grid">
                    ${[500, 1000, 2500, 5000, 10000, 50000].map(amt => `
                        <button data-amount="${amt}" class="quick-btn">${amt.toLocaleString()}</button>
                    `).join('')}
                </div>

                <button id="confirm-refill" class="btn-modal-primary">Set Balance</button>
            </div>
        `;
        document.body.appendChild(modal);

        const closeBtn   = document.getElementById('close-refill-modal');
        const input      = document.getElementById('refill-input');
        const confirmBtn = document.getElementById('confirm-refill');

        closeBtn.addEventListener('click', () => modal.remove());

        /* Keep staged refill value in sync as user types */
        input.addEventListener('input', (e) => {
            gameState.refillAmount = e.target.value;
        });

        /* Preset buttons fill the input */
        document.querySelectorAll('[data-amount]').forEach(btn => {
            btn.addEventListener('click', () => {
                const amt = btn.getAttribute('data-amount');
                gameState.refillAmount = amt;
                input.value = amt;
            });
        });

        /* Apply the staged amount as the new balance */
        confirmBtn.addEventListener('click', () => {
            const amt = parseFloat(gameState.refillAmount);
            if (isNaN(amt) || amt <= 0) {
                this.showNotification("Invalid refill amount!");
                return;
            }
            gameState.balance = amt;
            this.showNotification(`Balance set to ${amt.toLocaleString()} BDT!`, 'success');
            this.updateUI();
            modal.remove();
            gameState.refillAmount = '1000';
        });

        modal.addEventListener('click', () => modal.remove());
    },

    /**
     * How-To-Play Modal
     * Static instructional content with four step cards.
     */
    showHowToModal() {
        const modal = document.createElement('div');
        modal.className = 'modal-overlay';
        modal.innerHTML = `
            <div class="modal-content modal-howto-content" onclick="event.stopPropagation()">
                <button id="close-howto-modal" class="modal-close-x">✕</button>
                <div class="modal-title">How to Play</div>

                <div class="howto-scrollable">
                    <div class="howto-card tag-cyan">
                        <div class="howto-heading"><span class="howto-step">1</span>PLACE YOUR BET</div>
                        <p class="howto-text">Choose your stake BDT using plus-chip quick buttons to define stakes.</p>
                    </div>
                    <div class="howto-card tag-yellow">
                        <div class="howto-heading"><span class="howto-step">2</span>ROWS & RISK SELECTION</div>
                        <p class="howto-text">Determine the peg depth (8–16) and risk mode. High variance risks yield enormous multipliers!</p>
                    </div>
                    <div class="howto-card tag-green">
                        <div class="howto-heading"><span class="howto-step">3</span>DROP BALL</div>
                        <p class="howto-text">Press the centralized play button and watch your physics-run clay ball drop.</p>
                    </div>
                    <div class="howto-card tag-purple">
                        <div class="howto-heading"><span class="howto-step">4</span>AUTOMATION</div>
                        <p class="howto-text">Access dynamic rounds toggles for non-stop autonomous play loops.</p>
                    </div>
                </div>

                <button id="close-howto" class="btn-modal-primary mt-layout">Got It!</button>
            </div>
        `;
        document.body.appendChild(modal);

        document.getElementById('close-howto-modal').addEventListener('click', () => modal.remove());
        document.getElementById('close-howto').addEventListener('click',        () => modal.remove());
        modal.addEventListener('click', () => modal.remove());
    },

    /* ── Multiplier Colour Helper ─────────────────────────────────────────── */

    /**
     * Returns a colour object for a multiplier slot based on its distance
     * from the centre of the slot array.
     *
     * @param {number} index  - Slot index
     * @param {number} total  - Total number of slots
     * @returns {{ fill, top, bottom, text }}
     */
    getMultiplierColor(index, total) {
        const center = (total - 1) / 2;
        const dist   = Math.abs(index - center) / center;

        /* Outer edge — red (highest multipliers) */
        if (dist > 0.8) return { fill: '#ff1e56', top: '#ff8fa3', bottom: '#b40026', text: '#ffffff' };

        /* Second band — orange */
        if (dist > 0.6) return { fill: '#ff9e00', top: '#ffd000', bottom: '#cc5a01', text: '#ffffff' };

        /* Third band — purple */
        if (dist > 0.4) return { fill: '#9d4edd', top: '#e0aaff', bottom: '#5a189a', text: '#ffffff' };

        /* Fourth band — teal */
        if (dist > 0.2) return { fill: '#20e3b2', top: '#7cf2d5', bottom: '#008c66', text: '#0b3d33' };

        /* Centre — lavender (lowest multipliers) */
        return { fill: '#ebdffd', top: '#ffffff', bottom: '#bfa5e5', text: '#5d2682' };
    }
};
