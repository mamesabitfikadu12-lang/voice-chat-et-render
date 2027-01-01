/**
 * Casino Rock Paper Scissors — Game Controller
 * ------------------------------------------------------------------
 * Flow:  BOOT -> BETTING -> SELECTING -> BATTLE -> RESULT -> BETTING
 *
 * Every timer the game starts is registered with the Timers helper so
 * a state change can cancel all pending work. This is what prevents a
 * leftover callback from a finished round resetting the arena in the
 * middle of the next one.
 */
(function (global) {
    'use strict';

    var CONFIG = global.GAME_CONFIG;
    var Engine = global.CasinoEngine;
    var Sound = global.SoundEngine;
    var Loader = global.AssetLoader;

    /* ==============================================================
     * 1. UTILITIES
     * ============================================================ */

    var prefersReducedMotion = global.matchMedia
        ? global.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;

    function $(id) {
        var el = document.getElementById(id);
        if (!el && global.console && console.warn) {
            console.warn('[Game] Missing element #' + id);
        }
        return el;
    }

    function roundTo(value, decimals) {
        var factor = Math.pow(10, decimals);
        return Math.round(value * factor) / factor;
    }

    function formatCurrency(value) {
        return '🪙 ' + Number(value || 0).toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatMultiplier(value) {
        // 1.96 -> "1.96x", 125.44 -> "125.44x", 8 -> "8x"
        var str = value % 1 === 0 ? String(value) : value.toFixed(2);
        return str + '\u00D7';
    }

    /** Storage that degrades silently when unavailable. */
    var Store = {
        get: function (key) {
            try { return global.localStorage.getItem(key); }
            catch (e) { return null; }
        },
        set: function (key, value) {
            try { global.localStorage.setItem(key, value); }
            catch (e) { /* session-only */ }
        }
    };

    /**
     * Tracked timers. Nothing in this game calls setTimeout directly.
     */
    var Timers = {
        _timeouts: [],
        _intervals: [],
        after: function (ms, fn) {
            var id = global.setTimeout(function () {
                Timers._timeouts = Timers._timeouts.filter(function (t) { return t !== id; });
                fn();
            }, ms);
            this._timeouts.push(id);
            return id;
        },
        every: function (ms, fn) {
            var id = global.setInterval(fn, ms);
            this._intervals.push(id);
            return id;
        },
        clear: function (id) {
            global.clearTimeout(id);
            global.clearInterval(id);
            this._timeouts = this._timeouts.filter(function (t) { return t !== id; });
            this._intervals = this._intervals.filter(function (t) { return t !== id; });
        },
        clearAll: function () {
            this._timeouts.forEach(global.clearTimeout);
            this._intervals.forEach(global.clearInterval);
            this._timeouts = [];
            this._intervals = [];
        }
    };

    /* ==============================================================
     * 2. STATE
     * ============================================================ */

    var STATE = {
        BOOT: 'BOOT',
        BETTING: 'BETTING',
        SELECTING: 'SELECTING',
        BATTLE: 'BATTLE',
        RESULT: 'RESULT'
    };

    var state = STATE.BOOT;
    var gameMode = 'single';                 // 'single' | 'victory'

    var walletBalance = CONFIG.wallet.startingBalance;
    var activeBet = 0;
    var selectedHand = null;

    // Victory streak
    var streakActive = false;
    var streakStep = 0;                      // rung being attempted next
    var streakStake = 0;
    var streakPayout = 0;

    // Session stats — profit is always (returned - staked), never guessed
    var stats = { rounds: 0, wins: 0, staked: 0, returned: 0 };

    var LADDER = CONFIG.math.victoryLadder;

    /* ==============================================================
     * 3. DOM
     * ============================================================ */

    var dom = {};

    function cacheDom() {
        dom.loader = $('boot-loader');
        dom.loaderBar = $('boot-progress-bar');
        dom.loaderPct = $('boot-progress-text');

        dom.wallet = $('wallet-display');
        dom.refillBtn = $('refill-btn');
        dom.soundBtn = $('sound-toggle-btn');

        dom.handsStage = $('hands-display-stage');
        dom.battleStage = $('battle-stage');
        dom.handItems = Array.prototype.slice.call(
            document.querySelectorAll('.pure-hand-item')
        );

        dom.robotWrapper = $('robot-wrapper');
        dom.playerWrapper = $('player-wrapper');
        dom.robotHand = $('robot-hand-inner');
        dom.playerHand = $('player-hand-inner');

        dom.stageHint = $('stage-hint');
        dom.streakReadout = $('streak-readout');

        dom.ladderBar = $('victory-ladder-bar');

        dom.modeSingle = $('mode-single-btn');
        dom.modeVictory = $('mode-victory-btn');

        dom.betInput = $('bet-input');
        dom.btnMinus = $('btn-minus');
        dom.btnPlus = $('btn-plus');
        dom.playBtn = $('place-bet-btn');
        dom.playLabel = $('play-btn-label');
        dom.cashoutBtn = $('cashout-btn');
        dom.cashoutLabel = $('cashout-btn-label');

        dom.helpBtn = $('how-to-play-btn');
        dom.rulesModal = $('rules-modal');
        dom.closeRules = $('close-rules-btn');

        dom.toast = $('toast-notification');
        dom.toastTitle = $('toast-title');
        dom.toastSubtitle = $('toast-subtitle');

        dom.statRounds = $('stat-rounds');
        dom.statWins = $('stat-wins');
        dom.statProfit = $('stat-profit');

        dom.rulesSingle = $('rules-single-copy');
        dom.rulesLadder = $('rules-ladder-copy');
    }

    /**
     * The rules text is generated from config, so edited payouts can
     * never contradict what the player is told.
     */
    function renderRulesCopy() {
        if (dom.rulesSingle) {
            var mult = CONFIG.math.singleMultiplier;
            var odds = Engine.calculateProbabilities('single', 0);
            dom.rulesSingle.textContent =
                'Place a stake, pick a hand, and win ' + formatMultiplier(mult) +
                ' your stake if you beat the dealer — a ' +
                (odds.pWin * 100).toFixed(2) + '% chance at ' +
                (odds.targetRTP * 100).toFixed(1) + '% RTP.';
        }

        if (dom.rulesLadder) {
            dom.rulesLadder.textContent = LADDER.map(formatMultiplier).join('  \u2192  ');
        }
    }

    /* ==============================================================
     * 4. WALLET
     * ============================================================ */

    function loadWallet() {
        if (!CONFIG.wallet.persist) return;
        var saved = parseFloat(Store.get(CONFIG.wallet.storageKey));
        if (isFinite(saved) && saved >= 0) {
            walletBalance = Math.min(saved, CONFIG.wallet.maxBalance);
        }
    }

    function saveWallet() {
        if (!CONFIG.wallet.persist) return;
        Store.set(CONFIG.wallet.storageKey, String(roundTo(walletBalance, 2)));
    }

    /** Remove a stake from the wallet and record it. */
    function stake(amount) {
        walletBalance = roundTo(walletBalance - amount, 2);
        stats.staked = roundTo(stats.staked + amount, 2);
        onWalletChanged();
    }

    /** Pay winnings into the wallet and record them. */
    function credit(amount) {
        if (amount <= 0) return;
        walletBalance = roundTo(
            Math.min(walletBalance + amount, CONFIG.wallet.maxBalance), 2
        );
        stats.returned = roundTo(stats.returned + amount, 2);
        onWalletChanged();
    }

    function onWalletChanged() {
        saveWallet();
        renderWallet();
        renderStats();
        renderControls();
    }

    function renderWallet() {
        if (dom.wallet) dom.wallet.textContent = formatCurrency(walletBalance);
    }

    function renderStats() {
        var profit = roundTo(stats.returned - stats.staked, 2);
        if (dom.statRounds) dom.statRounds.textContent = String(stats.rounds);
        if (dom.statWins) {
            dom.statWins.textContent = stats.rounds
                ? stats.wins + ' (' + Math.round((stats.wins / stats.rounds) * 100) + '%)'
                : '0';
        }
        if (dom.statProfit) {
            dom.statProfit.textContent = (profit >= 0 ? '+' : '\u2212') +
                formatCurrency(Math.abs(profit));
            dom.statProfit.classList.toggle('is-positive', profit > 0);
            dom.statProfit.classList.toggle('is-negative', profit < 0);
        }
    }

    /* ==============================================================
     * 5. BET INPUT
     * ============================================================ */

    function readBet() {
        var value = parseFloat(dom.betInput ? dom.betInput.value : '');
        return isFinite(value) ? value : 0;
    }

    /** Highest stake the player can currently place. */
    function betCeiling() {
        return Math.min(CONFIG.bet.max, Math.max(CONFIG.bet.min, walletBalance));
    }

    function clampBet(value) {
        var n = parseFloat(value);
        if (!isFinite(n) || n <= 0) n = CONFIG.bet.min;
        n = Math.min(n, betCeiling());
        n = Math.max(CONFIG.bet.min, n);
        return roundTo(n, CONFIG.bet.decimals);
    }

    /** Write a clamped value back into the field. */
    function setBet(value) {
        if (!dom.betInput) return;
        dom.betInput.value = String(clampBet(value));
        renderControls();
    }

    function betIsPlayable() {
        var bet = readBet();
        return bet >= CONFIG.bet.min && bet <= walletBalance && bet <= CONFIG.bet.max;
    }

    /* ==============================================================
     * 6. VICTORY LADDER
     * ============================================================ */

    /** Build the rungs from config so the UI can never disagree with the maths. */
    function buildLadder() {
        if (!dom.ladderBar) return;
        dom.ladderBar.innerHTML = '';

        LADDER.forEach(function (multiplier, index) {
            var pill = document.createElement('div');
            pill.className = 'multiplier-pill';
            pill.setAttribute('data-index', String(index));
            pill.textContent = formatMultiplier(multiplier);
            dom.ladderBar.appendChild(pill);
        });
    }

    function scrollPillIntoView(pill) {
        if (!dom.ladderBar || !pill) return;
        var target = pill.offsetLeft - (dom.ladderBar.clientWidth / 2) + (pill.offsetWidth / 2);
        var left = Math.max(0, target);

        if (dom.ladderBar.scrollTo) {
            dom.ladderBar.scrollTo({
                left: left,
                behavior: prefersReducedMotion ? 'auto' : 'smooth'
            });
        } else {
            dom.ladderBar.scrollLeft = left;
        }
    }

    function renderLadder() {
        if (!dom.ladderBar) return;

        if (gameMode !== 'victory') {
            dom.ladderBar.classList.add('hidden');
            return;
        }

        dom.ladderBar.classList.remove('hidden');

        var pills = dom.ladderBar.querySelectorAll('.multiplier-pill');
        Array.prototype.forEach.call(pills, function (pill, index) {
            pill.classList.remove('is-active', 'is-complete');
            if (index < streakStep) {
                pill.classList.add('is-complete');
            } else if (index === streakStep) {
                pill.classList.add('is-active');
                scrollPillIntoView(pill);
            }
        });
    }

    /* ==============================================================
     * 7. CONTROLS & HINTS
     * ============================================================ */

    function setPlayLabel(text) {
        // Writing to the dedicated label span keeps the SPACE key badge
        // intact — the original code overwrote the whole button.
        if (dom.playLabel) dom.playLabel.textContent = text;
    }

    function renderControls() {
        var showCashout = streakActive;

        if (dom.playBtn) dom.playBtn.classList.toggle('hidden', showCashout);
        if (dom.cashoutBtn) dom.cashoutBtn.classList.toggle('hidden', !showCashout);

        if (showCashout && dom.cashoutLabel) {
            dom.cashoutLabel.textContent = 'Cash out ' + formatCurrency(streakPayout);
            dom.cashoutBtn.disabled = (state !== STATE.SELECTING && state !== STATE.BETTING);
        }

        if (dom.playBtn) {
            if (state === STATE.BETTING) {
                var bet = readBet();
                if (bet > walletBalance) {
                    dom.playBtn.disabled = true;
                    setPlayLabel('Not enough funds');
                } else if (!betIsPlayable()) {
                    dom.playBtn.disabled = true;
                    setPlayLabel('Enter a stake');
                } else {
                    dom.playBtn.disabled = false;
                    setPlayLabel('Play');
                }
            } else if (state === STATE.SELECTING) {
                dom.playBtn.disabled = true;
                setPlayLabel('Pick your hand');
            } else {
                dom.playBtn.disabled = true;
                setPlayLabel('Playing\u2026');
            }
        }

        var lockBetControls = (state !== STATE.BETTING);
        [dom.btnMinus, dom.btnPlus, dom.betInput].forEach(function (el) {
            if (el) el.disabled = lockBetControls;
        });
        Array.prototype.forEach.call(
            document.querySelectorAll('.chip-pill'),
            function (chip) { chip.disabled = lockBetControls; }
        );

        // Mode can only change between rounds.
        var lockMode = (state === STATE.BATTLE || state === STATE.RESULT);
        if (dom.modeSingle) dom.modeSingle.disabled = lockMode;
        if (dom.modeVictory) dom.modeVictory.disabled = lockMode || streakActive;

        renderLadder();
        renderHint();
    }

    function renderHint() {
        if (!dom.stageHint) return;

        var text = '';
        if (state === STATE.BETTING) {
            text = gameMode === 'victory'
                ? 'Set your stake, then chain wins up the ladder'
                : 'Set your stake and press Play';
        } else if (state === STATE.SELECTING) {
            text = streakActive
                ? 'Pick a hand to climb, or cash out'
                : 'Pick your hand';
        }

        dom.stageHint.textContent = text;
        dom.stageHint.classList.toggle('is-visible', !!text);

        if (dom.streakReadout) {
            var show = streakActive && streakPayout > 0;
            dom.streakReadout.classList.toggle('is-visible', show);
            if (show) {
                var next = LADDER[Math.min(streakStep, LADDER.length - 1)];
                dom.streakReadout.innerHTML =
                    '<span class="streak-banked">' + formatCurrency(streakPayout) + ' banked</span>' +
                    '<span class="streak-next">Next: ' + formatMultiplier(next) +
                    ' \u00B7 ' + formatCurrency(streakStake * next) + '</span>';
            }
        }
    }

    function setHandsEnabled(enabled) {
        dom.handItems.forEach(function (item) {
            item.classList.toggle('disabled', !enabled);
            item.disabled = !enabled;
            if (!enabled) item.classList.remove('is-chosen');
        });
    }

    /* ==============================================================
     * 8. STATE MACHINE
     * ============================================================ */

    function setState(next) {
        state = next;

        switch (next) {
            case STATE.BETTING:
                setHandsEnabled(false);
                break;
            case STATE.SELECTING:
                setHandsEnabled(true);
                break;
            case STATE.BATTLE:
            case STATE.RESULT:
                setHandsEnabled(false);
                break;
        }

        renderControls();
    }

    /* ==============================================================
     * 9. ARENA
     * ============================================================ */

    function showSelectionStage() {
        if (dom.handsStage) dom.handsStage.classList.remove('hidden');
        if (dom.battleStage) dom.battleStage.classList.add('hidden');
        clearBattleHighlights();
    }

    function showBattleStage() {
        if (dom.handsStage) dom.handsStage.classList.add('hidden');
        if (dom.battleStage) dom.battleStage.classList.remove('hidden');
    }

    function clearBattleHighlights() {
        [dom.robotWrapper, dom.playerWrapper].forEach(function (el) {
            if (el) el.classList.remove('is-winner', 'is-loser', 'shake-left', 'shake-right');
        });
    }

    function paintHand(container, side, hand, label) {
        if (!container) return;
        var src = Loader.resolve(CONFIG.assets[side][hand]);
        container.innerHTML = '';

        var img = document.createElement('img');
        img.src = src;
        img.alt = label + ' plays ' + hand;
        img.draggable = false;
        container.appendChild(img);
    }

    /* ==============================================================
     * 10. ROUND FLOW
     * ============================================================ */

    function placeBet() {
        if (state !== STATE.BETTING) return;

        setBet(readBet());          // normalise before committing
        if (!betIsPlayable()) return;

        Timers.clearAll();
        hideToast(false);

        activeBet = readBet();
        stake(activeBet);

        if (gameMode === 'victory') {
            streakStake = activeBet;
            streakStep = 0;
            streakPayout = 0;
            streakActive = false;
        }

        Sound.play('click');
        showSelectionStage();
        setState(STATE.SELECTING);
    }

    function chooseHand(hand) {
        if (state !== STATE.SELECTING) return;
        if (!CONFIG.beats[hand]) return;

        selectedHand = hand;

        dom.handItems.forEach(function (item) {
            item.classList.toggle('is-chosen', item.getAttribute('data-choice') === hand);
        });

        Sound.play('click');
        runBattle();
    }

    function runBattle() {
        setState(STATE.BATTLE);
        showBattleStage();

        // Both sides start on rock for the shake.
        paintHand(dom.robotHand, 'robot', 'rock', 'Dealer');
        paintHand(dom.playerHand, 'player', 'rock', 'You');

        if (!prefersReducedMotion) {
            if (dom.robotWrapper) dom.robotWrapper.classList.add('shake-left');
            if (dom.playerWrapper) dom.playerWrapper.classList.add('shake-right');
        }

        var shakeSound = Timers.every(CONFIG.timing.shakeSoundInterval, function () {
            if (!document.hidden) Sound.play('shake');
        });

        var result = Engine.generateGameOutcome({
            playerChoice: selectedHand,
            gameMode: gameMode,
            victoryStep: streakStep
        });

        var shakeMs = prefersReducedMotion ? 250 : CONFIG.timing.shakeDuration;

        Timers.after(shakeMs, function () {
            Timers.clear(shakeSound);
            clearBattleHighlights();

            paintHand(dom.robotHand, 'robot', result.computerChoice, 'Dealer');
            paintHand(dom.playerHand, 'player', result.playerChoice, 'You');

            if (result.outcome === 'WIN') {
                if (dom.playerWrapper) dom.playerWrapper.classList.add('is-winner');
                if (dom.robotWrapper) dom.robotWrapper.classList.add('is-loser');
            } else if (result.outcome === 'LOSS') {
                if (dom.robotWrapper) dom.robotWrapper.classList.add('is-winner');
                if (dom.playerWrapper) dom.playerWrapper.classList.add('is-loser');
            }

            Timers.after(CONFIG.timing.revealDelay, function () {
                resolveRound(result.outcome);
            });
        });
    }

    function resolveRound(outcome) {
        setState(STATE.RESULT);
        stats.rounds++;

        if (outcome === 'TIE') {
            resolveTie();
        } else if (outcome === 'WIN') {
            stats.wins++;
            if (gameMode === 'victory') resolveVictoryWin();
            else resolveSingleWin();
        } else {
            if (gameMode === 'victory') resolveVictoryLoss();
            else resolveSingleLoss();
        }

        renderStats();
    }

    /* --- single mode -------------------------------------------- */

    function resolveSingleWin() {
        var payout = roundTo(activeBet * CONFIG.math.singleMultiplier, 2);
        credit(payout);
        Sound.play('win');
        showToast('win', 'Won ' + formatCurrency(payout),
            formatMultiplier(CONFIG.math.singleMultiplier) + ' payout');
        scheduleReturnToBetting();
    }

    function resolveSingleLoss() {
        Sound.play('loss');
        showToast('lose', 'No win this round', 'Stake lost');
        scheduleReturnToBetting();
    }

    /* --- ties (push) -------------------------------------------- */

    function resolveTie() {
        Sound.play('tie');

        if (gameMode === 'victory' && streakActive) {
            // The rung is replayed; nothing banked, nothing lost.
            showToast('tie', 'Push', 'Rung replayed');
            Timers.after(CONFIG.timing.streakAdvanceDelay, function () {
                showSelectionStage();
                setState(STATE.SELECTING);
            });
            return;
        }

        credit(activeBet);
        showToast('tie', 'Push', 'Stake returned');

        if (gameMode === 'victory') {
            // Tie on the first rung — refund and replay from the start.
            Timers.after(CONFIG.timing.streakAdvanceDelay, function () {
                resetStreak();
                showSelectionStage();
                setState(STATE.BETTING);
            });
            return;
        }

        scheduleReturnToBetting();
    }

    /* --- victory mode ------------------------------------------- */

    function resolveVictoryWin() {
        var rung = Math.min(streakStep, LADDER.length - 1);
        streakPayout = roundTo(streakStake * LADDER[rung], 2);
        streakActive = true;
        streakStep = rung + 1;

        if (streakStep >= LADDER.length) {
            // Top of the ladder — pay out automatically.
            credit(streakPayout);
            Sound.play('cashout');
            showToast('win', 'Won ' + formatCurrency(streakPayout), 'Top of the ladder');
            resetStreak();
            scheduleReturnToBetting();
            return;
        }

        Sound.play('streak');
        renderControls();

        Timers.after(CONFIG.timing.streakAdvanceDelay, function () {
            showSelectionStage();
            setState(STATE.SELECTING);
        });
    }

    function resolveVictoryLoss() {
        Sound.play('loss');
        showToast('lose',
            streakActive ? 'Streak broken' : 'No win this round',
            streakActive ? formatCurrency(streakPayout) + ' lost' : 'Stake lost');
        resetStreak();
        scheduleReturnToBetting();
    }

    function cashOut() {
        if (!streakActive || streakPayout <= 0) return;
        if (state !== STATE.SELECTING && state !== STATE.BETTING) return;

        Timers.clearAll();

        var amount = streakPayout;
        credit(amount);
        Sound.play('cashout');
        showToast('win', 'Cashed out ' + formatCurrency(amount),
            'Streak of ' + streakStep);

        resetStreak();
        showSelectionStage();
        setState(STATE.BETTING);
    }

    function resetStreak() {
        streakActive = false;
        streakStep = 0;
        streakStake = 0;
        streakPayout = 0;
    }

    function scheduleReturnToBetting() {
        Timers.after(CONFIG.timing.toastDuration, function () {
            hideToast(true);
        });
    }

    function returnToBetting() {
        Timers.clearAll();
        selectedHand = null;
        activeBet = 0;
        showSelectionStage();
        setState(STATE.BETTING);
    }

    /* ==============================================================
     * 11. TOAST
     * ============================================================ */

    function showToast(type, title, subtitle) {
        if (!dom.toast) return;
        dom.toast.className = 'toast-notification-banner ' + type + ' is-visible';
        if (dom.toastTitle) dom.toastTitle.textContent = title;
        if (dom.toastSubtitle) dom.toastSubtitle.textContent = subtitle || '';
    }

    /**
     * @param {boolean} advance  also return the arena to the betting state
     */
    function hideToast(advance) {
        if (dom.toast) dom.toast.classList.remove('is-visible');
        if (advance && state === STATE.RESULT) returnToBetting();
    }

    /* ==============================================================
     * 12. MODES
     * ============================================================ */

    function setMode(mode) {
        if (state === STATE.BATTLE || state === STATE.RESULT) return;
        if (mode === gameMode) return;

        // Leaving victory mid-streak pays the player out rather than
        // silently voiding a live bet.
        if (streakActive) {
            if (mode !== 'victory') cashOut();
            else return;
        }

        gameMode = mode;
        if (dom.modeSingle) {
            dom.modeSingle.classList.toggle('active', mode === 'single');
            dom.modeSingle.setAttribute('aria-pressed', String(mode === 'single'));
        }
        if (dom.modeVictory) {
            dom.modeVictory.classList.toggle('active', mode === 'victory');
            dom.modeVictory.setAttribute('aria-pressed', String(mode === 'victory'));
        }

        Sound.play('click');
        renderControls();
    }

    /* ==============================================================
     * 13. MODAL
     * ============================================================ */

    var lastFocused = null;

    function openRules() {
        if (!dom.rulesModal) return;
        lastFocused = document.activeElement;
        dom.rulesModal.classList.add('is-open');
        dom.rulesModal.setAttribute('aria-hidden', 'false');
        renderStats();
        if (dom.closeRules) dom.closeRules.focus();
        Sound.play('click');
    }

    function closeRules() {
        if (!dom.rulesModal) return;
        dom.rulesModal.classList.remove('is-open');
        dom.rulesModal.setAttribute('aria-hidden', 'true');
        if (lastFocused && lastFocused.focus) lastFocused.focus();
    }

    function rulesAreOpen() {
        return !!dom.rulesModal && dom.rulesModal.classList.contains('is-open');
    }

    /* ==============================================================
     * 14. EVENTS
     * ============================================================ */

    function bindEvents() {
        // --- primary actions
        if (dom.playBtn) dom.playBtn.addEventListener('click', placeBet);
        if (dom.cashoutBtn) dom.cashoutBtn.addEventListener('click', cashOut);

        dom.handItems.forEach(function (item) {
            item.addEventListener('click', function () {
                chooseHand(item.getAttribute('data-choice'));
            });
        });

        // --- wallet
        if (dom.refillBtn) {
            dom.refillBtn.addEventListener('click', function () {
                if (walletBalance >= CONFIG.wallet.maxBalance) return;
                walletBalance = roundTo(Math.min(
                    walletBalance + CONFIG.wallet.refillAmount,
                    CONFIG.wallet.maxBalance
                ), 2);
                onWalletChanged();
                Sound.play('cashout');
                showToast('tie', 'Added ' + formatCurrency(CONFIG.wallet.refillAmount),
                    'Demo credit');
                Timers.after(CONFIG.timing.toastDuration, function () { hideToast(false); });
            });
        }

        // --- sound
        if (dom.soundBtn) {
            dom.soundBtn.addEventListener('click', function () {
                var on = Sound.toggle();
                renderSoundButton(on);
                if (on) Sound.play('click');
            });
        }

        // --- bet adjusters
        if (dom.btnMinus) {
            dom.btnMinus.addEventListener('click', function () {
                if (state !== STATE.BETTING) return;
                var current = readBet();
                var step = current > CONFIG.bet.stepThreshold
                    ? CONFIG.bet.stepLarge : CONFIG.bet.stepSmall;
                setBet(current - step);
                Sound.play('click');
            });
        }

        if (dom.btnPlus) {
            dom.btnPlus.addEventListener('click', function () {
                if (state !== STATE.BETTING) return;
                var current = readBet();
                var step = current >= CONFIG.bet.stepThreshold
                    ? CONFIG.bet.stepLarge : CONFIG.bet.stepSmall;
                setBet(current + step);
                Sound.play('click');
            });
        }

        if (dom.betInput) {
            // Validate while typing, but only rewrite the field on commit
            // so the player can type freely.
            dom.betInput.addEventListener('input', renderControls);
            dom.betInput.addEventListener('change', function () { setBet(readBet()); });
            dom.betInput.addEventListener('blur', function () { setBet(readBet()); });
        }

        var presets = {
            'btn-min': function () { return CONFIG.bet.min; },
            'btn-max': function () { return betCeiling(); },
            'btn-double': function () { return readBet() * 2; },
            'btn-half': function () { return readBet() / 2; }
        };

        Object.keys(presets).forEach(function (id) {
            var el = document.getElementById(id);
            if (!el) return;
            el.addEventListener('click', function () {
                if (state !== STATE.BETTING) return;
                setBet(presets[id]());
                Sound.play('click');
            });
        });

        // --- modes
        if (dom.modeSingle) {
            dom.modeSingle.addEventListener('click', function () { setMode('single'); });
        }
        if (dom.modeVictory) {
            dom.modeVictory.addEventListener('click', function () { setMode('victory'); });
        }

        // --- rules modal
        if (dom.helpBtn) dom.helpBtn.addEventListener('click', openRules);
        if (dom.closeRules) dom.closeRules.addEventListener('click', closeRules);
        if (dom.rulesModal) {
            dom.rulesModal.addEventListener('click', function (e) {
                if (e.target === dom.rulesModal) closeRules();
            });
        }

        // --- toast dismiss
        if (dom.toast) {
            dom.toast.addEventListener('click', function () { hideToast(true); });
        }

        // --- unlock audio on the first gesture
        var unlockOnce = function () {
            Sound.unlock();
            document.removeEventListener('pointerdown', unlockOnce);
            document.removeEventListener('keydown', unlockOnce);
        };
        document.addEventListener('pointerdown', unlockOnce);
        document.addEventListener('keydown', unlockOnce);

        // --- keyboard
        document.addEventListener('keydown', onKeyDown);

        // NOTE: the tab-visibility handler deliberately does NOT cancel
        // timers. A round in flight must still settle if the player
        // switches away, otherwise the stake is taken and never resolved.
        // The shake loop already checks document.hidden before playing.
    }

    function renderSoundButton(on) {
        if (!dom.soundBtn) return;
        var slot = dom.soundBtn.querySelector('[data-icon]');
        if (slot) {
            slot.setAttribute('data-icon', on ? 'volume-on' : 'volume-off');
            slot.removeAttribute('data-icon-rendered');
            global.Icons.render(dom.soundBtn);
        }
        dom.soundBtn.setAttribute('aria-pressed', String(on));
        dom.soundBtn.setAttribute('aria-label', on ? 'Mute sound' : 'Unmute sound');
        dom.soundBtn.classList.toggle('is-muted', !on);
    }

    var KEY_TO_HAND = { '1': 'rock', 'r': 'rock', '2': 'paper', 'p': 'paper', '3': 'scissors', 's': 'scissors' };

    function onKeyDown(e) {
        var key = e.key.toLowerCase();
        var typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');

        // Space must never scroll the page — the layout is scrollable now.
        if (key === ' ' && !typing) e.preventDefault();

        if (key === 'escape') {
            if (rulesAreOpen()) closeRules();
            return;
        }

        if (typing) return;

        if (key === 'h' || key === '?') {
            if (rulesAreOpen()) closeRules(); else openRules();
            return;
        }

        if (rulesAreOpen()) return;

        if (state === STATE.SELECTING) {
            if (KEY_TO_HAND[key]) {
                chooseHand(KEY_TO_HAND[key]);
            } else if ((key === ' ' || key === 'enter' || key === 'c') && streakActive) {
                cashOut();
            }
            return;
        }

        if (state === STATE.BETTING) {
            if (key === ' ' || key === 'enter') {
                if (!dom.playBtn.disabled) placeBet();
            } else if (key === '=' || key === '+' || key === 'arrowup') {
                e.preventDefault();
                if (dom.btnPlus) dom.btnPlus.click();
            } else if (key === '-' || key === 'arrowdown') {
                e.preventDefault();
                if (dom.btnMinus) dom.btnMinus.click();
            } else if (key === 'm') {
                setMode(gameMode === 'single' ? 'victory' : 'single');
            }
        }
    }

    /* ==============================================================
     * 15. BOOT
     * ============================================================ */

    function setLoaderProgress(loaded, total) {
        var pct = total ? Math.round((loaded / total) * 100) : 100;
        if (dom.loaderBar) dom.loaderBar.style.width = pct + '%';
        if (dom.loaderPct) dom.loaderPct.textContent = pct + '%';
    }

    function hideLoader() {
        if (!dom.loader) return;
        dom.loader.classList.add('is-done');
        global.setTimeout(function () {
            if (dom.loader && dom.loader.parentNode) {
                dom.loader.parentNode.removeChild(dom.loader);
            }
        }, 450);
    }

    var booted = false;

    function start() {
        // Some embeddings fire DOMContentLoaded more than once; binding
        // the controls twice would double every click.
        if (booted) return;
        booted = true;

        cacheDom();
        global.Icons.render();
        buildLadder();
        renderRulesCopy();

        loadWallet();
        renderWallet();
        renderStats();
        renderSoundButton(Sound.isEnabled());

        if (dom.betInput) {
            dom.betInput.value = String(clampBet(CONFIG.bet.defaultAmount));
            dom.betInput.min = String(CONFIG.bet.min);
            dom.betInput.max = String(CONFIG.bet.max);
        }

        bindEvents();
        setState(STATE.BOOT);
        renderControls();

        Loader.preload(CONFIG.getAssetList(), setLoaderProgress).then(function (report) {
            setLoaderProgress(1, 1);
            hideLoader();
            showSelectionStage();
            setState(STATE.BETTING);

            if (report.failed.length && global.console && console.info) {
                console.info('[Game] Running with ' + report.failed.length +
                    ' placeholder sprite(s). Add the missing files to /img.');
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }

    /* Exposed for QA and for host-page integration. */
    global.CasinoRPS = {
        getState: function () { return state; },
        getWallet: function () { return walletBalance; },
        getStats: function () {
            return {
                rounds: stats.rounds,
                wins: stats.wins,
                staked: stats.staked,
                returned: stats.returned,
                profit: roundTo(stats.returned - stats.staked, 2)
            };
        },
        setWallet: function (amount) {
            walletBalance = Math.max(0, Math.min(Number(amount) || 0, CONFIG.wallet.maxBalance));
            onWalletChanged();
        }
    };

})(typeof window !== 'undefined' ? window : this);
