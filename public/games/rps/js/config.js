/**
 * Casino Rock Paper Scissors — Global Configuration
 * ------------------------------------------------------------------
 * SINGLE SOURCE OF TRUTH.
 * The multiplier ladder, RTP schedule, asset paths and animation
 * timings all live here. The HTML, math engine and game controller
 * read from this object, so changing a value here changes it
 * everywhere with no risk of the UI and the maths drifting apart.
 */
(function (global) {
    'use strict';

    var CONFIG = {

        /* ---------------------------------------------------------
         * WALLET
         * ------------------------------------------------------- */
        wallet: {
            startingBalance: 1000.00,
            refillAmount: 500.00,
            maxBalance: 10000000,
            persist: true,               // remember demo balance between sessions
            storageKey: 'crps_wallet_v1'
        },

        /* ---------------------------------------------------------
         * BETTING
         * ------------------------------------------------------- */
        bet: {
            min: 1,
            max: 10000,
            defaultAmount: 10,
            stepSmall: 1,                // used below `stepThreshold`
            stepLarge: 5,                // used at or above `stepThreshold`
            stepThreshold: 5,
            decimals: 2
        },

        /* ---------------------------------------------------------
         * PAYOUT MATH
         * ---------------------------------------------------------
         * `singleMultiplier` is the payout for one won round.
         * `victoryLadder` holds CUMULATIVE multipliers on the original
         * stake. Each rung after the first doubles the previous one.
         *
         * `rtp.single`  — return to player for a single round.
         * `rtp.victory` — return to player for the DECISION taken at
         *                 each rung (i.e. "risk what I have for 2x").
         *                 It intentionally tightens as the ladder
         *                 climbs, which is what makes cashing out a
         *                 real decision rather than a formality.
         *
         * `tieChance` — probability of a push (stake returned, streak
         *               unaffected). 0 keeps the original binary
         *               win/lose behaviour. Ties are RTP-neutral: the
         *               win probability is rebalanced automatically.
         * ------------------------------------------------------- */
        math: {
            singleMultiplier: 1.96,
            victoryLadder: [1.96, 3.92, 7.84, 15.68, 31.36, 62.72, 125.44],
            rtp: {
                single: 0.960,
                victory: [0.960, 0.935, 0.900, 0.850, 0.780, 0.700, 0.600]
            },
            tieChance: 0.00,
            minWinProbability: 0.01,
            maxWinProbability: 0.99
        },

        /* ---------------------------------------------------------
         * ANIMATION TIMINGS (ms)
         * ------------------------------------------------------- */
        timing: {
            shakeDuration: 1500,         // must match .shake-* CSS animation
            shakeSoundInterval: 300,
            revealDelay: 700,            // reveal hands -> resolve outcome
            toastDuration: 2200,
            streakAdvanceDelay: 1100     // pause before the next streak round
        },

        /* ---------------------------------------------------------
         * ASSETS — every file here is preloaded before the game starts
         * ------------------------------------------------------- */
        assets: {
            player: {
                rock: 'img/player-rock.png',
                paper: 'img/player-paper.png',
                scissors: 'img/player-sesiorr.png'
            },
            robot: {
                rock: 'img/robot-rock.png',
                paper: 'img/robot-paper.png',
                scissors: 'img/robot-sesior.png'
            }
        },

        /* ---------------------------------------------------------
         * AUDIO
         * ------------------------------------------------------- */
        audio: {
            enabledByDefault: true,
            masterVolume: 0.6,
            storageKey: 'crps_sound_v1'
        },

        /* ---------------------------------------------------------
         * RULES — which hand beats which
         * ------------------------------------------------------- */
        beats: {
            rock: 'scissors',
            paper: 'rock',
            scissors: 'paper'
        },

        hands: ['rock', 'paper', 'scissors']
    };

    /** Flat list of every asset URL, used by the preloader. */
    CONFIG.getAssetList = function () {
        var list = [];
        ['player', 'robot'].forEach(function (side) {
            Object.keys(CONFIG.assets[side]).forEach(function (hand) {
                list.push(CONFIG.assets[side][hand]);
            });
        });
        return list;
    };

    global.GAME_CONFIG = CONFIG;

})(typeof window !== 'undefined' ? window : this);
