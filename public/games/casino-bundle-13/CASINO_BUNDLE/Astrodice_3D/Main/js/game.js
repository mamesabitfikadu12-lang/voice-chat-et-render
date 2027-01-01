// ----------------------------------------------------
// CORE GAME LOGIC EVALUATOR & USER CONTROLLER BINDINGS
// ----------------------------------------------------

const showWinToastNotification = (amount) => {
  const toast = document.getElementById('win_toast_notification');
  const amountEl = document.getElementById('win_toast_amount');
  if (!toast || !amountEl) return;

  amountEl.textContent = `+$${amount.toLocaleString()}`;
  toast.classList.add('active');

  if (window.toastTimeout) clearTimeout(window.toastTimeout);
  window.toastTimeout = setTimeout(() => {
    toast.classList.remove('active');
  }, 3500);
};

// Real-time Logger list helper
window.addHistoryLog = (type, message, details = "") => {
  const list = document.getElementById('history_logs_list');
  if (!list) return;

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  let itemClass = 'history-item-system';
  if (type === 'win') itemClass = 'history-win';
  if (type === 'lose') itemClass = 'history-lose';
  if (type === 'refill') itemClass = 'history-refill';

  const li = document.createElement('li');
  li.className = itemClass;
  li.innerHTML = `
    <span class="h-dot"></span>
    <span class="h-msg" title="${message}">${message} ${details ? `(${details})` : ''}</span>
    <span class="h-time">${timeStr}</span>
  `;

  list.insertBefore(li, list.firstChild);

  // Keep up to 25 items to prevent DOM bloat
  while (list.children.length > 25) {
    list.removeChild(list.lastChild);
  }

  // Preserve active history filters on newly added items
  const activeTab = document.querySelector('.filter-tab.active');
  if (activeTab) {
    const filterType = activeTab.getAttribute('data-filter');
    if (typeof applyHistoryFilter === 'function') {
      applyHistoryFilter(filterType);
    }
  }
};

// Real-time stats update helper
window.updateDesktopStats = () => {
  const totalSpinsElem = document.getElementById('stat_total_spins');
  const biggestWinElem = document.getElementById('stat_biggest_win');
  const totalWonElem = document.getElementById('stat_total_won');
  const rtpElem = document.getElementById('stat_rtp_val');

  if (totalSpinsElem) totalSpinsElem.textContent = window.totalSpins;
  if (biggestWinElem) biggestWinElem.textContent = window.biggestWin.toLocaleString() + " G";
  if (totalWonElem) totalWonElem.textContent = window.totalWon.toLocaleString() + " G";
  
  if (rtpElem) {
    const rtp = window.totalBetAmount > 0 ? Math.round((window.totalWon / window.totalBetAmount) * 100) : 0;
    rtpElem.textContent = rtp + '%';
  }
};

