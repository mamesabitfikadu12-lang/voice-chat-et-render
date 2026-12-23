/* ==========================================================================
   game.js — round flow

   ROUND TIMELINE
   --------------
     0ms      SPIN pressed  -> camera zooms in (600ms)
     220ms    ball launches (overlaps the camera move, so the two read as one
              continuous gesture rather than a wait-then-go)
     ~4-8s    ball settles  -> hub reports the number, result pushed to the
              history strip
     +1500ms  hold the zoomed view so the player can read the result
     +620ms   camera zooms out, then payouts resolve on the normal layout:
              winning zones highlight, coins shower from the winning chip, the
              avatar pops, the balance counts up
     +2100ms  table clears, betting re-opens
   ========================================================================== */
(function (global) {
  "use strict";

  var MR = global.MR;
  var U = MR.U;

  MR.Game = {

    busy: false,
    results: [],
    pendingResult: null,
    timers: [],

    schedule: function (fn, ms) {
      var self = this;
      var id = setTimeout(function () {
        var idx = self.timers.indexOf(id);
        if (idx !== -1) self.timers.splice(idx, 1);
        fn();
      }, ms);
      this.timers.push(id);
      return id;
    },

    clearAllTimers: function () {
      for (var i = 0; i < this.timers.length; i++) {
        clearTimeout(this.timers[i]);
      }
      this.timers = [];
    },

    init: function () {
      MR.Bets.init();
      MR.Board.build();
      MR.Board.buildChips();
      MR.Board.refreshHud(false);

      MR.Board.onBet = this.placeBet.bind(this);
      MR.Phys.onSeated = this.onBallSeated.bind(this);
    },

    /* --------------------------- BETTING ---------------------------- */
    placeBet: function (betId, cell) {
      if (this.busy) return;
      MR.Sound.unlock();

      var amt = MR.Board.chipValue();
      var err = MR.Bets.stake(betId, amt);

      if (err) {
        MR.Sound.deny();
        MR.FX.toast(err);
        return;
      }
      MR.Sound.chip();
      MR.Board.paintChip(cell, betId);
      MR.Board.showTip(cell, betId);
      MR.Board.refreshHud(false);
    },

    /** Re-place the previous round's chips. Bound to the circular-arrow key. */
    repeat: function () {
      if (this.busy) return;
      MR.Sound.unlock();

      var err = MR.Bets.repeat();
      if (err) {
        MR.Sound.deny();
        MR.FX.toast(err);
        return;
      }
      MR.Sound.chip();
      MR.Board.repaintAll();
      MR.Board.refreshHud(false);
      MR.FX.toast("Bet repeated · " + U.money(MR.Bets.total()));
    },

    /** Undo the last stake. Bound to a hold on the repeat key. */
    undo: function () {
      if (this.busy) return;
      var id = MR.Bets.undo();
      if (!id) {
        MR.Sound.deny();
        MR.FX.toast("Nothing to undo");
        return;
      }
      MR.Sound.chip();
      MR.Board.paintChip(MR.Board.cellOf(id), id);
      MR.Board.refreshHud(false);
      MR.FX.toast("Undo");
    },

    doubleBet: function () {
      if (this.busy) return;
      var err = MR.Bets.double();
      if (err) {
        MR.Sound.deny();
        MR.FX.toast(err);
        return;
      }
      MR.Sound.chip();
      MR.Board.repaintAll();
      MR.Board.refreshHud(false);
      MR.FX.toast("Doubled · " + U.money(MR.Bets.total()));
    },

    clearBets: function () {
      if (this.busy) return;
      if (MR.Bets.total() <= 0) {
        MR.Sound.deny();
        MR.FX.toast("No bets to clear");
        return;
      }
      var refunded = MR.Bets.clearActive();
      MR.Sound.chip();
      MR.Board.clearChips();
      MR.Board.hideTip();
      MR.Board.refreshHud(false);
      MR.FX.toast("Bets cleared · " + U.money(refunded) + " returned");
    },

    /* ---------------------------- SPIN ------------------------------ */
    spin: function () {
      if (this.busy || MR.Bets.total() <= 0) return;
      var self = this;
      MR.Sound.unlock();

      // Freeze the layout now, while the chips are still on the table, so
      // Repeat can rebuild it after the round clears.
      MR.Bets.snapshot();

      this.busy = true;
      U.$("app").classList.add("busy");
      MR.Board.refreshHud(true);
      MR.Board.hideTip();

      // Hide the result disc so the turret cross is visible while spinning.
      var hub = U.$("hub");
      if (hub) hub.classList.remove("on", "pop");

      /* ---- CASINO CERTIFIED PRNG: Provably Fair HMAC-SHA256 outcome --- */
      var spinRecord = MR.RNG ? MR.RNG.generateSpinResult() : { result: MR.CFG.WHEEL_ORDER[Math.floor(U.random() * MR.CFG.WHEEL_ORDER.length)] };
      var result = spinRecord.result;
      this.pendingSpinRecord = spinRecord;
      this.pendingResult = result;

      MR.Sound.announceNoMoreBets();

      MR.Camera["in"]();
      this.schedule(function () {
        if (!self.busy) return;
        MR.Phys.launch(result);
      }, MR.CFG.TIME.launchDelay);
    },

    /* -------------------------- BALL LANDS -------------------------- */
    onBallSeated: function (result) {
      var self = this;
      if (!this.busy) return;
      var colour = MR.CFG.colourOf(result);

      /* The result disc fades in over the turret carrying the number. */
      var hub = U.$("hub");
      var num = U.$("hubNum");
      if (num) {
        num.textContent = String(result);
        num.style.color = colour === "red" ? "#ff858e"
                        : colour === "green" ? "#5ce49a"
                        : "#ffffff";
      }
      if (hub) {
        if (colour === "red") {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #b51c27 0%, #680d14 52%, #2c0408 100%)";
          hub.style.borderColor = "rgba(255,140,150,.65)";
        } else if (colour === "green") {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #1fa864 0%, #065b33 52%, #022916 100%)";
          hub.style.borderColor = "rgba(130,255,185,.65)";
        } else {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #4a545c 0%, #20262c 52%, #0a0d10 100%)";
          hub.style.borderColor = "rgba(200,220,240,.45)";
        }
        hub.classList.remove("pop");
        void hub.offsetWidth;
        hub.classList.add("on", "pop");
      }

      /* Announce landed result with dealer voice: e.g. "2, Black, Even" or "7, Red, Odd, lose" */
      var isLoss = MR.Bets.total() > 0 && !MR.Bets.hasWinningBet(result);
      MR.Sound.announceResult(result, isLoss);

      this.results.unshift(result);
      this.results = this.results.slice(0, 9);
      MR.Board.pushHistory(this.results);

      /* hold the zoomed view, then pull the camera back for the payout */
      this.schedule(function () {
        if (!self.busy) return;
        MR.Camera.out();
        self.schedule(function () {
          if (!self.busy) return;
          self.resolve(result);
        }, MR.CFG.TIME.camOut);
      }, MR.CFG.TIME.holdResult);
    },

    /* --------------------------- PAYOUT ----------------------------- */
    resolve: function (result) {
      var self = this;
      if (!this.busy) return;
      var before = MR.Bets.balance;
      var out = MR.Bets.resolve(result);

      /* Record round in certified casino analytics & RTP engine */
      if (MR.RNG && this.pendingSpinRecord) {
        MR.RNG.recordRound(this.pendingSpinRecord, out.staked, out.payout, MR.Bets.lastRound || {});
        if (MR.Board && typeof MR.Board.updateRtpBadge === "function") {
          MR.Board.updateRtpBadge();
        }
      }

      if (out.payout > 0) {
        var best = out.wins[0];

        out.wins.forEach(function (w) {
          var cell = MR.Board.cellOf(w.id);
          if (!cell) return;
          cell.classList.add("hot");
          var chip = cell.querySelector(".chip");
          if (chip) chip.classList.add("win");
          MR.FX.coinBurst(cell);
          if (w.ret > best.ret) best = w;
        });

        MR.FX.callout(out.net > 0 ? "You win!" : "Zero pays", out.payout);
        (out.net > out.staked ? MR.Sound.bigWin : MR.Sound.win)();
        MR.Sound.announceWin();
        MR.Board.countUp(before, MR.Bets.balance);
      } else {
        MR.Sound.lose();
        MR.FX.toast(MR.CFG.colourOf(result).toUpperCase() + " " + result + " · no win");
      }

      this.schedule(function () {
        self.endRound();
      }, MR.CFG.TIME.clearTable);
    },

    endRound: function () {
      this.clearAllTimers();
      MR.Bets.clear();
      MR.Board.clearChips();
      MR.Phys.reset();

      this.busy = false;
      this.pendingResult = null;
      U.$("app").classList.remove("busy");

      /* Dealer prompt for next bet */
      MR.Sound.announcePlaceBets();

      if (MR.Bets.balance < MR.CFG.LIMITS.min) {
        MR.Bets.balance = MR.CFG.START_BALANCE;
        MR.FX.toast("Balance topped up");
      }
      MR.Board.refreshHud(false);
    },

    /** Instantly settle any in-flight spin quietly when player leaves or backgrounds the window. */
    fastForward: function () {
      this.clearAllTimers();
      MR.Sound.stopSpeech();
      MR.FX.clearAll();
      MR.Board.hideTip();

      if (!this.busy) return;

      var result = this.pendingResult;
      if (result == null) {
        result = MR.CFG.WHEEL_ORDER[0];
      }

      // Seat the ball in target pocket instantly
      MR.Phys.snapTo(result);

      // Resolve bets if still active on the table
      if (MR.Bets.total() > 0) {
        MR.Bets.resolve(result);
      }

      // Record result in history if not already recorded
      if (this.results[0] !== result) {
        this.results.unshift(result);
        this.results = this.results.slice(0, 9);
        MR.Board.pushHistory(this.results);
      }

      // Update center hub quietly without animations
      var colour = MR.CFG.colourOf(result);
      var hub = U.$("hub");
      var num = U.$("hubNum");
      if (num) {
        num.textContent = String(result);
        num.style.color = colour === "red" ? "#ff858e"
                        : colour === "green" ? "#5ce49a"
                        : "#ffffff";
      }
      if (hub) {
        if (colour === "red") {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #b51c27 0%, #680d14 52%, #2c0408 100%)";
          hub.style.borderColor = "rgba(255,140,150,.65)";
        } else if (colour === "green") {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #1fa864 0%, #065b33 52%, #022916 100%)";
          hub.style.borderColor = "rgba(130,255,185,.65)";
        } else {
          hub.style.background = "radial-gradient(62% 62% at 34% 26%, #4a545c 0%, #20262c 52%, #0a0d10 100%)";
          hub.style.borderColor = "rgba(200,220,240,.45)";
        }
        hub.classList.remove("pop");
        hub.classList.add("on");
      }

      MR.Camera.out();

      // Clear active table bets and chips
      MR.Bets.clear();
      MR.Board.clearChips();

      this.busy = false;
      this.pendingResult = null;
      var app = U.$("app");
      if (app) app.classList.remove("busy");

      if (MR.Bets.balance < MR.CFG.LIMITS.min) {
        MR.Bets.balance = MR.CFG.START_BALANCE;
      }
      MR.Board.refreshHud(false);
    }
  };

})(window);
