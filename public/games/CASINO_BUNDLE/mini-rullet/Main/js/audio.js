/* ==========================================================================
   audio.js — synthesised Web Audio + high-fidelity SpeechSynthesis dealer voice
   ========================================================================== */
(function (global) {
  "use strict";

  var MR = global.MR;
  var ctx = null, master = null, dynamics = null, muted = false;
  var ballRollNode = null, ballRollFilter = null, ballRollGain = null;
  var isRolling = false;

  function initAudioContext () {
    if (ctx) {
      if (ctx.state === "suspended") {
        try { ctx.resume(); } catch (e) {}
      }
      return ctx;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      dynamics = ctx.createDynamicsCompressor();
      dynamics.threshold.setValueAtTime(-12, ctx.currentTime);
      dynamics.knee.setValueAtTime(8, ctx.currentTime);
      dynamics.ratio.setValueAtTime(4, ctx.currentTime);
      dynamics.attack.setValueAtTime(0.003, ctx.currentTime);
      dynamics.release.setValueAtTime(0.25, ctx.currentTime);

      master = ctx.createGain();
      master.gain.value = 2.4;

      master.connect(dynamics);
      dynamics.connect(ctx.destination);
      return ctx;
    } catch (e) {
      return null;
    }
  }

  function on () {
    var c = initAudioContext();
    if (c && c.state === "suspended") {
      try { c.resume(); } catch (e) {}
    }
    return c;
  }

  /** Percussive AD envelope (exponential so it never clicks). */
  function env (gain, t, attack, decay, peak) {
    try {
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(peak, t + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    } catch (e) {}
  }

  function tone (freq, dur, type, peak, delay, slideTo) {
    if (!on() || muted) return;
    try {
      var t = ctx.currentTime + (delay || 0);
      var osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type || "triangle";
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      env(g, t, 0.008, dur, peak == null ? 0.8 : peak);
      osc.connect(g); g.connect(master);
      osc.start(t); osc.stop(t + dur + 0.06);
    } catch (e) {}
  }

  /** Band-passed white noise with a swept centre frequency. */
  function noise (dur, f0, f1, peak, q) {
    if (!on() || muted) return;
    try {
      var t = ctx.currentTime;
      var len = Math.ceil(ctx.sampleRate * dur);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

      var src = ctx.createBufferSource(); src.buffer = buf;
      var bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.Q.value = q || 1.2;
      bp.frequency.setValueAtTime(f0, t);
      bp.frequency.exponentialRampToValueAtTime(f1, t + dur);

      var g = ctx.createGain();
      env(g, t, 0.01, dur, peak == null ? 0.7 : peak);

      src.connect(bp); bp.connect(g); g.connect(master);
      src.start(t); src.stop(t + dur + 0.06);
    } catch (e) {}
  }

  /* ----------------- CONTINUOUS BALL ROLLING NOISE LOOP ----------------- */
  function createBallRollLoop () {
    if (!on() || !ctx || ballRollNode) return;
    try {
      // 2 seconds seamless buffer of shaped noise for continuous roulette track roll
      var len = ctx.sampleRate * 2;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      var last = 0;
      for (var i = 0; i < len; i++) {
        var white = Math.random() * 2 - 1;
        data[i] = (last + (0.04 * white)) / 1.04; // Pink noise smoothing
        last = data[i];
      }

      ballRollNode = ctx.createBufferSource();
      ballRollNode.buffer = buf;
      ballRollNode.loop = true;

      ballRollFilter = ctx.createBiquadFilter();
      ballRollFilter.type = "bandpass";
      ballRollFilter.frequency.setValueAtTime(2400, ctx.currentTime);
      ballRollFilter.Q.setValueAtTime(1.8, ctx.currentTime);

      ballRollGain = ctx.createGain();
      ballRollGain.gain.setValueAtTime(0.0001, ctx.currentTime);

      ballRollNode.connect(ballRollFilter);
      ballRollFilter.connect(ballRollGain);
      ballRollGain.connect(master);

      ballRollNode.start(0);
    } catch (e) {}
  }

  function startBallRollSound () {
    if (muted) return;
    on();
    if (!ballRollNode) createBallRollLoop();
    if (ballRollGain && ctx) {
      isRolling = true;
      var t = ctx.currentTime;
      ballRollGain.gain.cancelScheduledValues(t);
      ballRollGain.gain.setValueAtTime(ballRollGain.gain.value, t);
      ballRollGain.gain.exponentialRampToValueAtTime(0.55, t + 0.12);
    }
  }

  function updateBallRollSound (speed) {
    if (!isRolling || muted || !ctx || !ballRollGain || !ballRollFilter) return;
    try {
      var t = ctx.currentTime;
      var normSpeed = Math.min(Math.max(speed / 9.6, 0), 1.2);
      var targetFreq = 900 + normSpeed * 2200;
      var targetVol = Math.max(0.0001, 0.16 + normSpeed * 0.48);

      ballRollFilter.frequency.setTargetAtTime(targetFreq, t, 0.05);
      ballRollGain.gain.setTargetAtTime(targetVol, t, 0.05);
    } catch (e) {}
  }

  function stopBallRollSound () {
    isRolling = false;
    if (ballRollGain && ctx) {
      try {
        var t = ctx.currentTime;
        ballRollGain.gain.cancelScheduledValues(t);
        ballRollGain.gain.setValueAtTime(ballRollGain.gain.value, t);
        ballRollGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      } catch (e) {}
    }
  }

  /* ---------------------- SPEECH SYNTHESIS DEALER ---------------------- */
  var bestVoice = null;
  var voiceChecked = false;
  var speechQueue = [];
  var isSpeaking = false;
  var currentUtterance = null;
  var activeUtterances = new Set();

  function scoreVoice (v) {
    if (!v || typeof v.lang !== "string") return -100;
    var lang = v.lang.toLowerCase();
    if (!lang.startsWith("en")) return -100; // English only

    var name = (v.name || "").toLowerCase();
    var score = 10;

    // Dialect preference
    if (lang === "en-us" || lang.startsWith("en-us")) score += 18;
    else if (lang === "en-gb" || lang.startsWith("en-gb")) score += 15;
    else if (lang === "en-au" || lang.startsWith("en-ca")) score += 12;

    // Modern Neural / Natural / Premium voices
    if (name.indexOf("natural") !== -1) score += 60;
    if (name.indexOf("neural") !== -1) score += 60;
    if (name.indexOf("premium") !== -1) score += 50;
    if (name.indexOf("enhanced") !== -1) score += 40;
    if (name.indexOf("google") !== -1) score += 35;
    if (name.indexOf("siri") !== -1) score += 30;

    // Casino Croupier style female / clear voices
    if (/aria|jenny|guy|samantha|karen|serena|moira|fiona|tessa|ava|allison|victoria|daniel|oliver|hazel|george/.test(name)) {
      score += 25;
    }
    if (/female|woman/.test(name)) {
      score += 5;
    }

    // Heavy penalty for mechanical / robotic synth voices
    if (/espeak|compact|sampler|whisper|klatt|synthetic|robotic/.test(name)) {
      score -= 50;
    }

    return score;
  }

  function pickVoice () {
    if (!global.speechSynthesis || typeof global.speechSynthesis.getVoices !== "function") return;
    try {
      var voices = global.speechSynthesis.getVoices() || [];
      if (!voices.length) return;
      var sorted = voices.slice().sort(function (a, b) {
        return scoreVoice(b) - scoreVoice(a);
      });
      if (sorted.length && scoreVoice(sorted[0]) > -50) {
        bestVoice = sorted[0];
      } else {
        bestVoice = voices[0] || null;
      }
      voiceChecked = true;
    } catch (e) {}
  }

  if (global.speechSynthesis) {
    pickVoice();
    if (global.speechSynthesis.onvoiceschanged !== undefined) {
      global.speechSynthesis.onvoiceschanged = pickVoice;
    }
  }

  // Chrome SpeechSynthesis keepalive heartbeat
  setInterval(function () {
    if (global.speechSynthesis && global.speechSynthesis.speaking && global.speechSynthesis.paused) {
      try { global.speechSynthesis.resume(); } catch (e) {}
    }
  }, 1000);

  function processSpeechQueue () {
    if (MR.isSplashActive || muted || !global.speechSynthesis || typeof global.SpeechSynthesisUtterance !== "function") {
      speechQueue = [];
      isSpeaking = false;
      return;
    }

    if (isSpeaking || speechQueue.length === 0) return;

    var item = speechQueue.shift();
    if (!item || !item.text) {
      processSpeechQueue();
      return;
    }

    setTimeout(function () {
      if (MR.isSplashActive || muted || !global.speechSynthesis) {
        isSpeaking = false;
        return;
      }

      try {
        if (global.speechSynthesis.paused) {
          global.speechSynthesis.resume();
        }

        if (!voiceChecked || !bestVoice) {
          pickVoice();
        }

        var u = new global.SpeechSynthesisUtterance(item.text);
        if (bestVoice) u.voice = bestVoice;
        u.rate = 1.0;  // Natural casino pace
        u.pitch = 1.0;
        u.volume = 1.0;

        currentUtterance = u;
        activeUtterances.add(u);

        var cleanedUp = false;
        function finishUtterance () {
          if (cleanedUp) return;
          cleanedUp = true;
          activeUtterances.delete(u);
          if (currentUtterance === u) currentUtterance = null;
          isSpeaking = false;
          // Small pause between spoken phrases for authentic dealer cadence
          setTimeout(processSpeechQueue, 80);
        }

        u.onend = finishUtterance;
        u.onerror = finishUtterance;

        isSpeaking = true;
        global.speechSynthesis.speak(u);

        // Safety fallback in case onend doesn't fire in edge browser conditions
        var maxDur = Math.max(2500, item.text.length * 160);
        setTimeout(function () {
          if (currentUtterance === u && isSpeaking) {
            finishUtterance();
          }
        }, maxDur);
      } catch (e) {
        isSpeaking = false;
        processSpeechQueue();
      }
    }, item.delay || 0);
  }

  function queueSpeech (text, delayMs, clearPrior) {
    if (MR.isSplashActive || muted || !global.speechSynthesis) return;

    if (clearPrior) {
      speechQueue = [];
      if (global.speechSynthesis.speaking) {
        try {
          global.speechSynthesis.cancel();
        } catch (e) {}
      }
      isSpeaking = false;
      currentUtterance = null;
      activeUtterances.clear();
    }

    speechQueue.push({ text: text, delay: delayMs || 0 });
    processSpeechQueue();
  }

  MR.Sound = {
    unlock : function () {
      on();
      if (global.speechSynthesis) {
        if (global.speechSynthesis.paused) {
          try { global.speechSynthesis.resume(); } catch (e) {}
        }
        pickVoice();
      }
    },

    stopSpeech : function () {
      speechQueue = [];
      isSpeaking = false;
      currentUtterance = null;
      activeUtterances.clear();
      if (global.speechSynthesis) {
        try { global.speechSynthesis.cancel(); } catch (e) {}
      }
    },

    toggle : function () {
      muted = !muted;
      if (muted) {
        stopBallRollSound();
        this.stopSpeech();
      }
      return muted;
    },

    isMuted: function () { return muted; },

    chip : function () {
      on();
      tone(880, 0.06, "sine", 0.75);
      tone(1480, 0.04, "triangle", 0.58, 0.008);
      noise(0.05, 3600, 1400, 0.60, 3.0);
    },

    deny : function () {
      on();
      tone(220, 0.18, "sawtooth", 0.52, 0, 140);
    },

    launch : function () {
      on();
      noise(0.85, 480, 3800, 0.78, 1.0);
      tone(140, 0.55, "sine", 0.60, 0, 380);
    },

    startBallRoll: function () {
      startBallRollSound();
    },

    updateBallRoll: function (speed) {
      updateBallRollSound(speed);
    },

    stopBallRoll: function () {
      stopBallRollSound();
    },

    tick : function (v) {
      on();
      var intensity = v || 1;
      tone(1350 + Math.random() * 500, 0.024, "triangle", 0.45 * intensity);
      noise(0.018, 3200, 1400, 0.38 * intensity, 3.5);
    },

    thud : function () {
      on();
      stopBallRollSound();
      tone(170, 0.16, "sine", 0.95, 0, 85);
      noise(0.12, 1800, 260, 0.85, 1.6);
    },

    rattle : function () {
      on();
      for (var i = 0; i < 3; i++) {
        tone(950 + Math.random() * 700, 0.032, "triangle", 0.55, i * 0.038);
        noise(0.035, 3000, 1000, 0.45, 2.2);
      }
    },

    win : function () {
      on();
      [523, 659, 784, 1047].forEach(function (f, i) {
        tone(f, 0.38, "triangle", 0.92, i * 0.08);
      });
    },

    bigWin : function () {
      on();
      [523, 659, 784, 1047, 1319].forEach(function (f, i) {
        tone(f, 0.52, "triangle", 1.0, i * 0.065);
      });
      noise(0.55, 1000, 5600, 0.65, 0.7);
    },

    coin : function () {
      on();
      tone(1700 + Math.random() * 700, 0.06, "triangle", 0.52);
      tone(2300 + Math.random() * 400, 0.045, "sine", 0.42, 0.015);
    },

    lose : function () {
      on();
      tone(280, 0.38, "sine", 0.60, 0, 160);
    },

    /* ------------------- PROFESSIONAL CROUPIER CALLS ------------------- */
    announcePlaceBets: function () {
      queueSpeech("Place your bets, please", 100, false);
    },

    announceNoMoreBets: function () {
      queueSpeech("No more bets", 50, true);
    },

    announceResult: function (num, isLoss) {
      var col = MR.CFG.colourOf(num);
      var text = "";
      if (num === 0) {
        text = "Zero, Green";
      } else {
        var evenOdd = (num % 2 === 0) ? "Even" : "Odd";
        var colName = col.charAt(0).toUpperCase() + col.slice(1);
        text = num + ", " + colName + ", " + evenOdd;
      }
      queueSpeech(text, 100, true);
    },

    announceWin: function () {
      queueSpeech("You win!", 80, false);
    },

    announceZeroPays: function () {
      queueSpeech("Zero pays half", 80, false);
    }
  };

})(window);