window.evaluateGameRound = () => {
  const hits = [];
  let totalMultiplier = 0;

  // Clear previous highlighted hits
  document.querySelectorAll('.left-pay-row').forEach(row => row.classList.remove('active-hit'));

  // Check for three columns matching sequence
  Object.keys(window.ANIMALS).forEach((key) => {
    const animalData = window.ANIMALS[key];
    
    const col1 = [0, 3, 6].filter(idx => window.diceResults[idx] === key);
    const col2 = [1, 4, 7].filter(idx => window.diceResults[idx] === key);
    const col3 = [2, 5, 8].filter(idx => window.diceResults[idx] === key);

    if (col1.length > 0 && col2.length > 0 && col3.length > 0) {
      // Build exactly one cell path for each hit
      const winningIndices = [col1[0], col2[0], col3[0]];
      hits.push({
        id: `ways_${key}`,
        indices: winningIndices,
        label: animalData.label + ' ' + animalData.name,
        multiplier: animalData.multiplier,
        animalKey: key
      });
      totalMultiplier += animalData.multiplier;
    }
  });

  const msgNode = document.getElementById('status_win_msg');

  if (hits.length > 0) {
    const winnings = Math.round(window.bet * totalMultiplier);
    window.balance += winnings;
    window.wonAmount = winnings;

    // Accumulate metrics
    window.biggestWin = Math.max(window.biggestWin, winnings);
    window.totalWon += winnings;

    // Highlight cells
    window.winningMeshIndices = [];
    hits.forEach((hit) => {
      hit.indices.forEach((cellIdx) => {
        const cell = document.getElementById(`hl_${cellIdx}`);
        if (cell) cell.classList.add('winner-flash');
        if (!window.winningMeshIndices.includes(cellIdx)) {
          window.winningMeshIndices.push(cellIdx);
        }
      });
    });

    // Highlight left side pay table lists
    hits.forEach((hit) => {
      const payrow = document.getElementById(`lpay_${hit.animalKey}`);
      if (payrow) {
        payrow.classList.add('active-hit');
      }
    });

    // Log the jackpot or win
    window.addHistoryLog('win', `Won +$${winnings.toLocaleString()}`, `${hits[0].label}`);

    window.triggerCoinExplosion();
    window.drawThunderStrikes(hits);

    msgNode.textContent = `WIN! x${totalMultiplier} MULTIPLIER 🎉`;
    
    showWinToastNotification(winnings);

    if (totalMultiplier >= 8) {
      window.AudioEngine.playJackpot();
    } else {
      window.AudioEngine.playWinLine();
    }
  } else {
    msgNode.textContent = 'Better luck next time';
    window.AudioEngine.playNoWin();

    window.addHistoryLog('lose', `No Matches (-$${window.bet.toLocaleString()})`);
  }

  updateUI();
  window.updateDesktopStats();

  // Auto-Spin Scheduler
  if (window.isAutoSpinning) {
    if (window.balance >= window.bet) {
      if (window.autoSpinTimeout) clearTimeout(window.autoSpinTimeout);
      window.autoSpinTimeout = setTimeout(() => {
        if (window.isAutoSpinning && !window.isSpinning) {
          const spinBtn = document.getElementById('btn_spin');
          if (spinBtn) spinBtn.click();
        }
      }, 1900);
    } else {
      window.isAutoSpinning = false;
      const autoBtn = document.getElementById('btn_auto_spin');
      if (autoBtn) autoBtn.classList.remove('active-auto');
      updateUI();
    }
  }
};

const updateUI = () => {
  document.getElementById('balance_num_val').textContent = `$${window.balance.toLocaleString()}`;
  document.getElementById('bet_val_text').textContent = `$${window.bet.toLocaleString()}`;

  // Manage buttons disable states during active rolling or auto spinning
  document.getElementById('btn_spin').disabled = window.isSpinning;
  document.getElementById('btn_bet_min').disabled = window.isSpinning || window.isAutoSpinning;
  document.getElementById('btn_bet_max').disabled = window.isSpinning || window.isAutoSpinning;
  document.getElementById('btn_bet_minus').disabled = window.isSpinning || window.isAutoSpinning || window.bet <= 10;
  document.getElementById('btn_bet_plus').disabled = window.isSpinning || window.isAutoSpinning || window.bet >= Math.min(100, window.balance);
  document.getElementById('btn_reset_balance').disabled = window.isSpinning || window.isAutoSpinning;

  const spinBtn = document.getElementById('btn_spin');
  const statusCard = document.getElementById('status_band');

  if (window.isSpinning) {
    spinBtn.classList.add('active-spin');
    statusCard.classList.add('spinning');
    document.getElementById('spin_button_text').textContent = "ROLL";
  } else {
    spinBtn.classList.remove('active-spin');
    statusCard.classList.remove('spinning');
    document.getElementById('spin_button_text').textContent = "SPIN";
  }

  // Refill credits dialog modal trigger
  if (window.balance < window.bet && !window.isSpinning) {
    if (window.isAutoSpinning) {
      window.isAutoSpinning = false;
      const autoBtn = document.getElementById('btn_auto_spin');
      if (autoBtn) autoBtn.classList.remove('active-auto');
    }
    document.getElementById('warn_bet_val_text').textContent = `$${window.bet.toLocaleString()}`;
    document.getElementById('out_of_coins_modal').classList.add('active');
  } else {
    document.getElementById('out_of_coins_modal').classList.remove('active');
  }
};

const setSelectedBetMessage = () => {
  const msgNode = document.getElementById('status_win_msg');
  if (msgNode) msgNode.textContent = 'SELECT YOUR BET';
};

// Controls callbacks
document.getElementById('btn_bet_minus').addEventListener('click', () => {
  if (window.isSpinning) return;
  window.AudioEngine.playBetChange();
  window.bet = Math.max(10, window.bet - 10);
  updateUI();
  setSelectedBetMessage();
});

document.getElementById('btn_bet_plus').addEventListener('click', () => {
  if (window.isSpinning) return;
  window.AudioEngine.playBetChange();
  const nextBet = window.bet + 10;
  if (nextBet <= window.balance && nextBet <= 100) {
    window.bet = nextBet;
  } else {
    window.bet = Math.max(10, Math.min(100, window.balance));
  }
  updateUI();
  setSelectedBetMessage();
});

