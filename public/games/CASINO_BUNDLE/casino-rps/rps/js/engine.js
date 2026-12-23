/**
 * Casino Rock Paper Scissors — PRNG & RTP Math Engine
 * ------------------------------------------------------------------
 * HOW THE MATH WORKS
 *
 * The outcome is decided FIRST (from the RTP schedule), then the
 * opponent's hand is chosen to produce that outcome. This is the
 * standard model for an RTP-controlled casino title: the player's
 * choice never changes their odds, it only changes which sprite the
 * opponent shows.
 *
 * Single round
 *   pWin = (RTP - tieChance) / multiplier
 *   RTP  = tieChance * 1 + pWin * multiplier
 *
 * Victory streak
 *   Each rung is a fresh decision: "risk the current payout for 2x".
 *   The step multiplier is ladder[i] / ladder[i-1], so pWin is solved
 *   against the RTP configured for that rung. Riding to the top rung
 *   is therefore far riskier than cashing out early — by design.
 *
 * Ties are a push: the stake is returned and the streak is unchanged,
 * so they are RTP-neutral and the win probability is rebalanced for
 * them automatically.
 * ------------------------------------------------------------------
 */
(function (global) {
    'use strict';

    var CONFIG = global.GAME_CONFIG;

    if (!CONFIG) {
        throw new Error('[CasinoEngine] GAME_CONFIG must be loaded before engine.js');
    }

    var MATH_CFG = CONFIG.math;

    /* ==============================================================
     * PRNG
     * ============================================================ */

    /**
     * Cryptographically secure float in [0, 1).
     * Falls back to Math.random() only where Web Crypto is absent.
     */
    function getSecureRandom() {
        var cryptoObj = global.crypto || global.msCrypto;
        if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
            var buf = new Uint32Array(1);
            cryptoObj.getRandomValues(buf);
            return buf[0] / 4294967296; // 2^32
        }
        return Math.random();
    }

    /* ==============================================================
     * RTP / PROBABILITY
     * ============================================================ */

    function clampIndex(index, length) {
        if (!isFinite(index)) return 0;
        return Math.min(Math.max(0, Math.floor(index)), length - 1);
    }

    /** Target RTP for a mode and streak position. */
    function getTargetRTP(gameMode, victoryStep) {
        if (gameMode !== 'victory') return MATH_CFG.rtp.single;
        var steps = MATH_CFG.rtp.victory;
        return steps[clampIndex(victoryStep || 0, steps.length)];
    }

    /** Payout multiplier applied to the ORIGINAL stake at a rung. */
    function getCumulativeMultiplier(gameMode, victoryStep) {
        if (gameMode !== 'victory') return MATH_CFG.singleMultiplier;
        var ladder = MATH_CFG.victoryLadder;
        return ladder[clampIndex(victoryStep || 0, ladder.length)];
    }

    /** Multiplier applied to the CURRENT balance-at-risk for one round. */
    function getStepMultiplier(gameMode, victoryStep) {
        if (gameMode !== 'victory') return MATH_CFG.singleMultiplier;

        var ladder = MATH_CFG.victoryLadder;
        var i = clampIndex(victoryStep || 0, ladder.length);

        if (i === 0) return ladder[0];
        return ladder[i] / ladder[i - 1];
    }

    /**
     * Win / tie / loss distribution for the round about to be played.
     */
    function calculateProbabilities(gameMode, victoryStep) {
        var targetRTP = getTargetRTP(gameMode, victoryStep);
        var stepMultiplier = getStepMultiplier(gameMode, victoryStep);
        var pTie = Math.max(0, Math.min(0.5, MATH_CFG.tieChance || 0));

        // RTP = pTie * 1 + pWin * stepMultiplier  ->  solve for pWin
        var pWin = (targetRTP - pTie) / stepMultiplier;

        pWin = Math.max(MATH_CFG.minWinProbability,
               Math.min(MATH_CFG.maxWinProbability, pWin));

        // Guarantee the distribution still sums to 1 after clamping.
        if (pWin + pTie > 1) pTie = Math.max(0, 1 - pWin);

        return {
            targetRTP: targetRTP,
            stepMultiplier: stepMultiplier,
            cumulativeMultiplier: getCumulativeMultiplier(gameMode, victoryStep),
            pWin: pWin,
            pTie: pTie,
            pLoss: Math.max(0, 1 - pWin - pTie)
        };
    }

    /* ==============================================================
     * OUTCOME RESOLUTION
     * ============================================================ */

    var WINNING_MAP = CONFIG.beats;                       // player hand -> hand it beats
    var LOSING_MAP = (function () {                       // player hand -> hand that beats it
        var map = {};
        Object.keys(WINNING_MAP).forEach(function (hand) {
            map[WINNING_MAP[hand]] = hand;
        });
        return map;
    })();

    /** Pick the opponent hand that produces the required outcome. */
    function resolveComputerHand(playerChoice, outcome) {
        if (!WINNING_MAP[playerChoice]) {
            playerChoice = CONFIG.hands[0];
        }
        if (outcome === 'WIN') return WINNING_MAP[playerChoice];
        if (outcome === 'TIE') return playerChoice;
        return LOSING_MAP[playerChoice];
    }

    /**
     * Roll a complete round.
     * @returns {{playerChoice, computerChoice, outcome, randomValue, ...}}
     */
    function generateGameOutcome(params) {
        params = params || {};

        var playerChoice = params.playerChoice;
        var gameMode = params.gameMode === 'victory' ? 'victory' : 'single';
        var victoryStep = params.victoryStep || 0;

        var probs = calculateProbabilities(gameMode, victoryStep);
        var roll = getSecureRandom();

        var outcome;
        if (roll < probs.pWin) {
            outcome = 'WIN';
        } else if (roll < probs.pWin + probs.pTie) {
            outcome = 'TIE';
        } else {
            outcome = 'LOSS';
        }

        return {
            playerChoice: playerChoice,
            computerChoice: resolveComputerHand(playerChoice, outcome),
            outcome: outcome,
            randomValue: roll,
            targetRTP: probs.targetRTP,
            stepMultiplier: probs.stepMultiplier,
            cumulativeMultiplier: probs.cumulativeMultiplier,
            pWin: probs.pWin,
            pTie: probs.pTie,
            pLoss: probs.pLoss
        };
    }

    /* ==============================================================
     * VERIFICATION (QA helper — safe to strip for production)
     * ==============================================================
     * Run from the browser console:
     *   CasinoEngine.simulate({ rounds: 1e6 })
     *   CasinoEngine.simulate({ rounds: 1e6, mode: 'victory', cashoutAt: 2 })
     * ============================================================ */
    function simulate(options) {
        options = options || {};
        var rounds = options.rounds || 100000;
        var mode = options.mode === 'victory' ? 'victory' : 'single';
        var cashoutAt = typeof options.cashoutAt === 'number'
            ? options.cashoutAt
            : MATH_CFG.victoryLadder.length;

        var staked = 0;
        var returned = 0;
        var wins = 0;

        for (var r = 0; r < rounds; r++) {
            staked += 1;

            if (mode === 'single') {
                var single = generateGameOutcome({ playerChoice: 'rock', gameMode: 'single' });
                if (single.outcome === 'WIN') {
                    returned += MATH_CFG.singleMultiplier;
                    wins++;
                } else if (single.outcome === 'TIE') {
                    returned += 1;
                }
                continue;
            }

            var step = 0;
            var alive = true;
            while (alive && step < cashoutAt && step < MATH_CFG.victoryLadder.length) {
                var res = generateGameOutcome({
                    playerChoice: 'rock',
                    gameMode: 'victory',
                    victoryStep: step
                });
                if (res.outcome === 'WIN') {
                    step++;
                } else if (res.outcome === 'LOSS') {
                    alive = false;
                }
                // TIE replays the same rung.
            }
            if (alive && step > 0) {
                returned += MATH_CFG.victoryLadder[step - 1];
                wins++;
            }
        }

        return {
            mode: mode,
            cashoutAt: mode === 'victory' ? cashoutAt : null,
            rounds: rounds,
            hitRate: wins / rounds,
            rtp: returned / staked,
            rtpPercent: ((returned / staked) * 100).toFixed(3) + '%'
        };
    }

    /* ==============================================================
     * EXPORT
     * ============================================================ */
    global.CasinoEngine = {
        getSecureRandom: getSecureRandom,
        getTargetRTP: getTargetRTP,
        getStepMultiplier: getStepMultiplier,
        getCumulativeMultiplier: getCumulativeMultiplier,
        calculateProbabilities: calculateProbabilities,
        generateGameOutcome: generateGameOutcome,
        simulate: simulate
    };

})(typeof window !== 'undefined' ? window : this);
