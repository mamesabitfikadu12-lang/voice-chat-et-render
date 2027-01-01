/* ==========================================================================
   main.js — bootstrap, fit-to-screen scaling, render loop

   SCALING MODEL
   -------------
   The UI is authored once, on a 720 x 1332 design stage lifted straight off
   the reference artwork. This function is the only place that knows about
   the real device:

       s = min(viewportWidth / 720, viewportHeight / 1332)

   #app is scaled by s, so every component keeps its exact designed size and
   position. There is no reflow path at all, which is what makes overflow
   impossible on any handset.

   On a taller-than-1332 device the stage is simply made taller (its height
   becomes viewportHeight / s design pixels). The header stays pinned to the
   top, the board and controls stay pinned to the bottom, and #wheelStage —
   which spans the gap between them — grows, centring the fixed 596px wheel
   in the extra room. The wheel therefore always renders at 82.8% of the
   stage width, exactly as in the reference.
   ========================================================================== */
(function (global) {
  "use strict";

  var MR = global.MR;
  var U = MR.U;

  MR.isSplashActive = true;

  var PORTRAIT_W = 720;
  var PORTRAIT_H = 1332;
  var DESKTOP_W = 1440;
  var DESKTOP_H = 820;
  var WHEEL_PX = 596;      // design pixels

  var lastFrame = 0;
  var resizeTimer = null;

  function isFullscreen () {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
  }

  function toggleFullscreen () {
    try {
      if (!isFullscreen()) {
        var elem = document.documentElement;
        if (elem.requestFullscreen) {
          elem.requestFullscreen().catch(function () {});
        } else if (elem.webkitRequestFullscreen) {
          elem.webkitRequestFullscreen();
        } else if (elem.mozRequestFullScreen) {
          elem.mozRequestFullScreen();
        } else if (elem.msRequestFullscreen) {
          elem.msRequestFullscreen();
        }
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(function () {});
        } else if (document.webkitExitFullscreen) {
          document.webkitExitFullscreen();
        } else if (document.mozCancelFullScreen) {
          document.mozCancelFullScreen();
        } else if (document.msExitFullscreen) {
          document.msExitFullscreen();
        }
      }
    } catch (e) {}
  }

  function updateFullscreenUi () {
    var btn = U.$("topFullscreenBtn");
    var icon = U.$("topFullscreenIcon");
    var fs = isFullscreen();
    if (icon) {
      icon.setAttribute("data-lucide", fs ? "minimize" : "maximize");
      icon.innerHTML = "";
    }
    if (btn) {
      btn.title = fs ? "Exit fullscreen (F)" : "Enter fullscreen (F)";
      btn.setAttribute("aria-label", fs ? "Exit fullscreen" : "Enter fullscreen");
    }
    MR.Icons.render();
    scheduleLayout(60);
  }

  function layout () {
    var vw = global.innerWidth;
    var vh = global.innerHeight;
    if (vw < 2 || vh < 2) return;

    var app = U.$("app");
    var isDesktop = (vw / vh >= 1.15) && (vw >= 768);

    var s, stageH;
    if (isDesktop) {
      if (app) app.classList.add("desktop-mode");
      s = Math.min(vw / DESKTOP_W, vh / DESKTOP_H);
      stageH = Math.max(DESKTOP_H, vh / s);
    } else {
      if (app) app.classList.remove("desktop-mode");
      s = Math.min(vw / PORTRAIT_W, vh / PORTRAIT_H);
      stageH = Math.max(PORTRAIT_H, vh / s);
    }

    MR.stageScale = s;
    document.documentElement.style.setProperty("--s", s.toFixed(5));
    if (app) app.style.height = stageH.toFixed(1) + "px";

    // The canvas is a design-pixel box inside a CSS-scaled parent, so its
    // backing store must account for BOTH the stage scale and the device
    // pixel ratio to stay sharp. Capped at 2x: beyond that the wheel is
    // pushing several extra megapixels per frame for no visible gain.
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    MR.Wheel.resize(WHEEL_PX, s * dpr);
    MR.wheelDirty = true;

    MR.FX.resize();
    MR.Camera.measure(s);
  }

  function frame (now) {
    var dt = Math.min((now - lastFrame) / 1000, 0.05);   // clamp tab-switch spikes
    lastFrame = now;

    MR.Phys.step(dt);

    // While the wheel is idle nothing on it changes, so there is no reason to
    // clear and re-blit it 60 times a second. The canvas simply keeps its
    // last frame; `wheelDirty` forces one redraw after a resize.
    var spinning = MR.Phys.state !== "idle";
    if (spinning || MR.wheelDirty) {
      MR.Wheel.draw(MR.Phys.wheelAng, MR.Phys.wheelVel);
      if (spinning) {
        MR.Wheel.drawBall(MR.Phys.ballAng, MR.Phys.ballRad,
                          MR.Phys.ballVel - MR.Phys.wheelVel);
      }
      MR.wheelDirty = false;
    }

    MR.FX.step(dt);

    requestAnimationFrame(frame);
  }

  function scheduleLayout (delay) {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, delay || 140);
  }

  function bindControls () {
    U.$("spinBtn").addEventListener("click", function () { MR.Game.spin(); });
    U.$("dblBtn").addEventListener("click", function () { MR.Game.doubleBet(); });
    U.$("clearBtn").addEventListener("click", function () { MR.Game.clearBets(); });

    /* Repeat: tap re-places the previous round's chips.
       Hold (500ms) undoes the last stake instead — the reference layout only
       has room for three keys, so undo lives on the same one. */
    (function () {
      var btn = U.$("repeatBtn");
      var timer = null, fired = false;

      function start () {
        fired = false;
        clearTimeout(timer);
        timer = setTimeout(function () {
          fired = true;
          MR.Game.undo();
        }, 500);
      }
      function stop () { clearTimeout(timer); }

      btn.addEventListener("pointerdown", start);
      btn.addEventListener("pointerup", stop);
      btn.addEventListener("pointerleave", stop);
      btn.addEventListener("pointercancel", stop);
      btn.addEventListener("click", function () {
        if (fired) { fired = false; return; }   // the hold already handled it
        if (MR.Bets.hasLastRound()) {
          MR.Game.repeat();
        } else if (MR.Bets.history.length > 0) {
          MR.Game.undo();
        } else {
          MR.Game.repeat();
        }
      });
    })();

    var sheet = U.$("sheet");
    var soundBtn = U.$("soundToggleBtn");
    var topSoundBtn = U.$("topSoundBtn");
    var topFullscreenBtn = U.$("topFullscreenBtn");
    var rulesBtn = U.$("topRulesBtn") || U.$("menuBtn");
    var topRtpBtn = U.$("topRtpBtn");

    if (topFullscreenBtn) {
      topFullscreenBtn.addEventListener("click", function () {
        MR.Sound.unlock();
        toggleFullscreen();
      });
    }

    function updateSoundUi () {
      var muted = MR.Sound.isMuted();
      var topIcon = U.$("topSoundIcon");
      var topTxt = U.$("topSoundTxt");

      if (topSoundBtn) {
        topSoundBtn.classList.toggle("muted", muted);
      }
      if (topTxt) {
        topTxt.textContent = muted ? "MUTED" : "SOUND";
      }
      if (topIcon) {
        topIcon.setAttribute("data-lucide", muted ? "volume-x" : "volume-2");
        topIcon.innerHTML = "";
      }
      if (soundBtn) {
        soundBtn.textContent = muted ? "Sound: OFF" : "Sound: ON";
      }
      MR.Icons.render();
    }

    function switchModalTab (tabId) {
      var tabs = document.querySelectorAll(".sheetTab");
      var panes = document.querySelectorAll(".tabPane");
      for (var i = 0; i < tabs.length; i++) {
        var isMatch = tabs[i].getAttribute("data-tab") === tabId;
        tabs[i].classList.toggle("active", isMatch);
      }
      for (var j = 0; j < panes.length; j++) {
        var paneMatch = panes[j].id === tabId;
        panes[j].hidden = !paneMatch;
        panes[j].classList.toggle("active", paneMatch);
      }
      refreshModalContent();
    }

    function refreshModalContent () {
      if (!MR.RNG) return;
      var pf = MR.RNG.getProvablyFairState();
      var hashEl = U.$("pfServerHash");
      var clientEl = U.$("pfClientSeed");
      var nonceEl = U.$("pfNonce");

      if (hashEl) hashEl.value = pf.serverSeedHash;
      if (clientEl && document.activeElement !== clientEl) clientEl.value = pf.clientSeed;
      if (nonceEl) nonceEl.value = pf.nonce;

      var stats = MR.RNG.getSessionAnalytics();
      var actualEl = U.$("modalActualRtp");
      var rtpStatus = U.$("modalRtpStatus");
      var theoEl = U.$("modalTheoRtp");
      var stakedEl = U.$("modalTotalWagered");
      var wonEl = U.$("modalTotalWon");
      var roundsEl = U.$("modalRoundsCount");
      var netEl = U.$("modalNetProfit");
      var hitEl = U.$("modalHitRate");
      var hitFill = U.$("modalHitRateFill");

      if (actualEl) {
        actualEl.textContent = stats.rounds > 0 ? stats.actualRtp.toFixed(2) + "%" : "100.00%";
        actualEl.style.color = stats.actualRtp >= 100 ? "#5ce49a" : stats.actualRtp >= 90 ? "#f6cf6e" : "#ff858e";
      }
      if (rtpStatus) {
        rtpStatus.textContent = stats.rounds > 0 ? (stats.rounds + " spins tracked") : "Awaiting spins";
      }
      if (theoEl) theoEl.textContent = stats.theoreticalRtp.toFixed(2) + "%";
      if (stakedEl) stakedEl.textContent = U.money(stats.totalWagered);
      if (wonEl) wonEl.textContent = U.money(stats.totalWon);
      if (roundsEl) roundsEl.textContent = stats.rounds + " spins played";
      if (netEl) {
        var net = stats.netProfit;
        netEl.textContent = "Net: " + (net >= 0 ? "+" : "") + U.money(net);
        netEl.style.color = net >= 0 ? "#5ce49a" : "#ff858e";
      }
      if (hitEl) hitEl.textContent = stats.hitRate.toFixed(1) + "%";
      if (hitFill) hitFill.style.width = Math.min(100, Math.max(0, stats.hitRate)) + "%";

      // Hot & Cold Pockets
      var hotList = U.$("modalHotList");
      var coldList = U.$("modalColdList");
      if (hotList && stats.rounds > 0) {
        hotList.innerHTML = "";
        stats.hot.forEach(function (item) {
          var b = document.createElement("span");
          b.className = "pocketBadge c-" + MR.CFG.colourOf(item.num);
          b.textContent = item.num;
          b.title = item.count + " hits (" + item.freq.toFixed(1) + "%)";
          hotList.appendChild(b);
        });
      } else if (hotList) {
        hotList.innerHTML = '<span class="pocketTag none">Spin to track</span>';
      }

      if (coldList && stats.rounds > 0) {
        coldList.innerHTML = "";
        stats.cold.forEach(function (item) {
          var b = document.createElement("span");
          b.className = "pocketBadge c-" + MR.CFG.colourOf(item.num);
          b.textContent = item.num;
          b.title = item.count + " hits (" + item.freq.toFixed(1) + "%)";
          coldList.appendChild(b);
        });
      } else if (coldList) {
        coldList.innerHTML = '<span class="pocketTag none">Spin to track</span>';
      }

      MR.Icons.render();
    }

    // Modal Tabs
    var tabBtns = document.querySelectorAll(".sheetTab");
    for (var t = 0; t < tabBtns.length; t++) {
      (function (btn) {
        btn.addEventListener("click", function () {
          var targetTab = btn.getAttribute("data-tab");
          switchModalTab(targetTab);
        });
      })(tabBtns[t]);
    }

    // Randomize Client Seed
    var randSeedBtn = U.$("pfRandomizeBtn");
    if (randSeedBtn) {
      randSeedBtn.addEventListener("click", function () {
        if (!MR.RNG) return;
        var newSeed = MR.RNG.randomizeClientSeed();
        var clientInput = U.$("pfClientSeed");
        if (clientInput) clientInput.value = newSeed;
        MR.FX.toast("Client seed randomized");
      });
    }

    var clientInput = U.$("pfClientSeed");
    if (clientInput) {
      clientInput.addEventListener("change", function () {
        if (!MR.RNG) return;
        MR.RNG.setClientSeed(clientInput.value);
        MR.FX.toast("Client seed updated");
      });
    }

    // Provably Fair Verifier Calculator
    var vCalcBtn = U.$("vCalcBtn");
    if (vCalcBtn) {
      vCalcBtn.addEventListener("click", function () {
        var sSeed = (U.$("vServerSeed") && U.$("vServerSeed").value) || "";
        var cSeed = (U.$("vClientSeed") && U.$("vClientSeed").value) || "";
        var nonceVal = parseInt((U.$("vNonce") && U.$("vNonce").value) || "1", 10);

        if (!sSeed.trim()) {
          MR.FX.toast("Please enter a server seed");
          return;
        }

        var verification = MR.RNG.verifyOutcome(sSeed.trim(), cSeed.trim(), nonceVal);
        var vBox = U.$("vResultBox");
        var vNum = U.$("vResultNum");
        var vHmac = U.$("vResultHmac");

        if (vBox) vBox.hidden = false;
        if (vNum) {
          var col = MR.CFG.colourOf(verification.result);
          vNum.textContent = verification.result + " (" + col.toUpperCase() + ")";
          vNum.style.color = col === "red" ? "#ff858e" : col === "green" ? "#5ce49a" : "#fff";
        }
        if (vHmac) vHmac.textContent = verification.hmac;
      });
    }

    // Reset Session Stats
    var resetStatsBtn = U.$("resetStatsBtn");
    if (resetStatsBtn) {
      resetStatsBtn.addEventListener("click", function () {
        if (!MR.RNG) return;
        MR.RNG.resetSessionAnalytics();
        if (MR.Board && typeof MR.Board.updateRtpBadge === "function") {
          MR.Board.updateRtpBadge();
        }
        refreshModalContent();
        MR.FX.toast("Session statistics reset");
      });
    }

    if (topRtpBtn) {
      topRtpBtn.addEventListener("click", function () {
        MR.Sound.unlock();
        updateSoundUi();
        switchModalTab("tabRtp");
        sheet.hidden = false;
      });
    }

    if (rulesBtn) {
      rulesBtn.addEventListener("click", function () {
        MR.Sound.unlock();
        updateSoundUi();
        switchModalTab("tabMath");
        sheet.hidden = false;
      });
    }

    if (topSoundBtn) {
      topSoundBtn.addEventListener("click", function () {
        MR.Sound.unlock();
        var muted = MR.Sound.toggle();
        updateSoundUi();
        MR.FX.toast(muted ? "Sound muted" : "Sound enabled");
      });
    }

    if (soundBtn) {
      soundBtn.addEventListener("click", function () {
        var muted = MR.Sound.toggle();
        updateSoundUi();
        MR.FX.toast(muted ? "Sound muted" : "Sound enabled");
      });
    }

    var closeX = U.$("sheetCloseX");
    if (closeX) {
      closeX.addEventListener("click", function () { sheet.hidden = true; });
    }
    var closeBtn = U.$("sheetClose");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () { sheet.hidden = true; });
    }
    sheet.addEventListener("click", function (e) {
      if (e.target === sheet) sheet.hidden = true;
    });

    /* Handle tab leaving and returning: prevent stale delayed popups or out-of-order results */
    function onLeave () {
      MR.Game.fastForward();
    }

    function onReturn () {
      lastFrame = performance.now();
      MR.wheelDirty = true;
      MR.Sound.stopSpeech();
      MR.FX.clearAll();
      MR.Board.hideTip();
      MR.Board.refreshHud(MR.Game.busy);
      scheduleLayout(60);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) {
        onLeave();
      } else {
        onReturn();
      }
    });
    global.addEventListener("pagehide", onLeave);
    global.addEventListener("blur", function () {
      if (document.hidden) onLeave();
    });
    global.addEventListener("pageshow", onReturn);
    global.addEventListener("focus", onReturn);

    /* keep the fit honest through rotation and browser-chrome changes */
    global.addEventListener("resize", function () { scheduleLayout(140); });
    global.addEventListener("orientationchange", function () { scheduleLayout(320); });
    if (global.visualViewport) {
      global.visualViewport.addEventListener("resize", function () { scheduleLayout(140); });
    }

    /* Fullscreen change tracking */
    document.addEventListener("fullscreenchange", updateFullscreenUi);
    document.addEventListener("webkitfullscreenchange", updateFullscreenUi);
    document.addEventListener("mozfullscreenchange", updateFullscreenUi);
    document.addEventListener("MSFullscreenChange", updateFullscreenUi);

    /* Desktop Keyboard Shortcuts */
    global.addEventListener("keydown", function (e) {
      // Don't intercept if user is typing in an input field
      if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

      var key = e.key.toLowerCase();
      if (key === "f" || e.key === "F11") {
        if (key === "f") e.preventDefault();
        MR.Sound.unlock();
        toggleFullscreen();
      } else if (key === " " || key === "enter") {
        e.preventDefault();
        MR.Sound.unlock();
        MR.Game.spin();
      } else if (key === "c" || key === "delete" || key === "backspace") {
        e.preventDefault();
        MR.Sound.unlock();
        MR.Game.clearBets();
      } else if (key === "d" || key === "x" || key === "2") {
        e.preventDefault();
        MR.Sound.unlock();
        MR.Game.doubleBet();
      } else if (key === "r" || key === "u" || key === "z") {
        e.preventDefault();
        MR.Sound.unlock();
        if (MR.Bets.hasLastRound()) {
          MR.Game.repeat();
        } else if (MR.Bets.history.length > 0) {
          MR.Game.undo();
        } else {
          MR.Game.repeat();
        }
      } else if (key === "m") {
        e.preventDefault();
        MR.Sound.unlock();
        var muted = MR.Sound.toggle();
        updateSoundUi();
        MR.FX.toast(muted ? "Sound muted" : "Sound enabled");
      } else if (key === "?" || key === "h") {
        e.preventDefault();
        MR.Sound.unlock();
        updateSoundUi();
        switchModalTab("tabMath");
        sheet.hidden = false;
      } else if (key >= "1" && key <= "6") {
        var idx = parseInt(key, 10) - 1;
        if (idx >= 0 && idx < MR.CFG.CHIPS.length) {
          var rail = U.$("chipRail");
          if (rail && rail.children[idx]) {
            rail.children[idx].dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
          }
        }
      } else if (key === "escape") {
        if (!sheet.hidden) {
          sheet.hidden = true;
        }
      }
    });

    /* mobile hygiene: no pinch-zoom, no double-tap zoom, no rubber-banding */
    document.addEventListener("gesturestart", function (e) { e.preventDefault(); });
    document.addEventListener("dblclick", function (e) { e.preventDefault(); });
    document.addEventListener("touchmove", function (e) {
      if (e.touches.length > 1) e.preventDefault();
    }, { passive: false });
  }

  function runSplashPreloader (onComplete) {
    MR.isSplashActive = true;
    var splashEl = U.$("splash");
    var fillEl = U.$("splashBarFill");
    var statusEl = U.$("splashStatus");
    var pctEl = U.$("splashPct");

    var currentPct = 0;
    var targetPct = 0;
    var isDone = false;
    var completed = false;
    var startTime = performance.now();
    var MIN_SPLASH_MS = 3000;

    function finish () {
      if (completed) return;
      var elapsed = performance.now() - startTime;
      if (elapsed < MIN_SPLASH_MS) {
        setTimeout(finish, MIN_SPLASH_MS - elapsed);
        return;
      }
      completed = true;
      if (splashEl) {
        splashEl.classList.add("splash-out");
        setTimeout(function () {
          MR.isSplashActive = false;
          if (splashEl.parentNode) splashEl.parentNode.removeChild(splashEl);
          if (onComplete) onComplete();
        }, 650);
      } else {
        MR.isSplashActive = false;
        if (onComplete) onComplete();
      }
    }

    function setStep (pct, text) {
      targetPct = pct;
      if (statusEl && text) statusEl.textContent = text;
    }

    var timer = setInterval(function () {
      if (currentPct < targetPct) {
        currentPct += Math.max(1, Math.ceil((targetPct - currentPct) * 0.15));
        if (currentPct > targetPct) currentPct = targetPct;
        if (fillEl) fillEl.style.width = currentPct + "%";
        if (pctEl) pctEl.textContent = currentPct + "%";
      }

      if (isDone && currentPct >= 100) {
        clearInterval(timer);
        finish();
      }
    }, 20);

    /* Allow unlocking audio on tap */
    if (splashEl) {
      splashEl.addEventListener("pointerdown", function () {
        MR.Sound.unlock();
      });
    }

    /* Asynchronous preloading sequence spanning at least 3 seconds */
    setStep(15, "Initializing Casino Engine...");

    setTimeout(function () {
      MR.Icons.render();
      setStep(38, "Rendering High-Precision Vectors...");
    }, 600);

    setTimeout(function () {
      MR.Wheel.attach(U.$("wheelCv"), U.$("wheelStatic"));
      MR.FX.attach(U.$("fxCv"));
      MR.Game.init();
      bindControls();
      layout();
      lastFrame = performance.now();
      requestAnimationFrame(frame);
      setStep(65, "Synthesizing Studio Audio Suite...");
    }, 1250);

    setTimeout(function () {
      layout();
      setStep(86, "Syncing Table Bets & Fair Play RNG...");
    }, 1950);

    setTimeout(function () {
      setStep(96, "Calibrating 13-Pocket Rotor Physics...");
    }, 2550);

    setTimeout(function () {
      setStep(100, "VIP Table Ready");
      isDone = true;
    }, 3100);
  }

  function boot () {
    runSplashPreloader(function () {
      layout();
      if (!MR.Sound.isMuted() && MR.Bets.total() === 0) {
        setTimeout(function () {
          MR.Sound.announcePlaceBets();
        }, 400);
      }

      /* Universal user gesture unlock: ensures AudioContext and SpeechSynthesis are primed */
      function unlockAudio () {
        MR.Sound.unlock();
      }
      window.addEventListener("pointerdown", unlockAudio, { passive: true });
      window.addEventListener("touchstart", unlockAudio, { passive: true });
      window.addEventListener("click", unlockAudio, { passive: true });
      window.addEventListener("keydown", unlockAudio, { passive: true });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }

})(window);