document.getElementById('btn_bet_min').addEventListener('click', () => {
  if (window.isSpinning) return;
  window.AudioEngine.playBetChange();
  window.bet = 10;
  updateUI();
  setSelectedBetMessage();
});

document.getElementById('btn_bet_max').addEventListener('click', () => {
  if (window.isSpinning) return;
  window.AudioEngine.playBetChange();
  const maxLimit = Math.min(window.balance, 100);
  window.bet = Math.max(10, Math.floor(maxLimit / 10) * 10);
  updateUI();
  setSelectedBetMessage();
});

document.getElementById('btn_refill_credits').addEventListener('click', () => {
  window.AudioEngine.playJackpot();
  window.balance += 1000;
  document.getElementById('status_win_msg').textContent = "SELECT YOUR BET";
  document.getElementById('out_of_coins_modal').classList.remove('active');
  window.addHistoryLog('refill', 'Free coin restock activated: +$1,000');
  updateUI();
  window.updateDesktopStats();
});

const closeToastBtn = document.getElementById('btn_close_toast');
if (closeToastBtn) {
  closeToastBtn.addEventListener('click', () => {
    const toast = document.getElementById('win_toast_notification');
    if (toast) toast.classList.remove('active');
    if (window.toastTimeout) clearTimeout(window.toastTimeout);
  });
}

// Roll trigger
document.getElementById('btn_spin').addEventListener('click', () => {
  if (window.isSpinning || window.balance < window.bet) return;

  if (window.autoSpinTimeout) {
    clearTimeout(window.autoSpinTimeout);
    window.autoSpinTimeout = null;
  }

  window.AudioEngine.playClick();

  window.totalSpins++;
  window.totalBetAmount += window.bet;

  // Clean overlays
  window.clearLightning();
  window.winningMeshIndices = [];
  for (let idx = 0; idx < 9; idx++) {
    document.getElementById(`hl_${idx}`).classList.remove('winner-flash');
  }
  document.getElementById('payout_lbl_banner').classList.remove('active');

  const toast = document.getElementById('win_toast_notification');
  if (toast) toast.classList.remove('active');

  window.balance -= window.bet;
  window.isSpinning = true;
  window.stopTriggered = false;

  document.getElementById('status_win_msg').textContent = 'ROLLING...';

  // Seed landed symbols
  window.diceResults = Array.from({ length: 9 }, () => {
    return window.selectSeededAnimal();
  });

  // Re-display Provably Fair Hash readout
  const labelHash = document.getElementById('lbl_desktop_hash');
  if (labelHash) {
    labelHash.textContent = window.gamePRNG.getHashForNextRoll();
  }

  const now = performance.now();
  for (let i = 0; i < 9; i++) {
    window.spinStartTimes[i] = now;
  }

  // Column offsets (dynamic based on spinSpeedMode)
  const baseOffs = window.spinSpeedMode === 'instant' ? [50, 100, 150] : (window.spinSpeedMode === 'turbo' ? [600, 800, 1000] : [1500, 2000, 2500]);
  window.spinDurations[0] = baseOffs[0]; window.spinDurations[1] = baseOffs[1]; window.spinDurations[2] = baseOffs[2];
  window.spinDurations[3] = baseOffs[0]; window.spinDurations[4] = baseOffs[1]; window.spinDurations[5] = baseOffs[2];
  window.spinDurations[6] = baseOffs[0]; window.spinDurations[7] = baseOffs[1]; window.spinDurations[8] = baseOffs[2];

  updateUI();
});

// Auto spin controller
document.getElementById('btn_auto_spin').addEventListener('click', () => {
  window.AudioEngine.playClick();
  window.isAutoSpinning = !window.isAutoSpinning;
  const autoBtn = document.getElementById('btn_auto_spin');

  if (window.isAutoSpinning) {
    autoBtn.classList.add('active-auto');
    window.addHistoryLog('system', 'Auto Spin system active');

    if (!window.isSpinning) {
      if (window.balance >= window.bet) {
        const spinBtn = document.getElementById('btn_spin');
        if (spinBtn) spinBtn.click();
      } else {
        window.isAutoSpinning = false;
        autoBtn.classList.remove('active-auto');
        updateUI();
      }
    }
  } else {
    autoBtn.classList.remove('active-auto');
    window.addHistoryLog('system', 'Auto Spin system offline');
    if (window.autoSpinTimeout) {
      clearTimeout(window.autoSpinTimeout);
      window.autoSpinTimeout = null;
    }
  }
});

