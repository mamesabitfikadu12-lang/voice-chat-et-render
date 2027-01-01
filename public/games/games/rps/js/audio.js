/**
 * Casino Rock Paper Scissors — Web Audio Synthesiser
 * ------------------------------------------------------------------
 * Every sound is generated at runtime, so the game ships with zero
 * audio files. The context is created lazily on the first user
 * gesture, which is what mobile browsers require.
 */
(function (global) {
    'use strict';

    var CONFIG = global.GAME_CONFIG;
    var AUDIO_CFG = (CONFIG && CONFIG.audio) || {
        enabledByDefault: true,
        masterVolume: 0.6,
        storageKey: 'crps_sound_v1'
    };

    var ctx = null;
    var masterGain = null;
    var enabled = AUDIO_CFG.enabledByDefault;
    var unsupported = false;

    /* --------------------------------------------------------------
     * Storage helpers — never throw, even in sandboxed iframes
     * ------------------------------------------------------------ */
    function readStoredPreference() {
        try {
            var stored = global.localStorage.getItem(AUDIO_CFG.storageKey);
            if (stored === '0') return false;
            if (stored === '1') return true;
        } catch (e) { /* storage unavailable — use the default */ }
        return AUDIO_CFG.enabledByDefault;
    }

    function writeStoredPreference(value) {
        try {
            global.localStorage.setItem(AUDIO_CFG.storageKey, value ? '1' : '0');
        } catch (e) { /* storage unavailable — preference is session-only */ }
    }

    enabled = readStoredPreference();

    /* --------------------------------------------------------------
     * Context
     * ------------------------------------------------------------ */
    function getContext() {
        if (unsupported) return null;

        if (!ctx) {
            var Ctor = global.AudioContext || global.webkitAudioContext;
            if (!Ctor) {
                unsupported = true;
                return null;
            }
            try {
                ctx = new Ctor();
                masterGain = ctx.createGain();
                masterGain.gain.value = AUDIO_CFG.masterVolume;
                masterGain.connect(ctx.destination);
            } catch (e) {
                unsupported = true;
                return null;
            }
        }

        if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
            // Promise intentionally not awaited; playback recovers on the
            // next gesture if the browser refuses this one.
            var resumed = ctx.resume();
            if (resumed && typeof resumed.catch === 'function') {
                resumed.catch(function () { /* still locked */ });
            }
        }

        return ctx;
    }

    /**
     * Called from the first real user gesture so the context is warm
     * before the first sound is actually needed.
     */
    function unlock() {
        getContext();
    }

    /* --------------------------------------------------------------
     * Tone helper
     * ------------------------------------------------------------ */
    function tone(options) {
        var context = getContext();
        if (!context) return;

        var osc = context.createOscillator();
        var gain = context.createGain();

        osc.type = options.type || 'sine';
        osc.connect(gain);
        gain.connect(masterGain);

        var start = context.currentTime + (options.delay || 0);
        var end = start + options.duration;

        osc.frequency.setValueAtTime(options.from, start);
        if (options.to && options.to !== options.from) {
            if (options.ramp === 'exponential') {
                osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.to), end);
            } else {
                osc.frequency.linearRampToValueAtTime(options.to, end);
            }
        }

        gain.gain.setValueAtTime(options.gain, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);

        osc.start(start);
        osc.stop(end + 0.02);

        // Release the nodes once the tone has finished.
        osc.onended = function () {
            try {
                osc.disconnect();
                gain.disconnect();
            } catch (e) { /* already disconnected */ }
        };
    }

    /* --------------------------------------------------------------
     * Sound bank
     * ------------------------------------------------------------ */
    var BANK = {
        click: function () {
            tone({ type: 'square', from: 500, to: 1000, ramp: 'exponential', gain: 0.08, duration: 0.05 });
        },
        shake: function () {
            tone({ type: 'triangle', from: 120, to: 60, gain: 0.12, duration: 0.12 });
        },
        win: function () {
            [523.25, 659.25, 783.99, 1046.50].forEach(function (freq, i) {
                tone({ type: 'sine', from: freq, gain: 0.12, duration: 0.35, delay: i * 0.06 });
            });
        },
        loss: function () {
            tone({ type: 'sawtooth', from: 180, to: 80, gain: 0.12, duration: 0.25 });
        },
        tie: function () {
            tone({ type: 'triangle', from: 400, to: 400, gain: 0.1, duration: 0.18 });
        },
        cashout: function () {
            [659.25, 783.99, 987.77, 1318.51].forEach(function (freq, i) {
                tone({ type: 'sine', from: freq, gain: 0.13, duration: 0.4, delay: i * 0.07 });
            });
        },
        streak: function () {
            tone({ type: 'sine', from: 880, to: 1320, ramp: 'exponential', gain: 0.1, duration: 0.18 });
        }
    };

    /* --------------------------------------------------------------
     * Public API
     * ------------------------------------------------------------ */
    function play(name) {
        if (!enabled) return;
        var sound = BANK[name];
        if (!sound) return;
        try {
            sound();
        } catch (e) {
            // A failed sound must never interrupt gameplay.
            if (global.console && console.warn) {
                console.warn('[SoundEngine] "' + name + '" failed:', e);
            }
        }
    }

    function setEnabled(value) {
        enabled = !!value;
        writeStoredPreference(enabled);
        if (enabled) unlock();
        return enabled;
    }

    global.SoundEngine = {
        play: play,
        unlock: unlock,
        isEnabled: function () { return enabled; },
        setEnabled: setEnabled,
        toggle: function () { return setEnabled(!enabled); }
    };

})(typeof window !== 'undefined' ? window : this);