document.getElementById('btn_reset_balance').addEventListener('click', () => {
  if (window.isSpinning) return;
  window.AudioEngine.playBetChange();
  window.balance = ((window.parent&&window.parent.user&&typeof window.parent.user.coins==="number")?window.parent.user.coins:(Number(new URLSearchParams(location.search).get("coins"))||0));
  if (window.bet > window.balance) {
    window.bet = window.balance;
  }
  updateUI();
  window.updateDesktopStats();
});

document.getElementById('btn_rules_trigger').addEventListener('click', () => {
  window.AudioEngine.playClick();
  document.getElementById('rules_modal').classList.add('active');
});

document.getElementById('btn_close_rules').addEventListener('click', () => {
  window.AudioEngine.playClick();
  document.getElementById('rules_modal').classList.remove('active');
});

document.getElementById('btn_mute_trigger').addEventListener('click', () => {
  const muted = window.AudioEngine.toggleMute();
  window.AudioEngine.playClick();

  const onIcon = document.getElementById('svg_sound_on');
  const offIcon = document.getElementById('svg_sound_off');

  if (muted) {
    onIcon.classList.add('hidden');
    offIcon.classList.remove('hidden');
  } else {
    onIcon.classList.remove('hidden');
    offIcon.classList.add('hidden');
  }
});

// Splash page entry sequence
const startSplashSequence = () => {
  const splashScreen = document.getElementById('splash_screen');
  const progressBar = document.getElementById('splash_progress_bar');
  const statusLabel = document.getElementById('splash_status_lbl');
  const percentageLabel = document.getElementById('splash_status_percentage');

  if (!splashScreen || !progressBar || !statusLabel || !percentageLabel) return;

  const loadingSteps = [
    { text: 'CONNECTING SYSTEMS & MEMORY CHIPS...', limit: 20 },
    { text: 'COMPILING HIGH-FIDELITY DICE TEXTURES...', limit: 45 },
    { text: 'RENDERING SOLID 3D DICING GEOMETRY...', limit: 70 },
    { text: 'ALIGNING TARGET LANDING EULERS...', limit: 90 },
    { text: 'FINALIZING GRAPHICS VIEWPORT STAGE...', limit: 100 }
  ];

  let currentPercent = 0;
  let stepIdx = 0;
  const startTime = Date.now();
  const minDuration = 2500; 

  const interval = setInterval(() => {
    if (currentPercent >= 100) {
      clearInterval(interval);
      
      progressBar.style.width = '100%';
      percentageLabel.textContent = '100%';
      statusLabel.textContent = 'SYSTEMS STABILIZED!';

      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minDuration - elapsed);

      setTimeout(() => {
        splashScreen.classList.add('hidden-splash');
        document.body.classList.remove('splash-active');
      }, remaining);
      return;
    }

    currentPercent += Math.floor(Math.random() * 4) + 3; 
    if (currentPercent > 100) currentPercent = 100;

    if (stepIdx < loadingSteps.length && currentPercent >= loadingSteps[stepIdx].limit) {
      stepIdx++;
    }
    const actualStepIdx = Math.min(stepIdx, loadingSteps.length - 1);

    progressBar.style.width = `${currentPercent}%`;
    percentageLabel.textContent = `${currentPercent}%`;
    statusLabel.textContent = loadingSteps[actualStepIdx].text;
  }, 110); 
};

// Graphics preload loader
const preloadSpaceSymbols = (onComplete) => {
  let loadedCount = 0;
  const keys = Object.keys(window.ANIMALS);
  const total = keys.length;

  keys.forEach(key => {
    const img = new Image();
    img.crossOrigin = 'anonymous'; 
    img.src = window.ANIMALS[key].imgUrl;
    img.onload = () => {
      window.preloadedImages[key] = img;
      loadedCount++;
      if (loadedCount === total) {
        onComplete();
      }
    };
    img.onerror = () => {
      console.error(`Failed to load symbol image: ${key}, using vector fallback`);
      const fallbackCanvas = document.createElement('canvas');
      fallbackCanvas.width = 128;
      fallbackCanvas.height = 128;
      const fallbackCtx = fallbackCanvas.getContext('2d');
      if (fallbackCtx) {
        fallbackCtx.fillStyle = '#1e1b4b';
        fallbackCtx.fillRect(0, 0, 128, 128);
      }
      window.preloadedImages[key] = fallbackCanvas;
      loadedCount++;
      if (loadedCount === total) {
        onComplete();
      }
    };
  });
};

// Initialize entry setups
window.addEventListener('DOMContentLoaded', () => {
  try {
    preloadSpaceSymbols(() => {
      try {
        window.initThreeEngine();
        window.recalculateEngineWeights(); 
        updateUI();
        window.updateDesktopStats();
      } catch (threeError) {
        console.error("ThreeJS start error:", threeError);
      }
    });
    
    const winMsg = document.getElementById('status_win_msg');
    if (winMsg) {
      winMsg.textContent = 'SELECT YOUR BET';
    }

    // Initialize layout resolution & desktop bindings
    detectAndApplyLayout();
    initDesktopControls();

    startSplashSequence();
  } catch (e) {
    console.error("Initialization error:", e);
    const splash = document.getElementById('splash_screen');
    if (splash) splash.remove();
    document.body.classList.remove('splash-active');
  }
});

// High-fidelity Desktop vs Mobile runtime layout detection
const detectAndApplyLayout = () => {
  const isDesktop = window.innerWidth >= 1024;
  if (isDesktop) {
    document.documentElement.classList.add('is-desktop');
    document.documentElement.classList.remove('is-mobile');
    document.body.classList.add('is-desktop');
    document.body.classList.remove('is-mobile');
  } else {
    document.documentElement.classList.add('is-mobile');
    document.documentElement.classList.remove('is-desktop');
    document.body.classList.add('is-mobile');
    document.body.classList.remove('is-desktop');
  }
};

window.addEventListener('resize', detectAndApplyLayout);

// Dynamic history logs filter state mapping
const applyHistoryFilter = (filterType) => {
  const items = document.querySelectorAll('#history_logs_list li');
  items.forEach(li => {
    if (filterType === 'all') {
      li.style.display = '';
    } else if (filterType === 'win') {
      if (li.classList.contains('history-win')) li.style.display = '';
      else li.style.display = 'none';
    } else if (filterType === 'bet') {
      if (li.classList.contains('history-lose')) li.style.display = '';
      else li.style.display = 'none';
    } else if (filterType === 'system') {
      if (li.classList.contains('history-item-system') || li.classList.contains('history-refill')) li.style.display = '';
      else li.style.display = 'none';
    }
  });
};

// Bind specialized controller inputs for desktop console card widgets
const initDesktopControls = () => {
  const speedNormal = document.getElementById('speed_normal');
  const speedTurbo = document.getElementById('speed_turbo');
  const speedInstant = document.getElementById('speed_instant');
  
  const updateSpeedButtons = () => {
    if (!speedNormal || !speedTurbo || !speedInstant) return;
    speedNormal.classList.remove('active');
    speedTurbo.classList.remove('active');
    speedInstant.classList.remove('active');
    
    if (window.spinSpeedMode === 'normal') speedNormal.classList.add('active');
    else if (window.spinSpeedMode === 'turbo') speedTurbo.classList.add('active');
    else if (window.spinSpeedMode === 'instant') speedInstant.classList.add('active');
  };
  
  if (speedNormal) {
    speedNormal.addEventListener('click', () => {
      window.spinSpeedMode = 'normal';
      window.AudioEngine.playClick();
      updateSpeedButtons();
      window.addHistoryLog('system', 'Spin speed set: Normal (1.5s)');
    });
  }
  if (speedTurbo) {
    speedTurbo.addEventListener('click', () => {
      window.spinSpeedMode = 'turbo';
      window.AudioEngine.playClick();
      updateSpeedButtons();
      window.addHistoryLog('system', 'Spin speed set: Turbo ON (0.6s)');
    });
  }
  if (speedInstant) {
    speedInstant.addEventListener('click', () => {
      window.spinSpeedMode = 'instant';
      window.AudioEngine.playClick();
      updateSpeedButtons();
      window.addHistoryLog('system', 'Spin speed set: Instant Land (0.1s)');
    });
  }
  
  // Quick Bet presets bindings
  document.querySelectorAll('.preset-bet-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      if (window.isSpinning || window.isAutoSpinning) return;
      const presetVal = parseInt(e.currentTarget.getAttribute('data-preset'), 10);
      if (presetVal && presetVal <= window.balance) {
        window.bet = presetVal;
        window.AudioEngine.playBetChange();
        updateUI();
        window.addHistoryLog('system', `Bet size quick-set to $${presetVal}`);
      }
    });
  });
  
  // History log filters bindings
  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      window.AudioEngine.playClick();
      document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
      e.currentTarget.classList.add('active');
      
      const filterType = e.currentTarget.getAttribute('data-filter');
      applyHistoryFilter(filterType);
    });
  });
};
